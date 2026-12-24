import { useState, type ReactElement } from "react";
import type { IndexedDataset } from "@senscope/dataset";
import type { Profile } from "@senscope/domain";
import {
  deleteLocalProfileLibraryRecord,
  listLocalProfileLibraryRecords,
  loadLocalProfileLibraryRecord,
  saveProfileToLocalLibrary,
  type LocalProfileLibraryRecordV1,
  type StorageLike
} from "../appState";
import {
  ensureProfileHasModifier,
  exportProfileJson,
  importProfileJson,
  profileDownloadFilename
} from ".";
import { immediateMaterialActionControls, isPendingMaterialAction, type MaterialActionControls } from "./materialAction";

type LocalProfileLibraryPanelProps = {
  dataset: IndexedDataset;
  profile: Profile;
  onExportMessage: (message: string) => void;
  onImportProfile: (profile: Profile, message: string) => void;
  storage?: StorageLike | null | undefined;
  materialActionControls?: MaterialActionControls;
};

type LibraryPanelState = {
  records: readonly LocalProfileLibraryRecordV1[];
  invalidRecordCount: number;
  message: string | undefined;
};

export function LocalProfileLibraryPanel({
  dataset,
  onExportMessage,
  onImportProfile,
  profile,
  storage
  , materialActionControls: providedMaterialActionControls
}: LocalProfileLibraryPanelProps): ReactElement {
  const materialActionControls = providedMaterialActionControls ?? immediateMaterialActionControls;
  const [libraryState, setLibraryState] = useState<LibraryPanelState>(() =>
    stateFromListResult(listLocalProfileLibraryRecords(storage))
  );
  const { invalidRecordCount, message, records } = libraryState;

  function refreshRecords(): void {
    const result = listLocalProfileLibraryRecords(storage);

    setLibraryState(stateFromListResult(result));
    if (result.message !== undefined) {
      onExportMessage(result.message);
    }
  }

  function saveCurrentProfile(): void {
    const result = saveProfileToLocalLibrary(profile, {
      storage
    });

    setLibraryState(stateFromMutationResult(result));
    onExportMessage(result.message);
  }

  function performLoadRecord(record: LocalProfileLibraryRecordV1): string {
    const result = loadLocalProfileLibraryRecord(record.local_id, {
      storage
    });

    setLibraryState(stateFromMutationResult(result));

    if (result.status !== "success") {
      onExportMessage(result.message);
      return result.message;
    }

    const importResult = importProfileJson(exportProfileJson(result.record.payload));

    if (importResult.status === "error") {
      setLibraryState({
        records: result.records,
        invalidRecordCount: result.invalidRecordCount,
        message: importResult.message
      });
      onExportMessage(importResult.message);
      return importResult.message;
    }

    const repairedProfile = ensureProfileHasModifier(importResult.profile);
    const message = buildLocalLoadSummary({
      dataset,
      profile: repairedProfile,
      repairedZeroModifiers: importResult.profile.modifiers.length === 0
    });

    setLibraryState({
      records: result.records,
      invalidRecordCount: result.invalidRecordCount,
      message
    });
    onImportProfile(repairedProfile, message);
    return message;
  }

  function requestLoadRecord(record: LocalProfileLibraryRecordV1): void {
    const snapshot = exportProfileJson(record.payload);
    materialActionControls.requestAction({
      kind: "load-library-record",
      targetId: record.local_id,
      targetLabel: record.profile_id,
      initiatorId: `load-library-record-${record.local_id}`,
      execute: () => {
        const current = listLocalProfileLibraryRecords(storage).records.find(
          (item) => item.local_id === record.local_id
        );
        if (current === undefined || exportProfileJson(current.payload) !== snapshot) {
          return { status: "stale", message: "Action cancelled because its target changed. Start it again." };
        }
        return { status: "success", message: performLoadRecord(current) };
      }
    });
  }

  function performDeleteRecord(record: LocalProfileLibraryRecordV1): string {
    const result = deleteLocalProfileLibraryRecord(record.local_id, {
      storage
    });

    setLibraryState(stateFromMutationResult(result));
    onExportMessage(result.message);
    return result.message;
  }

  function requestDeleteRecord(record: LocalProfileLibraryRecordV1): void {
    materialActionControls.requestAction({
      kind: "delete-library-record",
      targetId: record.local_id,
      targetLabel: record.profile_id,
      initiatorId: `delete-library-record-${record.local_id}`,
      execute: () => {
        const current = listLocalProfileLibraryRecords(storage).records.find(
          (item) => item.local_id === record.local_id
        );
        if (current === undefined) {
          return { status: "stale", message: "Action cancelled because its target changed. Start it again." };
        }
        return { status: "success", message: performDeleteRecord(current) };
      }
    });
  }

  async function copyRecord(record: LocalProfileLibraryRecordV1): Promise<void> {
    try {
      const json = exportProfileJson(record.payload);

      if (navigator.clipboard?.writeText === undefined) {
        const unavailableMessage =
          "Local browser library copy unavailable in this browser. Use export/import to move profiles manually.";
        setLibraryState((current) => ({
          ...current,
          message: unavailableMessage
        }));
        onExportMessage(unavailableMessage);
        return;
      }

      await navigator.clipboard.writeText(json);
      const copiedMessage = `Copied neutral Profile JSON for ${record.profile_id} from Local browser library.`;
      setLibraryState((current) => ({
        ...current,
        message: copiedMessage
      }));
      onExportMessage(copiedMessage);
    } catch {
      const failedMessage =
        "Local browser library copy failed. Use export/import to move profiles manually.";
      setLibraryState((current) => ({
        ...current,
        message: failedMessage
      }));
      onExportMessage(failedMessage);
    }
  }

  function downloadRecord(record: LocalProfileLibraryRecordV1): void {
    try {
      const json = exportProfileJson(record.payload);
      const filename = profileDownloadFilename(record.payload);
      const url = URL.createObjectURL(
        new Blob([json], {
          type: "application/json"
        })
      );
      const link = document.createElement("a");

      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);

      const downloadedMessage = `Downloaded neutral Profile JSON for ${record.profile_id} from Local browser library as ${filename}.`;
      setLibraryState({
        records,
        invalidRecordCount,
        message: downloadedMessage
      });
      onExportMessage(downloadedMessage);
    } catch {
      const failedMessage =
        "Local browser library download failed. Use export/import to move profiles manually.";
      setLibraryState({
        records,
        invalidRecordCount,
        message: failedMessage
      });
      onExportMessage(failedMessage);
    }
  }

  return (
    <details className="local-profile-library" aria-label="Local browser library">
      <summary>
        <span>Local browser library</span>
        <small>{formatRecordCount(records.length)} saved locally</small>
      </summary>
      <div className="local-profile-library-content">
        <p className="local-profile-library-note">
          Stored only in this browser/device. Not cloud sync. Not public sharing.
          Not vendor/controller file. Use export/import to move profiles manually.
        </p>
        <p className="local-profile-library-note">
          This is separate from automatic app-local workspace restore. Records keep
          neutral Profile JSON snapshots; library metadata stays outside the
          exported payload.
        </p>
        <div className="local-profile-library-actions">
          <button className="retry-button" type="button" onClick={saveCurrentProfile}>
            Save current profile
          </button>
          <button className="quiet-button" type="button" onClick={refreshRecords}>
            Refresh list
          </button>
        </div>
        {message === undefined && invalidRecordCount === 0 ? null : (
          <p
            className="local-profile-library-status"
            role="status"
            aria-live="polite"
          >
            {[message, formatInvalidRecordCount(invalidRecordCount)]
              .filter((item): item is string => item !== undefined)
              .join(" ")}
          </p>
        )}
        {records.length === 0 ? (
          <p className="local-profile-library-empty">
            No local profiles saved yet.
          </p>
        ) : (
          <ul className="local-profile-library-list" aria-label="Saved local profiles">
            {records.map((record) => (
              <li key={record.local_id} className="local-profile-library-record">
                <div className="local-profile-library-record-heading">
                  <h4>{record.profile_id}</h4>
                  <span>{formatSavedAt(record.saved_at)}</span>
                </div>
                <dl className="local-profile-library-metadata">
                  <LocalProfileLibraryMetadataItem
                    label="Dataset"
                    value={record.dataset_id}
                  />
                  <LocalProfileLibraryMetadataItem
                    label="Format"
                    value={`v${record.profile_format_version}`}
                  />
                  <LocalProfileLibraryMetadataItem
                    label="Assignments"
                    value={String(record.assignment_count)}
                  />
                  <LocalProfileLibraryMetadataItem
                    label="Local ID"
                    value={record.local_id}
                  />
                </dl>
                <div className="local-profile-library-record-actions">
                  <button
                    className="retry-button"
                    type="button"
                    aria-label={`Load ${record.profile_id} from Local browser library`}
                    id={`load-library-record-${record.local_id}`}
                    onClick={() => requestLoadRecord(record)}
                  >
                    Load
                  </button>
                  <button
                    className="quiet-button"
                    type="button"
                    aria-label={`Copy neutral JSON for ${record.profile_id}`}
                    onClick={() => void copyRecord(record)}
                  >
                    Copy JSON
                  </button>
                  <button
                    className="quiet-button"
                    type="button"
                    aria-label={`Download neutral JSON for ${record.profile_id}`}
                    onClick={() => downloadRecord(record)}
                  >
                    Download JSON
                  </button>
                  <button
                    className="quiet-button"
                    type="button"
                    aria-label={`Delete ${record.profile_id} from Local browser library`}
                    id={`delete-library-record-${record.local_id}`}
                    onClick={() => requestDeleteRecord(record)}
                  >
                    Delete
                  </button>
                  {isPendingMaterialAction(materialActionControls.pendingAction, "load-library-record", record.local_id) || isPendingMaterialAction(materialActionControls.pendingAction, "delete-library-record", record.local_id) ? (
                    <span className="material-action-confirmation" role="group" aria-label={`Confirm action for ${record.profile_id}`}>
                      <span>Confirm action for {record.profile_id}?</span>
                      <button id="material-action-confirm" type="button" className="danger-button" onClick={materialActionControls.confirmAction}>Confirm</button>
                      <button type="button" className="quiet-button" onClick={materialActionControls.cancelAction}>Cancel</button>
                    </span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}

function stateFromListResult(result: {
  records: readonly LocalProfileLibraryRecordV1[];
  invalidRecordCount: number;
  message?: string | undefined;
}): LibraryPanelState {
  return {
    records: result.records,
    invalidRecordCount: result.invalidRecordCount,
    message: result.message
  };
}

function stateFromMutationResult(result: {
  records: readonly LocalProfileLibraryRecordV1[];
  invalidRecordCount: number;
  message: string;
}): LibraryPanelState {
  return {
    records: result.records,
    invalidRecordCount: result.invalidRecordCount,
    message: result.message
  };
}

function buildLocalLoadSummary({
  dataset,
  profile,
  repairedZeroModifiers
}: {
  dataset: IndexedDataset;
  profile: Profile;
  repairedZeroModifiers: boolean;
}): string {
  const assignmentCount = countProfileAssignments(profile);
  const mismatch =
    profile.dataset_id === dataset.datasetId
      ? "dataset matches"
      : `dataset mismatch: loaded ${dataset.datasetId}`;
  const repairSuffix = repairedZeroModifiers
    ? " Repaired loaded profile with a default modifier."
    : "";

  return `Local browser library loaded: ${profile.profile_id}; profile dataset ${
    profile.dataset_id
  }; app-owned neutral format v${profile.profile_format_version}; ${mismatch}; ${
    profile.modifiers.length
  } modifier${profile.modifiers.length === 1 ? "" : "s"}; ${assignmentCount} assignment${
    assignmentCount === 1 ? "" : "s"
  }.${repairSuffix}`;
}

function countProfileAssignments(profile: Profile): number {
  return profile.modifiers.reduce(
    (count, modifier) =>
      count +
      Object.values(modifier.outputs_by_direction).filter(
        (rawCoord) => rawCoord !== undefined
      ).length,
    0
  );
}

function formatRecordCount(count: number): string {
  return `${count} profile${count === 1 ? "" : "s"}`;
}

function formatInvalidRecordCount(count: number): string | undefined {
  if (count === 0) {
    return undefined;
  }

  return `${count} invalid local library record${count === 1 ? "" : "s"} ignored.`;
}

function formatSavedAt(savedAt: string): string {
  const parsed = new Date(savedAt);

  if (Number.isNaN(parsed.getTime())) {
    return savedAt;
  }

  return parsed.toLocaleString();
}

function LocalProfileLibraryMetadataItem({
  label,
  value
}: {
  label: string;
  value: string;
}): ReactElement {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
