import type { IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import { semanticCandidateSetsToSmashBoxDesiredFunctions } from "./semanticTargetCandidateAdapter";
import {
  generateScalarThresholdCandidateSet,
  scalarMetricMatchesPredicate,
  type ScalarThresholdCandidateRequest
} from "./scalarThresholdCandidateGenerator";

describe("scalarMetricMatchesPredicate", () => {
  it("matches range min exclusive", () => {
    expect(
      scalarMetricMatchesPredicate(10, { kind: "range", min: 10 })
    ).toBe(false);
    expect(
      scalarMetricMatchesPredicate(11, { kind: "range", min: 10 })
    ).toBe(true);
  });

  it("matches range min inclusive", () => {
    expect(
      scalarMetricMatchesPredicate(10, {
        kind: "range",
        min: 10,
        includeMin: true
      })
    ).toBe(true);
  });

  it("matches range max exclusive", () => {
    expect(
      scalarMetricMatchesPredicate(10, { kind: "range", max: 10 })
    ).toBe(false);
    expect(
      scalarMetricMatchesPredicate(9, { kind: "range", max: 10 })
    ).toBe(true);
  });

  it("matches range max inclusive", () => {
    expect(
      scalarMetricMatchesPredicate(10, {
        kind: "range",
        max: 10,
        includeMax: true
      })
    ).toBe(true);
  });

  it("matches closed interval", () => {
    const predicate = {
      kind: "range",
      min: 10,
      max: 20,
      includeMin: true,
      includeMax: true
    } as const;

    expect(scalarMetricMatchesPredicate(9, predicate)).toBe(false);
    expect(scalarMetricMatchesPredicate(10, predicate)).toBe(true);
    expect(scalarMetricMatchesPredicate(15, predicate)).toBe(true);
    expect(scalarMetricMatchesPredicate(20, predicate)).toBe(true);
    expect(scalarMetricMatchesPredicate(21, predicate)).toBe(false);
  });

  it("matches equals", () => {
    expect(
      scalarMetricMatchesPredicate(42, { kind: "equals", value: 42 })
    ).toBe(true);
    expect(
      scalarMetricMatchesPredicate(42.1, { kind: "equals", value: 42 })
    ).toBe(false);
  });
});

describe("generateScalarThresholdCandidateSet", () => {
  it("generates output_id candidates for matching scalar metric values", () => {
    const result = generateScalarThresholdCandidateSet(
      mockDataset({
        outputIds: ["low-output", "high-output"],
        metrics: {
          "low-output": { horizontal_component_magnitude: 20 },
          "high-output": { horizontal_component_magnitude: 80 }
        }
      }),
      request({
        predicate: {
          kind: "range",
          min: 50,
          includeMin: true
        }
      })
    );

    expect(result.stats).toEqual({
      inspectedOutputs: 2,
      matchedOutputs: 1,
      skippedWithoutMetric: 0
    });
    expect(result.candidateSet?.candidates).toEqual([
      expect.objectContaining({
        candidateId: "fast-walk::high-output",
        outputId: "high-output",
        notes: expect.arrayContaining([
          "metricId: horizontal_component_magnitude",
          "predicate: range [50, +inf)"
        ])
      })
    ]);
  });

  it("excludes outputs without the metric", () => {
    const result = generateScalarThresholdCandidateSet(
      mockDataset({
        outputIds: ["with-metric", "without-metric"],
        metrics: {
          "with-metric": { horizontal_component_magnitude: 80 }
        }
      }),
      request({
        predicate: { kind: "range", min: 50, includeMin: true }
      })
    );

    expect(result.stats).toEqual({
      inspectedOutputs: 2,
      matchedOutputs: 1,
      skippedWithoutMetric: 1
    });
    expect(result.candidateSet?.candidates.map((candidate) => candidate.outputId)).toEqual([
      "with-metric"
    ]);
    expect(result.diagnostics).toEqual([
      expect.objectContaining({ code: "output_without_metric" })
    ]);
  });

  it("groups duplicate raw/equivalent records by output_id", () => {
    const result = generateScalarThresholdCandidateSet(
      mockDataset({
        outputIds: ["same-output", "same-output", "other-output"],
        metrics: {
          "same-output": { horizontal_component_magnitude: 70 },
          "other-output": { horizontal_component_magnitude: 80 }
        }
      }),
      request({
        predicate: { kind: "range", min: 50, includeMin: true }
      })
    );

    expect(result.stats.inspectedOutputs).toBe(2);
    expect(result.candidateSet?.candidates.map((candidate) => candidate.outputId)).toEqual([
      "same-output",
      "other-output"
    ]);
  });

  it("preserves acceptableCapabilities", () => {
    const result = generateScalarThresholdCandidateSet(
      mockDataset({
        outputIds: ["high-output"],
        metrics: {
          "high-output": { horizontal_component_magnitude: 80 }
        }
      }),
      request({
        acceptableCapabilities: ["x_axis_linear", "xy_multitilt"],
        predicate: { kind: "range", min: 50, includeMin: true }
      })
    );

    expect(result.candidateSet?.candidates[0]?.acceptableCapabilities).toEqual([
      "x_axis_linear",
      "xy_multitilt"
    ]);
  });

  it("writes scalar_threshold provenance", () => {
    const result = generateScalarThresholdCandidateSet(
      mockDataset({
        outputIds: ["high-output"],
        metrics: {
          "high-output": { horizontal_component_magnitude: 80 }
        }
      }),
      request()
    );

    expect(result.candidateSet?.provenance).toMatchObject({
      sourceKind: "scalar_threshold",
      sourceIds: ["horizontal_component_magnitude"]
    });
    expect(result.candidateSet?.provenance.description).toContain(
      "horizontal_component_magnitude"
    );
  });

  it("writes validation status and represents", () => {
    const result = generateScalarThresholdCandidateSet(
      mockDataset({
        outputIds: ["high-output"],
        metrics: {
          "high-output": { horizontal_component_magnitude: 80 }
        }
      }),
      request()
    );

    expect(result.candidateSet?.validation).toEqual({
      status: "authoritative_generated",
      represents: "candidate_seed"
    });
  });

  it("includes generatedFromDatasetId if dataset exposes it", () => {
    const result = generateScalarThresholdCandidateSet(
      mockDataset({
        datasetId: "mock-dataset",
        outputIds: ["high-output"],
        metrics: {
          "high-output": { horizontal_component_magnitude: 80 }
        }
      }),
      request()
    );

    expect(result.candidateSet?.provenance.generatedFromDatasetId).toBe(
      "mock-dataset"
    );
  });

  it("returns no_scalar_candidates when no output matches", () => {
    const result = generateScalarThresholdCandidateSet(
      mockDataset({
        outputIds: ["low-output"],
        metrics: {
          "low-output": { horizontal_component_magnitude: 20 }
        }
      }),
      request({
        predicate: { kind: "range", min: 50, includeMin: true }
      })
    );

    expect(result.candidateSet).toBeUndefined();
    expect(result.diagnostics).toEqual([
      expect.objectContaining({ code: "no_scalar_candidates" })
    ]);
  });

  it("returns metric_not_found when the metric is absent from all outputs", () => {
    const result = generateScalarThresholdCandidateSet(
      mockDataset({
        outputIds: ["output-a", "output-b"],
        metrics: {}
      }),
      request()
    );

    expect(result.candidateSet).toBeUndefined();
    expect(result.stats).toEqual({
      inspectedOutputs: 2,
      matchedOutputs: 0,
      skippedWithoutMetric: 2
    });
    expect(result.diagnostics).toEqual([
      expect.objectContaining({ code: "output_without_metric" }),
      expect.objectContaining({ code: "metric_not_found" }),
      expect.objectContaining({ code: "no_scalar_candidates" })
    ]);
  });

  it("rejects unsupported inputSource", () => {
    const result = generateScalarThresholdCandidateSet(
      mockDataset({
        outputIds: ["high-output"],
        metrics: {
          "high-output": { horizontal_component_magnitude: 80 }
        }
      }),
      {
        ...request(),
        inputSource: "RIGHT_STICK"
      } as unknown as ScalarThresholdCandidateRequest
    );

    expect(result.candidateSet).toBeUndefined();
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        severity: "error",
        code: "unsupported_input_source"
      })
    ]);
  });

  it("rejects empty acceptableCapabilities", () => {
    const result = generateScalarThresholdCandidateSet(
      mockDataset({
        outputIds: ["high-output"],
        metrics: {
          "high-output": { horizontal_component_magnitude: 80 }
        }
      }),
      request({ acceptableCapabilities: [] })
    );

    expect(result.candidateSet).toBeUndefined();
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        severity: "error",
        code: "missing_acceptable_capabilities"
      })
    ]);
  });

  it("rejects datasets without output iteration", () => {
    const result = generateScalarThresholdCandidateSet(
      {
        getScalarMetric() {
          return undefined;
        }
      } as unknown as IndexedDataset,
      request()
    );

    expect(result.candidateSet).toBeUndefined();
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        severity: "error",
        code: "dataset_output_iteration_unavailable"
      })
    ]);
  });

  it("does not mutate request or dataset-like input", () => {
    const dataset = mockDataset({
      outputIds: ["high-output"],
      metrics: {
        "high-output": { horizontal_component_magnitude: 80 }
      }
    });
    const scalarRequest = request({
      tags: ["movement"],
      notes: ["request note"]
    });
    const before = {
      dataset: JSON.stringify(dataset),
      request: JSON.stringify(scalarRequest)
    };

    generateScalarThresholdCandidateSet(dataset, scalarRequest);

    expect(JSON.stringify(dataset)).toBe(before.dataset);
    expect(JSON.stringify(scalarRequest)).toBe(before.request);
  });

  it("feeds generated candidates into the A15 adapter", () => {
    const generatorResult = generateScalarThresholdCandidateSet(
      mockDataset({
        outputIds: ["high-output"],
        metrics: {
          "high-output": { horizontal_component_magnitude: 80 }
        }
      }),
      request({
        acceptableCapabilities: ["x_axis_linear", "xy_multitilt"]
      })
    );

    const adapterResult = semanticCandidateSetsToSmashBoxDesiredFunctions([
      generatorResult.candidateSet!
    ]);

    expect(adapterResult.diagnostics).toEqual([]);
    expect(adapterResult.desiredFunctions).toEqual([
      expect.objectContaining({
        targetKind: "effective_output",
        candidates: [
          expect.objectContaining({
            outputId: "high-output",
            acceptableCapabilities: ["x_axis_linear", "xy_multitilt"]
          })
        ]
      })
    ]);
  });
});

type MockDatasetOptions = {
  datasetId?: string;
  outputIds: readonly string[];
  metrics: Record<string, Record<string, number | null | undefined>>;
};

function mockDataset(options: MockDatasetOptions): IndexedDataset {
  return {
    ...(options.datasetId === undefined ? {} : { datasetId: options.datasetId }),
    effectiveOutputs: options.outputIds.map((outputId) => ({
      output_id: outputId
    })),
    getScalarMetric(outputId: string, metricId: string) {
      const value = options.metrics[outputId]?.[metricId];
      return value === undefined
        ? undefined
        : {
            output_id: outputId,
            metric_id: metricId,
            value,
            source: "test",
            formula_id: "test"
          };
    }
  } as unknown as IndexedDataset;
}

function request(
  overrides: Partial<ScalarThresholdCandidateRequest> = {}
): ScalarThresholdCandidateRequest {
  return {
    requestId: "fast-walk",
    label: "Fast walk",
    inputSource: "LEFT_STICK",
    metricId: "horizontal_component_magnitude",
    predicate: {
      kind: "range",
      min: 50,
      includeMin: true
    },
    acceptableCapabilities: ["xy_multitilt"],
    ...overrides
  };
}
