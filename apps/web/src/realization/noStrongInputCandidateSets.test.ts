import type { IndexedDataset } from "@senscope/dataset";
import type { EffectiveOutput } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import { isWithinNoStrongInputEffectiveBounds } from "./noStrongInputThresholds";
import { deriveNoStrongInputCandidateSetSummary } from "./noStrongInputCandidateSets";

const outputs = [
  output("left_stick:allowed-b", 10, 10),
  output("left_stick:forbidden-x", 85, 0),
  output("left_stick:allowed-a", -84, -84),
  output("left_stick:forbidden-y", 0, 87),
  output("left_stick:allowed-c", 84, 86),
  output("left_stick:forbidden-negative-y", 0, -85)
] as const;

describe("no-strong-input candidate sets", () => {
  it("derives deterministic allowed and forbidden output_id summaries", () => {
    const summary = deriveNoStrongInputCandidateSetSummary(mockDataset(outputs), {
      sampleLimit: 2
    });

    expect(summary.allowedOutputIdCount).toBe(3);
    expect(summary.forbiddenOutputIdCount).toBe(3);
    expect(summary.sampleAllowedOutputIds).toEqual([
      "left_stick:allowed-a",
      "left_stick:allowed-b"
    ]);
    expect(summary.sampleForbiddenOutputIds).toEqual([
      "left_stick:forbidden-negative-y",
      "left_stick:forbidden-x"
    ]);
    expect(summary.inspectedOutputCount).toBe(6);
  });

  it("uses the B13 predicate for allowed and forbidden sample classification", () => {
    const dataset = mockDataset(outputs);
    const summary = deriveNoStrongInputCandidateSetSummary(dataset);

    for (const outputId of summary.sampleAllowedOutputIds) {
      const effectiveOutput = dataset.getEffectiveOutput(outputId);
      expect(effectiveOutput).toBeDefined();
      expect(isWithinNoStrongInputEffectiveBounds(effectiveOutput!)).toBe(true);
    }

    for (const outputId of summary.sampleForbiddenOutputIds) {
      const effectiveOutput = dataset.getEffectiveOutput(outputId);
      expect(effectiveOutput).toBeDefined();
      expect(isWithinNoStrongInputEffectiveBounds(effectiveOutput!)).toBe(false);
    }
  });

  it("caps samples without changing counts", () => {
    const summary = deriveNoStrongInputCandidateSetSummary(mockDataset(outputs), {
      sampleLimit: 1
    });

    expect(summary.allowedOutputIdCount).toBe(3);
    expect(summary.forbiddenOutputIdCount).toBe(3);
    expect(summary.sampleAllowedOutputIds).toHaveLength(1);
    expect(summary.sampleForbiddenOutputIds).toHaveLength(1);
  });

  it("preserves output_id strings rather than raw coordinate ids", () => {
    const summary = deriveNoStrongInputCandidateSetSummary(mockDataset(outputs));

    for (const outputId of [
      ...summary.sampleAllowedOutputIds,
      ...summary.sampleForbiddenOutputIds
    ]) {
      expect(outputId).toMatch(/^left_stick:/);
      expect(outputId).not.toMatch(/raw_x|raw_y|128,128/);
    }
  });

  it("deduplicates repeated output IDs deterministically", () => {
    const summary = deriveNoStrongInputCandidateSetSummary(
      mockDataset([
        output("left_stick:allowed-a", 0, 0),
        output("left_stick:allowed-a", 0, 0),
        output("left_stick:forbidden-x", 85, 0)
      ])
    );

    expect(summary.allowedOutputIdCount).toBe(1);
    expect(summary.forbiddenOutputIdCount).toBe(1);
    expect(summary.inspectedOutputCount).toBe(2);
  });

  it("keeps limitations in candidate eligibility language", () => {
    const summary = deriveNoStrongInputCandidateSetSummary(mockDataset(outputs));
    const text = summary.limitations.join(" ");

    expect(text).toMatch(/candidate eligibility summaries/);
    expect(text).toMatch(/not action labels/);
    expect(text).not.toMatch(/final_outcome/);
    expect(text).not.toMatch(/final gameplay outcome truth/);
  });

  it("reports unavailable dataset iteration instead of inventing traversal", () => {
    const dataset = {
      effectiveOutputs: undefined,
      indexes: undefined,
      getEffectiveOutput: () => undefined
    } as unknown as IndexedDataset;

    const summary = deriveNoStrongInputCandidateSetSummary(dataset);

    expect(summary.allowedOutputIdCount).toBe(0);
    expect(summary.forbiddenOutputIdCount).toBe(0);
    expect(summary.diagnostics).toContainEqual({
      severity: "error",
      code: "dataset_output_iteration_unavailable",
      message:
        "The dataset does not expose iterable effective outputs for no-strong-input output_id derivation."
    });
  });
});

function output(
  outputId: string,
  effectiveX: number,
  effectiveY: number
): EffectiveOutput {
  return {
    output_id: outputId,
    input_source: "LEFT_STICK",
    effective_x: effectiveX,
    effective_y: effectiveY,
    angle_value: null,
    radius_value: null,
    angle_source: "unknown",
    radius_source: "unknown",
    uniqueness: "non_unique"
  };
}

function mockDataset(effectiveOutputs: readonly EffectiveOutput[]): IndexedDataset {
  const byId = new Map(effectiveOutputs.map((entry) => [entry.output_id, entry]));

  return {
    effectiveOutputs,
    indexes: {
      effectiveOutputById: byId
    },
    getEffectiveOutput(outputId: string) {
      return byId.get(outputId);
    }
  } as unknown as IndexedDataset;
}
