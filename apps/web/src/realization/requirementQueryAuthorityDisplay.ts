import {
  blockedUnknownAuthority,
  candidateSeedAuthority,
  conservativeThresholdAuthority,
  manualEvidenceOnlyAuthority,
  scalarMetricObjectiveAuthority,
  type RequirementQueryAuthority
} from "./requirementQueryAuthority";
import { NO_SMASH_GROUNDED_ATTACK_SCOPE } from "./noSmashGroundedAttackMetadata";
import type {
  RequirementObjectiveSummary,
  RequirementPredicateSummary
} from "./requirementQueryEvaluator";

const NO_SMASH_SCOPE = `${NO_SMASH_GROUNDED_ATTACK_SCOPE} only`;

export type RequirementQueryAuthorityDisplaySummary = {
  label: string;
  authorityKind: RequirementQueryAuthority["authorityKind"];
  validationStatus: RequirementQueryAuthority["validationStatus"];
  sourceAuthority: RequirementQueryAuthority["sourceAuthority"];
  displayText: string;
};

export function buildConservativeThresholdPredicateAuthorityDisplay(args: {
  label: string;
  predicateId: string;
}): RequirementQueryAuthorityDisplaySummary {
  const authority = conservativeThresholdAuthority({
    scope: `Requirement predicate ${args.predicateId}.`,
    limitations: [
      "No-strong-input is a conservative threshold/catalog predicate.",
      "No-strong-input is not no-smash or a validated semantic exclusion."
    ]
  });

  return {
    label: args.label,
    authorityKind: authority.authorityKind,
    validationStatus: authority.validationStatus,
    sourceAuthority: authority.sourceAuthority,
    displayText: `${args.label}: ${authority.authorityKind} / ${authority.validationStatus}; conservative threshold/catalog predicate, not no-smash.`
  };
}

export function buildNoSmashExactSemanticLookupAuthorityDisplay(args: {
  label: string;
}): RequirementQueryAuthorityDisplaySummary {
  return {
    label: args.label,
    authorityKind: "rule_compiled_semantic_lookup",
    validationStatus: "exact_clean_fixture_match",
    sourceAuthority: "workbook_rules_and_labels",
    displayText: `${args.label}: rule_compiled_semantic_lookup / exact_clean_fixture_match; validated semantic exclusion, scope ${NO_SMASH_SCOPE}.`
  };
}

export function buildManualEvidenceOnlyAuthorityDisplay(args: {
  label: string;
  sourceId: string;
}): RequirementQueryAuthorityDisplaySummary {
  const authority = manualEvidenceOnlyAuthority({
    scope: `Requirement source ${args.sourceId}.`,
    limitations: [
      "Manual-only evidence is annotation/evidence until promoted through validation."
    ]
  });

  return {
    label: args.label,
    authorityKind: authority.authorityKind,
    validationStatus: authority.validationStatus,
    sourceAuthority: authority.sourceAuthority,
    displayText: `${args.label}: ${authority.authorityKind}; manual-only evidence, not authoritative semantic truth.`
  };
}

export function buildBlockedUnknownSourceAuthorityDisplay(args: {
  label: string;
  sourceId: string;
}): RequirementQueryAuthorityDisplaySummary {
  const authority = blockedUnknownAuthority({
    scope: `Requirement source ${args.sourceId}.`,
    limitations: ["Blocked or unknown requirement sources are unavailable."]
  });

  return {
    label: args.label,
    authorityKind: authority.authorityKind,
    validationStatus: authority.validationStatus,
    sourceAuthority: authority.sourceAuthority,
    displayText: `${args.label}: ${authority.authorityKind} / ${authority.validationStatus}; blocked or unknown source unavailable.`
  };
}

