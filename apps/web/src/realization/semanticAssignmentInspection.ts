import type { IndexedDataset } from "@senscope/dataset";
import type { DirectionKey, EffectiveOutput, RawCoord } from "@senscope/domain";
import {
  listMovementCompoundPresets,
  type MovementCompoundPreset
} from "../solver/movementSemanticPresets";
import {
  deriveNoSmashGroundedAttackOutputIds,
  type NoSmashGroundedAttackOutputIdsSummary
} from "./noSmashGroundedAttackOutputIds";
import { NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID } from "./requirementSemanticSourceRegistry";
import { evaluateStandingGroundedMovementCompoundRequirement } from "./standingGroundedMovementCompoundRequirements";
import {
  getMovementOutcomeMemberships,
  listPromotedMovementSources,
  type MovementPromotedSource
} from "./movementOutcomeMemberships";

export type AssignmentSemanticInspectionRequest = {
  rawCoord: RawCoord;
  directionKey?: DirectionKey;
  modifierId?: string;
};

export type AssignmentSemanticInspectionDiagnostic = {
  severity: "info" | "warning" | "error";
  code:
    | "assignment_output_id_missing"
    | "assignment_effective_output_missing"
    | "no_smash_membership_unavailable"
    | "movement_source_unavailable"
    | "movement_membership_unavailable";
  message: string;
};

export type NoSmashAssignmentInspection = {
  available: boolean;
  excludedByNoSmash: boolean;
  membershipId?: string;
  sourceId?: string;
  registryId?: string;
  mapVariantId?: string;
  mapVariantLabel?: string;
  contextLabel?: string;
  outputIdCount?: number;
  diagnostic?: string;
};

export type MovementOutcomeAssignmentInspection = {
  registryId: string;
  sourceId: string;
  sourceKind: "validated_resolved_outcome_membership";
  sourceState: MovementPromotedSource["sourceState"];
  edgeContext?: MovementPromotedSource["edgeContext"];
  dashContext?: MovementPromotedSource["dashContext"];
  airContext?: MovementPromotedSource["airContext"];
  frameWindow?: MovementPromotedSource["frameWindow"];
  tapJump?: MovementPromotedSource["tapJump"];
  mapVariantId: string;
  mapVariantLabel: string;
  membershipCount: number;
  matchedOutcomeLabels: readonly string[];
  matchedMembershipIds: readonly string[];
};

export type CompoundMovementPresetFitInspectionDiagnostic = {
  severity: "error";
  code: string;
  message: string;
};

export type CompoundMovementPresetFitInspection = {
  presetId: string;
  label: string;
  satisfied: boolean;
  evaluatedRequirementCount: number;
  satisfiedRequirementCount: number;
  failedRequirementCount: number;
  diagnostics: readonly CompoundMovementPresetFitInspectionDiagnostic[];
};

export type AssignmentSemanticInspection = {
  rawCoord: RawCoord;
  outputId?: string;
  effectiveOutput?: EffectiveOutput;
  noSmash: NoSmashAssignmentInspection;
  movementOutcomes: readonly MovementOutcomeAssignmentInspection[];
  compoundMovementPresetFits: readonly CompoundMovementPresetFitInspection[];
  diagnostics: readonly AssignmentSemanticInspectionDiagnostic[];
  limitations: readonly string[];
};

type AssignmentSemanticInspectorContext = {
  noSmashSummary: NoSmashGroundedAttackOutputIdsSummary;
  noSmashExcludedOutputIds: ReadonlySet<string>;
  noSmashMembershipId: string | undefined;
  promotedMovementSourcesByRegistryId: ReadonlyMap<
    string,
    MovementPromotedSource
  >;
  movementMembershipsByRegistryId: ReadonlyMap<
    string,
    ReturnType<typeof getMovementOutcomeMemberships>
  >;
  movementRegistryIds: readonly string[];
  movementCompoundPresets: readonly MovementCompoundPreset[];
};

const assignmentSemanticInspectionLimitations = Object.freeze([
  "Semantic review uses source-backed output_id memberships only.",
  "No-smash review is scoped to Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK.",
  "Semantic review is informational; it is not a legality or stateful movement judgment."
]);

export function createAssignmentSemanticInspector(args: {
  dataset: IndexedDataset;
}): (request: AssignmentSemanticInspectionRequest) => AssignmentSemanticInspection {
  const context = buildAssignmentSemanticInspectorContext(args.dataset);

  return (request) =>
    inspectAssignmentSemanticsWithContext({
      dataset: args.dataset,
      request,
      context
    });
}

