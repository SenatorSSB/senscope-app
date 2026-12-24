import type { IndexedDataset } from "@senscope/dataset";
import type { EffectiveOutput, ResolvedOutcomeLookup } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import effectiveOutputsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/effective_outputs.left_stick.json";
import rawToEffectiveArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/raw_to_effective.left_stick.json";
import resolvedOutcomeLookupsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/resolved_outcome_lookups.left_stick.json";
import semanticFixtureResultsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_fixture_results.left_stick.json";
import {
  buildGroundedAttackStandingNeutralBoundaryMismatchDiagnostics
} from "./groundedAttackStandingNeutralBoundaryMismatchDiagnostics";

describe("groundedAttackStandingNeutralBoundaryMismatchDiagnostics", () => {
  it("diagnoses all B55 remaining Jab-vs-tilt mismatch outputs and compares boundary modes", () => {
    const diagnostics =
      buildGroundedAttackStandingNeutralBoundaryMismatchDiagnostics({
        dataset: createDatasetFromCompiledArtifacts()
      });

    expect(diagnostics.currentMismatchedOutputIdCount).toBe(8);
    expect(diagnostics.correctedMismatchedOutputIdCount).toBe(0);
    expect(diagnostics.correctedMatchedOutputIdCount).toBe(10241);
    expect(diagnostics.mismatchDiagnoses.map((sample) => sample.outputId)).toEqual([
      "left_stick:03816",
      "left_stick:03817",
      "left_stick:03843",
      "left_stick:03844",
      "left_stick:06396",
      "left_stick:06397",
      "left_stick:06423",
      "left_stick:06424"
    ]);
    expect(
      diagnostics.mismatchDiagnoses.every(
        (sample) => sample.expectedFixtureLabel === "Jab"
      )
    ).toBe(true);
    expect(
      diagnostics.mismatchDiagnoses.every(
        (sample) => sample.expectedLabelResolution === "lookup_majority"
      )
    ).toBe(true);
    expect(
      diagnostics.mismatchDiagnoses.every(
        (sample) => sample.rawOverrideInvolved === false
      )
    ).toBe(true);
    expect(
      diagnostics.mismatchDiagnoses.every((sample) => sample.rawSources.length > 0)
    ).toBe(true);
    expect(diagnostics.candidateModeComparisons.map((comparison) => comparison.mode)).toEqual([
      "current",
      "strict_vertical_tilt_boundaries",
      "strict_turnaround_back_x_boundaries",
      "combined_strict_boundary"
    ]);
    expect(
      diagnostics.candidateModeComparisons.find(
        (comparison) => comparison.mode === "current"
      )?.mismatchedOutputIdCount
    ).toBe(8);
    expect(
      diagnostics.candidateModeComparisons.find(
        (comparison) => comparison.mode === "strict_vertical_tilt_boundaries"
      )?.mismatchedOutputIdCount
    ).toBe(50);
    expect(
      diagnostics.candidateModeComparisons.find(
        (comparison) => comparison.mode === "strict_turnaround_back_x_boundaries"
      )?.mismatchedOutputIdCount
    ).toBe(29);
    expect(
      diagnostics.candidateModeComparisons.find(
        (comparison) => comparison.mode === "combined_strict_boundary"
      )?.mismatchedOutputIdCount
    ).toBe(72);
    expect(diagnostics.exactCandidateModes).toEqual([]);
  });
});

function createDatasetFromCompiledArtifacts(): IndexedDataset {
  return {
    datasetId: "mock-left-stick",
    inputSource: "LEFT_STICK",
    effectiveOutputs:
      effectiveOutputsArtifact.effective_outputs as unknown as EffectiveOutput[],
    rawToEffective:
      rawToEffectiveArtifact.raw_to_effective as unknown as IndexedDataset["rawToEffective"],
    resolvedOutcomeLookups:
      resolvedOutcomeLookupsArtifact.resolved_outcome_lookups as unknown as ResolvedOutcomeLookup[],
    semanticFixtureResults:
      semanticFixtureResultsArtifact.semantic_fixture_results as IndexedDataset["semanticFixtureResults"]
  } as unknown as IndexedDataset;
}
