import {ChoiceIndex} from "../workspaces/InspectionViews";
import {useState, type ReactElement, type ReactNode } from "react";
import type { IndexedDataset } from "@senscope/dataset";
import {
  buildDatasetProvenanceViewModel,
  type ProvenanceCountStatus
} from "./datasetProvenance";

type DatasetProvenancePanelProps = {
  dataset: IndexedDataset;
  report?: boolean;
};

export function DatasetProvenancePanel({
  dataset, report = false
}: DatasetProvenancePanelProps): ReactElement {
  const Section = report ? "section" : "details";
  const Heading = report ? "h3" : "summary";
  const viewModel = buildDatasetProvenanceViewModel(dataset);

  return (
    <section
      id="dataset-provenance-section"
      className="dataset-provenance-panel"
      data-report={report || undefined}
      aria-labelledby="dataset-provenance-title"
    >
      <div className="dataset-provenance-heading">
        <div>
          <p className="section-label">Source-backed details</p>
          <h2 id="dataset-provenance-title">
            Dataset provenance and semantic boundaries
          </h2>
          <p className="dataset-provenance-note">
            {report ? "Measurements, source coverage and known limits for the loaded dataset."
              : "Dataset loaded. These details are read-only and do not perform semantic source promotion."}
          </p>
        </div>
      </div>

      <div className="dataset-provenance-section dataset-provenance-summary">
        <h3>{report ? "Dataset summary" : "Default status"}</h3>
        <dl className="dataset-provenance-metrics" aria-label="Default dataset provenance status">
          <Metric label="Dataset" value="Loaded" />
          <Metric
            label="Semantic sources"
            value={formatPromotedSourceSummary(
              viewModel.semanticBaseline.promotedSourceCount
            )}
          />
          <Metric
            label="No-smash membership"
            value={
              viewModel.semanticBaseline.noSmashOutputIdCount.availability ===
              "unavailable_in_runtime"
                ? "unavailable"
                : "available"
            }
          />
          <Metric
            label="Movement memberships"
            value={
              viewModel.scopeBoundaries.observedPromotedMovementScopes.length === 0
                ? "unavailable"
                : "available"
            }
          />
        </dl>
      </div>

      <Section className="dataset-provenance-section">
        <Heading>Dataset artifact details</Heading>
        <dl className="dataset-provenance-metrics" aria-label="Loaded dataset identity">
          <Metric label="Dataset ID" value={viewModel.dataset.datasetId} />
          <Metric label="Input source" value={viewModel.dataset.inputSource} />
          <Metric label="Compiler" value={viewModel.dataset.compiler} />
          <Metric label="Compiler version" value={viewModel.dataset.compilerVersion} />
          <Metric
            label="Raw mapping count"
            value={formatInteger(viewModel.dataset.rawMappingCount)}
          />
          <Metric
            label="Effective output count"
            value={formatInteger(viewModel.dataset.effectiveOutputCount)}
          />
          <Metric
            label="Derived metric count"
            value={formatInteger(viewModel.dataset.derivedMetricCount)}
          />
        </dl>
      </Section>

      <Section className="dataset-provenance-section">
        <Heading>Runtime artifact availability</Heading>
        <div className="dataset-provenance-status-list" aria-label="Artifact availability">
          {viewModel.artifactStatuses.map((status) => (
            <article className="dataset-provenance-status-item" key={status.artifactId}>
              <strong>{status.label}</strong>
              <span
                className={
                  status.availability === "available"
                    ? "dataset-provenance-chip dataset-provenance-chip-available"
                    : "dataset-provenance-chip dataset-provenance-chip-unavailable"
                }
              >
                {formatAvailabilityStatus(status.availability, status.count)}
              </span>
            </article>
          ))}
        </div>
      </Section>

      <Section className="dataset-provenance-section">
        <Heading>Semantic source details</Heading>
        <dl className="dataset-provenance-metrics" aria-label="Promoted semantic baseline">
          <Metric
            label="Promoted semantic sources"
            value={formatCountStatus(viewModel.semanticBaseline.promotedSourceCount)}
          />
          <Metric
            label="Promoted semantic memberships"
            value={formatCountStatus(viewModel.semanticBaseline.promotedMembershipCount)}
          />
          <Metric
            label="No-smash output_id count"
            value={formatCountStatus(viewModel.semanticBaseline.noSmashOutputIdCount)}
          />
        </dl>
      </Section>

      <Section className="dataset-provenance-section">
        <Heading>Semantic audit baseline</Heading>
        {viewModel.auditBaseline.availability === "unavailable_in_runtime" ? (
          <p className="dataset-provenance-warning">
            Semantic audit artifact is unavailable in runtime dataset.
          </p>
        ) : (
          <dl className="dataset-provenance-metrics" aria-label="Semantic audit baseline">
            <Metric
              label="Promoted source baseline"
              value={formatOptionalCount(viewModel.auditBaseline.promotedSourceCount)}
            />
            <Metric
              label="Promoted membership baseline"
              value={formatOptionalCount(
                viewModel.auditBaseline.promotedMembershipCount
              )}
            />
            <Metric
              label="No-smash baseline output_id count"
              value={formatOptionalCount(viewModel.auditBaseline.noSmashOutputIdCount)}
            />
            <Metric
              label="Invariant failures"
              value={formatOptionalCount(viewModel.auditBaseline.invariantFailureCount)}
            />
            <Metric
              label="Candidate promotion statuses"
              value={formatCounts(viewModel.auditBaseline.candidatePromotionStatusCounts)}
            />
          </dl>
        )}
      </Section>

      <Section className="dataset-provenance-section">
        <Heading>Candidate inventory details</Heading>
        {viewModel.candidateInventory.availability === "unavailable_in_runtime" ? (
          <p className="dataset-provenance-warning">
            Candidate inventory artifact is unavailable in runtime dataset.
          </p>
        ) : (
          <dl className="dataset-provenance-metrics" aria-label="Candidate inventory status">
            <Metric
              label="Candidate count"
              value={formatOptionalCount(viewModel.candidateInventory.totalCount)}
            />
            <Metric
              label="Candidate statuses"
              value={formatCounts(viewModel.candidateInventory.candidateStatusCounts)}
            />
            <Metric
              label="Promotion statuses"
              value={formatCounts(viewModel.candidateInventory.promotionStatusCounts)}
            />
            <Metric
              label="Unpromoted map_variant_id"
              value={
                viewModel.candidateInventory.unpromotedMapVariantIds.length === 0
                  ? "none"
                  : viewModel.candidateInventory.unpromotedMapVariantIds.join(", ")
              }
            />
          </dl>
        )}
        <p className="dataset-provenance-note">
          {viewModel.candidateInventory.reviewOnlyNote}
        </p>
      </Section>

      <Section className="dataset-provenance-section">
        <Heading>Debug/provenance details</Heading>
        <dl className="dataset-provenance-metrics" aria-label="Semantic source boundaries">
          <Metric
            label="No-smash boundary scope"
            value={viewModel.scopeBoundaries.noSmashScopeBoundary}
          />
          <Metric
            label="Observed no-smash scope"
            value={viewModel.scopeBoundaries.observedNoSmashScope ?? "unavailable"}
          />
        </dl>
        <MovementCoverage expected={viewModel.scopeBoundaries.movementScopeBoundary}
          observed={viewModel.scopeBoundaries.observedPromotedMovementScopes} />
        <BoundaryNoteGroups notes={viewModel.boundaryNotes} />
      </Section>
    </section>
  );
}

