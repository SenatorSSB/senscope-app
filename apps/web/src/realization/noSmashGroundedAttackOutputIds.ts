import type { IndexedDataset } from "@senscope/dataset";
import { noSmashGroundedAttackSourceModel } from "./noSmashGroundedAttackSourceModel";
import { buildGroundedAttackStandingNeutralRuleCompiledLookup } from "./groundedAttackStandingNeutralRuleCompiledLookup";
import {
  NO_SMASH_NEUTRAL_SOURCE_SHEET,
  NO_SMASH_NEUTRAL_SOURCE_VARIANT,
  NO_SMASH_NEUTRAL_SOURCE_WORKBOOK,
  NO_SMASH_SEMANTIC_LABEL_WORKBOOK_PATH,
  NO_SMASH_NEUTRAL_FIXTURE_PATH
} from "./noSmashGroundedAttackMetadata";
import { resolveNoSmashGroundedAttackSemanticSource } from "./noSmashGroundedAttackSemanticSource";
import { getNoSmashRequirementSemanticSource } from "./requirementSemanticSourceRegistry";
import { isRequirementSemanticSourcePromotionMetadataSatisfied } from "./requirementSemanticSourcePromotionPolicy";
import type { NoSmashLookupMetadata } from "./noSmashGroundedAttackTypes";

export type NoSmashGroundedAttackOutputIdsDiagnostic = {
  severity: "info" | "warning" | "error";
  code:
    | "map_variant_not_found"
    | "resolved_outcome_lookup_missing"
    | "shadowed_fixture_lookup_blocked"
    | "promotion_deferred_pending_clean_validation"
    | "missing_source_labels_for_map_variant"
    | "dataset_membership_equivalence_mismatch";
  message: string;
};

export type NoSmashGroundedAttackOutputIdsSummary = {
  status:
    | "derived_from_dataset_resolved_outcome_lookup"
    | "blocked_missing_map_variant_lookup"
    | "blocked_shadowed_fixture_lookup"
    | "blocked_promotion_deferred_pending_clean_validation";
  sourceId: string;
  inputSource: "LEFT_STICK";
  semanticFamily: "smash_attack_outcomes";
  context: typeof noSmashGroundedAttackSourceModel.context;
  mapVariant: {
    mapVariantId: string;
    mapVariantLabel: string;
    mapVariantHeader: string;
  };
  includedCanonicalLabels: readonly string[];
  includedSourceLabels: readonly string[];
  includedUserFacingLabels: readonly string[];
  smashAttackOutcomeOutputIds: readonly string[];
  noSmashAllowedOutputIds?: readonly string[];
  outputIdCount: number;
  sampleSmashAttackOutcomeOutputIds: readonly string[];
  sampleNoSmashAllowedOutputIds: readonly string[];
  provenance: {
    sourceKind:
      | "compiled_dataset_resolved_outcome_lookup"
      | "source_fixture_only_blocked";
    sourceIds: readonly string[];
    validationStatus:
      | "validated_against_lookup"
      | "exact_clean_fixture_match"
      | "blocked_missing_lookup_surface"
      | "blocked_shadowed_lookup_surface"
      | "blocked_promotion_deferred";
    represents: "final_outcome";
    strategy?: string;
    semanticLabels: {
      workbookPath: string;
      sheetName: string;
      mapVariantHeader: string;
      mapVariantLabel: string;
      mapVariantId: string;
    };
    runtimeLookup: {
      strategy: string;
      fixturePath: string;
      note: string;
    };
    deferred: {
      ruleCompiledParamsWorkbookLookup: string;
    };
    lookupMetadata: NoSmashLookupMetadata;
    notes: readonly string[];
  };
  diagnostics: readonly NoSmashGroundedAttackOutputIdsDiagnostic[];
  limitations: readonly string[];
};

const EMPTY_OUTPUT_IDS = Object.freeze([]) as readonly string[];

