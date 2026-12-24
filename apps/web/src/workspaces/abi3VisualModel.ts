import { references, removeUnusedParts } from "./abi3References";
import { ABI3_INPUTS, type Abi3Axis, type Abi3Bundle, type Abi3Effect, type Abi3Group, type Abi3Predicate, type Abi3Source } from "@senscope/glyph-native";

export const abi3StickAxisNames: Readonly<Record<Abi3Axis, string>> = {
  lsHorizontal: "Left stick X",
  lsVertical: "Left stick Y",
  rsHorizontal: "Right stick X",
  rsVertical: "Right stick Y",
};

const layerPrefix = "Layout_";
const conditionPrefix = "Condition_";
const rolePrefix = "Hold_";
const mapPrefix = "Map_";

function availableName(label: string, prefix: string, existing: readonly string[]) {
  const clean = label.trim();
  if (!clean || /[\p{Cc}]/u.test(clean)) throw new Error("Enter a name without control characters.");
  const bytes = new TextEncoder().encode(clean);
  const encoded = Array.from(bytes, byte => String.fromCharCode(byte)).join("");
  const payload = btoa(encoded).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  let index = 1;
  let key = prefix + index + "_" + payload;
  while (existing.includes(key)) key = prefix + ++index + "_" + payload;
  if (key.length > (prefix === layerPrefix ? 56 : 64)) throw new Error("This name is too long. Use a shorter name.");
  return key;
}

function readName(symbol: string, prefix: string) {
  if (!symbol.startsWith(prefix)) return symbol;
  try {
    const encoded = symbol.slice(prefix.length).replace(/^\d+_/, "").replaceAll("-", "+").replaceAll("_", "/");
    return new TextDecoder("utf-8", {fatal:true}).decode(Uint8Array.from(atob(encoded), byte => byte.charCodeAt(0)));
  } catch {
    return symbol;
  }
}

export const abi3LayerName = (name: string) => readName(name, name.startsWith(layerPrefix) ? layerPrefix : conditionPrefix);
function standaloneModifierEffects(source: Abi3Source, role: string) {
  return source.effects.filter(effect => effect.modifiers.length === 1 && effect.modifiers[0] === role);
}

// A button activates an assignment. Its ordinary output can also have exceptions,
// alternate outputs or combinations. Never infer identity from text or equal points.
function primaryAsset(source: Abi3Source, role: string) {
  const solo = standaloneModifierEffects(source, role);
  const usual = solo.filter(effect => effect.when === "true" && !effect.requireAxes?.length && !effect.neutralAxes?.length);
  const choices = usual.length ? usual : solo;
  const first = choices[0];
  return first && choices.every(e => e.asset === first.asset) ? first.asset : undefined;
}

function assignmentName(source: Abi3Source, role: string) {
  const asset = primaryAsset(source, role);
  return asset ? abi3ModifierName(source, asset) : readName(role, rolePrefix);
}

export function abi3RoleName(source: Abi3Source, role: string) {
  const name = assignmentName(source, role);
  const same = source.modifiers.filter(id => assignmentName(source, id) === name);
  return same.length > 1 ? name + " #" + (same.indexOf(role) + 1) : name;
}

export function abi3ModifierName(source: Abi3Source | undefined, asset: string) {
  if (asset === "BaseLeft") return "Base left stick";
  if (asset === "BaseRight") return "Base right stick";
  if (asset.startsWith("DpadCenter_")) return "Center for D-pad";
  const position=/^Position_(\d+)$/.exec(asset);
  const point=source?.assets[asset]?.[0];
  if (position && point) return "Position "+position[1]+" · X "+(point[0]-128)+", Y "+(point[1]-128);
  // The migrated Mode modifier uses ModeDefault as its native coordinate ID.
  // Keep the ID for round trips and use the modifier's name in the editor.
  if (asset === "ModeDefault" && source && !Object.keys(source.assets).some(name => readName(name, mapPrefix) === "Mode")) {
    const uses = source.effects.filter(effect => effect.asset === asset);
    if (uses.some(effect => effect.when === "true") &&
        uses.every(effect => effect.modifiers.length === 1 && effect.modifiers[0] === "Mode")) return "Mode";
  }
  return readName(asset, mapPrefix);
}
export const newAbi3AssetSymbol = (label: string, existing: readonly string[]) => availableName(label, mapPrefix, existing);
export const emptyAbi3Bundle = (): Abi3Bundle => ({ directions: [], digital: [], modifier: null });

