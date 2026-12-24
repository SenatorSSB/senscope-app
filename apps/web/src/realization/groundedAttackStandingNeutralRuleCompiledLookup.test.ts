import type { IndexedDataset } from "@senscope/dataset";
import type {
  EffectiveOutput,
  MapVariant,
  ResolvedOutcomeLookup,
  SemanticFixtureResult
} from "@senscope/domain";
import { describe, expect, it } from "vitest";
import effectiveOutputsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/effective_outputs.left_stick.json";
import resolvedOutcomeLookupsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/resolved_outcome_lookups.left_stick.json";
import {
  buildGroundedAttackStandingNeutralCleanRuleCompiledSourceCandidate,
  buildGroundedAttackStandingNeutralRuleCompiledLookup,
  validateGroundedAttackStandingNeutralRuleCompiledLookup
} from "./groundedAttackStandingNeutralRuleCompiledLookup";

describe("groundedAttackStandingNeutralRuleCompiledLookup", () => {
  it("builds rule-compiled output labels from dataset effective outputs", () => {
    const dataset = createDataset({
      effectiveOutputs: [
        effectiveOutput("left_stick:00001", 0, 0),
        effectiveOutput("left_stick:00002", 102, 0),
        effectiveOutput("left_stick:00003", 0, 87),
        effectiveOutput("left_stick:00004", 0, -87)
      ],
      resolvedOutcomeLookups: []
    });

    const compiled = buildGroundedAttackStandingNeutralRuleCompiledLookup({
      dataset
    });

    expect(compiled.mapVariantId).toBe("grounded_attacks.standing.neutral");
    expect(compiled.inputSource).toBe("LEFT_STICK");
    expect(Object.keys(compiled.outcomesByOutputId)).toEqual([
      "left_stick:00001",
      "left_stick:00002",
      "left_stick:00003",
      "left_stick:00004"
    ]);
    expect(compiled.outcomesByOutputId["left_stick:00001"]).toBe("Jab");
    expect(compiled.outcomesByOutputId["left_stick:00002"]).toBe("F-Smash");
    expect(compiled.outcomesByOutputId["left_stick:00003"]).toBe("U-Smash");
    expect(compiled.outcomesByOutputId["left_stick:00004"]).toBe("D-Smash");
  });

  it("reports exact validation when fixture lookup matches compiled labels", () => {
    const seedDataset = createDataset({
      effectiveOutputs: [
        effectiveOutput("left_stick:00001", 0, 0),
        effectiveOutput("left_stick:00002", 102, 0),
        effectiveOutput("left_stick:00003", 0, 87)
      ],
      resolvedOutcomeLookups: []
    });
    const compiled = buildGroundedAttackStandingNeutralRuleCompiledLookup({
      dataset: seedDataset
    });
    const exactDataset = createDataset({
      effectiveOutputs: seedDataset.effectiveOutputs,
      mapVariants: [semanticSourceNeutralMapVariant()],
      semanticFixtureResults: [semanticSourceNeutralFixtureResult()],
      resolvedOutcomeLookups: [
        {
          map_variant_id: "grounded_attacks.standing.neutral",
          input_source: "LEFT_STICK",
          strategy: "FIXTURE_EXTRACTED",
          outcomes_by_output_id: { ...compiled.outcomesByOutputId }
        }
      ]
    });

    const validation = validateGroundedAttackStandingNeutralRuleCompiledLookup({
      dataset: exactDataset
    });

    expect(validation.inspectedOutputIdCount).toBe(3);
    expect(validation.matchedOutputIdCount).toBe(3);
    expect(validation.mismatchedOutputIdCount).toBe(0);
    expect(validation.mismatchSamples).toEqual([]);
    expect(validation.deterministicByOutputId).toBe(true);
    expect(validation.ruleCompiledStatusCandidate).toBe(
      "exact_output_id_match_candidate"
    );
    expect(validation.fixtureExtractedFallbackStatus).toBe(
      "active_until_promotion_decision"
    );
  });

  it("reports mismatch diagnostics with expected and actual labels", () => {
    const dataset = createDataset({
      effectiveOutputs: [
        effectiveOutput("left_stick:00001", 0, 0),
        effectiveOutput("left_stick:00002", -102, 34)
      ],
      mapVariants: [semanticSourceNeutralMapVariant()],
      semanticFixtureResults: [semanticSourceNeutralFixtureResult()],
      resolvedOutcomeLookups: [
        {
          map_variant_id: "grounded_attacks.standing.neutral",
          input_source: "LEFT_STICK",
          strategy: "FIXTURE_EXTRACTED",
          outcomes_by_output_id: {
            "left_stick:00001": "Jab",
            "left_stick:00002": "Upward S-Smash"
          }
        }
      ]
    });

    const validation = validateGroundedAttackStandingNeutralRuleCompiledLookup({
      dataset,
      mismatchSampleLimit: 1
    });

    expect(validation.inspectedOutputIdCount).toBe(2);
    expect(validation.matchedOutputIdCount).toBe(1);
    expect(validation.mismatchedOutputIdCount).toBe(1);
    expect(validation.ruleCompiledStatusCandidate).toBe(
      "mismatched_output_id_labels_blocking"
    );
    expect(validation.fixtureExtractedFallbackStatus).toBe(
      "active_blocking_mismatch"
    );
    expect(validation.mismatchSamples).toHaveLength(1);
    expect(validation.mismatchSamples[0]).toMatchObject({
      outputId: "left_stick:00002",
      effectiveX: -102,
      effectiveY: 34,
      expectedFixtureLabel: "Upward S-Smash",
      actualRuleLabel: "F-Smash",
      actualRuleId: "grounded_attacks.standing.neutral.row_18",
      xSign: "x_lt_0",
      effectiveYBand: "y_between_neg_34_and_pos_34",
      sideAngleClass: "non_side_angle_region",
      thresholdComparisons: {
        absXGte30: true,
        absXGte102: true,
        yGte35: false,
        yLteNeg35: false,
        absoluteAngleGte028: true,
        absoluteAngleLteNeg028: false,
        sideRelativeAngleGte028: true,
        sideRelativeAngleLteNeg028: false
      },
      sideRelativeComparison: {
        ruleLabel: "F-Smash",
        ruleId: "grounded_attacks.standing.neutral.row_18",
        predicateKey: "f_smash_abs_x_gte_102",
        differsFromAbsolute: false,
        matchesExpectedFixture: false
      }
    });
    expect(validation.mismatchDiagnostics.groupedByExpectedActual).toEqual([
      {
        expectedFixtureLabel: "Upward S-Smash",
        actualRuleLabel: "F-Smash",
        count: 1
      }
    ]);
    expect(validation.mismatchDiagnostics.groupedByXSign).toEqual([
      {
        xSign: "x_lt_0",
        count: 1
      }
    ]);
    expect(
      validation.mismatchDiagnostics.sideRelativeComparison.matchesExpectedFixtureCount
    ).toBe(0);
    expect(
      validation.mismatchDiagnostics.sideRelativeComparison.differsFromAbsoluteCount
    ).toBe(0);
    expect(validation.mismatchDiagnostics.sideRelativeComparison.angleGateThresholdRad).toBe(
      0.28
    );
  });

  it("does not hand-code output_id membership", () => {
    const compiled = buildGroundedAttackStandingNeutralRuleCompiledLookup({
      dataset: createDataset({
        effectiveOutputs: [
          effectiveOutput("left_stick:12345", 102, 0),
          effectiveOutput("left_stick:54321", 0, 0)
        ],
        resolvedOutcomeLookups: []
      })
    });

    expect(Object.keys(compiled.outcomesByOutputId)).toEqual([
      "left_stick:12345",
      "left_stick:54321"
    ]);
  });

  it("compares against the neutral Without Restrictor Gate fixture lookup", () => {
    const validation = validateGroundedAttackStandingNeutralRuleCompiledLookup({
      dataset: createDatasetFromCompiledArtifacts()
    });

    expect(validation.inspectedOutputIdCount).toBe(10241);
    expect(validation.matchedOutputIdCount).toBe(10241);
    expect(validation.mismatchedOutputIdCount).toBe(0);
    expect(validation.ruleCompiledStatusCandidate).toBe(
      "exact_output_id_match_candidate"
    );
    expect(validation.fixtureExtractedFallbackStatus).toBe(
      "active_until_promotion_decision"
    );
    expect(validation.comparedLookupStrategy).toBe("FIXTURE_EXTRACTED");
    expect(validation.rawOverrideCount).toBe(1);
    expect(validation.expectedLookupPngRole).toBe("semantic_source");
    expect(validation.boundaryModeUsed).toBe("inclusive_legacy");
    expect(validation.expectedLookupSourcePath).toBe(
      "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png"
    );
    expect(validation.mismatchSamples).toEqual([]);
  });

  it("reports exact grouped diagnostics for the compiled neutral fixture comparison", () => {
    const validation = validateGroundedAttackStandingNeutralRuleCompiledLookup({
      dataset: createDatasetFromCompiledArtifacts()
    });

    expect(validation.mismatchDiagnostics).toMatchObject({
      groupedByExpectedActual: [],
      groupedByExpectedActualAndXSign: [],
      groupedByActualRule: [],
      groupedByXSign: [],
      groupedByEffectiveYBand: [],
      groupedBySideAngleClass: [],
      dominantExpectedActualGroup: null,
      sideRelativeComparison: {
        evaluatedMismatchCount: 0,
        differsFromAbsoluteCount: 0,
        matchesExpectedFixtureCount: 0,
        matchesExpectedFixtureRate: 0
      }
    });
  });

  it("builds a clean rule-compiled source candidate without consuming shadowed PNG authority", () => {
    const candidate = buildGroundedAttackStandingNeutralCleanRuleCompiledSourceCandidate({
      dataset: createDatasetFromCompiledArtifacts()
    });

    expect(candidate.metadata).toEqual({
      semanticSourceAuthority: "workbook_rules",
      lookupExtractionStrategy: "rule_compiled",
      ruleCompiledStatus: "candidate_pending_independent_clean_validation",
      pngRole: "not_used_for_semantic_authority",
      validationTarget: "internal_rule_source_consistency",
      sourceWorkbook: "Grounded Attacks / Values & Maps.xlsx",
      sourceSheet: "Standing",
      sourceVariant: "5 - Neutral",
      sourceIngredients: [
        "B40_threshold_catalog",
        "B43_workbook_row_sequence",
        "B46_B47_role_aware_resolver",
        "dense_effective_outputs"
      ]
    });
    expect(candidate.validation).toMatchObject({
      inspectedOutputIdCount: 10241,
      coveredOutputIdCount: 10241,
      missingOutputIdCount: 0,
      duplicateOutputIdCount: 0,
      deterministicByOutputId: true,
      shadowedPngAuthorityUsed: false,
      shadowedStandalonePngLookupConsumed: false,
      externalCleanValidation:
        "not_performed_no_confirmed_independent_clean_source"
    });
    expect(candidate.validation.sourceLabelCoverage.unexpectedLabels).toEqual([]);
    expect(candidate.validation.sourceLabelCoverage.missingWorkbookRowLabels).toEqual(
      []
    );
    expect(Object.keys(candidate.lookup.outcomesByOutputId)).toHaveLength(10241);
  });

  it("keeps the clean source candidate label set tied to workbook listing rows", () => {
    const candidate = buildGroundedAttackStandingNeutralCleanRuleCompiledSourceCandidate({
      dataset: createDatasetFromCompiledArtifacts()
    });

    expect(candidate.validation.sourceLabelCoverage.observedLabels).toEqual([
      "D-Smash",
      "D-Tilt",
      "Downward F-Tilt",
      "Downward S-Smash",
      "F-Smash",
      "F-Tilt",
      "Jab",
      "Turnaround D-Tilt",
      "Turnaround U-Tilt",
      "U-Smash",
      "U-Tilt",
      "Upward F-Tilt",
      "Upward S-Smash"
    ]);
    expect(candidate.validation.sourceLabelCoverage.workbookRowLabels).toEqual(
      candidate.validation.sourceLabelCoverage.observedLabels
    );
  });
});

