import type { IndexedDataset } from "@senscope/dataset";
import type { EffectiveOutput } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import { noStrongInputEffectiveBounds } from "./noStrongInputThresholds";
import {
  evaluateRequirementQuery,
  type RequirementCandidateSeed,
  type RequirementObjective,
  type RequirementPredicate,
  type RequirementProvenance,
  type RequirementQuery
} from "./requirementQueryEvaluator";

describe("requirement query evaluator", () => {
  it("accepts a candidate seed and effective-output bounds predicate", () => {
    const result = evaluateRequirementQuery(
      mockDataset(
        [
          effectiveOutput("inside", 84, 86),
          effectiveOutput("outside", 85, 0)
        ],
        { inside: 84, outside: 85 }
      ),
      query({
        seedOutputIds: ["inside", "outside"],
        includePredicates: [noStrongInputBoundsPredicate()],
        sampleLimit: 5
      })
    );

    expect(result.candidateSeedSummary).toMatchObject({
      kind: "scalar_preset_candidate_seed",
      candidateCount: 2
    });
    expect(result.includedCandidateCount).toBe(1);
    expect(result.excludedCandidateCount).toBe(1);
    expect(result.rankedCandidates.map((candidate) => candidate.outputId)).toEqual([
      "inside"
    ]);
  });

  it("filters candidates with include and exclude predicates", () => {
    const result = evaluateRequirementQuery(
      mockDataset(
        [
          effectiveOutput("inside-a", 10, 0),
          effectiveOutput("inside-b", 20, 0),
          effectiveOutput("outside", 90, 0)
        ],
        { "inside-a": 10, "inside-b": 20, outside: 90 }
      ),
      query({
        seedOutputIds: ["inside-a", "inside-b", "outside"],
        includePredicates: [noStrongInputBoundsPredicate()],
        excludePredicates: [outputIdSetPredicate(["inside-b"])],
        sampleLimit: 5
      })
    );

    expect(result.rankedCandidates.map((candidate) => candidate.outputId)).toEqual([
      "inside-a"
    ]);
    expect(result.predicateSummaries).toEqual([
      expect.objectContaining({
        predicateId: "no-strong-input-bounds",
        polarity: "include",
        passedCount: 2,
        failedCount: 1
      }),
      expect.objectContaining({
        predicateId: "excluded-output-ids",
        polarity: "exclude",
        passedCount: 1,
        failedCount: 1
      })
    ]);
    expect(result.removedSamples.map((sample) => sample.outputId)).toEqual([
      "outside",
      "inside-b"
    ]);
  });

  it("summarizes include and exclude output_id-set predicates with capped samples", () => {
    const result = evaluateRequirementQuery(
      mockDataset(
        [
          effectiveOutput("a", 0, 0),
          effectiveOutput("b", 0, 0),
          effectiveOutput("c", 0, 0),
          effectiveOutput("d", 0, 0)
        ],
        { a: 1, b: 2, c: 3, d: 4 }
      ),
      query({
        seedOutputIds: ["a", "b", "c", "d"],
        includePredicates: [outputIdSetPredicate(["c", "b", "a"], "included-set")],
        excludePredicates: [outputIdSetPredicate(["b", "d"], "excluded-set")],
        sampleLimit: 2
      })
    );

    expect(result.rankedCandidates.map((candidate) => candidate.outputId)).toEqual([
      "c",
      "a"
    ]);
    expect(result.predicateSummaries).toEqual([
      expect.objectContaining({
        predicateId: "included-set",
        kind: "output_id_set",
        polarity: "include",
        passedCount: 3,
        failedCount: 1,
        outputIdSetSize: 3,
        sampleOutputIds: ["c", "b"],
        provenanceSourceKind: "manual_output_id_set",
        validationStatus: "experimental",
        limitations: ["Output ID set predicates are membership checks."]
      }),
      expect.objectContaining({
        predicateId: "excluded-set",
        kind: "output_id_set",
        polarity: "exclude",
        passedCount: 2,
        failedCount: 1,
        outputIdSetSize: 2,
        sampleOutputIds: ["b", "d"]
      })
    ]);
  });

  it("ranks by horizontal_component_magnitude descending", () => {
    const result = evaluateRequirementQuery(
      mockDataset(
        [
          effectiveOutput("weak", 10, 0),
          effectiveOutput("strong", 84, 0),
          effectiveOutput("middle", 50, 0)
        ],
        { weak: 10, strong: 84, middle: 50 }
      ),
      query({
        seedOutputIds: ["weak", "strong", "middle"],
        includePredicates: [noStrongInputBoundsPredicate()],
        sampleLimit: 5
      })
    );

    expect(result.rankedCandidates.map((candidate) => candidate.outputId)).toEqual([
      "strong",
      "middle",
      "weak"
    ]);
  });

  it("uses output_id ascending as deterministic tie-break", () => {
    const result = evaluateRequirementQuery(
      mockDataset(
        [effectiveOutput("tie-b", 70, 0), effectiveOutput("tie-a", -70, 0)],
        { "tie-b": 70, "tie-a": 70 }
      ),
      query({
        seedOutputIds: ["tie-b", "tie-a"],
        includePredicates: [noStrongInputBoundsPredicate()],
        sampleLimit: 5
      })
    );

    expect(result.rankedCandidates.map((candidate) => candidate.outputId)).toEqual([
      "tie-a",
      "tie-b"
    ]);
  });

  it("sorts closest-angle objectives by circular angular distance ascending", () => {
    const result = evaluateRequirementQuery(
      mockDataset(
        [
          effectiveOutput("ten-deg", 0, 0),
          effectiveOutput("wraparound", 0, 0),
          effectiveOutput("one-deg", 0, 0)
        ],
        {
          "ten-deg": { angle_from_horizontal_deg: 10 },
          wraparound: { angle_from_horizontal_deg: 359 },
          "one-deg": { angle_from_horizontal_deg: 1 }
        }
      ),
      query({
        seedOutputIds: ["ten-deg", "wraparound", "one-deg"],
        objectives: [closestAngleObjective("angle_from_horizontal_deg", 0)],
        sampleLimit: 5
      })
    );

    expect(result.rankedCandidates.map((candidate) => candidate.outputId)).toEqual([
      "one-deg",
      "wraparound",
      "ten-deg"
    ]);
    expect(result.rankedCandidates.map((candidate) => candidate.objectiveValues)).toEqual([
      { "closest-angle": 1 },
      { "closest-angle": 1 },
      { "closest-angle": 10 }
    ]);
  });

  it("normalizes closest-angle targets and handles 359 degrees as 1 degree from 0", () => {
    const result = evaluateRequirementQuery(
      mockDataset(
        [effectiveOutput("near-wrap", 0, 0), effectiveOutput("far", 0, 0)],
        {
          "near-wrap": { angle_from_horizontal_deg: 359 },
          far: { angle_from_horizontal_deg: 180 }
        }
      ),
      query({
        seedOutputIds: ["far", "near-wrap"],
        objectives: [closestAngleObjective("angle_from_horizontal_deg", 360)],
        sampleLimit: 5
      })
    );

    expect(result.rankedCandidates[0]?.outputId).toBe("near-wrap");
    expect(result.rankedCandidates[0]?.objectiveValues["closest-angle"]).toBe(1);
    expect(result.objectiveSummaries[0]).toEqual(
      expect.objectContaining({
        kind: "closest_angle",
        metricId: "angle_from_horizontal_deg",
        targetDeg: 0,
        direction: "ascending",
        tieBreak: "output_id_ascending"
      })
    );
  });

  it("supports special move angle as a separate closest-angle metric", () => {
    const result = evaluateRequirementQuery(
      mockDataset(
        [effectiveOutput("general-near", 0, 0), effectiveOutput("special-near", 0, 0)],
        {
          "general-near": {
            angle_from_horizontal_deg: 90,
            special_angle_from_horizontal_deg: 10
          },
          "special-near": {
            angle_from_horizontal_deg: 10,
            special_angle_from_horizontal_deg: 90
          }
        }
      ),
      query({
        seedOutputIds: ["general-near", "special-near"],
        objectives: [closestAngleObjective("special_angle_from_horizontal_deg", 90)],
        sampleLimit: 5
      })
    );

    expect(result.rankedCandidates.map((candidate) => candidate.outputId)).toEqual([
      "special-near",
      "general-near"
    ]);
  });

  it("diagnoses non-angle metrics used by closest-angle objectives", () => {
    const result = evaluateRequirementQuery(
      mockDataset([effectiveOutput("candidate", 0, 0)], {
        candidate: { horizontal_component_magnitude: 10 }
      }),
      query({
        seedOutputIds: ["candidate"],
        objectives: [
          {
            ...closestAngleObjective("angle_from_horizontal_deg", 45),
            metricId: "horizontal_component_magnitude"
          } as unknown as RequirementObjective
        ],
        sampleLimit: 5
      })
    );

    expect(result.rankedCandidateCount).toBe(1);
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        severity: "error",
        code: "unsupported_angle_metric",
        sourceId: "closest-angle"
      })
    );
  });

  it("preserves diagnostics, provenance, and limitations", () => {
    const result = evaluateRequirementQuery(
      mockDataset([effectiveOutput("known", 0, 0)], { known: 1 }),
      query({
        seedOutputIds: ["known", "missing"],
        includePredicates: [noStrongInputBoundsPredicate()],
        sampleLimit: 5,
        limitations: ["Query-level limitation."]
      })
    );

    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        code: "effective_output_lookup_missing",
        sourceId: "no-strong-input-bounds"
      })
    );
    expect(result.provenance).toMatchObject({
      sourceKind: "test_requirement_query",
      represents: "eligibility"
    });
    expect(result.limitations).toEqual(
      expect.arrayContaining([
        "Query-level limitation.",
        "No-strong-input remains a conservative effective-output eligibility envelope.",
        "Requirement query evaluation is an output_id candidate evaluation over dataset facts."
      ])
    );
  });

  it("caps result samples without changing counts", () => {
    const result = evaluateRequirementQuery(
      mockDataset(
        [
          effectiveOutput("a", 10, 0),
          effectiveOutput("b", 20, 0),
          effectiveOutput("c", 30, 0),
          effectiveOutput("d", 90, 0)
        ],
        { a: 10, b: 20, c: 30, d: 90 }
      ),
      query({
        seedOutputIds: ["a", "b", "c", "d"],
        includePredicates: [noStrongInputBoundsPredicate()],
        sampleLimit: 2
      })
    );

    expect(result.candidateCount).toBe(4);
    expect(result.includedCandidateCount).toBe(3);
    expect(result.rankedCandidateCount).toBe(3);
    expect(result.candidateSeedSummary.sampleOutputIds).toEqual(["a", "b"]);
    expect(result.rankedCandidates).toHaveLength(2);
    expect(result.removedSamples).toHaveLength(1);
  });

  it("keeps wording away from final-outcome and backend-specific claims", () => {
    const result = evaluateRequirementQuery(
      mockDataset([], {}),
      query({
        seedOutputIds: [],
        includePredicates: [noStrongInputBoundsPredicate()],
        sampleLimit: 5
      })
    );
    const text = [
      result.label,
      result.candidateSeedSummary.label,
      ...result.limitations,
      ...result.diagnostics.map((diagnostic) => diagnostic.message)
    ].join(" ");

    expect(text).not.toMatch(/final_outcome|final gameplay outcome/i);
    expect(text).not.toMatch(/Smash Box|Glyph|HayBox|Designer|firmware/i);
  });

  it("uses configured bounds instead of no-strong-input-specific thresholds", () => {
    const result = evaluateRequirementQuery(
      mockDataset(
        [
          effectiveOutput("custom-inside", 5, 0),
          effectiveOutput("custom-outside", 6, 0)
        ],
        { "custom-inside": 5, "custom-outside": 6 }
      ),
      query({
        seedOutputIds: ["custom-inside", "custom-outside"],
        includePredicates: [
          {
            kind: "effective_output_bounds",
            predicateId: "custom-tight-bounds",
            label: "Custom tight bounds",
            bounds: {
              minEffectiveX: -5,
              maxEffectiveX: 5,
              minEffectiveY: -1,
              maxEffectiveY: 1
            },
            provenance: provenance("test_bounds", ["custom-tight-bounds"]),
            limitations: ["Custom bounds are supplied by the query."]
          }
        ],
        sampleLimit: 5
      })
    );

    expect(result.rankedCandidates.map((candidate) => candidate.outputId)).toEqual([
      "custom-inside"
    ]);
  });
});

