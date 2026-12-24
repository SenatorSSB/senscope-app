import type { IndexedDataset } from "@senscope/dataset";
import type { CompiledSemanticSource, FrameOneSpecialRuleProvenance } from "@senscope/domain";
import {
  NO_SMASH_B56_EXACT_CLEAN_VALIDATION_COUNTS,
  NO_SMASH_B56_RAW_CENTER_OVERRIDE_SUMMARY,
  NO_SMASH_GROUNDED_ATTACK_SCOPE,
  NO_SMASH_NEUTRAL_FIXTURE_PATH,
  NO_SMASH_NEUTRAL_SOURCE_SHEET,
  NO_SMASH_NEUTRAL_SOURCE_VARIANT,
  NO_SMASH_NEUTRAL_SOURCE_WORKBOOK
} from "./noSmashGroundedAttackMetadata";
import { noSmashGroundedAttackSourceModel } from "./noSmashGroundedAttackSourceModel";
import type {
  RequirementQueryAuthorityKind,
  RequirementQueryAuthorityValidationStatus,
  RequirementQuerySourceAuthority
} from "./requirementQueryAuthority";

export const NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID =
  "no_smash_grounded_attacks_standing_neutral_left_stick";
export const NO_SMASH_REQUIREMENT_QUERY_LABEL =
  "No-smash validated semantic exclusion";

export type RequirementSemanticSourceKind =
  | "validated_semantic_exclusion"
  | "validated_resolved_outcome_membership";

export type RequirementSemanticSourceContext =
  | "standing_neutral_grounded_attack"
  | "standing_grounded_movement_ground_tap_jump_off"
  | "standing_grounded_movement_platform_tap_jump_off"
  | "standing_grounded_movement_teeter_tap_jump_off"
  | "standing_grounded_movement_ground_tap_jump_on"
  | "standing_grounded_movement_platform_tap_jump_on"
  | "standing_grounded_movement_teeter_tap_jump_on"
  | "walking_grounded_movement_ground_tap_jump_off"
  | "walking_grounded_movement_platform_tap_jump_off"
  | "walking_grounded_movement_ground_tap_jump_on"
  | "walking_grounded_movement_platform_tap_jump_on"
  | "crouching_grounded_movement_general_tap_jump_off"
  | "crouching_grounded_movement_general_tap_jump_on"
  | "running_grounded_movement_general_tap_jump_off"
  | "running_grounded_movement_general_tap_jump_on"
  | "running_grounded_movement_general_at_edge"
  | "dashing_grounded_movement_dash_f15_tap_jump_off"
  | "dashing_grounded_movement_dash_f16_onward_tap_jump_off"
  | "dashing_grounded_movement_dash_f15_tap_jump_on"
  | "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on"
  | "dashing_grounded_movement_dash_f16_onward_tap_jump_on"
  | "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on"
  | "aerial_movement_general_tap_jump_off"
  | "aerial_movement_general_tap_jump_on"
  | "aerial_movement_airborne_run_off_first_4f"
  | "standing_special_action_selection_frame_one"
  | "crouching_special_action_selection_frame_one"
  | "airborne_special_action_selection_frame_one";

export type RequirementSemanticSourcePromotionPolicy = {
  requiredLookupExtractionStrategy: "rule_compiled";
  requiredRuleCompiledStatus: "complete";
  requiredValidationStatus: "exact_clean_fixture_match";
  requiredValidationFixtureRole: "semantic_color_source";
  requiredValidationFixturePath: string;
  requiredMismatchedOutputIdCount: 0;
  requiredMapVariantId: string;
  acceptedValidationCounts: {
    inspectedOutputIdCount: number;
    matchedOutputIdCount: number;
    mismatchedOutputIdCount: number;
    deterministicByOutputId: boolean;
    rawOverrideCount: number;
  };
  acceptedRawOverrideSummary: {
    rawCenterOverride: {
      rawX: number;
      rawY: number;
      effectiveX: number;
      effectiveY: number;
      overrideSourceLabel: string;
      outputEquivalenceMajoritySourceLabel: string;
      note: string;
    };
  };
};

