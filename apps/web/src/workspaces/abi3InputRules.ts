import { ABI3_INPUTS, createAbi3ScenarioEvaluator, parseNativeAbi3Source, type Abi3Bundle, type Abi3Effect, type Abi3Override, type Abi3Predicate, type Abi3ScenarioWinner, type Abi3Source, type Abi3Trigger } from "@senscope/glyph-native";
import { type GlyphProfileBackend, type NativePhysicalButton } from "@senscope/glyph-project";
import { digitalPresentation } from "../builder/controllerObjects";
import { linkedFixedModifier } from "./abi3HoldRules";
import { abi3LayerName, abi3RoleName } from "./abi3VisualModel";

type Assignment = Abi3Override & { input: string };
export type Abi3InputRule =
  | { kind: "assignments"; when: string; assignments: Assignment[] }
  | { kind: "stick"; when: string; effect: Abi3Effect }
  | { kind: "trigger"; when: string; trigger: Abi3Trigger };
export type Abi3ConditionExplanation = { text: string; definitions: { id: string; name: string; text: string }[] };

export function abi3DirectionLabel(direction:Abi3Bundle["directions"][number]) {
  const left = direction.startsWith("leftStick");
  return (left ? "Left stick " : "Right stick ") + direction.slice(left ? "leftStick".length : "rightStick".length).toLowerCase();
}

export function abi3AssignmentDescription(bundle:Abi3Bundle, backends:readonly GlyphProfileBackend[], roles:Record<string,string>) {
  return [
    ...bundle.digital.map(button => digitalPresentation(button,backends).label.replace(/^Digital /,"")),
    ...bundle.directions.map(abi3DirectionLabel),
    ...(bundle.modifier ? ["Modifier " + (roles[bundle.modifier] ?? bundle.modifier)] : []),
  ].join(" + ");
}

/** Only describe physical holds that must be true. Flag any remaining condition. */
export function abi3HoldDescription(source: Abi3Source, when:string): string {
  const predicates = new Map(source.predicates.map(row => ["condition:" + row.name,row]));
  const physical = (signal:string) => signal.startsWith("original:") ? signal.slice(9) : undefined;
  const held = new Set<string>(), released = new Set<string>(), visited = new Set<string>();
  let complex = false, impossible = false;
  const visit = (signal:string):void => {
    if (visited.has(signal) || signal === "true") return;
    visited.add(signal);
    if (signal === "false") { impossible = true; return; }
    const key = physical(signal);
    if (key) { held.add(key); return; }
    const row = predicates.get(signal);
    if (!row) { complex = true; return; }
    row.all.forEach(visit);
    if (row.any.length) {
      if (row.any.length === 1) visit(row.any[0]!);
      else if (row.any.every(physical)) held.add("(" + row.any.map(physical).join(" or ") + ")");
      else complex = true;
    }
    for (const term of row.none) {
      if (term === "false") continue;
      if (term === "true") { impossible = true; continue; }
      const button = physical(term);
      if (button) { released.add(button); continue; }
      const nested = predicates.get(term);
      const keys = nested ? [...nested.all,...nested.any] : [];
      const alternatives = nested && !nested.none.length && (!nested.all.length || keys.length === 1);
      if (alternatives && keys.length && keys.every(physical)) keys.forEach(k => released.add(physical(k)!));
      else complex = true;
    }
  };
  visit(when);
  if (impossible || [...released].some(button => held.has(button))) return "Never active";
  const parts:string[] = [];
  if (held.size) parts.push("Hold " + [...held].join(" + "));
  if (released.size) parts.push("Release " + [...released].join(", "));
  if (complex) parts.push(parts.length ? "Other conditions apply" : "Combined hold conditions");
  return parts.join(" · ") || "Always";
}

/** Recovered condition numbers are identities. Describe only what the stored terms actually require. */
export function abi3ConditionLabel(source: Abi3Source, name: string) {
  if (!/^p\d+$/.test(name)) return abi3LayerName(name);
  const predicate = source.predicates.find(row => row.name === name);
  if (!predicate) return name;
  const display = (token:string) => token.startsWith("original:") ? token.slice(9) : undefined;
  let description = "";
  if (predicate.all.length && predicate.all.every(display) && !predicate.any.length) {
    description = predicate.all.map(display).join(" + ");
  } else if (predicate.any.length && predicate.any.every(display) && predicate.all.every(display)) {
    description = [...predicate.all.map(display), "(" + predicate.any.map(display).join(" or ") + ")"].join(" + ");
  } else {
    const assigned = source.groups.filter(group => group.overrides.some(row => row.predicate === name)).map(group => group.physical);
    if (assigned.length) description = assigned.join(", ") + (assigned.length === 1 ? " assignment" : " assignments");
  }
  return description ? description + " · " + name : name;
}

