import { createAbi3ScenarioEvaluator, type Abi3Axis, type Abi3Effect, type Abi3Source } from "@senscope/glyph-native";
import { exampleAbi3LayerHold } from "./abi3InputRules";
import { insertStickEffect, linkActivation, orderedEffects, readActivation, type Activation } from "./abi3HoldRules";
import { removeUnusedParts } from "./abi3References";

export type ModifierCombinationDraft = {
  required: string[];
  excluded: string[];
  asset: string;
  conditions?: Activation;
  xSource?: Abi3Effect["xSource"];
  ySource?: Abi3Effect["ySource"];
  requireAxes?: Abi3Axis[];
  neutralAxes?: Abi3Axis[];
  before?: number;
};

// Keep imported physical and remapped signals intact when editing named conditions.
export function modifierActivation(source:Abi3Source,effect?:Abi3Effect) {
  const gate = readActivation(source,effect?.when ?? "true");
  if (!gate.part && gate.when.startsWith("condition:")) {
    return {...gate,when:"true",require:[gate.when.slice(10)]};
  }
  return gate;
}

function releaseActivation(next:Abi3Source,effect:Abi3Effect) {
  const {part} = readActivation(next,effect.when);
  if (part?.startsWith("HoldPart_Link_")) removeUnusedParts(next,new Set([part]));
}

export function removeModifierRule(source:Abi3Source, effect:Abi3Effect) {
  if (!source.effects.includes(effect) || !effect.modifiers.length || effect.priority===255) {
    throw new Error("Open this modifier rule again before removing it.");
  }
  const next = {...source,effects:source.effects.filter(row=>row!==effect)};
  releaseActivation(next,effect);
  return next;
}

/** Move a whole selection in display order. Reuse its stick's priority numbers, including any gaps.
 * Leave the native fallback, unrelated rules and record order alone. */
export function moveStickRules(source: Abi3Source, target: Abi3Effect["target"], selected: readonly Abi3Effect[], before?: Abi3Effect) {
  const rules = orderedEffects(source,target);
  const picked = new Set(selected);
  const group = rules.filter(row=>picked.has(row));
  const others = rules.filter(row=>!picked.has(row));
  const at = before ? others.indexOf(before) : others.length;
  if (!group.length || group.length!==picked.size || at<0) throw new Error("The priorities changed. Select the rules again.");
  others.splice(at,0,...group);
  const moved = new Map(others.map((row,index)=>[row,rules[index]!.priority]));
  return {...source,effects:source.effects.map(row=>{
    const priority = moved.get(row);
    return priority === undefined || priority === row.priority ? row : {...row,priority};
  })};
}

/** Put a new combination above the individual assignments it depends on.
 * A gated variation also belongs above an unconditional rule for the same holds. */