export type RequirementSemanticSourceRegistryEntry = {
  registryId: string;
  kind: RequirementSemanticSourceKind;
  requirementLabel: string;
  sourceId: string;
  inputSource: "LEFT_STICK";
  mapVariantId: string;
  mapVariantLabel: string;
  mapVariantHeader: string;
  scope: string;
  context: RequirementSemanticSourceContext;
  edgeContext?: "AT_EDGE" | "TEETER";
  dashContext?: "DASH" | "DASH_TO_RUN";
  airContext?: "RUN_OFF_FIRST_4F";
  frameWindow?:
    | "F2_TO_F6"
    | "F7_TO_RUN_TRANSITION_1"
    | "RUN_TRANSITION"
    | "F15"
    | "F16_ONWARD";
  tapJump?: "ON" | "OFF" | "EITHER";
  authorityKind: RequirementQueryAuthorityKind;
  validationStatus: RequirementQueryAuthorityValidationStatus;
  sourceAuthority: RequirementQuerySourceAuthority;
  sourceLabelAuthority: "workbook_labels" | "owner_approved_rule" | "unknown";
  sourceWorkbook: string;
  sourceSheet: string;
  sourceVariant: string;
  limitations: readonly string[];
  promotionPolicy?: RequirementSemanticSourcePromotionPolicy;
  ruleProvenance?: FrameOneSpecialRuleProvenance;
};

type FixtureBackedRequirementSource = RequirementSemanticSourceRegistryEntry & {
  promotionPolicy: RequirementSemanticSourcePromotionPolicy;
};

const noSmashRequirementSemanticSource = Object.freeze({
  registryId: NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID,
  kind: "validated_semantic_exclusion",
  requirementLabel: NO_SMASH_REQUIREMENT_QUERY_LABEL,
  sourceId: noSmashGroundedAttackSourceModel.sourceId,
  inputSource: noSmashGroundedAttackSourceModel.inputSource,
  mapVariantId: noSmashGroundedAttackSourceModel.context.selectedMapVariantId,
  mapVariantLabel: noSmashGroundedAttackSourceModel.context.selectedMapVariantLabel,
  mapVariantHeader: noSmashGroundedAttackSourceModel.context.selectedMapVariantHeader,
  scope: NO_SMASH_GROUNDED_ATTACK_SCOPE,
  context: noSmashGroundedAttackSourceModel.context.situation,
  authorityKind: "rule_compiled_semantic_lookup",
  validationStatus: "exact_clean_fixture_match",
  sourceAuthority: "workbook_rules_and_labels",
  sourceLabelAuthority: "workbook_labels",
  sourceWorkbook: NO_SMASH_NEUTRAL_SOURCE_WORKBOOK,
  sourceSheet: NO_SMASH_NEUTRAL_SOURCE_SHEET,
  sourceVariant: NO_SMASH_NEUTRAL_SOURCE_VARIANT,
  limitations: Object.freeze([
    "No-smash semantic exclusion is app-local and context-bound to Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK.",
    "No-smash excludes source-backed smash outcomes only; it is not a no-strong-input threshold predicate.",
    "Dataset/compiler semantic membership is used when present and equivalent; app-local rule-compiled derivation remains the guarded fallback and test oracle."
  ] as const),
  promotionPolicy: Object.freeze({
    requiredLookupExtractionStrategy: "rule_compiled",
    requiredRuleCompiledStatus: "complete",
    requiredValidationStatus: "exact_clean_fixture_match",
    requiredValidationFixtureRole: "semantic_color_source",
    requiredValidationFixturePath: NO_SMASH_NEUTRAL_FIXTURE_PATH,
    requiredMismatchedOutputIdCount: 0,
    requiredMapVariantId:
      noSmashGroundedAttackSourceModel.context.selectedMapVariantId,
    acceptedValidationCounts: NO_SMASH_B56_EXACT_CLEAN_VALIDATION_COUNTS,
    acceptedRawOverrideSummary: NO_SMASH_B56_RAW_CENTER_OVERRIDE_SUMMARY
  } as const satisfies RequirementSemanticSourcePromotionPolicy)
} as const satisfies RequirementSemanticSourceRegistryEntry);

const requirementSemanticSources = Object.freeze([
  noSmashRequirementSemanticSource
] as const satisfies readonly RequirementSemanticSourceRegistryEntry[]);

export function getRequirementSemanticSources(args?: {
  dataset?: IndexedDataset;
}): readonly RequirementSemanticSourceRegistryEntry[] {
  const datasetBacked = resolveDatasetBackedRequirementSources(args?.dataset);
  if (datasetBacked.length === 0) {
    return requirementSemanticSources;
  }

  return datasetBacked.some(
    (entry) => entry.registryId === NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID
  )
    ? Object.freeze(datasetBacked)
    : Object.freeze([noSmashRequirementSemanticSource, ...datasetBacked]);
}

export function getRequirementSemanticSourceById(
  registryId: string,
  args?: { dataset?: IndexedDataset }
): RequirementSemanticSourceRegistryEntry | undefined {
  return getRequirementSemanticSources(args).find(
    (entry) => entry.registryId === registryId
  );
}

export function getNoSmashRequirementSemanticSource(args?: {
  dataset?: IndexedDataset;
}): FixtureBackedRequirementSource {
  const noSmashDatasetBacked = getRequirementSemanticSources(args).find(
    (entry): entry is FixtureBackedRequirementSource =>
      entry.registryId === NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID &&
      entry.promotionPolicy !== undefined
  );

  return noSmashDatasetBacked ?? noSmashRequirementSemanticSource;
}

