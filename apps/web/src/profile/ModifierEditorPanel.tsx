import {
  useEffect,
  useMemo,
  useState,
  type ReactElement
} from "react";
import type { IndexedDataset } from "@senscope/dataset";
import type { DirectionKey, Profile, RawCoord } from "@senscope/domain";
import {
  buildDirectionPairViewModel,
  buildModifierEditorViewModel,
  directionGridRows,
  parseManualRawAssignment,
  type ModifierDirectionCellViewModel
} from ".";
import { ModifierManagerPanel } from "./ModifierManagerPanel";
import type { MaterialActionControls } from "./materialAction";

type ModifierEditorPanelProps = {
  dataset: IndexedDataset;
  profile: Profile;
  activeModifierId: string;
  selectedDirectionKey: DirectionKey;
  onActiveModifierChange: (modifierId: string) => void;
  onModifierCreate: () => void;
  onModifierRename: (label: string) => void;
  onModifierDuplicate: () => void;
  onModifierDelete: () => void;
  materialActionControls: MaterialActionControls;
  onSelectedDirectionChange: (directionKey: DirectionKey) => void;
  onApplyManualAssignment: (assignment: {
    directionKey: DirectionKey;
    rawCoord: RawCoord;
  }) => void;
  onClearAssignment: (directionKey: DirectionKey) => void;
  onSymmetryAction: (action: "mirror" | "copy" | "swap") => void;
};

