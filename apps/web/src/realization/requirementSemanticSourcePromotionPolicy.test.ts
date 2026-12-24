import type { SemanticFixtureResult } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import {
  NO_SMASH_B56_EXACT_CLEAN_VALIDATION_COUNTS,
  NO_SMASH_B56_RAW_CENTER_OVERRIDE_SUMMARY,
  NO_SMASH_NEUTRAL_FIXTURE_PATH
} from "./noSmashGroundedAttackMetadata";
import type { NoSmashLookupMetadata } from "./noSmashGroundedAttackTypes";
import { getNoSmashRequirementSemanticSource } from "./requirementSemanticSourceRegistry";
import {
  isRequirementSemanticSourcePromotionEvidenceSatisfied,
  isRequirementSemanticSourcePromotionMetadataSatisfied,
  type RequirementSemanticSourcePromotionEvidence
} from "./requirementSemanticSourcePromotionPolicy";

describe("requirementSemanticSourcePromotionPolicy", () => {
  it("accepts promoted no-smash evidence", () => {
    expect(isPromotionEvidenceSatisfied(promotedEvidence())).toBe(true);
  });

  it("blocks evidence with a mismatched fixture path", () => {
    expect(
      isPromotionEvidenceSatisfied(
        promotedEvidence({
          fixturePaths: [
            "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/With Restrictor Gate/Standing/5 - Neutral.png"
          ]
        })
      )
    ).toBe(false);
  });

  it("blocks evidence with nonzero validation mismatches", () => {
    expect(
      isPromotionEvidenceSatisfied(
        promotedEvidence({
          fixtureResult: promotedFixtureResult({
            mismatched_pixels: 1
          })
        })
      )
    ).toBe(false);
  });

  it("blocks evidence for the wrong map variant", () => {
    expect(
      isPromotionEvidenceSatisfied(
        promotedEvidence({
          mapVariantId: "grounded_attacks.standing.forward"
        })
      )
    ).toBe(false);
  });

  it("blocks evidence when semantic extraction is blocked", () => {
    expect(
      isPromotionEvidenceSatisfied(
        promotedEvidence({
          semanticExtractionAllowed: false
        })
      )
    ).toBe(false);
  });

  it("blocks evidence with a shadowed visual PNG role", () => {
    expect(
      isPromotionEvidenceSatisfied(
        promotedEvidence({
          pngRole: "visual_artifact_shadowed"
        })
      )
    ).toBe(false);
  });

  it("accepts current promoted no-smash metadata", () => {
    expect(isPromotionMetadataSatisfied(promotedMetadata())).toBe(true);
  });

  it("blocks metadata with the wrong validation status", () => {
    expect(
      isPromotionMetadataSatisfied({
        ...promotedMetadata(),
        validationStatus: "deferred_pending_clean_validation"
      })
    ).toBe(false);
  });

  it("blocks metadata with wrong validation counts", () => {
    expect(
      isPromotionMetadataSatisfied({
        ...promotedMetadata(),
        validationCounts: {
          ...NO_SMASH_B56_EXACT_CLEAN_VALIDATION_COUNTS,
          mismatchedOutputIdCount: 1
        }
      })
    ).toBe(false);
  });

  it("blocks metadata with the wrong raw override summary", () => {
    expect(
      isPromotionMetadataSatisfied({
        ...promotedMetadata(),
        rawOverrideSummary: {
          rawCenterOverride: {
            ...NO_SMASH_B56_RAW_CENTER_OVERRIDE_SUMMARY.rawCenterOverride
          }
        }
      })
    ).toBe(false);
  });
});

function isPromotionEvidenceSatisfied(
  evidence: RequirementSemanticSourcePromotionEvidence
): boolean {
  return isRequirementSemanticSourcePromotionEvidenceSatisfied({
    policy: getNoSmashRequirementSemanticSource().promotionPolicy,
    evidence
  });
}

function isPromotionMetadataSatisfied(lookupMetadata: NoSmashLookupMetadata): boolean {
  return isRequirementSemanticSourcePromotionMetadataSatisfied({
    policy: getNoSmashRequirementSemanticSource().promotionPolicy,
    evidence: {
      lookupMetadata
    }
  });
}

function promotedEvidence(
  overrides: Partial<RequirementSemanticSourcePromotionEvidence> = {}
): RequirementSemanticSourcePromotionEvidence {
  return {
    semanticExtractionAllowed: true,
    pngRole: "semantic_source",
    fixturePaths: [
      "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png"
    ],
    mapVariantId: getNoSmashRequirementSemanticSource().mapVariantId,
    lookupStrategy: "FIXTURE_EXTRACTED",
    fixtureResult: promotedFixtureResult(),
    ...overrides
  };
}

function promotedFixtureResult(
  overrides: Partial<SemanticFixtureResult> = {}
): SemanticFixtureResult {
  return {
    map_variant_id: getNoSmashRequirementSemanticSource().mapVariantId,
    png_path:
      "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png",
    strategy: "FIXTURE_EXTRACTED",
    compared_pixels: 65_536,
    mismatched_pixels: 0,
    deterministic_by_output_id: true,
    raw_override_count: 1,
    png_role: "semantic_source",
    semantic_extraction_allowed: true,
    ...overrides
  };
}

function promotedMetadata(): NoSmashLookupMetadata {
  return {
    semanticSourceAuthority: "workbook_rules_and_labels",
    sourceLabelAuthority: "workbook_labels",
    lookupExtractionStrategy: "rule_compiled",
    ruleCompiledStatus: "complete",
    validationStatus: "exact_clean_fixture_match",
    validationFixtureRole: "semantic_color_source",
    validationFixturePath: NO_SMASH_NEUTRAL_FIXTURE_PATH,
    validationCounts: NO_SMASH_B56_EXACT_CLEAN_VALIDATION_COUNTS,
    rawOverrideSummary: NO_SMASH_B56_RAW_CENTER_OVERRIDE_SUMMARY,
    sourceWorkbook: "Grounded Attacks / Values & Maps.xlsx",
    sourceSheet: "Standing",
    sourceVariant: "5 - Neutral",
    fixturePath: NO_SMASH_NEUTRAL_FIXTURE_PATH,
    pngRole: "semantic_source",
    semanticExtractionAllowed: true,
    deterministicByOutputId: true,
    rawOverrideCount: 1
  };
}
