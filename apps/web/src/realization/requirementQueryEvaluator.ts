import type { IndexedDataset } from "@senscope/dataset";
import type { EffectiveOutput, ScalarMetricId } from "@senscope/domain";

export type RequirementInputSource = "LEFT_STICK";

export type RequirementProvenance = {
  sourceKind: string;
  sourceIds: readonly string[];
  description: string;
  validationStatus: string;
  represents: "candidate_seed" | "eligibility" | "priority_resolution";
};

export type RequirementContext = {
  game: "SSBU";
  inputSource: RequirementInputSource;
  situation: string;
};

export type RequirementCandidateSeed =
  | {
      kind: "output_id_list";
      seedId: string;
      label: string;
      outputIds: readonly string[];
      provenance: RequirementProvenance;
      limitations: readonly string[];
    }
  | {
      kind: "scalar_preset_candidate_seed";
      seedId: string;
      label: string;
      outputIds: readonly string[];
      presetId: string;
      metricId: string;
      provenance: RequirementProvenance;
      limitations: readonly string[];
    };

export type RequirementEffectiveOutputBounds = {
  minEffectiveX?: number;
  maxEffectiveX?: number;
  minEffectiveY?: number;
  maxEffectiveY?: number;
};

export type RequirementPredicate =
  | {
      kind: "effective_output_bounds";
      predicateId: string;
      label: string;
      bounds: RequirementEffectiveOutputBounds;
      provenance: RequirementProvenance;
      limitations: readonly string[];
    }
  | {
      kind: "output_id_set";
      predicateId: string;
      label: string;
      outputIds: readonly string[];
      provenance: RequirementProvenance;
      limitations: readonly string[];
    }
  | {
      kind: "compound_all";
      predicateId: string;
      label: string;
      predicates: readonly RequirementPredicate[];
      provenance: RequirementProvenance;
      limitations: readonly string[];
    };

export type RequirementObjective =
  | {
      kind: "maximize_metric";
      objectiveId: string;
      label: string;
      metricId: string;
      provenance: RequirementProvenance;
      limitations: readonly string[];
    }
  | {
      kind: "closest_angle";
      objectiveId: string;
      label: string;
      metricId: RequirementAngleMetricId;
      targetDeg: number;
      direction: "ascending";
      tieBreak: "output_id_ascending";
      provenance: RequirementProvenance;
      limitations: readonly string[];
    }
  | {
      kind: "deterministic_tie_break";
      objectiveId: string;
      label: string;
      field: "output_id";
      direction: "ascending";
      provenance: RequirementProvenance;
      limitations: readonly string[];
    };

export type RequirementQuery = {
  queryId: string;
  label: string;
  inputSource: RequirementInputSource;
  candidateSeed: RequirementCandidateSeed;
  includePredicates: readonly RequirementPredicate[];
  excludePredicates: readonly RequirementPredicate[];
  objectives: readonly RequirementObjective[];
  context: RequirementContext;
  provenance: RequirementProvenance;
  limitations: readonly string[];
  sampleLimit: number;
};

export type RequirementDiagnostic = {
  severity: "info" | "warning" | "error";
  code:
    | "unsupported_input_source"
    | "empty_candidate_seed"
    | "effective_output_lookup_missing"
    | "ranking_metric_missing"
    | "unsupported_angle_metric"
    | "sample_limit_adjusted";
  message: string;
  sourceId?: string;
};

export type RequirementRankedCandidate = {
  outputId: string;
  objectiveValues: Readonly<Record<string, number>>;
};

export type RequirementRemovedCandidateSample = {
  outputId: string;
  reason: string;
};

export type RequirementCandidateSeedSummary = {
  seedId: string;
  label: string;
  kind: RequirementCandidateSeed["kind"];
  candidateCount: number;
  sampleOutputIds: readonly string[];
};

export type RequirementPredicateSummary = {
  predicateId: string;
  label: string;
  kind: RequirementPredicate["kind"];
  polarity: "include" | "exclude";
  passedCount: number;
  failedCount: number;
  outputIdSetSize?: number;
  sampleOutputIds?: readonly string[];
  provenanceSourceKind: string;
  validationStatus: string;
  limitations: readonly string[];
};