export function abi3LayoutPredicates(source: Abi3Source) {
  const used = new Set(source.groups.flatMap(group => group.overrides.map(row => row.predicate)));
  return source.predicates.filter(predicate => predicate.name.startsWith(layerPrefix) || used.has(predicate.name));
}

export function abi3BundleAt(source: Abi3Source, input: string, layer: string, {inherit = false}: {inherit?:boolean} = {}) {
  const group = source.groups.find(item => item.physical === input);
  const direct = !inherit && group?.overrides.find(row => row.predicate === layer);
  if (direct) return direct.bundle;
  const inherited = layerAncestors(source, layer).slice(1);
  return (group && orderAt(group).find(row => inherited.includes(row.predicate))?.bundle) ?? group?.base ?? emptyAbi3Bundle();
}

export function abi3BundleEquals(a: Abi3Bundle, b: Abi3Bundle) {
  return a.modifier === b.modifier && a.digital.length === b.digital.length && a.directions.length === b.directions.length &&
    a.digital.every(item => b.digital.includes(item)) && a.directions.every(item => b.directions.includes(item));
}

function getGroup(source: Abi3Source, input: string) {
  if (input === "MB1" || !ABI3_INPUTS.includes(input)) throw new Error("Choose an assignable physical button.");
  const existing = source.groups.find(item => item.physical === input);
  if (existing) return existing;
  const group: Abi3Group = {physical:input, base:emptyAbi3Bundle(), overrides:[]};
  source.groups.push(group);
  return group;
}

function orderAt(group: Abi3Group) {
  return group.overrides.slice().sort((a,b) => a.priority-b.priority);
}

export function abi3OrderedOverrides(source: Abi3Source, input: string) {
  const group = source.groups.find(row => row.physical === input);
  return group ? orderAt(group) : [];
}

function addOverride(group: Abi3Group, row: Omit<Abi3Group["overrides"][number], "priority">, above: string[]) {
  if (group.overrides.length >= 8) throw new Error(group.physical + " already has eight layer replacements.");
  const order = orderAt(group);
  const index = order.findIndex(item => above.includes(item.predicate));
  if (index >= 0) {
    // When the parent already has an override, insert ahead of it. Preserve
    // all existing relative orders even when numeric values need to be shifted.
    order.splice(index, 0, {...row, priority:0});
    group.overrides = order.map((item, priority) => ({...item, priority}));
    return;
  }
  const maximum = Math.max(-1, ...order.map(item => item.priority));
  group.overrides = maximum < 255 ? [...group.overrides, {...row, priority:maximum + 1}]
    : [...order, {...row, priority:0}].map((item, priority) => ({...item, priority}));
}

export function setAbi3VisualBundle(source: Abi3Source, input: string, layer: string, bundle: Abi3Bundle) {
  const next = structuredClone(source);
  const group = getGroup(next, input);
  if (!layer) group.base = bundle;
  else {
    if (!source.predicates.some(item => item.name === layer)) throw new Error("This sublayer was removed.");
    const existing = group.overrides.find(row => row.predicate === layer);
    if (existing) existing.bundle = bundle;
    else addOverride(group, {predicate:layer, bundle}, layerAncestors(source, layer).slice(1));
  }
  return next;
}

export function inheritAbi3Base(source: Abi3Source, input: string, layer: string) {
  const next = structuredClone(source);
  const group = next.groups.find(item => item.physical === input);
  if (group) group.overrides = group.overrides.filter(row => row.predicate !== layer);
  return next;
}

export function moveAbi3Override(source: Abi3Source, input: string, layer: string, delta: number) {
  const next = structuredClone(source);
  const group = next.groups.find(item => item.physical === input);
  if (!group) return next;
  const order = orderAt(group);
  const index = order.findIndex(item => item.predicate === layer);
  const adjacent = order[index + delta];
  const row = order[index];
  if (row && adjacent) [row.priority, adjacent.priority] = [adjacent.priority, row.priority];
  return next;
}

export type Abi3LayerHold = {parent: string; buttons: string[]; blockedBy?: string[]};
const disabledHold = "false";

function helperPrefix(layer: string) {
  return "Part_" + layer + "_";
}

