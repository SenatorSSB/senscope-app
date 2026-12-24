import type { IndexedDataset } from "@senscope/dataset";
import {
  directionOutputKeys,
  type DirectionKey,
  type DirectionOutputKey,
  type ModifierDirectionalMap,
  type Profile,
  type RawCoord
} from "@senscope/domain";
import { directionLabels, getEditableModifier } from ".";

export type ModifierComparisonDirectionStatus =
  | "both_unassigned"
  | "left_only"
  | "right_only"
  | "same_raw"
  | "same_effective"
  | "different_effective"
  | "dataset_unavailable";

export type ModifierComparisonRow = {
  directionKey: DirectionKey;
  directionLabel: string;
  leftRawCoord?: RawCoord;
  rightRawCoord?: RawCoord;
  leftOutputId?: string;
  rightOutputId?: string;
  status: ModifierComparisonDirectionStatus;
  message: string;
};

export type ModifierComparisonViewModel = {
  leftModifierId: string;
  leftModifierLabel: string;
  rightModifierId: string;
  rightModifierLabel: string;
  rows: readonly ModifierComparisonRow[];
  summary: {
    bothUnassigned: number;
    leftOnly: number;
    rightOnly: number;
    sameRaw: number;
    sameEffective: number;
    differentEffective: number;
    datasetUnavailable: number;
  };
};

export function buildModifierComparisonViewModel({
  dataset,
  leftModifierId,
  profile,
  rightModifierId
}: {
  profile: Profile;
  dataset: IndexedDataset;
  leftModifierId: string;
  rightModifierId: string;
}): ModifierComparisonViewModel {
  const leftModifier = getEditableModifier(profile, leftModifierId);
  const rightModifier = getEditableModifier(profile, rightModifierId);
  const rows = directionOutputKeys.map((directionOutputKey) =>
    buildComparisonRow({
      dataset,
      directionOutputKey,
      leftModifier,
      profile,
      rightModifier
    })
  );

  return {
    leftModifierId: leftModifier.modifier_id,
    leftModifierLabel: leftModifier.label,
    rightModifierId: rightModifier.modifier_id,
    rightModifierLabel: rightModifier.label,
    rows,
    summary: summarizeRows(rows)
  };
}

function buildComparisonRow({
  dataset,
  directionOutputKey,
  leftModifier,
  profile,
  rightModifier
}: {
  profile: Profile;
  dataset: IndexedDataset;
  directionOutputKey: DirectionOutputKey;
  leftModifier: ModifierDirectionalMap;
  rightModifier: ModifierDirectionalMap;
}): ModifierComparisonRow {
  const directionKey = Number(directionOutputKey) as DirectionKey;
  const leftRawCoord = leftModifier.outputs_by_direction[directionOutputKey];
  const rightRawCoord = rightModifier.outputs_by_direction[directionOutputKey];
  const directionLabel = directionLabels[directionKey];

  if (leftRawCoord === undefined && rightRawCoord === undefined) {
    return {
      directionKey,
      directionLabel,
      status: "both_unassigned",
      message: "Both modifiers are unassigned."
    };
  }

  if (leftRawCoord !== undefined && rightRawCoord === undefined) {
    return {
      directionKey,
      directionLabel,
      leftRawCoord,
      status: "left_only",
      message: `${leftModifier.label} is assigned; ${rightModifier.label} is unassigned.`
    };
  }

  if (leftRawCoord === undefined && rightRawCoord !== undefined) {
    return {
      directionKey,
      directionLabel,
      rightRawCoord,
      status: "right_only",
      message: `${rightModifier.label} is assigned; ${leftModifier.label} is unassigned.`
    };
  }

  if (leftRawCoord === undefined || rightRawCoord === undefined) {
    throw new Error("unreachable comparison state");
  }

  if (rawCoordsEqual(leftRawCoord, rightRawCoord)) {
    const outputId =
      profile.dataset_id === dataset.datasetId
        ? dataset.getOutputIdForRawCoord(leftRawCoord)
        : undefined;

    return {
      directionKey,
      directionLabel,
      leftRawCoord,
      rightRawCoord,
      ...(outputId === undefined ? {} : { leftOutputId: outputId, rightOutputId: outputId }),
      status: "same_raw",
      message: "Both modifiers use the same raw coordinate."
    };
  }

  if (profile.dataset_id !== dataset.datasetId) {
    return {
      directionKey,
      directionLabel,
      leftRawCoord,
      rightRawCoord,
      status: "dataset_unavailable",
      message: "dataset mismatch; raw assignments preserved, effective comparison unavailable."
    };
  }

  const leftOutputId = dataset.getOutputIdForRawCoord(leftRawCoord);
  const rightOutputId = dataset.getOutputIdForRawCoord(rightRawCoord);

  if (leftOutputId === undefined || rightOutputId === undefined) {
    return {
      directionKey,
      directionLabel,
      leftRawCoord,
      rightRawCoord,
      ...(leftOutputId === undefined ? {} : { leftOutputId }),
      ...(rightOutputId === undefined ? {} : { rightOutputId }),
      status: "dataset_unavailable",
      message: "One or both raw assignments are unavailable in the loaded dataset."
    };
  }

  if (leftOutputId === rightOutputId) {
    return {
      directionKey,
      directionLabel,
      leftRawCoord,
      rightRawCoord,
      leftOutputId,
      rightOutputId,
      status: "same_effective",
      message: "Different raw coordinates resolve to the same effective output."
    };
  }

  return {
    directionKey,
    directionLabel,
    leftRawCoord,
    rightRawCoord,
    leftOutputId,
    rightOutputId,
    status: "different_effective",
    message: "Assignments resolve to different effective outputs."
  };
}

function summarizeRows(
  rows: readonly ModifierComparisonRow[]
): ModifierComparisonViewModel["summary"] {
  const summary = {
    bothUnassigned: 0,
    leftOnly: 0,
    rightOnly: 0,
    sameRaw: 0,
    sameEffective: 0,
    differentEffective: 0,
    datasetUnavailable: 0
  };

  for (const row of rows) {
    switch (row.status) {
      case "both_unassigned":
        summary.bothUnassigned += 1;
        break;
      case "left_only":
        summary.leftOnly += 1;
        break;
      case "right_only":
        summary.rightOnly += 1;
        break;
      case "same_raw":
        summary.sameRaw += 1;
        break;
      case "same_effective":
        summary.sameEffective += 1;
        break;
      case "different_effective":
        summary.differentEffective += 1;
        break;
      case "dataset_unavailable":
        summary.datasetUnavailable += 1;
        break;
    }
  }

  return summary;
}

function rawCoordsEqual(left: RawCoord, right: RawCoord): boolean {
  return left.raw_x === right.raw_x && left.raw_y === right.raw_y;
}
