import type { IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import {
  resolveOutputIdMembership,
  resolveSpecialOutputIdMembership,
  type OutputIdMembershipResolutionRequest
} from "./outputIdMembershipResolver.js";

describe("resolveSpecialOutputIdMembership", () => {
  it("keeps the special-name alias equivalent to the generic resolver", () => {
    const dataset = mockDataset({
      rawLookups: {
        "1,2": "out-a"
      }
    });
    const membershipRequest = request({
      source: {
        kind: "explicit_raw_coord_set",
        rawCoords: [{ raw_x: 1, raw_y: 2 }]
      }
    });

    expect(resolveSpecialOutputIdMembership(dataset, membershipRequest)).toEqual(
      resolveOutputIdMembership(dataset, membershipRequest)
    );
  });

  it("returns unique sorted IDs for explicit output_id sets", () => {
    const result = resolveSpecialOutputIdMembership(mockDataset(), request({
      source: {
        kind: "explicit_output_id_set",
        outputIds: ["out-b", "out-a", "out-b"]
      }
    }));

    expect(result.outputIds).toEqual(["out-a", "out-b"]);
    expect(result.stats.outputIdCount).toBe(2);
    expect(result.diagnostics).toEqual([]);
  });

  it("resolves explicit raw coord sets through dataset lookup", () => {
    const result = resolveSpecialOutputIdMembership(
      mockDataset({
        rawLookups: {
          "1,2": "out-a",
          "3,4": "out-b"
        }
      }),
      request({
        source: {
          kind: "explicit_raw_coord_set",
          rawCoords: [
            { raw_x: 1, raw_y: 2 },
            { raw_x: 3, raw_y: 4 }
          ]
        }
      })
    );

    expect(result.outputIds).toEqual(["out-a", "out-b"]);
    expect(result.stats).toMatchObject({
      inspectedRawCoords: 2,
      matchedRawCoords: 2,
      missingLookups: 0,
      outputIdCount: 2
    });
  });

  it("groups duplicate raw coords and same output_id membership", () => {
    const result = resolveSpecialOutputIdMembership(
      mockDataset({
        rawLookups: {
          "1,2": "out-a",
          "2,2": "out-a"
        }
      }),
      request({
        source: {
          kind: "explicit_raw_coord_set",
          rawCoords: [
            { raw_x: 1, raw_y: 2 },
            { raw_x: 1, raw_y: 2 },
            { raw_x: 2, raw_y: 2 }
          ]
        }
      })
    );

    expect(result.outputIds).toEqual(["out-a"]);
    expect(result.stats).toMatchObject({
      inspectedRawCoords: 3,
      matchedRawCoords: 3,
      outputIdCount: 1
    });
  });

  it("emits diagnostics for missing raw lookup", () => {
    const result = resolveSpecialOutputIdMembership(
      mockDataset({
        rawLookups: {
          "1,2": "out-a"
        }
      }),
      request({
        source: {
          kind: "explicit_raw_coord_set",
          rawCoords: [
            { raw_x: 1, raw_y: 2 },
            { raw_x: 8, raw_y: 9 }
          ]
        }
      })
    );

    expect(result.outputIds).toEqual(["out-a"]);
    expect(result.stats.missingLookups).toBe(1);
    expect(result.diagnostics).toEqual([
      expect.objectContaining({ code: "missing_raw_lookup" })
    ]);
  });

  it("resolves bounded raw rects through dataset lookup", () => {
    const result = resolveSpecialOutputIdMembership(
      mockDataset({
        rawLookups: {
          "1,1": "out-a",
          "1,2": "out-a",
          "2,1": "out-b",
          "2,2": "out-c"
        }
      }),
      request({
        source: {
          kind: "raw_rect",
          xMin: 1,
          xMax: 2,
          yMin: 1,
          yMax: 2
        }
      })
    );

    expect(result.outputIds).toEqual(["out-a", "out-b", "out-c"]);
    expect(result.stats.inspectedRawCoords).toBe(4);
  });

  it("diagnoses invalid raw rects", () => {
    const result = resolveSpecialOutputIdMembership(
      mockDataset(),
      request({
        source: {
          kind: "raw_rect",
          xMin: 5,
          xMax: 4,
          yMin: 0,
          yMax: 1
        }
      })
    );

    expect(result.outputIds).toEqual([]);
    expect(result.diagnostics).toEqual([
      expect.objectContaining({ code: "invalid_raw_rect" }),
      expect.objectContaining({ code: "no_output_id_membership" })
    ]);
  });

  it("caps large raw rects", () => {
    const result = resolveSpecialOutputIdMembership(
      mockDataset(),
      request({
        source: {
          kind: "raw_rect",
          xMin: 0,
          xMax: 255,
          yMin: 0,
          yMax: 255
        }
      })
    );

    expect(result.diagnostics).toEqual([
      expect.objectContaining({ code: "raw_rect_too_large" }),
      expect.objectContaining({ code: "no_output_id_membership" })
    ]);
  });

  it("unions compound OR child sets", () => {
    const result = resolveSpecialOutputIdMembership(mockDataset(), request({
      source: {
        kind: "compound",
        op: "OR",
        sources: [
          { kind: "explicit_output_id_set", outputIds: ["out-a"] },
          { kind: "explicit_output_id_set", outputIds: ["out-b", "out-a"] }
        ]
      }
    }));

    expect(result.outputIds).toEqual(["out-a", "out-b"]);
  });

  it("intersects compound AND child sets", () => {
    const result = resolveSpecialOutputIdMembership(mockDataset(), request({
      source: {
        kind: "compound",
        op: "AND",
        sources: [
          { kind: "explicit_output_id_set", outputIds: ["out-a", "out-b"] },
          { kind: "explicit_output_id_set", outputIds: ["out-b", "out-c"] }
        ]
      }
    }));

    expect(result.outputIds).toEqual(["out-b"]);
  });

  it("supports dataset metric predicates without raw recomputation", () => {
    const dataset = mockDataset({
      outputIds: ["out-a", "out-b"],
      metrics: {
        "out-a": { special_capped_l2_vector_magnitude: 60 },
        "out-b": { special_capped_l2_vector_magnitude: 90 }
      }
    });
    const result = resolveSpecialOutputIdMembership(dataset, request({
      source: {
        kind: "dataset_metric_predicate",
        metricId: "special_capped_l2_vector_magnitude",
        predicate: { kind: "range", min: 80, includeMin: true }
      }
    }));

    expect(result.outputIds).toEqual(["out-b"]);
    expect(result.stats.inspectedRawCoords).toBe(0);
  });

  it("does not mutate the request", () => {
    const membershipRequest = request({
      source: {
        kind: "explicit_raw_coord_set",
        rawCoords: [{ raw_x: 1, raw_y: 2 }]
      }
    });
    const before = JSON.stringify(membershipRequest);

    resolveSpecialOutputIdMembership(
      mockDataset({ rawLookups: { "1,2": "out-a" } }),
      membershipRequest
    );

    expect(JSON.stringify(membershipRequest)).toBe(before);
  });
});

type MockDatasetOptions = {
  rawLookups?: Record<string, string | undefined>;
  outputIds?: readonly string[];
  metrics?: Record<string, Record<string, number | null | undefined>>;
};

function mockDataset(options: MockDatasetOptions = {}): IndexedDataset {
  return {
    effectiveOutputs: (options.outputIds ?? []).map((outputId) => ({
      output_id: outputId
    })),
    getOutputIdForRawCoord(rawCoord: { raw_x: number; raw_y: number }) {
      return options.rawLookups?.[`${rawCoord.raw_x},${rawCoord.raw_y}`];
    },
    getScalarMetric(outputId: string, metricId: string) {
      const value = options.metrics?.[outputId]?.[metricId];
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
  overrides: Partial<OutputIdMembershipResolutionRequest> = {}
): OutputIdMembershipResolutionRequest {
  return {
    requestId: "membership-request",
    label: "Membership request",
    inputSource: "LEFT_STICK",
    source: {
      kind: "explicit_output_id_set",
      outputIds: ["out-a"]
    },
    ...overrides
  };
}