export type RequirementObjectiveSummary = {
  objectiveId: string;
  label: string;
  kind: RequirementObjective["kind"];
  metricId?: string;
  targetDeg?: number;
  direction?: string;
  tieBreak?: string;
};

export type RequirementAngleMetricId =
  | "angle_from_horizontal_deg"
  | "special_angle_from_horizontal_deg";

export type RequirementEvaluationResult = {
  queryId: string;
  label: string;
  candidateSeedSummary: RequirementCandidateSeedSummary;
  predicateSummaries: readonly RequirementPredicateSummary[];
  objectiveSummaries: readonly RequirementObjectiveSummary[];
  candidateCount: number;
  includedCandidateCount: number;
  excludedCandidateCount: number;
  rankedCandidateCount: number;
  rankedCandidates: readonly RequirementRankedCandidate[];
  removedSamples: readonly RequirementRemovedCandidateSample[];
  diagnostics: readonly RequirementDiagnostic[];
  provenance: RequirementProvenance;
  limitations: readonly string[];
};

type PredicateMatchResult = {
  matches: boolean;
  diagnostics: readonly RequirementDiagnostic[];
};

const evaluatorLimitations = Object.freeze([
  "Requirement query evaluation is an output_id candidate evaluation over dataset facts.",
  "Predicates and objectives are eligibility and ranking checks, not action labels.",
  "LEFT_STICK is the only active implementation source for this app-local prototype.",
  "Samples are capped for report display and are not full candidate exports.",
  "No controller-target realization or export assumptions are applied."
] as const);

export function evaluateRequirementQuery(
  dataset: IndexedDataset,
  query: RequirementQuery
): RequirementEvaluationResult {
  const diagnostics: RequirementDiagnostic[] = [];
  const sampleLimit = normalizeSampleLimit(query.sampleLimit, diagnostics);

  const inputSource = query.inputSource as string;
  if (inputSource !== "LEFT_STICK") {
    diagnostics.push({
      severity: "error",
      code: "unsupported_input_source",
      message: `Requirement query ${query.queryId} uses unsupported inputSource ${inputSource}.`
    });
  }

  const candidateOutputIds = normalizeOutputIds(query.candidateSeed.outputIds);
  if (candidateOutputIds.length === 0) {
    diagnostics.push({
      severity: "warning",
      code: "empty_candidate_seed",
      message: `Requirement query ${query.queryId} has no candidate seed output IDs.`
    });
  }

  const removedCandidates: RequirementRemovedCandidateSample[] = [];
  let currentOutputIds = candidateOutputIds;
  const predicateSummaries: RequirementPredicateSummary[] = [];

  for (const predicate of query.includePredicates) {
    const nextOutputIds: string[] = [];
    let passedCount = 0;
    let failedCount = 0;

    for (const outputId of currentOutputIds) {
      const result = requirementPredicateMatches(dataset, outputId, predicate);
      diagnostics.push(...result.diagnostics);
      if (result.matches) {
        nextOutputIds.push(outputId);
        passedCount += 1;
      } else {
        failedCount += 1;
        removedCandidates.push({
          outputId,
          reason: `include:${predicate.predicateId}`
        });
      }
    }

    predicateSummaries.push({
      ...summarizeRequirementPredicate(predicate, sampleLimit),
      polarity: "include",
      passedCount,
      failedCount
    });
    currentOutputIds = nextOutputIds;
  }

  for (const predicate of query.excludePredicates) {
    const nextOutputIds: string[] = [];
    let passedCount = 0;
    let failedCount = 0;

    for (const outputId of currentOutputIds) {
      const result = requirementPredicateMatches(dataset, outputId, predicate);
      diagnostics.push(...result.diagnostics);
      if (result.matches) {
        failedCount += 1;
        removedCandidates.push({
          outputId,
          reason: `exclude:${predicate.predicateId}`
        });
      } else {
        nextOutputIds.push(outputId);
        passedCount += 1;
      }
    }

    predicateSummaries.push({
      ...summarizeRequirementPredicate(predicate, sampleLimit),
      polarity: "exclude",
      passedCount,
      failedCount
    });
    currentOutputIds = nextOutputIds;
  }

  const includedCandidateCount = currentOutputIds.length;
  const rankedCandidates = rankCandidates(dataset, currentOutputIds, query, diagnostics);

  return freezeResult({
    queryId: query.queryId,
    label: query.label,
    candidateSeedSummary: {
      seedId: query.candidateSeed.seedId,
      label: query.candidateSeed.label,
      kind: query.candidateSeed.kind,
      candidateCount: candidateOutputIds.length,
      sampleOutputIds: candidateOutputIds.slice(0, sampleLimit)
    },
    predicateSummaries,
    objectiveSummaries: query.objectives.map((objective) => ({
      objectiveId: objective.objectiveId,
      label: objective.label,
      kind: objective.kind,
      ...(objective.kind === "maximize_metric"
        ? { metricId: objective.metricId }
        : {}),
      ...(objective.kind === "closest_angle"
        ? {
            metricId: objective.metricId,
            targetDeg: normalizeDegrees(objective.targetDeg),
            direction: objective.direction,
            tieBreak: objective.tieBreak
          }
        : {})
    })),
    candidateCount: candidateOutputIds.length,
    includedCandidateCount,
    excludedCandidateCount: candidateOutputIds.length - includedCandidateCount,
    rankedCandidateCount: rankedCandidates.length,
    rankedCandidates: rankedCandidates.slice(0, sampleLimit),
    removedSamples: removedCandidates.slice(0, sampleLimit),
    diagnostics,
    provenance: query.provenance,
    limitations: [
      ...query.limitations,
      ...query.candidateSeed.limitations,
      ...query.includePredicates.flatMap((predicate) => predicate.limitations),
      ...query.excludePredicates.flatMap((predicate) => predicate.limitations),
      ...query.objectives.flatMap((objective) => objective.limitations),
      ...evaluatorLimitations
    ]
  });
}

