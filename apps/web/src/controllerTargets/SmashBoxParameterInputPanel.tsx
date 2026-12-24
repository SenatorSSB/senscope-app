import type { ReactElement } from "react";

type SmashBoxParameterInputPanelProps = {
  value: string;
  onValueChange: (value: string) => void;
  onLoadExample: () => void;
  onEvaluate: () => void;
};

export function SmashBoxParameterInputPanel({
  onEvaluate,
  onLoadExample,
  onValueChange,
  value
}: SmashBoxParameterInputPanelProps): ReactElement {
  return (
    <div className="smash-box-input-panel">
      <label>
        <span>Smash Box parameter JSON</span>
        <textarea
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
        />
      </label>
      <div className="smash-box-actions">
        <button className="quiet-button" type="button" onClick={onLoadExample}>
          Load example
        </button>
        <button
          className="retry-button"
          type="button"
          disabled={value.trim().length === 0}
          onClick={onEvaluate}
        >
          Evaluate
        </button>
      </div>
    </div>
  );
}
