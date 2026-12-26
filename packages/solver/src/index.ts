import type { IndexedDataset } from "@senscope/dataset";
import {
  singleSlotQuerySchema,
  type DerivedScalarMetric,
  type EffectiveOutput,
  type RawCoord,
  type ScalarMetricId,
  type SingleSlotCandidate,
  type SingleSlotConstraintResult,
  type SingleSlotHardConstraint,
  type SingleSlotNumericSource,
  type SingleSlotObjectiveResult,
  type SingleSlotQuery,
  type SingleSlotResult,
  type SingleSlotSoftObjective
} from "@senscope/domain";

export const solverPackageName = "@senscope/solver";

export type SingleSlotSolverDataset = Pick<
  IndexedDataset,
  | "datasetId"
  | "inputSource"
  | "rawToEffective"
  | "getOutputIdForRawCoord"
  | "getEffectiveOutput"
  | "getScalarMetric"
  | "getMapVariant"
  | "getResolvedOutcome"
  | "getOutcomeGroup"
>;

export class SingleSlotSolverError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SingleSlotSolverError";
  }
}

type CandidateContext = {
  rawCoord: RawCoord;
  outputId: string | undefined;
  effectiveOutput: EffectiveOutput | undefined;
};

type NumericValue =
  | {
      value: number;
      note?: string;
    }
  | {
      value: undefined;
      note: string;
    };

export function solveSingleSlotQuery(
  queryInput: SingleSlotQuery,
  dataset: SingleSlotSolverDataset
): SingleSlotResult {
  const query = singleSlotQuerySchema.parse(queryInput);

  validateQueryDatasetCompatibility(query, dataset);

  const candidates: SingleSlotCandidate[] = [];
  let candidatesEvaluated = 0;

  for (const rawCoord of enumerateCandidateRawCoords(query, dataset)) {
    candidatesEvaluated += 1;

    const candidate = evaluateCandidate(query, dataset, rawCoord);
    if (candidate.feasible) {
      candidates.push(candidate);
    }
  }

  candidates.sort(compareCandidates);

  const notes = [
    query.search_space === "ALL_RAW_COORDS"
      ? "Scanned all raw LEFT_STICK mappings."
      : "Scanned the provided candidate subset.",
    "Hard constraints were applied as mandatory feasibility filters.",
    "Soft objectives affected ranking only."
  ];

  return {
    query_id: query.query_id,
    dataset_id: query.dataset_id,
    input_source: query.input_source,
    target_direction_key: query.target_direction_key,
    candidates_evaluated: candidatesEvaluated,
    feasible_count: candidates.length,
    candidates,
    ...(candidates[0] === undefined ? {} : { best_candidate: candidates[0] }),
    explanation: {
      hard_constraints_applied: query.hard_constraints.map(
        (constraint) => constraint.constraint_id
      ),
      soft_objectives_applied: query.soft_objectives.map(
        (objective) => objective.objective_id
      ),
      notes
    }
  };
}

export function evaluateSingleSlotCandidate(
  queryInput: SingleSlotQuery,
  dataset: SingleSlotSolverDataset,
  rawCoord: RawCoord
): SingleSlotCandidate {
  const query = singleSlotQuerySchema.parse(queryInput);

  validateQueryDatasetCompatibility(query, dataset);

  return evaluateCandidate(query, dataset, rawCoord);
}

/** Reuse the finder's hard constraints for plots and other bulk coordinate inspection. */
export function createSingleSlotHardConstraintMatcher(
  queryInput: SingleSlotQuery,
  dataset: SingleSlotSolverDataset
): (rawCoord: RawCoord) => boolean {
  const query = singleSlotQuerySchema.parse(queryInput);
  validateQueryDatasetCompatibility(query, dataset);
  return (rawCoord) => {
    const context = candidateContext(dataset, rawCoord);
    return query.hard_constraints.every((constraint) =>
      evaluateHardConstraint(constraint, dataset, context).satisfied
    );
  };
}

function validateQueryDatasetCompatibility(
  query: SingleSlotQuery,
  dataset: SingleSlotSolverDataset
): void {
  if (dataset.datasetId !== query.dataset_id) {
    throw new SingleSlotSolverError(
      `query dataset_id (${query.dataset_id}) must match loaded dataset (${dataset.datasetId})`
    );
  }

  if (dataset.inputSource !== "LEFT_STICK" || query.input_source !== "LEFT_STICK") {
    throw new SingleSlotSolverError("M4 solver only supports LEFT_STICK datasets");
  }
}