function summarizeRequirementPredicate(
  predicate: RequirementPredicate,
  sampleLimit: number
): Omit<RequirementPredicateSummary, "polarity" | "passedCount" | "failedCount"> {
  return {
    predicateId: predicate.predicateId,
    label: predicate.label,
    kind: predicate.kind,
    ...(predicate.kind === "output_id_set"
      ? {
          outputIdSetSize: normalizeOutputIds(predicate.outputIds).length,
          sampleOutputIds: normalizeOutputIds(predicate.outputIds).slice(0, sampleLimit)
        }
      : {}),
    provenanceSourceKind: predicate.provenance.sourceKind,
    validationStatus: predicate.provenance.validationStatus,
    limitations: predicate.limitations
  };
}

function requirementPredicateMatches(
  dataset: IndexedDataset,
  outputId: string,
  predicate: RequirementPredicate
): PredicateMatchResult {
  switch (predicate.kind) {
    case "output_id_set":
      return {
        matches: new Set(predicate.outputIds).has(outputId),
        diagnostics: []
      };
    case "effective_output_bounds": {
      const effectiveOutput = getEffectiveOutput(dataset, outputId);
      if (effectiveOutput === undefined) {
        return {
          matches: false,
          diagnostics: [
            {
              severity: "warning",
              code: "effective_output_lookup_missing",
              message: `Requirement predicate ${predicate.predicateId} could not find effective output ${outputId}.`,
              sourceId: predicate.predicateId
            }
          ]
        };
      }
      return {
        matches: effectiveOutputMatchesBounds(effectiveOutput, predicate.bounds),
        diagnostics: []
      };
    }
    case "compound_all": {
      const diagnostics: RequirementDiagnostic[] = [];
      for (const childPredicate of predicate.predicates) {
        const result = requirementPredicateMatches(dataset, outputId, childPredicate);
        diagnostics.push(...result.diagnostics);
        if (!result.matches) {
          return { matches: false, diagnostics };
        }
      }
      return { matches: true, diagnostics };
    }
  }
}

