import {
  directionKeyToSmashBoxResolvedDirection,
  evaluateSmashBoxLeftStick,
  type SmashBoxParameterSet
} from "@senscope/controller-targets";
import type { IndexedDataset } from "@senscope/dataset";
import {
  scalarMetricIds,
  type DirectionKey,
  type RawCoord,
  type ScalarMetricId
} from "@senscope/domain";
import {
  defaultSmashBoxEvaluationCombinations,
  defaultSmashBoxEvaluationDirectionKeys,
  type SmashBoxEvaluationCombination
} from "./smashBoxEvaluationCombinations";

export type SmashBoxEvaluationScalarMetric = {
  metricId: ScalarMetricId;
  value: number | null;
  source: string;
  formulaId: string;
};

export type SmashBoxEvaluationReportRow = {
  combinationId: string;
  combinationLabel: string;
  directionKey: DirectionKey;
  directionLabel: string;
  rawCoord: RawCoord;
  activeBank: "normal" | "mode";
  xSource: string;
  ySource: string;
  outputId?: string;
  effectiveX?: number;
  effectiveY?: number;
  angleDeg?: number;
  radius?: number;
  scalarMetrics: readonly SmashBoxEvaluationScalarMetric[];
  notes: readonly string[];
};

export type SmashBoxEvaluationReport = {
  rowCount: number;
  datasetLookupCount: number;
  missingDatasetLookupCount: number;
  rows: readonly SmashBoxEvaluationReportRow[];
};

export function buildSmashBoxEvaluationReport({
  combinations = defaultSmashBoxEvaluationCombinations,
  dataset,
  directionKeys = defaultSmashBoxEvaluationDirectionKeys,
  parameterSet
}: {
  dataset: IndexedDataset;
  parameterSet: SmashBoxParameterSet;
  directionKeys?: readonly DirectionKey[];
  combinations?: readonly SmashBoxEvaluationCombination[];
}): SmashBoxEvaluationReport {
  const rows = directionKeys.flatMap((directionKey) =>
    combinations.map((combination) =>
      buildReportRow({
        combination,
        dataset,
        directionKey,
        parameterSet
      })
    )
  );

  const datasetLookupCount = rows.filter((row) => row.outputId !== undefined).length;

  return {
    rowCount: rows.length,
    datasetLookupCount,
    missingDatasetLookupCount: rows.length - datasetLookupCount,
    rows
  };
}

export function formatSmashBoxDirectionLabel(directionKey: DirectionKey): string {
  return directionLabels[directionKey];
}

const directionLabels: Record<DirectionKey, string> = {
  1: "1 - Down-left",
  2: "2 - Down",
  3: "3 - Down-right",
  4: "4 - Left",
  5: "5 - Neutral",
  6: "6 - Right",
  7: "7 - Up-left",
  8: "8 - Up",
  9: "9 - Up-right"
};

function buildReportRow({
  combination,
  dataset,
  directionKey,
  parameterSet
}: {
  dataset: IndexedDataset;
  parameterSet: SmashBoxParameterSet;
  directionKey: DirectionKey;
  combination: SmashBoxEvaluationCombination;
}): SmashBoxEvaluationReportRow {
  const evaluation = evaluateSmashBoxLeftStick(parameterSet, {
    direction: directionKeyToSmashBoxResolvedDirection(directionKey),
    modifiers: combination.modifiers
  });
  const outputId = dataset.getOutputIdForRawCoord(evaluation.rawCoord);
  const effectiveOutput =
    outputId === undefined ? undefined : dataset.getEffectiveOutput(outputId);
  const scalarMetrics =
    outputId === undefined
      ? []
      : scalarMetricIds.flatMap((metricId): SmashBoxEvaluationScalarMetric[] => {
          const metric = dataset.getScalarMetric(outputId, metricId);

          return metric === undefined
            ? []
            : [
                {
                  metricId: metric.metric_id,
                  value: metric.value,
                  source: metric.source,
                  formulaId: metric.formula_id
                }
              ];
        });
  const notes =
    outputId === undefined || effectiveOutput === undefined
      ? ["No dataset lookup available"]
      : [];

  return {
    combinationId: combination.id,
    combinationLabel: combination.label,
    directionKey,
    directionLabel: formatSmashBoxDirectionLabel(directionKey),
    rawCoord: evaluation.rawCoord,
    activeBank: evaluation.activeBank,
    xSource: describeAxisSource(
      evaluation.applied.xSource,
      evaluation.applied.xModifier
    ),
    ySource: describeAxisSource(
      evaluation.applied.ySource,
      evaluation.applied.yModifier
    ),
    ...(outputId === undefined ? {} : { outputId }),
    ...(effectiveOutput === undefined
      ? {}
      : {
          effectiveX: effectiveOutput.effective_x,
          effectiveY: effectiveOutput.effective_y,
          ...(effectiveOutput.angle_value === null
            ? {}
            : { angleDeg: effectiveOutput.angle_value }),
          ...(effectiveOutput.radius_value === null
            ? {}
            : { radius: effectiveOutput.radius_value })
        }),
    scalarMetrics,
    notes
  };
}

function describeAxisSource(source: string, modifier: string | undefined): string {
  return modifier === undefined ? source : `${source}:${modifier}`;
}
