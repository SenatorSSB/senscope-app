import { useMemo, useState, type ReactElement, type ReactNode } from "react";
import type { RawCoord } from "@senscope/domain";
import { buildAdvancedInspectionViewModel } from "./inspectionViewModel";
import type {
  AdvancedInspectionViewModel,
  ComparisonItemViewModel,
  InspectionContext,
  QueryFitViewModel,
  SemanticOutcomeMatrixRowViewModel
} from "./types";

type InspectionPanelProps = InspectionContext & {
  lockedSelection: InspectionContext["selection"];
  onClearLockedSelection: () => void;
  onLockRawSelection: (rawCoord: RawCoord) => void;
  onShowSemanticMap: (mapVariantId: string) => void;
  onFilterSemanticOutcome: (mapVariantId: string, outcomeLabel: string) => void;
  onSelectProfileTarget: (target: {
    modifierId: string;
    directionKey: InspectionContext["selectedDirectionKey"];
  }) => void;
  onLockActiveCandidate: (rawCoord: RawCoord) => void;
};

const initialRawSourceLimit = 8;

export function InspectionPanel({
  dataset,
  lockedSelection,
  onClearLockedSelection,
  onFilterSemanticOutcome,
  onLockActiveCandidate,
  onLockRawSelection,
  onSelectProfileTarget,
  onShowSemanticMap,
  activeModifierId,
  profile,
  selectedDirectionKey,
  selection,
  semanticOverlay,
  solverSnapshot
}: InspectionPanelProps): ReactElement {
  const [showAllRawSources, setShowAllRawSources] = useState(false);
  const [rawLookupX, setRawLookupX] = useState("");
  const [rawLookupY, setRawLookupY] = useState("");
  const [rawLookupStatus, setRawLookupStatus] = useState("");
  const viewModel = useMemo(
    () =>
      buildAdvancedInspectionViewModel({
        dataset,
        activeModifierId,
        profile,
        selectedDirectionKey,
        selection,
        semanticOverlay,
        solverSnapshot
      }),
    [
      activeModifierId,
      dataset,
      profile,
      selectedDirectionKey,
      selection,
      semanticOverlay,
      solverSnapshot
    ]
  );
  const hasSelectedCoordinate = viewModel.selection.status === "selected";

  return (
    <section
      className="panel inspection-panel"
      aria-labelledby="inspection-title"
    >
      <div className="panel-heading compact-heading">
        <div>
          <p className="section-label">Advanced inspection</p>
          <h2 id="inspection-title">
            {lockedSelection === undefined ? "Hover preview" : "Locked selection"}
          </h2>
        </div>
        {lockedSelection === undefined ? null : (
          <button
            className="quiet-button"
            type="button"
            onClick={onClearLockedSelection}
          >
            Clear
          </button>
        )}
      </div>

      <form
        className="inspection-raw-lookup"
        aria-label="Raw coordinate lookup"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const rawX = parseRawLookupByte(rawLookupX);
          const rawY = parseRawLookupByte(rawLookupY);

          if (rawX === undefined || rawY === undefined) {
            setRawLookupStatus("Enter whole-number raw bytes from 0 to 255.");
            return;
          }

          onLockRawSelection({ raw_x: rawX, raw_y: rawY });
          setRawLookupStatus(`Inspecting raw coordinate (${rawX}, ${rawY}).`);
        }}
      >
        <div className="inspection-raw-lookup-fields">
          <label>
            Raw X
            <input
              aria-describedby="raw-coordinate-lookup-help"
              inputMode="numeric"
              min={0}
              max={255}
              name="raw-x"
              onChange={(event) => setRawLookupX(event.target.value)}
              step={1}
              type="number"
              value={rawLookupX}
            />
          </label>
          <label>
            Raw Y
            <input
              aria-describedby="raw-coordinate-lookup-help"
              inputMode="numeric"
              min={0}
              max={255}
              name="raw-y"
              onChange={(event) => setRawLookupY(event.target.value)}
              step={1}
              type="number"
              value={rawLookupY}
            />
          </label>
          <button className="quiet-button" type="submit">
            Inspect coordinate
          </button>
        </div>
        <p id="raw-coordinate-lookup-help" className="inspection-note">
          Enter raw byte values from 0 to 255.
        </p>
        <div className="inspection-raw-lookup-status" aria-atomic="true" aria-live="polite" role="status">
          {rawLookupStatus}
        </div>
      </form>

      <SelectionSummary viewModel={viewModel} />
      <SemanticMatrix
        rows={viewModel.semanticMatrix.rows}
        onFilterSemanticOutcome={onFilterSemanticOutcome}
        onShowSemanticMap={onShowSemanticMap}
      />
      {hasSelectedCoordinate ? (
        <>
          <CoordinateFormats viewModel={viewModel} />
          <EffectiveEquivalence
            viewModel={viewModel}
            showAllRawSources={showAllRawSources}
            onShowAllRawSources={() => setShowAllRawSources(true)}
            onLockRawSelection={onLockRawSelection}
          />
          <QueryFit viewModel={viewModel.queryFit} />
          <ProfileImpact
            viewModel={viewModel}
            onSelectProfileTarget={onSelectProfileTarget}
          />
          <CandidateComparison
            viewModel={viewModel}
            onLockActiveCandidate={onLockActiveCandidate}
          />
        </>
      ) : (
        <p className="inspection-empty-state">
          Hover or click a raw/effective coordinate to inspect mappings, semantic
          outcomes, query fit, and profile impact.
        </p>
      )}
    </section>
  );
}

