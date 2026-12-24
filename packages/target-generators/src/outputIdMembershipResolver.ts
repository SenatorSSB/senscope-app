import type { IndexedDataset } from "@senscope/dataset";
import type { RawCoord, ScalarMetricId } from "@senscope/domain";
import {
  scalarMetricMatchesPredicate,
  type ScalarMetricPredicate
} from "./scalarThresholdCandidateGenerator.js";
import type { TargetGeneratorDiagnostic } from "./semanticTargetCandidateSets.js";

export type OutputIdMembershipSource =
  | { kind: "explicit_output_id_set"; outputIds: readonly string[] }
  | { kind: "explicit_raw_coord_set"; rawCoords: readonly RawCoord[] }
  | { kind: "raw_rect"; xMin: number; xMax: number; yMin: number; yMax: number }
  | {
      kind: "dataset_metric_predicate";
      metricId: string;
      predicate: ScalarMetricPredicate;
    }
  | {
      kind: "compound";
      op: "AND" | "OR";
      sources: readonly OutputIdMembershipSource[];
    };

export type OutputIdMembershipResolutionRequest = {
  requestId: string;
  label: string;
  inputSource: "LEFT_STICK";
  source: OutputIdMembershipSource;
};

export type OutputIdMembershipResolutionResult = {
  outputIds: readonly string[];
  diagnostics: readonly TargetGeneratorDiagnostic[];
  stats: {
    inspectedRawCoords: number;
    matchedRawCoords: number;
    missingLookups: number;
    outputIdCount: number;
  };
};

const MAX_RAW_RECT_COORDS = 4096;

type MutableStats = OutputIdMembershipResolutionResult["stats"];

export function resolveOutputIdMembership(
  dataset: IndexedDataset,
  request: OutputIdMembershipResolutionRequest
): OutputIdMembershipResolutionResult {
  const diagnostics: TargetGeneratorDiagnostic[] = [];

  if ((request.inputSource as string) !== "LEFT_STICK") {
    diagnostics.push({
      severity: "error",
      code: "unsupported_input_source",
      message: `Output-id membership request ${request.requestId} uses unsupported inputSource ${request.inputSource}.`
    });
  }

  if (diagnostics.some((diagnostic) => diagnostic.severity === "error")) {
    return resultFromSet(new Set(), diagnostics, emptyStats());
  }

  const result = resolveSource(dataset, request, request.source);
  if (result.outputIds.size === 0) {
    result.diagnostics.push({
      severity: "warning",
      code: "no_output_id_membership",
      message: `Output-id membership request ${request.requestId} resolved no output IDs.`
    });
  }

  return resultFromSet(result.outputIds, result.diagnostics, result.stats);
}

export const resolveSpecialOutputIdMembership = resolveOutputIdMembership;

function resolveSource(
  dataset: IndexedDataset,
  request: OutputIdMembershipResolutionRequest,
  source: OutputIdMembershipSource
): {
  outputIds: Set<string>;
  diagnostics: TargetGeneratorDiagnostic[];
  stats: MutableStats;
} {
  switch (source.kind) {
    case "explicit_output_id_set":
      return resolveExplicitOutputIdSet(request, source.outputIds);
    case "explicit_raw_coord_set":
      return resolveRawCoords(dataset, request, source.rawCoords);
    case "raw_rect":
      return resolveRawRect(dataset, request, source);
    case "dataset_metric_predicate":
      return resolveMetricPredicate(dataset, request, source);
    case "compound":
      return resolveCompound(dataset, request, source);
    default:
      return {
        outputIds: new Set(),
        diagnostics: [
          {
            severity: "error",
            code: "unsupported_source_kind",
            message: `Output-id membership request ${request.requestId} uses an unsupported source kind.`
          }
        ],
        stats: emptyStats()
      };
  }
}

