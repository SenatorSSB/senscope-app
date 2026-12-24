import type { IndexedDataset } from "@senscope/dataset";
import type { EffectiveOutput } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import { isWithinNoStrongInputEffectiveBounds } from "./noStrongInputThresholds";
import { filterScalarPresetOutputIdsThroughNoStrongInput } from "./scalarPresetNoStrongInputFilter";

describe("scalar preset no-strong-input filter", () => {
  it("filters selected scalar preset output IDs through no-strong-input bounds", () => {
    const dataset = mockDataset([
      effectiveOutput("kept-a", 84, 86),
      effectiveOutput("removed-x", 85, 0),
      effectiveOutput("removed-y", 0, -85)
    ]);

    const summary = filterScalarPresetOutputIdsThroughNoStrongInput({
      dataset,
      selectedPresetLabel: "Horizontal control distance",
      candidateOutputIds: ["kept-a", "removed-x", "removed-y"],
      sampleLimit: 3
    });

    expect(summary.originalCandidateCount).toBe(3);
    expect(summary.filteredCandidateCount).toBe(1);
    expect(summary.removedCount).toBe(2);
    expect(summary.sampleKeptOutputIds).toEqual(["kept-a"]);
    expect(summary.sampleRemovedOutputIds).toEqual(["removed-x", "removed-y"]);
  });

  it("kept samples satisfy bounds and removed samples fail a bound", () => {
    const dataset = mockDataset([
      effectiveOutput("kept-a", 0, 0),
      effectiveOutput("removed-x", -85, 0)
    ]);
    const summary = filterScalarPresetOutputIdsThroughNoStrongInput({
      dataset,
      selectedPresetLabel: "Horizontal control distance",
      candidateOutputIds: ["kept-a", "removed-x"],
      sampleLimit: 2
    });

    for (const outputId of summary.sampleKeptOutputIds) {
      expect(isWithinNoStrongInputEffectiveBounds(dataset.getEffectiveOutput(outputId)!))
        .toBe(true);
    }

    for (const outputId of summary.sampleRemovedOutputIds) {
      expect(isWithinNoStrongInputEffectiveBounds(dataset.getEffectiveOutput(outputId)!))
        .toBe(false);
    }
  });

  it("handles zero kept candidates cleanly", () => {
    const summary = filterScalarPresetOutputIdsThroughNoStrongInput({
      dataset: mockDataset([effectiveOutput("removed-y", 0, 87)]),
      selectedPresetLabel: "Vertical control distance",
      candidateOutputIds: ["removed-y"],
      sampleLimit: 3
    });

    expect(summary.filteredCandidateCount).toBe(0);
    expect(summary.removedCount).toBe(1);
    expect(summary.sampleKeptOutputIds).toEqual([]);
    expect(summary.sampleRemovedOutputIds).toEqual(["removed-y"]);
  });

  it("caps samples without changing counts", () => {
    const summary = filterScalarPresetOutputIdsThroughNoStrongInput({
      dataset: mockDataset([
        effectiveOutput("kept-a", 0, 0),
        effectiveOutput("kept-b", 1, 1),
        effectiveOutput("removed-a", 85, 0),
        effectiveOutput("removed-b", 0, 87)
      ]),
      selectedPresetLabel: "Horizontal control distance",
      candidateOutputIds: ["kept-a", "kept-b", "removed-a", "removed-b"],
      sampleLimit: 1
    });

    expect(summary.filteredCandidateCount).toBe(2);
    expect(summary.removedCount).toBe(2);
    expect(summary.sampleKeptOutputIds).toEqual(["kept-a"]);
    expect(summary.sampleRemovedOutputIds).toEqual(["removed-a"]);
  });

  it("keeps limitations out of final-outcome wording", () => {
    const summary = filterScalarPresetOutputIdsThroughNoStrongInput({
      dataset: mockDataset([]),
      selectedPresetLabel: "Horizontal control distance",
      candidateOutputIds: [],
      sampleLimit: 3
    });
    const text = summary.limitations.join(" ");

    expect(text).toMatch(/candidate safety bound/);
    expect(text).not.toMatch(/final_outcome/);
    expect(text).not.toMatch(/final gameplay outcome truth/);
  });

  it("does not expose full candidate export data", () => {
    const summary = filterScalarPresetOutputIdsThroughNoStrongInput({
      dataset: mockDataset([effectiveOutput("kept-a", 0, 0)]),
      selectedPresetLabel: "Horizontal control distance",
      candidateOutputIds: ["kept-a"],
      sampleLimit: 1
    });

    expect(summary).not.toHaveProperty("keptOutputIds");
    expect(summary).not.toHaveProperty("removedOutputIds");
    expect(summary).not.toHaveProperty("candidateSet");
  });
});

function mockDataset(effectiveOutputs: readonly EffectiveOutput[]): IndexedDataset {
  const effectiveOutputById = new Map(
    effectiveOutputs.map((output) => [output.output_id, output])
  );

  return {
    effectiveOutputs,
    indexes: {
      effectiveOutputById
    },
    getEffectiveOutput(outputId: string) {
      return effectiveOutputById.get(outputId);
    }
  } as unknown as IndexedDataset;
}

function effectiveOutput(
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