function query(options: {
  seedOutputIds: readonly string[];
  includePredicates?: readonly RequirementPredicate[];
  excludePredicates?: readonly RequirementPredicate[];
  objectives?: readonly RequirementObjective[];
  sampleLimit: number;
  limitations?: readonly string[];
}): RequirementQuery {
  return {
    queryId: "test-requirement-query",
    label: "Selected preset plus no-strong-input requirement query",
    inputSource: "LEFT_STICK",
    candidateSeed: scalarPresetSeed(options.seedOutputIds),
    includePredicates: options.includePredicates ?? [],
    excludePredicates: options.excludePredicates ?? [],
    objectives: options.objectives ?? [
      {
        kind: "maximize_metric",
        objectiveId: "maximize-horizontal-component",
        label: "Maximize horizontal component",
        metricId: "horizontal_component_magnitude",
        provenance: provenance("compiled_dataset_scalar_metric", [
          "horizontal_component_magnitude"
        ]),
        limitations: ["Scalar objectives rank candidates only."]
      },
      {
        kind: "deterministic_tie_break",
        objectiveId: "output-id-tie-break",
        label: "Output ID tie-break",
        field: "output_id",
        direction: "ascending",
        provenance: provenance("app_local_evaluator", ["output_id"]),
        limitations: ["Tie-breaks are deterministic by output_id ascending."]
      }
    ],
    context: {
      game: "SSBU",
      inputSource: "LEFT_STICK",
      situation: "generic"
    },
    provenance: provenance("test_requirement_query", ["test-query"], "eligibility"),
    limitations: options.limitations ?? [],
    sampleLimit: options.sampleLimit
  };
}