export function inspectAssignmentSemantics(args: {
  dataset: IndexedDataset;
  request: AssignmentSemanticInspectionRequest;
}): AssignmentSemanticInspection {
  return inspectAssignmentSemanticsWithContext({
    dataset: args.dataset,
    request: args.request,
    context: buildAssignmentSemanticInspectorContext(args.dataset)
  });
}

function inspectAssignmentSemanticsWithContext(args: {
  dataset: IndexedDataset;
  request: AssignmentSemanticInspectionRequest;
  context: AssignmentSemanticInspectorContext;
}): AssignmentSemanticInspection {
  const outputId = args.dataset.getOutputIdForRawCoord(args.request.rawCoord);
  const effectiveOutput =
    outputId === undefined ? undefined : args.dataset.getEffectiveOutput(outputId);
  const diagnostics: AssignmentSemanticInspectionDiagnostic[] = [];

  if (outputId === undefined) {
    diagnostics.push({
      severity: "warning",
      code: "assignment_output_id_missing",
      message:
        "Saved raw coordinate could not be resolved to a dataset output_id."
    });
  } else if (effectiveOutput === undefined) {
    diagnostics.push({
      severity: "warning",
      code: "assignment_effective_output_missing",
      message:
        `Resolved output_id ${outputId} is missing effective output data in this dataset.`
    });
  }

  const noSmash = buildNoSmashAssignmentInspection({
    context: args.context,
    outputId
  });
  if (!noSmash.available) {
    diagnostics.push({
      severity: "warning",
      code: "no_smash_membership_unavailable",
      message:
        noSmash.diagnostic ??
        "No-smash semantic membership is unavailable for this dataset."
    });
  }

  const movementOutcomeResult = buildMovementOutcomeAssignmentInspections({
    context: args.context,
    outputId
  });
  diagnostics.push(...movementOutcomeResult.diagnostics);

  return {
    rawCoord: args.request.rawCoord,
    ...(outputId === undefined ? {} : { outputId }),
    ...(effectiveOutput === undefined ? {} : { effectiveOutput }),
    noSmash,
    movementOutcomes: movementOutcomeResult.inspections,
    compoundMovementPresetFits: buildCompoundMovementPresetFitInspections({
      dataset: args.dataset,
      outputId,
      presets: args.context.movementCompoundPresets
    }),
    diagnostics,
    limitations: assignmentSemanticInspectionLimitations
  };
}

function buildNoSmashAssignmentInspection(args: {
  context: AssignmentSemanticInspectorContext;
  outputId: string | undefined;
}): NoSmashAssignmentInspection {
  const available =
    args.context.noSmashSummary.status ===
    "derived_from_dataset_resolved_outcome_lookup";
  const excludedByNoSmash =
    available &&
    args.outputId !== undefined &&
    args.context.noSmashExcludedOutputIds.has(args.outputId);

  const noSmashDiagnostics = args.context.noSmashSummary.diagnostics;
  const summaryDiagnostic =
    noSmashDiagnostics.length === 0
      ? undefined
      : noSmashDiagnostics[0]?.message;

  const fallbackDiagnostic =
    args.context.noSmashMembershipId === undefined && available
      ? "Dataset no-smash semantic membership is unavailable; app-local validated fallback derivation remains active."
      : undefined;
  const diagnostic =
    summaryDiagnostic ??
    fallbackDiagnostic ??
    (args.outputId === undefined
      ? "No-smash inspection requires a resolved output_id."
      : undefined);

  return {
    available,
    excludedByNoSmash,
    ...(args.context.noSmashMembershipId === undefined
      ? {}
      : { membershipId: args.context.noSmashMembershipId }),
    ...(args.context.noSmashSummary.sourceId === undefined
      ? {}
      : { sourceId: args.context.noSmashSummary.sourceId }),
    registryId: NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID,
    mapVariantId: args.context.noSmashSummary.mapVariant.mapVariantId,
    mapVariantLabel: args.context.noSmashSummary.mapVariant.mapVariantLabel,
    contextLabel:
      "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK",
    ...(args.context.noSmashSummary.outputIdCount === undefined
      ? {}
      : { outputIdCount: args.context.noSmashSummary.outputIdCount }),
    ...(diagnostic === undefined ? {} : { diagnostic })
  };
}

