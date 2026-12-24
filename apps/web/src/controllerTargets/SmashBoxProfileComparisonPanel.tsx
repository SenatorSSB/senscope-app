import { useMemo, type ReactElement } from "react";
import type { IndexedDataset } from "@senscope/dataset";
import type { Profile, RawCoord } from "@senscope/domain";
import { ProfileSummaryItem } from "../profile/ProfileSummaryPanel";
import {
  buildSmashBoxProfileComparison,
  type SmashBoxEvaluatedDuplicateGroup,
  type SmashBoxProfileComparisonResult
} from "./smashBoxProfileComparison";
import type { SmashBoxEvaluationReport } from "./smashBoxEvaluationReport";

type SmashBoxProfileComparisonPanelProps = {
  dataset: IndexedDataset;
  profile: Profile;
  report: SmashBoxEvaluationReport | undefined;
};

export function SmashBoxProfileComparisonPanel({
  dataset,
  profile,
  report
}: SmashBoxProfileComparisonPanelProps): ReactElement {
  const comparison = useMemo(
    () =>
      report === undefined
        ? undefined
        : buildSmashBoxProfileComparison({
            dataset,
            evaluationRows: report.rows,
            profile
          }),
    [dataset, profile, report]
  );

  return (
    <section
      className="smash-box-profile-comparison"
      aria-label="Smash Box profile comparison"
    >
      <div className="panel-heading compact-heading">
        <div>
          <p className="section-label">Validation</p>
          <h3>Profile comparison</h3>
        </div>
      </div>
      <p className="smash-box-evaluation-copy">
        Compares evaluated Smash Box parameter outputs against the active neutral
        Profile. This validates explicit parameters; it does not solve for
        Designer fields, generate Smash Box files, or change the Profile.
      </p>

      {report === undefined ? (
        <div className="state-block smash-box-compact-state">
          Evaluate a Smash Box parameter set before comparing to the active profile.
        </div>
      ) : comparison === undefined || comparison.summary.totalAssignments === 0 ? (
        <div className="state-block smash-box-compact-state">
          No active profile assignments to compare.
        </div>
      ) : (
        <SmashBoxComparisonDetails comparison={comparison} />
      )}
    </section>
  );
}

function SmashBoxComparisonDetails({
  comparison
}: {
  comparison: SmashBoxProfileComparisonResult;
}): ReactElement {
  return (
    <div className="smash-box-comparison-details">
      <dl className="smash-box-comparison-summary">
        <ProfileSummaryItem
          label="Total assignments"
          value={String(comparison.summary.totalAssignments)}
        />
        <ProfileSummaryItem
          label="Exact raw matches"
          value={String(comparison.summary.exactRawMatches)}
        />
        <ProfileSummaryItem
          label="Same effective-output matches"
          value={String(comparison.summary.sameEffectiveMatches)}
        />
        <ProfileSummaryItem
          label="Missing assignments"
          value={String(comparison.summary.missingAssignments)}
        />
        <ProfileSummaryItem
          label="Extra evaluated outputs"
          value={String(comparison.summary.extraEvaluatedRows)}
        />
        <ProfileSummaryItem
          label="Duplicate raw groups"
          value={String(comparison.summary.duplicateRawGroups)}
        />
        <ProfileSummaryItem
          label="Duplicate effective-output groups"
          value={String(comparison.summary.duplicateEffectiveGroups)}
        />
      </dl>

      {comparison.summary.datasetUnavailableAssignments === 0 ? null : (
        <p className="smash-box-comparison-note">
          Effective-output comparison is unavailable for some rows. Exact raw
          comparison is still shown where possible.
        </p>
      )}

      <div className="smash-box-comparison-table" role="table">
        <div
          className="smash-box-comparison-row smash-box-comparison-heading"
          role="row"
        >
          <span role="columnheader">Modifier</span>
          <span role="columnheader">Direction</span>
          <span role="columnheader">Desired raw</span>
          <span role="columnheader">Desired output ID</span>
          <span role="columnheader">Status</span>
          <span role="columnheader">Matching combination(s)</span>
          <span role="columnheader">Notes</span>
        </div>
        {comparison.assignments.map((row) => (
          <div className="smash-box-comparison-row" role="row" key={row.rowId}>
            <span role="cell">{row.modifierLabel}</span>
            <span role="cell">{row.directionLabel}</span>
            <span role="cell">{formatRawCoord(row.desiredRawCoord)}</span>
            <span role="cell">{row.desiredOutputId ?? "Unavailable"}</span>
            <span role="cell">{row.statusLabel}</span>
            <span role="cell">
              {row.matchedRows.length === 0
                ? "None"
                : row.matchedRows
                    .map(
                      (match) =>
                        `${match.combinationLabel} / ${match.directionLabel} ${formatRawCoord(
                          match.rawCoord
                        )}`
                    )
                    .join("; ")}
            </span>
            <span role="cell">{row.notes.join("; ")}</span>
          </div>
        ))}
      </div>

      <section className="smash-box-comparison-subsection">
        <h4>Extra evaluated outputs</h4>
        {comparison.extras.length === 0 ? (
          <p className="smash-box-comparison-note">
            No extra evaluated outputs.
          </p>
        ) : (
          <div className="smash-box-extra-table" role="table">
            <div
              className="smash-box-extra-row smash-box-comparison-heading"
              role="row"
            >
              <span role="columnheader">Combination</span>
              <span role="columnheader">Direction</span>
              <span role="columnheader">Raw</span>
              <span role="columnheader">Output ID</span>
              <span role="columnheader">Status / notes</span>
            </div>
            {comparison.extras.map((row) => (
              <div className="smash-box-extra-row" role="row" key={row.rowId}>
                <span role="cell">{row.combinationLabel}</span>
                <span role="cell">{row.directionLabel}</span>
                <span role="cell">{formatRawCoord(row.rawCoord)}</span>
                <span role="cell">{row.outputId ?? "Unavailable"}</span>
                <span role="cell">
                  {row.statusLabel}: {row.notes.join("; ")}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="smash-box-duplicate-grid">
        <DuplicateGroupsList
          title="Raw duplicates"
          emptyLabel="No duplicate raw groups."
          groups={comparison.duplicateRawGroups}
        />
        <DuplicateGroupsList
          title="Effective-output duplicates"
          emptyLabel="No duplicate effective-output groups."
          groups={comparison.duplicateEffectiveGroups}
        />
      </div>
    </div>
  );
}

function DuplicateGroupsList({
  emptyLabel,
  groups,
  title
}: {
  title: string;
  emptyLabel: string;
  groups: readonly SmashBoxEvaluatedDuplicateGroup[];
}): ReactElement {
  return (
    <section className="smash-box-duplicate-list">
      <h4>{title}</h4>
      {groups.length === 0 ? (
        <p>{emptyLabel}</p>
      ) : (
        <ul>
          {groups.map((group) => (
            <li key={group.groupKey}>
              <strong>
                {group.rawCoord === undefined
                  ? group.outputId ?? group.groupKey
                  : formatRawCoord(group.rawCoord)}
              </strong>
              <span>
                {group.rows
                  .map((row) => `${row.combinationLabel} / ${row.directionLabel}`)
                  .join("; ")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function formatRawCoord(rawCoord: RawCoord): string {
  return `(${rawCoord.raw_x}, ${rawCoord.raw_y})`;
}
