import type { IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import { semanticCandidateSetsToSmashBoxDesiredFunctions } from "./semanticTargetCandidateAdapter";
import {
  generateManualParamsResolverCandidateSet,
  manualParamsRulePredicateMatches,
  specialOutcomeMatchesRequest,
  type ManualParamsFunctionResolver,
  type ManualParamsResolverCandidateRequest,
  type ManualParamsRulePredicate,
  type SpecialFunctionOutcome
} from "./manualParamsResolverCandidateGenerator";

describe("specialOutcomeMatchesRequest", () => {
  it("handles exact strength", () => {
    expect(
      specialOutcomeMatchesRequest(outcome("SIDE", "WEAK"), {
        family: "SPECIAL",
        direction: "SIDE",
        strength: "WEAK"
      })
    ).toBe(true);
    expect(
      specialOutcomeMatchesRequest(outcome("SIDE", "WEAK"), {
        family: "SPECIAL",
        direction: "SIDE",
        strength: "STRONG"
      })
    ).toBe(false);
  });

  it("handles ANY strength", () => {
    expect(
      specialOutcomeMatchesRequest(outcome("SIDE", "WEAK"), {
        family: "SPECIAL",
        direction: "SIDE",
        strength: "ANY"
      })
    ).toBe(true);
  });

  it("handles omitted strength", () => {
    expect(
      specialOutcomeMatchesRequest(outcome("SIDE", "STRONG"), {
        family: "SPECIAL",
        direction: "SIDE"
      })
    ).toBe(true);
  });

  it("rejects wrong direction", () => {
    expect(
      specialOutcomeMatchesRequest(outcome("SIDE", "WEAK"), {
        family: "SPECIAL",
        direction: "DOWN",
        strength: "WEAK"
      })
    ).toBe(false);
  });
});

describe("manualParamsRulePredicateMatches", () => {
  it("matches output_id_set predicates", () => {
    const predicate: ManualParamsRulePredicate = {
      kind: "output_id_set",
      outputIds: ["side-output"]
    };

    expect(
      manualParamsRulePredicateMatches(mockDataset(), "side-output", predicate)
    ).toBe(true);
    expect(
      manualParamsRulePredicateMatches(mockDataset(), "other-output", predicate)
    ).toBe(false);
  });

  it("matches effective_metric_range inclusive and exclusive bounds", () => {
    const dataset = mockDataset({
      metrics: { output: { special_capped_l2_vector_magnitude: 80 } }
    });

    expect(
      manualParamsRulePredicateMatches(dataset, "output", {
        kind: "effective_metric_range",
        metricId: "special_capped_l2_vector_magnitude",
        min: 80,
        includeMin: true,
        max: 100,
        includeMax: false
      })
    ).toBe(true);
    expect(
      manualParamsRulePredicateMatches(dataset, "output", {
        kind: "effective_metric_range",
        metricId: "special_capped_l2_vector_magnitude",
        min: 80,
        max: 100
      })
    ).toBe(false);
  });

  it("matches compound AND predicates", () => {
    expect(
      manualParamsRulePredicateMatches(mockDataset(), "side-output", {
        kind: "compound",
        op: "AND",
        predicates: [
          { kind: "output_id_set", outputIds: ["side-output"] },
          { kind: "output_id_set", outputIds: ["side-output", "up-output"] }
        ]
      })
    ).toBe(true);
  });

  it("matches compound OR predicates", () => {
    expect(
      manualParamsRulePredicateMatches(mockDataset(), "up-output", {
        kind: "compound",
        op: "OR",
        predicates: [
          { kind: "output_id_set", outputIds: ["side-output"] },
          { kind: "output_id_set", outputIds: ["up-output"] }
        ]
      })
    ).toBe(true);
  });
});

describe("generateManualParamsResolverCandidateSet", () => {
  it("generates output_id candidates for final SPECIAL outcome", () => {
    const result = generateManualParamsResolverCandidateSet(
      mockDataset(),
      request({
        resolver: resolver({
          rules: [
            rule({
              ruleId: "side-rule",
              predicate: { kind: "output_id_set", outputIds: ["side-output"] },
              outcome: outcome("SIDE", "WEAK")
            })
          ]
        }),
        outcomeRequest: { family: "SPECIAL", direction: "SIDE", strength: "WEAK" }
      })
    );

    expect(result.stats).toMatchObject({
      inspectedOutputs: 3,
      matchedRuleOutputs: 1,
      matchedOutcomeOutputs: 1
    });
    expect(result.candidateSet?.candidates).toEqual([
      expect.objectContaining({
        candidateId: "special-request::side-output",
        outputId: "side-output"
      })
    ]);
  });

  it("keeps standing and airborne context split for the same output_id", () => {
    const dataset = mockDataset({ outputIds: ["shared-output"] });
    const standing = generateManualParamsResolverCandidateSet(
      dataset,
      request({
        resolver: resolver({
          resolverId: "standing-resolver",
          situation: "standing",
          rules: [
            rule({
              predicate: { kind: "output_id_set", outputIds: ["shared-output"] },
              outcome: outcome("SIDE", "WEAK")
            })
          ]
        }),
        outcomeRequest: { family: "SPECIAL", direction: "SIDE", strength: "WEAK" }
      })
    );
    const airborne = generateManualParamsResolverCandidateSet(
      dataset,
      request({
        resolver: resolver({
          resolverId: "airborne-resolver",
          situation: "airborne",
          rules: [
            rule({
              predicate: { kind: "output_id_set", outputIds: ["shared-output"] },
              outcome: outcome("DOWN")
            })
          ]
        }),
        outcomeRequest: { family: "SPECIAL", direction: "DOWN" }
      })
    );

    expect(standing.candidateSet?.candidates[0]?.outputId).toBe("shared-output");
    expect(airborne.candidateSet?.candidates[0]?.outputId).toBe("shared-output");
    expect(standing.candidateSet?.context.situation).toBe("standing");
    expect(airborne.candidateSet?.context.situation).toBe("airborne");
  });

  it("keeps standing, crouching, and airborne contexts distinct", () => {
    const situations = ["standing", "crouching", "airborne"];
    const results = situations.map((situation) =>
      generateManualParamsResolverCandidateSet(
        mockDataset({ outputIds: [`${situation}-output`] }),
        request({
          resolver: resolver({
            situation,
            rules: [
              rule({
                predicate: {
                  kind: "output_id_set",
                  outputIds: [`${situation}-output`]
                },
                outcome: outcome("SIDE", "WEAK")
              })
            ]
          }),
          outcomeRequest: {
            family: "SPECIAL",
            direction: "SIDE",
            strength: "WEAK"
          }
        })
      )
    );

    expect(results.map((result) => result.candidateSet?.context.situation)).toEqual(
      situations
    );
  });

  it("matches stored WEAK Side-B with request-side ANY", () => {
    const result = generateManualParamsResolverCandidateSet(
      mockDataset(),
      request({
        resolver: resolver({
          rules: [
            rule({
              predicate: { kind: "output_id_set", outputIds: ["side-output"] },
              outcome: outcome("SIDE", "WEAK")
            })
          ]
        }),
        outcomeRequest: { family: "SPECIAL", direction: "SIDE", strength: "ANY" }
      })
    );

    expect(result.candidateSet?.candidates.map((candidate) => candidate.outputId)).toEqual([
      "side-output"
    ]);
  });

  it("uses priority order to resolve the first matching rule", () => {
    const result = generateManualParamsResolverCandidateSet(
      mockDataset({ outputIds: ["shared-output"] }),
      request({
        resolver: resolver({
          rules: [
            rule({
              ruleId: "later-side",
              priority: 20,
              predicate: { kind: "output_id_set", outputIds: ["shared-output"] },
              outcome: outcome("SIDE", "WEAK")
            }),
            rule({
              ruleId: "earlier-down",
              priority: 10,
              predicate: { kind: "output_id_set", outputIds: ["shared-output"] },
              outcome: outcome("DOWN")
            })
          ]
        }),
        outcomeRequest: { family: "SPECIAL", direction: "DOWN" }
      })
    );

    expect(result.candidateSet?.candidates[0]?.notes).toContain(
      "ruleId: earlier-down"
    );
    expect(result.diagnostics).toEqual([
      expect.objectContaining({ code: "invalid_rule_order" })
    ]);
  });

  it("uses ruleId as duplicate priority tie-break and emits a diagnostic", () => {
    const result = generateManualParamsResolverCandidateSet(
      mockDataset({ outputIds: ["shared-output"] }),
      request({
        resolver: resolver({
          rules: [
            rule({
              ruleId: "b-side",
              priority: 10,
              predicate: { kind: "output_id_set", outputIds: ["shared-output"] },
              outcome: outcome("SIDE", "WEAK")
            }),
            rule({
              ruleId: "a-down",
              priority: 10,
              predicate: { kind: "output_id_set", outputIds: ["shared-output"] },
              outcome: outcome("DOWN")
            })
          ]
        }),
        outcomeRequest: { family: "SPECIAL", direction: "DOWN" }
      })
    );

    expect(result.candidateSet?.candidates[0]?.notes).toContain("ruleId: a-down");
    expect(result.diagnostics).toEqual([
      expect.objectContaining({ code: "invalid_rule_order" }),
      expect.objectContaining({ code: "duplicate_priority" })
    ]);
  });

  it("uses dataset metrics and does not compute them", () => {
    const result = generateManualParamsResolverCandidateSet(
      mockDataset({
        outputIds: ["metric-output"],
        metrics: { "metric-output": { special_capped_l2_vector_magnitude: 95 } }
      }),
      request({
        resolver: resolver({
          rules: [
            rule({
              predicate: {
                kind: "effective_metric_range",
                metricId: "special_capped_l2_vector_magnitude",
                min: 90,
                includeMin: true
              },
              outcome: outcome("UP")
            })
          ]
        }),
        outcomeRequest: { family: "SPECIAL", direction: "UP" }
      })
    );

    expect(result.candidateSet?.candidates.map((candidate) => candidate.outputId)).toEqual([
      "metric-output"
    ]);
  });

  it("increments skippedWithoutMetric for missing metrics", () => {
    const result = generateManualParamsResolverCandidateSet(
      mockDataset({ outputIds: ["without-metric"] }),
      request({
        resolver: resolver({
          rules: [
            rule({
              predicate: {
                kind: "effective_metric_range",
                metricId: "special_capped_l2_vector_magnitude",
                min: 90
              },
              outcome: outcome("UP")
            })
          ]
        }),
        outcomeRequest: { family: "SPECIAL", direction: "UP" }
      })
    );

    expect(result.stats.skippedWithoutMetric).toBe(1);
    expect(result.diagnostics).toEqual([
      expect.objectContaining({ code: "output_without_metric" }),
      expect.objectContaining({ code: "no_params_resolver_candidates" })
    ]);
  });

  it("returns no candidateSet and diagnostic for empty result", () => {
    const result = generateManualParamsResolverCandidateSet(
      mockDataset(),
      request({
        resolver: resolver({
          rules: [
            rule({
              predicate: { kind: "output_id_set", outputIds: ["missing-output"] },
              outcome: outcome("SIDE", "WEAK")
            })
          ]
        })
      })
    );

    expect(result.candidateSet).toBeUndefined();
    expect(result.stats.skippedWithoutLookup).toBe(1);
    expect(result.diagnostics).toEqual([
      expect.objectContaining({ code: "no_params_resolver_candidates" })
    ]);
  });

  it("rejects missing acceptableCapabilities", () => {
    const result = generateManualParamsResolverCandidateSet(
      mockDataset(),
      request({ acceptableCapabilities: [] })
    );

    expect(result.candidateSet).toBeUndefined();
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        severity: "error",
        code: "missing_acceptable_capabilities"
      })
    ]);
  });

  it("rejects unsupported action family", () => {
    const result = generateManualParamsResolverCandidateSet(
      mockDataset(),
      request({
        resolver: {
          ...resolver(),
          actionFamily: "ATTACK"
        } as unknown as ManualParamsFunctionResolver
      })
    );

    expect(result.candidateSet).toBeUndefined();
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        severity: "error",
        code: "unsupported_action_family"
      })
    ]);
  });

  it("rejects unsupported input source", () => {
    const result = generateManualParamsResolverCandidateSet(
      mockDataset(),
      request({
        resolver: {
          ...resolver(),
          inputSource: "RIGHT_STICK"
        } as unknown as ManualParamsFunctionResolver
      })
    );

    expect(result.candidateSet).toBeUndefined();
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        severity: "error",
        code: "unsupported_input_source"
      })
    ]);
  });

  it("writes params-derived provenance", () => {
    const result = generateManualParamsResolverCandidateSet(
      mockDataset({ datasetId: "mock-dataset" }),
      request()
    );

    expect(result.candidateSet?.provenance).toMatchObject({
      sourceKind: "params_derived_mapping",
      sourceIds: [
        "special-standing",
        "workbook:Ultimate_params.xlsx:Special:SideB"
      ],
      generatedFromDatasetId: "mock-dataset"
    });
  });

  it("preserves validation represents final_outcome and eligibility", () => {
    const finalResult = generateManualParamsResolverCandidateSet(
      mockDataset(),
      request({
        resolver: resolver({
          validation: validation("final_outcome")
        })
      })
    );
    const eligibilityResult = generateManualParamsResolverCandidateSet(
      mockDataset(),
      request({
        resolver: resolver({
          validation: validation("eligibility")
        })
      })
    );

    expect(finalResult.candidateSet?.validation.represents).toBe("final_outcome");
    expect(eligibilityResult.candidateSet?.validation.represents).toBe(
      "eligibility"
    );
  });

  it("feeds generated candidate sets into the A15 adapter", () => {
    const generatorResult = generateManualParamsResolverCandidateSet(
      mockDataset(),
      request({
        acceptableCapabilities: ["x_axis_linear", "xy_multitilt"]
      })
    );

    const adapterResult = semanticCandidateSetsToSmashBoxDesiredFunctions([
      generatorResult.candidateSet!
    ]);

    expect(adapterResult.diagnostics).toEqual([]);
    expect(adapterResult.desiredFunctions).toEqual([
      expect.objectContaining({
        targetKind: "effective_output",
        candidates: [
          expect.objectContaining({
            outputId: "side-output",
            acceptableCapabilities: ["x_axis_linear", "xy_multitilt"]
          })
        ]
      })
    ]);
  });

  it("does not mutate inputs", () => {
    const dataset = mockDataset();
    const paramsRequest = request({
      tags: ["special"],
      notes: ["request note"]
    });
    const before = {
      dataset: JSON.stringify(dataset),
      request: JSON.stringify(paramsRequest)
    };

    generateManualParamsResolverCandidateSet(dataset, paramsRequest);

    expect(JSON.stringify(dataset)).toBe(before.dataset);
    expect(JSON.stringify(paramsRequest)).toBe(before.request);
  });
});

