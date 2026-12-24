import type { IndexedDataset } from "@senscope/dataset";
import {
  directionOutputKeys,
  type DirectionKey,
  type DirectionOutputKey,
  type Profile,
  type RawCoord
} from "@senscope/domain";
import { listMovementCompoundPresets } from "../solver/movementSemanticPresets";
import {
  createAssignmentSemanticInspector,
  type AssignmentSemanticInspection
} from "../realization/semanticAssignmentInspection";
import {
  buildMovementOutcomeContextPresentations,
  classifyCompoundPresetFit
} from "./semanticReviewPresentation";
import {
  deriveMovementSourceState,
  getMovementSourceStateSortOrder
} from "../realization/movementOutcomeMemberships";

export type ProfileSemanticReviewAssignment = {
  assignmentId: string;
  modifierId: string;
  modifierLabel: string;
  directionOutputKey: DirectionOutputKey;
  directionKey: DirectionKey;
  rawCoord: RawCoord;
  inspection: AssignmentSemanticInspection;
};

export type ProfileSemanticReviewCompoundPresetSummary = {
  presetId: string;
  label: string;
  satisfiedCount: number;
  inspectedAssignmentCount: number;
};

export type ProfileSemanticReviewNoSmashSummary = {
  excludedCount: number;
  notExcludedCount: number;
  unavailableCount: number;
  unresolvedOutputIdCount: number;
};

export type ProfileSemanticReviewMovementSourceSummary = {
  registryId: string;
  mapVariantId: string;
  mapVariantLabel: string;
  matchedCount: number;
  notMatchedCount: number;
  unresolvedOutputIdCount: number;
  noSemanticDataCount: number;
  sourceUnavailableCount: number;
};

export type ProfileSemanticReviewCompoundPresetStatusSummary = {
  presetId: string;
  label: string;
  fullyMatchedCount: number;
  partiallyMatchedCount: number;
  notMatchedCount: number;
  notEvaluableCount: number;
};

export type ProfileSemanticReviewWarningSummary = {
  assignmentDiagnosticCount: number;
  unresolvedOutputIdCount: number;
  noSmashUnavailableCount: number;
};

export type ProfileSemanticReviewGroupedSummary = {
  noSmash: ProfileSemanticReviewNoSmashSummary;
  movementSources: readonly ProfileSemanticReviewMovementSourceSummary[];
  compoundPresetFits: readonly ProfileSemanticReviewCompoundPresetStatusSummary[];
  warnings: ProfileSemanticReviewWarningSummary;
};

export type ProfileSemanticReview = {
  available: boolean;
  totalAssignedDirections: number;
  inspectedAssignmentCount: number;
  assignmentsWithKnownOutputId: number;
  assignmentsExcludedByNoSmash: number;
  compoundPresetSummaries: readonly ProfileSemanticReviewCompoundPresetSummary[];
  groupedSummary: ProfileSemanticReviewGroupedSummary;
  assignments: readonly ProfileSemanticReviewAssignment[];
  diagnostics: readonly string[];
  note: string;
};

const semanticReviewNote =
  "Semantic review uses source-backed output_id memberships to explain dataset-backed matches and gaps. It is not a legality check, no-strong-input verdict, or stateful movement judgment.";