function enumerateCandidateRawCoords(
  query: SingleSlotQuery,
  dataset: SingleSlotSolverDataset
): readonly RawCoord[] {
  if (query.search_space === "CANDIDATE_SUBSET") {
    return dedupeRawCoords(query.candidate_subset ?? []);
  }

  return dataset.rawToEffective.map((mapping) => ({
    raw_x: mapping.raw_x,
    raw_y: mapping.raw_y
  }));
}

function dedupeRawCoords(rawCoords: readonly RawCoord[]): RawCoord[] {
  const seen = new Set<string>();
  const deduped: RawCoord[] = [];

  for (const rawCoord of rawCoords) {
    const key = rawCoordKey(rawCoord);
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(rawCoord);
    }
  }

  return deduped;
}

function candidateContext(
  dataset: SingleSlotSolverDataset,
  rawCoord: RawCoord
): CandidateContext {
  const outputId = dataset.getOutputIdForRawCoord(rawCoord);
  const effectiveOutput =
    outputId === undefined ? undefined : dataset.getEffectiveOutput(outputId);
  return { rawCoord, outputId, effectiveOutput };
}

function evaluateCandidate(
  query: SingleSlotQuery,
  dataset: SingleSlotSolverDataset,
  rawCoord: RawCoord
): SingleSlotCandidate {
  const context = candidateContext(dataset, rawCoord);
  const {outputId} = context;
  const hardConstraintResults = query.hard_constraints.map((constraint) =>
    evaluateHardConstraint(constraint, dataset, context)
  );
  const feasible = hardConstraintResults.every((result) => result.satisfied);

  if (!feasible) {
    return {
      raw_coord: rawCoord,
      ...(outputId === undefined ? {} : { output_id: outputId }),
      feasible,
      hard_constraint_results: hardConstraintResults,
      objective_results: [],
      total_score: 0,
      notes: collectCandidateNotes(context, hardConstraintResults, [])
    };
  }

  const objectiveResults = query.soft_objectives.map((objective) =>
    evaluateSoftObjective(objective, dataset, context)
  );
  const totalScore = objectiveResults.reduce(
    (score, objective) => score + objective.score,
    0
  );

  return {
    raw_coord: rawCoord,
    ...(outputId === undefined ? {} : { output_id: outputId }),
    feasible,
    hard_constraint_results: hardConstraintResults,
    objective_results: objectiveResults,
    total_score: totalScore,
    notes: collectCandidateNotes(context, hardConstraintResults, objectiveResults)
  };
}

function evaluateHardConstraint(
  constraint: SingleSlotHardConstraint,
  dataset: SingleSlotSolverDataset,
  context: CandidateContext
): SingleSlotConstraintResult {
  switch (constraint.kind) {
    case "raw_coord": {
      const satisfied =
        context.rawCoord.raw_x === constraint.raw_coord.raw_x &&
        context.rawCoord.raw_y === constraint.raw_coord.raw_y;
      return {
        constraint_id: constraint.constraint_id,
        kind: constraint.kind,
        satisfied,
        value: context.rawCoord,
        ...(satisfied ? {} : { note: "Raw coordinate did not match." })
      };
    }
    case "raw_range": {
      const value = context.rawCoord[constraint.axis];
      return buildRangeConstraintResult(constraint, value);
    }
    case "effective_range": {
      const value = context.effectiveOutput?.[constraint.field];
      return buildRangeConstraintResult(constraint, value);
    }
    case "scalar_metric_range": {
      const metric = getScalarMetric(dataset, context.outputId, constraint.metric_id);
      return buildRangeConstraintResult(constraint, metric?.value);
    }
    case "resolved_outcome": {
      const mapVariant = dataset.getMapVariant(constraint.map_variant_id);
      const actualOutcome =
        mapVariant === undefined
          ? undefined
          : dataset.getResolvedOutcome(
              constraint.map_variant_id,
              context.rawCoord
            );
      const group = actualOutcome === undefined
        ? undefined : dataset.getOutcomeGroup(constraint.map_variant_id, actualOutcome);
      const matches = group?.includes(constraint.outcome_label) ?? actualOutcome === constraint.outcome_label;
      const satisfied = actualOutcome !== undefined &&
        (constraint.operator === "EQUALS" ? matches : !matches);

      return {
        constraint_id: constraint.constraint_id,
        kind: constraint.kind,
        satisfied,
        value: {
          actual_outcome: actualOutcome ?? null,
          expected_outcome: constraint.outcome_label,
          map_label: mapVariant?.label ?? constraint.map_variant_id,
          map_variant_id: constraint.map_variant_id,
          operator: constraint.operator
        },
        ...(satisfied
          ? {}
          : {
              note:
                mapVariant === undefined
                  ? "Semantic map variant was missing."
                  : actualOutcome === undefined
                    ? "Resolved outcome was missing."
                    : `Resolved outcome was ${actualOutcome}.`
            })
      };
    }
  }
}