function scalarPresetSeed(outputIds: readonly string[]): RequirementCandidateSeed {
  return {
    kind: "scalar_preset_candidate_seed",
    seedId: "horizontal-control-distance-over-60",
    label: "Horizontal control distance",
    outputIds,
    presetId: "horizontal-control-distance-over-60",
    metricId: "horizontal_component_magnitude",
    provenance: provenance("app_local_scalar_preset", [
      "horizontal_component_magnitude"
    ]),
    limitations: ["Scalar-derived presets are candidate seeds."]
  };
}

function noStrongInputBoundsPredicate(): RequirementPredicate {
  return {
    kind: "effective_output_bounds",
    predicateId: "no-strong-input-bounds",
    label: "No-strong-input bounds",
    bounds: noStrongInputEffectiveBounds,
    provenance: provenance("params_threshold_interpretation", [
      "no-strong-input"
    ]),
    limitations: [
      "No-strong-input remains a conservative effective-output eligibility envelope."
    ]
  };
}

function outputIdSetPredicate(
  outputIds: readonly string[],
  predicateId = "excluded-output-ids"
): RequirementPredicate {
  return {
    kind: "output_id_set",
    predicateId,
    label: "Excluded output IDs",
    outputIds,
    provenance: provenance("manual_output_id_set", [predicateId]),
    limitations: ["Output ID set predicates are membership checks."]
  };
}

