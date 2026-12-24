import type { IndexedDataset } from "@senscope/dataset";
import type { ScalarMetricId } from "@senscope/domain";
import type {
  SemanticTargetCandidate,
  SemanticTargetCandidateSet,
  SemanticTargetContext,
  SemanticTargetRoleCapability,
  TargetGeneratorDiagnostic
} from "./semanticTargetCandidateSets.js";

export type ScalarMetricPredicate =
  | {
      kind: "range";
      min?: number;
      max?: number;
      includeMin?: boolean;
      includeMax?: boolean;
    }
  | {
      kind: "equals";
      value: number;
    };

export type ScalarThresholdCandidateRequest = {
  requestId: string;
  label: string;
  inputSource: "LEFT_STICK";
  metricId: string;
  predicate: ScalarMetricPredicate;
  acceptableCapabilities: readonly SemanticTargetRoleCapability[];
  context?: Partial<SemanticTargetContext>;
  candidateSetId?: string;
  tags?: readonly string[];
  notes?: readonly string[];
};

export type ScalarThresholdCandidateGeneratorResult = {
  candidateSet?: SemanticTargetCandidateSet;
  diagnostics: readonly TargetGeneratorDiagnostic[];
  stats: {
    inspectedOutputs: number;
    matchedOutputs: number;
    skippedWithoutMetric: number;
  };
};

export function scalarMetricMatchesPredicate(
  value: number,
  predicate: ScalarMetricPredicate
): boolean {
  switch (predicate.kind) {
    case "range":
      if (predicate.min !== undefined) {
        const minMatches = predicate.includeMin
          ? value >= predicate.min
          : value > predicate.min;
        if (!minMatches) {
          return false;
        }
      }

      if (predicate.max !== undefined) {
        const maxMatches = predicate.includeMax
          ? value <= predicate.max
          : value < predicate.max;
        if (!maxMatches) {
          return false;
        }
      }

      return true;
    case "equals":
      return value === predicate.value;
  }
}