function buildRangeConstraintResult(
  constraint: Extract<
    SingleSlotHardConstraint,
    { kind: "raw_range" | "effective_range" | "scalar_metric_range" }
  >,
  value: number | null | undefined
): SingleSlotConstraintResult {
  if (value === undefined || value === null) {
    return {
      constraint_id: constraint.constraint_id,
      kind: constraint.kind,
      satisfied: false,
      value: value ?? null,
      note: "Required numeric value was missing."
    };
  }

  const satisfied = isWithinRange(value, constraint.range);

  return {
    constraint_id: constraint.constraint_id,
    kind: constraint.kind,
    satisfied,
    value,
    ...(satisfied
      ? {}
      : { note: "Numeric value was outside the required range." })
  };
}

function evaluateSoftObjective(
  objective: SingleSlotSoftObjective,
  dataset: SingleSlotSolverDataset,
  context: CandidateContext
): SingleSlotObjectiveResult {
  const numericValue = getNumericValue(objective.source, dataset, context);

  if (numericValue.value === undefined) {
    return {
      objective_id: objective.objective_id,
      goal: objective.goal,
      value: null,
      score: 0,
      weight: objective.weight,
      note: numericValue.note
    };
  }

  const rawScore =
    objective.goal === "MAXIMIZE"
      ? numericValue.value
      : objective.goal === "MINIMIZE"
        ? -numericValue.value
        : -Math.abs(numericValue.value - objective.target_value);

  return {
    objective_id: objective.objective_id,
    goal: objective.goal,
    value: numericValue.value,
    score: rawScore * objective.weight,
    weight: objective.weight,
    ...(numericValue.note === undefined ? {} : { note: numericValue.note })
  };
}

function getNumericValue(
  source: SingleSlotNumericSource,
  dataset: SingleSlotSolverDataset,
  context: CandidateContext
): NumericValue {
  if (source.kind === "effective_field") {
    const value = context.effectiveOutput?.[source.field];

    return value === undefined || value === null
      ? {
          value: undefined,
          note: "Soft objective value was missing."
        }
      : {
          value
        };
  }

  const metric = getScalarMetric(dataset, context.outputId, source.metric_id);

  return metric?.value === undefined || metric.value === null
    ? {
        value: undefined,
        note: "Soft objective metric was missing."
      }
    : {
        value: metric.value
      };
}

function getScalarMetric(
  dataset: SingleSlotSolverDataset,
  outputId: string | undefined,
  metricId: ScalarMetricId
): DerivedScalarMetric | undefined {
  return outputId === undefined ? undefined : dataset.getScalarMetric(outputId, metricId);
}

function isWithinRange(
  value: number,
  range: {
    min?: number | undefined;
    max?: number | undefined;
  }
): boolean {
  return (
    (range.min === undefined || value >= range.min) &&
    (range.max === undefined || value <= range.max)
  );
}

function collectCandidateNotes(
  context: CandidateContext,
  hardConstraintResults: readonly SingleSlotConstraintResult[],
  objectiveResults: readonly SingleSlotObjectiveResult[]
): string[] {
  const notes: string[] = [];

  if (context.outputId === undefined) {
    notes.push("Raw coordinate did not resolve to an output_id.");
  } else if (context.effectiveOutput === undefined) {
    notes.push("Resolved output_id did not resolve to an effective output.");
  }

  for (const result of hardConstraintResults) {
    if (result.note !== undefined) {
      notes.push(`${result.constraint_id}: ${result.note}`);
    }
  }

  for (const result of objectiveResults) {
    if (result.note !== undefined) {
      notes.push(`${result.objective_id}: ${result.note}`);
    }
  }

  return notes;
}

function compareCandidates(
  left: SingleSlotCandidate,
  right: SingleSlotCandidate
): number {
  return (
    right.total_score - left.total_score ||
    left.raw_coord.raw_x - right.raw_coord.raw_x ||
    left.raw_coord.raw_y - right.raw_coord.raw_y ||
    (left.output_id ?? "").localeCompare(right.output_id ?? "")
  );
}

function rawCoordKey(rawCoord: RawCoord): string {
  return `${rawCoord.raw_x},${rawCoord.raw_y}`;
}