function parseRawLookupByte(value: string): number | undefined {
  if (!/^\d+$/.test(value)) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= 255
    ? parsed
    : undefined;
}

function SelectionSummary({
  viewModel
}: {
  viewModel: AdvancedInspectionViewModel;
}): ReactElement {
  return (
    <InspectionSection title="Selection summary">
      {viewModel.selection.status === "empty" ? (
        <div className="inspection-summary">
          <strong>{viewModel.selection.title}</strong>
          <span>{viewModel.selection.subtitle}</span>
        </div>
      ) : (
        <div className="inspection-summary">
          <strong>{viewModel.selection.title}</strong>
          <span>{viewModel.selection.subtitle}</span>
        </div>
      )}
      {viewModel.selection.status !== "selected" ? null : (
        <p className="inspection-note">
          {viewModel.selection.selectionKind === "raw"
            ? "Raw coordinate selection is the direct inspection subject. Effective output, output_id, and semantic rows below are dataset/runtime facts for that raw coordinate."
            : "This selection starts from a dataset output_id/effective output. Choose one equivalent raw coordinate below when you need raw-specific solver fit or profile assignment review."}
        </p>
      )}
    </InspectionSection>
  );
}

function CoordinateFormats({
  viewModel
}: {
  viewModel: AdvancedInspectionViewModel;
}): ReactElement {
  const formats = viewModel.coordinateFormats;

  return (
    <InspectionSection title="Selected raw coordinate and dataset output">
      <div className="inspection-row-grid">
        <InspectionRow label="Selected raw coordinate" value={formats.rawAbsolute} />
        <InspectionRow label="Center-relative view" value={formats.centerRelative} />
        <InspectionRow label="Dataset effective X/Y" value={formats.effective} />
        <InspectionRow label="Dataset output_id" value={formats.outputId} />
        <InspectionRow
          label="Angle"
          value={`${formats.angle} (${formats.angleSource})`}
        />
        <InspectionRow
          label="Radius"
          value={`${formats.radius} (${formats.radiusSource})`}
        />
      </div>
      <p className="inspection-note">
        {formats.centerRelativeNote} Raw coordinates stay canonical storage truth; the
        effective output and output_id values above come from dataset/runtime lookups.
      </p>
      <div className="inspection-metric-list" aria-label="Scalar metrics">
        {formats.scalarMetrics.map((metric) => (
          <InspectionRow
            key={metric.metricId}
            label={metric.label}
            value={`${metric.value} · ${metric.source}`}
          />
        ))}
      </div>
    </InspectionSection>
  );
}

