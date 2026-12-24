import type { IndexedDataset } from "@senscope/dataset";
import {
  directionOutputKeys,
  type DirectionKey,
  type DirectionOutputKey,
  type Profile,
  type RawCoord
} from "@senscope/domain";
import { directionLabels } from "../profile";
import type { SmashBoxEvaluationReportRow } from "./smashBoxEvaluationReport";

export type ProfileAssignmentForComparison = {
  modifierId: string;
  modifierLabel: string;
  directionKey: DirectionKey;
  directionLabel: string;
  rawCoord: RawCoord;
  outputId?: string;
};

export type EvaluatedOutputForComparison = {
  rowId: string;
  combinationId: string;
  combinationLabel: string;
  directionKey: DirectionKey;
  directionLabel: string;
  rawCoord: RawCoord;
  outputId?: string;
  activeBank?: "normal" | "mode";
};

export type SmashBoxProfileComparisonStatus =
  | "exact_raw_match"
  | "same_effective_output"
  | "missing"
  | "dataset_unavailable";

export type SmashBoxExtraEvaluatedOutputStatus =
  | "extra_evaluated_output"
  | "duplicate_evaluated_raw"
  | "duplicate_evaluated_effective_output"
  | "dataset_unavailable";

export type SmashBoxProfileComparisonSummary = {
  totalAssignments: number;
  exactRawMatches: number;
  sameEffectiveMatches: number;
  missingAssignments: number;
  datasetUnavailableAssignments: number;
  totalEvaluatedRows: number;
  matchedEvaluatedRows: number;
  extraEvaluatedRows: number;
  duplicateRawGroups: number;
  duplicateEffectiveGroups: number;
};

export type SmashBoxMatchedEvaluationRow = {
  rowId: string;
  combinationLabel: string;
  directionKey: DirectionKey;
  directionLabel: string;
  rawCoord: RawCoord;
  outputId?: string;
  matchKind: "exact_raw" | "same_effective_output";
};

export type SmashBoxAssignmentComparisonRow = {
  rowId: string;
  modifierId: string;
  modifierLabel: string;
  directionKey: DirectionKey;
  directionLabel: string;
  desiredRawCoord: RawCoord;
  desiredOutputId?: string;
  status: SmashBoxProfileComparisonStatus;
  statusLabel: string;
  matchedRows: readonly SmashBoxMatchedEvaluationRow[];
  notes: readonly string[];
};

export type SmashBoxExtraEvaluatedOutputRow = {
  rowId: string;
  combinationLabel: string;
  directionKey: DirectionKey;
  directionLabel: string;
  rawCoord: RawCoord;
  outputId?: string;
  status: SmashBoxExtraEvaluatedOutputStatus;
  statusLabel: string;
  notes: readonly string[];
};

export type SmashBoxEvaluatedDuplicateGroup = {
  groupKey: string;
  outputId?: string;
  rawCoord?: RawCoord;
  rows: readonly SmashBoxMatchedEvaluationRow[];
};

export type SmashBoxProfileComparisonResult = {
  summary: SmashBoxProfileComparisonSummary;
  assignments: readonly SmashBoxAssignmentComparisonRow[];
  extras: readonly SmashBoxExtraEvaluatedOutputRow[];
  duplicateRawGroups: readonly SmashBoxEvaluatedDuplicateGroup[];
  duplicateEffectiveGroups: readonly SmashBoxEvaluatedDuplicateGroup[];
};