export function buildCandidateSeedAuthorityDisplay(args: {
  label: string;
  sourceId: string;
  note:
    | "predicate_candidate_seed_only"
    | "deterministic_ordering_only"
    | "seed_only_unavailable";
}): RequirementQueryAuthorityDisplaySummary {
  const authority = candidateSeedAuthority({
    scope: `Requirement source ${args.sourceId}.`,
    limitations: [
      "Output_id-set predicates from presets or examples are candidate seeds only."
    ]
  });

  if (args.note === "deterministic_ordering_only") {
    return {
      label: args.label,
      authorityKind: authority.authorityKind,
      validationStatus: authority.validationStatus,
      sourceAuthority: authority.sourceAuthority,
      displayText: `${authority.authorityKind} / ${authority.validationStatus}: deterministic ordering objective only.`
    };
  }

  if (args.note === "seed_only_unavailable") {
    return {
      label: args.label,
      authorityKind: authority.authorityKind,
      validationStatus: authority.validationStatus,
      sourceAuthority: authority.sourceAuthority,
      displayText: `${authority.authorityKind} / ${authority.validationStatus}: candidate-seed authority is unavailable without selected preset context.`
    };
  }

  return {
    label: args.label,
    authorityKind: authority.authorityKind,
    validationStatus: authority.validationStatus,
    sourceAuthority: authority.sourceAuthority,
    displayText: `${args.label}: ${authority.authorityKind} / ${authority.validationStatus}; candidate seed only, not a final semantic outcome.`
  };
}

export function buildScalarMetricObjectiveAuthorityDisplay(args: {
  label: string;
  objectiveId: string;
}): RequirementQueryAuthorityDisplaySummary {
  const authority = scalarMetricObjectiveAuthority({
    scope: `Requirement objective ${args.objectiveId}.`,
    limitations: [
      "Scalar objectives are ranking objectives only.",
      "Scalar objectives are not hard semantic exclusion predicates."
    ]
  });

  return {
    label: args.label,
    authorityKind: authority.authorityKind,
    validationStatus: authority.validationStatus,
    sourceAuthority: authority.sourceAuthority,
    displayText: `${authority.authorityKind} / ${authority.validationStatus}: scalar ranking objective only; not a hard semantic exclusion.`
  };
}

export function buildRequirementPredicateAuthorityDisplay(
  summary: RequirementPredicateSummary
): RequirementQueryAuthorityDisplaySummary {
  if (
    summary.predicateId === "no-strong-input-effective-output-bounds" ||
    summary.provenanceSourceKind === "params_threshold_interpretation"
  ) {
    return buildConservativeThresholdPredicateAuthorityDisplay({
      label: summary.label,
      predicateId: summary.predicateId
    });
  }

  if (
    summary.predicateId === "no-smash-smash-attack-outcome-exclude-set" ||
    summary.validationStatus === "exact_clean_fixture_match"
  ) {
    return buildNoSmashExactSemanticLookupAuthorityDisplay({
      label: summary.label
    });
  }

  if (
    summary.provenanceSourceKind === "manual_evidence" ||
    summary.provenanceSourceKind === "manual_fixture"
  ) {
    return buildManualEvidenceOnlyAuthorityDisplay({
      label: summary.label,
      sourceId: summary.predicateId
    });
  }

  if (
    summary.provenanceSourceKind.includes("unknown") ||
    summary.validationStatus.includes("blocked") ||
    summary.validationStatus.includes("unknown")
  ) {
    return buildBlockedUnknownSourceAuthorityDisplay({
      label: summary.label,
      sourceId: summary.predicateId
    });
  }

  return buildCandidateSeedAuthorityDisplay({
    label: summary.label,
    sourceId: summary.predicateId,
    note: "predicate_candidate_seed_only"
  });
}

export function buildRequirementObjectiveAuthorityDisplay(
  summary: RequirementObjectiveSummary
): RequirementQueryAuthorityDisplaySummary {
  if (summary.kind === "closest_angle" || summary.kind === "maximize_metric") {
    return buildScalarMetricObjectiveAuthorityDisplay({
      label: summary.label,
      objectiveId: summary.objectiveId
    });
  }

  return buildCandidateSeedAuthorityDisplay({
    label: summary.label,
    sourceId: summary.objectiveId,
    note: "deterministic_ordering_only"
  });
}