export function ModifierEditorPanel({
  activeModifierId,
  dataset,
  onActiveModifierChange,
  onApplyManualAssignment,
  onClearAssignment,
  onModifierCreate,
  onModifierDelete,
  materialActionControls,
  onModifierDuplicate,
  onModifierRename,
  onSelectedDirectionChange,
  onSymmetryAction,
  profile,
  selectedDirectionKey
}: ModifierEditorPanelProps): ReactElement {
  const [manualRawX, setManualRawX] = useState("");
  const [manualRawY, setManualRawY] = useState("");
  const [manualError, setManualError] = useState<string | undefined>();
  const viewModel = useMemo(
    () => buildModifierEditorViewModel(profile, dataset, activeModifierId),
    [activeModifierId, dataset, profile]
  );
  const selectedCell =
    viewModel.cells.find((cell) => cell.directionKey === selectedDirectionKey) ??
    viewModel.cells[0]!;
  const pairViewModel = useMemo(
    () =>
      buildDirectionPairViewModel({
        dataset,
        directionKey: selectedCell.directionKey,
        profile,
        modifierId: viewModel.modifierId
      }),
    [dataset, profile, selectedCell.directionKey, viewModel.modifierId]
  );

  useEffect(() => {
    setManualRawX(
      selectedCell.rawCoord === undefined ? "" : String(selectedCell.rawCoord.raw_x)
    );
    setManualRawY(
      selectedCell.rawCoord === undefined ? "" : String(selectedCell.rawCoord.raw_y)
    );
    setManualError(undefined);
  }, [viewModel.modifierId, selectedCell.directionKey, selectedCell.rawCoord]);

  function applyManualAssignment(): void {
    const result = parseManualRawAssignment({
      rawX: manualRawX,
      rawY: manualRawY
    });

    if (result.status === "error") {
      setManualError(result.message);
      return;
    }

    setManualError(undefined);
    onApplyManualAssignment({
      directionKey: selectedCell.directionKey,
      rawCoord: result.rawCoord
    });
  }

  return (
    <section className="panel modifier-editor-panel" aria-labelledby="modifier-editor-title">
      <div className="panel-heading compact-heading">
        <div>
          <p className="section-label">Profile workspace</p>
          <h2 id="modifier-editor-title">Edit {viewModel.modifierLabel}</h2>
          <p className="editor-support-text">
            Save raw controller coordinates into the neutral Profile JSON. Effective
            output details below are dataset-derived review facts.
          </p>
        </div>
        <span className="editor-selection-pill">
          Selected {selectedCell.shortLabel} - {selectedCell.label}
        </span>
      </div>

      <div
        className={
          viewModel.compatibility.status === "compatible"
            ? "profile-status profile-status-ready"
            : "profile-status profile-status-warning"
        }
        role={viewModel.compatibility.status === "compatible" ? "status" : "alert"}
      >
        {viewModel.compatibility.message}
      </div>

      <ModifierManagerPanel
        activeModifierId={activeModifierId}
        dataset={dataset}
        profile={profile}
        onActiveModifierChange={onActiveModifierChange}
        onModifierCreate={onModifierCreate}
        onModifierRename={onModifierRename}
        onModifierDuplicate={onModifierDuplicate}
        onModifierDelete={onModifierDelete}
        materialActionControls={materialActionControls}
      />

      <div className="modifier-editor-layout">
        <DirectionGrid
          cells={viewModel.cells}
          selectedDirectionKey={selectedDirectionKey}
          onSelectedDirectionChange={onSelectedDirectionChange}
        />

        <section className="direction-detail" aria-label="Selected direction details">
          <div className="direction-detail-heading">
            <div>
              <p className="section-label">Selected direction</p>
              <h3>
                {selectedCell.shortLabel} - {selectedCell.label}
              </h3>
            </div>
            <span
              className={
                selectedCell.assigned
                  ? "direction-state direction-state-assigned"
                  : "direction-state"
              }
            >
              {selectedCell.assigned ? "Assigned" : "Unassigned"}
            </span>
          </div>

          <p className="direction-domain-note">
            {selectedCell.directionKey === 5
              ? "Neutral is a normal 9-way profile slot. It stores raw coordinates and has no horizontal mirror pair."
              : "This direction stores its own raw coordinate. Pair tools only copy, swap, or mirror supported horizontal pairs."}
          </p>

          <div className="direction-detail-grid" aria-label="Raw storage and dataset-derived details">
            <DetailItem label="Saved raw coordinate" value={selectedCell.rawCoordLabel} />
            <DetailItem label="Dataset output_id" value={selectedCell.outputId} />
            <DetailItem label="Effective output x/y" value={selectedCell.effectiveXY} />
            <DetailItem label="Angle" value={selectedCell.angle} />
            <DetailItem label="Radius" value={selectedCell.radius} />
          </div>

          <div className="direction-scalar-list" aria-label="Selected scalar metrics">
            {selectedCell.scalarMetrics.map((metric) => (
              <DetailItem
                key={metric.metricId}
                label={metric.label}
                value={metric.value}
              />
            ))}
          </div>

          {selectedCell.note === undefined ? null : (
            <div className="profile-status profile-status-warning" role="status">
              {selectedCell.note}
            </div>
          )}

          <section
            className="symmetry-controls"
            aria-label="Direction pair actions"
          >
            <div className="symmetry-heading">
              <div>
                <p className="section-label">Direction pair</p>
                <h4>{pairViewModel.pairedLabel}</h4>
              </div>
              <span className="direction-state">
                {pairViewModel.pairedDirectionKey === undefined
                  ? "Neutral only"
                  : pairViewModel.pairedAssigned
                    ? "Pair assigned"
                    : "Pair empty"}
              </span>
            </div>

            <div className="symmetry-preview" aria-label="Mirror preview">
              <DetailItem
                label="Mirror preview"
                value={
                  pairViewModel.mirrorPreviewRawCoord === undefined
                    ? pairViewModel.mirrorUnavailableReason ?? "Unavailable"
                    : formatRawCoord(pairViewModel.mirrorPreviewRawCoord)
                }
              />
              <DetailItem
                label="Copy source"
                value={
                  pairViewModel.sourceAssigned
                    ? selectedCell.rawCoordLabel
                    : pairViewModel.copyUnavailableReason ?? "Unavailable"
                }
              />
            </div>

            <div className="symmetry-action-row">
              <button
                className="retry-button"
                type="button"
                disabled={!pairViewModel.mirrorAvailable}
                title={pairViewModel.mirrorUnavailableReason}
                onClick={() => onSymmetryAction("mirror")}
              >
                Mirror to pair
              </button>
              <button
                className="quiet-button"
                type="button"
                disabled={!pairViewModel.copyAvailable}
                title={pairViewModel.copyUnavailableReason}
                onClick={() => onSymmetryAction("copy")}
              >
                Copy to pair
              </button>
              <button
                className="quiet-button"
                type="button"
                disabled={!pairViewModel.swapAvailable}
                title={pairViewModel.swapUnavailableReason}
                onClick={() => onSymmetryAction("swap")}
              >
                Swap pair
              </button>
            </div>

            {pairViewModel.mirrorUnavailableReason === undefined ? null : (
              <div className="symmetry-note" role="status">
                {pairViewModel.mirrorUnavailableReason}
              </div>
            )}
          </section>

          <div
            className="manual-assignment-controls"
            aria-label="Manual raw coordinate assignment"
          >
            <label>
              <span>Raw X stored in profile</span>
              <input
                aria-label="Manual raw X"
                inputMode="numeric"
                value={manualRawX}
                onChange={(event) => setManualRawX(event.target.value)}
              />
            </label>
            <label>
              <span>Raw Y stored in profile</span>
              <input
                aria-label="Manual raw Y"
                inputMode="numeric"
                value={manualRawY}
                onChange={(event) => setManualRawY(event.target.value)}
              />
            </label>
            <button
              className="retry-button"
              type="button"
              onClick={applyManualAssignment}
            >
              Apply raw coordinate
            </button>
            <button
              className="quiet-button"
              type="button"
              disabled={!selectedCell.assigned}
              onClick={() => {
                setManualError(undefined);
                onClearAssignment(selectedCell.directionKey);
              }}
            >
              Clear assignment
            </button>
          </div>

          {manualError === undefined ? null : (
            <div className="solver-error" role="alert">
              {manualError}
            </div>
          )}
        </section>
      </div>
    </section>
  );
}

