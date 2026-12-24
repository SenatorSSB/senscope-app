import type { MapVariant, ResolvedOutcomeLookup } from "@senscope/domain";
import type { SemanticPngRole } from "./semanticPngRoles";

export type SemanticLookupSourceAuthority =
  | "workbook_rules"
  | "workbook_rules_and_labels"
  | "workbook_labels"
  | "manual_evidence"
  | "unknown";

export type SemanticLookupExtractionStrategy =
  | "rule_compiled"
  | "fixture_extracted"
  | "fixture_blocked_shadowed_png"
  | "manual_fixture"
  | "generated_dataset"
  | "unknown";

export type SemanticLookupRuleCompiledStatus =
  | "complete"
  | "blocked"
  | "deferred"
  | "unavailable"
  | "unknown";

export type NoSmashLookupMetadata = {
  semanticSourceAuthority: SemanticLookupSourceAuthority;
  sourceLabelAuthority: SemanticLookupSourceAuthority;
  lookupExtractionStrategy: SemanticLookupExtractionStrategy;
  ruleCompiledStatus: SemanticLookupRuleCompiledStatus;
  validationStatus:
    | "exact_clean_fixture_match"
    | "deferred_pending_clean_validation"
    | "blocked_shadowed_fixture_lookup"
    | "unknown";
  validationFixtureRole:
    | "semantic_color_source"
    | "semantic_source"
    | "regression_fixture"
    | "visual_artifact_shadowed"
    | "unknown_png_role";
  validationFixturePath: string;
  validationCounts: {
    inspectedOutputIdCount: number | "unknown";
    matchedOutputIdCount: number | "unknown";
    mismatchedOutputIdCount: number | "unknown";
    deterministicByOutputId: boolean | "unknown";
    rawOverrideCount: number | "unknown";
  };
  rawOverrideSummary:
    | {
        rawCenterOverride: {
          rawX: 128;
          rawY: 128;
          effectiveX: 0;
          effectiveY: 0;
          overrideSourceLabel: "No Attack";
          outputEquivalenceMajoritySourceLabel: "Jab";
          note: string;
        };
      }
    | "unknown";
  sourceWorkbook: string;
  sourceSheet: string;
  sourceVariant: string;
  fixturePath: string;
  pngRole: SemanticPngRole;
  semanticExtractionAllowed: boolean;
  deterministicByOutputId: boolean | "unknown";
  rawOverrideCount: number | "unknown";
};

export type NoSmashGroundedAttackRuntimeLookupSummary = {
  strategy: string;
  fixturePath: string;
  note: string;
};

export type NoSmashGroundedAttackSemanticSource = {
  mapVariant: MapVariant | undefined;
  lookup: ResolvedOutcomeLookup | undefined;
  lookupMetadata: NoSmashLookupMetadata;
  runtimeLookup: NoSmashGroundedAttackRuntimeLookupSummary;
};