function closestAngleObjective(
  metricId: "angle_from_horizontal_deg" | "special_angle_from_horizontal_deg",
  targetDeg: number
): RequirementObjective {
  return {
    kind: "closest_angle",
    objectiveId: "closest-angle",
    label: `Closest to ${targetDeg}°`,
    metricId,
    targetDeg,
    direction: "ascending",
    tieBreak: "output_id_ascending",
    provenance: provenance("compiled_dataset_scalar_metric", [metricId]),
    limitations: ["Closest-angle objectives rank candidates by degree distance."]
  };
}

function provenance(
  sourceKind: string,
  sourceIds: readonly string[],
  represents: RequirementProvenance["represents"] = "candidate_seed"
): RequirementProvenance {
  return {
    sourceKind,
    sourceIds,
    description: `${sourceKind} test provenance`,
    validationStatus: "experimental",
    represents
  };
}

function mockDataset(
  effectiveOutputs: readonly EffectiveOutput[],
  scalarMetrics: Record<string, number | Record<string, number>>
): IndexedDataset {
  const effectiveOutputById = new Map(
    effectiveOutputs.map((output) => [output.output_id, output])
  );

  return {
    effectiveOutputs,
    indexes: {
      effectiveOutputById
    },
    getEffectiveOutput(outputId: string) {
      return effectiveOutputById.get(outputId);
    },
    getScalarMetric(outputId: string, metricId = "horizontal_component_magnitude") {
      const metricValue = scalarMetrics[outputId];
      const value =
        typeof metricValue === "number" ? metricValue : metricValue?.[metricId];
      return value === undefined
        ? undefined
        : { metric_id: metricId, value };
    }
  } as unknown as IndexedDataset;
}

function effectiveOutput(
  outputId: string,
  effectiveX: number,
  effectiveY: number
): EffectiveOutput {
  return {
    output_id: outputId,
    input_source: "LEFT_STICK",
    effective_x: effectiveX,
    effective_y: effectiveY,
    angle_value: null,
    radius_value: null,
    angle_source: "unknown",
    radius_source: "unknown",
    uniqueness: "non_unique"
  };
}
