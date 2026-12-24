import type { IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import type { ManualParamsFunctionResolver } from "./manualParamsResolverCandidateGenerator.js";
import {
  explainManualParamsResolverOutputCore,
  type ManualParamsResolverPredicateTrace
} from "./manualParamsResolverExplanationCore.js";

describe("explainManualParamsResolverOutputCore", () => {
  it("returns structured matched-rule data without formatting predicate prose", () => {
    const explanation = explainManualParamsResolverOutputCore({
      resolver: testResolver(),
      outputId: "out-a"
    });

    expect(explanation.reasonCode).toBe("rule_matched");
    expect(explanation.matchedRule).toEqual({
      ruleId: "output-rule",
      label: "Output rule",
      priority: 10,
      represents: "final_outcome",
      outcome: { family: "SPECIAL", direction: "SIDE", strength: "WEAK" }
    });
    expect(explanation.ruleTraces).toEqual([
      expect.objectContaining({
        ruleId: "output-rule",
        matched: true,
        reasonCode: "rule_matched",
        predicateTrace: expect.objectContaining({
          kind: "output_id_set",
          matched: true,
          reasonCode: "output_id_matched",
          outputIdCount: 1
        })
      })
    ]);
  });

  it("returns evidence refs from the matched rule when rule evidence exists", () => {
    const explanation = explainManualParamsResolverOutputCore({
      resolver: {
        ...testResolver(),
        rules: [
          {
            ...testResolver().rules[0]!,
            evidence: [
              {
                kind: "derived_formula",
                formulaId: "rule-formula",
                description: "Rule formula"
              }
            ]
          }
        ]
      },
      outputId: "out-a"
    });

    expect(explanation.evidenceRefs).toEqual(["rule-formula"]);
  });

  it("returns resolver evidence refs and no_rule_matched when no rule matches", () => {
    const explanation = explainManualParamsResolverOutputCore({
      resolver: testResolver(),
      outputId: "out-z"
    });

    expect(explanation.reasonCode).toBe("no_rule_matched");
    expect(explanation.resolvedOutcome).toBeUndefined();
    expect(explanation.matchedRule).toBeUndefined();
    expect(explanation.evidenceRefs).toEqual(["resolver-fixture"]);
    expect(explanation.ruleTraces).toHaveLength(2);
  });

  it("records dataset_not_provided for metric predicates without a dataset", () => {
    const explanation = explainManualParamsResolverOutputCore({
      resolver: metricResolver(),
      outputId: "out-a"
    });
    const trace = explanation.ruleTraces[0]?.predicateTrace;

    expect(trace).toEqual(
      expect.objectContaining({
        kind: "effective_metric_range",
        matched: false,
        reasonCode: "dataset_not_provided",
        metricId: "stick_distance"
      })
    );
  });

  it("records metric matches through dataset lookup", () => {
    const explanation = explainManualParamsResolverOutputCore({
      resolver: metricResolver(),
      outputId: "out-a",
      dataset: metricDataset({ stick_distance: 0.75 })
    });
    const trace = explanation.ruleTraces[0]?.predicateTrace;

    expect(trace).toEqual(
      expect.objectContaining({
        kind: "effective_metric_range",
        matched: true,
        reasonCode: "metric_value_matched",
        metricId: "stick_distance",
        value: 0.75
      })
    );
    expect(explanation.resolvedOutcome).toEqual({ family: "SPECIAL", direction: "UP" });
  });

  it("keeps compound predicate traces machine-readable", () => {
    const explanation = explainManualParamsResolverOutputCore({
      resolver: {
        ...testResolver(),
        rules: [
          {
            ...testResolver().rules[0]!,
            predicate: {
              kind: "compound",
              op: "AND",
              predicates: [
                { kind: "output_id_set", outputIds: ["out-a"] },
                {
                  kind: "effective_metric_range",
                  metricId: "stick_distance",
                  min: 0.5,
                  includeMin: true
                }
              ]
            }
          }
        ]
      },
      outputId: "out-a",
      dataset: metricDataset({ stick_distance: 0.75 })
    });
    const trace = explanation.ruleTraces[0]?.predicateTrace;

    expect(trace).toEqual(
      expect.objectContaining({
        kind: "compound",
        matched: true,
        reasonCode: "compound_matched",
        op: "AND"
      })
    );
    expect((trace as Extract<ManualParamsResolverPredicateTrace, { kind: "compound" }>).childTraces).toHaveLength(2);
  });

  it("does not mutate resolver inputs", () => {
    const resolver = testResolver();
    const before = JSON.stringify(resolver);

    explainManualParamsResolverOutputCore({ resolver, outputId: "out-a" });

    expect(JSON.stringify(resolver)).toBe(before);
  });
});

function testResolver(): ManualParamsFunctionResolver {
  return {
    resolverId: "resolver",
    label: "Resolver",
    game: "SSBU",
    gameVersion: "13.0.1",
    inputSource: "LEFT_STICK",
    situation: "standing",
    actionFamily: "SPECIAL",
    rules: [
      {
        ruleId: "output-rule",
        label: "Output rule",
        priority: 10,
        predicate: { kind: "output_id_set", outputIds: ["out-a"] },
        outcome: { family: "SPECIAL", direction: "SIDE", strength: "WEAK" },
        represents: "final_outcome",
        notes: ["rule note"]
      },
      {
        ruleId: "fallback-rule",
        label: "Fallback rule",
        priority: 20,
        predicate: { kind: "output_id_set", outputIds: ["out-b"] },
        outcome: { family: "SPECIAL", direction: "DOWN" },
        represents: "final_outcome",
        notes: []
      }
    ],
    evidence: [
      {
        kind: "compiled_fixture",
        fixtureId: "resolver-fixture"
      }
    ],
    validation: {
      status: "manual_evidence",
      represents: "final_outcome",
      scope: "output_id_set",
      notes: ["validation note"]
    },
    notes: ["resolver note"]
  };
}

function metricResolver(): ManualParamsFunctionResolver {
  return {
    ...testResolver(),
    rules: [
      {
        ruleId: "metric-rule",
        label: "Metric rule",
        priority: 1,
        predicate: {
          kind: "effective_metric_range",
          metricId: "stick_distance",
          min: 0.5,
          includeMin: true
        },
        outcome: { family: "SPECIAL", direction: "UP" },
        represents: "final_outcome",
        notes: []
      }
    ]
  };
}

function metricDataset(metrics: Record<string, number | undefined>): IndexedDataset {
  return {
    getScalarMetric(outputId: string, metricId: string) {
      const value = outputId === "out-a" ? metrics[metricId] : undefined;
      return value === undefined ? undefined : { metric_id: metricId, value };
    }
  } as unknown as IndexedDataset;
}
