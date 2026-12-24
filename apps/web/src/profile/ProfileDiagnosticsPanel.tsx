import type { ReactElement } from "react";
import {
  formatDiagnosticAssignment,
  type ProfileDiagnosticsSummary
} from "./profileDiagnostics";

type ProfileDiagnosticsPanelProps = {
  diagnostics: ProfileDiagnosticsSummary;
};

export function ProfileDiagnosticsPanel({
  diagnostics
}: ProfileDiagnosticsPanelProps): ReactElement {
  return (
    <section className="profile-diagnostics" aria-label="Profile diagnostics">
      <div className="assignment-group-heading">
        <div>
          <p className="section-label">Diagnostics</p>
          <h3>Profile quality summary</h3>
        </div>
        <span>{diagnostics.diagnostics.length} notes</span>
      </div>
      <div className="diagnostic-coverage-grid" aria-label="Assignment coverage">
        {diagnostics.coverage.map((coverage) => (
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
      {diagnostics.diagnostics.length === 0 ? (
        <div className="state-block profile-empty">
          No profile diagnostics to show.
        </div>
      ) : (
        <div className="diagnostic-list">
          {diagnostics.diagnostics.map((diagnostic, index) => (
            <article
              className={`diagnostic-item diagnostic-item-${diagnostic.severity}`}
              key={`${diagnostic.kind}:${index}`}
            >
              <strong>{diagnostic.severity}</strong>
              <span>{diagnostic.message}</span>
              {"assignments" in diagnostic ? (
                <small>
                  {diagnostic.assignments
                    .map(formatDiagnosticAssignment)
                    .join("; ")}
                </small>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
