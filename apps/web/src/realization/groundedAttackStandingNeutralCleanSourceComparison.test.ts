import type { IndexedDataset } from "@senscope/dataset";
import type { EffectiveOutput } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import {
  buildGroundedAttackStandingNeutralExpectedLookupFromRawOutcomes,
  compareGroundedAttackStandingNeutralAgainstCleanExpectedSource
} from "./groundedAttackStandingNeutralCleanSourceComparison";
import { buildGroundedAttackStandingNeutralRuleCompiledLookup } from "./groundedAttackStandingNeutralRuleCompiledLookup";

const BLOCKED_SHADOWED_SOURCE = Object.freeze({
  mapVariantId: "grounded_attacks.standing.neutral",
  inputSource: "LEFT_STICK",
  workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
  workbookDisplayPath: "Grounded Attacks / Values & Maps.xlsx",
  sheetName: "Standing",
  mapVariantHeader: "5 - Neutral",
  imageAnchorCell: "L2",
  imagePartPath: "xl/media/image10.png",
  imageWidth: 256,
  imageHeight: 256,
  uniqueColors: [
    "#00005C",
    "#000099",
    "#0000CC",
    "#0000FF",
    "#005C00",
    "#009900",
    "#00CC00",
    "#00FF00",
    "#5C0000",
    "#660000",
    "#990000",
    "#CC0000",
    "#FF0000",
    "#FFFF00"
  ],
  semanticLabelColors: [
    "#000000",
    "#000099",
    "#0000CC",
    "#0000FF",
    "#009900",
    "#00CC00",
    "#00FF00",
    "#660000",
    "#990000",
    "#CC0000",
    "#FF0000",
    "#FFFF00"
  ],
  nonSemanticColors: ["#00005C", "#005C00", "#5C0000"],
  sourceRole: "visual_artifact_shadowed",
  sourceRoleEvidence: [
    "Embedded map contains non-semantic dimmed color variants of semantic colors."
  ]
} as const);

const SEMANTIC_SOURCE = Object.freeze({
  ...BLOCKED_SHADOWED_SOURCE,
  sourceRole: "semantic_color_source",
  nonSemanticColors: [],
  sourceRoleEvidence: ["All embedded-map colors match workbook semantic label colors."]
} as const);