export function buildProfileSemanticReview(args: {
  dataset: IndexedDataset;
  profile: Profile;
}): ProfileSemanticReview {
  const assignmentRefs = collectProfileAssignmentRefs(args.profile);
  const totalAssignedDirections = assignmentRefs.length;
  const defaultCompoundPresetSummaries = listMovementCompoundPresets().map((preset) => ({
    presetId: preset.presetId,
    label: preset.label,
    satisfiedCount: 0,
    inspectedAssignmentCount: 0
  }));
  const emptyGroupedSummary: ProfileSemanticReviewGroupedSummary = {
    noSmash: {
      excludedCount: 0,
      notExcludedCount: 0,
      unavailableCount: 0,
      unresolvedOutputIdCount: 0
    },
    movementSources: [],
    compoundPresetFits: defaultCompoundPresetSummaries.map((summary) => ({
      presetId: summary.presetId,
      label: summary.label,
      fullyMatchedCount: 0,
      partiallyMatchedCount: 0,
      notMatchedCount: 0,
      notEvaluableCount: 0
    })),
    warnings: {
      assignmentDiagnosticCount: 0,
      unresolvedOutputIdCount: 0,
      noSmashUnavailableCount: 0
    }
  };

  if (args.profile.dataset_id !== args.dataset.datasetId) {
    return {
      available: false,
      totalAssignedDirections,
      inspectedAssignmentCount: 0,
      assignmentsWithKnownOutputId: 0,
      assignmentsExcludedByNoSmash: 0,
      compoundPresetSummaries: defaultCompoundPresetSummaries,
      groupedSummary: emptyGroupedSummary,
      assignments: [],
      diagnostics: [
        `Profile dataset ${args.profile.dataset_id} does not match loaded dataset ${args.dataset.datasetId}; semantic membership inspection is unavailable until dataset ids match.`
      ],
      note: semanticReviewNote
    };
  }

  const inspectAssignment = createAssignmentSemanticInspector({
    dataset: args.dataset
  });
  const assignments = assignmentRefs.map((assignment) => ({
    ...assignment,
    inspection: inspectAssignment({
      rawCoord: assignment.rawCoord,
      directionKey: assignment.directionKey,
      modifierId: assignment.modifierId
    })
  }));
  const assignmentsWithKnownOutputId = assignments.filter(
    (assignment) => assignment.inspection.outputId !== undefined
  ).length;
  const assignmentsExcludedByNoSmash = assignments.filter(
    (assignment) => assignment.inspection.noSmash.excludedByNoSmash
  ).length;
  const compoundPresetSummaries = defaultCompoundPresetSummaries.map((presetSummary) => {
    const fits = assignments.map((assignment) =>
      assignment.inspection.compoundMovementPresetFits.find(
        (fit) => fit.presetId === presetSummary.presetId
      )
    );
    const inspectedAssignmentCount = fits.filter((fit) => fit !== undefined).length;
    const satisfiedCount = fits.filter((fit) => fit?.satisfied === true).length;

    return {
      ...presetSummary,
      inspectedAssignmentCount,
      satisfiedCount
    };
  });
  const diagnostics = assignments.flatMap((assignment) =>
    assignment.inspection.diagnostics.map(
      (diagnostic) =>
        `${assignment.modifierLabel} / ${assignment.directionKey}: ${diagnostic.message}`
    )
  );
  const groupedSummary = buildProfileSemanticReviewGroupedSummary(assignments);

  return {
    available: true,
    totalAssignedDirections,
    inspectedAssignmentCount: assignments.length,
    assignmentsWithKnownOutputId,
    assignmentsExcludedByNoSmash,
    compoundPresetSummaries,
    groupedSummary,
    assignments,
    diagnostics,
    note: semanticReviewNote
  };
}

