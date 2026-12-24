import type { IndexedDataset } from "@senscope/dataset";
import type { EffectiveOutput } from "@senscope/domain";
import {
  isWithinNoStrongInputEffectiveBounds,
  noStrongInputEffectiveBounds
} from "./noStrongInputThresholds";

export type NoStrongInputCandidateSetDiagnostic = {
  severity: "info" | "warning" | "error";
  code:
    | "dataset_output_iteration_unavailable"
    | "effective_output_lookup_missing"
    | "sample_limit_adjusted";
  message: string;
};

export type NoStrongInputCandidateSetSummary = {
  allowedOutputIdCount: number;
  forbiddenOutputIdCount: number;
  sampleAllowedOutputIds: readonly string[];
  sampleForbiddenOutputIds: readonly string[];
  bounds: typeof noStrongInputEffectiveBounds;
  diagnostics: readonly NoStrongInputCandidateSetDiagnostic[];
  limitations: readonly string[];
  inspectedOutputCount: number;
};

export type NoStrongInputCandidateSetOptions = {
  sampleLimit?: number;
};

const defaultSampleLimit = 8;

const noStrongInputCandidateSetLimitations = Object.freeze([
  "No-strong-input output_id summaries are candidate eligibility summaries over dataset effective outputs.",
  "They are not action labels and do not identify which gameplay action occurs.",
  "The combined envelope spans grounded attack, shield, and special contexts; it is not one simultaneous game state.",
  "Samples are capped for report display and are not full output_id exports."
] as const);

export function deriveNoStrongInputCandidateSetSummary(
  dataset: IndexedDataset,
  options: NoStrongInputCandidateSetOptions = {}
): NoStrongInputCandidateSetSummary {
  const diagnostics: NoStrongInputCandidateSetDiagnostic[] = [];
  const sampleLimit = normalizeSampleLimit(options.sampleLimit, diagnostics);
  const effectiveOutputs = getDatasetEffectiveOutputs(dataset);

  if (effectiveOutputs === undefined) {
    diagnostics.push({
      severity: "error",
      code: "dataset_output_iteration_unavailable",
      message:
        "The dataset does not expose iterable effective outputs for no-strong-input output_id derivation."
    });
    return freezeSummary({
      allowedOutputIdCount: 0,
      forbiddenOutputIdCount: 0,
      sampleAllowedOutputIds: [],
      sampleForbiddenOutputIds: [],
      bounds: noStrongInputEffectiveBounds,
      diagnostics,
      limitations: noStrongInputCandidateSetLimitations,
      inspectedOutputCount: 0
    });
  }

  const seenOutputIds = new Set<string>();
  const allowedOutputIds: string[] = [];
  const forbiddenOutputIds: string[] = [];
  let missingEffectiveOutputs = 0;

  for (const output of effectiveOutputs) {
    if (seenOutputIds.has(output.output_id)) {
      continue;
    }
    seenOutputIds.add(output.output_id);

    const effectiveOutput = getEffectiveOutputForId(dataset, output);
    if (!isEffectiveOutputLike(effectiveOutput)) {
      missingEffectiveOutputs += 1;
      continue;
    }

    if (isWithinNoStrongInputEffectiveBounds(effectiveOutput)) {
      allowedOutputIds.push(output.output_id);
    } else {
      forbiddenOutputIds.push(output.output_id);
    }
  }

  if (missingEffectiveOutputs > 0) {
    diagnostics.push({
      severity: "warning",
      code: "effective_output_lookup_missing",
      message: `${missingEffectiveOutputs} dataset output(s) were skipped because effective components were unavailable.`
    });
  }

  allowedOutputIds.sort(compareOutputIds);
  forbiddenOutputIds.sort(compareOutputIds);

  return freezeSummary({
    allowedOutputIdCount: allowedOutputIds.length,
    forbiddenOutputIdCount: forbiddenOutputIds.length,
    sampleAllowedOutputIds: allowedOutputIds.slice(0, sampleLimit),
    sampleForbiddenOutputIds: forbiddenOutputIds.slice(0, sampleLimit),
    bounds: noStrongInputEffectiveBounds,
    diagnostics,
    limitations: noStrongInputCandidateSetLimitations,
    inspectedOutputCount: seenOutputIds.size
  });
}

function normalizeSampleLimit(
  sampleLimit: number | undefined,
  diagnostics: NoStrongInputCandidateSetDiagnostic[]
): number {
  if (sampleLimit === undefined) {
    return defaultSampleLimit;
  }

  if (!Number.isInteger(sampleLimit) || sampleLimit < 0) {
    diagnostics.push({
      severity: "warning",
      code: "sample_limit_adjusted",
      message: "Invalid no-strong-input sample limit; using 0."
    });
    return 0;
  }

  return sampleLimit;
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

function isEffectiveOutputLike(
  output: EffectiveOutput | undefined
): output is EffectiveOutput {
  return (
    output !== undefined &&
    Number.isFinite(output.effective_x) &&
    Number.isFinite(output.effective_y)
  );
}

function compareOutputIds(left: string, right: string): number {
  return left.localeCompare(right);
}

function freezeSummary(
  summary: Omit<
    NoStrongInputCandidateSetSummary,
    "sampleAllowedOutputIds" | "sampleForbiddenOutputIds" | "diagnostics" | "limitations"
  > & {
    sampleAllowedOutputIds: readonly string[];
    sampleForbiddenOutputIds: readonly string[];
    diagnostics: readonly NoStrongInputCandidateSetDiagnostic[];
    limitations: readonly string[];
  }
): NoStrongInputCandidateSetSummary {
  return Object.freeze({
    ...summary,
    sampleAllowedOutputIds: Object.freeze([...summary.sampleAllowedOutputIds]),
    sampleForbiddenOutputIds: Object.freeze([...summary.sampleForbiddenOutputIds]),
    diagnostics: Object.freeze(
      summary.diagnostics.map((diagnostic) => Object.freeze({ ...diagnostic }))
    ),
    limitations: Object.freeze([...summary.limitations])
  });
}
