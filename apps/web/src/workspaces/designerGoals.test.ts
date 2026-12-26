import type { EffectiveOutput, SingleSlotQuery } from "@senscope/domain";
import { createSingleSlotHardConstraintMatcher, solveSingleSlotQuery, type SingleSlotSolverDataset } from "@senscope/solver";
import { expect, it } from "vitest";
import { buildTargetRequirementQuery } from "../solver/targetRequirementPresets";
import { createCommittedSemanticIndexedDataset } from "../test/datasetFixtures";
import { buildDesignerQuery, designerGoalPresets, designGoalChoices, preferDesignerSide } from "./designerGoals";

it("offers the standing neutral lookup as individual goals and matches every raw position", () => {
  const data = createCommittedSemanticIndexedDataset();
  const presets = designerGoalPresets(data);
  const choices = designGoalChoices(presets, data);
  const neutral = choices.filter(choice => choice.path.join("/") === "Attacks/Standing/Neutral stick");
  const forward = choices.filter(choice => choice.path.join("/") === "Attacks/Standing/6 - Forward");
  const map = "grounded_attacks.standing.neutral";
  expect(neutral.map(choice => choice.label)).toEqual(data.getOutcomeLabels(map).filter(label => label !== "No Attack"));
  expect(new Set(neutral.map(choice => choice.id)).size).toBe(13);
  expect(forward.length).toBeGreaterThan(0);
  expect(neutral.map(choice => choice.label)).toEqual(expect.arrayContaining(forward.map(choice => choice.label)));
  expect(choices.filter(choice => choice.defaultContext)).toEqual(neutral);
  expect(choices.some(choice => choice.label === "Avoid smash attacks")).toBe(false);

  const matchers = new Map(neutral.map(choice => {
    const preset = presets.find(item => item.id === choice.id)!;
    const query = buildTargetRequirementQuery(data.datasetId, preset);
    expect(query.hard_constraints).toEqual([expect.objectContaining({
      kind: "resolved_outcome", map_variant_id: map, outcome_label: choice.label, operator: "EQUALS",
    })]);
    return [choice.label, createSingleSlotHardConstraintMatcher(query, data)] as const;
  }));
  const center = { raw_x: 128, raw_y: 128 };
  expect(data.getResolvedOutcome(map, center)).toBe("No Attack");
  expect([...matchers.values()].some(matches => matches(center))).toBe(false);
  expect(matchers.get("Jab")!({ raw_x: 129, raw_y: 128 })).toBe(true);
  expect(data.rawToEffective.find(point => {
    const outcome = data.getResolvedOutcome(map, point);
    return !outcome || (outcome !== "No Attack" && !matchers.get(outcome)?.(point));
  })).toBeUndefined();
}, 15000);

const query: SingleSlotQuery = {
  query_id: "example",
  dataset_id: "example",
  controller_family: "example",
  input_source: "LEFT_STICK",
  target_direction_key: 6,
  search_space: "ALL_RAW_COORDS",
  hard_constraints: [{ kind: "effective_range", constraint_id: "minimum", field: "effective_x", range: { min: 10 } }],
  soft_objectives: [],
};
const outputs: EffectiveOutput[] = [8, 25, 80].map(value => ({
  output_id: String(value), input_source: "LEFT_STICK", effective_x: value, effective_y: 0,
  angle_value: null, radius_value: null, angle_source: "unknown", radius_source: "unknown", uniqueness: "unique",
}));
const dataset: SingleSlotSolverDataset = {
  datasetId: query.dataset_id,
  inputSource: "LEFT_STICK",
  rawToEffective: outputs.map((point, index) => ({
    input_source: "LEFT_STICK", raw_x: index, raw_y: 0, output_id: point.output_id,
  })),
  getOutputIdForRawCoord: ({ raw_x }) => outputs[raw_x]?.output_id,
  getEffectiveOutput: id => outputs.find(point => point.output_id === id),
  getScalarMetric: (id, metric) => metric === "capped_l2_output_magnitude"
    ? { output_id: id, metric_id: metric, value: Number(id), formula_id: "fixture", source: "derived" }
    : undefined,
  getMapVariant: () => undefined,
  getResolvedOutcome: () => undefined,
  getOutcomeGroup: () => undefined,
};

it("recommends the greatest effective magnitude when the chosen goals only filter", () => {
  const combined = buildDesignerQuery([query, { ...query, query_id: "second" }])!;
  const found = solveSingleSlotQuery(combined, dataset);
  expect(found.feasible_count).toBe(2);
  expect(found.best_candidate?.output_id).toBe("80");
});

it("keeps an explicitly selected slow-output objective", () => {
  const slow: SingleSlotQuery = { ...query, soft_objectives: [{
    objective_id: "slow", goal: "MINIMIZE", source: { kind: "effective_field", field: "effective_x" }, weight: 1,
  }] };
  const found = solveSingleSlotQuery(buildDesignerQuery([query, slow])!, dataset);
  expect(found.best_candidate?.output_id).toBe("25");
});

it("uses the preferred side only as a tiebreaker for an explicit ranking", () => {
  const coordinates = new Map([[40, "80"], [160, "25"], [220, "80"]]);
  const rankingDataset: SingleSlotSolverDataset = {
    ...dataset,
    rawToEffective: Array.from(coordinates, ([raw_x, output_id]) => ({
      input_source: "LEFT_STICK", raw_x, raw_y: 0, output_id,
    })),
    getOutputIdForRawCoord: ({ raw_x }) => coordinates.get(raw_x),
  };
  const ranked = solveSingleSlotQuery(buildDesignerQuery([query])!, rankingDataset);
  expect(preferDesignerSide(ranked, 3, true).candidates.map(candidate => candidate.raw_coord.raw_x))
    .toEqual([220, 40, 160]);
  expect(preferDesignerSide(ranked, 1, true).candidates.map(candidate => candidate.raw_coord.raw_x))
    .toEqual([40, 220, 160]);
});
