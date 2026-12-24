import type { IndexedDataset } from "@senscope/dataset";
import {
  directionOutputKeys,
  type DirectionKey,
  type DirectionOutputKey,
  type Profile,
  type RawCoord
} from "@senscope/domain";
import { directionLabels } from ".";

export type ProfileDiagnosticSeverity = "info" | "warning";

export type ProfileAssignmentRef = {
  modifierId: string;
  modifierLabel: string;
  directionKey: DirectionKey;
  rawCoord: RawCoord;
};

export type ProfileDiagnostic =
  | {
      kind: "empty_modifier";
      severity: "info";
      modifierId: string;
      modifierLabel: string;
      message: string;
    }
  | {
      kind: "duplicate_raw_coord";
      severity: "warning";
      rawCoord: RawCoord;
      assignments: readonly ProfileAssignmentRef[];
      message: string;
    }
  | {
      kind: "duplicate_effective_output";
      severity: "info";
      outputId: string;
      assignments: readonly ProfileAssignmentRef[];
      message: string;
    }
  | {
      kind: "unassigned_neutral";
      severity: "info";
      modifierId: string;
      modifierLabel: string;
      message: string;
    }
  | {
      kind: "dataset_mismatch";
      severity: "warning";
      profileDatasetId: string;
      loadedDatasetId: string;
      message: string;
    };

export type ModifierCoverageDiagnostic = {
  modifierId: string;
  modifierLabel: string;
  assignedCount: number;
  totalDirectionCount: 9;
  neutralAssigned: boolean;
};

export type ProfileDiagnosticsSummary = {
  coverage: readonly ModifierCoverageDiagnostic[];
  diagnostics: readonly ProfileDiagnostic[];
};

export function buildProfileDiagnostics(
  profile: Profile,
  dataset: IndexedDataset
): ProfileDiagnosticsSummary {
  const assignments = collectProfileAssignments(profile);
  const datasetMatches = profile.dataset_id === dataset.datasetId;
  const diagnostics: ProfileDiagnostic[] = [];
  const coverage = profile.modifiers.map((modifier) => {
    const assignedCount = Object.values(modifier.outputs_by_direction).filter(
      (rawCoord) => rawCoord !== undefined
    ).length;
    const neutralAssigned = modifier.outputs_by_direction["5"] !== undefined;

    if (assignedCount === 0) {
      diagnostics.push({
        kind: "empty_modifier",
        severity: "info",
        modifierId: modifier.modifier_id,
        modifierLabel: modifier.label,
        message: `${modifier.label} has no assigned directions.`
      });
    }

    if (!neutralAssigned) {
      diagnostics.push({
        kind: "unassigned_neutral",
        severity: "info",
        modifierId: modifier.modifier_id,
        modifierLabel: modifier.label,
        message: `${modifier.label} neutral 5 is unassigned.`
      });
    }

    return {
      modifierId: modifier.modifier_id,
      modifierLabel: modifier.label,
      assignedCount,
      totalDirectionCount: 9 as const,
      neutralAssigned
    };
  });

  if (!datasetMatches) {
    diagnostics.push({
      kind: "dataset_mismatch",
      severity: "warning",
      profileDatasetId: profile.dataset_id,
      loadedDatasetId: dataset.datasetId,
      message: `Profile dataset ${profile.dataset_id} does not match loaded dataset ${dataset.datasetId}; raw profile data remains present, but dataset-derived diagnostics are unavailable.`
    });
  }

  diagnostics.push(...buildDuplicateRawDiagnostics(assignments));

  if (datasetMatches) {
    diagnostics.push(...buildDuplicateEffectiveDiagnostics(assignments, dataset));
  }

  return {
    coverage,
    diagnostics
  };
}

function buildDuplicateRawDiagnostics(
  assignments: readonly ProfileAssignmentRef[]
): readonly ProfileDiagnostic[] {
  return groupAssignments(assignments, (assignment) => rawCoordKey(assignment.rawCoord))
    .filter((group) => group.assignments.length > 1)
    .map((group) => ({
      kind: "duplicate_raw_coord" as const,
      severity: "warning" as const,
      rawCoord: group.assignments[0]!.rawCoord,
      assignments: group.assignments,
      message: `${formatRawCoord(group.assignments[0]!.rawCoord)} is assigned in ${group.assignments.length} slots. This can be intentional, but it is a duplicate raw coordinate.`
    }));
}

function buildDuplicateEffectiveDiagnostics(
  assignments: readonly ProfileAssignmentRef[],
  dataset: IndexedDataset
): readonly ProfileDiagnostic[] {
  return groupAssignments(assignments, (assignment) => {
    const outputId = dataset.getOutputIdForRawCoord(assignment.rawCoord);
    return outputId === undefined ? undefined : outputId;
  })
    .filter((group) => {
      if (group.assignments.length <= 1) {
        return false;
      }

      const rawKeys = new Set(
        group.assignments.map((assignment) => rawCoordKey(assignment.rawCoord))
      );
      return rawKeys.size > 1;
    })
    .map((group) => ({
      kind: "duplicate_effective_output" as const,
      severity: "info" as const,
      outputId: group.key,
      assignments: group.assignments,
      message: `${group.assignments.length} assignments resolve to ${group.key}. Different raw coordinates can intentionally share the same effective output.`
    }));
}

function collectProfileAssignments(profile: Profile): readonly ProfileAssignmentRef[] {
  return profile.modifiers.flatMap((modifier) =>
    directionOutputKeys.flatMap((directionOutputKey): ProfileAssignmentRef[] => {
      const rawCoord = modifier.outputs_by_direction[directionOutputKey];
      if (rawCoord === undefined) {
        return [];
      }

      return [
        {
          modifierId: modifier.modifier_id,
          modifierLabel: modifier.label,
          directionKey: directionOutputKeyToDirectionKey(directionOutputKey),
          rawCoord
        }
      ];
    })
  );
}

function groupAssignments(
  assignments: readonly ProfileAssignmentRef[],
  getKey: (assignment: ProfileAssignmentRef) => string | undefined
): Array<{
  key: string;
  assignments: ProfileAssignmentRef[];
}> {
  const byKey = new Map<string, ProfileAssignmentRef[]>();

  for (const assignment of assignments) {
    const key = getKey(assignment);
    if (key === undefined) {
      continue;
    }

    const existing = byKey.get(key) ?? [];
    existing.push(assignment);
    byKey.set(key, existing);
  }

  return Array.from(byKey.entries())
    .map(([key, groupedAssignments]) => ({
      key,
      assignments: groupedAssignments
    }))
    .sort((left, right) => left.key.localeCompare(right.key));
}

export function formatDiagnosticAssignment(
  assignment: ProfileAssignmentRef
): string {
  return `${assignment.modifierLabel} / ${assignment.directionKey} - ${
    directionLabels[assignment.directionKey]
  }`;
}

function directionOutputKeyToDirectionKey(
  directionOutputKey: DirectionOutputKey
): DirectionKey {
  return Number(directionOutputKey) as DirectionKey;
}

function rawCoordKey(rawCoord: RawCoord): string {
  return `${rawCoord.raw_x},${rawCoord.raw_y}`;
}

function formatRawCoord(rawCoord: RawCoord): string {
  return `(${rawCoord.raw_x}, ${rawCoord.raw_y})`;
}