export function abi3LayerHold(source: Abi3Source, layer: string): Abi3LayerHold | undefined {
  const rows = new Map(source.predicates.map(item => [item.name, item]));
  const layerNames = new Set(abi3LayoutPredicates(source).map(row => row.name));
  if (!layerNames.has(layer)) return undefined;
  const buttons: string[] = [];
  const blockedBy: string[] = [];
  let parent = "";
  let disabled = false;
  const visiting = new Set<string>();
  const visit = (name: string): boolean => {
    const predicate = rows.get(name);
    if (!predicate || predicate.any.length || !predicate.all.length || visiting.has(name)) return false;
    if (name !== layer && predicate.none.length) return false;
    for (const token of predicate.none) {
      if (!token.startsWith("original:") || token === "original:MB1") return false;
      blockedBy.push(token.slice(9));
    }
    visiting.add(name);
    return predicate.all.every(token => {
      if (token === disabledHold && name === layer && !disabled) {
        disabled = true;
        return true;
      }
      if (token.startsWith("original:") && token !== "original:MB1") {
        buttons.push(token.slice(9));
        return true;
      }
      if (!token.startsWith("condition:")) return false;
      const reference = token.slice(10);
      if (!parent && layerNames.has(reference) && rows.has(reference)) {
        parent = reference;
        return true;
      }
      if (isPrivateHoldPart(source, layer, name, reference)) return visit(reference);
      return false;
    });
  };
  if (!visit(layer) || (disabled ? buttons.length > 0 : buttons.length === 0) ||
    new Set(buttons).size !== buttons.length || blockedBy.some(button => buttons.includes(button))) return undefined;
  return {parent, buttons, ...(blockedBy.length ? {blockedBy} : {})};
}

function layerAncestors(source: Abi3Source, layer: string) {
  const rows = new Map(source.predicates.map(row => [row.name, row]));
  const ancestors = new Set<string>();
  function visit(name: string) {
    if (ancestors.has(name)) return;
    ancestors.add(name);
    for (const signal of rows.get(name)?.all ?? []) {
      if (signal.startsWith("condition:")) visit(signal.slice(10));
    }
  }
  if (layer) visit(layer);
  return [...ancestors];
}

const dpadCenterPrefix = "DpadCenter_";
export const newAbi3DpadCenterSymbol = (source: Abi3Source) => availableName("Center", dpadCenterPrefix, Object.keys(source.assets));

/** Either a direct physical signal or a dedicated one-button condition may own the D-pad route. */
export function abi3DpadHold(source: Abi3Source) {
  const gate = source.gates.dpad;
  if (!source.dpad.routeToDpad || !source.dpad.suppressLeftStickDigital) return undefined;
  const predicate = gate.startsWith("condition:") ? source.predicates.find(row => row.name === gate.slice(10)) : undefined;
  if (predicate && (predicate.all.length !== 1 || predicate.any.length || predicate.none.length)) return undefined;
  const signal = predicate ? predicate.all[0] : gate;
  if (!signal?.startsWith("original:")) return undefined;
  const button = signal.slice(9);
  if (button === "MB1" || !ABI3_INPUTS.includes(button)) return undefined;
  const centers = source.effects.filter(effect => effect.when === gate && isDpadCenter(source, effect));
  const effect = centers.length === 1 ? centers[0] : undefined;
  if (!effect) return undefined;
  // A named condition can serve several independent features. Moving its definition
  // would also move those features. Direct physical signals never need rewriting globally.
  if (predicate && (source.predicates.some(row => [...row.all,...row.any,...row.none].includes(gate)) ||
    source.groups.some(group => group.overrides.some(row => row.predicate === predicate.name)) ||
    source.effects.some(row => row !== effect && row.when === gate) ||
    source.triggers.some(trigger => trigger.when === gate) ||
    source.gates.leftStickDigital === gate || source.gates.rightStickDigital === gate)) return undefined;
  const centersBeforeOtherEffects = !source.effects.some(row => row.target === "leftStick" && row.priority < effect.priority &&
    !(row.skipWhenDpadBypass && source.dpad.bypassLeftStick));
  return {button, predicate, effect, centersBeforeOtherEffects};
}

function isDpadCenter(source: Abi3Source, effect: Abi3Effect) {
  const points = source.assets[effect.asset];
  return effect.target === "leftStick" && effect.priority !== 255 && effect.xSource === "neutralX" && effect.ySource === "neutralY" &&
    !effect.modifiers.length && !effect.excludeModifiers?.length && !effect.requireAxes?.length && !effect.neutralAxes?.length &&
    !effect.skipWhenDpadBypass && points?.length === 1 && points[0]?.[0] === 128 && points[0][1] === 128;
}