function EffectiveEquivalence({
  onLockRawSelection,
  onShowAllRawSources,
  showAllRawSources,
  viewModel
}: {
  viewModel: AdvancedInspectionViewModel;
  showAllRawSources: boolean;
  onShowAllRawSources: () => void;
  onLockRawSelection: (rawCoord: RawCoord) => void;
}): ReactElement {
  const equivalence = viewModel.equivalence;
  const visibleRawSources = showAllRawSources
    ? equivalence.rawSources
    : equivalence.rawSources.slice(0, initialRawSourceLimit);

  return (
    <InspectionSection title="output_id equivalence">
      <InspectionRow
        label="Shared dataset output_id"
        value={equivalence.outputId ?? "Missing"}
      />
      <InspectionRow
        label="Equivalent raw coordinate count"
        value={String(equivalence.rawSourceCount)}
      />
      <p className="inspection-note">{equivalence.summary}</p>
      <p className="inspection-note">
        output_id equivalence means these raw coordinates resolve to the same
        dataset-backed effective output. It does not mean the raw coordinates are
        identical or interchangeable in profile storage.
      </p>
      {visibleRawSources.length === 0 ? (
        <div className="state-block solver-empty">No raw sources available.</div>
      ) : (
        <div
          className="raw-source-list"
          aria-label="Equivalent raw coordinates for this output_id"
        >
          {visibleRawSources.map((rawSource) => (
            <button
              className="raw-source-button"
              key={`${rawSource.raw_x},${rawSource.raw_y}`}
              type="button"
              onClick={() => onLockRawSelection(rawSource)}
            >
              ({rawSource.raw_x}, {rawSource.raw_y})
            </button>
          ))}
        </div>
      )}
      {!showAllRawSources &&
      equivalence.rawSources.length > initialRawSourceLimit ? (
        <button className="quiet-button" type="button" onClick={onShowAllRawSources}>
          Show {equivalence.rawSources.length - initialRawSourceLimit} more
        </button>
      ) : null}
    </InspectionSection>
  );
}