function formatRawCoord(rawCoord: RawCoord): string {
  return `(${rawCoord.raw_x}, ${rawCoord.raw_y})`;
}

function DirectionGrid({
  cells,
  onSelectedDirectionChange,
  selectedDirectionKey
}: {
  cells: readonly ModifierDirectionCellViewModel[];
  selectedDirectionKey: DirectionKey;
  onSelectedDirectionChange: (directionKey: DirectionKey) => void;
}): ReactElement {
  return (
    <section
      className="direction-grid-panel"
      aria-labelledby="direction-grid-title"
      data-testid="modifier-direction-grid"
    >
      <div className="direction-grid-heading">
        <div>
          <p className="section-label">9-way direction table</p>
          <h3 id="direction-grid-title">Raw coordinate slots</h3>
        </div>
        <span className="direction-grid-note">5 is Neutral</span>
      </div>
      <div className="direction-grid" aria-label="Modifier directions">
        {directionGridRows.flatMap((row) =>
          row.map((directionKey) => {
            const cell = cells.find(
              (candidateCell) => candidateCell.directionKey === directionKey
            )!;
            const isSelected = cell.directionKey === selectedDirectionKey;

            return (
              <button
                key={cell.id}
                className={
                  isSelected
                    ? "direction-cell direction-cell-selected"
                    : "direction-cell"
                }
                type="button"
                aria-label={`${cell.shortLabel} ${cell.label} ${
                  cell.assigned ? cell.rawCoordLabel : "Unassigned"
                } raw coordinate slot`}
                aria-pressed={isSelected}
                onClick={() => onSelectedDirectionChange(cell.directionKey)}
              >
                <span className="direction-key">{cell.shortLabel}</span>
                <span className="direction-name">{cell.label}</span>
                <span
                  className={
                    cell.assigned
                      ? "direction-cell-state direction-cell-state-assigned"
                      : "direction-cell-state"
                  }
                >
                  {cell.assigned ? cell.rawCoordLabel : "Unassigned"}
                </span>
                <span className="direction-cell-summary">{cell.summary}</span>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}

function DetailItem({
  label,
  value
}: {
  label: string;
  value: string;
}): ReactElement {
  return (
    <div className="direction-detail-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