/** A conditional route may already have the complete single-button assignment underneath it. */
export function abi3UnblockedDpadHold(source: Abi3Source) {
  const gate = source.gates.dpad;
  if (!gate.startsWith("condition:")) return undefined;
  const condition = source.predicates.find(row => row.name === gate.slice(10));
  if (!condition || condition.all.length !== 1 || condition.any.length || !condition.none.length) return undefined;
  const signal = condition.all[0];
  if (!signal?.startsWith("original:")) return undefined;
  // Point only the routing gate at the existing physical hold. Other consumers of this
  // predicate, its stored label, and all stick-effect priorities remain independent.
  const updated = {...source, gates:{...source.gates, dpad:signal}};
  const hold = abi3DpadHold(updated);
  return hold ? {button:hold.button, source:updated} : undefined;
}

export function assignAbi3DpadHold(source: Abi3Source, input: string): Abi3Source {
  if (input === "MB1" || !ABI3_INPUTS.includes(input)) throw new Error("Choose an assignable physical button.");
  const hold = abi3DpadHold(source);
  if (!hold && source.gates.dpad !== "false") throw new Error("This profile uses a custom D-pad rule.");
  const next = structuredClone(source);
  if (hold) {
    const index = source.effects.indexOf(hold.effect);
    const predicateName = hold.predicate?.name;
    if (hold.button === input) {
      next.gates.dpad = "false";
      next.dpad.routeToDpad = false;
      next.dpad.suppressLeftStickDigital = false;
      if (predicateName) next.predicates = next.predicates.filter(row => row.name !== predicateName);
      next.effects.splice(index, 1);
      const {asset} = hold.effect;
      if (asset.startsWith(dpadCenterPrefix) && !next.effects.some(row => row.asset === asset)) delete next.assets[asset];
    } else if (predicateName) {
      next.predicates.find(row => row.name === predicateName)!.all = ["original:" + input];
    } else {
      let when = "original:" + input;
      if (next.effects.some(row => row.when === when && isDpadCenter(next, row))) {
        // Keep the destination button's existing center effect independently editable.
        const name = availableName("Left stick to D-pad", "DpadHold_", next.predicates.map(row => row.name));
        next.predicates.push({name, all:[when], any:[], none:[]});
        when = "condition:" + name;
      }
      next.gates.dpad = when;
      next.effects[index]!.when = when;
    }
    return next;
  }

  const name = availableName("Left stick to D-pad", "DpadHold_", next.predicates.map(row => row.name));
  const when = "condition:" + name;
  let asset = next.effects.find(effect => {
    const points = next.assets[effect.asset];
    return points?.length === 1 && points[0]?.[0] === 128 && points[0]?.[1] === 128;
  })?.asset;
  if (asset === undefined) {
    asset = newAbi3DpadCenterSymbol(next);
    next.assets[asset] = [[128,128]];
  }
  const used = new Set(next.effects.filter(row => row.target === "leftStick").map(row => row.priority));
  const gap = Array.from({length:255}, (_, index) => index).find(priority => !used.has(priority));
  if (gap === undefined) throw new Error("All left-stick effect priorities are in use.");
  // Insert the centering rule before the existing left-stick rules. Preserve their order.
  for (const effect of next.effects) if (effect.target === "leftStick" && effect.priority < gap) effect.priority++;
  next.predicates.push({name, all:["original:" + input], any:[], none:[]});
  next.effects.push({target:"leftStick", priority:0, asset, when, modifiers:[], xSource:"neutralX", ySource:"neutralY"});
  next.gates.dpad = when;
  next.dpad.routeToDpad = true;
  next.dpad.suppressLeftStickDigital = true;
  return next;
}

function isPrivateHoldPart(source: Abi3Source, layer: string, consumer: string, name: string) {
  if (!name.startsWith(helperPrefix(layer)) && !name.startsWith("Part_Layout_") && !/^p\d+$/.test(name)) return false;
  const row = source.predicates.find(item => item.name === name);
  if (!row || row.all.length !== 2 || row.any.length || row.none.length) return false;
  // The device retains the conjunction but discards our helper name. Only fold
  // anonymous intermediate nodes that belong exclusively to this hold chain.
  const signal = "condition:" + name;
  return !source.predicates.some(item => item.any.includes(signal) || item.none.includes(signal) ||
      (item.name === consumer ? item.all.filter(term => term === signal).length !== 1 : item.all.includes(signal))) &&
    !source.groups.some(group => group.overrides.some(item => item.predicate === name)) &&
    !source.effects.some(item => item.when === signal) && !source.triggers.some(item => item.when === signal) &&
    !Object.values(source.gates).includes(signal);
}