function Metric({
  label,
  value
}: {
  label: string;
  value: ReactNode;
}): ReactElement {
  return (
    <div className="dataset-provenance-metric">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function MovementCoverage({expected,observed}:{expected:readonly string[]; observed:readonly string[]}) {
  const [query,setQuery] = useState("");
  const scopes = [...new Set([...expected,...observed])];
  const matches = scopes.length > 8 ? scopes.filter(scope => scope.toLowerCase().includes(query.trim().toLowerCase())) : scopes;
  return <section className="inspection-section">
    <h4>Movement source coverage</h4>
    <p>Compare the expected movement scopes with those found in this dataset.</p>
    {!observed.length && <p>Observed scopes unavailable.</p>}
    {scopes.length > 8 && <div className="inspection-toolbar">
      <input type="search" aria-label="Filter movement contexts" placeholder="Find a movement or setting"
        value={query} onChange={event=>setQuery(event.currentTarget.value)} />
      <span role="status">{matches.length} of {scopes.length}</span>
    </div>}
    <div className="inspection-scroll">
      <table aria-label="Movement contexts in the dataset">
        <thead><tr><th>Context</th><th>Expected</th><th>Observed</th></tr></thead>
        <tbody>{matches.map(scope => <tr key={scope}>
          <th scope="row">{scope}</th>
          <td>{expected.includes(scope) ? "Yes" : "No"}</td>
          <td>{observed.length ? observed.includes(scope) ? "Yes" : "No" : "Unavailable"}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}

function BoundaryNoteGroups({
  notes
}: {
  notes: readonly string[];
}): ReactElement {
  const groups = groupBoundaryNotes(notes);
  const [picked,setPicked] = useState("");
  const active = groups.find(group=>group.label===picked) ?? groups[0];

  return (
    <div
      className="dataset-provenance-boundary-groups"
      aria-label="Semantic source boundary notes"
    >
      {active && <ChoiceIndex label="Boundary notes" value={active.label} select={setPicked}
        items={groups.map(group=>({id:group.label,name:group.label,hint:String(group.notes.length)}))}/>}
      {groups.map((group) => (
        <section hidden={active!==group} className="dataset-provenance-boundary-group" key={group.label}>
          <ul className="dataset-provenance-boundary-list inspection-scroll">
            {group.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function groupBoundaryNotes(
  notes: readonly string[]
): readonly { label: string; notes: readonly string[] }[] {
  const reviewAuthority: string[] = [];
  const noSmash: string[] = [];
  const movementBoundaries: string[] = [];
  const candidateInventory: string[] = [];

  for (const note of notes) {
    if (note.includes("No-smash")) {
      noSmash.push(note);
    } else if (note.includes("candidate") || note.includes("Candidate")) {
      candidateInventory.push(note);
    } else if (
      note.includes("Movement") ||
      note.includes("Teeter") ||
      note.includes("Walking") ||
      note.includes("Running") ||
      note.includes("Dashing") ||
      note.includes("Dash-to-run")
    ) {
      movementBoundaries.push(note);
    } else {
      reviewAuthority.push(note);
    }
  }

  return [
    { label: "Review authority", notes: reviewAuthority },
    { label: "No-smash boundary", notes: noSmash },
    { label: "Movement source boundaries", notes: movementBoundaries },
    { label: "Candidate inventory boundary", notes: candidateInventory }
  ].filter((group) => group.notes.length > 0);
}

function formatInteger(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatOptionalCount(value: number | undefined): string {
  return value === undefined ? "unavailable" : formatInteger(value);
}

function formatCountStatus(status: ProvenanceCountStatus): string {
  if (status.availability === "unavailable_in_runtime") {
    return "unavailable in runtime dataset";
  }

  return status.count === undefined ? "available" : formatInteger(status.count);
}

function formatPromotedSourceSummary(status: ProvenanceCountStatus): string {
  if (status.availability === "unavailable_in_runtime") {
    return "unavailable";
  }

  return status.count === undefined
    ? "available"
    : `${formatInteger(status.count)} promoted`;
}

function formatCounts(counts: Record<string, number> | undefined): string {
  if (counts === undefined) {
    return "unavailable";
  }

  const entries = Object.entries(counts);
  if (entries.length === 0) {
    return "0";
  }

  return entries
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}: ${formatInteger(value)}`)
    .join(", ");
}

function formatAvailabilityStatus(
  availability: "available" | "unavailable_in_runtime",
  count: number | undefined
): string {
  if (availability === "unavailable_in_runtime") {
    return "Unavailable in runtime dataset";
  }

  return count === undefined ? "Available" : `Available (${formatInteger(count)})`;
}