describe("groundedAttackStandingNeutralCleanSourceComparison", () => {
  it("blocks comparison when expected source is shadowed visual artifact", () => {
    const dataset = createDataset({
      effectiveOutputs: [
        effectiveOutput("left_stick:00001", 0, 0),
        effectiveOutput("left_stick:00002", 102, 0)
      ]
    });
    const expectedLookup = {
      mapVariantId: "grounded_attacks.standing.neutral" as const,
      inputSource: "LEFT_STICK" as const,
      outcomesByOutputId: {
        "left_stick:00001": "Jab",
        "left_stick:00002": "F-Smash"
      },
      deterministicByOutputId: true,
      rawOverrideCount: 0,
      unresolvedRawCoordCount: 0
    };

    const comparison = compareGroundedAttackStandingNeutralAgainstCleanExpectedSource({
      dataset,
      expectedSource: BLOCKED_SHADOWED_SOURCE,
      expectedLookup
    });

    expect(comparison.comparisonStatus).toBe("blocked_source_not_semantic_color");
    expect(comparison.inspectedOutputIdCount).toBe(2);
    expect(comparison.matchedOutputIdCount).toBe(0);
    expect(comparison.mismatchedOutputIdCount).toBe(0);
    expect(comparison.mismatchSamples).toEqual([]);
    expect(comparison.noSmashPromotionEligibility).toBe("not_eligible_source_not_clean");
  });

  it("compares against clean expected lookup and reports exact match", () => {
    const dataset = createDataset({
      effectiveOutputs: [
        effectiveOutput("left_stick:00001", 0, 0),
        effectiveOutput("left_stick:00002", 102, 0),
        effectiveOutput("left_stick:00003", 0, 87)
      ]
    });
    const compiled = buildGroundedAttackStandingNeutralRuleCompiledLookup({ dataset });

    const comparison = compareGroundedAttackStandingNeutralAgainstCleanExpectedSource({
      dataset,
      expectedSource: SEMANTIC_SOURCE,
      expectedLookup: {
        mapVariantId: "grounded_attacks.standing.neutral",
        inputSource: "LEFT_STICK",
        outcomesByOutputId: { ...compiled.outcomesByOutputId },
        deterministicByOutputId: true,
        rawOverrideCount: 0,
        unresolvedRawCoordCount: 0
      }
    });

    expect(comparison.comparisonStatus).toBe(
      "compared_against_clean_expected_lookup"
    );
    expect(comparison.inspectedOutputIdCount).toBe(3);
    expect(comparison.matchedOutputIdCount).toBe(3);
    expect(comparison.mismatchedOutputIdCount).toBe(0);
    expect(comparison.deterministicByOutputId).toBe(true);
    expect(comparison.rawOverrideCount).toBe(0);
    expect(comparison.mismatchSamples).toEqual([]);
    expect(comparison.noSmashPromotionEligibility).toBe(
      "eligible_for_next_issue_promotion_review"
    );
  });

  it("reports mismatch samples with expected/actual labels and rule metadata", () => {
    const dataset = createDataset({
      effectiveOutputs: [effectiveOutput("left_stick:00002", -102, 34)]
    });

    const comparison = compareGroundedAttackStandingNeutralAgainstCleanExpectedSource({
      dataset,
      expectedSource: SEMANTIC_SOURCE,
      expectedLookup: {
        mapVariantId: "grounded_attacks.standing.neutral",
        inputSource: "LEFT_STICK",
        outcomesByOutputId: {
          "left_stick:00002": "Upward S-Smash"
        },
        deterministicByOutputId: true,
        rawOverrideCount: 0,
        unresolvedRawCoordCount: 0
      },
      mismatchSampleLimit: 1
    });

    expect(comparison.comparisonStatus).toBe(
      "compared_against_clean_expected_lookup"
    );
    expect(comparison.inspectedOutputIdCount).toBe(1);
    expect(comparison.matchedOutputIdCount).toBe(0);
    expect(comparison.mismatchedOutputIdCount).toBe(1);
    expect(comparison.noSmashPromotionEligibility).toBe(
      "not_eligible_mismatched_outcomes"
    );
    expect(comparison.mismatchSamples).toHaveLength(1);
    expect(comparison.mismatchSamples[0]).toMatchObject({
      outputId: "left_stick:00002",
      effectiveX: -102,
      effectiveY: 34,
      expectedFixtureLabel: "Upward S-Smash",
      actualRuleLabel: "F-Smash",
      actualRuleId: "grounded_attacks.standing.neutral.row_18"
    });
  });

  it("builds expected lookup membership from dataset raw-to-output mapping", () => {
    const dataset = createDataset({
      effectiveOutputs: [effectiveOutput("left_stick:00001", 0, 0)],
      rawCoordToOutputId: {
        "0,0": "left_stick:00001",
        "1,1": "left_stick:00001"
      }
    });

    const expectedLookup = buildGroundedAttackStandingNeutralExpectedLookupFromRawOutcomes(
      {
        dataset,
        rawOutcomes: [
          { rawX: 0, rawY: 0, outcomeLabel: "Jab" },
          { rawX: 1, rawY: 1, outcomeLabel: "Jab" },
          { rawX: 9, rawY: 9, outcomeLabel: "Jab" }
        ]
      }
    );

    expect(Object.keys(expectedLookup.outcomesByOutputId)).toEqual([
      "left_stick:00001"
    ]);
    expect(expectedLookup.outcomesByOutputId["left_stick:00001"]).toBe("Jab");
    expect(expectedLookup.deterministicByOutputId).toBe(true);
    expect(expectedLookup.rawOverrideCount).toBe(0);
    expect(expectedLookup.unresolvedRawCoordCount).toBe(1);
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
  rawCoordToOutputId?: Readonly<Record<string, string>>;
}): IndexedDataset {
  const rawLookup = args.rawCoordToOutputId ?? {};
  return {
    datasetId: "mock-left-stick",
    inputSource: "LEFT_STICK",
    effectiveOutputs: [...args.effectiveOutputs],
    getOutputIdForRawCoord(rawCoord: { raw_x: number; raw_y: number }) {
      return rawLookup[`${rawCoord.raw_x},${rawCoord.raw_y}`];
    }
  } as unknown as IndexedDataset;
}
