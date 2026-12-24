import { loadIndexedDatasetBundle, type IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import {
  evaluateSingleSlotCandidate,
  SingleSlotSolverError,
  solveSingleSlotQuery,
  solverPackageName,
  type SingleSlotSolverDataset
} from "./index.js";

describe("single-slot solver package", () => {
  it("exports package metadata", () => {
    expect(solverPackageName).toBe("@senscope/solver");
  });

  it("filters candidates by raw, effective, and scalar hard constraints", () => {
    const result = solveSingleSlotQuery(
      {
        query_id: "hard-filter-query",
        dataset_id: "solver-test",
        controller_family: "rectangle",
        input_source: "LEFT_STICK",
        target_direction_key: 6,
        search_space: "ALL_RAW_COORDS",
        hard_constraints: [
          {
            kind: "raw_range",
            constraint_id: "right-half",
            axis: "raw_x",
            range: {
              min: 128
            }
          },
          {
            kind: "effective_range",
            constraint_id: "positive-x-output",
            field: "effective_x",
            range: {
              min: 80
            }
          },
          {
            kind: "scalar_metric_range",
            constraint_id: "strong-horizontal",
            metric_id: "horizontal_component_magnitude",
            range: {
              min: 80
            }
          }
        ],
        soft_objectives: []
      },
      createSolverDataset()
    );

    expect(result.candidates_evaluated).toBe(5);
    expect(result.feasible_count).toBe(2);
    expect(result.candidates.map((candidate) => candidate.raw_coord)).toEqual([
      {
        raw_x: 200,
        raw_y: 128
      },
      {
        raw_x: 201,
        raw_y: 128
      }
    ]);
    expect(result.best_candidate?.output_id).toBe("left_stick:right");
  });

  it("supports explicit candidate subsets and exact raw-coordinate constraints", () => {
    const result = solveSingleSlotQuery(
      {
        query_id: "subset-query",
        dataset_id: "solver-test",
        controller_family: "rectangle",
        input_source: "LEFT_STICK",
        target_direction_key: 8,
        search_space: "CANDIDATE_SUBSET",
        candidate_subset: [
          {
            raw_x: 128,
            raw_y: 200
          },
          {
            raw_x: 128,
            raw_y: 200
          },
          {
            raw_x: 42,
            raw_y: 42
          }
        ],
        hard_constraints: [
          {
            kind: "raw_coord",
            constraint_id: "exact-up-raw",
            raw_coord: {
              raw_x: 128,
              raw_y: 200
            }
          }
        ],
        soft_objectives: []
      },
      createSolverDataset()
    );

    expect(result.candidates_evaluated).toBe(2);
    expect(result.feasible_count).toBe(1);
    expect(result.best_candidate?.raw_coord).toEqual({
      raw_x: 128,
      raw_y: 200
    });
  });

  it("fails closed when required hard values are missing or null", () => {
    const dataset = createSolverDataset();
    const missingMetric = solveSingleSlotQuery(
      {
        query_id: "missing-metric-query",
        dataset_id: "solver-test",
        controller_family: "rectangle",
        input_source: "LEFT_STICK",
        target_direction_key: 6,
        search_space: "CANDIDATE_SUBSET",
        candidate_subset: [
          {
            raw_x: 128,
            raw_y: 200
          }
        ],
        hard_constraints: [
          {
            kind: "scalar_metric_range",
            constraint_id: "missing-special",
            metric_id: "special_capped_l2_vector_magnitude",
            range: {
              min: 1
            }
          }
        ],
        soft_objectives: []
      },
      dataset
    );
    const nullAngle = solveSingleSlotQuery(
      {
        query_id: "null-angle-query",
        dataset_id: "solver-test",
        controller_family: "rectangle",
        input_source: "LEFT_STICK",
        target_direction_key: 6,
        search_space: "CANDIDATE_SUBSET",
        candidate_subset: [
          {
            raw_x: 128,
            raw_y: 128
          }
        ],
        hard_constraints: [
          {
            kind: "effective_range",
            constraint_id: "known-angle",
            field: "angle_value",
            range: {
              min: -1,
              max: 1
            }
          }
        ],
        soft_objectives: []
      },
      dataset
    );

    expect(missingMetric.feasible_count).toBe(0);
    expect(nullAngle.feasible_count).toBe(0);
  });

  it("filters candidates by resolved semantic outcome constraints", () => {
    const equals = solveSingleSlotQuery(
      {
        query_id: "semantic-equals-query",
        dataset_id: "solver-test",
        controller_family: "rectangle",
        input_source: "LEFT_STICK",
        target_direction_key: 6,
        search_space: "ALL_RAW_COORDS",
        hard_constraints: [
          {
            kind: "resolved_outcome",
            constraint_id: "must-walk",
            map_variant_id: "test.semantic",
            outcome_label: "Walk",
            operator: "EQUALS"
          }
        ],
        soft_objectives: []
      },
      createSolverDataset()
    );
    const notEquals = solveSingleSlotQuery(
      {
        query_id: "semantic-not-equals-query",
        dataset_id: "solver-test",
        controller_family: "rectangle",
        input_source: "LEFT_STICK",
        target_direction_key: 6,
        search_space: "ALL_RAW_COORDS",
        hard_constraints: [
          {
            kind: "resolved_outcome",
            constraint_id: "not-dash",
            map_variant_id: "test.semantic",
            outcome_label: "Dash",
            operator: "NOT_EQUALS"
          }
        ],
        soft_objectives: []
      },
      createSolverDataset()
    );

    expect(equals.feasible_count).toBe(1);
    expect(equals.best_candidate?.raw_coord).toEqual({
      raw_x: 200,
      raw_y: 128
    });
    expect(equals.best_candidate?.hard_constraint_results[0]).toMatchObject({
      satisfied: true,
      value: {
        actual_outcome: "Walk",
        expected_outcome: "Walk",
        operator: "EQUALS"
      }
    });
    expect(notEquals.candidates.map((candidate) => candidate.raw_coord)).toEqual([
      {
        raw_x: 50,
        raw_y: 128
      },
      {
        raw_x: 128,
        raw_y: 128
      },
      {
        raw_x: 128,
        raw_y: 200
      },
      {
        raw_x: 200,
        raw_y: 128
      }
    ]);
  });

  it("ranks feasible candidates with weighted soft objectives", () => {
    const result = solveSingleSlotQuery(
      {
        query_id: "ranking-query",
        dataset_id: "solver-test",
        controller_family: "rectangle",
        input_source: "LEFT_STICK",
        target_direction_key: 6,
        search_space: "ALL_RAW_COORDS",
        hard_constraints: [],
        soft_objectives: [
          {
            goal: "MAXIMIZE",
            objective_id: "max-horizontal",
            source: {
              kind: "scalar_metric",
              metric_id: "horizontal_component_magnitude"
            },
            weight: 1
          },
          {
            goal: "TARGET",
            objective_id: "prefer-right-radius",
            source: {
              kind: "effective_field",
              field: "radius_value"
            },
            target_value: 100,
            weight: 0.5
          }
        ]
      },
      createSolverDataset()
    );

    expect(result.best_candidate?.output_id).toBe("left_stick:right");
    expect(result.candidates.slice(0, 2).map((candidate) => candidate.raw_coord)).toEqual([
      {
        raw_x: 200,
        raw_y: 128
      },
      {
        raw_x: 201,
        raw_y: 128
      }
    ]);
    expect(result.best_candidate?.objective_results).toHaveLength(2);
  });

  it("keeps deterministic candidate ordering and scores for the current single-slot ranking behavior", () => {
    const result = solveSingleSlotQuery(
      {
        query_id: "ranking-stability-query",
        dataset_id: "solver-test",
        controller_family: "rectangle",
        input_source: "LEFT_STICK",
        target_direction_key: 6,
        search_space: "ALL_RAW_COORDS",
        hard_constraints: [],
        soft_objectives: [
          {
            goal: "MAXIMIZE",
            objective_id: "max-horizontal",
            source: {
              kind: "scalar_metric",
              metric_id: "horizontal_component_magnitude"
            },
            weight: 1
          },
          {
            goal: "TARGET",
            objective_id: "prefer-right-radius",
            source: {
              kind: "effective_field",
              field: "radius_value"
            },
            target_value: 100,
            weight: 0.5
          }
        ]
      },
      createSolverDataset()
    );

    expect(
      result.candidates.map((candidate) => ({
        raw_coord: candidate.raw_coord,
        output_id: candidate.output_id,
        total_score: candidate.total_score
      }))
    ).toEqual([
      {
        raw_coord: {
          raw_x: 200,
          raw_y: 128
        },
        output_id: "left_stick:right",
        total_score: 100
      },
      {
        raw_coord: {
          raw_x: 201,
          raw_y: 128
        },
        output_id: "left_stick:right",
        total_score: 100
      },
      {
        raw_coord: {
          raw_x: 50,
          raw_y: 128
        },
        output_id: "left_stick:left",
        total_score: 70
      },
      {
        raw_coord: {
          raw_x: 128,
          raw_y: 128
        },
        output_id: "left_stick:neutral",
        total_score: 0
      },
      {
        raw_coord: {
          raw_x: 128,
          raw_y: 200
        },
        output_id: "left_stick:up",
        total_score: -5
      }
    ]);
    expect(result.explanation.notes).toEqual([
      "Scanned all raw LEFT_STICK mappings.",
      "Hard constraints were applied as mandatory feasibility filters.",
      "Soft objectives affected ranking only."
    ]);
  });

  it("scores missing soft objective values neutrally with notes", () => {
    const result = solveSingleSlotQuery(
      {
        query_id: "missing-soft-query",
        dataset_id: "solver-test",
        controller_family: "rectangle",
        input_source: "LEFT_STICK",
        target_direction_key: 5,
        search_space: "CANDIDATE_SUBSET",
        candidate_subset: [
          {
            raw_x: 128,
            raw_y: 128
          }
        ],
        hard_constraints: [],
        soft_objectives: [
          {
            goal: "MAXIMIZE",
            objective_id: "missing-soft-metric",
            source: {
              kind: "scalar_metric",
              metric_id: "special_capped_l2_vector_magnitude"
            },
            weight: 1
          }
        ]
      },
      createSolverDataset()
    );

    expect(result.best_candidate?.total_score).toBe(0);
    expect(result.best_candidate?.objective_results[0]).toMatchObject({
      objective_id: "missing-soft-metric",
      value: null,
      score: 0
    });
    expect(result.best_candidate?.notes.join(" ")).toContain(
      "Soft objective metric was missing"
    );
  });

  it("evaluates one raw coordinate and returns failed hard constraints", () => {
    const candidate = evaluateSingleSlotCandidate(
      {
        query_id: "single-candidate-query",
        dataset_id: "solver-test",
        controller_family: "rectangle",
        input_source: "LEFT_STICK",
        target_direction_key: 6,
        search_space: "ALL_RAW_COORDS",
        hard_constraints: [
          {
            kind: "effective_range",
            constraint_id: "positive-x-output",
            field: "effective_x",
            range: {
              min: 80
            }
          },
          {
            kind: "resolved_outcome",
            constraint_id: "must-walk",
            map_variant_id: "test.semantic",
            outcome_label: "Walk",
            operator: "EQUALS"
          }
        ],
        soft_objectives: [
          {
            goal: "MAXIMIZE",
            objective_id: "max-horizontal",
            source: {
              kind: "scalar_metric",
              metric_id: "horizontal_component_magnitude"
            },
            weight: 1
          }
        ]
      },
      createSolverDataset(),
      {
        raw_x: 128,
        raw_y: 200
      }
    );

    expect(candidate.feasible).toBe(false);
    expect(candidate.output_id).toBe("left_stick:up");
    expect(candidate.objective_results).toEqual([]);
    expect(candidate.hard_constraint_results).toMatchObject([
      {
        constraint_id: "positive-x-output",
        satisfied: false,
        value: 0
      },
      {
        constraint_id: "must-walk",
        satisfied: false,
        value: {
          actual_outcome: "Jump",
          expected_outcome: "Walk",
          operator: "EQUALS"
        }
      }
    ]);
    expect(candidate.notes.join(" ")).toContain("outside the required range");
  });

  it("rejects dataset mismatches and non-left-stick datasets", () => {
    const dataset = createSolverDataset();
    expect(() =>
      solveSingleSlotQuery(
        {
          query_id: "bad-dataset-query",
          dataset_id: "other-dataset",
          controller_family: "rectangle",
          input_source: "LEFT_STICK",
          target_direction_key: 6,
          search_space: "ALL_RAW_COORDS",
          hard_constraints: [],
          soft_objectives: []
        },
        dataset
      )
    ).toThrow(SingleSlotSolverError);

    expect(() =>
      solveSingleSlotQuery(
        {
          query_id: "bad-source-query",
          dataset_id: "solver-test",
          controller_family: "rectangle",
          input_source: "LEFT_STICK",
          target_direction_key: 6,
          search_space: "ALL_RAW_COORDS",
          hard_constraints: [],
          soft_objectives: []
        },
        {
          ...dataset,
          inputSource: "C_STICK_TILT"
        } as SingleSlotSolverDataset
      )
    ).toThrow("M4 solver only supports LEFT_STICK");
  });
});

function createSolverDataset(): IndexedDataset {
  return loadIndexedDatasetBundle({
    manifest: {
      compiler: "test-compiler",
      compiler_version: "0.0.0",
      dataset_id: "solver-test",
      files: [],
      input_source: "LEFT_STICK",
      source: {
        file_count: 0,
        root: "data/source",
        total_size_bytes: 0
      },
      validation: {
        derived_metric_count: 4,
        effective_output_count: 4,
        fixture_result_count: 0,
        magnitude_mismatch_count: 0,
        raw_mapping_count: 5,
        raw_mapping_count_expected: 5
      }
    },
    effectiveOutputs: {
      dataset_id: "solver-test",
      input_source: "LEFT_STICK",
      effective_outputs: [
        makeOutput("left_stick:right", 100, 0, 0, 100),
        makeOutput("left_stick:up", 0, 90, 90, 90),
        makeOutput("left_stick:left", -80, 0, 180, 80),
        makeOutput("left_stick:neutral", 0, 0, null, null)
      ]
    },
    rawToEffective: {
      dataset_id: "solver-test",
      input_source: "LEFT_STICK",
      raw_to_effective: [
        makeMapping(200, 128, "left_stick:right"),
        makeMapping(201, 128, "left_stick:right"),
        makeMapping(128, 200, "left_stick:up"),
        makeMapping(50, 128, "left_stick:left"),
        makeMapping(128, 128, "left_stick:neutral")
      ]
    },
    effectiveEquivalence: {
      dataset_id: "solver-test",
      input_source: "LEFT_STICK",
      effective_equivalence: [
        makeEquivalence("left_stick:right", [
          {
            raw_x: 200,
            raw_y: 128
          },
          {
            raw_x: 201,
            raw_y: 128
          }
        ]),
        makeEquivalence("left_stick:up", [
          {
            raw_x: 128,
            raw_y: 200
          }
        ]),
        makeEquivalence("left_stick:left", [
          {
            raw_x: 50,
            raw_y: 128
          }
        ]),
        makeEquivalence("left_stick:neutral", [
          {
            raw_x: 128,
            raw_y: 128
          }
        ])
      ]
    },
    derivedMetrics: {
      dataset_id: "solver-test",
      input_source: "LEFT_STICK",
      metrics: [
        makeMetric("left_stick:right", "horizontal_component_magnitude", 100),
        makeMetric("left_stick:up", "horizontal_component_magnitude", 0),
        makeMetric("left_stick:left", "horizontal_component_magnitude", 80),
        makeMetric("left_stick:neutral", "horizontal_component_magnitude", 0)
      ],
      workbook_magnitude_verification: {
        row_count: 5,
        mismatch_count: 0,
        tolerance: 0.000001,
        mismatches: []
      }
    },
    fixtureResults: {
      dataset_id: "solver-test",
      fixture_results: []
    },
    ruleLegends: {
      dataset_id: "solver-test",
      rule_legends: [
        {
          map_family_id: "test",
          sheet_name: "Standing",
          row: 1,
          label: "Walk",
          color_rgb: "#FF0000"
        }
      ]
    },
    mapVariants: {
      dataset_id: "solver-test",
      input_source: "LEFT_STICK",
      map_variants: [
        {
          map_variant_id: "test.semantic",
          dataset_id: "solver-test",
          label: "Test Semantic",
          map_family_id: "test",
          input_source: "LEFT_STICK",
          context: {
            state_group: "GROUNDED"
          },
          workbook_path: "test.xlsx",
          sheet_name: "Standing",
          png_paths: ["test.png"],
          source_authority: "AUTHORITATIVE_WORKBOOK"
        }
      ]
    },
    resolvedOutcomeLookups: {
      dataset_id: "solver-test",
      input_source: "LEFT_STICK",
      resolved_outcome_lookups: [
        {
          map_variant_id: "test.semantic",
          input_source: "LEFT_STICK",
          strategy: "FIXTURE_EXTRACTED",
          outcomes_by_output_id: {
            "left_stick:right": "Walk",
            "left_stick:up": "Jump",
            "left_stick:left": "Turnaround",
            "left_stick:neutral": "No Action"
          },
          raw_overrides: [
            {
              raw_x: 201,
              raw_y: 128,
              outcome_label: "Dash",
              color_rgb: "#990000"
            }
          ]
        }
      ]
    },
    semanticFixtureResults: {
      dataset_id: "solver-test",
      semantic_fixture_results: []
    }
  });
}

function makeOutput(
  outputId: string,
  effectiveX: number,
  effectiveY: number,
  angleValue: number | null,
  radiusValue: number | null
) {
  return {
    output_id: outputId,
    input_source: "LEFT_STICK",
    effective_x: effectiveX,
    effective_y: effectiveY,
    angle_value: angleValue,
    radius_value: radiusValue,
    angle_source: angleValue === null ? "unknown" : "mapped",
    radius_source: radiusValue === null ? "unknown" : "mapped",
    uniqueness: outputId === "left_stick:right" ? "non_unique" : "unique"
  };
}

function makeMapping(rawX: number, rawY: number, outputId: string) {
  return {
    input_source: "LEFT_STICK",
    raw_x: rawX,
    raw_y: rawY,
    output_id: outputId
  };
}

function makeEquivalence(
  outputId: string,
  rawSources: Array<{
    raw_x: number;
    raw_y: number;
  }>
) {
  return {
    output_id: outputId,
    raw_sources: rawSources,
    raw_source_count: rawSources.length
  };
}

function makeMetric(outputId: string, metricId: string, value: number | null) {
  return {
    output_id: outputId,
    metric_id: metricId,
    value,
    source: "TEST",
    formula_id: "test"
  };
}