function holdParts(source: Abi3Source, layer: string) {
  const parts = new Set<string>();
  const steps = source.predicates.filter(item => item.name === layer);
  while (steps.length) {
    const row = steps.pop()!;
    for (const term of row.all) {
      if (!term.startsWith("condition:")) continue;
      const symbol = term.slice(10);
      if (!isPrivateHoldPart(source, layer, row.name, symbol)) continue;
      const part = source.predicates.find(item => item.name === symbol);
      if (part && !parts.has(symbol)) { parts.add(symbol); steps.push(part); }
    }
  }
  return parts;
}

export function abi3ConditionUses(source: Abi3Source, name: string) {
  const signal = "condition:" + name;
  const inputs = source.groups.filter(group => group.overrides.some(row => row.predicate === name)).map(group => group.physical);
  const dependents = source.predicates.filter(row => [...row.all, ...row.any, ...row.none].includes(signal));
  const visible = new Set(abi3VisibleConditions(source).map(row => row.name));
  const conditions = dependents.filter(row => visible.has(row.name)).map(row => ({ id: row.name, label: abi3LayerName(row.name) }));
  const advanced = [
    ...dependents.filter(row => !visible.has(row.name)).map(row => {
      const owner = abi3VisibleConditions(source).find(layer => holdParts(source, layer.name).has(row.name));
      return owner ? `${abi3LayerName(owner.name)} · Nested hold` : row.name;
    }),
    ...source.effects.filter(effect => effect.when === signal).map(effect =>
      abi3ModifierName(source, effect.asset) + " · " + (effect.target === "leftStick" ? "Left stick" : "Right stick") + " · Priority " + effect.priority),
    ...source.triggers.filter(trigger => trigger.when === signal).map(trigger =>
      (trigger.target === "triggerL" ? "Left" : "Right") + " analog trigger · Priority " + trigger.priority),
    ...Object.entries(source.gates).filter(([, value]) => value === signal).map(([gate]) =>
      gate === "dpad" ? "D-pad routing" : gate === "leftStickDigital" ? "Left stick digital directions" : "Right stick digital directions"),
  ];
  return { inputs, conditions, advanced };
}

export function editAbi3LayerHold(source: Abi3Source, layer: string, hold: Abi3LayerHold) {
  const old = abi3LayerHold(source, layer);
  if (!old) throw new Error("Edit this sublayer in Rules & conditions.");
  if (new Set(hold.buttons).size !== hold.buttons.length ||
      hold.buttons.some(button => button === "MB1" || !ABI3_INPUTS.includes(button))) {
    throw new Error("Choose distinct assignable buttons for the hold.");
  }
  const blockedBy = hold.blockedBy ?? [];
  if (blockedBy.length > 9 || new Set(blockedBy).size !== blockedBy.length ||
    blockedBy.some(button => button === "MB1" || !ABI3_INPUTS.includes(button))) {
    throw new Error("Choose up to nine distinct blocker buttons.");
  }
  if (blockedBy.some(button => hold.buttons.includes(button))) {
    throw new Error("A button cannot be both required and blocked in the same sublayer.");
  }
  if (old.parent === hold.parent && old.buttons.length === hold.buttons.length &&
    old.buttons.every(button => hold.buttons.includes(button)) && (old.blockedBy?.length ?? 0) === blockedBy.length &&
    blockedBy.every(button => old.blockedBy?.includes(button))) return source;
  const index = source.predicates.findIndex(item => item.name === layer);
  if (hold.parent && !source.predicates.slice(0,index).some(item => item.name === hold.parent)) {
    throw new Error("Choose a parent sublayer defined before this one.");
  }
  const terms = [...(hold.parent ? ["condition:" + hold.parent] : []),
    ...(hold.buttons.length ? hold.buttons.map(button => "original:" + button) : [disabledHold])];
  return writeAbi3ConditionTerms(source,{name:layer, all:terms, any:[], none:blockedBy.map(button => "original:" + button)});
}

/** Present private conjunctions as one list of holds. Don't absorb a named or shared condition. */
export function abi3ConditionTerms(source: Abi3Source, row: Abi3Predicate): Abi3Predicate {
  const parts = holdParts(source, row.name);
  if (!parts.size) return row;
  const expand = (signal: string): string[] => {
    if (!signal.startsWith("condition:") || !parts.delete(signal.slice(10))) return [signal];
    return source.predicates.find(item => item.name === signal.slice(10))!.all.flatMap(expand);
  };
  return {...row, all:row.all.flatMap(expand)};
}