export function generateScalarThresholdCandidateSet(
  dataset: IndexedDataset,
  request: ScalarThresholdCandidateRequest
): ScalarThresholdCandidateGeneratorResult {
  const diagnostics: TargetGeneratorDiagnostic[] = [];
  const stats = {
    inspectedOutputs: 0,
    matchedOutputs: 0,
    skippedWithoutMetric: 0
  };

  const inputSource = request.inputSource as string;
  if (inputSource !== "LEFT_STICK") {
    diagnostics.push({
      severity: "error",
      code: "unsupported_input_source",
      message: `Scalar threshold request ${request.requestId} uses unsupported inputSource ${inputSource}.`
    });
  }

  if (request.acceptableCapabilities.length === 0) {
    diagnostics.push({
      severity: "error",
      code: "missing_acceptable_capabilities",
      message: `Scalar threshold request ${request.requestId} must include at least one acceptable capability.`
    });
  }

  if (request.metricId.trim().length === 0) {
    diagnostics.push({
      severity: "error",
      code: "metric_not_found",
      message: `Scalar threshold request ${request.requestId} must include a metricId.`
    });
  }

  if (!isValidPredicate(request.predicate)) {
    diagnostics.push({
      severity: "error",
      code: "invalid_scalar_predicate",
      message: `Scalar threshold request ${request.requestId} has an invalid scalar predicate.`
    });
  }

  if (diagnostics.some((diagnostic) => diagnostic.severity === "error")) {
    return { diagnostics, stats };
  }

  const outputIds = getDatasetOutputIds(dataset);
  if (outputIds === undefined) {
    diagnostics.push({
      severity: "error",
      code: "dataset_output_iteration_unavailable",
      message:
        "The dataset does not expose iterable effective outputs for scalar threshold generation."
    });
    return { diagnostics, stats };
  }

  const seenOutputIds = new Set<string>();
  const candidates: SemanticTargetCandidate[] = [];
  let outputsWithMetric = 0;

  for (const outputId of outputIds) {
    if (seenOutputIds.has(outputId)) {
      continue;
    }
    seenOutputIds.add(outputId);
    stats.inspectedOutputs += 1;

    const metric = dataset.getScalarMetric(
      outputId,
      request.metricId as ScalarMetricId
    );
    const value = metric?.value;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      stats.skippedWithoutMetric += 1;
      continue;
    }

    outputsWithMetric += 1;
    if (!scalarMetricMatchesPredicate(value, request.predicate)) {
      continue;
    }

    stats.matchedOutputs += 1;
    candidates.push({
      candidateId: `${request.requestId}::${outputId}`,
      outputId,
      acceptableCapabilities: [...request.acceptableCapabilities],
      tags: [...(request.tags ?? [])],
      notes: [
        `metricId: ${request.metricId}`,
        `predicate: ${formatScalarMetricPredicate(request.predicate)}`
      ]
    });
  }

  if (stats.skippedWithoutMetric > 0) {
    diagnostics.push({
      severity: "info",
      code: "output_without_metric",
      message: `${stats.skippedWithoutMetric} dataset output(s) did not expose scalar metric ${request.metricId}.`
    });
  }

  if (outputsWithMetric === 0) {
    diagnostics.push({
      severity: "warning",
      code: "metric_not_found",
      message: `No dataset outputs exposed scalar metric ${request.metricId}.`
    });
  }

  if (candidates.length === 0) {
    diagnostics.push({
      severity: "warning",
      code: "no_scalar_candidates",
      message: `No scalar threshold candidates matched ${request.metricId} ${formatScalarMetricPredicate(request.predicate)}.`
    });
    return { diagnostics, stats };
  }

  const candidateSetId = request.candidateSetId ?? request.requestId;
  const candidateSet: SemanticTargetCandidateSet = {
    candidateSetId,
    label: request.label,
    inputSource: "LEFT_STICK",
    context: {
      game: "SSBU",
      inputSource: "LEFT_STICK",
      situation: "generic",
      ...request.context
    },
    request: {
      requestId: request.requestId,
      label: request.label,
      kind: "scalar_threshold"
    },
    candidates,
    provenance: {
      sourceKind: "scalar_threshold",
      sourceIds: [request.metricId],
      ...(dataset.datasetId === undefined
        ? {}
        : { generatedFromDatasetId: dataset.datasetId }),
      description: `Generated from dataset scalar metric ${request.metricId} with predicate ${formatScalarMetricPredicate(request.predicate)}.`
    },
    validation: {
      status: "authoritative_generated",
      represents: "candidate_seed"
    },
    notes: [...(request.notes ?? [])]
  };

  return { candidateSet, diagnostics, stats };
}

function getDatasetOutputIds(dataset: IndexedDataset): readonly string[] | undefined {
  if (Array.isArray(dataset.effectiveOutputs)) {
    return dataset.effectiveOutputs.map((output) => output.output_id);
  }

  const effectiveOutputById = dataset.indexes?.effectiveOutputById;
  if (effectiveOutputById instanceof Map) {
    return Array.from(effectiveOutputById.keys());
  }

  return undefined;
}

function isValidPredicate(predicate: ScalarMetricPredicate): boolean {
  switch (predicate.kind) {
    case "range":
      if (predicate.min === undefined && predicate.max === undefined) {
        return false;
      }
      if (predicate.min !== undefined && !Number.isFinite(predicate.min)) {
        return false;
      }
      if (predicate.max !== undefined && !Number.isFinite(predicate.max)) {
        return false;
      }
      return !(
        predicate.min !== undefined &&
        predicate.max !== undefined &&
        predicate.min > predicate.max
      );
    case "equals":
      return Number.isFinite(predicate.value);
  }
}

function formatScalarMetricPredicate(predicate: ScalarMetricPredicate): string {
  switch (predicate.kind) {
    case "range": {
      const minText =
        predicate.min === undefined
          ? "(-inf"
          : `${predicate.includeMin ? "[" : "("}${predicate.min}`;
      const maxText =
        predicate.max === undefined
          ? "+inf)"
          : `${predicate.max}${predicate.includeMax ? "]" : ")"}`;
      return `range ${minText}, ${maxText}`;
    }
    case "equals":
      return `equals ${predicate.value}`;
  }
}
