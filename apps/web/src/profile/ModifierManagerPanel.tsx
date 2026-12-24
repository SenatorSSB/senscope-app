import { useEffect, useMemo, useState, type ReactElement } from "react";
import type { IndexedDataset } from "@senscope/dataset";
import type { Profile } from "@senscope/domain";
import { buildModifierListViewModel } from ".";
import { isPendingMaterialAction, type MaterialActionControls } from "./materialAction";

type ModifierManagerPanelProps = {
  dataset: IndexedDataset;
  profile: Profile;
  activeModifierId: string;
  onActiveModifierChange: (modifierId: string) => void;
  onModifierCreate: () => void;
  onModifierRename: (label: string) => void;
  onModifierDuplicate: () => void;
  onModifierDelete: () => void;
  materialActionControls: MaterialActionControls;
};

export function ModifierManagerPanel({
  activeModifierId,
  dataset,
  onActiveModifierChange,
  onModifierCreate,
  onModifierDelete,
  materialActionControls,
  onModifierDuplicate,
  onModifierRename,
  profile
}: ModifierManagerPanelProps): ReactElement {
  const viewModel = useMemo(
    () => buildModifierListViewModel(profile, dataset, activeModifierId),
    [activeModifierId, dataset, profile]
  );
  const activeModifier = viewModel.modifiers.find(
    (modifier) => modifier.modifierId === viewModel.activeModifierId
  );
  const [renameLabel, setRenameLabel] = useState(activeModifier?.label ?? "");

  useEffect(() => {
    setRenameLabel(activeModifier?.label ?? "");
  }, [activeModifier?.label, activeModifier?.modifierId]);

  return (
    <section className="modifier-manager" aria-labelledby="modifier-manager-title">
      <div className="modifier-manager-heading">
        <div>
          <p className="section-label">Profile modifiers</p>
          <h3 id="modifier-manager-title">Modifier assignments</h3>
        </div>
        <button className="retry-button" type="button" onClick={onModifierCreate}>
          Add modifier
        </button>
      </div>

      <div className="modifier-list" aria-label="Profile modifier assignments">
        {viewModel.modifiers.map((modifier) => (
          <button
            className={
              modifier.active
                ? "modifier-list-item modifier-list-item-active"
                : "modifier-list-item"
            }
            key={modifier.modifierId}
            type="button"
            aria-pressed={modifier.active}
            onClick={() => onActiveModifierChange(modifier.modifierId)}
          >
            <span>
              <strong>{modifier.label}</strong>
              <small>{modifier.detail}</small>
            </span>
            <span>{modifier.assignmentSummary}</span>
          </button>
        ))}
      </div>

      <div className="modifier-manager-actions">
        <label>
          <span>Active modifier label</span>
          <input
            aria-label="Active modifier name"
            value={renameLabel}
            onChange={(event) => setRenameLabel(event.target.value)}
          />
        </label>
        <button
          className="quiet-button"
          type="button"
          onClick={() => onModifierRename(renameLabel)}
        >
          Rename active
        </button>
        <button
          className="quiet-button"
          type="button"
          onClick={onModifierDuplicate}
        >
          Duplicate active
        </button>
        <button
          id="delete-active-modifier"
          className="quiet-button danger-button"
          type="button"
          disabled={viewModel.modifiers.length <= 1}
          title={
            viewModel.modifiers.length <= 1
              ? "The last modifier cannot be deleted."
              : undefined
          }
          onClick={onModifierDelete}
        >
          Delete active
        </button>
        {isPendingMaterialAction(
          materialActionControls.pendingAction,
          "delete-modifier",
          viewModel.activeModifierId
        ) ? (
          <div className="material-action-confirmation" role="group" aria-label="Confirm modifier deletion">
            <span>Delete {activeModifier?.label}?</span>
            <button id="material-action-confirm" type="button" className="danger-button" onClick={materialActionControls.confirmAction}>Confirm</button>
            <button type="button" className="quiet-button" onClick={materialActionControls.cancelAction}>Cancel</button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
