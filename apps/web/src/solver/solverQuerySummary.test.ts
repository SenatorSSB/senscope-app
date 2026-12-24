import { describe, expect, it } from "vitest";
import type { SingleSlotQuery } from "@senscope/domain";
import {
  createCommittedSemanticIndexedDataset,
  createIndexedDataset
} from "../test/datasetFixtures";
import { buildSolverQuerySummary } from "./solverQuerySummary";

describe("solver query summary", () => {
  it("summarizes hard constraints and soft objectives deterministically", () => {
    const dataset = createIndexedDataset();
    const query: SingleSlotQuery = {
      query_id: "summary-test",
      dataset_id: dataset.datasetId,
      controller_family: "rectangle",
      input_source: "LEFT_STICK",
      target_direction_key: 6,
      search_space: "ALL_RAW_COORDS",
      hard_constraints: [
        {
          kind: "raw_range",
          constraint_id: "raw-x-floor",
          label: "Raw X floor",
          axis: "raw_x",
          range: {
            min: 90
          }
        },
        {
          kind: "effective_range",
          constraint_id: "radius-window",
          label: "Radius window",
          field: "radius_value",
          range: {
            min: 80,
            max: 120
          }
        }
      ],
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
          weight: 1
        }
      ]
    };

    const summary = buildSolverQuerySummary({
      dataset,
      query,
      queryLabel: "Current query"
    });

    expect(summary.status).toBe("ready");
    expect(summary.hardConstraintRows.map((row) => row.id)).toEqual([
      "raw-x-floor",
      "radius-window"
    ]);
    expect(summary.hardConstraintRows.map((row) => row.summary)).toEqual([
      "raw_x >= 90",
      "Radius 80 to 120"
    ]);
    expect(summary.softObjectiveRows).toEqual([
      expect.objectContaining({
        id: "target-radius",
        summary: "Target Radius = 100 (weight 1)",
        classifications: ["Soft objective", "Ranking objective"]
      })
    ]);
  });

  it("labels source-backed semantic requirements only when a promoted source match exists", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const query: SingleSlotQuery = {
      query_id: "semantic-summary",
      dataset_id: dataset.datasetId,
      controller_family: "rectangle",
      input_source: "LEFT_STICK",
      target_direction_key: 6,
      search_space: "ALL_RAW_COORDS",
      hard_constraints: [
        {
          kind: "resolved_outcome",
          constraint_id: "known-source",
          label: "Known semantic source",
          map_variant_id: "grounded_movements.standing.ground.tap_jump_off",
          outcome_label: "Walk",
          operator: "EQUALS"
        },
        {
          kind: "resolved_outcome",
          constraint_id: "unknown-source",
          label: "Unknown semantic source",
          map_variant_id: "unknown.map_variant",
          outcome_label: "Anything",
          operator: "EQUALS"
        }
      ],
      soft_objectives: []
    };

    const summary = buildSolverQuerySummary({
      dataset,
      query,
      queryLabel: "Current query"
    });

    expect(summary.sourceBackedSemanticRows).toHaveLength(1);
    expect(summary.sourceBackedSemanticRows[0]).toMatchObject({
      id: "known-source",
      sourceStatus: "source_backed_semantic_requirement",
      classifications: ["Hard constraint", "Source-backed semantic requirement"]
    });
    expect(
      summary.hardConstraintRows.find((row) => row.id === "unknown-source")
    ).toMatchObject({
      sourceStatus: "app_local_or_display_only",
      classifications: ["Hard constraint", "App-local semantic helper"]
    });
  });

  it("keeps raw/effective/output_id boundary notes explicit", () => {
    const dataset = createIndexedDataset();
    const summary = buildSolverQuerySummary({
      dataset,
      query: undefined,
      queryLabel: "Pending query"
    });

    expect(summary.status).toBe("unavailable");
    expect(summary.hardConstraintRows).toEqual([]);
    expect(summary.softObjectiveRows).toEqual([]);
    expect(summary.boundaryNotes).toEqual(
      expect.arrayContaining([
        expect.stringContaining("Raw coordinates are canonical storage truth"),
        expect.stringContaining("effective outputs and output_id"),
        expect.stringContaining("No-smash semantic scope remains")
      ])
    );
  });
});
