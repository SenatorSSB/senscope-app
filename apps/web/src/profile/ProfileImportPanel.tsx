import { useRef, useState, type ReactElement } from "react";
import type { IndexedDataset } from "@senscope/dataset";
import type { Profile } from "@senscope/domain";
import { ensureProfileHasModifier, importProfileJson } from ".";
import { ProfileSummaryItem } from "./ProfileSummaryPanel";
import { immediateMaterialActionControls, isPendingMaterialAction, type MaterialActionControls } from "./materialAction";

type ProfileImportPanelProps = {
  dataset: IndexedDataset;
  onExportMessage: (message: string) => void;
  onImportProfile: (profile: Profile, message: string) => void;
  materialActionControls?: MaterialActionControls;
};

type ImportReport = {
  profileId: string;
  profileFormatVersion: number;
  profileDatasetId: string;
  loadedDatasetId: string;
  modifierCount: number;
  assignmentCount: number;
  repairedZeroModifiers: boolean;
  datasetMismatch: boolean;
};

export function ProfileImportPanel({
  dataset,
  onExportMessage,
  onImportProfile
  , materialActionControls: providedMaterialActionControls
}: ProfileImportPanelProps): ReactElement {
  const materialActionControls = providedMaterialActionControls ?? immediateMaterialActionControls;
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState<string | undefined>();
  const [importReport, setImportReport] = useState<ImportReport | undefined>();
  const importTextRef = useRef(importText);
  importTextRef.current = importText;

  function requestImportProfile(): void {
    const result = importProfileJson(importText);

    if (result.status === "error") {
      setImportError(result.message);
      onExportMessage(result.message);
      return;
    }

    const repairedProfile = ensureProfileHasModifier(result.profile);
    const repairedZeroModifiers = result.profile.modifiers.length === 0;
    const datasetMismatch = result.profile.dataset_id !== dataset.datasetId;

    setImportError(undefined);
    const report: ImportReport = {
      profileId: repairedProfile.profile_id,
      profileFormatVersion: repairedProfile.profile_format_version,
      profileDatasetId: repairedProfile.dataset_id,
      loadedDatasetId: dataset.datasetId,
      modifierCount: repairedProfile.modifiers.length,
      assignmentCount: countProfileAssignments(repairedProfile),
      repairedZeroModifiers,
      datasetMismatch
    };
    const message = buildImportSummary({ dataset, profile: repairedProfile, repairedZeroModifiers });
    const inputFingerprint = importText;
    materialActionControls.requestAction({
      kind: "import-profile",
      targetId: inputFingerprint,
      targetLabel: repairedProfile.profile_id,
      initiatorId: "import-profile-json",
      execute: () => {
        if (importTextRef.current !== inputFingerprint) {
          return { status: "stale", message: "Action cancelled because its target changed. Start it again." };
        }
        onImportProfile(repairedProfile, message);
        setImportReport(report);
        setImportText("");
        return { status: "success", message };
      }
    });
  }

  return (
    <div className="profile-import">
      <p className="profile-import-note">
        Loads app-owned neutral Profile JSON only. Vendor-private or
        device-specific files do not load here. Restored app-local workspace
        state stays separate.
      </p>
      <label>
        <span>Import profile JSON</span>
        <textarea
          value={importText}
          onChange={(event) => setImportText(event.target.value)}
        />
      </label>
      <button
        className="quiet-button"
        type="button"
        disabled={importText.trim().length === 0}
        id="import-profile-json"
        onClick={requestImportProfile}
      >
        Import JSON
      </button>
      {isPendingMaterialAction(materialActionControls.pendingAction, "import-profile", materialActionControls.pendingAction?.targetId ?? "") ? (
        <div className="material-action-confirmation" role="group" aria-label="Confirm profile import">
          <span>Replace current profile with {materialActionControls.pendingAction?.targetLabel}?</span>
          <button id="material-action-confirm" type="button" className="danger-button" onClick={materialActionControls.confirmAction}>Confirm</button>
          <button type="button" className="quiet-button" onClick={materialActionControls.cancelAction}>Cancel</button>
        </div>
      ) : null}
      {importError === undefined ? null : (
        <div className="profile-import-status profile-import-status-error" role="alert">
          {importError}
        </div>
      )}
      {importReport === undefined ? null : (
        <div className="import-report" aria-label="Import report">
          <dl>
            <ProfileSummaryItem label="Profile ID" value={importReport.profileId} />
            <ProfileSummaryItem
              label="Format"
              value={`v${importReport.profileFormatVersion}`}
            />
            <ProfileSummaryItem
              label="Profile dataset"
              value={importReport.profileDatasetId}
            />
            <ProfileSummaryItem
              label="Loaded dataset"
              value={importReport.loadedDatasetId}
            />
            <ProfileSummaryItem
              label="Modifiers"
              value={String(importReport.modifierCount)}
            />
            <ProfileSummaryItem
              label="Assignments"
              value={String(importReport.assignmentCount)}
            />
            {importReport.repairedZeroModifiers ? (
              <ProfileSummaryItem label="Repaired" value="zero-modifier profile" />
            ) : null}
            {importReport.datasetMismatch ? (
              <ProfileSummaryItem
                label="Dataset mismatch"
                value="dataset-derived details unavailable; raw assignments preserved"
              />
            ) : null}
          </dl>
        </div>
      )}
    </div>
  );
}

function buildImportSummary({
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
    ? " Repaired imported profile with a default modifier."
    : "";

  return `Profile JSON imported: ${profile.profile_id}; profile dataset ${
    profile.dataset_id
  }; app-owned neutral format v${profile.profile_format_version}; ${mismatch}; ${
    profile.modifiers.length
  } modifier${
    profile.modifiers.length === 1 ? "" : "s"
  }; ${assignmentCount} assignment${assignmentCount === 1 ? "" : "s"}.${repairSuffix}`;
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
