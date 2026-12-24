import type { NoSmashLookupMetadata } from "./noSmashGroundedAttackTypes";
import { NO_SMASH_GROUNDED_ATTACK_SCOPE } from "./noSmashGroundedAttackMetadata";

export const REQUIREMENT_QUERY_AUTHORITY_KINDS = [
  "rule_compiled_semantic_lookup",
  "threshold_catalog_predicate",
  "scalar_metric_objective",
  "candidate_seed",
  "manual_evidence_only",
  "blocked_unknown_source"
] as const;

export const REQUIREMENT_QUERY_VALIDATION_STATUSES = [
  "exact_clean_fixture_match",
  "owner_approved_rule_replay",
  "conservative_threshold_model",
  "not_validated_semantic_outcome",
  "seed_only",
  "blocked_unknown_source"
] as const;

export const REQUIREMENT_QUERY_SOURCE_AUTHORITIES = [
  "workbook_rules_and_labels",
  "owner_approved_rule",
  "params_threshold_catalog",
  "derived_metrics",
  "user_seed",
  "manual_evidence",
  "unknown"
] as const;

export type RequirementQueryAuthorityKind =
  (typeof REQUIREMENT_QUERY_AUTHORITY_KINDS)[number];
export type RequirementQueryAuthorityValidationStatus =
  (typeof REQUIREMENT_QUERY_VALIDATION_STATUSES)[number];
export type RequirementQuerySourceAuthority =
  (typeof REQUIREMENT_QUERY_SOURCE_AUTHORITIES)[number];

export type RequirementQueryAuthority = {
  authorityKind: RequirementQueryAuthorityKind;
  validationStatus: RequirementQueryAuthorityValidationStatus;
  sourceAuthority: RequirementQuerySourceAuthority;
  extractionStrategy:
    | "rule_compiled"
    | "threshold_catalog"
    | "derived_metric_objective"
    | "seed_membership"
    | "manual_evidence"
    | "unknown";
  fixtureRole:
    | "semantic_color_source"
    | "regression_fixture"
    | "visual_artifact_shadowed"
    | "not_applicable"
    | "unknown";
  scope: string;
  limitations: readonly string[];
  validationCounts?:
    | {
        inspectedOutputIdCount: number | "unknown";
        matchedOutputIdCount: number | "unknown";
        mismatchedOutputIdCount: number | "unknown";
        deterministicByOutputId: boolean | "unknown";
        rawOverrideCount: number | "unknown";
      }
    | undefined;
  rawOverrideSummary: NoSmashLookupMetadata["rawOverrideSummary"] | "not_applicable";
};

export function noSmashAuthorityFromLookupMetadata(args: {
  lookupMetadata: NoSmashLookupMetadata;
  scope?: string;
  limitations?: readonly string[];
}): RequirementQueryAuthority {
  const scope = args.scope ?? `${NO_SMASH_GROUNDED_ATTACK_SCOPE} only`;

  if (
    args.lookupMetadata.lookupExtractionStrategy === "rule_compiled" &&
    args.lookupMetadata.ruleCompiledStatus === "complete" &&
    args.lookupMetadata.validationStatus === "exact_clean_fixture_match"
  ) {
    return {
      authorityKind: "rule_compiled_semantic_lookup",
      validationStatus: "exact_clean_fixture_match",
      sourceAuthority: "workbook_rules_and_labels",
      extractionStrategy: "rule_compiled",
      fixtureRole: "semantic_color_source",
      scope,
      limitations: args.limitations ?? [],
      validationCounts: args.lookupMetadata.validationCounts,
      rawOverrideSummary: args.lookupMetadata.rawOverrideSummary
    };
  }

  if (!args.lookupMetadata.semanticExtractionAllowed) {
    return {
      authorityKind: "blocked_unknown_source",
      validationStatus: "blocked_unknown_source",
      sourceAuthority: "unknown",
      extractionStrategy: "unknown",
      fixtureRole: "visual_artifact_shadowed",
      scope,
      limitations: args.limitations ?? [],
      validationCounts: args.lookupMetadata.validationCounts,
      rawOverrideSummary: args.lookupMetadata.rawOverrideSummary
    };
  }

  return {
    authorityKind: "rule_compiled_semantic_lookup",
    validationStatus: "not_validated_semantic_outcome",
    sourceAuthority: mapSemanticSourceAuthority(args.lookupMetadata.semanticSourceAuthority),
    extractionStrategy:
      args.lookupMetadata.lookupExtractionStrategy === "rule_compiled"
        ? "rule_compiled"
        : "unknown",
    fixtureRole:
      args.lookupMetadata.validationFixtureRole === "regression_fixture"
        ? "regression_fixture"
        : args.lookupMetadata.validationFixtureRole === "semantic_source" ||
            args.lookupMetadata.validationFixtureRole === "semantic_color_source"
          ? "semantic_color_source"
          : "unknown",
    scope,
    limitations: args.limitations ?? [],
    validationCounts: args.lookupMetadata.validationCounts,
    rawOverrideSummary: args.lookupMetadata.rawOverrideSummary
  };
}