function effectiveOutput(
  output_id: string,
  effective_x: number,
  effective_y: number
): EffectiveOutput {
  return {
    output_id,
    input_source: "LEFT_STICK",
    effective_x,
    effective_y
  } as unknown as EffectiveOutput;
}

function createDataset(args: {
  effectiveOutputs: readonly EffectiveOutput[];
  resolvedOutcomeLookups: readonly ResolvedOutcomeLookup[];
  mapVariants?: readonly MapVariant[];
  semanticFixtureResults?: readonly SemanticFixtureResult[];
}): IndexedDataset {
  return {
    datasetId: "mock-left-stick",
    inputSource: "LEFT_STICK",
    effectiveOutputs: [...args.effectiveOutputs],
    resolvedOutcomeLookups: [...args.resolvedOutcomeLookups],
    mapVariants: [...(args.mapVariants ?? [])],
    semanticFixtureResults: [...(args.semanticFixtureResults ?? [])]
  } as unknown as IndexedDataset;
}

function createDatasetFromCompiledArtifacts(): IndexedDataset {
  return createDataset({
    effectiveOutputs:
      effectiveOutputsArtifact.effective_outputs as unknown as EffectiveOutput[],
    resolvedOutcomeLookups:
      resolvedOutcomeLookupsArtifact.resolved_outcome_lookups as unknown as ResolvedOutcomeLookup[]
  });
}

function semanticSourceNeutralMapVariant(): MapVariant {
  return {
    map_variant_id: "grounded_attacks.standing.neutral",
    dataset_id: "mock-left-stick",
    label: "Standing / 5 - Neutral",
    map_family_id: "grounded_attacks",
    input_source: "LEFT_STICK",
    context: {
      state_group: "GROUNDED",
      input_family: "ATTACK",
      source_state: "Standing"
    },
    workbook_path: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
    sheet_name: "Standing",
    png_paths: ["Fixtures/Standing/5 - Neutral.semantic-source.png"],
    png_role: "semantic_source",
    semantic_lookup_policy: "allowed",
    source_authority: "AUTHORITATIVE_WORKBOOK"
  };
}

function semanticSourceNeutralFixtureResult(): SemanticFixtureResult {
  return {
    map_variant_id: "grounded_attacks.standing.neutral",
    png_path: "Fixtures/Standing/5 - Neutral.semantic-source.png",
    strategy: "FIXTURE_EXTRACTED",
    compared_pixels: 65_536,
    mismatched_pixels: 0,
    deterministic_by_output_id: true,
    raw_override_count: 0,
    png_role: "semantic_source",
    semantic_extraction_allowed: true
  };
}
