import type { ReactElement } from "react";
import type { ManualSpecialResolverReport } from "./manualSpecialResolverReport";

export function ManualSpecialResolverReportPanel({
  report
}: {
  report: ManualSpecialResolverReport;
}): ReactElement {
  return (
    <section
      className="manual-special-report-panel"
      aria-label="Manual SPECIAL resolver report"
    >
      <div className="manual-special-report-heading">
        <div>
          <p className="section-label">Realization prototypes / dev</p>
          <h2>Experimental params-derived SPECIAL resolver seed</h2>
        </div>
        <span className={`status-badge ${statusClass(report.status)}`}>
          {statusLabel(report.status)}
        </span>
      </div>

      <div className="manual-special-disclaimer">
        <p>Manual source fixture, not generated semantic map.</p>
        <p>Known output_id: left_stick:09580.</p>
        <p>Broader overlap-region membership unresolved.</p>
        <p>No app-side effective output recomputation.</p>
        <p>No generated artifacts / no compiler changes.</p>
      </div>

      <dl className="manual-special-summary">
        <div>
          <dt>Fixture</dt>
          <dd>{report.fixtureId}</dd>
        </div>
        <div>
          <dt>Version</dt>
          <dd>{report.fixtureVersion}</dd>
        </div>
        <div>
          <dt>Validation</dt>
          <dd>{report.validation.valid ? "Valid" : "Invalid"}</dd>
        </div>
      </dl>

      <div className="manual-special-section">
        <h3>Situations</h3>
        <ul className="manual-special-chip-list">
          {report.situations.map((situation) => (
            <li key={situation.situationId}>
              {situation.label} / {situation.tier}
            </li>
          ))}
        </ul>
      </div>

      <div className="manual-special-section">
        <h3>Bundles</h3>
        <ul className="manual-special-list">
          {report.bundles.map((bundle) => (
            <li key={bundle.bundleId}>
              <strong>{bundle.label}</strong>
              <span>{bundle.situations.join(", ")}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="manual-special-section">
        <h3>Resolvers</h3>
        <ul className="manual-special-list">
          {report.resolvers.map((resolver) => (
            <li key={resolver.resolverId}>
              <strong>{resolver.label}</strong>
              <span>
                {resolver.situation}: {resolver.outcomeSummary}
              </span>
              <span>
                {resolver.validationStatus} / scope {resolver.validationScope}
              </span>
              {resolver.generatedCandidateCount === undefined ? null : (
                <span>{resolver.generatedCandidateCount} generated candidate(s)</span>
              )}
              <span>Evidence: {resolver.evidenceRefs.join(", ")}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="manual-special-section">
        <h3>Evidence</h3>
        <ul className="manual-special-list">
          {report.evidence.map((evidence) => (
            <li key={evidence.evidenceId}>
              <strong>{evidence.kind}</strong>
              <span>{evidence.label}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="manual-special-section">
        <h3>Limitations</h3>
        <ul className="manual-special-list">
          {report.limitations.map((limitation) => (
            <li key={limitation}>
              <span>{limitation}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function statusLabel(status: ManualSpecialResolverReport["status"]): string {
  switch (status) {
    case "ok":
      return "OK";
    case "warning":
      return "Warning";
    case "error":
      return "Error";
  }
}

function statusClass(status: ManualSpecialResolverReport["status"]): string {
  switch (status) {
    case "ok":
      return "status-badge-ready";
    case "warning":
      return "export-readiness-warning";
    case "error":
      return "status-badge-error";
  }
}
