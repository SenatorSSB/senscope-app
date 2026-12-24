import {createAbi3ScenarioEvaluator, type Abi3Source} from "@senscope/glyph-native";
import {exampleAbi3LayerHold} from "./abi3InputRules";

/** Search only on request. The smallest activating hold may still lose
 * the assignment on the selected button to an earlier rule. */
export function exampleWinningLayer(source:Abi3Source, layer:string, plate:readonly string[], selected?:string) {
  const first = exampleAbi3LayerHold(source,layer);
  const allowed = plate.filter(id => id !== "MB1");
  const group = source.groups.find(row => row.physical === selected && row.overrides.some(o => o.predicate === layer)) ??
    source.groups.find(row => allowed.includes(row.physical) && row.overrides.some(o => o.predicate === layer));
  const active = first?.every(key => allowed.includes(key)) ? first : undefined;
  if (!group) return {held:active ?? [],button:undefined,winning:false};

  const button = group.physical;
  const evaluator = createAbi3ScenarioEvaluator(source);
  const queue:string[][] = [];
  const seen = new Set<string>();
  const trySet = (set:string[]) => {
    const keys = [...new Set(set)].sort();
    const id = keys.join(",");
    if (seen.has(id) || queue.length >= 512) return;
    seen.add(id);
    queue.push(keys);
  };
  // Only the chosen button and buttons referenced by its competing holds
  // can change the winning assignment. Include physical aliases after remap.
  const relevant = new Set([button]);
  const terms = new Set(group.overrides.map(row => "condition:" + row.predicate));
  for (const row of source.predicates.slice().reverse()) {
    if (terms.has("condition:" + row.name)) {
      for (const signal of [...row.all,...row.any,...row.none]) terms.add(signal);
    }
  }
  for (const id of allowed) {
    const logical = source.preprocessing.remaps.find(row => row.physical === id)?.activates ?? id;
    if (terms.has("original:" + id) || terms.has("preSocd:" + logical)) relevant.add(id);
  }
  const choices = allowed.filter(id => relevant.has(id));
  const base = (first ?? []).filter(key => allowed.includes(key));
  if (allowed.includes(button)) trySet([...base,button]);
  trySet(base);
  let activated = active;
  for (const held of queue) {
    evaluator.step([]);
    const frame = evaluator.step(held);
    if (frame.selectedBundles.some(row => row.physical === button && row.predicate === layer)) {
      return {held,button,winning:true};
    }
    if (!activated && frame.predicates.includes(layer)) activated = held;
    for (const key of choices) {
      if (queue.length >= 512) break;
      trySet(held.includes(key) ? held.filter(id => id !== key) : [...held,key]);
    }
  }
  return {held:activated ?? [],button,winning:false};
}
