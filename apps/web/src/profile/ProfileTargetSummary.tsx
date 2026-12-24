import { useMemo, type ReactElement } from "react";
import type { IndexedDataset } from "@senscope/dataset";
import type { DirectionKey, Profile, RawCoord } from "@senscope/domain";
import {
  directionLabels,
  getEditableModifier,
  getModifierRawCoord,
  getProfileCompatibility
} from ".";

export type ProfileTargetSummaryViewModel = {
  modifierId: string;
  modifierLabel: string;
  directionKey: DirectionKey;
  directionLabel: string;
  assigned: boolean;
  rawCoordLabel: string;
  outputId: string;
  effectiveSummary: string;
  note: string;
};

export function ProfileTargetSummary({
  activeModifierId,
  dataset,
  profile,
  selectedDirectionKey
}: {
  dataset: IndexedDataset;
  profile: Profile;
  activeModifierId: string;
  selectedDirectionKey: DirectionKey;
}): ReactElement {
  const viewModel = useMemo(
    () =>
      buildProfileTargetSummaryViewModel({
        activeModifierId,
        dataset,
        profile,
        selectedDirectionKey
      }),
    [activeModifierId, dataset, profile, selectedDirectionKey]
  );

  return (
    <section className="target-summary" aria-label="Current profile target">
      <div>
        <p className="section-label">Current profile slot</p>
        <h2>
          {viewModel.modifierLabel} / {viewModel.directionKey} -{" "}
          {viewModel.directionLabel}
        </h2>
      </div>
      <dl className="target-summary-grid">
        <TargetSummaryItem label="Modifier ID" value={viewModel.modifierId} />
        <TargetSummaryItem
          label="Assignment"
          value={viewModel.assigned ? "Assigned" : "Unassigned"}
        />
        <TargetSummaryItem label="Raw" value={viewModel.rawCoordLabel} />
        <TargetSummaryItem label="Effective" value={viewModel.effectiveSummary} />
      </dl>
      <p className="target-summary-note">{viewModel.note}</p>
    </section>
  );
}

export function buildProfileTargetSummaryViewModel({
  activeModifierId,
  dataset,
  profile,
  selectedDirectionKey
}: {
  dataset: IndexedDataset;
  profile: Profile;
  activeModifierId: string;
  selectedDirectionKey: DirectionKey;
}): ProfileTargetSummaryViewModel {
  const modifier = getEditableModifier(profile, activeModifierId);
  const compatibility = getProfileCompatibility(profile, dataset);
  const rawCoord = getModifierRawCoord(
    profile,
    modifier.modifier_id,
    selectedDirectionKey
  );
  const base = {
    modifierId: modifier.modifier_id,
    modifierLabel: modifier.label,
    directionKey: selectedDirectionKey,
    directionLabel: directionLabels[selectedDirectionKey],
    assigned: rawCoord !== undefined,
    rawCoordLabel: rawCoord === undefined ? "Unassigned" : formatRawCoord(rawCoord)
  };

  if (rawCoord === undefined) {
    return {
      ...base,
      outputId: "Unassigned",
      effectiveSummary: "Unassigned",
      note: "This direction has no saved raw coordinate yet."
    };
  }

  if (compatibility.status !== "compatible") {
    return {
      ...base,
      outputId: "Unavailable",
      effectiveSummary: "Unavailable for current dataset",
      note: "Raw assignment is present; dataset-derived details require a matching dataset."
    };
  }

  const outputId = dataset.getOutputIdForRawCoord(rawCoord);
  const effectiveOutput =
    outputId === undefined ? undefined : dataset.getEffectiveOutput(outputId);

  if (outputId === undefined || effectiveOutput === undefined) {
    return {
      ...base,
      outputId: outputId ?? "Missing",
      effectiveSummary: "Missing in loaded dataset",
      note: "Saved raw coordinate could not be resolved in the loaded dataset."
    };
  }

  return {
    ...base,
    outputId,
    effectiveSummary: `${outputId} / (${formatNumber(
      effectiveOutput.effective_x
    )}, ${formatNumber(effectiveOutput.effective_y)})`,
    note: `Angle ${formatNullableNumber(
      effectiveOutput.angle_value
    )}, radius ${formatNullableNumber(effectiveOutput.radius_value)}.`
  };
}

function TargetSummaryItem({
  label,
  value
}: {
  label: string;
  value: string;
}): ReactElement {
  return (
    <div className="target-summary-item">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function formatRawCoord(rawCoord: RawCoord): string {
  return `(${rawCoord.raw_x}, ${rawCoord.raw_y})`;
}

function formatNullableNumber(value: number | null | undefined): string {
  if (value === undefined) {
    return "Missing";
  }

  if (value === null) {
    return "Unknown";
  }

  return formatNumber(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 3
  }).format(value);
}
