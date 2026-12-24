import { describe, expect, it } from "vitest";
import type { SingleSlotCandidate, SingleSlotQuery } from "@senscope/domain";
import { buildCandidateRankingExplanation } from "./solverRankingExplanation";

const baseQuery: SingleSlotQuery = {
  query_id: "ranking-query",
  dataset_id: "test-left-stick",
  controller_family: "rectangle",
  input_source: "LEFT_STICK",
  target_direction_key: 6,
  search_space: "ALL_RAW_COORDS",
  hard_constraints: [],
  soft_objectives: [
    {
      goal: "TARGET",
      objective_id: "target-radius",
      label: "Target radius",
      source: {
        kind: "effective_field",
        field: "radius_value"
      },
      target_value: 100,
      weight: 1.5
    }
  ]
};

const baseCandidate: SingleSlotCandidate = {
  raw_coord: {
    raw_x: 120,
    raw_y: 180
  },
  output_id: "left_stick:test",
  feasible: true,
  hard_constraint_results: [],
  objective_results: [],
  total_score: -15,
  notes: []
};

describe("candidate ranking explanation", () => {
  it("summarizes objective contribution when objective result data exists", () => {
    const explanation = buildCandidateRankingExplanation({
      query: baseQuery,
      candidate: {
        ...baseCandidate,
        objective_results: [
          {
            objective_id: "target-radius",
            goal: "TARGET",
            value: 110,
            score: -15,
            weight: 1.5
          }
        ]
      }
    });

    expect(explanation.status).toBe("available");
    expect(explanation.summary).toContain("Soft objectives contributed");
    expect(explanation.factors).toEqual([
      expect.objectContaining({
        id: "target-radius",
        label: "Target radius",
        value: "110",
        status: "available"
      })
    ]);
    expect(explanation.tieBreakerNote).toContain("lower raw_x");
  });

  it("returns explicit unavailable details when objective result data is missing", () => {
    const explanation = buildCandidateRankingExplanation({
      query: baseQuery,
      candidate: baseCandidate
    });

    expect(explanation.status).toBe("unavailable");
    expect(explanation.summary).toContain("Ranking details unavailable");
    expect(explanation.factors).toEqual([
      expect.objectContaining({
        id: "target-radius",
        value: "Unavailable",
        status: "unavailable"
      })
    ]);
  });

  it.each([
    { value: null, label: "null" },
    { value: undefined, label: "absent" }
  ])("marks a $label objective value unavailable while preserving solver details", ({ value }) => {
    const explanation = buildCandidateRankingExplanation({
      query: baseQuery,
      candidate: {
        ...baseCandidate,
        objective_results: [
          {
            objective_id: "target-radius",
            goal: "TARGET",
            value,
            score: 0,
            weight: 1.5,
            note: "Soft objective value was missing."
          }
        ]
      }
    });

    expect(explanation.status).toBe("unavailable");
    expect(explanation.summary).toContain("partially unavailable");
    expect(explanation.factors).toEqual([
      expect.objectContaining({
        value: "Unavailable",
        status: "unavailable",
        detail: expect.stringContaining("contribution 0")
      })
    ]);
    expect(explanation.factors[0]?.detail).toContain(
      "Soft objective value was missing."
    );
  });

  it("uses not-applicable fallback when no soft objectives were configured", () => {
    const explanation = buildCandidateRankingExplanation({
      query: {
        ...baseQuery,
        soft_objectives: []
      },
      candidate: baseCandidate
    });

    expect(explanation.status).toBe("not_applicable");
    expect(explanation.summary).toContain("No soft objectives");
    expect(explanation.summary).not.toContain("best possible");
    expect(explanation.factors).toEqual([]);
  });
});