function resolveExplicitOutputIdSet(
  request: OutputIdMembershipResolutionRequest,
  outputIds: readonly string[]
): ReturnType<typeof resolveSource> {
  const diagnostics: TargetGeneratorDiagnostic[] = [];
  const filteredOutputIds = outputIds
    .map((outputId) => outputId.trim())
    .filter((outputId) => outputId.length > 0);

  if (filteredOutputIds.length === 0) {
    diagnostics.push({
      severity: "error",
      code: "empty_output_id_set",
      message: `Output-id membership request ${request.requestId} has an empty explicit output_id set.`
    });
  }

  return {
    outputIds: new Set(filteredOutputIds),
    diagnostics,
    stats: emptyStats()
  };
}

function resolveRawCoords(
  dataset: IndexedDataset,
  request: OutputIdMembershipResolutionRequest,
  rawCoords: readonly RawCoord[]
): ReturnType<typeof resolveSource> {
  const diagnostics: TargetGeneratorDiagnostic[] = [];
  const stats = emptyStats();
  const outputIds = new Set<string>();

  for (const rawCoord of rawCoords) {
    stats.inspectedRawCoords += 1;
    if (!isRawCoord(rawCoord)) {
      diagnostics.push({
        severity: "error",
        code: "invalid_raw_coord",
        message: `Output-id membership request ${request.requestId} includes invalid raw coordinate (${String(rawCoord.raw_x)}, ${String(rawCoord.raw_y)}).`
      });
      continue;
    }

    const outputId = dataset.getOutputIdForRawCoord(rawCoord);
    if (outputId === undefined) {
      stats.missingLookups += 1;
      diagnostics.push({
        severity: "warning",
        code: "missing_raw_lookup",
        message: `No dataset output_id lookup is available for raw coordinate (${rawCoord.raw_x}, ${rawCoord.raw_y}).`
      });
      continue;
    }

    stats.matchedRawCoords += 1;
    outputIds.add(outputId);
  }

  return {
    outputIds,
    diagnostics,
    stats
  };
}

function resolveRawRect(
  dataset: IndexedDataset,
  request: OutputIdMembershipResolutionRequest,
  source: Extract<OutputIdMembershipSource, { kind: "raw_rect" }>
): ReturnType<typeof resolveSource> {
  const rectValidation = validateRawRect(request, source);
  if (rectValidation !== undefined) {
    return {
      outputIds: new Set(),
      diagnostics: [rectValidation],
      stats: emptyStats()
    };
  }

  const rawCoords: RawCoord[] = [];
  for (let rawX = source.xMin; rawX <= source.xMax; rawX += 1) {
    for (let rawY = source.yMin; rawY <= source.yMax; rawY += 1) {
      rawCoords.push({ raw_x: rawX, raw_y: rawY });
    }
  }

  return resolveRawCoords(dataset, request, rawCoords);
}

function resolveMetricPredicate(
  dataset: IndexedDataset,
  request: OutputIdMembershipResolutionRequest,
  source: Extract<OutputIdMembershipSource, { kind: "dataset_metric_predicate" }>
): ReturnType<typeof resolveSource> {
  const diagnostics: TargetGeneratorDiagnostic[] = [];
  const outputIds = new Set<string>();
  const datasetOutputIds = getDatasetOutputIds(dataset);

  if (datasetOutputIds === undefined) {
    diagnostics.push({
      severity: "error",
      code: "dataset_output_iteration_unavailable",
      message:
        "The dataset does not expose iterable effective outputs for output-id membership resolution."
    });
    return {
      outputIds,
      diagnostics,
      stats: emptyStats()
    };
  }

  for (const outputId of new Set(datasetOutputIds)) {
    const metric = dataset.getScalarMetric(
      outputId,
      source.metricId as ScalarMetricId
    );
    const value = metric?.value;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      continue;
    }

    if (scalarMetricMatchesPredicate(value, source.predicate)) {
      outputIds.add(outputId);
    }
  }

  return {
    outputIds,
    diagnostics,
    stats: emptyStats()
  };
}