type MockDatasetOptions = {
  datasetId?: string;
  outputIds?: readonly string[];
  metrics?: Record<string, Record<string, number | null | undefined>>;
};

function mockDataset(options: MockDatasetOptions = {}): IndexedDataset {
  const outputIds = options.outputIds ?? [
    "side-output",
    "down-output",
    "up-output"
  ];
  return {
    ...(options.datasetId === undefined ? {} : { datasetId: options.datasetId }),
    effectiveOutputs: outputIds.map((outputId) => ({
      output_id: outputId
    })),
    getScalarMetric(outputId: string, metricId: string) {
      const value = options.metrics?.[outputId]?.[metricId];
      return value === undefined
        ? undefined
        : {
            output_id: outputId,
            metric_id: metricId,
            value,
            source: "test",
            formula_id: "test"
          };
    }
  } as unknown as IndexedDataset;
}

function request(
  overrides: Partial<ManualParamsResolverCandidateRequest> = {}
): ManualParamsResolverCandidateRequest {
  return {
    requestId: "special-request",
    label: "Weak Side-B",
    resolver: resolver(),
    outcomeRequest: { family: "SPECIAL", direction: "SIDE", strength: "WEAK" },
    acceptableCapabilities: ["xy_multitilt"],
    ...overrides
  };
}

