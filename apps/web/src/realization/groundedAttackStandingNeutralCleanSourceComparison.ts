import type { IndexedDataset } from "@senscope/dataset";
import {
  buildGroundedAttackStandingNeutralMismatchDiagnostics,
  buildGroundedAttackStandingNeutralMismatchSample,
  type GroundedAttackStandingNeutralMismatchDiagnostics,
  type GroundedAttackStandingNeutralMismatchSample
} from "./groundedAttackStandingNeutralMismatchDiagnostics";
import { buildGroundedAttackStandingNeutralRuleCompiledLookup } from "./groundedAttackStandingNeutralRuleCompiledLookup";
import { resolveGroundedAttackStandingNeutral } from "./groundedAttackStandingNeutralResolver";

const MAP_VARIANT_ID = "grounded_attacks.standing.neutral";

export type GroundedAttackStandingNeutralCleanSourceRole =
  | "semantic_color_source"
  | "visual_artifact_shadowed"
  | "unknown_image_role";

export type GroundedAttackStandingNeutralCleanExpectedSource = {
  mapVariantId: "grounded_attacks.standing.neutral";
  inputSource: "LEFT_STICK";
  workbookPath: string;
  workbookDisplayPath: string;
  sheetName: string;
  mapVariantHeader: string;
  imageAnchorCell: string;
  imagePartPath: string;
  imageWidth: number;
  imageHeight: number;
  uniqueColors: readonly string[];
  semanticLabelColors: readonly string[];
  nonSemanticColors: readonly string[];
  sourceRole: GroundedAttackStandingNeutralCleanSourceRole;
  sourceRoleEvidence: readonly string[];
};

export type GroundedAttackStandingNeutralExpectedRawOutcome = {
  rawX: number;
  rawY: number;
  outcomeLabel: string;
};

export type GroundedAttackStandingNeutralExpectedLookup = {
  mapVariantId: "grounded_attacks.standing.neutral";
  inputSource: "LEFT_STICK";
  outcomesByOutputId: Readonly<Record<string, string>>;
  deterministicByOutputId: boolean;
  rawOverrideCount: number;
  unresolvedRawCoordCount: number;
};

export type GroundedAttackStandingNeutralCleanSourceComparison = {
  mapVariantId: "grounded_attacks.standing.neutral";
  inputSource: "LEFT_STICK";
  expectedSource: GroundedAttackStandingNeutralCleanExpectedSource;
  comparedLookupStrategy: "RULE_COMPILED_APP_LOCAL_PROTOTYPE";
  comparisonStatus:
    | "blocked_source_not_semantic_color"
    | "blocked_missing_expected_lookup"
    | "compared_against_clean_expected_lookup";
  inspectedOutputIdCount: number;
  matchedOutputIdCount: number;
  mismatchedOutputIdCount: number;
  deterministicByOutputId: boolean | null;
  rawOverrideCount: number | null;
  mismatchSamples: readonly GroundedAttackStandingNeutralMismatchSample[];
  mismatchDiagnostics: GroundedAttackStandingNeutralMismatchDiagnostics;
  noSmashPromotionEligibility:
    | "not_eligible_source_not_clean"
    | "not_eligible_expected_lookup_missing"
    | "not_eligible_mismatched_outcomes"
    | "eligible_for_next_issue_promotion_review";
};

export function buildGroundedAttackStandingNeutralExpectedLookupFromRawOutcomes(
  args: {
    dataset: IndexedDataset;
    rawOutcomes: readonly GroundedAttackStandingNeutralExpectedRawOutcome[];
  }
): GroundedAttackStandingNeutralExpectedLookup {
  const byOutputId = new Map<string, string>();
  let rawOverrideCount = 0;
  let unresolvedRawCoordCount = 0;

  for (const rawOutcome of args.rawOutcomes) {
    const outputId = args.dataset.getOutputIdForRawCoord({
      raw_x: rawOutcome.rawX,
      raw_y: rawOutcome.rawY
    });
    if (outputId === undefined) {
      unresolvedRawCoordCount += 1;
      continue;
    }
    const existingLabel = byOutputId.get(outputId);
    if (existingLabel === undefined) {
      byOutputId.set(outputId, rawOutcome.outcomeLabel);
      continue;
    }
    if (existingLabel !== rawOutcome.outcomeLabel) {
      rawOverrideCount += 1;
    }
  }

  const outcomesByOutputId: Record<string, string> = {};
  for (const [outputId, label] of [...byOutputId.entries()].sort((a, b) =>
    a[0].localeCompare(b[0])
  )) {
    outcomesByOutputId[outputId] = label;
  }

  return {
    mapVariantId: MAP_VARIANT_ID,
    inputSource: "LEFT_STICK",
    outcomesByOutputId,
    deterministicByOutputId: rawOverrideCount === 0,
    rawOverrideCount,
    unresolvedRawCoordCount
  };
}

