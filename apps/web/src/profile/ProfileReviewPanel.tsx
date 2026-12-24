import type { ReactElement } from "react";
import type { ProfileReviewViewModel } from "./profileReview";
import type { ProfileDiagnosticsSummary } from "./profileDiagnostics";
import {
  buildProfileExportReadinessViewModel,
  type ProfileExportReadinessItem
} from "./profileExportReadiness";
import { ProfileSemanticReviewReportActions } from "./ProfileSemanticReviewReportActions";
import { groupProfileSemanticDiagnostics } from "./semanticReviewDiagnosticsGrouping";

type ProfileReviewPanelProps = {
  diagnostics?: ProfileDiagnosticsSummary;
  review: ProfileReviewViewModel;
};

export function ProfileReviewPanel({
  diagnostics,
  review
}: ProfileReviewPanelProps): ReactElement {
  const readiness = buildProfileExportReadinessViewModel({
    review,
    ...(diagnostics === undefined ? {} : { diagnostics })
  });
  const groupedDiagnostics = groupProfileSemanticDiagnostics({
    semanticReview: review.semanticReview,
    cap: 8
  });

  return (
    <section className="profile-review" aria-label="Profile review">
      <div className="assignment-group-heading">
        <div>
          <p className="section-label">Review</p>
          <h3>Export readiness</h3>
        </div>
        <span
          className={
            review.status === "ready"
              ? "review-status review-status-ready"
              : "review-status review-status-warning"
          }
        >
          {review.statusLabel}
        </span>
      </div>
      <p className="review-message">{review.statusMessage}</p>
      <div className="export-readiness-summary" aria-label="Export readiness summary">
        <div>
          <strong>{readiness.neutralExportLabel}</strong>
          <span>{readiness.summary}</span>
        </div>
        <div>
          <strong>{readiness.reviewItemCount}</strong>
          <span>review items to scan</span>
        </div>
        <div>
          <strong>{readiness.blockedItemCount}</strong>
          <span>export blockers</span>
        </div>
      </div>
      <p className="review-note">
        Review items help you scan assignment coverage, dataset-derived warnings,
        and semantic boundaries before download. Only a blocked export-format
        check stops the neutral Profile JSON path.
      </p>
      <details
        id="semantic-review-section"
        className="profile-semantic-review-anchor advanced-disclosure"
      >
        <summary>Source-backed profile details</summary>
        <p className="review-note">{review.semanticReview.note}</p>
        <p className="review-note">
          This section derives effective output, output_id, and semantic review from
          the loaded dataset. It does not edit raw profile data or add fields to the
          neutral Profile JSON export.
        </p>
        <ProfileSemanticReviewReportActions review={review} />

        <div className="review-counts" aria-label="Profile review counts">
          <ReviewCount label="Duplicate raw coordinate" value={review.duplicateRawCount} />
          <ReviewCount
            label="Same effective output"
            value={review.duplicateEffectiveCount}
          />
          <ReviewCount label="Warnings" value={review.warningCount} />
          <ReviewCount label="Info" value={review.infoCount} />
        </div>
        <div className="review-counts" aria-label="Profile semantic review counts">
          <ReviewCount
            label="Assigned directions inspected"
            value={`${review.semanticReview.inspectedAssignmentCount}/${review.semanticReview.totalAssignedDirections}`}
          />
          <ReviewCount
            label="Known output_id"
            value={review.semanticReview.assignmentsWithKnownOutputId}
          />
          <ReviewCount
            label="Excluded by no-smash membership"
            value={review.semanticReview.assignmentsExcludedByNoSmash}
          />
          <ReviewCount
            label="Semantic diagnostics"
            value={review.semanticReview.groupedSummary.warnings.assignmentDiagnosticCount}
          />
        </div>
        <div className="review-counts" aria-label="No-smash semantic summary">
          <ReviewCount
            label="No-smash excluded"
            value={review.semanticReview.groupedSummary.noSmash.excludedCount}
          />
          <ReviewCount
            label="No-smash not excluded"
            value={review.semanticReview.groupedSummary.noSmash.notExcludedCount}
          />
          <ReviewCount
            label="No-smash unavailable"
            value={review.semanticReview.groupedSummary.noSmash.unavailableCount}
          />
          <ReviewCount
            label="No-smash unresolved output_id"
            value={review.semanticReview.groupedSummary.noSmash.unresolvedOutputIdCount}
          />
        </div>
      </details>

      <div className="review-checklist" aria-label="Export-readiness checklist">
        {review.checklist.map((item) => (
          <article
            className={`review-checklist-item review-checklist-item-${item.status}`}
            key={item.id}
          >
            <strong>{item.status === "pass" ? "Pass" : "Review"}</strong>
            <span>{item.label}</span>
            <small>{item.message}</small>
          </article>
        ))}
      </div>
      <details className="advanced-disclosure">
        <summary>Readiness details by group</summary>
        <div
          className="export-readiness-groups"
          aria-label="Actionable export readiness groups"
        >
          {readiness.categories.map((category) => (
            <section className="export-readiness-group" key={category.id}>
              <div className="export-readiness-group-heading">
                <h4>{category.label}</h4>
                <span>{category.items.length}</span>
              </div>
              <p className="review-note">{category.description}</p>
              {category.items.length === 0 ? (
                <p className="export-readiness-empty">No items in this group.</p>
              ) : (
                <ul>
                  {category.items.map((item) => (
                    <li
                      className={`export-readiness-item export-readiness-item-${item.status}`}
                      key={item.id}
                    >
                      <div>
                        <strong>{formatReadinessItemStatus(item)}</strong>
                        <span>{item.label}</span>
                      </div>
                      <p>{item.message}</p>
                      <a href={item.actionTarget.href}>
                        Go to {item.actionTarget.label}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </details>
      <details className="advanced-disclosure">
        <summary>Movement membership details</summary>
        <p className="review-note">
          Not matched, no semantic data, and unresolved output_id entries describe the
          current source-backed review boundary. They are not banned-coordinate,
          legality, or export-payload claims.
        </p>
        <div className="inspection-scroll"><table aria-label="Movement outcome membership summary">
          <thead><tr><th>Movement context</th><th>Matched</th><th>Not matched</th><th>Unresolved</th><th>No semantic data</th><th>Unavailable</th></tr></thead>
          <tbody>{review.semanticReview.groupedSummary.movementSources.map(source => (
            <tr key={source.registryId}><th scope="row">{source.mapVariantLabel}</th>
              <td>{source.matchedCount}</td><td>{source.notMatchedCount}</td><td>{source.unresolvedOutputIdCount}</td>
              <td>{source.noSemanticDataCount}</td><td>{source.sourceUnavailableCount}</td>
            </tr>
          ))}</tbody>
        </table></div>
        <div className="inspection-scroll"><table aria-label="Compound movement preset fit summary">
          <thead><tr><th>Compound preset</th><th>Full match</th><th>Partial match</th><th>Not matched</th><th>Not evaluable</th></tr></thead>
          <tbody>{review.semanticReview.groupedSummary.compoundPresetFits.map(summary => (
            <tr key={summary.presetId}><th scope="row">{summary.label}</th>
              <td>{summary.fullyMatchedCount}</td><td>{summary.partiallyMatchedCount}</td>
              <td>{summary.notMatchedCount}</td><td>{summary.notEvaluableCount}</td>
            </tr>
          ))}</tbody>
        </table></div>
        <div className="review-counts" aria-label="Semantic warning and unresolved summary">
          <ReviewCount
            label="Unresolved output_id assignments"
            value={review.semanticReview.groupedSummary.warnings.unresolvedOutputIdCount}
          />
          <ReviewCount
            label="No-smash unavailable assignments"
            value={review.semanticReview.groupedSummary.warnings.noSmashUnavailableCount}
          />
        </div>
      </details>
      <details className="advanced-disclosure">
        <summary>Full review diagnostics</summary>
        <div className="review-counts" aria-label="Semantic diagnostic grouping summary">
          <ReviewCount
            label="Unresolved output_id diagnostics"
            value={groupedDiagnostics.summary.unresolvedOutputIdCount}
          />
          <ReviewCount
            label="No-smash unavailable diagnostics"
            value={groupedDiagnostics.summary.noSmashUnavailableCount}
          />
          <ReviewCount
            label="Movement unavailable diagnostics"
            value={groupedDiagnostics.summary.movementUnavailableCount}
          />
          <ReviewCount
            label="Other semantic diagnostics"
            value={groupedDiagnostics.summary.otherCount}
          />
        </div>
        {groupedDiagnostics.totalCount === 0 ? (
          <p
            className="review-note"
            role="status"
            aria-live="polite"
            aria-label="Semantic diagnostics empty state"
          >
            No semantic diagnostics are currently reported for this profile review.
          </p>
        ) : (
          <div
            className="diagnostic-list"
            role="region"
            aria-labelledby="profile-semantic-review-diagnostics-heading"
          >
            <h4 id="profile-semantic-review-diagnostics-heading">
              Profile semantic review diagnostics
            </h4>
            {groupedDiagnostics.groups.map((group) => (
              <section className="diagnostic-group" key={group.key}>
                <p className="review-note">
                  {group.label}: {group.totalCount}
                </p>
                {group.diagnostics.map((diagnostic) => (
                  <article
                    className="diagnostic-item diagnostic-item-warning"
                    key={diagnostic}
                  >
                    <strong>Semantic review</strong>
                    <small>{diagnostic}</small>
                  </article>
                ))}
              </section>
            ))}
            {groupedDiagnostics.hiddenCount === 0 ? null : (
              <p
                className="review-note"
                role="status"
                aria-live="polite"
                aria-label="Semantic diagnostics cap status"
              >
                Diagnostics are capped at {groupedDiagnostics.cap}; showing{" "}
                {groupedDiagnostics.shownCount} of {groupedDiagnostics.totalCount} with{" "}
                {groupedDiagnostics.hiddenCount} hidden.
              </p>
            )}
          </div>
        )}

        <div className="diagnostic-coverage-grid" aria-label="Review modifier coverage">
          {review.modifierCoverage.map((coverage) => (
            <div className="diagnostic-coverage" key={coverage.modifierId}>
              <strong>{coverage.modifierLabel}</strong>
              <span>
                {coverage.assignedCount}/{coverage.totalDirectionCount} assigned
              </span>
              <span>
                Neutral 5 {coverage.neutralAssigned ? "assigned" : "unassigned"}
              </span>
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}

function formatReadinessItemStatus(item: ProfileExportReadinessItem): string {
  switch (item.status) {
    case "blocked":
      return "Blocked";
    case "info":
      return "Info";
    case "ready":
      return "Pass";
    case "review":
      return "Review";
  }
}

function ReviewCount({
  label,
  value
}: {
  label: string;
  value: number | string;
}): ReactElement {
  return (
    <div className="review-count">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