export function buildSmashBoxProfileComparison({
  dataset,
  evaluationRows,
  profile
}: {
  profile: Profile;
  evaluationRows: readonly SmashBoxEvaluationReportRow[];
  dataset: IndexedDataset;
}): SmashBoxProfileComparisonResult {
  const assignments = normalizeProfileAssignments({
    dataset,
    profile
  });
  const evaluatedRows = normalizeEvaluatedOutputs(evaluationRows);
  const assignmentRows = assignments.map((assignment) =>
    compareAssignment(assignment, evaluatedRows)
  );
  const matchedRowIds = new Set(
    assignmentRows.flatMap((assignment) =>
      assignment.matchedRows.map((matchedRow) => matchedRow.rowId)
    )
  );
  const duplicateRawGroups = buildDuplicateGroups(evaluatedRows, "raw");
  const duplicateEffectiveGroups = buildDuplicateGroups(evaluatedRows, "effective");
  const duplicateRawRowIds = new Set(
    duplicateRawGroups.flatMap((group) => group.rows.map((row) => row.rowId))
  );
  const duplicateEffectiveRowIds = new Set(
    duplicateEffectiveGroups.flatMap((group) => group.rows.map((row) => row.rowId))
  );
  const extras = evaluatedRows
    .filter((row) => !matchedRowIds.has(row.rowId))
    .map((row) =>
      buildExtraRow({
        duplicateEffectiveRowIds,
        duplicateRawRowIds,
        row
      })
    );

  return {
    summary: summarizeComparison({
      assignmentRows,
      duplicateEffectiveGroups,
      duplicateRawGroups,
      evaluatedRows,
      extras,
      matchedRowIds
    }),
    assignments: assignmentRows,
    extras,
    duplicateRawGroups,
    duplicateEffectiveGroups
  };
}

export function normalizeProfileAssignments({
  dataset,
  profile
}: {
  profile: Profile;
  dataset: IndexedDataset;
}): readonly ProfileAssignmentForComparison[] {
  const datasetMatches = profile.dataset_id === dataset.datasetId;

  return profile.modifiers.flatMap((modifier) =>
    directionOutputKeys.flatMap(
      (directionOutputKey): ProfileAssignmentForComparison[] => {
        const rawCoord = modifier.outputs_by_direction[directionOutputKey];

        if (rawCoord === undefined) {
          return [];
        }

        const directionKey = toDirectionKey(directionOutputKey);
        const outputId = datasetMatches
          ? dataset.getOutputIdForRawCoord(rawCoord)
          : undefined;

        return [
          {
            modifierId: modifier.modifier_id,
            modifierLabel: modifier.label,
            directionKey,
            directionLabel: formatDirectionLabel(directionKey),
            rawCoord: {
              ...rawCoord
            },
            ...(outputId === undefined ? {} : { outputId })
          }
        ];
      }
    )
  );
}

export function normalizeEvaluatedOutputs(
  rows: readonly SmashBoxEvaluationReportRow[]
): readonly EvaluatedOutputForComparison[] {
  return rows.map((row) => ({
    rowId: evaluatedRowId(row),
    combinationId: row.combinationId,
    combinationLabel: row.combinationLabel,
    directionKey: row.directionKey,
    directionLabel: row.directionLabel,
    rawCoord: {
      ...row.rawCoord
    },
    ...(row.outputId === undefined ? {} : { outputId: row.outputId }),
    activeBank: row.activeBank
  }));
}

function compareAssignment(
  assignment: ProfileAssignmentForComparison,
  evaluatedRows: readonly EvaluatedOutputForComparison[]
): SmashBoxAssignmentComparisonRow {
  const exactMatches = evaluatedRows.filter((row) =>
    rawCoordsEqual(row.rawCoord, assignment.rawCoord)
  );

  if (exactMatches.length > 0) {
    return buildAssignmentRow({
      assignment,
      matchedRows: exactMatches.map((row) => toMatchedRow(row, "exact_raw")),
      notes: ["Desired raw coordinate is produced by the evaluated parameters."],
      status: "exact_raw_match"
    });
  }

  if (assignment.outputId === undefined) {
    return buildAssignmentRow({
      assignment,
      matchedRows: [],
      notes: [
        "Effective-output comparison is unavailable for this profile assignment. Exact raw comparison was still checked."
      ],
      status: "dataset_unavailable"
    });
  }

  const effectiveMatches = evaluatedRows.filter(
    (row) => row.outputId !== undefined && row.outputId === assignment.outputId
  );

  if (effectiveMatches.length > 0) {
    return buildAssignmentRow({
      assignment,
      matchedRows: effectiveMatches.map((row) =>
        toMatchedRow(row, "same_effective_output")
      ),
      notes: ["Same effective output, different raw coordinate."],
      status: "same_effective_output"
    });
  }

  return buildAssignmentRow({
    assignment,
    matchedRows: [],
    notes: ["No evaluated row produced the desired raw coordinate or output ID."],
    status: "missing"
  });
}

