import type { IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import { validateManualParamsResolverFixture } from "./manualParamsResolverFixtures";
import { manualSpecialResolverFixtureSeed } from "./manualSpecialResolverFixtureSeed";
import { runManualSpecialResolverFixtureSmoke } from "./manualSpecialResolverPipelineSmoke";

describe("runManualSpecialResolverFixtureSmoke", () => {
  it("validates the A20 fixture seed before use", () => {
    const result = runManualSpecialResolverFixtureSmoke({
      fixture: manualSpecialResolverFixtureSeed,
      dataset: mockDataset()
    });

    expect(result.validation).toEqual(
      validateManualParamsResolverFixture(manualSpecialResolverFixtureSeed)
    );
    expect(result.validation.valid).toBe(true);
    expect(result.convertedResolverCount).toBe(3);
  });

  it("emits standing weak Side-B candidate set for left_stick:09580", () => {
    const result = runManualSpecialResolverFixtureSmoke({
      fixture: manualSpecialResolverFixtureSeed,
      dataset: mockDataset()
    });

    expect(candidateOutputIds(result, "standing")).toEqual(["left_stick:09580"]);
    expect(candidateSetFor(result, "standing")?.label).toContain("Standing");
    expect(candidateSetFor(result, "standing")?.candidates[0]?.notes).toContain(
      "outcome: SPECIAL/SIDE/WEAK"
    );
  });

  it("emits crouching weak Side-B candidate set for left_stick:09580", () => {
    const result = runManualSpecialResolverFixtureSmoke({
      fixture: manualSpecialResolverFixtureSeed,
      dataset: mockDataset()
    });

    expect(candidateOutputIds(result, "crouching")).toEqual(["left_stick:09580"]);
    expect(candidateSetFor(result, "crouching")?.candidates[0]?.notes).toContain(
      "outcome: SPECIAL/SIDE/WEAK"
    );
  });

  it("emits airborne Down-B candidate set for left_stick:09580", () => {
    const result = runManualSpecialResolverFixtureSmoke({
      fixture: manualSpecialResolverFixtureSeed,
      dataset: mockDataset()
    });

    expect(candidateOutputIds(result, "airborne")).toEqual(["left_stick:09580"]);
    expect(candidateSetFor(result, "airborne")?.candidates[0]?.notes).toContain(
      "outcome: SPECIAL/DOWN"
    );
  });

  it("adapts candidate sets into desired functions", () => {
    const result = runManualSpecialResolverFixtureSmoke({
      fixture: manualSpecialResolverFixtureSeed,
      dataset: mockDataset()
    });

    expect(result.desiredFunctions).toHaveLength(3);
    expect(result.desiredFunctions.map((target) => target.targetKind)).toEqual([
      "effective_output",
      "effective_output",
      "effective_output"
    ]);
    expect(
      result.desiredFunctions.flatMap((target) =>
        target.candidates.map((candidate) => candidate.outputId)
      )
    ).toEqual(["left_stick:09580", "left_stick:09580", "left_stick:09580"]);
  });

  it("handles missing realization config gracefully", () => {
    const result = runManualSpecialResolverFixtureSmoke({
      fixture: manualSpecialResolverFixtureSeed,
      dataset: mockDataset()
    });

    expect(result.pipelineResult).toBeUndefined();
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        severity: "info",
        code: "realization_config_not_provided"
      })
    ]);
  });

  it("does not mutate the fixture", () => {
    const before = JSON.stringify(manualSpecialResolverFixtureSeed);

    runManualSpecialResolverFixtureSmoke({
      fixture: manualSpecialResolverFixtureSeed,
      dataset: mockDataset()
    });

    expect(JSON.stringify(manualSpecialResolverFixtureSeed)).toBe(before);
  });
});

type SmokeResult = ReturnType<typeof runManualSpecialResolverFixtureSmoke>;

function candidateSetFor(
  result: SmokeResult,
  situation: string
): SmokeResult["candidateSets"][number] | undefined {
  return result.candidateSets.find(
    (candidateSet) => candidateSet.context.situation === situation
  );
}

function candidateOutputIds(
  result: SmokeResult,
  situation: string
): readonly (string | undefined)[] {
  return (
    candidateSetFor(result, situation)?.candidates.map(
      (candidate) => candidate.outputId
    ) ?? []
  );
}

function mockDataset(): IndexedDataset {
  return {
    datasetId: "mock-left-stick",
    effectiveOutputs: [{ output_id: "left_stick:09580" }]
  } as unknown as IndexedDataset;
}
