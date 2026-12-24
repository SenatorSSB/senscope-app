import type { IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import { manualSpecialResolverFixtureSeed } from "./manualSpecialResolverFixtureSeed";
import { runManualSpecialResolverFixtureSmoke } from "./manualSpecialResolverPipelineSmoke";
import { buildManualSpecialResolverReport } from "./manualSpecialResolverReport";

describe("buildManualSpecialResolverReport", () => {
  it("includes all three core situations", () => {
    const report = buildManualSpecialResolverReport({
      fixture: manualSpecialResolverFixtureSeed
    });

    expect(report.situations.map((situation) => situation.situationId)).toEqual([
      "standing",
      "crouching",
      "airborne"
    ]);
  });

  it("includes the common special-action context bundle", () => {
    const report = buildManualSpecialResolverReport({
      fixture: manualSpecialResolverFixtureSeed
    });

    expect(report.bundles).toEqual([
      expect.objectContaining({
        bundleId: "special_action_common_contexts",
        situations: ["standing", "crouching", "airborne"]
      })
    ]);
  });

  it("surfaces the single-output-id scope limitation", () => {
    const report = buildManualSpecialResolverReport({
      fixture: manualSpecialResolverFixtureSeed
    });

    expect(report.status).toBe("warning");
    expect(report.limitations).toContain("Known output_id: left_stick:09580 only.");
    expect(report.limitations).toContain(
      "Validation posture: validated_by_manual_test with scope = single_output_id."
    );
  });

  it("distinguishes standing, crouching, and airborne outcomes", () => {
    const report = buildManualSpecialResolverReport({
      fixture: manualSpecialResolverFixtureSeed
    });

    expect(outcomeBySituation(report, "standing")).toBe("Weak Side-B");
    expect(outcomeBySituation(report, "crouching")).toBe("Weak Side-B");
    expect(outcomeBySituation(report, "airborne")).toBe("Down-B");
  });

  it("surfaces unresolved broader overlap-region membership", () => {
    const report = buildManualSpecialResolverReport({
      fixture: manualSpecialResolverFixtureSeed
    });

    expect(report.limitations).toContain(
      "Broader overlap-region membership unresolved."
    );
  });

  it("includes evidence refs and evidence labels", () => {
    const report = buildManualSpecialResolverReport({
      fixture: manualSpecialResolverFixtureSeed
    });

    expect(report.resolvers[0]?.evidenceRefs).toContain(
      "manual-test-standing-weak-side-b-sbd-66-neg55"
    );
    expect(report.evidence.map((evidence) => evidence.evidenceId)).toContain(
      "workbook-derived-special-overlap-region-note"
    );
    expect(report.evidence.map((evidence) => evidence.label)).toContain(
      "Down/Side-B overlap region"
    );
  });

  it("invalid fixture produces error status", () => {
    const report = buildManualSpecialResolverReport({
      fixture: {
        ...manualSpecialResolverFixtureSeed,
        fixtureId: ""
      }
    });

    expect(report.status).toBe("error");
    expect(report.validation.valid).toBe(false);
    expect(report.validation.diagnostics).toEqual([
      expect.objectContaining({ code: "fixture_id_missing" })
    ]);
  });

  it("reflects smoke result candidate counts when provided", () => {
    const smokeResult = runManualSpecialResolverFixtureSmoke({
      fixture: manualSpecialResolverFixtureSeed,
      dataset: mockDataset()
    });
    const report = buildManualSpecialResolverReport({
      fixture: manualSpecialResolverFixtureSeed,
      smokeResult
    });

    expect(report.resolvers.map((resolver) => resolver.generatedCandidateCount)).toEqual([
      1,
      1,
      1
    ]);
  });
});

type Report = ReturnType<typeof buildManualSpecialResolverReport>;

function outcomeBySituation(report: Report, situation: string): string | undefined {
  return report.resolvers.find((resolver) => resolver.situation === situation)
    ?.outcomeSummary;
}

function mockDataset(): IndexedDataset {
  return {
    datasetId: "mock-left-stick",
    effectiveOutputs: [{ output_id: "left_stick:09580" }]
  } as unknown as IndexedDataset;
}