function buildAssignmentRow({
  assignment,
  matchedRows,
  notes,
  status
}: {
  assignment: ProfileAssignmentForComparison;
  status: SmashBoxProfileComparisonStatus;
  matchedRows: readonly SmashBoxMatchedEvaluationRow[];
  notes: readonly string[];
}): SmashBoxAssignmentComparisonRow {
  return {
    rowId: `${assignment.modifierId}:${assignment.directionKey}`,
    modifierId: assignment.modifierId,
    modifierLabel: assignment.modifierLabel,
    directionKey: assignment.directionKey,
    directionLabel: assignment.directionLabel,
    desiredRawCoord: assignment.rawCoord,
    ...(assignment.outputId === undefined
      ? {}
      : { desiredOutputId: assignment.outputId }),
    status,
    statusLabel: assignmentStatusLabels[status],
    matchedRows,
    notes
  };
}

function buildExtraRow({
  duplicateEffectiveRowIds,
  duplicateRawRowIds,
  row
}: {
  row: EvaluatedOutputForComparison;
  duplicateRawRowIds: ReadonlySet<string>;
  duplicateEffectiveRowIds: ReadonlySet<string>;
}): SmashBoxExtraEvaluatedOutputRow {
  const status: SmashBoxExtraEvaluatedOutputStatus = duplicateRawRowIds.has(
    row.rowId
  )
    ? "duplicate_evaluated_raw"
    : duplicateEffectiveRowIds.has(row.rowId)
      ? "duplicate_evaluated_effective_output"
      : row.outputId === undefined
        ? "dataset_unavailable"
        : "extra_evaluated_output";
  const notes = [
    "This evaluated output was not matched to a current profile assignment.",
    ...(status === "duplicate_evaluated_raw"
      ? ["It is part of a duplicate raw-coordinate group."]
      : []),
    ...(status === "duplicate_evaluated_effective_output"
      ? ["It is part of a duplicate effective-output group."]
      : []),
    ...(status === "dataset_unavailable"
      ? ["Dataset lookup is unavailable for this evaluated raw coordinate."]
      : [])
  ];

  return {
    rowId: row.rowId,
    combinationLabel: row.combinationLabel,
    directionKey: row.directionKey,
    directionLabel: row.directionLabel,
    rawCoord: row.rawCoord,
    ...(row.outputId === undefined ? {} : { outputId: row.outputId }),
    status,
    statusLabel: extraStatusLabels[status],
    notes
  };
}

function buildDuplicateGroups(
  rows: readonly EvaluatedOutputForComparison[],
  kind: "raw" | "effective"
): readonly SmashBoxEvaluatedDuplicateGroup[] {
  const groups = new Map<string, EvaluatedOutputForComparison[]>();

  for (const row of rows) {
    const key =
      kind === "raw"
        ? rawCoordKey(row.rawCoord)
        : row.outputId === undefined
          ? undefined
          : row.outputId;

    if (key === undefined) {
      continue;
    }

    const group = groups.get(key);
    if (group === undefined) {
      groups.set(key, [row]);
    } else {
      group.push(row);
    }
  }

  return Array.from(groups.entries()).flatMap(([groupKey, groupRows]) => {
    if (groupRows.length < 2) {
      return [];
    }

    const firstRow = groupRows[0]!;

    return [
      {
        groupKey,
        ...(kind === "raw" ? { rawCoord: firstRow.rawCoord } : {}),
        ...(kind === "effective" && firstRow.outputId !== undefined
          ? { outputId: firstRow.outputId }
          : {}),
        rows: groupRows.map((row) =>
          toMatchedRow(
            row,
            kind === "raw" ? "exact_raw" : "same_effective_output"
          )
        )
      }
    ];
  });
}

