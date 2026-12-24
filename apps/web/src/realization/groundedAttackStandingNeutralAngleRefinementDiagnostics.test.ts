import type { IndexedDataset } from "@senscope/dataset";
import type { EffectiveOutput, MapVariant, ResolvedOutcomeLookup } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import effectiveOutputsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/effective_outputs.left_stick.json";
import resolvedOutcomeLookupsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/resolved_outcome_lookups.left_stick.json";
import { buildGroundedAttackStandingNeutralAngleRefinementDiagnostics } from "./groundedAttackStandingNeutralAngleRefinementDiagnostics";

describe("buildGroundedAttackStandingNeutralAngleRefinementDiagnostics", () => {
  it("evaluates angle-refinement diagnostics for the clean Without Restrictor Gate semantic fixture", () => {
    const diagnostics = buildGroundedAttackStandingNeutralAngleRefinementDiagnostics({
      dataset: createDatasetFromCompiledArtifacts()
    });

    expect(diagnostics.inspectedOutputIdCount).toBe(10241);
    expect(diagnostics.currentMatchedOutputIdCount).toBe(10241);
    expect(diagnostics.currentMismatchedOutputIdCount).toBe(0);
    expect(diagnostics.dominantRemainingMismatch).toEqual({
      expectedFixtureLabel: "Upward F-Tilt",
      actualRuleLabel: "F-Tilt",
      count: 0
    });
    expect(diagnostics.remainingMismatchCounts).toEqual({
      expectedDownwardFTiltActualFTilt: 0,
      fSmashAngleVariantMismatches: 0
    });
    expect(diagnostics.sideRelativeComparison).toEqual({
      evaluatedMismatchCount: 0,
      differsFromAbsoluteCount: 0,
      matchesExpectedFixtureCount: 0,
      matchesExpectedFixtureRate: 0
    });
    expect(diagnostics.expectedUpwardFTiltActualFTilt.count).toBe(0);
    expect(diagnostics.candidateModeComparisons).not.toEqual([]);
    expect(diagnostics.fixtureShimComparison.summary).not.toContain(
      "blocked from semantic validation"
    );
  });

  it("blocks angle-refinement diagnostics when fixture authority is shadowed", () => {
    const diagnostics = buildGroundedAttackStandingNeutralAngleRefinementDiagnostics({
      dataset: createDatasetFromCompiledArtifacts({
        mapVariants: [shadowedNeutralMapVariant()]
      })
    });

    expect(diagnostics.inspectedOutputIdCount).toBe(10241);
    expect(diagnostics.currentMatchedOutputIdCount).toBe(0);
    expect(diagnostics.currentMismatchedOutputIdCount).toBe(0);
    expect(diagnostics.dominantRemainingMismatch).toEqual({
      expectedFixtureLabel: "Upward F-Tilt",
      actualRuleLabel: "F-Tilt",
      count: 0
    });
    expect(diagnostics.remainingMismatchCounts).toEqual({
      expectedDownwardFTiltActualFTilt: 0,
      fSmashAngleVariantMismatches: 0
    });
    expect(diagnostics.sideRelativeComparison).toEqual({
      evaluatedMismatchCount: 0,
      differsFromAbsoluteCount: 0,
      matchesExpectedFixtureCount: 0,
      matchesExpectedFixtureRate: 0
    });
    expect(diagnostics.expectedUpwardFTiltActualFTilt.count).toBe(0);
    expect(diagnostics.candidateModeComparisons).toEqual([]);
    expect(diagnostics.fixtureShimComparison.summary).toContain(
      "blocked from semantic validation"
    );
  });
});

function createDatasetFromCompiledArtifacts(args: {
  mapVariants?: readonly MapVariant[];
} = {}): IndexedDataset {
  return {
    datasetId: "mock-left-stick",
    inputSource: "LEFT_STICK",
    effectiveOutputs:
      effectiveOutputsArtifact.effective_outputs as unknown as EffectiveOutput[],
    resolvedOutcomeLookups:
      resolvedOutcomeLookupsArtifact.resolved_outcome_lookups as unknown as ResolvedOutcomeLookup[],
    mapVariants: args.mapVariants
  } as unknown as IndexedDataset;
}

function shadowedNeutralMapVariant(): MapVariant {
  return {
    map_variant_id: "grounded_attacks.standing.neutral",
    dataset_id: "mock-left-stick",
    label: "Standing / 5 - Neutral",
    map_family_id: "grounded_attacks",
    input_source: "LEFT_STICK",
    context: { state_group: "GROUNDED", input_family: "ATTACK" },
    workbook_path: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
    sheet_name: "Standing",
    png_paths: [
      "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/With Restrictor Gate/Standing/5 - Neutral.png"
    ],
    png_role: "visual_artifact_shadowed",
    semantic_lookup_policy: "blocked_shadowed_png",
    source_authority: "PNG_FIXTURE_EXTRACTED"
  } as const satisfies MapVariant;
}