function SemanticMatrix({
  onFilterSemanticOutcome,
  onShowSemanticMap,
  rows
}: {
  rows: readonly SemanticOutcomeMatrixRowViewModel[];
  onShowSemanticMap: (mapVariantId: string) => void;
  onFilterSemanticOutcome: (mapVariantId: string, outcomeLabel: string) => void;
}): ReactElement {
  return (
    <InspectionSection title="Semantic outcomes">
      {rows.length === 0 ? (
        <div className="state-block solver-empty">No semantic maps loaded.</div>
      ) : (
        <div className="semantic-matrix" aria-label="Semantic outcome matrix">
          {rows.map((row) => (
            <article className="semantic-matrix-row" key={row.mapVariantId}>
              <div className="semantic-matrix-heading">
                <strong>{row.mapLabel}</strong>
                <div className={`semantic-status semantic-status-${row.status}`}>
                  {row.status}
                </div>
              </div>
              <div className="semantic-outcome-list">
                {row.outcomeLabels.length === 0
                  ? "Missing"
                  : row.outcomeLabels.map((outcomeLabel, index) => (
                      <span className="semantic-outcome-chip" key={outcomeLabel}>
                        <span
                          className="legend-marker"
                          style={{ background: row.outcomeColors[index] }}
                          aria-hidden="true"
                        />
                        {outcomeLabel}
                      </span>
                    ))}
              </div>
              <small className="semantic-row-details">{row.mapContext}</small>
              <div className="inspection-action-row">
                <button
                  className="quiet-button"
                  type="button"
                  onClick={() => onShowSemanticMap(row.mapVariantId)}
                >
                  Show map
                </button>
                {row.canFilterSingleOutcome && row.outcomeLabels[0] !== undefined ? (
                  <button
                    className="quiet-button"
                    type="button"
                    onClick={() =>
                      onFilterSemanticOutcome(
                        row.mapVariantId,
                        row.outcomeLabels[0]!
                      )
                    }
                  >
                    Filter outcome
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </InspectionSection>
  );
}

function QueryFit({
  viewModel
}: {
  viewModel: QueryFitViewModel;
}): ReactElement {
  return (
    <InspectionSection title="Current solver fit">
      {viewModel.status === "inactive" || viewModel.status === "needs_raw" ? (
        <div className="state-block solver-empty">
          <strong>{viewModel.title}</strong>
          <span>{viewModel.message}</span>
        </div>
      ) : (
        <div className="query-fit-detail">
          <div className="inspection-summary">
            <strong>{viewModel.title}</strong>
            <span>{viewModel.subjectLabel}</span>
          </div>
          <div className="inspection-row-grid">
            <InspectionRow
              label="Feasible"
              value={viewModel.feasible ? "Yes" : "No"}
            />
            <InspectionRow
              label="Candidate output_id"
              value={viewModel.outputId ?? "Missing"}
            />
            <InspectionRow
              label="Rank"
              value={viewModel.rank === undefined ? "Not in result" : `#${viewModel.rank}`}
            />
            <InspectionRow
              label="Active candidate"
              value={viewModel.activeMatch ? "Matches active candidate" : "No"}
            />
            <InspectionRow label="Ranking score" value={viewModel.totalScore} />
          </div>
          <div className="inspection-subsection">
            <h4>Hard constraints</h4>
            {viewModel.hardConstraintRows.length === 0 ? (
              <p className="inspection-note">No hard constraints were applied.</p>
            ) : (
              viewModel.hardConstraintRows.map((row) => (
                <InspectionRow
                  key={row.id}
                  label={`${row.satisfied ? "Pass" : "Fail"} · ${row.label}`}
                  value={row.note === undefined ? row.value : `${row.value} · ${row.note}`}
                />
              ))
            )}
          </div>
          {viewModel.objectiveRows.length === 0 ? null : (
            <div className="inspection-subsection">
              <h4>Soft objectives</h4>
              {viewModel.objectiveRows.map((row) => (
                <InspectionRow
                  key={row.id}
                  label={row.label}
                  value={`${row.value} · score ${row.score}`}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </InspectionSection>
  );
}

function ProfileImpact({
  onSelectProfileTarget,
  viewModel
}: {
  viewModel: AdvancedInspectionViewModel;
  onSelectProfileTarget: (target: {
    modifierId: string;
    directionKey: InspectionContext["selectedDirectionKey"];
  }) => void;
}): ReactElement {
  const impact = viewModel.profileImpact;

  return (
    <InspectionSection title="Profile assignment impact">
      <p className="inspection-note">{impact.message}</p>
      <p className="inspection-note">
        Saving from the solver writes a raw coordinate to the selected profile slot.
        Matching effective output or semantic review facts do not rewrite profile
        storage on their own.
      </p>
      <div className="inspection-row-grid">
        <InspectionRow
          label="Selected profile slot"
          value={impact.selectedDirectionLabel}
        />
        <InspectionRow
          label="Saved raw coordinate"
          value={impact.selectedDirectionAssignment?.rawCoordLabel ?? "Unassigned"}
        />
        <InspectionRow
          label="Would replace saved raw"
          value={impact.wouldReplaceSelectedDirection ? "Yes" : "No"}
        />
        <InspectionRow
          label="Same dataset output_id"
          value={formatBooleanMaybe(impact.sameOutputAsSelectedDirection)}
        />
        <InspectionRow
          label="Same selected semantic map outcome"
          value={formatBooleanMaybe(impact.sameSelectedMapOutcomeAsSelectedDirection)}
        />
        <InspectionRow
          label="Mirror pair status"
          value={`${impact.pairLabel} · ${impact.pairState}`}
        />
      </div>
      {impact.assignmentMatches.length === 0 ? (
        <p className="inspection-note">No profile direction currently uses this raw coordinate.</p>
      ) : (
        <div className="profile-match-list" aria-label="Matching profile directions">
          {impact.assignmentMatches.map((match) => (
            <button
              className="quiet-button"
              key={`${match.modifierId}:${match.directionKey}`}
              type="button"
              onClick={() =>
                onSelectProfileTarget({
                  modifierId: match.modifierId,
                  directionKey: match.directionKey
                })
              }
            >
              {match.modifierLabel} / {match.directionLabel} uses (
              {match.rawCoord.raw_x}, {match.rawCoord.raw_y})
            </button>
          ))}
        </div>
      )}
    </InspectionSection>
  );
}

function CandidateComparison({
  onLockActiveCandidate,
  viewModel
}: {
  viewModel: AdvancedInspectionViewModel;
  onLockActiveCandidate: (rawCoord: RawCoord) => void;
}): ReactElement {
  return (
    <InspectionSection title="Selected raw vs candidate vs profile">
      {viewModel.comparison.items.length === 0 ? (
        <div className="state-block solver-empty">Nothing to compare yet.</div>
      ) : (
        <div className="comparison-grid" aria-label="Inspection comparison">
          {viewModel.comparison.items.map((item) => (
            <ComparisonItem
              item={item}
              key={item.id}
              onLockActiveCandidate={onLockActiveCandidate}
            />
          ))}
        </div>
      )}
      {viewModel.comparison.flags.length === 0 ? null : (
        <div className="comparison-flags" aria-label="Comparison flags">
          {viewModel.comparison.flags.map((flag) => (
            <span className="comparison-flag" key={flag}>
              {flag}
            </span>
          ))}
        </div>
      )}
    </InspectionSection>
  );
}

function ComparisonItem({
  item,
  onLockActiveCandidate
}: {
  item: ComparisonItemViewModel;
  onLockActiveCandidate: (rawCoord: RawCoord) => void;
}): ReactElement {
  return (
    <article className="comparison-item">
      <div className="comparison-heading">
        <strong>{item.label}</strong>
        {item.rawCoord === undefined || item.id !== "active-candidate" ? null : (
          <button
            className="quiet-button"
            type="button"
            onClick={() => onLockActiveCandidate(item.rawCoord!)}
          >
            Lock
          </button>
        )}
      </div>
      <InspectionRow label="Raw coordinate" value={item.rawCoordLabel} />
      <InspectionRow label="Dataset output_id" value={item.outputId} />
      <InspectionRow label="Dataset effective X/Y" value={item.effective} />
      <InspectionRow label="Angle" value={item.angle} />
      <InspectionRow label="Radius" value={item.radius} />
      <InspectionRow
        label="Selected semantic map outcome"
        value={item.selectedMapOutcome}
      />
      {item.solverRank === undefined ? null : (
        <InspectionRow label="Rank" value={`#${item.solverRank}`} />
      )}
      {item.solverScore === undefined ? null : (
        <InspectionRow label="Score" value={item.solverScore} />
      )}
    </article>
  );
}

function InspectionSection({
  children,
  title
}: {
  children: ReactNode;
  title: string;
}): ReactElement {
  return (
    <section className="inspection-section" aria-label={title}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function InspectionRow({
  label,
  value
}: {
  label: string;
  value: string;
}): ReactElement {
  return (
    <div className="inspection-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function formatBooleanMaybe(value: boolean | undefined): string {
  return value === undefined ? "Unavailable" : value ? "Yes" : "No";
}