export function writeModifierCombination(source: Abi3Source, target: Abi3Effect["target"], draft: ModifierCombinationDraft,
  existing?: Abi3Effect) {
  const {required, excluded, asset} = draft;
  const points = source.assets[asset];
  if (!points || !required.length) throw new Error("Choose a modifier and an output.");
  const roles = [...required,...excluded];
  if (new Set(roles).size !== roles.length || roles.some(role=>!source.modifiers.includes(role))) {
    throw new Error("Choose different assigned modifiers to hold and release.");
  }
  if (existing && (existing.target !== target || !source.effects.includes(existing) || !existing.modifiers.length || existing.priority===255)) {
    throw new Error("This rule changed. Open it again.");
  }
  const keepRouting = existing && source.assets[existing.asset]?.length === points.length;
  const next = {...source,predicates:source.predicates.slice()};
  const gate = modifierActivation(source,existing);
  const {require=[],block=[]} = draft.conditions ?? gate;
  let when = existing?.when ?? "true";
  if (require.join()!==gate.require.join() || block.join()!==gate.block.join()) {
    if (gate.when==="true" && require.length===1 && !block.length) {
      if (!source.predicates.some(row=>row.name===require[0])) throw new Error("Choose a condition available in this profile.");
      when = "condition:"+require[0];
    } else when = linkActivation(next,gate.when,{require,block});
  }
  const effect: Abi3Effect = {
    ...existing, target, priority: existing?.priority ?? 0, asset, when, modifiers: required,
    xSource: draft.xSource ?? (keepRouting ? existing.xSource : points.length === 1 ? "neutralX" : target === "leftStick" ? "lsX" : "rsX"),
    ySource: draft.ySource ?? (keepRouting ? existing.ySource : points.length === 1 ? "neutralY" : target === "leftStick" ? "lsY" : "rsY"),
  };
  if (excluded.length || existing?.excludeModifiers) effect.excludeModifiers = excluded;
  if (draft.requireAxes) effect.requireAxes = draft.requireAxes;
  if (draft.neutralAxes) effect.neutralAxes = draft.neutralAxes;
  const rules = orderedEffects(source,target);
  const anchor = rules.find(row=>row.priority===draft.before);
  if (draft.before!==undefined && (!anchor || anchor===existing)) throw new Error("Choose another rule to move above.");
  if (existing) {
    next.effects = source.effects.map(row => row===existing ? effect : row);
    if (existing.when!==when) releaseActivation(next,existing);
    if (!anchor) return {source:next,effect};
    const moved = moveStickRules(next,target,[effect],anchor);
    return {source:moved,effect:moved.effects[next.effects.indexOf(effect)]!};
  }
  const gated = when!=="true" || excluded.length || effect.requireAxes?.length || effect.neutralAxes?.length;
  const before = anchor ? rules.indexOf(anchor) : rules.findIndex(row => row.modifiers.length > 0 &&
    row.modifiers.every(role => required.includes(role)) && (row.modifiers.length < required.length ||
      (gated && row.when==="true" && !row.excludeModifiers?.length && !row.requireAxes?.length && !row.neutralAxes?.length)));
  const index = before < 0 ? rules.length : before;
  insertStickEffect(next,effect,index);
  return {source:next,effect};
}

/** Search representative assignments for a winning example, including the named gate.
 * If none wins, still show the holds and the rule that takes priority. */
export function exampleModifierCombination(source:Abi3Source, roles:readonly string[], available:readonly string[], effect?:Abi3Effect) {
  const evaluator = createAbi3ScenarioEvaluator(source);
  const options = roles.map(role => source.groups.flatMap(group => {
    if (!available.includes(group.physical)) return [];
    const holds = group.base.modifier === role ? [[group.physical]] : [];
    for (const override of group.overrides) {
      if (override.bundle.modifier !== role) continue;
      const required = exampleAbi3LayerHold(source,override.predicate);
      if (required?.every(input => available.includes(input))) holds.push([...new Set([...required,group.physical])]);
    }
    return holds;
  }));
  const gate = effect?.when;
  const keys = gate?.startsWith("condition:") ? exampleAbi3LayerHold(source,gate.slice(10)) :
    gate?.startsWith("original:") ? [gate.slice(9)] : [];
  if (keys?.length && keys.every(input=>available.includes(input))) options.push([keys]);
  for (const axis of effect?.requireAxes ?? []) {
    const stick = axis.startsWith("ls") ? "leftStick" : "rightStick";
    const choices = source.groups.filter(group=>available.includes(group.physical) && group.base.directions.some(
      direction=>direction.startsWith(stick) && (/Left|Right/.test(direction)===axis.endsWith("Horizontal"))));
    if (choices.length) options.push(choices.map(group=>[group.physical]));
  }
  const candidates = options.reduce<string[][]>((lists, holds) =>
    lists.flatMap(list => holds.map(keys => [...new Set([...list,...keys])])).slice(0,64),[[]]);
  let fallback:string[] | undefined;
  for (const held of candidates) {
    evaluator.step([]);
    const frame = evaluator.step(held);
    if (!roles.every(role => frame.activeRoles.includes(role))) continue;
    if (!effect || frame.winners[effect.target].priority===effect.priority) return held;
    fallback ??= held;
  }
  return fallback;
}