function buildMovementOutcomeAssignmentInspections(args: {
  context: AssignmentSemanticInspectorContext;
  outputId: string | undefined;
}): {
  inspections: readonly MovementOutcomeAssignmentInspection[];
  diagnostics: readonly AssignmentSemanticInspectionDiagnostic[];
} {
  const inspections: MovementOutcomeAssignmentInspection[] = [];
  const diagnostics: AssignmentSemanticInspectionDiagnostic[] = [];

  for (const registryId of args.context.movementRegistryIds) {
    const source = args.context.promotedMovementSourcesByRegistryId.get(registryId);
    if (source === undefined) {
      diagnostics.push({
        severity: "warning",
        code: "movement_source_unavailable",
        message:
          `Promoted movement source ${registryId} is unavailable in this dataset.`
      });
      continue;
    }

    const memberships = args.context.movementMembershipsByRegistryId.get(registryId) ?? [];
    if (memberships.length === 0) {
      diagnostics.push({
        severity: "warning",
        code: "movement_membership_unavailable",
        message:
          `Promoted movement source ${registryId} has no outcome memberships in this dataset.`
      });
    }

    const outputId = args.outputId;
    const matchedMemberships =
      outputId === undefined
        ? []
        : memberships.filter((membership) =>
            membership.output_ids.includes(outputId)
          );

    inspections.push({
      registryId: source.registryId,
      sourceId: source.sourceId,
      sourceKind: source.sourceKind,
      sourceState: source.sourceState,
      ...(source.edgeContext === undefined ? {} : { edgeContext: source.edgeContext }),
      ...(source.dashContext === undefined ? {} : { dashContext: source.dashContext }),
      ...(source.airContext === undefined ? {} : { airContext: source.airContext }),
      ...(source.frameWindow === undefined ? {} : { frameWindow: source.frameWindow }),
      ...(source.tapJump === undefined ? {} : { tapJump: source.tapJump }),
      mapVariantId: source.mapVariantId,
      mapVariantLabel: source.mapVariantLabel,
      membershipCount: memberships.length,
      matchedOutcomeLabels: Object.freeze(
        matchedMemberships.map((membership) => membership.source_outcome_label)
      ),
      matchedMembershipIds: Object.freeze(
        matchedMemberships.map((membership) => membership.membership_id)
      )
    });
  }

  return {
    inspections: Object.freeze(inspections),
    diagnostics: Object.freeze(diagnostics)
  };
}

function buildCompoundMovementPresetFitInspections(args: {
  dataset: IndexedDataset;
  outputId: string | undefined;
  presets: readonly MovementCompoundPreset[];
}): readonly CompoundMovementPresetFitInspection[] {
  return Object.freeze(
    args.presets.map((preset) => {
      const evaluation = evaluateStandingGroundedMovementCompoundRequirement({
        dataset: args.dataset,
        requirement: preset.compoundRequirement,
        outputId: args.outputId
      });

      return {
        presetId: preset.presetId,
        label: preset.label,
        satisfied: evaluation.satisfied,
        evaluatedRequirementCount: evaluation.evaluatedRequirementCount,
        satisfiedRequirementCount: evaluation.satisfiedRequirementCount,
        failedRequirementCount: evaluation.failedRequirementCount,
        diagnostics: Object.freeze(
          evaluation.diagnostics.map((diagnostic) => ({
            severity: diagnostic.severity,
            code: diagnostic.code,
            message: diagnostic.message
          }))
        )
      };
    })
  );
}

function buildAssignmentSemanticInspectorContext(
  dataset: IndexedDataset
): AssignmentSemanticInspectorContext {
  const noSmashSummary = deriveNoSmashGroundedAttackOutputIds({
    dataset,
    sampleLimit: 5
  });
  const noSmashMembership =
    typeof dataset.getSemanticMembershipByRegistryId === "function"
      ? dataset.getSemanticMembershipByRegistryId(
          NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID
        )
      : undefined;
  const promotedMovementSources = listPromotedMovementSources(dataset);
  const movementRegistryIds = promotedMovementSources.map((source) => source.registryId);

  return {
    noSmashSummary,
    noSmashExcludedOutputIds: new Set(noSmashSummary.smashAttackOutcomeOutputIds),
    noSmashMembershipId: noSmashMembership?.membership_id,
    promotedMovementSourcesByRegistryId: new Map(
      promotedMovementSources.map((source) => [source.registryId, source])
    ),
    movementMembershipsByRegistryId: new Map(
      movementRegistryIds.map((registryId) => [
        registryId,
        getMovementOutcomeMemberships(dataset, registryId)
      ])
    ),
    movementRegistryIds,
    movementCompoundPresets: listMovementCompoundPresets()
  };
}
