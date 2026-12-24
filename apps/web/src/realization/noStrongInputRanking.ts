import type { IndexedDataset } from "@senscope/dataset";
import type { EffectiveOutput, ScalarMetricId } from "@senscope/domain";
import {
  isWithinNoStrongInputEffectiveBounds,
  noStrongInputEffectiveBounds
} from "./noStrongInputThresholds";

export type NoStrongInputRankedOutput = {
  outputId: string;
  metricValue: number;
};

export type NoStrongInputRankingDiagnostic = {
  severity: "warning" | "error";
  code:
    | "dataset_output_iteration_unavailable"
    | "effective_output_lookup_missing"
    | "ranking_metric_missing";
  message: string;
};

export type NoStrongInputRankingSummary = {
  rankingId: "strongest_horizontal_within_no_strong_input";
  label: "Strongest horizontal within envelope";
  metricId: "horizontal_component_magnitude";
  bounds: typeof noStrongInputEffectiveBounds;
  rankedOutputCount: number;
  topRankedOutputs: readonly NoStrongInputRankedOutput[];
  diagnostics: readonly NoStrongInputRankingDiagnostic[];
  limitations: readonly string[];
};

export type NoStrongInputRankingOptions = {
  sampleLimit?: number;
};

const defaultSampleLimit = 5;

const rankingLimitations = Object.freeze([
  "Strongest-within-envelope ranking is scalar ranking inside a conservative no-strong-input envelope.",
  "Ranking uses horizontal_component_magnitude only.",
  "Ranking does not identify final gameplay actions.",
  "Tie-breaks are deterministic by output_id ascending.",
  "Samples are capped for report display and are not full candidate exports."
] as const);

export function rankStrongestHorizontalWithinNoStrongInput(
  dataset: IndexedDataset,
  options: NoStrongInputRankingOptions = {}
): NoStrongInputRankingSummary {
  const diagnostics: NoStrongInputRankingDiagnostic[] = [];
  const effectiveOutputs = getDatasetEffectiveOutputs(dataset);
  const sampleLimit = options.sampleLimit ?? defaultSampleLimit;

  if (effectiveOutputs === undefined) {
    return freezeSummary({
      rankingId: "strongest_horizontal_within_no_strong_input",
      label: "Strongest horizontal within envelope",
      metricId: "horizontal_component_magnitude",
      bounds: noStrongInputEffectiveBounds,
      rankedOutputCount: 0,
      topRankedOutputs: [],
      diagnostics: [
        {
          severity: "error",
          code: "dataset_output_iteration_unavailable",
          message:
            "The dataset does not expose iterable effective outputs for no-strong-input ranking."
        }
      ],
      limitations: rankingLimitations
    });
  }

  const seenOutputIds = new Set<string>();
  const rankedOutputs: NoStrongInputRankedOutput[] = [];
  let missingEffectiveOutputs = 0;
  let missingMetricOutputs = 0;

  for (const output of effectiveOutputs) {
    if (seenOutputIds.has(output.output_id)) {
      continue;
    }
    seenOutputIds.add(output.output_id);

    const effectiveOutput = getEffectiveOutputForId(dataset, output);
    if (effectiveOutput === undefined) {
      missingEffectiveOutputs += 1;
      continue;
    }
    if (!isWithinNoStrongInputEffectiveBounds(effectiveOutput)) {
      continue;
    }

    const metric = dataset.getScalarMetric(
      output.output_id,
      "horizontal_component_magnitude" as ScalarMetricId
    );
    if (typeof metric?.value !== "number" || !Number.isFinite(metric.value)) {
      missingMetricOutputs += 1;
      continue;
    }

    rankedOutputs.push({
      outputId: output.output_id,
      metricValue: metric.value
    });
  }

  if (missingEffectiveOutputs > 0) {
    diagnostics.push({
      severity: "warning",
      code: "effective_output_lookup_missing",
      message: `${missingEffectiveOutputs} dataset output(s) were skipped because effective components were unavailable.`
    });
  }

  if (missingMetricOutputs > 0) {
    diagnostics.push({
      severity: "warning",
      code: "ranking_metric_missing",
      message: `${missingMetricOutputs} no-strong-input output(s) were skipped because horizontal_component_magnitude was unavailable.`
    });
  }

  rankedOutputs.sort((left, right) => {
    if (left.metricValue !== right.metricValue) {
      return right.metricValue - left.metricValue;
    }
    return left.outputId.localeCompare(right.outputId);
  });

  return freezeSummary({
    rankingId: "strongest_horizontal_within_no_strong_input",
    label: "Strongest horizontal within envelope",
    metricId: "horizontal_component_magnitude",
    bounds: noStrongInputEffectiveBounds,
    rankedOutputCount: rankedOutputs.length,
    topRankedOutputs: rankedOutputs.slice(0, sampleLimit),
    diagnostics,
    limitations: rankingLimitations
  });
}

function getDatasetEffectiveOutputs(
  dataset: IndexedDataset
): readonly EffectiveOutput[] | undefined {
  if (Array.isArray(dataset.effectiveOutputs)) {
    return dataset.effectiveOutputs;
  }

  const effectiveOutputById = dataset.indexes?.effectiveOutputById;
  if (effectiveOutputById instanceof Map) {
    return Array.from(effectiveOutputById.values());
  }

  return undefined;
}

function getEffectiveOutputForId(
  dataset: IndexedDataset,
  output: EffectiveOutput
): EffectiveOutput | undefined {
  const lookup = dataset.getEffectiveOutput;
  if (typeof lookup === "function") {
    return lookup.call(dataset, output.output_id) ?? output;
  }

  return output;
}

function freezeSummary(
  summary: Omit<
    NoStrongInputRankingSummary,
    "topRankedOutputs" | "diagnostics" | "limitations"
  > & {
    topRankedOutputs: readonly NoStrongInputRankedOutput[];
    diagnostics: readonly NoStrongInputRankingDiagnostic[];
    limitations: readonly string[];
  }
): NoStrongInputRankingSummary {
  return Object.freeze({
    ...summary,
    topRankedOutputs: Object.freeze(
      summary.topRankedOutputs.map((output) => Object.freeze({ ...output }))
    ),
    diagnostics: Object.freeze(
      summary.diagnostics.map((diagnostic) => Object.freeze({ ...diagnostic }))
    ),
    limitations: Object.freeze([...summary.limitations])
  });
}
