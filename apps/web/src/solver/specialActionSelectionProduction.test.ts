import { loadIndexedDatasetBundle } from "@senscope/dataset";
import { resolveSpecialActionSelection, type SingleSlotHardConstraint } from "@senscope/domain";
import { evaluateSingleSlotCandidate, solveSingleSlotQuery } from "@senscope/solver";
import { beforeAll, describe, expect, it } from "vitest";
import {
  createCommittedSemanticIndexedDataset,
  createCommittedSemanticParsedDatasetBundle
} from "../test/datasetFixtures";
import {
  applyResolvedOutcomeConstraintsToProState,
  buildProQueryFromState,
  createDefaultProQueryState
} from "./proQuery";
import { buildSourceBackedTargetExplanation } from "./sourceBackedTargetExplanation";
import {
  buildTargetRequirementPresetQuery,
  listTargetRequirementPresets
} from "./targetRequirementPresets";

const labels = {
  NEUTRAL_B: "Neutral-B",
  WEAK_SIDE_B: "Weak Side-B",
  STRONG_SIDE_B: "Strong Side-B",
  UP_B: "Up-B",
  DOWN_B: "Down-B"
} as const;
const contexts = [
  { state: "standing", resolverContext: "STANDING", correction: labels.WEAK_SIDE_B },
  { state: "crouching", resolverContext: "CROUCHING", correction: labels.WEAK_SIDE_B },
  { state: "airborne", resolverContext: "AIRBORNE", correction: labels.DOWN_B }
] as const;
const knownRaw = { raw_x: 194, raw_y: 73 };
const knownOutputId = "left_stick:09580";
const sourcePrefix = "special_action_selection";
type SpecialLabel = (typeof labels)[keyof typeof labels];
type ResolvedConstraint = Extract<SingleSlotHardConstraint, { kind: "resolved_outcome" }>;

const mapId = (state: string) => `${sourcePrefix}.${state}.frame_one`;
const registryId = (state: string) => `${sourcePrefix}_${state}_frame_one_left_stick`;
const isResolvedConstraint = (constraint: SingleSlotHardConstraint): constraint is ResolvedConstraint =>
  constraint.kind === "resolved_outcome";