// App-local report-summary API: callers should not treat this as a reusable
// semantic-query primitive or dataset/compiler-owned membership artifact.
export function deriveNoSmashGroundedAttackOutputIds(args: {
  dataset: IndexedDataset;
  sampleLimit: number;
}): NoSmashGroundedAttackOutputIdsSummary {
  const noSmashSource = getNoSmashRequirementSemanticSource({
    dataset: args.dataset
  });
  const sourceLabels: readonly string[] =
    noSmashGroundedAttackSourceModel.sourceLabelBindings.flatMap((binding) =>
      binding.sourceLabel === undefined ? [] : [binding.sourceLabel]
    );
  const userFacingLabels: readonly string[] =
    noSmashGroundedAttackSourceModel.sourceLabelBindings.flatMap((binding) =>
      binding.userFacingLabel === undefined ? [] : [binding.userFacingLabel]
    );
  const sourceLabelSet = new Set<string>(sourceLabels);
  const semanticLabelSource = {
    workbookPath: NO_SMASH_SEMANTIC_LABEL_WORKBOOK_PATH,
    sheetName: NO_SMASH_NEUTRAL_SOURCE_SHEET,
    mapVariantHeader: noSmashSource.mapVariantHeader,
    mapVariantLabel: noSmashSource.mapVariantLabel,
    mapVariantId: noSmashSource.mapVariantId
  } as const;
  const promotionStatus = {
    ruleCompiledParamsWorkbookLookup:
      "Promoted in B57: no-smash is derived from the validated rule-compiled grounded attack neutral lookup (exact clean fixture validation accepted in B56)."
  } as const;
  const semanticSource = resolveNoSmashGroundedAttackSemanticSource({
    dataset: args.dataset
  });
  const { lookup, lookupMetadata, mapVariant, runtimeLookup } = semanticSource;

  if (mapVariant === undefined) {
    const availableGroundedAttackVariants = args.dataset
      .getMapVariants()
      .filter((variant) => variant.map_family_id === "grounded_attacks")
      .map((variant) => `${variant.map_variant_id} (${variant.label})`)
      .slice(0, 5);

    return {
      status: "blocked_missing_map_variant_lookup",
      sourceId: noSmashGroundedAttackSourceModel.sourceId,
      inputSource: noSmashGroundedAttackSourceModel.inputSource,
      semanticFamily: noSmashGroundedAttackSourceModel.context.semanticFamily,
      context: noSmashGroundedAttackSourceModel.context,
      mapVariant: {
        mapVariantId: noSmashSource.mapVariantId,
        mapVariantLabel: noSmashSource.mapVariantLabel,
        mapVariantHeader: noSmashSource.mapVariantHeader
      },
      includedCanonicalLabels:
        noSmashGroundedAttackSourceModel.includedCanonicalOutcomeLabels,
      includedSourceLabels: sourceLabels,
      includedUserFacingLabels: userFacingLabels,
      smashAttackOutcomeOutputIds: EMPTY_OUTPUT_IDS,
      outputIdCount: 0,
      sampleSmashAttackOutcomeOutputIds: EMPTY_OUTPUT_IDS,
      sampleNoSmashAllowedOutputIds: EMPTY_OUTPUT_IDS,
      provenance: {
        sourceKind: "source_fixture_only_blocked",
        sourceIds: [noSmashGroundedAttackSourceModel.sourceId],
        validationStatus: "blocked_missing_lookup_surface",
        represents: "final_outcome",
        semanticLabels: semanticLabelSource,
        runtimeLookup,
        deferred: promotionStatus,
        lookupMetadata,
        notes: [
          `Semantic labels/source metadata come from ${NO_SMASH_NEUTRAL_SOURCE_WORKBOOK}, sheet ${NO_SMASH_NEUTRAL_SOURCE_SHEET}, map variant ${NO_SMASH_NEUTRAL_SOURCE_VARIANT}.`,
          runtimeLookup.note
        ]
      },
      diagnostics: [
        {
          severity: "error",
          code: "map_variant_not_found",
          message:
            availableGroundedAttackVariants.length === 0
              ? `Dataset map variants do not include ${noSmashSource.mapVariantId}.`
              : `Dataset map variants do not include ${noSmashSource.mapVariantId}; available grounded_attacks variants: ${availableGroundedAttackVariants.join(", ")}`
        }
      ],
      limitations: [
        "No-smash output_id derivation requires a dataset-resolved outcome lookup for grounded_attacks.standing.neutral.",
        "Current app-local derivation is blocked without that lookup surface.",
        "No-smash remains distinct from no-strong-input and is not derived from scalar thresholds."
      ]
    };
  }

  if (lookup === undefined) {
    return {
      status: "blocked_missing_map_variant_lookup",
      sourceId: noSmashGroundedAttackSourceModel.sourceId,
      inputSource: noSmashGroundedAttackSourceModel.inputSource,
      semanticFamily: noSmashGroundedAttackSourceModel.context.semanticFamily,
      context: noSmashGroundedAttackSourceModel.context,
      mapVariant: {
        mapVariantId: mapVariant.map_variant_id,
        mapVariantLabel: mapVariant.label,
        mapVariantHeader: noSmashSource.mapVariantHeader
      },
      includedCanonicalLabels:
        noSmashGroundedAttackSourceModel.includedCanonicalOutcomeLabels,
      includedSourceLabels: sourceLabels,
      includedUserFacingLabels: userFacingLabels,
      smashAttackOutcomeOutputIds: EMPTY_OUTPUT_IDS,
      outputIdCount: 0,
      sampleSmashAttackOutcomeOutputIds: EMPTY_OUTPUT_IDS,
      sampleNoSmashAllowedOutputIds: EMPTY_OUTPUT_IDS,
      provenance: {
        sourceKind: "source_fixture_only_blocked",
        sourceIds: [noSmashGroundedAttackSourceModel.sourceId, mapVariant.map_variant_id],
        validationStatus: "blocked_missing_lookup_surface",
        represents: "final_outcome",
        semanticLabels: semanticLabelSource,
        runtimeLookup,
        deferred: promotionStatus,
        lookupMetadata,
        notes: [
          `Semantic labels/source metadata come from ${NO_SMASH_NEUTRAL_SOURCE_WORKBOOK}, sheet ${NO_SMASH_NEUTRAL_SOURCE_SHEET}, map variant ${NO_SMASH_NEUTRAL_SOURCE_VARIANT}.`,
          runtimeLookup.note
        ]
      },
      diagnostics: [
        {
          severity: "error",
          code: "resolved_outcome_lookup_missing",
          message: `Dataset resolved outcome lookups do not include map_variant_id ${mapVariant.map_variant_id}.`
        }
      ],
      limitations: [
        "No-smash output_id derivation requires outcomes_by_output_id for the selected map variant.",
        "No-smash remains distinct from no-strong-input and is not derived from scalar thresholds."
      ]
    };
  }

  if (!lookupMetadata.semanticExtractionAllowed) {
    return {
      status: "blocked_shadowed_fixture_lookup",
      sourceId: noSmashGroundedAttackSourceModel.sourceId,
      inputSource: noSmashGroundedAttackSourceModel.inputSource,
      semanticFamily: noSmashGroundedAttackSourceModel.context.semanticFamily,
      context: noSmashGroundedAttackSourceModel.context,
      mapVariant: {
        mapVariantId: mapVariant.map_variant_id,
        mapVariantLabel: mapVariant.label,
        mapVariantHeader: noSmashSource.mapVariantHeader
      },
      includedCanonicalLabels:
        noSmashGroundedAttackSourceModel.includedCanonicalOutcomeLabels,
      includedSourceLabels: sourceLabels,
      includedUserFacingLabels: userFacingLabels,
      smashAttackOutcomeOutputIds: EMPTY_OUTPUT_IDS,
      outputIdCount: 0,
      sampleSmashAttackOutcomeOutputIds: EMPTY_OUTPUT_IDS,
      sampleNoSmashAllowedOutputIds: EMPTY_OUTPUT_IDS,
      provenance: {
        sourceKind: "source_fixture_only_blocked",
        sourceIds: [
          noSmashGroundedAttackSourceModel.sourceId,
          mapVariant.map_variant_id,
          lookup.strategy
        ],
        validationStatus: "blocked_shadowed_lookup_surface",
        represents: "final_outcome",
        strategy: lookup.strategy,
        semanticLabels: semanticLabelSource,
        runtimeLookup: {
          ...runtimeLookup,
          strategy: lookup.strategy
        },
        deferred: promotionStatus,
        lookupMetadata,
        notes: [
          `Semantic labels/source metadata come from ${NO_SMASH_NEUTRAL_SOURCE_WORKBOOK}, sheet ${NO_SMASH_NEUTRAL_SOURCE_SHEET}, map variant ${NO_SMASH_NEUTRAL_SOURCE_VARIANT}.`,
          `Shadowed standalone PNG lookup (${lookup.strategy}) is blocked as semantic truth for ${mapVariant.map_variant_id}.`,
          runtimeLookup.note
        ]
      },
      diagnostics: [
        {
          severity: "error",
          code: "shadowed_fixture_lookup_blocked",
          message:
            "No-smash output_id derivation is blocked because the neutral standalone PNG fixture is classified as shadowed visual artifact."
        }
      ],
      limitations: [
        "No-smash output_id derivation is blocked until a clean semantic lookup surface replaces shadowed standalone PNG extraction.",
        "No-smash remains distinct from no-strong-input and is not derived from scalar thresholds."
      ]
    };
  }

  if (!isNoSmashPromotionEligible(lookupMetadata)) {
    return {
      status: "blocked_promotion_deferred_pending_clean_validation",
      sourceId: noSmashGroundedAttackSourceModel.sourceId,
      inputSource: noSmashGroundedAttackSourceModel.inputSource,
      semanticFamily: noSmashGroundedAttackSourceModel.context.semanticFamily,
      context: noSmashGroundedAttackSourceModel.context,
      mapVariant: {
        mapVariantId: mapVariant.map_variant_id,
        mapVariantLabel: mapVariant.label,
        mapVariantHeader: noSmashSource.mapVariantHeader
      },
      includedCanonicalLabels:
        noSmashGroundedAttackSourceModel.includedCanonicalOutcomeLabels,
      includedSourceLabels: sourceLabels,
      includedUserFacingLabels: userFacingLabels,
      smashAttackOutcomeOutputIds: EMPTY_OUTPUT_IDS,
      outputIdCount: 0,
      sampleSmashAttackOutcomeOutputIds: EMPTY_OUTPUT_IDS,
      sampleNoSmashAllowedOutputIds: EMPTY_OUTPUT_IDS,
      provenance: {
        sourceKind: "source_fixture_only_blocked",
        sourceIds: [
          noSmashGroundedAttackSourceModel.sourceId,
          mapVariant.map_variant_id,
          lookup.strategy
        ],
        validationStatus: "blocked_promotion_deferred",
        represents: "final_outcome",
        strategy: lookup.strategy,
        semanticLabels: semanticLabelSource,
        runtimeLookup: {
          ...runtimeLookup,
          strategy: lookup.strategy
        },
        deferred: promotionStatus,
        lookupMetadata,
        notes: [
          `Semantic labels/source metadata come from ${NO_SMASH_NEUTRAL_SOURCE_WORKBOOK}, sheet ${NO_SMASH_NEUTRAL_SOURCE_SHEET}, map variant ${NO_SMASH_NEUTRAL_SOURCE_VARIANT}.`,
          "No-smash promotion requires exact clean validation acceptance for the rule-compiled lookup on the clean semantic fixture path.",
          runtimeLookup.note
        ]
      },
      diagnostics: [
        {
          severity: "warning",
          code: "promotion_deferred_pending_clean_validation",
          message:
            "No-smash output_id derivation remains blocked until rule-compiled exact clean validation metadata is available for this fixture path."
        }
      ],
      limitations: [
        "No-smash output_id derivation requires clean semantic fixture authority and exact accepted rule-compiled validation for Standing / 5 - Neutral.",
        "No-smash remains distinct from no-strong-input and is not derived from scalar thresholds."
      ]
    };
  }

  const compiledLookup = buildGroundedAttackStandingNeutralRuleCompiledLookup({
    dataset: args.dataset
  });
  const allOutputIds = Object.keys(compiledLookup.outcomesByOutputId).sort((a, b) =>
    a.localeCompare(b)
  );
  const fallbackSmashAttackOutcomeOutputIds = allOutputIds.filter((outputId) =>
    sourceLabelSet.has(compiledLookup.outcomesByOutputId[outputId] ?? "")
  );
  const fallbackNoSmashAllowedOutputIds = allOutputIds.filter(
    (outputId) => !sourceLabelSet.has(compiledLookup.outcomesByOutputId[outputId] ?? "")
  );
  const datasetMembershipSmashOutputIds = resolveNoSmashMembershipOutputIds({
    dataset: args.dataset
  });
  const equivalence = compareOutputIdSets({
    expected: fallbackSmashAttackOutcomeOutputIds,
    actual: datasetMembershipSmashOutputIds ?? []
  });
  const useDatasetMembership =
    datasetMembershipSmashOutputIds !== undefined && equivalence.matches;
  const datasetMembershipSet = new Set(datasetMembershipSmashOutputIds ?? []);
  const smashAttackOutcomeOutputIds = useDatasetMembership
    ? datasetMembershipSmashOutputIds
    : fallbackSmashAttackOutcomeOutputIds;
  const noSmashAllowedOutputIds = useDatasetMembership
    ? allOutputIds.filter((outputId) => !datasetMembershipSet.has(outputId))
    : fallbackNoSmashAllowedOutputIds;
  const observedLabels = new Set(Object.values(compiledLookup.outcomesByOutputId));
  const missingSourceLabels = sourceLabels.filter((label) => !observedLabels.has(label));
  const membershipDiagnostics: NoSmashGroundedAttackOutputIdsDiagnostic[] =
    datasetMembershipSmashOutputIds !== undefined && !equivalence.matches
      ? [
          {
            severity: "error",
            code: "dataset_membership_equivalence_mismatch",
            message:
              `Dataset semantic membership output_ids differ from app-local fallback derivation (missing: ${equivalence.missing.join(", ") || "none"}; extra: ${equivalence.extra.join(", ") || "none"}).`
          }
        ]
      : [];

  return {
    status: "derived_from_dataset_resolved_outcome_lookup",
    sourceId: noSmashGroundedAttackSourceModel.sourceId,
    inputSource: noSmashGroundedAttackSourceModel.inputSource,
    semanticFamily: noSmashGroundedAttackSourceModel.context.semanticFamily,
    context: noSmashGroundedAttackSourceModel.context,
    mapVariant: {
      mapVariantId: mapVariant.map_variant_id,
      mapVariantLabel: mapVariant.label,
      mapVariantHeader: noSmashSource.mapVariantHeader
    },
    includedCanonicalLabels:
      noSmashGroundedAttackSourceModel.includedCanonicalOutcomeLabels,
    includedSourceLabels: sourceLabels,
    includedUserFacingLabels: userFacingLabels,
    smashAttackOutcomeOutputIds: Object.freeze(smashAttackOutcomeOutputIds),
    noSmashAllowedOutputIds: Object.freeze(noSmashAllowedOutputIds),
    outputIdCount: smashAttackOutcomeOutputIds.length,
    sampleSmashAttackOutcomeOutputIds: Object.freeze(
      smashAttackOutcomeOutputIds.slice(0, args.sampleLimit)
    ),
    sampleNoSmashAllowedOutputIds: Object.freeze(
      noSmashAllowedOutputIds.slice(0, args.sampleLimit)
    ),
    provenance: {
      sourceKind: "compiled_dataset_resolved_outcome_lookup",
      sourceIds: [
        noSmashGroundedAttackSourceModel.sourceId,
        mapVariant.map_variant_id,
        "RULE_COMPILED"
      ],
      validationStatus: "exact_clean_fixture_match",
      represents: "final_outcome",
      strategy: "RULE_COMPILED",
      semanticLabels: semanticLabelSource,
      runtimeLookup: {
        ...runtimeLookup,
        strategy: "RULE_COMPILED"
      },
      deferred: promotionStatus,
      lookupMetadata,
      notes: [
        `Semantic labels/source metadata come from ${NO_SMASH_NEUTRAL_SOURCE_WORKBOOK}, sheet ${NO_SMASH_NEUTRAL_SOURCE_SHEET}, map variant ${NO_SMASH_NEUTRAL_SOURCE_VARIANT}.`,
        useDatasetMembership
          ? "No-smash excluded-label membership is loaded from the dataset/compiler semantic membership artifact and verified against app-local fallback derivation."
          : "No-smash excluded-label membership falls back to app-local rule-compiled grounded attack neutral lookup labels.",
        `Exact clean validation evidence is retained against ${NO_SMASH_NEUTRAL_FIXTURE_PATH} (inspected: 10241, matched: 10241, mismatched: 0).`,
        "Raw center override is preserved as provenance: raw (128,128) -> effective (0,0), No Attack override over Jab-majority equivalence.",
        runtimeLookup.note
      ]
    },
    diagnostics: [
      ...(missingSourceLabels.length === 0
        ? []
        : [
            {
              severity: "warning" as const,
              code: "missing_source_labels_for_map_variant" as const,
              message: `Selected map variant ${mapVariant.map_variant_id} is missing source labels: ${missingSourceLabels.join(", ")}`
            }
          ]),
      ...membershipDiagnostics
    ],
    limitations: [
      "No-smash summary is context-bound to standing neutral grounded attack only.",
      "No-smash excludes only source-backed smash outcomes, not all strong inputs.",
      "No-smash promotion metadata here applies only to Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK.",
      "Scalar thresholds are provenance only and are not used as primary no-smash semantics."
    ]
  };
}

