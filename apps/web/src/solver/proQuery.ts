import {
  scalarMetricIds,
  type DirectionKey,
  type ScalarMetricId,
  type SingleSlotHardConstraint,
  type SingleSlotNumericSource,
  type SingleSlotQuery,
  type SingleSlotSoftObjective
} from "@senscope/domain";
import type { SimplifiedQueryPreset } from "./presets";

type ResolvedOutcomeConstraint = Extract<
  SingleSlotHardConstraint,
  { kind: "resolved_outcome" }
>;

export const directionKeys = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
export const effectiveFieldIds = [
  "effective_x",
  "effective_y",
  "angle_value",
  "radius_value"
] as const;
export const numericSourceKinds = ["effective_field", "scalar_metric"] as const;
export const objectiveGoals = ["MAXIMIZE", "MINIMIZE", "TARGET"] as const;

export type EffectiveFieldId = (typeof effectiveFieldIds)[number];
export type NumericSourceKind = (typeof numericSourceKinds)[number];
export type ObjectiveGoal = (typeof objectiveGoals)[number];

export type NumericRangeState = {
  min: string;
  max: string;
};

export type ExactRawCoordState = {
  rawX: string;
  rawY: string;
};

export type ProHardConstraintState = {
  exactRawCoord: ExactRawCoordState;
  rawRanges: Record<"raw_x" | "raw_y", NumericRangeState>;
  effectiveRanges: Record<EffectiveFieldId, NumericRangeState>;
  scalarMetricRanges: Record<ScalarMetricId, NumericRangeState>;
  resolvedOutcome: {
    enabled: boolean;
    mapVariantId: string;
    outcomeLabel: string;
    operator: "EQUALS" | "NOT_EQUALS";
  };
  additionalResolvedOutcomes: readonly ResolvedOutcomeConstraint[];
};

export type ProObjectiveState = {
  id: string;
  enabled: boolean;
  goal: ObjectiveGoal;
  sourceKind: NumericSourceKind;
  effectiveField: EffectiveFieldId;
  scalarMetricId: ScalarMetricId;
  weight: string;
  targetValue: string;
};

export type ProQueryState = {
  targetDirection: DirectionKey;
  hardConstraints: ProHardConstraintState;
  objectives: ProObjectiveState[];
};

export type ProQueryBuildResult =
  | {
      status: "success";
      query: SingleSlotQuery;
      summary: ProQuerySummary;
    }
  | {
      status: "error";
      errors: string[];
      summary: ProQuerySummary;
    };

export type ProQuerySummary = {
  targetDirection: DirectionKey;
  hardConstraintLabels: string[];
  softObjectiveLabels: string[];
};

type ParsedRange = {
  min?: number | undefined;
  max?: number | undefined;
};

const scalarMetricRangeEntries = Object.fromEntries(
  scalarMetricIds.map((metricId) => [metricId, emptyRange()])
) as Record<ScalarMetricId, NumericRangeState>;

export function createDefaultProQueryState(): ProQueryState {
  return {
    targetDirection: 6,
    hardConstraints: {
      exactRawCoord: {
        rawX: "",
        rawY: ""
      },
      rawRanges: {
        raw_x: emptyRange(),
        raw_y: emptyRange()
      },
      effectiveRanges: {
        effective_x: emptyRange(),
        effective_y: emptyRange(),
        angle_value: emptyRange(),
        radius_value: emptyRange()
      },
      scalarMetricRanges: cloneScalarMetricRanges(scalarMetricRangeEntries),
      resolvedOutcome: {
        enabled: false,
        mapVariantId: "",
        outcomeLabel: "",
        operator: "EQUALS"
      },
      additionalResolvedOutcomes: []
    },
    objectives: [createProObjectiveState("objective-1")]
  };
}

export function createProObjectiveState(id: string): ProObjectiveState {
  return {
    id,
    enabled: false,
    goal: "MAXIMIZE",
    sourceKind: "scalar_metric",
    effectiveField: "radius_value",
    scalarMetricId: "horizontal_component_magnitude",
    weight: "1",
    targetValue: ""
  };
}

