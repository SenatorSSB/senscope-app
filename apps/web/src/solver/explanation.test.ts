import { solveSingleSlotQuery, type SingleSlotSolverDataset } from "@senscope/solver";
import type { SingleSlotQuery, SingleSlotResult } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import { createIndexedDataset } from "../test/datasetFixtures";
import { buildCandidateExplanationViewModel } from "./explanation";

describe("candidate explanation view model", () => {
  it("joins candidate result rows with query labels and dataset values", () => {
    const dataset = createIndexedDataset();
    const query: SingleSlotQuery = {
      query_id: "explanation-query",
      dataset_id: dataset.datasetId,
      controller_family: "rectangle",
      input_source: "LEFT_STICK",
      target_direction_key: 1,
      search_space: "ALL_RAW_COORDS",
      hard_constraints: [
        {
          kind: "effective_range",
          constraint_id: "min-radius",
          label: "Minimum radius",
          field: "radius_value",
          range: {
            min: 100
          }
        }
      ],
      soft_objectives: [
        {
          goal: "TARGET",
          objective_id: "target-radius",
          label: "Prefer radius 100",
          source: {
            kind: "effective_field",
            field: "radius_value"
          },
          target_value: 100,
          weight: 1
        }
      ]
    };
    const result = solveSingleSlotQuery(query, dataset as SingleSlotSolverDataset);
    const candidate = result.best_candidate;

    expect(candidate).toBeDefined();

    const explanation = buildCandidateExplanationViewModel({
      candidate: candidate!,
      dataset,
      query,
      result
    });

    expect(explanation.summaryItems).toContainEqual({
      label: "Output ID",
      value: "left_stick:test"
    });
    expect(explanation.summaryItems).toContainEqual({
      label: "Raw coordinate",
      value: "(0, 0)"
    });
    expect(explanation.eligibilityRows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "eligibility",
          value: "Accepted"
        })
      ])
    );
    expect(explanation.effectiveRows.find((row) => row.id === "radius-value")).toMatchObject({
      value: "120",
      detail: "source: mapped"
    });
    expect(
      explanation.scalarMetricRows.find(
        (row) => row.id === "capped_l2_output_magnitude"
      )
    ).toMatchObject({
      value: "120",
      detail: "source: EFFECTIVE_COMPONENTS; formula: test-capped-l2"
    });
    expect(explanation.hardConstraintRows).toEqual([
      expect.objectContaining({
        label: "Minimum radius",
        status: "pass",
        value: "120",
        detail: "radius_value >= 100"
      })
    ]);
    expect(explanation.objectiveRows).toEqual([
      expect.objectContaining({
        label: "Prefer radius 100",
        value: "120",
        detail: "Target Radius = 100; weight 1; contribution -20"
      })
    ]);
    expect(explanation.rankingSummary).toContain("Soft objectives");
    expect(explanation.rankingTieBreakerNote).toContain("lower raw_x");
  });

  it("keeps missing metric caveats visible", () => {
    const dataset = createIndexedDataset();
    const query: SingleSlotQuery = {
      query_id: "missing-soft-query",
      dataset_id: dataset.datasetId,
      controller_family: "rectangle",
      input_source: "LEFT_STICK",
      target_direction_key: 5,
      search_space: "ALL_RAW_COORDS",
      hard_constraints: [],
      soft_objectives: [
        {
          goal: "MAXIMIZE",
          objective_id: "missing-special",
          label: "Max special magnitude",
          source: {
            kind: "scalar_metric",
            metric_id: "special_capped_l2_vector_magnitude"
          },
          weight: 1
        }
      ]
    };
    const result = solveSingleSlotQuery(query, dataset as SingleSlotSolverDataset);
    const explanation = buildCandidateExplanationViewModel({
      candidate: result.best_candidate!,
      dataset,
      query,
      result
    });

    expect(explanation.objectiveRows).toEqual([
      expect.objectContaining({
        label: "Max special magnitude",
        value: "Unavailable",
        note: "Soft objective metric was missing."
      })
    ]);
    expect(explanation.caveats).toContain(
      "missing-special: Soft objective metric was missing."
    );
    expect(
      explanation.scalarMetricRows.find(
        (row) => row.id === "special_capped_l2_vector_magnitude"
      )
    ).toMatchObject({
      value: "Unavailable",
      note: "Metric was not present in the dataset."
    });
  });

  it("uses explicit unavailable text when output/effective values are missing", () => {
    const dataset = createIndexedDataset();
    const query: SingleSlotQuery = {
      query_id: "missing-output-query",
      dataset_id: dataset.datasetId,
      controller_family: "rectangle",
      input_source: "LEFT_STICK",
      target_direction_key: 6,
      search_space: "ALL_RAW_COORDS",
      hard_constraints: [],
      soft_objectives: [
        {
          goal: "MAXIMIZE",
          objective_id: "maximize-radius",
          label: "Maximize radius",
          source: {
            kind: "effective_field",
            field: "radius_value"
          },
          weight: 1
        }
      ]
    };
    const candidate = {
      raw_coord: {
        raw_x: 255,
        raw_y: 255
      },
      feasible: true,
      hard_constraint_results: [],
      objective_results: [],
      total_score: 0,
      notes: []
    };
    const result: SingleSlotResult = {
      query_id: query.query_id,
      dataset_id: query.dataset_id,
      input_source: query.input_source,
      target_direction_key: query.target_direction_key,
      candidates_evaluated: 1,
      feasible_count: 1,
      candidates: [candidate],
      best_candidate: candidate,
      explanation: {
        hard_constraints_applied: [],
        soft_objectives_applied: ["maximize-radius"],
        notes: []
      }
    };

    const explanation = buildCandidateExplanationViewModel({
      candidate,
      dataset,
      query,
      result
    });

    expect(explanation.summaryItems).toContainEqual({
      label: "Output ID",
      value: "Unavailable"
    });
    expect(explanation.effectiveRows.find((row) => row.id === "effective-x-y")).toMatchObject({
      value: "Unavailable"
    });
    expect(explanation.objectiveRows).toEqual([
      expect.objectContaining({
        id: "maximize-radius",
        value: "Unavailable"
      })
    ]);
    expect(explanation.rankingSummary).toContain("Ranking details unavailable");
  });
});
