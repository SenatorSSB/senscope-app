import type { ReactElement } from "react";
import type { ExportAdapterReportViewModel } from "./exportAdapterViewModel";
import { ExportAdapterArtifactPanel } from "./ExportAdapterArtifactPanel";
import { ExportAdapterDiagnosticsList } from "./ExportAdapterDiagnosticsList";

type ExportAdapterReportCardProps = {
  adapter: ExportAdapterReportViewModel;
};

export function ExportAdapterReportCard({
  adapter
}: ExportAdapterReportCardProps): ReactElement {
  return (
    <article
      className="export-adapter-report-card"
      aria-label={`${adapter.adapterLabel} adapter report`}
    >
      <div className="export-adapter-heading">
        <div>
          <p className="section-label">Capability report</p>
          <h3>{adapter.adapterLabel}</h3>
        </div>
        <span
          className={`status-badge export-readiness-${adapter.readinessTone}`}
        >
          {adapter.readinessLabel}
        </span>
      </div>

      <p className="export-adapter-description">{adapter.adapterDescription}</p>
      <p className="export-adapter-role-summary">
        <strong>{adapter.roleLabel}.</strong> {adapter.roleSummary}
      </p>
      <p className="export-adapter-readiness-summary">
        {adapter.readinessSummary}
      </p>

      <dl className="export-adapter-scan-summary" aria-label="Adapter scan summary">
        <div>
          <dt>Readiness reasons</dt>
          <dd>{adapter.diagnosticCount}</dd>
        </div>
        <div>
          <dt>Artifacts</dt>
          <dd>{adapter.artifactCount}</dd>
        </div>
      </dl>

      <details className="export-adapter-section">
        <summary>Capability details</summary>
        <section aria-label="Target kinds">
          <h4>Target kinds</h4>
          <ChipList labels={adapter.targetKindLabels} />
        </section>

        <section aria-label="Supported adapter capabilities">
          <h4>Supported capabilities</h4>
          <ChipList labels={adapter.supportedCapabilityLabels} />
        </section>

        <section aria-label="Unsupported adapter capabilities">
          <h4>Unsupported capabilities</h4>
          {adapter.unsupportedCapabilityLabels.length === 0 ? (
            <p className="export-adapter-empty-state">
              No unsupported capabilities reported.
            </p>
          ) : (
            <ChipList labels={adapter.unsupportedCapabilityLabels} />
          )}
        </section>
      </details>

      <details className="export-adapter-section">
        <summary>Diagnostics</summary>
        <ExportAdapterDiagnosticsList
          diagnosticGroups={adapter.diagnosticGroups}
        />
      </details>

      <details className="export-adapter-section">
        <summary>Preview artifacts</summary>
        <ExportAdapterArtifactPanel artifacts={adapter.artifacts} />
      </details>
    </article>
  );
}

function ChipList({ labels }: { labels: readonly string[] }): ReactElement {
  return (
    <div className="export-adapter-chip-list">
      {labels.map((label) => (
        <span className="semantic-outcome-chip" key={label}>
          {label}
        </span>
      ))}
    </div>
  );
}