function buildProfileSemanticReviewGroupedSummary(
  assignments: readonly (Omit<ProfileSemanticReviewAssignment, "inspection"> & {
    inspection: AssignmentSemanticInspection;
  })[]
): ProfileSemanticReviewGroupedSummary {
  const noSmashSummary: ProfileSemanticReviewNoSmashSummary = {
    excludedCount: 0,
    notExcludedCount: 0,
    unavailableCount: 0,
    unresolvedOutputIdCount: 0
  };
  const movementSourceSummaryByRegistryId = new Map<
    string,
    ProfileSemanticReviewMovementSourceSummary
  >();
  const compoundPresetStatusByPresetId = new Map<
    string,
    ProfileSemanticReviewCompoundPresetStatusSummary
  >();
  let assignmentDiagnosticCount = 0;
  let unresolvedOutputIdCount = 0;
  let noSmashUnavailableCount = 0;

  for (const assignment of assignments) {
    const inspection = assignment.inspection;
    assignmentDiagnosticCount += inspection.diagnostics.length;

    if (inspection.outputId === undefined) {
      noSmashSummary.unresolvedOutputIdCount += 1;
      unresolvedOutputIdCount += 1;
    } else if (!inspection.noSmash.available) {
      noSmashSummary.unavailableCount += 1;
      noSmashUnavailableCount += 1;
    } else if (inspection.noSmash.excludedByNoSmash) {
      noSmashSummary.excludedCount += 1;
    } else {
      noSmashSummary.notExcludedCount += 1;
    }

    for (const movementContext of buildMovementOutcomeContextPresentations(inspection)) {
      const existing = movementSourceSummaryByRegistryId.get(movementContext.registryId) ?? {
        registryId: movementContext.registryId,
        mapVariantId: movementContext.mapVariantId,
        mapVariantLabel: movementContext.mapVariantLabel,
        matchedCount: 0,
        notMatchedCount: 0,
        unresolvedOutputIdCount: 0,
        noSemanticDataCount: 0,
        sourceUnavailableCount: 0
      };

      switch (movementContext.status) {
        case "matched":
          existing.matchedCount += 1;
          break;
        case "not_matched":
          existing.notMatchedCount += 1;
          break;
        case "unresolved_output_id":
          existing.unresolvedOutputIdCount += 1;
          break;
        case "no_semantic_data":
          existing.noSemanticDataCount += 1;
          break;
        case "source_unavailable":
          existing.sourceUnavailableCount += 1;
          break;
      }

      movementSourceSummaryByRegistryId.set(movementContext.registryId, existing);
    }

    for (const fit of inspection.compoundMovementPresetFits) {
      const existing = compoundPresetStatusByPresetId.get(fit.presetId) ?? {
        presetId: fit.presetId,
        label: fit.label,
        fullyMatchedCount: 0,
        partiallyMatchedCount: 0,
        notMatchedCount: 0,
        notEvaluableCount: 0
      };
      const status = classifyCompoundPresetFit(fit);
      switch (status) {
        case "fully_matched":
          existing.fullyMatchedCount += 1;
          break;
        case "partially_matched":
          existing.partiallyMatchedCount += 1;
          break;
        case "not_matched":
          existing.notMatchedCount += 1;
          break;
        case "not_evaluable":
          existing.notEvaluableCount += 1;
          break;
      }

      compoundPresetStatusByPresetId.set(fit.presetId, existing);
    }
  }

  return {
    noSmash: noSmashSummary,
    movementSources: Object.freeze(
      [...movementSourceSummaryByRegistryId.values()].sort(
        compareMovementSourceSummaries
      )
    ),
    compoundPresetFits: Object.freeze(
      [...compoundPresetStatusByPresetId.values()].sort((left, right) =>
        left.presetId.localeCompare(right.presetId)
      )
    ),
    warnings: {
      assignmentDiagnosticCount,
      unresolvedOutputIdCount,
      noSmashUnavailableCount
    }
  };
}

function compareMovementSourceSummaries(
  left: ProfileSemanticReviewMovementSourceSummary,
  right: ProfileSemanticReviewMovementSourceSummary
): number {
  const stateOrderDiff =
    getMovementSourceStateSortOrder(
      deriveMovementSourceState({ mapVariantId: left.mapVariantId })
    ) -
    getMovementSourceStateSortOrder(
      deriveMovementSourceState({ mapVariantId: right.mapVariantId })
    );
  if (stateOrderDiff !== 0) {
    return stateOrderDiff;
  }

  return (
    left.mapVariantLabel.localeCompare(right.mapVariantLabel) ||
    left.registryId.localeCompare(right.registryId)
  );
}

function collectProfileAssignmentRefs(profile: Profile): Omit<
  ProfileSemanticReviewAssignment,
  "inspection"
>[] {
  return profile.modifiers.flatMap((modifier) =>
    directionOutputKeys.flatMap((directionOutputKey): Omit<
      ProfileSemanticReviewAssignment,
      "inspection"
    >[] => {
      const rawCoord = modifier.outputs_by_direction[directionOutputKey];
      if (rawCoord === undefined) {
        return [];
      }

      return [
        {
          assignmentId: buildProfileAssignmentId(modifier.modifier_id, directionOutputKey),
          modifierId: modifier.modifier_id,
          modifierLabel: modifier.label,
          directionOutputKey,
          directionKey: Number(directionOutputKey) as DirectionKey,
          rawCoord
        }
      ];
    })
  );
}

export function buildProfileAssignmentId(
  modifierId: string,
  directionOutputKey: DirectionOutputKey
): string {
  return `${modifierId}:${directionOutputKey}`;
}