function rankCandidates(
  dataset: IndexedDataset,
  outputIds: readonly string[],
  query: RequirementQuery,
  diagnostics: RequirementDiagnostic[]
): RequirementRankedCandidate[] {
  const maximizeMetricObjective = query.objectives.find(
    (objective): objective is Extract<RequirementObjective, { kind: "maximize_metric" }> =>
      objective.kind === "maximize_metric"
  );
  const closestAngleObjective = query.objectives.find(
    (objective): objective is Extract<RequirementObjective, { kind: "closest_angle" }> =>
      objective.kind === "closest_angle"
  );
  const normalizedAngleTarget =
    closestAngleObjective === undefined
      ? undefined
      : normalizeDegrees(closestAngleObjective.targetDeg);

  const rankedCandidates: RequirementRankedCandidate[] = [];

  if (
    closestAngleObjective !== undefined &&
    !isRequirementAngleMetricId(closestAngleObjective.metricId)
  ) {
    diagnostics.push({
      severity: "error",
      code: "unsupported_angle_metric",
      message: `Requirement objective ${closestAngleObjective.objectiveId} uses non-angle metric ${closestAngleObjective.metricId}.`,
      sourceId: closestAngleObjective.objectiveId
    });
  }

  for (const outputId of outputIds) {
    const objectiveValues: Record<string, number> = {};

    if (
      closestAngleObjective !== undefined &&
      normalizedAngleTarget !== undefined &&
      isRequirementAngleMetricId(closestAngleObjective.metricId)
    ) {
      const metric = dataset.getScalarMetric(
        outputId,
        closestAngleObjective.metricId as ScalarMetricId
      );
      const value = metric?.value;
      if (typeof value !== "number" || !Number.isFinite(value)) {
        diagnostics.push({
          severity: "warning",
          code: "ranking_metric_missing",
          message: `Requirement objective ${closestAngleObjective.objectiveId} could not find metric ${closestAngleObjective.metricId} for ${outputId}.`,
          sourceId: closestAngleObjective.objectiveId
        });
        continue;
      }
      objectiveValues[closestAngleObjective.objectiveId] = circularAngleDistance(
        value,
        normalizedAngleTarget
      );
    }

    if (maximizeMetricObjective !== undefined) {
      const metric = dataset.getScalarMetric(
        outputId,
        maximizeMetricObjective.metricId as ScalarMetricId
      );
      const value = metric?.value;
      if (typeof value !== "number" || !Number.isFinite(value)) {
        diagnostics.push({
          severity: "warning",
          code: "ranking_metric_missing",
          message: `Requirement objective ${maximizeMetricObjective.objectiveId} could not find metric ${maximizeMetricObjective.metricId} for ${outputId}.`,
          sourceId: maximizeMetricObjective.objectiveId
        });
        continue;
      }
      objectiveValues[maximizeMetricObjective.objectiveId] = value;
    }

    rankedCandidates.push({
      outputId,
      objectiveValues
    });
  }

  rankedCandidates.sort((left, right) => {
    if (closestAngleObjective !== undefined) {
      const leftDistance =
        left.objectiveValues[closestAngleObjective.objectiveId] ?? 0;
      const rightDistance =
        right.objectiveValues[closestAngleObjective.objectiveId] ?? 0;
      if (leftDistance !== rightDistance) {
        return leftDistance - rightDistance;
      }
    }
    if (maximizeMetricObjective !== undefined) {
      const leftValue = left.objectiveValues[maximizeMetricObjective.objectiveId] ?? 0;
      const rightValue =
        right.objectiveValues[maximizeMetricObjective.objectiveId] ?? 0;
      if (leftValue !== rightValue) {
        return rightValue - leftValue;
      }
    }
    return left.outputId.localeCompare(right.outputId);
  });

  return rankedCandidates;
}

function isRequirementAngleMetricId(
  metricId: string
): metricId is RequirementAngleMetricId {
  return (
    metricId === "angle_from_horizontal_deg" ||
    metricId === "special_angle_from_horizontal_deg"
  );
}

