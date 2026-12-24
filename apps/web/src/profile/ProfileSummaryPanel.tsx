import type { ReactElement } from "react";
import type { ProfileViewModel } from ".";
import type { ProfileReviewViewModel } from "./profileReview";

type ProfileSummaryPanelProps = {
  message: string | undefined;
  review: ProfileReviewViewModel;
  viewModel: ProfileViewModel;
};

export function ProfileSummaryPanel({
  message,
  review,
  viewModel
}: ProfileSummaryPanelProps): ReactElement {
  const reviewCue = buildReviewUpdatedCue({ message, review });

  return (
    <>
      <dl className="profile-summary" aria-label="Profile summary">
        <ProfileSummaryItem label="Profile ID" value={viewModel.profileId} />
        <ProfileSummaryItem
          label="Format"
          value={viewModel.profileFormatVersion}
        />
        <ProfileSummaryItem
          label="Controller"
          value={viewModel.controllerFamily}
        />
        <ProfileSummaryItem label="Dataset ID" value={viewModel.datasetId} />
        <ProfileSummaryItem
          label="Modifiers"
          value={String(viewModel.modifiers.length)}
        />
        <ProfileSummaryItem
          label="Assignments"
          value={String(viewModel.assignmentCount)}
        />
      </dl>

      <div
        className={
          viewModel.compatibility.status === "compatible"
            ? "profile-status profile-status-ready"
            : "profile-status profile-status-warning"
        }
        role={viewModel.compatibility.status === "compatible" ? "status" : "alert"}
      >
        {viewModel.compatibility.message}
      </div>

      {message === undefined ? null : (
        <div className="profile-status" role="status" aria-live="polite">
          {message}
          {reviewCue === undefined ? null : (
            <>
              {" "}
              <a className="quiet-link" href="#profile-title">
                {reviewCue}
              </a>
            </>
          )}
        </div>
      )}
    </>
  );
}

function buildReviewUpdatedCue({
  message,
  review
}: {
  message: string | undefined;
  review: ProfileReviewViewModel;
}): string | undefined {
  if (
    message === undefined ||
    (!message.startsWith("Saved ") && !message.startsWith("Replaced "))
  ) {
    return undefined;
  }

  const semanticDiagnostics =
    review.semanticReview.groupedSummary.warnings.assignmentDiagnosticCount;

  if (review.warningCount > 0 || semanticDiagnostics > 0) {
    return `Review updated: ${review.warningCount} warning(s), ${semanticDiagnostics} semantic diagnostic(s).`;
  }

  return "Review updated.";
}

export function ProfileSummaryItem({
  label,
  value
}: {
  label: string;
  value: string;
}): ReactElement {
  return (
    <div className="profile-summary-item">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