export type SoloInputOutput = {
  face:string;
  description:string;
  stickFaces:Partial<Record<Abi3Effect["target"], string>>;
  stickOutputs: { stick: Abi3Effect["target"]; winner: Abi3ScenarioWinner }[];
  linkedModifier?:NonNullable<ReturnType<typeof linkedFixedModifier>>;
  analogChanged:boolean;
  digital?:Abi3Bundle["digital"];
};
const stickArrows = ["↙","↓","↘","←","·","→","↖","↑","↗"];
const stickDirections = ["down-left","down","down-right","left","centered","right","up-left","up","up-right"];
const stickDirectionIndex = ([x,y]:readonly [number,number]) => 4 + Math.sign(x) + 3*Math.sign(y);

export const abi3StickDirection = (point:readonly [number,number]) => stickDirections[stickDirectionIndex(point)]!;

export function abi3StickOutputDescription(stick:Abi3Effect["target"], point:readonly [number,number]) {
  const [x,y] = point;
  return (stick === "leftStick" ? "Left stick " : "Right stick ") + abi3StickDirection(point) + ` (X ${x}, Y ${y})`;
}

export type Abi3StickCombination = {
  partner:NativePhysicalButton;
  stick:Abi3Effect["target"];
  output:readonly [number,number];
};

/** Find changed stick outputs driven by physical-button combinations, using the winning effect for each press order. */
export function abi3StickCombinations(source:Abi3Source, buttons:readonly NativePhysicalButton[],
  context?: {layer:string; held:readonly string[]}) {
  const {byInput} = inspectAbi3InputRules(source);
  const effectsByButton = new Map(buttons.map(button => [button, (byInput.get(button) ?? []).flatMap(rule =>
    rule.kind === "stick" && source.assets[rule.effect.asset]?.length === 1 && !rule.effect.modifiers.length
      ? [rule.effect] : [])]));
  const combinations = new Map<NativePhysicalButton, Abi3StickCombination[]>();
  const candidates = buttons.filter(button => !context?.held.includes(button) && !!effectsByButton.get(button)?.length);
  if (candidates.length < 2) return combinations;
  const evaluator = createAbi3ScenarioEvaluator(source);
  const held = context?.held ?? [];
  function start() {
    evaluator.step([]);
    if (held.length) evaluator.step(held);
  }
  const single = new Map(candidates.map(button => {
    start();
    return [button, evaluator.step([...held,button])];
  }));
  for (const button of candidates) for (const partner of candidates) {
    if (button === partner) continue;
    const shared = effectsByButton.get(button)!.filter(effect => effectsByButton.get(partner)!.includes(effect));
    if (!shared.length) continue;
    if (context && [button,partner].some(id => !single.get(id)!.predicates.includes(context.layer))) continue;
    start();
    evaluator.step([...held,button]);
    const {winners,predicates} = evaluator.step([...held,button,partner]);
    if (context && !predicates.includes(context.layer)) continue;
    for (const stick of ["leftStick","rightStick"] as const) {
      const {priority,miniscreen:output} = winners[stick];
      if (!shared.some(effect => effect.target === stick && effect.priority === priority)) continue;
      if ([button,partner].some(id => single.get(id)!.winners[stick].miniscreen.every((value,i) => value === output[i]))) continue;
      const rows = combinations.get(button) ?? [];
      rows.push({partner,stick,output});
      combinations.set(button,rows);
    }
  }
  return combinations;
}