/** ABI3 stores at most two required inputs per predicate. Rebuild only this
 * condition's private conjunctions when the list of required inputs changes. */
export function writeAbi3ConditionTerms(source: Abi3Source, changed: Abi3Predicate) {
  const row = source.predicates.find(item => item.name === changed.name);
  if (!row) throw new Error("This condition was removed.");
  const previous = abi3ConditionTerms(source,row);
  if (previous.all.length === changed.all.length && previous.all.every((v,i) => v === changed.all[i])) {
    return editAbi3Condition(source,{...changed,all:row.all});
  }
  const oldParts = holdParts(source, row.name);
  const next = {...source,predicates:source.predicates.filter(item => !oldParts.has(item.name))};
  const all = changed.all.slice();
  const parts: Abi3Predicate[] = [];
  let ordinal = 1;
  while (all.length > 2) {
    let name: string;
    do {
      const suffix = String(ordinal++);
      const full = helperPrefix(row.name) + suffix;
      name = full.startsWith("Part_Layout_") && full.length <= 64 ? full : "Part_Layout_Group_" + suffix;
    } while (next.predicates.some(item => item.name === name) || parts.some(item => item.name === name));
    parts.push({name,all:all.splice(0,2),any:[],none:[]});
    all.unshift("condition:" + name);
  }
  if (next.predicates.length + parts.length > 96) {
    throw new Error("This hold needs more room than the 96 conditions available. Reuse an existing group of holds or remove unused conditions.");
  }
  next.predicates.splice(next.predicates.indexOf(row),0,...parts);
  return editAbi3Condition(next,{...changed,all});
}

export function createAbi3Layer(source: Abi3Source, label: string, from: string, mode: "inherit" | "copy" = "inherit") {
  const sourceLayer = from && source.predicates.find(item => item.name === from);
  const parent = sourceLayer && mode === "inherit" ? from : "";
  const next = structuredClone(source);
  const layer = availableName(label, layerPrefix, next.predicates.map(item => item.name));
  next.predicates.push({name:layer, all:[...(parent ? ["condition:" + parent] : []), disabledHold], any:[], none:[]});
  if (sourceLayer && mode === "copy") {
    const required = layerAncestors(source,from);
    for (const group of next.groups) {
      if (group.overrides.some(item => required.includes(item.predicate))) {
        addOverride(group, {predicate:layer, bundle:structuredClone(abi3BundleAt(source,group.physical,from))}, []);
      }
    }
  }
  return {source:next, layer};
}

export function renameAbi3Layer(source: Abi3Source, layer: string, label: string, predicatePrefix = layerPrefix) {
  const next = structuredClone(source);
  const predicate = next.predicates.find(item => item.name === layer);
  if (!predicate) throw new Error("This sublayer was removed.");
  if (abi3LayerName(layer) === label.trim()) return {source:next, layer};
  const renamed = availableName(label, predicatePrefix, next.predicates.map(item => item.name));
  // Existing helper predicates may be referenced elsewhere. Give the
  // renamed layer its own hold chain when the guided shape is understood.
  const hold = abi3LayerHold(next, layer);
  const oldParts = holdParts(next, layer);
  const oldSignal = "condition:" + layer;
  const replace = (value:string) => value === oldSignal ? "condition:" + renamed : value;
  for (const row of next.predicates) {
    row.all = row.all.map(replace); row.any = row.any.map(replace); row.none = row.none.map(replace);
  }
  for (const group of next.groups) for (const row of group.overrides) if (row.predicate === layer) row.predicate = renamed;
  for (const row of next.effects) row.when = replace(row.when);
  for (const row of next.triggers) row.when = replace(row.when);
  for (const gate of Object.keys(next.gates) as (keyof Abi3Source["gates"])[]) next.gates[gate] = replace(next.gates[gate]);
  predicate.name = renamed;
  if (!hold) return {source:next, layer:renamed};
  predicate.all = [disabledHold];
  removeUnusedParts(next, oldParts);
  return {source:editAbi3LayerHold(next, renamed, hold), layer:renamed};
}

