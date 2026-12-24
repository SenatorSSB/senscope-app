import type { ReactElement } from "react";
import type { ExportDiagnosticGroupViewModel } from "./exportAdapterViewModel";

type ExportAdapterDiagnosticsListProps = {
  diagnosticGroups: readonly ExportDiagnosticGroupViewModel[];
};

export function ExportAdapterDiagnosticsList({
  diagnosticGroups
}: ExportAdapterDiagnosticsListProps): ReactElement {
  if (diagnosticGroups.length === 0) {
    return (
      <p className="export-adapter-empty-state">No adapter diagnostics.</p>
    );
  }

  return (
    <div className="export-adapter-diagnostic-groups">
      {diagnosticGroups.map((group) => (
        <section
          className="export-adapter-diagnostic-group"
          key={group.category}
          aria-label={`${group.categoryLabel} diagnostics`}
        >
          <h4>{group.categoryLabel}</h4>
          <ul>
            {group.diagnostics.map((diagnostic, index) => (
              <li
                className={`export-adapter-diagnostic export-diagnostic-${diagnostic.severityTone}`}
                key={`${diagnostic.code}-${diagnostic.subjectLabel ?? "global"}-${index}`}
              >
                <div>
                  <strong>{diagnostic.severityLabel}</strong>
                  <code>{diagnostic.code}</code>
                </div>
                {diagnostic.subjectLabel === undefined ? null : (
                  <small>{diagnostic.subjectLabel}</small>
                )}
                <p>{diagnostic.message}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
