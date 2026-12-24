import type { IndexedDataset } from "@senscope/dataset";
import type { EffectiveOutput } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import { isWithinNoStrongInputEffectiveBounds } from "./noStrongInputThresholds";
import { rankStrongestHorizontalWithinNoStrongInput } from "./noStrongInputRanking";

describe("no-strong-input ranking", () => {
  it("only ranks outputs inside the no-strong-input envelope", () => {
    const dataset = mockDataset(
      [
        effectiveOutput("allowed-a", 84, 86),
        effectiveOutput("forbidden-x", 85, 0),
        effectiveOutput("forbidden-y", 0, 87)
      ],
      {
        "allowed-a": 84,
        "forbidden-x": 85,
        "forbidden-y": 0
      }
    );
    const summary = rankStrongestHorizontalWithinNoStrongInput(dataset);

    expect(summary.topRankedOutputs.map((output) => output.outputId)).toEqual([
      "allowed-a"
    ]);
    for (const output of summary.topRankedOutputs) {
      expect(isWithinNoStrongInputEffectiveBounds(dataset.getEffectiveOutput(output.outputId)!))
        .toBe(true);
    }
  });

  it("sorts by horizontal component magnitude descending", () => {
    const summary = rankStrongestHorizontalWithinNoStrongInput(
      mockDataset(
        [
          effectiveOutput("weak", 10, 0),
          effectiveOutput("strong", 84, 0),
          effectiveOutput("middle", 50, 0)
        ],
        {
          weak: 10,
          strong: 84,
          middle: 50
        }
      )
    );

    expect(summary.topRankedOutputs).toEqual([
      { outputId: "strong", metricValue: 84 },
      { outputId: "middle", metricValue: 50 },
      { outputId: "weak", metricValue: 10 }
    ]);
  });

  it("uses output_id ascending as deterministic tie-breaker", () => {
    const summary = rankStrongestHorizontalWithinNoStrongInput(
      mockDataset(
        [
          effectiveOutput("tie-b", 70, 0),
          effectiveOutput("tie-a", -70, 0)
        ],
        {
          "tie-b": 70,
          "tie-a": 70
        }
      )
    );

    expect(summary.topRankedOutputs.map((output) => output.outputId)).toEqual([
      "tie-a",
      "tie-b"
    ]);
  });

  it("caps top ranked outputs without changing ranked count", () => {
    const summary = rankStrongestHorizontalWithinNoStrongInput(
      mockDataset(
        [
          effectiveOutput("a", 10, 0),
          effectiveOutput("b", 20, 0),
          effectiveOutput("c", 30, 0)
        ],
        { a: 10, b: 20, c: 30 }
      ),
      { sampleLimit: 2 }
    );

    expect(summary.rankedOutputCount).toBe(3);
    expect(summary.topRankedOutputs).toHaveLength(2);
  });

  it("keeps limitations out of final-outcome and optimization wording", () => {
    const summary = rankStrongestHorizontalWithinNoStrongInput(
      mockDataset([], {})
    );
    const text = summary.limitations.join(" ");

    expect(text).toMatch(/scalar ranking inside a conservative no-strong-input envelope/);
    expect(text).not.toMatch(/final_outcome/);
    expect(text).not.toMatch(/multi-slot|global optimization/i);
  });
});

function mockDataset(
  effectiveOutputs: readonly EffectiveOutput[],
  horizontalMetrics: Record<string, number>
): IndexedDataset {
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
    },
    getScalarMetric(outputId: string) {
      const value = horizontalMetrics[outputId];
      return value === undefined
        ? undefined
        : { metric_id: "horizontal_component_magnitude", value };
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