// Offer cleanup only for a single coordinate design dedicated to the layer.
// Imported bundles, exclusions, combinations, and fallback uses retain ownership.
export function privateLayerDesign(source:Abi3Source,layer:string) {
  const role = source.groups.flatMap(group=>group.overrides.filter(o=>o.predicate===layer).map(o=>o.bundle.modifier)).filter(Boolean);
  if (role.length!==1 || !role[0]?.startsWith(rolePrefix)) return undefined;
  const effect = abi3AssignedStickMap(source,role[0]);
  if (!effect || !effect.asset.startsWith(mapPrefix) || effect.when!=="true" ||
      source.effects.some(e=>e!==effect && e.asset===effect.asset)) return undefined;
  const {bindings,blockers} = abi3MapRemoval(source,effect.asset);
  return bindings.length===1 && bindings[0]?.layer===layer && !blockers.length ? effect.asset : undefined;
}

export function removeAbi3Layer(source: Abi3Source, layer: string, removeDesign=false) {
  const owned = removeDesign ? privateLayerDesign(source,layer) : undefined;
  const next = structuredClone(source);
  const parts = holdParts(next, layer);
  for (const group of next.groups) group.overrides = group.overrides.filter(item => item.predicate !== layer);
  if (references(next, layer)) throw new Error("This sublayer is used by another rule, effect, or gate. Move that reference before removing it.");
  next.predicates = next.predicates.filter(item => item.name !== layer);
  removeUnusedParts(next, parts);
  if (owned) {
    detachAbi3Map(next,owned);
    delete next.assets[owned];
  }
  return next;
}

export function abi3AssignedStickMap(source: Abi3Source, role: string | null) {
  if (!role) return undefined;
  const effects = source.effects.filter(effect => effect.modifiers.includes(role) || effect.excludeModifiers?.includes(role));
  const effect = effects.length === 1 ? effects[0] : undefined;
  if (effect && effect.priority !== 255 && effect.modifiers.length === 1 &&
    effect.modifiers[0] === role && !(effect.excludeModifiers?.length || effect.skipWhenDpadBypass)) return effect;
  return undefined;
}

export function abi3CoordinateRoles(source: Abi3Source, asset: string, target: Abi3Effect["target"]) {
  return source.modifiers.filter(role => {
    const solo = standaloneModifierEffects(source, role);
    // Shared two-stick assignments get an explicit entry so choosing Left alone
    // can never start driving Right. An exclusion is part of the assignment.
    return primaryAsset(source, role) === asset && solo.every(e => e.target === target);
  });
}

export function abi3MapRemoval(source: Abi3Source, asset: string) {
  const effects = source.effects.filter(effect => effect.asset === asset && effect.priority !== 255);
  const removable = new Set(effects.filter(effect => {
    const role = effect.modifiers[0];
    return role && abi3AssignedStickMap(source, role) === effect &&
      !source.bundleAssets?.some(bundle => bundle.modifier === role);
  }));
  const roles = new Set([...removable].map(effect => effect.modifiers[0]!));
  const bindings = source.groups.flatMap(group => [
    ...(group.base.modifier && roles.has(group.base.modifier) ? [{input: group.physical, layer: ""}] : []),
    ...group.overrides.filter(row => row.bundle.modifier && roles.has(row.bundle.modifier))
      .map(row => ({input: group.physical, layer: row.predicate})),
  ]);
  return { removable, roles, bindings, blockers: effects.filter(effect => !removable.has(effect)) };
}

export function detachAbi3Map(source: Abi3Source, asset: string) {
  const { removable, roles, blockers } = abi3MapRemoval(source, asset);
  if (blockers.length) {
    throw new Error(abi3ModifierName(source, asset) + " is used by a stick effect. Change the effect’s coordinate design in Controller before removing it.");
  }
  source.effects = source.effects.filter(effect => !removable.has(effect));
  source.modifiers = source.modifiers.filter(role => !roles.has(role));
  for (const group of source.groups) {
    for (const bundle of [group.base, ...group.overrides.map(row => row.bundle)]) {
      if (bundle.modifier && roles.has(bundle.modifier)) bundle.modifier = null;
    }
  }
}

export function createAbi3Condition(source: Abi3Source, label: string) {
  const name = availableName(label, conditionPrefix, source.predicates.map(row => row.name));
  return {name, source: {...source, predicates: [...source.predicates, {name, all:["false"], any:[], none:[]}]}};
}

export function abi3VisibleConditions(source: Abi3Source) {
  const dpadHold = abi3DpadHold(source);
  return source.predicates.filter(row => !row.name.startsWith("Part_Layout_") && !row.name.startsWith("HoldPart_") && row.name !== dpadHold?.predicate?.name);
}

export function renameAbi3Condition(source: Abi3Source, name: string, label: string) {
  return renameAbi3Layer(source, name, label, name.startsWith(layerPrefix) ? layerPrefix : conditionPrefix);
}

