import { describe, expect, it } from "vitest";
import { getSimplifiedQueryPreset, simplifiedQueryPresets } from "./presets";
import {
  allocateNextProObjectiveId,
  buildProQueryFromState,
  createDefaultProQueryState,
  createProObjectiveState,
  seedProQueryStateFromPreset
} from "./proQuery";

describe("pro query helpers", () => {
  it("allocates the next objective ID after the largest exact suffix", () => {
    const state = createDefaultProQueryState();
    state.objectives.push(
      createProObjectiveState("objective-2"),
      createProObjectiveState("objective-3")
    );
    state.objectives.splice(1, 1);

    expect(allocateNextProObjectiveId(state.objectives)).toBe("objective-4");
    expect(
      allocateNextProObjectiveId([
        createProObjectiveState("custom"),
        createProObjectiveState("objective-9-suffix")
      ])
    ).toBe("objective-1");
  });

  it("builds a default all-raw LEFT_STICK query", () => {
    const result = buildProQueryFromState({
      datasetId: "test-left-stick",
      state: createDefaultProQueryState()
    });

    expect(result.status).toBe("success");
    expect(result.status === "success" ? result.query : undefined).toMatchObject({
      query_id: "web-pro-single-slot-query",
      dataset_id: "test-left-stick",
      controller_family: "rectangle",
      input_source: "LEFT_STICK",
      target_direction_key: 6,
      hard_constraints: [],
      soft_objectives: [],
      search_space: "ALL_RAW_COORDS"
    });
  });

  it("builds raw, effective, and scalar hard constraints", () => {
    const state = createDefaultProQueryState();
    state.targetDirection = 8;
    state.hardConstraints.exactRawCoord = {
      rawX: "128",
      rawY: "200"
    };
    state.hardConstraints.rawRanges.raw_x = {
      min: "120",
      max: "220"
    };
    state.hardConstraints.effectiveRanges.effective_y = {
      min: "80",
      max: ""
    };
    state.hardConstraints.effectiveRanges.angle_value = {
      min: "70",
      max: "110"
    };
    state.hardConstraints.scalarMetricRanges.vertical_component_magnitude = {
      min: "90",
      max: ""
    };

    const result = buildProQueryFromState({
      datasetId: "test-left-stick",
      state
    });

    expect(result.status).toBe("success");
    expect(result.status === "success" ? result.query.hard_constraints : []).toEqual([
      expect.objectContaining({
        kind: "raw_coord",
        raw_coord: {
          raw_x: 128,
          raw_y: 200
        }
      }),
      expect.objectContaining({
        kind: "raw_range",
        axis: "raw_x",
        range: {
          min: 120,
          max: 220
        }
      }),
      expect.objectContaining({
        kind: "effective_range",
        field: "effective_y",
        range: {
          min: 80
        }
      }),
      expect.objectContaining({
        kind: "effective_range",
        field: "angle_value",
        range: {
          min: 70,
          max: 110
        }
      }),
      expect.objectContaining({
        kind: "scalar_metric_range",
        metric_id: "vertical_component_magnitude",
        range: {
          min: 90
        }
      })
    ]);
  });

  it("builds maximize, minimize, and target soft objectives", () => {
    const state = createDefaultProQueryState();
    state.objectives = [
      {
        ...createProObjectiveState("objective-1"),
        enabled: true,
        goal: "MAXIMIZE",
        sourceKind: "scalar_metric",
        scalarMetricId: "horizontal_component_magnitude",
        weight: "2"
      },
      {
        ...createProObjectiveState("objective-2"),
        enabled: true,
        goal: "MINIMIZE",
        sourceKind: "effective_field",
        effectiveField: "angle_value",
        weight: "0.5"
      },
      {
        ...createProObjectiveState("objective-3"),
        enabled: true,
        goal: "TARGET",
        sourceKind: "effective_field",
        effectiveField: "radius_value",
        targetValue: "100",
        weight: "1.5"
      }
    ];

    const result = buildProQueryFromState({
      datasetId: "test-left-stick",
      state
    });

    expect(result.status).toBe("success");
    expect(result.status === "success" ? result.query.soft_objectives : []).toEqual([
      expect.objectContaining({
        objective_id: "pro-objective-1",
        goal: "MAXIMIZE",
        source: {
          kind: "scalar_metric",
          metric_id: "horizontal_component_magnitude"
        },
        weight: 2
      }),
      expect.objectContaining({
        objective_id: "pro-objective-2",
        goal: "MINIMIZE",
        source: {
          kind: "effective_field",
          field: "angle_value"
        },
        weight: 0.5
      }),
      expect.objectContaining({
        objective_id: "pro-objective-3",
        goal: "TARGET",
        source: {
          kind: "effective_field",
          field: "radius_value"
        },
        target_value: 100,
        weight: 1.5
      })
    ]);
  });

  it("reports validation errors before query execution", () => {
    const state = createDefaultProQueryState();
    state.hardConstraints.exactRawCoord = {
      rawX: "128",
      rawY: ""
    };
    state.hardConstraints.rawRanges.raw_x = {
      min: "220",
      max: "120"
    };
    state.objectives = [
      {
        ...createProObjectiveState("objective-1"),
        enabled: true,
        goal: "TARGET",
        targetValue: "",
        weight: "0"
      }
    ];

    const result = buildProQueryFromState({
      datasetId: "test-left-stick",
      state
    });

    expect(result).toMatchObject({
      status: "error",
      errors: expect.arrayContaining([
        "Exact raw coordinate requires both X and Y.",
        "Raw X min must be less than or equal to max.",
        "Objective 1 weight must be greater than 0.",
        "Objective 1 target value is required."
      ])
    });
  });

  it("can seed pro state from an existing simplified preset", () => {
    const state = seedProQueryStateFromPreset(
      getSimplifiedQueryPreset("controlled-right-radius")
    );
    const result = buildProQueryFromState({
      datasetId: "test-left-stick",
      state
    });

    expect(result.status).toBe("success");
    expect(result.status === "success" ? result.query : undefined).toMatchObject({
      target_direction_key: 6,
      hard_constraints: [
        expect.objectContaining({
          kind: "effective_range",
          field: "effective_x",
          range: { min: 1 }
        }),
        expect.objectContaining({
          kind: "scalar_metric_range",
          metric_id: "angle_from_horizontal_deg",
          range: {
            min: -20,
            max: 20
          }
        }),
        expect.objectContaining({
          kind: "scalar_metric_range",
          metric_id: "capped_l2_output_magnitude",
          range: {
            min: 90,
            max: 110
          }
        })
      ],
      soft_objectives: [
        expect.objectContaining({
          goal: "TARGET",
          target_value: 100,
          source: {
            kind: "scalar_metric",
            metric_id: "capped_l2_output_magnitude"
          }
        })
      ]
    });
  });

  it("preserves ordinary preset clauses when seeded into Pro", () => {
    const presetIds = [
      "controlled-right-radius",
      "controlled-up-radius",
      "diagonal-up-right",
      "diagonal-down-right"
    ] as const;

    for (const presetId of presetIds) {
      const preset = simplifiedQueryPresets.find((candidate) => candidate.id === presetId)!;
      const result = buildProQueryFromState({
        datasetId: "test-left-stick",
        state: seedProQueryStateFromPreset(preset)
      });

      expect(result.status, presetId).toBe("success");
      if (result.status !== "success") {
        continue;
      }
      expect(result.query.target_direction_key).toBe(preset.targetDirectionKey);
      expect(result.query.hard_constraints).toEqual(
        expect.arrayContaining(
          preset.hardConstraints.map((constraint) =>
            expect.objectContaining({
              kind: constraint.kind,
              ...( "field" in constraint ? { field: constraint.field } : {}),
              ...( "metric_id" in constraint
                ? { metric_id: constraint.metric_id }
                : {}),
              ...( "range" in constraint ? { range: constraint.range } : {})
            })
          )
        )
      );
      expect(result.query.soft_objectives).toEqual(
        expect.arrayContaining(
          preset.softObjectives.map((objective) =>
            expect.objectContaining({
              goal: objective.goal,
              source: objective.source,
              weight: objective.weight,
              ...(objective.goal === "TARGET"
                ? { target_value: objective.target_value }
                : {})
            })
          )
        )
      );
    }
  });

  it("can seed pro state from a pro-only debug preset", () => {
    const state = seedProQueryStateFromPreset(
      getSimplifiedQueryPreset("debug-near-neutral")
    );
    const result = buildProQueryFromState({
      datasetId: "test-left-stick",
      state
    });

    expect(result.status).toBe("success");
    expect(result.status === "success" ? result.query : undefined).toMatchObject({
      target_direction_key: 5,
      hard_constraints: [
        expect.objectContaining({
          kind: "raw_range",
          axis: "raw_x",
          range: {
            min: 120,
            max: 136
          }
        }),
        expect.objectContaining({
          kind: "raw_range",
          axis: "raw_y",
          range: {
            min: 120,
            max: 136
          }
        })
      ],
      soft_objectives: [
        expect.objectContaining({
          goal: "TARGET",
          target_value: 0
        })
      ]
    });
  });

  it("retains compound movement resolved_outcome constraints when seeding pro state", () => {
    const state = seedProQueryStateFromPreset(
      getSimplifiedQueryPreset("semantic-standing-ground-walk-not-dash-compound")
    );
    const result = buildProQueryFromState({
      datasetId: "test-left-stick",
      state
    });

    expect(state.hardConstraints.resolvedOutcome).toEqual({
      enabled: true,
      mapVariantId: "grounded_movements.standing.ground.tap_jump_off",
      outcomeLabel: "Walk",
      operator: "EQUALS"
    });
    expect(state.hardConstraints.additionalResolvedOutcomes).toEqual([
      expect.objectContaining({
        kind: "resolved_outcome",
        map_variant_id: "grounded_movements.standing.ground.tap_jump_off",
        outcome_label: "Dash",
        operator: "NOT_EQUALS"
      })
    ]);
    expect(result.status).toBe("success");
    expect(result.status === "success" ? result.query.hard_constraints : []).toEqual([
      expect.objectContaining({
        kind: "resolved_outcome",
        map_variant_id: "grounded_movements.standing.ground.tap_jump_off",
        outcome_label: "Walk",
        operator: "EQUALS"
      }),
      expect.objectContaining({
        kind: "resolved_outcome",
        map_variant_id: "grounded_movements.standing.ground.tap_jump_off",
        outcome_label: "Dash",
        operator: "NOT_EQUALS"
      })
    ]);
  });
});