function resolver(
  overrides: Partial<ManualParamsFunctionResolver> = {}
): ManualParamsFunctionResolver {
  return {
    resolverId: "special-standing",
    label: "Standing special resolver",
    game: "SSBU",
    inputSource: "LEFT_STICK",
    situation: "standing",
    actionFamily: "SPECIAL",
    rules: [
      rule({
        predicate: { kind: "output_id_set", outputIds: ["side-output"] },
        outcome: outcome("SIDE", "WEAK")
      })
    ],
    evidence: [
      {
        kind: "workbook_cell_region",
        workbookPath: "Ultimate_params.xlsx",
        sheetName: "Special",
        cellRange: "SideB"
      }
    ],
    validation: validation("final_outcome"),
    notes: ["resolver note"],
    ...overrides
  };
}

function rule(
  overrides: Partial<ManualParamsFunctionResolver["rules"][number]> = {}
): ManualParamsFunctionResolver["rules"][number] {
  return {
    ruleId: "side-rule",
    label: "Side-B rule",
    priority: 10,
    predicate: { kind: "output_id_set", outputIds: ["side-output"] },
    outcome: outcome("SIDE", "WEAK"),
    represents: "final_outcome",
    notes: [],
    ...overrides
  };
}

function outcome(
  direction: SpecialFunctionOutcome["direction"],
  strength?: SpecialFunctionOutcome["strength"]
): SpecialFunctionOutcome {
  return {
    family: "SPECIAL",
    direction,
    ...(strength === undefined ? {} : { strength })
  };
}

function validation(
  represents: ManualParamsFunctionResolver["validation"]["represents"]
): ManualParamsFunctionResolver["validation"] {
  return {
    status: "authoritative_params_interpretation",
    represents,
    scope: "full_resolver",
    notes: ["validation note"]
  };
}