function isNoSmashPromotionEligible(metadata: NoSmashLookupMetadata): boolean {
  const policy = getNoSmashRequirementSemanticSource().promotionPolicy;
  return isRequirementSemanticSourcePromotionMetadataSatisfied({
    policy,
    evidence: {
      lookupMetadata: metadata
    }
  });
}

function resolveNoSmashMembershipOutputIds(args: {
  dataset: IndexedDataset;
}): readonly string[] | undefined {
  if (typeof args.dataset.getSemanticMembershipByRegistryId !== "function") {
    return undefined;
  }

  const membership = args.dataset.getSemanticMembershipByRegistryId(
    "no_smash_grounded_attacks_standing_neutral_left_stick"
  );
  return membership?.output_ids;
}

function compareOutputIdSets(args: {
  expected: readonly string[];
  actual: readonly string[];
}): {
  matches: boolean;
  missing: readonly string[];
  extra: readonly string[];
} {
  const expectedSet = new Set(args.expected);
  const actualSet = new Set(args.actual);
  const missing = args.expected.filter((outputId) => !actualSet.has(outputId));
  const extra = args.actual.filter((outputId) => !expectedSet.has(outputId));

  return {
    matches: missing.length === 0 && extra.length === 0,
    missing: Object.freeze(missing),
    extra: Object.freeze(extra)
  };
}