export function abi3SoloInputOutputs(source:Abi3Source|string, buttons:readonly string[], backends:readonly GlyphProfileBackend[]) {
  const parsed = typeof source === "string" ? parseNativeAbi3Source(source) : source;
  const evaluator = createAbi3ScenarioEvaluator(parsed);
  const rest = evaluator.step([]);
  const results = new Map<string,SoloInputOutput>();
  for (const id of buttons) {
    if (id === "MB1") continue;
    const frame = evaluator.step([id]);
    evaluator.step([]);
    const face:string[] = [], details:string[] = [];
    const stickFaces:SoloInputOutput["stickFaces"] = {};
    const stickOutputs:SoloInputOutput["stickOutputs"] = [];
    for (const button of frame.buttons) {
      const {glyph,label} = digitalPresentation(button,backends);
      face.push(glyph); details.push(label);
    }
    for (const role of frame.activeRoles) {
      const name = abi3RoleName(parsed,role);
      face.push(name); details.push("Modifier " + name);
    }
    for (const stick of ["leftStick","rightStick"] as const) {
      const winner = frame.winners[stick];
      const [x,y] = winner.miniscreen;
      const before = rest.winners[stick].miniscreen;
      if (winner.modifiers.length || x !== before[0] || y !== before[1]) stickOutputs.push({stick, winner});
      if (x === before[0] && y === before[1]) continue;
      const glyph = (stick === "leftStick" ? "L" : "R") + stickArrows[stickDirectionIndex([x,y])];
      stickFaces[stick] = glyph;
      face.push(glyph);
      details.push(abi3StickOutputDescription(stick,[x,y]));
    }
    const {leftStick,rightStick} = frame.winners;
    const leftEffect = leftStick.kind==="fixed" && leftStick.when===rightStick.when &&
      parsed.effects.find(e=>e.target==="leftStick" && e.priority===leftStick.priority);
    const pair = leftEffect && linkedFixedModifier(parsed,leftEffect);
    const linkedModifier = pair && pair.button===id && pair.partner.priority===rightStick.priority ? pair : undefined;
    if (linkedModifier) {
      if (!face.length) face.push(linkedModifier.name);
      details.push(linkedModifier.name+" · Both sticks via hold rule");
    }
    for (const [index,side] of ["L","R"].entries()) {
      if (frame.outputs.triggers[index] === rest.outputs.triggers[index]) continue;
      face.push(side); details.push("Analog " + side + " " + frame.outputs.triggers[index]);
    }
    if (face.length) results.set(id,{
      face:[...new Set(face)].join(" · "), description:details.join(" · "), stickFaces, stickOutputs,
      ...(linkedModifier && {linkedModifier}),
      analogChanged:frame.outputs.triggers.some((value, index) => value !== rest.outputs.triggers[index]),
      ...(frame.buttons.length > 0 && {digital:frame.buttons}),
    });
  }
  return results;
}

/** Construct a small candidate from required holds and verify the whole condition in the real evaluator. */
export function exampleAbi3LayerHold(source:Abi3Source, layer:string):string[] | undefined {
  const rows = new Map(source.predicates.map(row => ["condition:" + row.name,row]));
  const cache = new Map<string,string[][]>();
  const combine = (groups:string[][][]) => groups.reduce<string[][]>((sets,group) =>
    sets.flatMap(a => group.map(b => [...new Set([...a,...b])])).slice(0,64),[[]]);
  function candidates(signal:string):string[][] {
    if (signal === "true") return [[]];
    if (signal.startsWith("original:")) return [[signal.slice(9)]];
    if (signal.startsWith("preSocd:")) {
      const target = signal.slice(8);
      return ABI3_INPUTS.filter(id => id !== "MB1" && (source.preprocessing.remaps.find(row => row.physical === id)?.activates ?? id) === target)
        .map(id => [id]);
    }
    const saved = cache.get(signal);
    if (saved) return saved;
    const row = rows.get(signal);
    if (!row) return [];
    const groups = row.all.map(candidates);
    if (row.any.length) groups.push(row.any.flatMap(candidates));
    const sets = combine(groups);
    cache.set(signal,sets);
    return sets;
  }
  const evaluator = createAbi3ScenarioEvaluator(source);
  return candidates("condition:" + layer).find(keys => evaluator.step(keys).predicates.includes(layer));
}

