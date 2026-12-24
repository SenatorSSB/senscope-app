import type { ReactElement } from "react";
import type { ExportArtifactViewModel } from "./exportAdapterViewModel";

type ExportAdapterArtifactPanelProps = {
  artifacts: readonly ExportArtifactViewModel[];
};

export function ExportAdapterArtifactPanel({
  artifacts
}: ExportAdapterArtifactPanelProps): ReactElement {
  if (artifacts.length === 0) {
    return (
      <p className="export-adapter-empty-state">No preview artifacts reported.</p>
    );
  }

  return (
    <div className="export-adapter-artifact-list">
      {artifacts.map((artifact) => (
        <article
          className="export-adapter-artifact"
          key={artifact.artifactId}
          aria-label={`${artifact.label} preview artifact`}
        >
          <div className="export-adapter-artifact-heading">
            <h4>{artifact.label}</h4>
            <span>{artifact.sizeLabel}</span>
          </div>
          <dl className="export-artifact-metadata">
            <div>
              <dt>MIME type</dt>
              <dd>{artifact.mimeType}</dd>
            </div>
            <div>
              <dt>Filename</dt>
              <dd>{artifact.filename}</dd>
            </div>
            <div>
              <dt>Size</dt>
              <dd>{artifact.sizeLabel}</dd>
            </div>
          </dl>
          {artifact.previewText === undefined ? null : (
            <div className="export-adapter-preview-snippet">
              <p>Preview content</p>
              <pre>{artifact.previewText}</pre>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
