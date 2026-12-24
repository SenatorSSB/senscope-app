import { createAbi3ScenarioEvaluator, type Abi3Source, type Abi3Effect } from "@senscope/glyph-native";

// For a suggested simultaneous hold, look for a single release that changes
// the winner. Keep the affected button down when comparing sublayers.
export function contrastingRelease(source:Abi3Source,held:readonly string[],
  target:{stick:Abi3Effect["target"]}|{layer:string}) {
  if (held.length < 2) return;
  const evaluator = createAbi3ScenarioEvaluator(source);
  const initial = evaluator.step(held);
  const affected = "layer" in target ? initial.selectedBundles.filter(row=>row.predicate===target.layer) : [];
  for (const key of held) {
    if (affected.some(row=>row.physical===key)) continue;
    const after = evaluator.step({release:[key]});
    if ("stick" in target ? initial.winners[target.stick].priority !== after.winners[target.stick].priority :
        affected.some(row=>after.selectedBundles.find(next=>next.physical===row.physical)?.predicate !== row.predicate)) return key;
    // Reset SOCD history between alternatives.
    evaluator.step([]);
    evaluator.step(held);
  }
  return undefined;
}