export function inspectAbi3InputRules(source: Abi3Source) {
  const predicates = new Map(source.predicates.map(row => [row.name, row]));
  const remappedInputs = new Map<string, string[]>();
  for (const input of ABI3_INPUTS) {
    if (input === "MB1") continue;
    const signal = source.preprocessing.remaps.find(row => row.physical === input)?.activates ?? input;
    const inputs = remappedInputs.get(signal) ?? [];
    inputs.push(input);
    remappedInputs.set(signal, inputs);
  }

  function directInputs(signal: string): readonly string[] {
    if (signal.startsWith("original:")) return [signal.slice(9)];
    if (signal.startsWith("preSocd:")) return remappedInputs.get(signal.slice(8)) ?? [];
    return [];
  }
  type Polarity = "held" | "released";
  const predicateInputs = new Map<string, Record<Polarity, ReadonlySet<string>>>();
  function signalInputs(signal: string, polarity: Polarity): Iterable<string> {
    return predicateInputs.get(signal)?.[polarity] ?? (polarity === "held" ? directInputs(signal) : []);
  }
  // ABI3 predicates can only reference earlier predicates.
  for (const row of source.predicates) {
    const positive = [...row.all, ...row.any];
    const collect = (terms: readonly string[], polarity: Polarity) => terms.flatMap(term => [...signalInputs(term, polarity)]);
    predicateInputs.set("condition:" + row.name, {
      held: new Set([...collect(positive, "held"), ...collect(row.none, "released")]),
      released: new Set([...collect(positive, "released"), ...collect(row.none, "held")]),
    });
  }

  function signalText(signal: string): string {
    if (signal === "true") return "Always";
    if (signal === "false") return "Never";
    if (signal.startsWith("original:")) return signal.slice(9) + " held";
    if (signal.startsWith("preSocd:")) {
      const inputs = directInputs(signal);
      if (inputs.length === 0) return signal.slice(8) + " signal has no input";
      return (inputs.length > 1 ? "(" + inputs.join(" or ") + ")" : inputs[0]) + " held after remapping";
    }
    return abi3LayerName(signal.slice(10)) + " active";
  }

  function predicateText(row: Abi3Predicate) {
    const parts = row.all.map(signalText);
    if (row.any.length) parts.push("any of (" + row.any.map(signalText).join(", ") + ")");
    if (row.none.length) parts.push("none of (" + row.none.map(signalText).join(", ") + ")");
    return parts.join(" and ") || "Always";
  }

  function explainCondition(when: string, inline = false): Abi3ConditionExplanation {
    const root = predicates.get(when.slice(10));
    if (!when.startsWith("condition:") || !root) return { text: signalText(when), definitions: [] };
    if (inline) {
      // Imported rules often refer to generated names. Expand small conditions
      // into physical holds, with a bound for profiles that reuse many predicates.
      let remaining = 8;
      function expand(signal: string): string {
        const row = signal.startsWith("condition:") ? predicates.get(signal.slice(10)) : undefined;
        if (!row || --remaining < 0) return signalText(signal);
        const parts = row.all.map(expand);
        if (row.any.length) parts.push("(" + row.any.map(expand).join(" or ") + ")");
        if (row.none.length) parts.push("none of (" + row.none.map(expand).join(", ") + ")");
        return parts.length <= 1 ? parts[0] ?? "Always" : "(" + parts.join(" and ") + ")";
      }
      const text = expand(when);
      if (remaining >= 0) return {text, definitions: []};
    }
    const seen = new Set([root.name]);
    const definitions: Abi3ConditionExplanation["definitions"] = [];
    function collect(row: Abi3Predicate) {
      for (const term of [...row.all, ...row.any, ...row.none]) {
        if (!term.startsWith("condition:")) continue;
        const nested = predicates.get(term.slice(10));
        if (!nested || seen.has(nested.name)) continue;
        seen.add(nested.name);
        definitions.push({ id: nested.name, name: abi3LayerName(nested.name), text: predicateText(nested) });
        collect(nested);
      }
    }
    collect(root);
    return { text: predicateText(root), definitions };
  }

  const byInput = new Map<string, Abi3InputRule[]>();
  function add(rule: Abi3InputRule, inputs: Iterable<string> = []) {
    // Exclusions explain when a rule is blocked, but don't assign that action to the button.
    for (const input of new Set([...signalInputs(rule.when, "held"), ...inputs])) {
      const rules = byInput.get(input) ?? [];
      rules.push(rule);
      byInput.set(input, rules);
    }
  }

  const assignmentsByPredicate = new Map<string, Assignment[]>();
  const inputsByModifier = new Map<string, Set<string>>();
  for (const group of source.groups) {
    for (const row of group.overrides) {
      const assignments = assignmentsByPredicate.get(row.predicate) ?? [];
      assignments.push({ ...row, input: group.physical });
      assignmentsByPredicate.set(row.predicate, assignments);
    }
    for (const bundle of [group.base, ...group.overrides.map(row => row.bundle)]) {
      if (!bundle.modifier) continue;
      const inputs = inputsByModifier.get(bundle.modifier) ?? new Set<string>();
      inputs.add(group.physical);
      inputsByModifier.set(bundle.modifier, inputs);
    }
  }
  for (const [predicate, assignments] of assignmentsByPredicate) {
    add({ kind: "assignments", when: "condition:" + predicate, assignments }, assignments.map(row => row.input));
  }
  for (const effect of source.effects.slice().sort((a, b) => a.priority - b.priority)) {
    add({ kind: "stick", when: effect.when, effect }, effect.modifiers.flatMap(role => [...(inputsByModifier.get(role) ?? [])]));
  }
  for (const trigger of source.triggers.slice().sort((a, b) => a.priority - b.priority)) {
    add({ kind: "trigger", when: trigger.when, trigger });
  }
  const dpadInputs = new Set(source.dpad.routeToDpad ? signalInputs(source.gates.dpad, "held") : []);
  return { byInput, explainCondition, dpadInputs, holdInputs: (signal: string) => signalInputs(signal, "held") };
}
