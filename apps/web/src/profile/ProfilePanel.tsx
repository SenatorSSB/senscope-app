import { useMemo, type ReactElement } from "react";
import type { IndexedDataset } from "@senscope/dataset";
import type { DirectionKey, Profile } from "@senscope/domain";
import type { StorageLike } from "../appState";
import { buildProfileViewModel } from ".";
import { buildProfileDiagnostics } from "./profileDiagnostics";
import { LocalProfileLibraryPanel } from "./LocalProfileLibraryPanel";
import { ProfileAssignmentsPanel } from "./ProfileAssignmentsPanel";
import { ProfileComparisonPanel } from "./ProfileComparisonPanel";
import { ProfileDiagnosticsPanel } from "./ProfileDiagnosticsPanel";
import { ProfileExportActions } from "./ProfileExportActions";
import { ProfileImportPanel } from "./ProfileImportPanel";
import { ProfileReviewPanel } from "./ProfileReviewPanel";
import { buildProfileReviewViewModel } from "./profileReview";
import { ProfileSummaryPanel } from "./ProfileSummaryPanel";
import type { MaterialActionControls } from "./materialAction";

type ProfilePanelProps = {
  dataset: IndexedDataset;
  profile: Profile;
  activeModifierId: string;
  message: string | undefined;
  onImportProfile: (profile: Profile, message: string) => void;
  onExportMessage: (message: string) => void;
  onEditAssignment: (args: {
    modifierId: string;
    directionKey: DirectionKey;
  }) => void;
  onRemoveAssignment: (args: {
    modifierId: string;
    directionKey: DirectionKey;
  }) => void;
  onClearModifierAssignments: (modifierId: string) => void;
  materialActionControls: MaterialActionControls;
  localProfileLibraryStorage?: StorageLike | null | undefined;
};

export function ProfilePanel({
  activeModifierId,
  dataset,
  message,
  onClearModifierAssignments,
  onEditAssignment,
  onExportMessage,
  onImportProfile,
  onRemoveAssignment,
  materialActionControls,
  profile,
  localProfileLibraryStorage
}: ProfilePanelProps): ReactElement {
  const viewModel = useMemo(
    () => buildProfileViewModel(profile, dataset),
    [dataset, profile]
  );
  const diagnostics = useMemo(
    () => buildProfileDiagnostics(profile, dataset),
    [dataset, profile]
  );
  const review = useMemo(
    () =>
      buildProfileReviewViewModel({
        dataset,
        diagnostics,
        profile
      }),
    [dataset, diagnostics, profile]
  );

  return (
    <section
      id="review-section"
      className="panel profile-panel"
      aria-labelledby="profile-title"
    >
      <div className="panel-heading compact-heading">
        <div>
          <p className="section-label">Profile</p>
          <h2 id="profile-title">Saved assignments</h2>
        </div>
        <ProfileExportActions
          dataset={dataset}
          profile={profile}
          review={review}
          viewModel={viewModel}
          onExportMessage={onExportMessage}
        />
      </div>

      {viewModel.assignmentCount === 0 ? (
        <p className="profile-empty-guidance" role="status" aria-live="polite">
          Save a recommended coordinate first to make this profile useful.
        </p>
      ) : null}

      <ProfileSummaryPanel viewModel={viewModel} review={review} message={message} />

      <ProfileReviewPanel diagnostics={diagnostics} review={review} />

      <ProfileAssignmentsPanel
        viewModel={viewModel}
        review={review}
        onEditAssignment={onEditAssignment}
        onRemoveAssignment={onRemoveAssignment}
        onClearModifierAssignments={onClearModifierAssignments}
        materialActionControls={materialActionControls}
      />

      <ProfileDiagnosticsPanel diagnostics={diagnostics} />

      <ProfileComparisonPanel
        dataset={dataset}
        profile={profile}
        activeModifierId={activeModifierId}
      />

      <LocalProfileLibraryPanel
        dataset={dataset}
        profile={profile}
        storage={localProfileLibraryStorage}
        onExportMessage={onExportMessage}
        onImportProfile={onImportProfile}
        materialActionControls={materialActionControls}
      />

      <ProfileImportPanel
        dataset={dataset}
        onExportMessage={onExportMessage}
        onImportProfile={onImportProfile}
        materialActionControls={materialActionControls}
      />
    </section>
  );
}
