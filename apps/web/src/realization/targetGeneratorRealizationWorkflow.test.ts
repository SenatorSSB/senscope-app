import type { IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import indexSource from "../../../../packages/target-generators/src/index.ts?raw";
import explanationSource from "../../../../packages/target-generators/src/manualParamsResolverExplanationCore.ts?raw";
import fixtureSource from "../../../../packages/target-generators/src/manualParamsResolverFixtures.ts?raw";
import generatorSource from "../../../../packages/target-generators/src/manualParamsResolverCandidateGenerator.ts?raw";
import membershipSource from "../../../../packages/target-generators/src/outputIdMembershipResolver.ts?raw";
import scalarSource from "../../../../packages/target-generators/src/scalarThresholdCandidateGenerator.ts?raw";
import candidateSetSource from "../../../../packages/target-generators/src/semanticTargetCandidateSets.ts?raw";
import type { SemanticTargetCandidateSet } from "./semanticTargetCandidateSets";
import { runTargetGeneratorRealizationWorkflow } from "./targetGeneratorRealizationWorkflow";

describe("runTargetGeneratorRealizationWorkflow", () => {
  it("selects the standing weak Side-B candidate set and adapts it", () => {
    const result = runTargetGeneratorRealizationWorkflow({
      dataset: mockDataset()
    });

    expect(result.selectedScenarioId).toBe("standing-side-b-weak");
    expect(result.candidateSetSummary).toEqual(
      expect.objectContaining({
        candidateSetId: "target-generator-realization:standing-side-b-weak",
        candidateCount: 1,
        sampleOutputIds: ["left_stick:09580"]
      })
    );
    expect(result.adaptedTargetCount).toBe(1);
  });

  it("handles missing realization config gracefully", () => {
    const result = runTargetGeneratorRealizationWorkflow({
      dataset: mockDataset()
    });

    expect(result.realizationConfigProvided).toBe(false);
    expect(result.bridgeRan).toBe(false);
    expect(result.pipelineResult).toBeUndefined();
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        severity: "info",
        code: "realization_config_not_provided"
      })
    ]);
  });

  it("preserves package and app diagnostic distinction", () => {
    const result = runTargetGeneratorRealizationWorkflow({
      dataset: mockDataset(),
      scenarioId: "standing-down-b-negative"
    });

    expect(result.diagnosticGroups).toContainEqual(
      expect.objectContaining({
        source: "package",
        severity: "warning",
        code: "no_params_resolver_candidates",
        count: 1
      })
    );
    expect(result.diagnosticGroups).toContainEqual(
      expect.objectContaining({
        source: "app",
        severity: "info",
        code: "realization_config_not_provided",
        count: 1
      })
    );
  });

  it("does not mutate provided candidate sets", () => {
    const candidateSet = explicitCandidateSet();
    const before = JSON.stringify(candidateSet);

    runTargetGeneratorRealizationWorkflow({
      dataset: mockDataset(),
      candidateSet
    });

    expect(JSON.stringify(candidateSet)).toBe(before);
  });

  it("does not add a realization-solvers import to target-generators", () => {
    const sourceText = [
      indexSource,
      explanationSource,
      fixtureSource,
      generatorSource,
      membershipSource,
      scalarSource,
      candidateSetSource
    ].join("\n");

    expect(sourceText).not.toContain("@senscope/realization-solvers");
  });
});

function explicitCandidateSet(): SemanticTargetCandidateSet {
  return {
    candidateSetId: "explicit-standing-side-b",
    label: "Explicit standing Side-B",
    inputSource: "LEFT_STICK",
    context: {
      game: "SSBU",
      inputSource: "LEFT_STICK",
      situation: "standing",
      actionFamily: "SPECIAL"
    },
    request: {
      requestId: "explicit-standing-side-b",
      label: "Explicit standing Side-B",
      kind: "manual_output_id_set"
    },
    candidates: [
      {
        candidateId: "explicit-standing-side-b::left_stick:09580",
        outputId: "left_stick:09580",
        acceptableCapabilities: ["xy_multitilt"],
        tags: [],
        notes: []
      }
    ],
    provenance: {
      sourceKind: "manual_evidence",
      sourceIds: ["test"],
      description: "Test candidate set."
    },
    validation: {
      status: "experimental",
      represents: "candidate_seed"
    },
    notes: []
  };
}

function mockDataset(): IndexedDataset {
  return {
    datasetId: "mock-left-stick",
    inputSource: "LEFT_STICK",
    effectiveOutputs: [{ output_id: "left_stick:09580" }]
  } as unknown as IndexedDataset;
}