function resolveDatasetBackedRequirementSources(
  dataset: IndexedDataset | undefined
): RequirementSemanticSourceRegistryEntry[] {
  if (dataset === undefined) {
    return [];
  }

  const semanticSources = (
    dataset as unknown as { semanticSources?: readonly CompiledSemanticSource[] }
  ).semanticSources;
  if (Array.isArray(semanticSources) && semanticSources.length > 0) {
    const entriesByRegistryId = new Map<string, RequirementSemanticSourceRegistryEntry>();
    for (const source of semanticSources) {
      entriesByRegistryId.set(source.registry_id, fromCompiledSemanticSource(source));
    }
    return Array.from(entriesByRegistryId.values()).sort((left, right) =>
      left.registryId.localeCompare(right.registryId)
    );
  }

  const noSmashDatasetBacked = resolveDatasetBackedNoSmashSource(dataset);
  return noSmashDatasetBacked === undefined ? [] : [noSmashDatasetBacked];
}

function resolveDatasetBackedNoSmashSource(
  dataset: IndexedDataset | undefined
): RequirementSemanticSourceRegistryEntry | undefined {
  if (dataset?.getSemanticSourceByRegistryId === undefined) {
    return undefined;
  }

  const source = dataset.getSemanticSourceByRegistryId(
    NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID
  );
  if (source === undefined) {
    return undefined;
  }

  return fromCompiledSemanticSource(source);
}

function fromCompiledSemanticSource(
  source: CompiledSemanticSource
): RequirementSemanticSourceRegistryEntry {
  const metadata = {
    registryId: source.registry_id,
    kind: source.source_kind,
    requirementLabel: source.requirement_label,
    sourceId: source.source_id,
    inputSource: source.input_source,
    mapVariantId: source.map_variant_id,
    mapVariantLabel: source.map_variant_label,
    mapVariantHeader: source.map_variant_header,
    scope: source.scope,
    context: source.context as RequirementSemanticSourceContext,
    ...(source.edge_context === undefined || source.edge_context === "NONE"
      ? {}
      : { edgeContext: source.edge_context }),
    ...(source.dash_context === undefined ? {} : { dashContext: source.dash_context }),
    ...(source.air_context === undefined ? {} : { airContext: source.air_context }),
    ...(source.frame_window === undefined ? {} : { frameWindow: source.frame_window }),
    ...(source.tap_jump === undefined ? {} : { tapJump: source.tap_jump }),
    authorityKind: source.authority_kind,
    validationStatus: source.validation_status,
    sourceAuthority: source.source_authority,
    sourceLabelAuthority: source.source_label_authority,
    sourceWorkbook: source.source_workbook,
    sourceSheet: source.source_sheet,
    sourceVariant: source.source_variant,
    limitations: Object.freeze([...source.limitations])
  };
  if ("rule_provenance" in source) {
    return { ...metadata, ruleProvenance: source.rule_provenance };
  }

  return {
    ...metadata,
    promotionPolicy: Object.freeze({
      requiredLookupExtractionStrategy: "rule_compiled",
      requiredRuleCompiledStatus: "complete",
      requiredValidationStatus: "exact_clean_fixture_match",
      requiredValidationFixtureRole: "semantic_color_source",
      requiredValidationFixturePath: source.validation_fixture_path,
      requiredMismatchedOutputIdCount: 0,
      requiredMapVariantId: source.map_variant_id,
      acceptedValidationCounts: {
        inspectedOutputIdCount: source.validation_counts.inspected_output_id_count,
        matchedOutputIdCount: source.validation_counts.matched_output_id_count,
        mismatchedOutputIdCount:
          source.validation_counts.mismatched_output_id_count,
        deterministicByOutputId:
          source.validation_counts.deterministic_by_output_id,
        rawOverrideCount: source.validation_counts.raw_override_count
      },
      acceptedRawOverrideSummary: {
        rawCenterOverride: {
          rawX: source.raw_override_summary.raw_center_override.raw_x,
          rawY: source.raw_override_summary.raw_center_override.raw_y,
          effectiveX: source.raw_override_summary.raw_center_override.effective_x,
          effectiveY: source.raw_override_summary.raw_center_override.effective_y,
          overrideSourceLabel:
            source.raw_override_summary.raw_center_override.override_source_label,
          outputEquivalenceMajoritySourceLabel:
            source.raw_override_summary.raw_center_override.output_equivalence_majority_source_label,
          note: source.raw_override_summary.raw_center_override.note
        }
      }
    } as const satisfies RequirementSemanticSourcePromotionPolicy)
  };
}