export function compareGroundedAttackStandingNeutralAgainstCleanExpectedSource(args: {
  dataset: IndexedDataset;
  expectedSource: GroundedAttackStandingNeutralCleanExpectedSource;
  expectedLookup?: GroundedAttackStandingNeutralExpectedLookup;
  mismatchSampleLimit?: number;
}): GroundedAttackStandingNeutralCleanSourceComparison {
  const compiled = buildGroundedAttackStandingNeutralRuleCompiledLookup({
    dataset: args.dataset
  });
  const inspectedOutputIds = Object.keys(compiled.outcomesByOutputId).sort((a, b) =>
    a.localeCompare(b)
  );
  const emptyDiagnostics = buildGroundedAttackStandingNeutralMismatchDiagnostics({
    mismatches: []
  });

  if (args.expectedSource.sourceRole !== "semantic_color_source") {
    return {
      mapVariantId: MAP_VARIANT_ID,
      inputSource: "LEFT_STICK",
      expectedSource: args.expectedSource,
      comparedLookupStrategy: compiled.strategy,
      comparisonStatus: "blocked_source_not_semantic_color",
      inspectedOutputIdCount: inspectedOutputIds.length,
      matchedOutputIdCount: 0,
      mismatchedOutputIdCount: 0,
      deterministicByOutputId: null,
      rawOverrideCount: null,
      mismatchSamples: Object.freeze([]),
      mismatchDiagnostics: emptyDiagnostics,
      noSmashPromotionEligibility: "not_eligible_source_not_clean"
    };
  }

  if (args.expectedLookup === undefined) {
    return {
      mapVariantId: MAP_VARIANT_ID,
      inputSource: "LEFT_STICK",
      expectedSource: args.expectedSource,
      comparedLookupStrategy: compiled.strategy,
      comparisonStatus: "blocked_missing_expected_lookup",
      inspectedOutputIdCount: inspectedOutputIds.length,
      matchedOutputIdCount: 0,
      mismatchedOutputIdCount: 0,
      deterministicByOutputId: null,
      rawOverrideCount: null,
      mismatchSamples: Object.freeze([]),
      mismatchDiagnostics: emptyDiagnostics,
      noSmashPromotionEligibility: "not_eligible_expected_lookup_missing"
    };
  }

  const effectiveOutputById = new Map(
    args.dataset.effectiveOutputs.map((output) => [output.output_id, output] as const)
  );
  const allMismatches: GroundedAttackStandingNeutralMismatchSample[] = [];
  let matchedOutputIdCount = 0;

  for (const outputId of inspectedOutputIds) {
    const effectiveOutput = effectiveOutputById.get(outputId);
    if (effectiveOutput === undefined) {
      throw new Error(`Missing effective output row for ${outputId}.`);
    }
    const expectedLabel = args.expectedLookup.outcomesByOutputId[outputId] ?? null;
    const absoluteResolved = resolveGroundedAttackStandingNeutral(
      {
        effective_x: effectiveOutput.effective_x,
        effective_y: effectiveOutput.effective_y
      },
      { angleMode: "absolute" }
    );
    const sideRelativeResolved = resolveGroundedAttackStandingNeutral(
      {
        effective_x: effectiveOutput.effective_x,
        effective_y: effectiveOutput.effective_y
      },
      { angleMode: "side_relative" }
    );
    if (expectedLabel !== null && expectedLabel === sideRelativeResolved.sourceLabel) {
      matchedOutputIdCount += 1;
      continue;
    }
    allMismatches.push(
      buildGroundedAttackStandingNeutralMismatchSample({
        outputId,
        effectiveX: effectiveOutput.effective_x,
        effectiveY: effectiveOutput.effective_y,
        expectedFixtureLabel: expectedLabel,
        absoluteResolved,
        sideRelativeResolved
      })
    );
  }

  const mismatchSampleLimit = args.mismatchSampleLimit ?? 20;
  const mismatchSamples = Object.freeze(allMismatches.slice(0, mismatchSampleLimit));
  const mismatchedOutputIdCount = inspectedOutputIds.length - matchedOutputIdCount;
  const mismatchDiagnostics = buildGroundedAttackStandingNeutralMismatchDiagnostics({
    mismatches: allMismatches
  });

  return {
    mapVariantId: MAP_VARIANT_ID,
    inputSource: "LEFT_STICK",
    expectedSource: args.expectedSource,
    comparedLookupStrategy: compiled.strategy,
    comparisonStatus: "compared_against_clean_expected_lookup",
    inspectedOutputIdCount: inspectedOutputIds.length,
    matchedOutputIdCount,
    mismatchedOutputIdCount,
    deterministicByOutputId: args.expectedLookup.deterministicByOutputId,
    rawOverrideCount: args.expectedLookup.rawOverrideCount,
    mismatchSamples,
    mismatchDiagnostics,
    noSmashPromotionEligibility:
      mismatchedOutputIdCount === 0 && args.expectedLookup.deterministicByOutputId
        ? "eligible_for_next_issue_promotion_review"
        : "not_eligible_mismatched_outcomes"
  };
}
