import { useMemo, type ReactElement } from "react";
import type { IndexedDataset } from "@senscope/dataset";
import type { Profile } from "@senscope/domain";
import { availableExportAdapters } from "./exportAdapterRegistry";
import { buildExportAdapterPanelViewModel } from "./exportAdapterViewModel";
import { ExportAdapterReportCard } from "./ExportAdapterReportCard";

type ExportAdapterPanelProps = {
  dataset: IndexedDataset;
  profile: Profile;
  selectedModifierId?: string;
};

export function ExportAdapterPanel({
  dataset,
  profile,
  selectedModifierId
}: ExportAdapterPanelProps): ReactElement {
  const viewModel = useMemo(() => {
    const context = {
      dataset,
      profile,
      ...(selectedModifierId === undefined ? {} : { selectedModifierId })
    };

    return buildExportAdapterPanelViewModel(
      availableExportAdapters.map((adapter) => ({
        adapter,
        report: adapter.assess(context),
        artifacts: adapter.preview(context)
      }))
    );
  }, [dataset, profile, selectedModifierId]);

  return (
    <section className="export-adapter-panel" aria-label="Export adapters">
      <div className="export-adapter-panel-heading">
        <div>
          <p className="section-label">Capabilities</p>
          <h3>Adapter capability reports</h3>
        </div>
        <p>
          Neutral Profile JSON export is the canonical MVP output. The reports
          below are secondary capability checks and previews.
        </p>
        <details className="export-adapter-caveats">
          <summary>Capability report caveats</summary>
          <p>
            Warnings and info are review items unless an adapter is marked blocked.
          </p>
          <p>
            Adapter readiness describes format support and artifact production; it is
            not a game-legality or semantic outcome judgment.
          </p>
          <p>
            Semantic review reports are separate artifacts; profile export remains raw
            coordinate profile data.
          </p>
        </details>
      </div>

      <div className="export-adapter-report-list">
        {viewModel.adapters.map((adapter) => (
          <ExportAdapterReportCard adapter={adapter} key={adapter.adapterId} />
        ))}
      </div>
    </section>
  );
}