export function allocateNextProObjectiveId(
  objectives: readonly ProObjectiveState[]
): string {
  const largestObjectiveNumber = objectives.reduce((largest, objective) => {
    const match = /^objective-(\d+)$/.exec(objective.id);
    if (match === null) {
      return largest;
    }

    const objectiveNumber = BigInt(match[1]!);
    return objectiveNumber > largest ? objectiveNumber : largest;
  }, 0n);

  return `objective-${largestObjectiveNumber + 1n}`;
}

export function buildProQueryFromState({
  datasetId,
  state
}: {
  datasetId: string;
  state: ProQueryState;
}): ProQueryBuildResult {
  const errors: string[] = [];
  const hardConstraints = buildHardConstraints(state.hardConstraints, errors);
  const softObjectives = buildSoftObjectives(state.objectives, errors);
  const summary = buildProQuerySummary({
    targetDirection: state.targetDirection,
    hardConstraints,
    softObjectives
  });

  if (errors.length > 0) {
    return {
      status: "error",
      errors,
      summary
    };
  }

  return {
    status: "success",
    query: {
      query_id: "web-pro-single-slot-query",
      dataset_id: datasetId,
      controller_family: "rectangle",
      input_source: "LEFT_STICK",
      target_direction_key: state.targetDirection,
      hard_constraints: hardConstraints,
      soft_objectives: softObjectives,
      search_space: "ALL_RAW_COORDS"
    },
    summary
  };
}

export function seedProQueryStateFromPreset(
  preset: SimplifiedQueryPreset
): ProQueryState {
  const state = createDefaultProQueryState();
  const resolvedOutcomeConstraints = preset.hardConstraints.filter(
    isResolvedOutcomeConstraint
  );

  state.targetDirection = preset.targetDirectionKey;
  for (const constraint of preset.hardConstraints.filter(
    (constraint) => !isResolvedOutcomeConstraint(constraint)
  )) {
    applyConstraintToState(state, constraint);
  }

  if (resolvedOutcomeConstraints.length > 0) {
    state.hardConstraints.resolvedOutcome = {
      enabled: true,
      mapVariantId: resolvedOutcomeConstraints[0]!.map_variant_id,
      outcomeLabel: resolvedOutcomeConstraints[0]!.outcome_label,
      operator: resolvedOutcomeConstraints[0]!.operator
    };
    state.hardConstraints.additionalResolvedOutcomes = resolvedOutcomeConstraints
      .slice(1)
      .map((constraint) => ({ ...constraint }));
  }

  state.objectives =
    preset.softObjectives.length === 0
      ? state.objectives
      : preset.softObjectives.map((objective, index) =>
          objectiveToState(objective, `objective-${index + 1}`)
        );

  return state;
}

export function applyResolvedOutcomeConstraintsToProState(args: {
  state: ProQueryState;
  targetDirection?: DirectionKey;
  constraints: readonly ResolvedOutcomeConstraint[];
}): ProQueryState {
  const nextState: ProQueryState = {
    ...args.state,
    targetDirection: args.targetDirection ?? args.state.targetDirection,
    hardConstraints: {
      ...args.state.hardConstraints,
      resolvedOutcome: {
        ...args.state.hardConstraints.resolvedOutcome
      },
      additionalResolvedOutcomes: []
    }
  };

  if (args.constraints.length === 0) {
    nextState.hardConstraints.resolvedOutcome = {
      enabled: false,
      mapVariantId: "",
      outcomeLabel: "",
      operator: "EQUALS"
    };
    return nextState;
  }

  nextState.hardConstraints.resolvedOutcome = {
    enabled: true,
    mapVariantId: args.constraints[0]!.map_variant_id,
    outcomeLabel: args.constraints[0]!.outcome_label,
    operator: args.constraints[0]!.operator
  };
  nextState.hardConstraints.additionalResolvedOutcomes = args.constraints
    .slice(1)
    .map((constraint) => ({ ...constraint }));

  return nextState;
}

