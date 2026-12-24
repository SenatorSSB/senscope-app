import type { IndexedDataset } from "@senscope/dataset";
import type { EffectiveOutput } from "@senscope/domain";
import { isWithinNoStrongInputEffectiveBounds } from "./noStrongInputThresholds";

export type ScalarPresetNoStrongInputFilterDiagnostic = {
  severity: "warning";
  code: "effective_output_lookup_missing";
  message: string;
};

export type ScalarPresetNoStrongInputFilterSummary = {
  selectedPresetLabel: string;
  originalCandidateCount: number;
  filteredCandidateCount: number;
  removedCount: number;
  sampleKeptOutputIds: readonly string[];
  sampleRemovedOutputIds: readonly string[];
  diagnostics: readonly ScalarPresetNoStrongInputFilterDiagnostic[];
  limitations: readonly string[];
};

export type ScalarPresetNoStrongInputFilterInput = {
  dataset: IndexedDataset;
  selectedPresetLabel: string;
  candidateOutputIds: readonly string[];
  sampleLimit: number;
};

const filterLimitations = Object.freeze([
  "No-strong-input filtering is a candidate safety bound over dataset effective outputs.",
  "Filtering does not rank candidates or identify final gameplay actions.",
  "Only one selected scalar-derived preset is filtered at a time.",
  "Samples are capped for report display and are not full candidate exports."
] as const);

export function filterScalarPresetOutputIdsThroughNoStrongInput(
  input: ScalarPresetNoStrongInputFilterInput
): ScalarPresetNoStrongInputFilterSummary {
  const keptOutputIds: string[] = [];
  const removedOutputIds: string[] = [];
  const diagnostics: ScalarPresetNoStrongInputFilterDiagnostic[] = [];
  let missingEffectiveOutputs = 0;

  for (const outputId of input.candidateOutputIds) {
    const effectiveOutput = getEffectiveOutput(input.dataset, outputId);
    if (effectiveOutput === undefined) {
      missingEffectiveOutputs += 1;
      removedOutputIds.push(outputId);
      continue;
    }

    if (isWithinNoStrongInputEffectiveBounds(effectiveOutput)) {
      keptOutputIds.push(outputId);
    } else {
      removedOutputIds.push(outputId);
    }
  }

  if (missingEffectiveOutputs > 0) {
    diagnostics.push({
      severity: "warning",
      code: "effective_output_lookup_missing",
      message: `${missingEffectiveOutputs} selected scalar preset candidate(s) were removed because effective components were unavailable.`
    });
  }

  return Object.freeze({
    selectedPresetLabel: input.selectedPresetLabel,
    originalCandidateCount: input.candidateOutputIds.length,
    filteredCandidateCount: keptOutputIds.length,
    removedCount: removedOutputIds.length,
    sampleKeptOutputIds: Object.freeze(keptOutputIds.slice(0, input.sampleLimit)),
    sampleRemovedOutputIds: Object.freeze(
      removedOutputIds.slice(0, input.sampleLimit)
    ),
    diagnostics: Object.freeze(diagnostics),
    limitations: filterLimitations
  });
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
