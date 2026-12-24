import {RecordView} from "../workspaces/InspectionViews";
import type { ReactElement } from "react";
import type { IndexedDataset } from "@senscope/dataset";
import type { Profile } from "@senscope/domain";
import { ExportAdapterPanel } from "../exportAdapters";
import {
  exportProfileJson,
  profileDownloadFilename,
  type ProfileViewModel
} from ".";
import type { ProfileReviewViewModel } from "./profileReview";

type ProfileExportActionsProps = {
  dataset: IndexedDataset;
  profile: Profile;
  review: ProfileReviewViewModel;
  viewModel: ProfileViewModel;
  onExportMessage: (message: string) => void;
};

export function ProfileExportActions({
  dataset,
  onExportMessage,
  profile,
  review,
  viewModel
}: ProfileExportActionsProps): ReactElement {
  const assignedDirectionCount = viewModel.assignmentCount;
  const assignmentSummary = formatAssignmentCount(assignedDirectionCount);
  const modifierCount = viewModel.modifiers.length;
  const assignedDirectionsSummary = formatAssignedDirectionsSummary({
    assignedDirectionCount,
    modifierCount
  });
  const neutralAssignedModifierCount = review.modifierCoverage.filter(
    (coverage) => coverage.neutralAssigned
  ).length;
  const neutralAssignedSummary =
    modifierCount === 0
      ? "Unavailable"
      : `${neutralAssignedModifierCount}/${modifierCount} modifiers`;
  const nonCenterNeutralModifierCount = countNonCenterNeutralModifiers(profile);
  const exportStatusLabel =
    review.status === "ready" ? "Ready" : "Review items";
  const preview = buildPreview(profile);

  function exportProfile(): void {
    try {
      if (preview.status !== "ready") {
        throw new Error("neutral Profile JSON preview unavailable");
      }
      const url = URL.createObjectURL(
        new Blob([preview.json], {
          type: "application/json"
        })
      );
      const link = document.createElement("a");

      link.href = url;
      link.download = preview.filename;
      link.click();
      URL.revokeObjectURL(url);
      onExportMessage(
        `Downloaded app-owned neutral Profile JSON (${assignmentSummary}) as ${preview.filename}.`
      );
    } catch (error) {
      onExportMessage(
        error instanceof Error
          ? `Neutral Profile JSON export failed: ${error.message}`
          : "Neutral Profile JSON export failed."
      );
    }
  }

  async function copyExportedJson(): Promise<void> {
    try {
      if (preview.status !== "ready") {
        throw new Error("neutral Profile JSON preview unavailable");
      }
      if (navigator.clipboard?.writeText === undefined) {
        onExportMessage(
          "Neutral Profile JSON copy unavailable in this browser. Use Download neutral Profile JSON instead."
        );
        return;
      }

      await navigator.clipboard.writeText(preview.json);
      onExportMessage(`Copied app-owned neutral Profile JSON (${assignmentSummary}).`);
    } catch {
      onExportMessage(
        "Neutral Profile JSON copy failed. Use Download neutral Profile JSON instead."
      );
    }
  }

  return (
    <div id="export-section" className="profile-export-stack">
      <section
        className="profile-export-summary-card"
        aria-label="Profile export summary"
      >
        <div className="profile-export-summary-heading">
          <div>
            <p className="section-label">Export</p>
            <h3>Neutral Profile JSON export</h3>
          </div>
          <span
            className={
              review.status === "ready"
                ? "profile-export-summary-status profile-export-summary-status-ready"
                : "profile-export-summary-status profile-export-summary-status-review"
            }
          >
            {exportStatusLabel}
          </span>
        </div>
        <dl className="profile-export-summary" aria-label="Export summary">
          <ExportSummaryItem label="Profile ID" value={viewModel.profileId} />
          <ExportSummaryItem label="Dataset ID" value={viewModel.datasetId} />
          <ExportSummaryItem label="Modifier count" value={String(modifierCount)} />
          <ExportSummaryItem
            label="Assigned directions"
            value={assignedDirectionsSummary}
          />
          <ExportSummaryItem
            label="Neutral 5 assigned"
            value={neutralAssignedSummary}
          />
          <ExportSummaryItem
            label="Download file"
            value={preview.filename ?? "Unavailable until export validates"}
          />
          <ExportSummaryItem
            label="Export format"
            value="App-owned neutral Profile JSON"
          />
          <ExportSummaryItem label="Status" value={exportStatusLabel} />
        </dl>
        <p className="profile-export-summary-note">
          Download and copy use the existing app-owned neutral Profile JSON payload
          with raw coordinates only. This is not a vendor-private file and does not
          write to a controller or firmware target.
        </p>
        {nonCenterNeutralModifierCount === 0 ? null : (
          <p className="profile-export-warning" role="status" aria-live="polite">
            Non-center Neutral 5 is present in {formatModifierCount(nonCenterNeutralModifierCount)}.
            The neutral JSON artifact keeps those raw coordinates unchanged; some
            manual target adapters may still require extra setup.
          </p>
        )}
        <details className="profile-export-preview" aria-label="Neutral Profile JSON preview">
          <summary>Preview current neutral Profile JSON</summary>
          {preview.status === "ready" ? (
            <>
              <p className="profile-export-preview-note">
                This preview matches the current neutral download: schema fields plus
                raw coordinates only.
              </p>
              <p className="profile-export-preview-note">
                {preview.filename} · {formatByteSize(preview.json)}
              </p>
              <RecordView text={preview.json} />
            </>
          ) : (
            <p className="profile-export-preview-note">
              Preview unavailable until the neutral Profile JSON export validates.
            </p>
          )}
        </details>
      </section>

      <div className="profile-export-actions" aria-label="Profile export actions">
        <button className="retry-button" type="button" onClick={exportProfile}>
          Download neutral Profile JSON
        </button>
        <button className="quiet-button" type="button" onClick={copyExportedJson}>
          Copy neutral Profile JSON
        </button>
      </div>

      <ExportAdapterPanel dataset={dataset} profile={profile} />
    </div>
  );
}

function formatAssignmentCount(count: number): string {
  return `${count} assigned direction${count === 1 ? "" : "s"}`;
}

function formatAssignedDirectionsSummary({
  assignedDirectionCount,
  modifierCount
}: {
  assignedDirectionCount: number;
  modifierCount: number;
}): string {
  return `${formatAssignmentCount(assignedDirectionCount)} across ${formatModifierCount(modifierCount)}`;
}

function formatModifierCount(count: number): string {
  return `${count} modifier${count === 1 ? "" : "s"}`;
}

function countNonCenterNeutralModifiers(profile: Profile): number {
  return profile.modifiers.filter((modifier) => {
    const neutral = modifier.outputs_by_direction["5"];

    return neutral !== undefined && (neutral.raw_x !== 128 || neutral.raw_y !== 128);
  }).length;
}

function buildPreview(
  profile: Profile
):
  | {
      status: "ready";
      filename: string;
      json: string;
    }
  | {
      status: "unavailable";
      filename?: undefined;
      json?: undefined;
    } {
  try {
    return {
      status: "ready",
      filename: profileDownloadFilename(profile),
      json: exportProfileJson(profile)
    };
  } catch {
    return {
      status: "unavailable"
    };
  }
}

function formatByteSize(content: string): string {
  return `${new TextEncoder().encode(content).length.toLocaleString()} bytes`;
}

function ExportSummaryItem({
  label,
  value
}: {
  label: string;
  value: string;
}): ReactElement {
  return (
    <div className="profile-export-summary-item">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
