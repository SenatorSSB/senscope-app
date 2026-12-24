import { describe, expect, it } from "vitest";
import {
  blockedUnknownAuthority,
  candidateSeedAuthority,
  conservativeThresholdAuthority,
  manualEvidenceOnlyAuthority,
  noSmashAuthorityFromLookupMetadata,
  scalarMetricObjectiveAuthority,
  REQUIREMENT_QUERY_AUTHORITY_KINDS,
  REQUIREMENT_QUERY_SOURCE_AUTHORITIES,
  REQUIREMENT_QUERY_VALIDATION_STATUSES
} from "./requirementQueryAuthority";
import type { NoSmashLookupMetadata } from "./noSmashGroundedAttackTypes";

describe("requirementQueryAuthority", () => {
  it("defines the expected normalized authority vocabularies", () => {
    expect(REQUIREMENT_QUERY_AUTHORITY_KINDS).toEqual([
      "rule_compiled_semantic_lookup",
      "threshold_catalog_predicate",
      "scalar_metric_objective",
      "candidate_seed",
      "manual_evidence_only",
      "blocked_unknown_source"
    ]);
    expect(REQUIREMENT_QUERY_VALIDATION_STATUSES).toEqual([
      "exact_clean_fixture_match",
      "owner_approved_rule_replay",
      "conservative_threshold_model",
      "not_validated_semantic_outcome",
      "seed_only",
      "blocked_unknown_source"
    ]);
    expect(REQUIREMENT_QUERY_SOURCE_AUTHORITIES).toEqual([
      "workbook_rules_and_labels",
      "owner_approved_rule",
      "params_threshold_catalog",
      "derived_metrics",
      "user_seed",
      "manual_evidence",
      "unknown"
    ]);
  });

  it("maps promoted no-smash metadata to rule-compiled exact-clean authority", () => {
    const authority = noSmashAuthorityFromLookupMetadata({
      lookupMetadata: promotedNoSmashLookupMetadata()
    });

    expect(authority).toEqual(
      expect.objectContaining({
        authorityKind: "rule_compiled_semantic_lookup",
        validationStatus: "exact_clean_fixture_match",
        sourceAuthority: "workbook_rules_and_labels",
        extractionStrategy: "rule_compiled",
        fixtureRole: "semantic_color_source",
        scope: "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK only",
        validationCounts: {
          inspectedOutputIdCount: 10241,
          matchedOutputIdCount: 10241,
          mismatchedOutputIdCount: 0,
          deterministicByOutputId: true,
          rawOverrideCount: 1
        }
      })
    );
  });

  it("maps blocked no-smash metadata to blocked_unknown_source", () => {
    const authority = noSmashAuthorityFromLookupMetadata({
      lookupMetadata: {
        ...promotedNoSmashLookupMetadata(),
        validationFixtureRole: "visual_artifact_shadowed",
        semanticExtractionAllowed: false,
        lookupExtractionStrategy: "fixture_extracted",
        ruleCompiledStatus: "blocked",
        validationStatus: "blocked_shadowed_fixture_lookup"
      }
    });

    expect(authority).toEqual(
      expect.objectContaining({
        authorityKind: "blocked_unknown_source",
        validationStatus: "blocked_unknown_source",
        sourceAuthority: "unknown",
        extractionStrategy: "unknown",
        fixtureRole: "visual_artifact_shadowed"
      })
    );
  });

  it("builds conservative threshold predicate authority", () => {
    expect(
      conservativeThresholdAuthority({
        scope: "LEFT_STICK conservative envelope"
      })
    ).toEqual(
      expect.objectContaining({
        authorityKind: "threshold_catalog_predicate",
        validationStatus: "conservative_threshold_model",
        sourceAuthority: "params_threshold_catalog",
        extractionStrategy: "threshold_catalog",
        fixtureRole: "not_applicable"
      })
    );
  });

  it("builds scalar metric objective authority", () => {
    expect(
      scalarMetricObjectiveAuthority({
        scope: "Selected preset objective ranking"
      })
    ).toEqual(
      expect.objectContaining({
        authorityKind: "scalar_metric_objective",
        validationStatus: "not_validated_semantic_outcome",
        sourceAuthority: "derived_metrics",
        extractionStrategy: "derived_metric_objective",
        fixtureRole: "not_applicable"
      })
    );
  });

  it("builds candidate-seed authority", () => {
    expect(
      candidateSeedAuthority({
        scope: "Selected scalar preset candidate seed"
      })
    ).toEqual(
      expect.objectContaining({
        authorityKind: "candidate_seed",
        validationStatus: "seed_only",
        sourceAuthority: "user_seed",
        extractionStrategy: "seed_membership",
        fixtureRole: "not_applicable"
      })
    );
  });

  it("builds manual-only evidence authority without semantic-truth promotion", () => {
    expect(
      manualEvidenceOnlyAuthority({
        scope: "Manual SPECIAL fixture evidence"
      })
    ).toEqual(
      expect.objectContaining({
        authorityKind: "manual_evidence_only",
        validationStatus: "not_validated_semantic_outcome",
        sourceAuthority: "manual_evidence",
        extractionStrategy: "manual_evidence",
        fixtureRole: "not_applicable"
      })
    );
  });

  it("builds blocked unknown authority for unavailable requirements", () => {
    expect(
      blockedUnknownAuthority({
        scope: "Unavailable requirement source"
      })
    ).toEqual(
      expect.objectContaining({
        authorityKind: "blocked_unknown_source",
        validationStatus: "blocked_unknown_source",
        sourceAuthority: "unknown",
        extractionStrategy: "unknown",
        fixtureRole: "unknown"
      })
    );
  });
});

function promotedNoSmashLookupMetadata(): NoSmashLookupMetadata {
  return {
    semanticSourceAuthority: "workbook_rules_and_labels",
    sourceLabelAuthority: "workbook_labels",
    lookupExtractionStrategy: "rule_compiled",
    ruleCompiledStatus: "complete",
    validationStatus: "exact_clean_fixture_match",
    validationFixtureRole: "semantic_color_source",
    validationFixturePath:
      "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png",
    validationCounts: {
      inspectedOutputIdCount: 10241,
      matchedOutputIdCount: 10241,
      mismatchedOutputIdCount: 0,
      deterministicByOutputId: true,
      rawOverrideCount: 1
    },
    rawOverrideSummary: {
      rawCenterOverride: {
        rawX: 128,
        rawY: 128,
        effectiveX: 0,
        effectiveY: 0,
        overrideSourceLabel: "No Attack",
        outputEquivalenceMajoritySourceLabel: "Jab",
        note: "Exact raw center is No Attack in the clean fixture."
      }
    },
    sourceWorkbook: "Grounded Attacks / Values & Maps.xlsx",
    sourceSheet: "Standing",
    sourceVariant: "5 - Neutral",
    fixturePath:
      "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png",
    pngRole: "semantic_source",
    semanticExtractionAllowed: true,
    deterministicByOutputId: true,
    rawOverrideCount: 1
  };
}
