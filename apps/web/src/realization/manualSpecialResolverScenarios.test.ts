import type { IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import { validateManualParamsResolverFixture } from "./manualParamsResolverFixtures";
import {
  knownSpecialRegionOutputIds,
  manualSpecialResolverFixtureSeed
} from "./manualSpecialResolverFixtureSeed";
import {
  manualSpecialResolverScenarios,
  runManualSpecialResolverScenario
} from "./manualSpecialResolverScenarios";

describe("manualSpecialResolverScenarios", () => {
  it("emits expected output IDs for each positive scenario", () => {
    for (const scenario of manualSpecialResolverScenarios.filter(
      (candidate) => candidate.expectedOutputIds.length > 0
    )) {
      const result = runManualSpecialResolverScenario({
        dataset: mockDataset(),
        scenario
      });

      expect(result.candidateSet?.candidates.map((candidate) => candidate.outputId)).toEqual(
        [...scenario.expectedOutputIds]
      );
      expect(result.diagnostics.some((diagnostic) => diagnostic.severity === "error")).toBe(
        false
      );
    }
  });

  it("does not emit context-inappropriate negative-control output IDs", () => {
    for (const scenario of manualSpecialResolverScenarios.filter(
      (candidate) => candidate.expectedOutputIds.length === 0
    )) {
      const result = runManualSpecialResolverScenario({
        dataset: mockDataset(),
        scenario
      });

      const outputIds =
        result.candidateSet?.candidates.map((candidate) => candidate.outputId) ?? [];
      expect(outputIds).toEqual([]);
      for (const forbiddenOutputId of scenario.expectedNoOutputIds ?? []) {
        expect(outputIds).not.toContain(forbiddenOutputId);
      }
      expect(result.diagnostics).toEqual([
        expect.objectContaining({ code: "no_params_resolver_candidates" })
      ]);
    }
  });

  it("treats Side-B ANY strength as matching weak Side-B", () => {
    const scenario = scenarioById("standing-side-b-any");
    const result = runManualSpecialResolverScenario({
      dataset: mockDataset(),
      scenario
    });

    expect(result.candidateSet?.candidates.map((candidate) => candidate.outputId)).toEqual([
      "left_stick:09580"
    ]);
    expect(result.candidateSet?.candidates[0]?.notes).toContain(
      "outcome: SPECIAL/SIDE/WEAK"
    );
  });

  it("keeps scenario expected output IDs inside the current fixture output IDs", () => {
    const fixtureOutputIds = new Set(knownSpecialRegionOutputIds);

    for (const scenario of manualSpecialResolverScenarios) {
      for (const outputId of scenario.expectedOutputIds) {
        expect(fixtureOutputIds.has(outputId)).toBe(true);
      }
    }
  });

  it("keeps standing, crouching, and airborne contexts distinct", () => {
    const contexts = new Map(
      manualSpecialResolverScenarios.map((scenario) => [
        scenario.scenarioId,
        runManualSpecialResolverScenario({ dataset: mockDataset(), scenario })
          .candidateSet?.context.situation
      ])
    );

    expect(contexts.get("standing-side-b-weak")).toBe("standing");
    expect(contexts.get("crouching-side-b-weak")).toBe("crouching");
    expect(contexts.get("airborne-down-b")).toBe("airborne");
  });

  it("records that blocked A26 expansion leaves scenarios on the single-output seed", () => {
    for (const scenario of manualSpecialResolverScenarios) {
      expect(scenario.fixtureId).toBe("manual-special-left-stick-v0");
      expect(scenario.notes.join(" ")).toContain(
        "A26 recorded blocked expansion"
      );
    }
  });

  it("does not mutate scenario inputs", () => {
    const scenario = scenarioById("standing-side-b-weak");
    const before = JSON.stringify(scenario);

    runManualSpecialResolverScenario({
      dataset: mockDataset(),
      scenario
    });

    expect(JSON.stringify(scenario)).toBe(before);
  });

  it("uses a fixture that still validates", () => {
    const scenario = scenarioById("standing-side-b-weak");
    const result = runManualSpecialResolverScenario({
      dataset: mockDataset(),
      scenario
    });

    expect(validateManualParamsResolverFixtureFromScenario(result.scenario.fixtureId)).toBe(
      true
    );
  });
});

function scenarioById(id: string) {
  const scenario = manualSpecialResolverScenarios.find(
    (candidate) => candidate.scenarioId === id
  );
  if (scenario === undefined) {
    throw new Error(`Missing scenario ${id}`);
  }
  return scenario;
}

function validateManualParamsResolverFixtureFromScenario(_fixtureId: string): boolean {
  return validateManualParamsResolverFixture(manualSpecialResolverFixtureSeed).valid;
}

function mockDataset(): IndexedDataset {
  return {
    datasetId: "mock-left-stick",
    effectiveOutputs: [{ output_id: "left_stick:09580" }]
  } as unknown as IndexedDataset;
}
