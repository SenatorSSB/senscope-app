import { useState, type ReactElement } from "react";
import type { IndexedDataset } from "@senscope/dataset";
import type { Profile } from "@senscope/domain";
import { ProfileSummaryItem } from "../profile/ProfileSummaryPanel";
import { buildSmashBoxEvaluationReport } from "./smashBoxEvaluationReport";
import { smashBoxExampleParameterSetJson } from "./smashBoxExampleParameterSet";
import {
  parseSmashBoxParameterSetDocumentJson,
  type SmashBoxParameterSetDocument
} from "./smashBoxParameterSetDocument";
import { SmashBoxParameterInputPanel } from "./SmashBoxParameterInputPanel";
import { SmashBoxProfileComparisonPanel } from "./SmashBoxProfileComparisonPanel";
import type { SmashBoxEvaluationReport } from "./smashBoxEvaluationReport";

type SmashBoxEvaluationPanelProps = {
  dataset: IndexedDataset;
  profile: Profile;
};

export function SmashBoxEvaluationPanel({
  dataset,
  profile
}: SmashBoxEvaluationPanelProps): ReactElement {
  const [inputJson, setInputJson] = useState("");
  const [document, setDocument] = useState<
    SmashBoxParameterSetDocument | undefined
  >();
  const [report, setReport] = useState<SmashBoxEvaluationReport | undefined>();
  const [error, setError] = useState<string | undefined>();

  function loadExample(): void {
    setInputJson(smashBoxExampleParameterSetJson);
    setDocument(undefined);
    setReport(undefined);
    setError(undefined);
  }

  function evaluate(): void {
    const parseResult = parseSmashBoxParameterSetDocumentJson(inputJson);

    if (parseResult.status === "error") {
      setDocument(undefined);
      setReport(undefined);
      setError(parseResult.message);
      return;
    }

    setDocument(parseResult.document);
    setReport(
      buildSmashBoxEvaluationReport({
        dataset,
        parameterSet: parseResult.document.parameterSet
      })
    );
    setError(undefined);
  }

  return (
    <section
      className="panel smash-box-evaluation-panel"
      aria-label="Smash Box parameter evaluation"
    >
      <div className="panel-heading compact-heading">
        <div>
          <p className="section-label">Controller targets</p>
          <h2>Smash Box parameter evaluation</h2>
        </div>
      </div>
      <p className="smash-box-evaluation-copy">
        Evaluates Senscope-owned Smash Box parameter JSON. This is not a Smash
        Box Designer import/export file.
      </p>

      <SmashBoxParameterInputPanel
        value={inputJson}
        onValueChange={setInputJson}
        onLoadExample={loadExample}
        onEvaluate={evaluate}
      />

      {error === undefined ? null : (
        <div className="state-block error-block smash-box-error" role="alert">
          <p>{error}</p>
        </div>
      )}

      {report === undefined || document === undefined ? null : (
        <SmashBoxReportTable document={document} report={report} />
      )}

      <SmashBoxProfileComparisonPanel
        dataset={dataset}
        profile={profile}
        report={report}
      />
    </section>
  );
}

function SmashBoxReportTable({
  document,
  report
}: {
  document: SmashBoxParameterSetDocument;
  report: SmashBoxEvaluationReport;
}): ReactElement {
  return (
    <div className="smash-box-report" aria-label="Smash Box evaluation report">
      <dl className="smash-box-report-summary">
        <ProfileSummaryItem label="Parameter set" value={document.label} />
        <ProfileSummaryItem label="Rows" value={String(report.rowCount)} />
        <ProfileSummaryItem
          label="Dataset lookups"
          value={String(report.datasetLookupCount)}
        />
        <ProfileSummaryItem
          label="Missing lookups"
          value={String(report.missingDatasetLookupCount)}
        />
      </dl>

      <div className="smash-box-report-table" role="table">
        <div className="smash-box-report-row smash-box-report-heading" role="row">
          <span role="columnheader">Direction</span>
          <span role="columnheader">Combination</span>
          <span role="columnheader">Bank</span>
          <span role="columnheader">Raw</span>
          <span role="columnheader">Output</span>
          <span role="columnheader">Effective</span>
          <span role="columnheader">Angle</span>
          <span role="columnheader">Radius</span>
          <span role="columnheader">Sources</span>
          <span role="columnheader">Scalars / notes</span>
        </div>
        {report.rows.map((row) => (
          <div
            className="smash-box-report-row"
            role="row"
            key={`${row.directionKey}:${row.combinationId}`}
          >
            <span role="cell">{row.directionLabel}</span>
            <span role="cell">{row.combinationLabel}</span>
            <span role="cell">{row.activeBank}</span>
            <span role="cell">
              ({row.rawCoord.raw_x}, {row.rawCoord.raw_y})
            </span>
            <span role="cell">{row.outputId ?? "Unavailable"}</span>
            <span role="cell">
              {row.effectiveX === undefined || row.effectiveY === undefined
                ? "Unavailable"
                : `(${formatNumber(row.effectiveX)}, ${formatNumber(
                    row.effectiveY
                  )})`}
            </span>
            <span role="cell">{formatOptionalNumber(row.angleDeg)}</span>
            <span role="cell">{formatOptionalNumber(row.radius)}</span>
            <span role="cell">
              X {row.xSource}; Y {row.ySource}
            </span>
            <span role="cell">
              {row.scalarMetrics.length === 0
                ? row.notes.join("; ") || "No scalar metrics"
                : row.scalarMetrics
                    .map(
                      (metric) =>
                        `${metric.metricId}=${formatOptionalNumber(metric.value)}`
                    )
                    .join("; ")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function formatOptionalNumber(value: number | null | undefined): string {
  return value === null || value === undefined ? "Unavailable" : formatNumber(value);
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(value);
}
