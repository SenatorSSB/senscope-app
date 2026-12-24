import { useState, type ReactElement } from "react";
import type { ProfileReviewViewModel } from "./profileReview";
import {
  buildProfileSemanticReviewJsonReport,
  buildProfileSemanticReviewTextReport,
  profileSemanticReviewReportDownloadFilename
} from "./profileSemanticReviewReport";
import { downloadJsonArtifact } from "./profileReportDownload";
import { copyTextToClipboard } from "./profileReviewClipboard";

type ProfileSemanticReviewReportActionsProps = {
  review: ProfileReviewViewModel;
};

export function ProfileSemanticReviewReportActions({
  review
}: ProfileSemanticReviewReportActionsProps): ReactElement {
  const [statusMessage, setStatusMessage] = useState<string | undefined>(undefined);

  async function copySemanticReviewReport(): Promise<void> {
    const textReport = buildProfileSemanticReviewTextReport(review);
    const result = await copyTextToClipboard(textReport);
    switch (result) {
      case "copied":
        setStatusMessage("Semantic review report copied.");
        return;
      case "unavailable":
        setStatusMessage("Semantic review copy unavailable in this browser.");
        return;
      case "failed":
        setStatusMessage("Semantic review copy failed.");
        return;
    }
  }

  function downloadSemanticReviewJson(): void {
    const report = buildProfileSemanticReviewJsonReport(review);
    const result = downloadJsonArtifact({
      filename: profileSemanticReviewReportDownloadFilename,
      value: report
    });
    switch (result) {
      case "downloaded":
        setStatusMessage("Semantic review JSON downloaded.");
        return;
      case "unavailable":
        setStatusMessage("Semantic review JSON download unavailable in this browser.");
        return;
      case "failed":
        setStatusMessage("Semantic review JSON download failed.");
        return;
    }
  }

  return (
    <section
      className="semantic-review-report-actions"
      role="region"
      aria-labelledby="semantic-review-report-actions-heading"
    >
      <h4 id="semantic-review-report-actions-heading">Semantic review report actions</h4>
      <div className="semantic-review-report-action-buttons">
        <button
          className="quiet-button"
          type="button"
          onClick={copySemanticReviewReport}
        >
          Copy semantic review report
        </button>
        <button
          className="quiet-button"
          type="button"
          onClick={downloadSemanticReviewJson}
        >
          Download semantic review JSON
        </button>
      </div>
      <p className="review-note semantic-review-report-note">
        App-local review tooling only. Neutral Profile JSON export stays separate.
      </p>
      {statusMessage === undefined ? null : (
        <p
          className="review-note semantic-review-report-status"
          role="status"
          aria-live="polite"
          aria-label="Semantic review report status"
        >
          {statusMessage}
        </p>
      )}
    </section>
  );
}