export function conservativeThresholdAuthority(args: {
  scope: string;
  limitations?: readonly string[];
}): RequirementQueryAuthority {
  return {
    authorityKind: "threshold_catalog_predicate",
    validationStatus: "conservative_threshold_model",
    sourceAuthority: "params_threshold_catalog",
    extractionStrategy: "threshold_catalog",
    fixtureRole: "not_applicable",
    scope: args.scope,
    limitations: args.limitations ?? [],
    rawOverrideSummary: "not_applicable"
  };
}

export function scalarMetricObjectiveAuthority(args: {
  scope: string;
  limitations?: readonly string[];
}): RequirementQueryAuthority {
  return {
    authorityKind: "scalar_metric_objective",
    validationStatus: "not_validated_semantic_outcome",
    sourceAuthority: "derived_metrics",
    extractionStrategy: "derived_metric_objective",
    fixtureRole: "not_applicable",
    scope: args.scope,
    limitations: args.limitations ?? [],
    rawOverrideSummary: "not_applicable"
  };
}

export function candidateSeedAuthority(args: {
  scope: string;
  limitations?: readonly string[];
}): RequirementQueryAuthority {
  return {
    authorityKind: "candidate_seed",
    validationStatus: "seed_only",
    sourceAuthority: "user_seed",
    extractionStrategy: "seed_membership",
    fixtureRole: "not_applicable",
    scope: args.scope,
    limitations: args.limitations ?? [],
    rawOverrideSummary: "not_applicable"
  };
}

export function manualEvidenceOnlyAuthority(args: {
  scope: string;
  limitations?: readonly string[];
}): RequirementQueryAuthority {
  return {
    authorityKind: "manual_evidence_only",
    validationStatus: "not_validated_semantic_outcome",
    sourceAuthority: "manual_evidence",
    extractionStrategy: "manual_evidence",
    fixtureRole: "not_applicable",
    scope: args.scope,
    limitations: args.limitations ?? [],
    rawOverrideSummary: "not_applicable"
  };
}

export function blockedUnknownAuthority(args: {
  scope: string;
  fixtureRole?: RequirementQueryAuthority["fixtureRole"];
  limitations?: readonly string[];
}): RequirementQueryAuthority {
  return {
    authorityKind: "blocked_unknown_source",
    validationStatus: "blocked_unknown_source",
    sourceAuthority: "unknown",
    extractionStrategy: "unknown",
    fixtureRole: args.fixtureRole ?? "unknown",
    scope: args.scope,
    limitations: args.limitations ?? [],
    rawOverrideSummary: "not_applicable"
  };
}

function mapSemanticSourceAuthority(
  authority: NoSmashLookupMetadata["semanticSourceAuthority"]
): RequirementQuerySourceAuthority {
  switch (authority) {
    case "workbook_rules":
    case "workbook_labels":
    case "workbook_rules_and_labels":
      return "workbook_rules_and_labels";
    case "manual_evidence":
      return "manual_evidence";
    default:
      return "unknown";
  }
}