describe("promoted frame-one B-special action selection", () => {
  let dataset: ReturnType<typeof createCommittedSemanticIndexedDataset>;
  let presets: ReturnType<typeof listTargetRequirementPresets>;

  beforeAll(() => {
    dataset = createCommittedSemanticIndexedDataset();
    presets = listTargetRequirementPresets({ dataset });
  });

  function getPreset(state: string, label: SpecialLabel) {
    const matching = presets.filter((preset) => preset.hardConstraints.some((constraint) =>
      isResolvedConstraint(constraint) && constraint.map_variant_id === mapId(state) &&
      constraint.outcome_label === label
    ));
    expect(matching).toHaveLength(1);
    return matching[0]!;
  }

  function buildQuery(state: string, label: SpecialLabel) {
    return buildTargetRequirementPresetQuery({
      dataset,
      datasetId: dataset.datasetId,
      presetId: getPreset(state, label).id
    });
  }

  it("partitions all raw pairs and output-ID equivalence classes through the keyed lookup", () => {
    const artifacts = createCommittedSemanticParsedDatasetBundle();
    const reversed = loadIndexedDatasetBundle({
      ...artifacts,
      rawToEffective: {
        dataset_id: dataset.datasetId,
        input_source: dataset.inputSource,
        raw_to_effective: [...dataset.rawToEffective].reverse()
      }
    });
    const expected = contexts.map(() => new Map(Object.values(labels).map(
      (label) => [label, new Set<string>()]
    )));
    const distinctIds = new Set<string>();

    for (let raw_x = 0; raw_x <= 255; raw_x++) {
      for (let raw_y = 0; raw_y <= 255; raw_y++) {
        const raw = { raw_x, raw_y };
        const outputId = dataset.getOutputIdForRawCoord(raw);
        if (outputId === undefined || reversed.getOutputIdForRawCoord(raw) !== outputId) {
          throw new Error(`Raw lookup differs at (${raw_x},${raw_y})`);
        }
        const output = dataset.getEffectiveOutput(outputId);
        if (output === undefined) {
          throw new Error(`Missing effective output ${outputId}`);
        }
        distinctIds.add(outputId);

        for (const [index, { state, resolverContext }] of contexts.entries()) {
          const label = labels[resolveSpecialActionSelection(
            resolverContext, output.effective_x, output.effective_y
          )];
          if (dataset.getResolvedOutcome(mapId(state), raw) !== label) {
            throw new Error(`Unexpected ${state} outcome for ${outputId} at (${raw_x},${raw_y})`);
          }
          expected[index]!.get(label)!.add(outputId);
        }
      }
    }

    expect(dataset.rawToEffective).toHaveLength(65_536);
    expect(distinctIds.size).toBe(10_241);
    for (const [index, { state }] of contexts.entries()) {
      const source = dataset.getSemanticSourceByRegistryId(registryId(state));
      expect(source).toMatchObject({
        map_variant_id: mapId(state),
        source_kind: "validated_resolved_outcome_membership"
      });
      const memberships = dataset.getSemanticMembershipsByRegistryId(registryId(state));
      expect(memberships).toHaveLength(5);
      for (const [label, outputIds] of expected[index]!) {
        const matching = memberships.find((membership) => membership.source_outcome_label === label);
        expect(matching?.source_id).toBe(source?.source_id);
        expect(matching?.output_ids).toEqual([...outputIds].sort());
      }
    }
  });

  it("exposes every context and outcome through the target model and query builder", () => {
    const specialPresets = presets.filter((preset) => preset.hardConstraints.some((constraint) =>
      isResolvedConstraint(constraint) && constraint.map_variant_id.startsWith(`${sourcePrefix}.`)
    ));
    expect(specialPresets).toHaveLength(15);
    expect(new Set(specialPresets.map((preset) => preset.id)).size).toBe(15);
    expect(dataset.getMapVariant(mapId("walking"))).toBeUndefined();
    expect(dataset.getMapVariant(mapId("running"))).toBeUndefined();
    expect(dataset.getMapVariant(mapId("dashing"))).toBeUndefined();
    expect(dataset.mapVariants.filter((variant) => variant.map_family_id === sourcePrefix)
      .map((variant) => variant.context.special_input_frame)).toEqual([1, 1, 1]);

    for (const { state } of contexts) {
      const memberships = dataset.getSemanticMembershipsByRegistryId(registryId(state));
      for (const label of Object.values(labels)) {
        const preset = getPreset(state, label);
        const query = buildQuery(state, label);
        expect(query.hard_constraints).toEqual([expect.objectContaining({
          kind: "resolved_outcome",
          map_variant_id: mapId(state),
          outcome_label: label,
          operator: "EQUALS"
        })]);
        const matching = memberships.find((membership) => membership.source_outcome_label === label);
        const sample = matching === undefined ? undefined :
          dataset.getRawSourcesForOutput(matching.output_ids[0]!)[0];
        if (sample === undefined) {
          throw new Error(`Missing ${state} ${label} sample`);
        }
        expect(evaluateSingleSlotCandidate(query, dataset, sample).feasible).toBe(true);

        const explanation = buildSourceBackedTargetExplanation({ dataset, preset });
        expect(explanation.sourceBacked).toBe(true);
        expect(explanation.groupId).toBe("special-attacks");
        expect(explanation.requiredSourceOutcomeLabels).toEqual([label]);
        expect(explanation.sourceReferences).toEqual(expect.arrayContaining([
          expect.objectContaining({
            mapVariantId: mapId(state),
            registryId: registryId(state),
            sourceId: matching?.source_id,
            sourceOutcomeLabel: label,
            ruleProvenance: expect.objectContaining({
              input_frame: 1,
              owner_decision_path: expect.stringContaining("FRAME_ONE_APPROVAL"),
              direct_manual_output_id_count: 4913,
              additional_mirrored_output_id_count: 4808,
              generated_output_id_count: 10241
            })
          })
        ]));
        expect(explanation.scopeLabels.join(" ")).toMatch(/frame[ -]one|\bf1\b/i);
      }
    }
  });

  it("recommends a raw member of the cross-context conjunction and preserves the manual correction", () => {
    const equivalents = dataset.getRawSourcesForOutput(knownOutputId);
    expect(equivalents).toContainEqual(knownRaw);
    expect(equivalents).toHaveLength(4);
    for (const { state, correction } of contexts) {
      const query = buildQuery(state, correction);
      for (const raw of equivalents) {
        expect(dataset.getResolvedOutcome(mapId(state), raw)).toBe(correction);
        expect(evaluateSingleSlotCandidate(query, dataset, raw)).toMatchObject({
          output_id: knownOutputId,
          feasible: true
        });
      }
    }

    const constraints = contexts.flatMap(({ state, correction }) =>
      buildQuery(state, correction).hard_constraints.filter(isResolvedConstraint)
    );
    expect(constraints).toHaveLength(3);
    const state = applyResolvedOutcomeConstraintsToProState({
      state: createDefaultProQueryState(),
      constraints
    });
    const built = buildProQueryFromState({ datasetId: dataset.datasetId, state });
    if (built.status !== "success") {
      throw new Error(built.errors.join(", "));
    }

    const rejected = { raw_x: 188, raw_y: 78 }; // Effective (102, -79).
    const result = solveSingleSlotQuery({
      ...built.query,
      search_space: "CANDIDATE_SUBSET",
      candidate_subset: [...equivalents, rejected]
    }, dataset);
    expect(result.feasible_count).toBe(equivalents.length);
    expect(result.best_candidate?.output_id).toBe(knownOutputId);
    expect(result.candidates.map((candidate) => candidate.raw_coord)).toEqual(
      expect.arrayContaining([...equivalents])
    );
  });
});
