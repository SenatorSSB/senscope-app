import type { IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import { fixtureEntryToManualParamsResolver } from "./manualParamsResolverFixtures";
import type { ManualParamsFunctionResolver } from "./manualParamsResolverCandidateGenerator";
import {
  explainManualParamsResolverOutput,
  summarizeManualParamsRulePredicate
} from "./manualParamsResolverExplainability";
import { manualSpecialResolverFixtureSeed } from "./manualSpecialResolverFixtureSeed";

describe("explainManualParamsResolverOutput", () => {
  it("identifies the matched rule", () => {
    const explanation = explainManualParamsResolverOutput({
      resolver: resolverFor("standing"),
      outputId: "left_stick:09580"
    });

    expect(explanation.matchedRule).toEqual(
      expect.objectContaining({
        ruleId: "standing-documented-overlap-output",
        label: "Documented SBD (66,-55) overlap output"
      })
    );
    expect(explanation.resolvedOutcome).toEqual({
      family: "SPECIAL",
      direction: "SIDE",
      strength: "WEAK"
    });
  });

  it("shows matched priority", () => {
    const explanation = explainManualParamsResolverOutput({
      resolver: resolverFor("standing"),
      outputId: "left_stick:09580"
    });

    expect(explanation.matchedRule?.priority).toBe(10);
  });

  it("distinguishes standing Side-B from airborne Down-B for the same output_id", () => {
    const standing = explainManualParamsResolverOutput({
      resolver: resolverFor("standing"),
      outputId: "left_stick:09580"
    });
    const airborne = explainManualParamsResolverOutput({
      resolver: resolverFor("airborne"),
      outputId: "left_stick:09580"
    });

    expect(standing.resolvedOutcome).toEqual({
      family: "SPECIAL",
      direction: "SIDE",
      strength: "WEAK"
    });
    expect(airborne.resolvedOutcome).toEqual({
      family: "SPECIAL",
      direction: "DOWN"
    });
  });

  it("includes evidence refs", () => {
    const explanation = explainManualParamsResolverOutput({
      resolver: resolverFor("standing"),
      outputId: "left_stick:09580"
    });

    expect(explanation.evidenceRefs).toEqual([
      "standing-weak-side-b-sbd-66-neg55",
      "Down/Side-B overlap region"
    ]);
  });

  it("includes validation scope single_output_id", () => {
    const explanation = explainManualParamsResolverOutput({
      resolver: resolverFor("standing"),
      outputId: "left_stick:09580"
    });

    expect(explanation.validation).toEqual(
      expect.objectContaining({
        status: "validated_by_manual_test",
        scope: "single_output_id"
      })
    );
  });

  it("returns unresolved notes for unmatched output", () => {
    const explanation = explainManualParamsResolverOutput({
      resolver: resolverFor("standing"),
      outputId: "left_stick:00000"
    });

    expect(explanation.resolvedOutcome).toBeUndefined();
    expect(explanation.matchedRule).toBeUndefined();
    expect(explanation.notes.join(" ")).toContain(
      "No manual params resolver rule matched left_stick:00000."
    );
  });

  it("summarizes large output_id sets compactly", () => {
    expect(
      summarizeManualParamsRulePredicate({
        kind: "output_id_set",
        outputIds: ["a", "b", "c", "d", "e"]
      })
    ).toBe("output_id in set of 5 values");
  });

  it("does not evaluate metric predicates as computed values when no dataset is provided", () => {
    const resolver = metricResolver();
    const explanation = explainManualParamsResolverOutput({
      resolver,
      outputId: "left_stick:09580"
    });

    expect(explanation.resolvedOutcome).toBeUndefined();
    expect(explanation.notes.join(" ")).toContain(
      "was not evaluated because no dataset was provided"
    );
    expect(explanation.notes.join(" ")).toContain("stick_distance");
  });

  it("can evaluate metric predicates through the dataset when one is provided", () => {
    const explanation = explainManualParamsResolverOutput({
      resolver: metricResolver(),
      outputId: "left_stick:09580",
      dataset: metricDataset()
    });

    expect(explanation.resolvedOutcome).toEqual({
      family: "SPECIAL",
      direction: "UP"
    });
    expect(explanation.matchedRule?.predicateSummary).toContain(
      "stick_distance in range"
    );
  });

  it("does not mutate resolver inputs", () => {
    const resolver = resolverFor("standing");
    const before = JSON.stringify(resolver);

    explainManualParamsResolverOutput({
      resolver,
      outputId: "left_stick:09580"
    });

    expect(JSON.stringify(resolver)).toBe(before);
  });
});

function resolverFor(situation: string): ManualParamsFunctionResolver {
  const entry = manualSpecialResolverFixtureSeed.resolvers.find(
    (candidate) => candidate.situation === situation
  );
  if (entry === undefined) {
    throw new Error(`Missing resolver for ${situation}`);
  }
  const conversion = fixtureEntryToManualParamsResolver({
    fixture: manualSpecialResolverFixtureSeed,
    entry
  });
  if (conversion.resolver === undefined) {
    throw new Error(`Could not convert resolver for ${situation}`);
  }
  return conversion.resolver;
}

function metricResolver(): ManualParamsFunctionResolver {
  return {
    ...resolverFor("standing"),
    resolverId: "metric-resolver",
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
        outcome: {
          family: "SPECIAL",
          direction: "UP"
        },
        represents: "final_outcome",
        notes: []
      }
    ]
  };
}

function metricDataset(): IndexedDataset {
  return {
    getScalarMetric(outputId: string, metricId: string) {
      if (outputId === "left_stick:09580" && metricId === "stick_distance") {
        return { metric_id: metricId, value: 0.75 };
      }
      return undefined;
    }
  } as unknown as IndexedDataset;
}