export function editAbi3Condition(source: Abi3Source, changed: Abi3Predicate): Abi3Source {
  const predicates = source.predicates.map(row => row.name === changed.name ? changed : row);
  const byName = new Map(predicates.map(row => [row.name, row]));
  const sorted: Abi3Predicate[] = [];
  const visited = new Set<string>();
  const visiting = new Set<string>();
  function visit(row: Abi3Predicate) {
    if (visited.has(row.name)) return;
    if (visiting.has(row.name)) throw new Error("A condition cannot depend on itself, even through another condition.");
    visiting.add(row.name);
    for (const term of [...row.all, ...row.any, ...row.none]) {
      if (!term.startsWith("condition:")) continue;
      const dependency = byName.get(term.slice(10));
      if (!dependency) throw new Error("One of the referenced conditions is missing.");
      visit(dependency);
    }
    visiting.delete(row.name);
    visited.add(row.name);
    sorted.push(row);
  }
  predicates.forEach(visit);
  return {...source, predicates: sorted};
}

export function removeAbi3Condition(source: Abi3Source, name: string): Abi3Source {
  if (references(source, name)) throw new Error("Remove the assignments or other conditions using this condition first.");
  const next = {...source, predicates: source.predicates.filter(row => row.name !== name)};
  removeUnusedParts(next,holdParts(source,name));
  return next;
}

export function setAbi3EffectAxis(source: Abi3Source, effect: Abi3Effect, axis: Abi3Axis, state: "either" | "active" | "centered"): Abi3Source {
  const requireAxes = (effect.requireAxes ?? []).filter(value => value !== axis);
  const neutralAxes = (effect.neutralAxes ?? []).filter(value => value !== axis);
  if (state === "active") requireAxes.push(axis);
  if (state === "centered") neutralAxes.push(axis);
  const next = {...effect};
  if (requireAxes.length) next.requireAxes = requireAxes;
  else delete next.requireAxes;
  if (neutralAxes.length) next.neutralAxes = neutralAxes;
  else delete next.neutralAxes;
  return {...source, effects: source.effects.map(row => row === effect ? next : row)};
}

export function moveAbi3StickEffect(source: Abi3Source, target: Abi3Effect["target"], earlier: number, later: number) {
  if (earlier === 255 || later === 255) throw new Error("The default stick output stays last.");
  return { ...source, effects: source.effects.map(effect => effect.target !== target ? effect
    : effect.priority === earlier ? { ...effect, priority: later }
    : effect.priority === later ? { ...effect, priority: earlier } : effect) };
}

export function assignAbi3CoordinateRole(source: Abi3Source, asset: string, target: "leftStick"|"rightStick", currentRole?: string | null, independent = false) {
  if (!source.assets[asset]) throw new Error("The coordinate asset no longer exists.");
  const points = source.assets[asset];
  const roles = independent ? [] : abi3CoordinateRoles(source, asset, target);
  if (currentRole && roles.includes(currentRole)) return {source, role:currentRole};
  if (roles.length === 1) return {source, role:roles[0]!};
  if (roles.length > 1) throw new Error("This modifier has multiple assignments. Choose the numbered assignment under Use modifier.");
  const next = structuredClone(source);
  if (next.modifiers.length >= 16) throw new Error("All 16 modifier assignments are in use. Reuse an existing assignment or free an unused one in Profile capacity.");
  // Profile-created assets already encode the full label. Imported symbols have
  // a fixed identifier budget, so their generated role uses the same stem.
  const label = abi3ModifierName(source, asset);
  let roleLabel = label;
  while (new TextEncoder().encode(roleLabel).length > 40) roleLabel = Array.from(roleLabel).slice(0,-1).join("");
  const role = availableName(roleLabel, rolePrefix, next.modifiers);
  const used = next.effects.filter(effect => effect.target === target && effect.priority !== 255).map(effect => effect.priority);
  const after = 1 + Math.max(-1, ...used);
  const priority = after < 255 ? after : Array.from({length:255}, (_,value) => value).reverse().find(value => !used.includes(value));
  if (priority === undefined) throw new Error("All priorities for this stick are in use.");
  next.modifiers.push(role);
  next.effects.push({target, asset, priority, when:"true", modifiers:[role],
    xSource:points.length === 1 ? "neutralX" : target === "leftStick" ? "lsX" : "rsX",
    ySource:points.length === 1 ? "neutralY" : target === "leftStick" ? "lsY" : "rsY"});
  return {source:next, role};
}
