import { useId } from "react";
import type { IndexedDataset } from "@senscope/dataset";
import type { DirectionKey, SingleSlotHardConstraint, SingleSlotQuery, SingleSlotSoftObjective } from "@senscope/domain";
import type { DesignChoice } from "./DesignTaxonomyPicker";
import { VisibleChoices } from "./VisibleChoices";

const metrics = [
  ["x", "Horizontal (X)"],
  ["y", "Vertical (Y)"],
  ["angle", "Angle"],
  ["magnitude", "Magnitude"],
] as const;
const operations = [["MAXIMIZE", "Maximize"], ["MINIMIZE", "Minimize"], ["range", "Within a range"]] as const;
type Metric = typeof metrics[number][0];
type Operation = typeof operations[number][0];

export type NumericGoalDraft = {
  metric: Metric;
  operation: Operation;
  absolute: boolean;
  min: string;
  max: string;
};
export const initialNumericGoal: NumericGoalDraft = {
  metric: "x", operation: "MAXIMIZE", absolute: false, min: "", max: "",
};
export const numericTargetChoice: DesignChoice = {
  id: "numeric-target", path: ["Numeric targets"], label: "Numeric targets", immediate: true,
};

function isComponent(metric: Metric) {
  return metric === "x" || metric === "y";
}

export function numericGoalRange(draft: NumericGoalDraft) {
  if (draft.operation !== "range" || !draft.min.trim() || !draft.max.trim()) return undefined;
  const min = Number(draft.min);
  const max = Number(draft.max);
  return Number.isFinite(min) && Number.isFinite(max) && min <= max ? { min, max } : undefined;
}

export function numericMetricName(draft: NumericGoalDraft) {
  const name = { x: "Effective X", y: "Effective Y", angle: "Angle", magnitude: "Magnitude" }[draft.metric];
  return draft.absolute && isComponent(draft.metric) ? `|${name}|` : name;
}

export function numericGoalLabel(draft: NumericGoalDraft) {
  const name = numericMetricName(draft);
  const range = numericGoalRange(draft);
  const unit = draft.metric === "angle" ? "°" : "";
  if (range) return `${name} ${range.min}${unit} to ${range.max}${unit}`;
  return `${draft.operation === "MAXIMIZE" ? "Maximize" : "Minimize"} ${name.toLowerCase()}`;
}

export function leftNumericValue(draft: NumericGoalDraft, dataset: IndexedDataset, outputId: string) {
  const source = metricSource(draft);
  return source.kind === "effective_field"
    ? dataset.getEffectiveOutput(outputId)?.[source.field]
    : dataset.getScalarMetric(outputId, source.metric_id)?.value;
}

export function formatNumericValue(draft: Pick<NumericGoalDraft, "metric">, value: number) {
  return value.toLocaleString(undefined, { maximumFractionDigits: 3 }) + (draft.metric === "angle" ? "°" : "");
}

function metricSource(draft: NumericGoalDraft): SingleSlotSoftObjective["source"] {
  switch (draft.metric) {
    case "x": return draft.absolute
      ? { kind: "scalar_metric", metric_id: "horizontal_component_magnitude" }
      : { kind: "effective_field", field: "effective_x" };
    case "y": return draft.absolute
      ? { kind: "scalar_metric", metric_id: "vertical_component_magnitude" }
      : { kind: "effective_field", field: "effective_y" };
    case "angle": return { kind: "scalar_metric", metric_id: "angle_from_horizontal_deg" };
    case "magnitude": return { kind: "scalar_metric", metric_id: "capped_l2_output_magnitude" };
  }
}

export function numericGoalQuery(draft: NumericGoalDraft, id: string, datasetId: string, direction: DirectionKey): SingleSlotQuery {
  const source = metricSource(draft);
  const label = numericGoalLabel(draft);
  const hard_constraints: SingleSlotHardConstraint[] = [];
  const soft_objectives: SingleSlotSoftObjective[] = [];
  if (draft.operation === "range") {
    const range = numericGoalRange(draft);
    if (!range) throw new Error("Enter a valid numeric range.");
    hard_constraints.push(source.kind === "effective_field"
      ? { kind: "effective_range", constraint_id: id, label, field: source.field, range }
      : { kind: "scalar_metric_range", constraint_id: id, label, metric_id: source.metric_id, range });
  } else {
    soft_objectives.push({ objective_id: id, label, goal: draft.operation, source, weight: 1 });
  }
  return {
    query_id: id, dataset_id: datasetId, controller_family: "rectangle", input_source: "LEFT_STICK",
    target_direction_key: direction, search_space: "ALL_RAW_COORDS", hard_constraints, soft_objectives,
  };
}

// Right-stick coordinates use the selected setting's measured conversion.
// Evaluate the same general metrics the left-stick dataset stores.
export function rightNumericValue(draft: Pick<NumericGoalDraft, "metric"> & { absolute?: boolean }, x: number, y: number) {
  switch (draft.metric) {
    case "x": return draft.absolute ? Math.abs(x) : x;
    case "y": return draft.absolute ? Math.abs(y) : y;
    case "angle": return Math.atan2(y, Math.abs(x)) * 180 / Math.PI;
    case "magnitude": return Math.min(120, Math.hypot(x, y));
  }
}

export function NumericDesignGoal({ label, draft, rankingAvailable, onChange }: {
  label: string;
  draft: NumericGoalDraft;
  rankingAvailable: boolean;
  onChange: (draft: NumericGoalDraft) => void;
}) {
  const errorId = useId();
  const invalid = draft.operation === "range" && !numericGoalRange(draft);
  function set<K extends keyof NumericGoalDraft>(key: K, value: NumericGoalDraft[K]) {
    onChange({ ...draft, [key]: value });
  }
  return <section className="design-numeric-goal" aria-label={`${label} numeric target`}>
    <VisibleChoices label="Measure" value={draft.metric} options={metrics} onChange={metric => set("metric", metric)} />
    <VisibleChoices label="Find" value={draft.operation}
      options={operations.map(([id, name]) => [id, name, !rankingAvailable && id !== "range"] as const)}
      onChange={operation => set("operation", operation)} />
    {isComponent(draft.metric) && <label className="design-numeric-check">
      <input type="checkbox" checked={draft.absolute} onChange={event => set("absolute", event.currentTarget.checked)} />
      Use absolute value
    </label>}
    {draft.operation === "range" && <div className="design-numeric-range">
      <label>Lower bound{draft.metric === "angle" ? " (°)" : ""}
        <input type="number" step="any" value={draft.min} aria-invalid={invalid} aria-describedby={invalid ? errorId : undefined}
          onChange={event => set("min", event.currentTarget.value)} />
      </label>
      <label>Upper bound{draft.metric === "angle" ? " (°)" : ""}
        <input type="number" step="any" value={draft.max} aria-invalid={invalid} aria-describedby={invalid ? errorId : undefined}
          onChange={event => set("max", event.currentTarget.value)} />
      </label>
    </div>}
    {invalid && <p id={errorId} className="design-caption">{draft.min && draft.max
      ? "The lower bound must be at or below the upper bound."
      : "Enter both bounds. The endpoints are included."}</p>}
    {!rankingAvailable && <p className="design-caption">Another target already ranks the matches. This target can add a range.</p>}
    {draft.metric === "angle" && <p className="design-caption">Degrees from horizontal. Down is negative, up is positive. Left and right use the same angle.</p>}
    {draft.metric === "magnitude" && <p className="design-caption">Effective stick length, capped at 120.</p>}
    {draft.operation !== "range" && <p className="design-caption">Ranks the matching coordinates.</p>}
  </section>;
}