function summarizeComparison({
  assignmentRows,
  duplicateEffectiveGroups,
  duplicateRawGroups,
  evaluatedRows,
  extras,
  matchedRowIds
}: {
  assignmentRows: readonly SmashBoxAssignmentComparisonRow[];
  evaluatedRows: readonly EvaluatedOutputForComparison[];
  extras: readonly SmashBoxExtraEvaluatedOutputRow[];
  duplicateRawGroups: readonly SmashBoxEvaluatedDuplicateGroup[];
  duplicateEffectiveGroups: readonly SmashBoxEvaluatedDuplicateGroup[];
  matchedRowIds: ReadonlySet<string>;
}): SmashBoxProfileComparisonSummary {
  return {
    totalAssignments: assignmentRows.length,
    exactRawMatches: countAssignments(assignmentRows, "exact_raw_match"),
    sameEffectiveMatches: countAssignments(assignmentRows, "same_effective_output"),
    missingAssignments: countAssignments(assignmentRows, "missing"),
    datasetUnavailableAssignments: countAssignments(
      assignmentRows,
      "dataset_unavailable"
    ),
    totalEvaluatedRows: evaluatedRows.length,
    matchedEvaluatedRows: matchedRowIds.size,
    extraEvaluatedRows: extras.length,
    duplicateRawGroups: duplicateRawGroups.length,
    duplicateEffectiveGroups: duplicateEffectiveGroups.length
  };
}

function countAssignments(
  rows: readonly SmashBoxAssignmentComparisonRow[],
  status: SmashBoxProfileComparisonStatus
): number {
  return rows.filter((row) => row.status === status).length;
}

function toMatchedRow(
  row: EvaluatedOutputForComparison,
  matchKind: SmashBoxMatchedEvaluationRow["matchKind"]
): SmashBoxMatchedEvaluationRow {
  return {
    rowId: row.rowId,
    combinationLabel: row.combinationLabel,
    directionKey: row.directionKey,
    directionLabel: row.directionLabel,
    rawCoord: row.rawCoord,
    ...(row.outputId === undefined ? {} : { outputId: row.outputId }),
    matchKind
  };
}

function evaluatedRowId(row: SmashBoxEvaluationReportRow): string {
  return `${row.directionKey}:${row.combinationId}`;
}

function toDirectionKey(directionOutputKey: DirectionOutputKey): DirectionKey {
  return Number(directionOutputKey) as DirectionKey;
}

function formatDirectionLabel(directionKey: DirectionKey): string {
  return `${directionKey} - ${directionLabels[directionKey]}`;
}

function rawCoordsEqual(left: RawCoord, right: RawCoord): boolean {
  return left.raw_x === right.raw_x && left.raw_y === right.raw_y;
}

function rawCoordKey(rawCoord: RawCoord): string {
  return `${rawCoord.raw_x},${rawCoord.raw_y}`;
}

const assignmentStatusLabels: Record<SmashBoxProfileComparisonStatus, string> = {
  exact_raw_match: "Exact raw match",
  same_effective_output: "Same effective output",
  missing: "Missing from evaluated outputs",
  dataset_unavailable: "Manual review"
};

const extraStatusLabels: Record<SmashBoxExtraEvaluatedOutputStatus, string> = {
  extra_evaluated_output: "Extra evaluated output",
  duplicate_evaluated_raw: "Duplicate raw group",
  duplicate_evaluated_effective_output: "Duplicate effective-output group",
  dataset_unavailable: "Manual review"
};
