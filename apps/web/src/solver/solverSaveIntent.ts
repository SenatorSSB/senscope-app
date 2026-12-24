import type { IndexedDataset } from "@senscope/dataset";
import {
  directionOutputKeySchema,
  type DirectionKey,
  type Profile,
  type RawCoord
} from "@senscope/domain";
import { formatDirectionLabel } from "./presets";

export type SolverSaveAssignmentSummary = {
  rawCoord: RawCoord | undefined;
  rawCoordLabel: string;
  outputIdLabel: string;
  effectiveXYLabel: string;
  angleLabel: string;
  radiusLabel: string;
};

export type SolverSaveIntentViewModel = {
  status: "create" | "replace";
  targetLabel: string;
  targetModifierLabel: string;
  targetDirectionLabel: string;
  actionLabel: string;
  statusLabel: string;
  currentAssignment: SolverSaveAssignmentSummary | undefined;
  candidateAssignment: SolverSaveAssignmentSummary;
  diagnostics: readonly string[];
};

type SolverSaveIntentDataset = Pick<
  IndexedDataset,
  "datasetId" | "getEffectiveOutput" | "getOutputIdForRawCoord"
>;

export function buildSolverSaveIntent(args: {
  profile: Profile;
  dataset: SolverSaveIntentDataset;
  activeModifierId: string;
  activeModifierLabel: string;
  targetDirectionKey: DirectionKey;
  candidateRawCoord: RawCoord | undefined;
  candidateOutputId?: string | undefined;
}): SolverSaveIntentViewModel {
  const modifier = args.profile.modifiers.find(
    (candidate) => candidate.modifier_id === args.activeModifierId
  );
  const modifierLabel = modifier?.label ?? args.activeModifierLabel;
  const directionLabel = formatDirectionLabel(args.targetDirectionKey);
  const directionOutputKey = directionOutputKeySchema.parse(
    String(args.targetDirectionKey)
  );
  const existingRawCoord =
    modifier?.outputs_by_direction[directionOutputKey] ?? undefined;
  const datasetCompatible = args.profile.dataset_id === args.dataset.datasetId;
  const diagnostics: string[] = [];

  if (modifier === undefined) {
    diagnostics.push("Target modifier is not currently present in the profile.");
  }

  if (!datasetCompatible) {
    diagnostics.push(
      "Profile dataset does not match the loaded dataset; dataset-derived fields are unavailable."
    );
  }

  if (args.candidateRawCoord === undefined) {
    diagnostics.push("No solver candidate is selected.");
  }

  const candidateAssignment = buildAssignmentSummary({
    dataset: args.dataset,
    datasetCompatible,
    explicitOutputId: args.candidateOutputId,
    rawCoord: args.candidateRawCoord,
    unresolvedDiagnostic: "Candidate output_id is unavailable in the loaded dataset.",
    diagnostics
  });

  return {
    status: existingRawCoord === undefined ? "create" : "replace",
    targetLabel: `${modifierLabel} / ${directionLabel}`,
    targetModifierLabel: modifierLabel,
    targetDirectionLabel: directionLabel,
    actionLabel: existingRawCoord === undefined ? "Save assignment" : "Replace assignment",
    statusLabel:
      existingRawCoord === undefined
        ? "Saving will create a new assignment at this modifier and direction."
        : "Saving will replace the current assignment at this modifier and direction.",
    currentAssignment:
      existingRawCoord === undefined
        ? undefined
        : buildAssignmentSummary({
            dataset: args.dataset,
            datasetCompatible,
            rawCoord: existingRawCoord,
            unresolvedDiagnostic:
              "Current assignment output_id is unavailable in the loaded dataset.",
            diagnostics
          }),
    candidateAssignment,
    diagnostics: Object.freeze(diagnostics)
  };
}

function buildAssignmentSummary(args: {
  dataset: SolverSaveIntentDataset;
  datasetCompatible: boolean;
  rawCoord: RawCoord | undefined;
  explicitOutputId?: string | undefined;
  unresolvedDiagnostic: string;
  diagnostics: string[];
}): SolverSaveAssignmentSummary {
  if (args.rawCoord === undefined) {
    return {
      rawCoord: undefined,
      rawCoordLabel: "unavailable",
      outputIdLabel: "unavailable",
      effectiveXYLabel: "unavailable",
      angleLabel: "unavailable",
      radiusLabel: "unavailable"
    };
  }

  if (!args.datasetCompatible) {
    return {
      rawCoord: args.rawCoord,
      rawCoordLabel: formatRawCoord(args.rawCoord),
      outputIdLabel: "unavailable",
      effectiveXYLabel: "unavailable",
      angleLabel: "unavailable",
      radiusLabel: "unavailable"
    };
  }

  const outputId =
    args.explicitOutputId ?? args.dataset.getOutputIdForRawCoord(args.rawCoord);
  const effectiveOutput =
    outputId === undefined ? undefined : args.dataset.getEffectiveOutput(outputId);

  if (outputId === undefined || effectiveOutput === undefined) {
    args.diagnostics.push(args.unresolvedDiagnostic);
  }

  return {
    rawCoord: args.rawCoord,
    rawCoordLabel: formatRawCoord(args.rawCoord),
    outputIdLabel: outputId ?? "unavailable",
    effectiveXYLabel:
      effectiveOutput === undefined
        ? "unavailable"
        : `(${formatNumber(effectiveOutput.effective_x)}, ${formatNumber(
            effectiveOutput.effective_y
          )})`,
    angleLabel: formatNullableNumber(effectiveOutput?.angle_value),
    radiusLabel: formatNullableNumber(effectiveOutput?.radius_value)
  };
}

function formatRawCoord(rawCoord: RawCoord): string {
  return `(${rawCoord.raw_x}, ${rawCoord.raw_y})`;
}

function formatNullableNumber(value: number | null | undefined): string {
  if (value === undefined || value === null) {
    return "unavailable";
  }

  return formatNumber(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 3
  }).format(value);
}