export function formatMetricLabel(metricId: string): string {
  return metricId
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function formatEffectiveFieldLabel(field: EffectiveFieldId): string {
  if (field === "effective_x") {
    return "Effective X";
  }

  if (field === "effective_y") {
    return "Effective Y";
  }

  if (field === "angle_value") {
    return "Angle";
  }

  return "Radius";
}

export function formatObjectiveGoal(goal: ObjectiveGoal): string {
  if (goal === "MAXIMIZE") {
    return "Maximize";
  }

  if (goal === "MINIMIZE") {
    return "Minimize";
  }

  return "Target";
}

export function formatNumericSource(source: SingleSlotNumericSource): string {
  return source.kind === "effective_field"
    ? formatEffectiveFieldLabel(source.field)
    : formatMetricLabel(source.metric_id);
}

function buildHardConstraints(
  state: ProHardConstraintState,
  errors: string[]
): SingleSlotHardConstraint[] {
  const constraints: SingleSlotHardConstraint[] = [];
  const exactRawX = parseOptionalNumber(state.exactRawCoord.rawX, "Exact raw X", errors);
  const exactRawY = parseOptionalNumber(state.exactRawCoord.rawY, "Exact raw Y", errors);

  if (exactRawX !== undefined || exactRawY !== undefined) {
    if (exactRawX === undefined || exactRawY === undefined) {
      errors.push("Exact raw coordinate requires both X and Y.");
    } else if (!isRawByte(exactRawX) || !isRawByte(exactRawY)) {
      errors.push("Exact raw coordinate values must be whole numbers from 0 to 255.");
    } else {
      constraints.push({
        kind: "raw_coord",
        constraint_id: "pro-exact-raw-coordinate",
        label: "Exact raw coordinate",
        raw_coord: {
          raw_x: exactRawX,
          raw_y: exactRawY
        }
      });
    }
  }

  for (const axis of ["raw_x", "raw_y"] as const) {
    const range = parseOptionalRange(
      state.rawRanges[axis],
      axis === "raw_x" ? "Raw X" : "Raw Y",
      errors,
      {
        rawByte: true
      }
    );

    if (range !== undefined) {
      constraints.push({
        kind: "raw_range",
        constraint_id: `pro-${axis}-range`,
        label: axis === "raw_x" ? "Raw X range" : "Raw Y range",
        axis,
        range
      });
    }
  }

  for (const field of effectiveFieldIds) {
    const range = parseOptionalRange(
      state.effectiveRanges[field],
      formatEffectiveFieldLabel(field),
      errors
    );

    if (range !== undefined) {
      constraints.push({
        kind: "effective_range",
        constraint_id: `pro-${field}-range`,
        label: `${formatEffectiveFieldLabel(field)} range`,
        field,
        range
      });
    }
  }

  for (const metricId of scalarMetricIds) {
    const range = parseOptionalRange(
      state.scalarMetricRanges[metricId],
      formatMetricLabel(metricId),
      errors
    );

    if (range !== undefined) {
      constraints.push({
        kind: "scalar_metric_range",
        constraint_id: `pro-${metricId}-range`,
        label: `${formatMetricLabel(metricId)} range`,
        metric_id: metricId,
        range
      });
    }
  }

  if (state.resolvedOutcome.enabled) {
    if (state.resolvedOutcome.mapVariantId.trim().length === 0) {
      errors.push("Semantic outcome constraint requires a map variant.");
    }
    if (state.resolvedOutcome.outcomeLabel.trim().length === 0) {
      errors.push("Semantic outcome constraint requires an outcome label.");
    }

    if (
      state.resolvedOutcome.mapVariantId.trim().length > 0 &&
      state.resolvedOutcome.outcomeLabel.trim().length > 0
    ) {
      constraints.push({
        kind: "resolved_outcome",
        constraint_id: "pro-resolved-outcome",
        label: "Resolved outcome",
        map_variant_id: state.resolvedOutcome.mapVariantId,
        outcome_label: state.resolvedOutcome.outcomeLabel,
        operator: state.resolvedOutcome.operator
      });
    }
  }

  for (const resolvedOutcomeConstraint of state.additionalResolvedOutcomes) {
    constraints.push({
      ...resolvedOutcomeConstraint
    });
  }

  return constraints;
}

function buildSoftObjectives(
  objectives: readonly ProObjectiveState[],
  errors: string[]
): SingleSlotSoftObjective[] {
  return objectives.flatMap((objective, index): SingleSlotSoftObjective[] => {
    if (!objective.enabled) {
      return [];
    }

    const position = index + 1;
    const weight = parseRequiredPositiveNumber(
      objective.weight,
      `Objective ${position} weight`,
      errors
    );
    const source = buildObjectiveSource(objective);

    const label = `${formatObjectiveGoal(objective.goal)} ${formatNumericSource(source)}`;

    if (objective.goal === "TARGET") {
      const targetValue = parseRequiredNumber(
        objective.targetValue,
        `Objective ${position} target value`,
        errors
      );

      if (targetValue === undefined) {
        return [];
      }

      if (weight === undefined) {
        return [];
      }

      return [
        {
          goal: "TARGET",
          objective_id: `pro-objective-${position}`,
          label,
          source,
          target_value: targetValue,
          weight
        }
      ];
    }

    if (weight === undefined) {
      return [];
    }

    return [
      {
        goal: objective.goal,
        objective_id: `pro-objective-${position}`,
        label,
        source,
        weight
      }
    ];
  });
}

function buildObjectiveSource(
  objective: ProObjectiveState
): SingleSlotNumericSource {
  if (objective.sourceKind === "effective_field") {
    return {
      kind: "effective_field",
      field: objective.effectiveField
    };
  }

  return {
    kind: "scalar_metric",
    metric_id: objective.scalarMetricId
  };
}

function buildProQuerySummary({
  hardConstraints,
  softObjectives,
  targetDirection
}: {
  targetDirection: DirectionKey;
  hardConstraints: readonly SingleSlotHardConstraint[];
  softObjectives: readonly SingleSlotSoftObjective[];
}): ProQuerySummary {
  return {
    targetDirection,
    hardConstraintLabels: hardConstraints.map(formatHardConstraintSummary),
    softObjectiveLabels: softObjectives.map(formatSoftObjectiveSummary)
  };
}

function formatHardConstraintSummary(constraint: SingleSlotHardConstraint): string {
  if (constraint.kind === "raw_coord") {
    return `Raw coordinate = (${constraint.raw_coord.raw_x}, ${constraint.raw_coord.raw_y})`;
  }

  if (constraint.kind === "raw_range") {
    return `${constraint.axis} ${formatRange(constraint.range)}`;
  }

  if (constraint.kind === "effective_range") {
    return `${formatEffectiveFieldLabel(constraint.field)} ${formatRange(
      constraint.range
    )}`;
  }

  if (constraint.kind === "resolved_outcome") {
    return `${constraint.map_variant_id} ${
      constraint.operator === "EQUALS" ? "=" : "!="
    } ${constraint.outcome_label}`;
  }

  return `${formatMetricLabel(constraint.metric_id)} ${formatRange(constraint.range)}`;
}

function formatSoftObjectiveSummary(objective: SingleSlotSoftObjective): string {
  const source = formatNumericSource(objective.source);

  if (objective.goal === "TARGET") {
    return `Target ${source} = ${formatNumber(objective.target_value)} (weight ${formatNumber(
      objective.weight
    )})`;
  }

  return `${formatObjectiveGoal(objective.goal)} ${source} (weight ${formatNumber(
    objective.weight
  )})`;
}

function parseOptionalRange(
  rangeState: NumericRangeState,
  label: string,
  errors: string[],
  options: {
    rawByte?: boolean;
  } = {}
): ParsedRange | undefined {
  const min = parseOptionalNumber(rangeState.min, `${label} min`, errors);
  const max = parseOptionalNumber(rangeState.max, `${label} max`, errors);

  if (min === undefined && max === undefined) {
    return undefined;
  }

  if (min !== undefined && max !== undefined && min > max) {
    errors.push(`${label} min must be less than or equal to max.`);
  }

  if (options.rawByte === true) {
    if ((min !== undefined && !isRawByte(min)) || (max !== undefined && !isRawByte(max))) {
      errors.push(`${label} range values must be whole numbers from 0 to 255.`);
    }
  }

  return {
    ...(min === undefined ? {} : { min }),
    ...(max === undefined ? {} : { max })
  };
}

function parseOptionalNumber(
  value: string,
  label: string,
  errors: string[]
): number | undefined {
  const trimmed = value.trim();

  if (trimmed.length === 0) {
    return undefined;
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    errors.push(`${label} must be a finite number.`);
    return undefined;
  }

  return parsed;
}

function parseRequiredNumber(
  value: string,
  label: string,
  errors: string[]
): number | undefined {
  const parsed = parseOptionalNumber(value, label, errors);

  if (parsed === undefined && value.trim().length === 0) {
    errors.push(`${label} is required.`);
  }

  return parsed;
}

function parseRequiredPositiveNumber(
  value: string,
  label: string,
  errors: string[]
): number | undefined {
  const parsed = parseRequiredNumber(value, label, errors);

  if (parsed !== undefined && parsed <= 0) {
    errors.push(`${label} must be greater than 0.`);
    return undefined;
  }

  return parsed;
}

function applyConstraintToState(
  state: ProQueryState,
  constraint: SingleSlotHardConstraint
): void {
  if (constraint.kind === "raw_coord") {
    state.hardConstraints.exactRawCoord = {
      rawX: String(constraint.raw_coord.raw_x),
      rawY: String(constraint.raw_coord.raw_y)
    };
    return;
  }

  if (constraint.kind === "raw_range") {
    state.hardConstraints.rawRanges[constraint.axis] = rangeToState(
      constraint.range
    );
    return;
  }

  if (constraint.kind === "effective_range") {
    state.hardConstraints.effectiveRanges[constraint.field] = rangeToState(
      constraint.range
    );
    return;
  }

  if (constraint.kind === "resolved_outcome") {
    state.hardConstraints.resolvedOutcome = {
      enabled: true,
      mapVariantId: constraint.map_variant_id,
      outcomeLabel: constraint.outcome_label,
      operator: constraint.operator
    };
    return;
  }

  state.hardConstraints.scalarMetricRanges[constraint.metric_id] = rangeToState(
    constraint.range
  );
}

function objectiveToState(
  objective: SingleSlotSoftObjective,
  id: string
): ProObjectiveState {
  return {
    id,
    enabled: true,
    goal: objective.goal,
    sourceKind: objective.source.kind,
    effectiveField:
      objective.source.kind === "effective_field"
        ? objective.source.field
        : "radius_value",
    scalarMetricId:
      objective.source.kind === "scalar_metric"
        ? objective.source.metric_id
        : "horizontal_component_magnitude",
    weight: String(objective.weight),
    targetValue: objective.goal === "TARGET" ? String(objective.target_value) : ""
  };
}

function rangeToState(range: ParsedRange): NumericRangeState {
  return {
    min: range.min === undefined ? "" : String(range.min),
    max: range.max === undefined ? "" : String(range.max)
  };
}

function emptyRange(): NumericRangeState {
  return {
    min: "",
    max: ""
  };
}

function cloneScalarMetricRanges(
  source: Record<ScalarMetricId, NumericRangeState>
): Record<ScalarMetricId, NumericRangeState> {
  return Object.fromEntries(
    scalarMetricIds.map((metricId) => [metricId, { ...source[metricId] }])
  ) as Record<ScalarMetricId, NumericRangeState>;
}

function isRawByte(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= 255;
}

function isResolvedOutcomeConstraint(
  constraint: SingleSlotHardConstraint
): constraint is ResolvedOutcomeConstraint {
  return constraint.kind === "resolved_outcome";
}

function formatRange(range: ParsedRange): string {
  if (range.min !== undefined && range.max !== undefined) {
    return `${formatNumber(range.min)} to ${formatNumber(range.max)}`;
  }

  if (range.min !== undefined) {
    return `>= ${formatNumber(range.min)}`;
  }

  return `<= ${formatNumber(range.max ?? 0)}`;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 3
  }).format(value);
}