function circularAngleDistance(leftDeg: number, rightDeg: number): number {
  const delta = Math.abs(normalizeDegrees(leftDeg) - normalizeDegrees(rightDeg));
  return Math.min(delta, 360 - delta);
}

function normalizeDegrees(degrees: number): number {
  const normalized = degrees % 360;
  return normalized < 0 ? normalized + 360 : normalized;
}

function effectiveOutputMatchesBounds(
  effectiveOutput: EffectiveOutput,
  bounds: RequirementEffectiveOutputBounds
): boolean {
  if (
    bounds.minEffectiveX !== undefined &&
    effectiveOutput.effective_x < bounds.minEffectiveX
  ) {
    return false;
  }
  if (
    bounds.maxEffectiveX !== undefined &&
    effectiveOutput.effective_x > bounds.maxEffectiveX
  ) {
    return false;
  }
  if (
    bounds.minEffectiveY !== undefined &&
    effectiveOutput.effective_y < bounds.minEffectiveY
  ) {
    return false;
  }
  if (
    bounds.maxEffectiveY !== undefined &&
    effectiveOutput.effective_y > bounds.maxEffectiveY
  ) {
    return false;
  }
  return true;
}

function normalizeOutputIds(outputIds: readonly string[]): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const outputId of outputIds) {
    if (seen.has(outputId)) {
      continue;
    }
    seen.add(outputId);
    normalized.push(outputId);
  }

  return normalized;
}

function normalizeSampleLimit(
  sampleLimit: number,
  diagnostics: RequirementDiagnostic[]
): number {
  if (!Number.isInteger(sampleLimit) || sampleLimit < 0) {
    diagnostics.push({
      severity: "warning",
      code: "sample_limit_adjusted",
      message: "Invalid requirement query sample limit; using 0."
    });
    return 0;
  }

  return sampleLimit;
}

function getEffectiveOutput(
  dataset: IndexedDataset,
  outputId: string
): EffectiveOutput | undefined {
  const lookup = dataset.getEffectiveOutput;
  if (typeof lookup === "function") {
    return lookup.call(dataset, outputId);
  }

  if (Array.isArray(dataset.effectiveOutputs)) {
    return dataset.effectiveOutputs.find((output) => output.output_id === outputId);
  }

  const effectiveOutputById = dataset.indexes?.effectiveOutputById;
  if (effectiveOutputById instanceof Map) {
    return effectiveOutputById.get(outputId);
  }

  return undefined;
}

function freezeResult(
  result: RequirementEvaluationResult
): RequirementEvaluationResult {
  return Object.freeze({
    ...result,
    candidateSeedSummary: Object.freeze({
      ...result.candidateSeedSummary,
      sampleOutputIds: Object.freeze([
        ...result.candidateSeedSummary.sampleOutputIds
      ])
    }),
    predicateSummaries: Object.freeze(
      result.predicateSummaries.map((summary) =>
        Object.freeze({
          ...summary,
          ...(summary.sampleOutputIds === undefined
            ? {}
            : { sampleOutputIds: Object.freeze([...summary.sampleOutputIds]) }),
          limitations: Object.freeze([...summary.limitations])
        })
      )
    ),
    objectiveSummaries: Object.freeze(
      result.objectiveSummaries.map((summary) => Object.freeze({ ...summary }))
    ),
    rankedCandidates: Object.freeze(
      result.rankedCandidates.map((candidate) =>
        Object.freeze({
          ...candidate,
          objectiveValues: Object.freeze({ ...candidate.objectiveValues })
        })
      )
    ),
    removedSamples: Object.freeze(
      result.removedSamples.map((sample) => Object.freeze({ ...sample }))
    ),
    diagnostics: Object.freeze(
      result.diagnostics.map((diagnostic) => Object.freeze({ ...diagnostic }))
    ),
    provenance: Object.freeze({
      ...result.provenance,
      sourceIds: Object.freeze([...result.provenance.sourceIds])
    }),
    limitations: Object.freeze([...new Set(result.limitations)])
  });
}