function resolveCompound(
  dataset: IndexedDataset,
  request: OutputIdMembershipResolutionRequest,
  source: Extract<OutputIdMembershipSource, { kind: "compound" }>
): ReturnType<typeof resolveSource> {
  const diagnostics: TargetGeneratorDiagnostic[] = [];
  const stats = emptyStats();
  const childResults = source.sources.map((childSource) =>
    resolveSource(dataset, request, childSource)
  );

  for (const childResult of childResults) {
    diagnostics.push(...childResult.diagnostics);
    addStats(stats, childResult.stats);
  }

  if (childResults.length === 0) {
    diagnostics.push({
      severity: "error",
      code: "unsupported_source_kind",
      message: `Output-id membership request ${request.requestId} compound source must include at least one child source.`
    });
    return {
      outputIds: new Set(),
      diagnostics,
      stats
    };
  }

  const outputIds =
    source.op === "OR"
      ? unionOutputIds(childResults.map((result) => result.outputIds))
      : intersectOutputIds(childResults.map((result) => result.outputIds));

  return {
    outputIds,
    diagnostics,
    stats
  };
}

function validateRawRect(
  request: OutputIdMembershipResolutionRequest,
  source: Extract<OutputIdMembershipSource, { kind: "raw_rect" }>
): TargetGeneratorDiagnostic | undefined {
  const values = [source.xMin, source.xMax, source.yMin, source.yMax];
  if (
    values.some((value) => !Number.isInteger(value) || value < 0 || value > 255) ||
    source.xMin > source.xMax ||
    source.yMin > source.yMax
  ) {
    return {
      severity: "error",
      code: "invalid_raw_rect",
      message: `Output-id membership request ${request.requestId} has invalid raw_rect bounds.`
    };
  }

  const width = source.xMax - source.xMin + 1;
  const height = source.yMax - source.yMin + 1;
  if (width * height > MAX_RAW_RECT_COORDS) {
    return {
      severity: "error",
      code: "raw_rect_too_large",
      message: `Output-id membership request ${request.requestId} raw_rect would inspect ${width * height} raw coordinates; limit is ${MAX_RAW_RECT_COORDS}.`
    };
  }

  return undefined;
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

function resultFromSet(
  outputIds: ReadonlySet<string>,
  diagnostics: readonly TargetGeneratorDiagnostic[],
  stats: MutableStats
): OutputIdMembershipResolutionResult {
  const sortedOutputIds = Array.from(outputIds).sort((left, right) =>
    left.localeCompare(right)
  );

  return {
    outputIds: sortedOutputIds,
    diagnostics,
    stats: {
      ...stats,
      outputIdCount: sortedOutputIds.length
    }
  };
}

function unionOutputIds(outputIdSets: readonly ReadonlySet<string>[]): Set<string> {
  const outputIds = new Set<string>();
  for (const outputIdSet of outputIdSets) {
    for (const outputId of outputIdSet) {
      outputIds.add(outputId);
    }
  }
  return outputIds;
}

function intersectOutputIds(
  outputIdSets: readonly ReadonlySet<string>[]
): Set<string> {
  const [firstSet, ...remainingSets] = outputIdSets;
  if (firstSet === undefined) {
    return new Set();
  }

  const outputIds = new Set<string>();
  for (const outputId of firstSet) {
    if (remainingSets.every((outputIdSet) => outputIdSet.has(outputId))) {
      outputIds.add(outputId);
    }
  }
  return outputIds;
}

function addStats(target: MutableStats, source: MutableStats): void {
  target.inspectedRawCoords += source.inspectedRawCoords;
  target.matchedRawCoords += source.matchedRawCoords;
  target.missingLookups += source.missingLookups;
}

function emptyStats(): MutableStats {
  return {
    inspectedRawCoords: 0,
    matchedRawCoords: 0,
    missingLookups: 0,
    outputIdCount: 0
  };
}

function isRawCoord(rawCoord: RawCoord): boolean {
  return isRawByte(rawCoord.raw_x) && isRawByte(rawCoord.raw_y);
}

function isRawByte(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= 255;
}
