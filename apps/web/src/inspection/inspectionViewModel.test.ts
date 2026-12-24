import { loadIndexedDatasetBundle } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import type { Profile, SingleSlotQuery } from "@senscope/domain";
import { createParsedDatasetBundle } from "../test/datasetFixtures";
import { buildAdvancedInspectionViewModel } from "./inspectionViewModel";
import type { InspectionContext } from "./types";

describe("advanced inspection view model", () => {
  it("displays raw absolute and center-relative coordinate formats", () => {
    const dataset = createInspectionDataset();

    const neutral = buildAdvancedInspectionViewModel(
      createContext({
        dataset,
        selection: {
          kind: "raw",
          rawCoord: {
            raw_x: 128,
            raw_y: 128
          }
        }
      })
    );
    const corner = buildAdvancedInspectionViewModel(
      createContext({
        dataset,
        selection: {
          kind: "raw",
          rawCoord: {
            raw_x: 255,
            raw_y: 0
          }
        }
      })
    );

    expect(neutral.coordinateFormats.rawAbsolute).toBe("(128, 128)");
    expect(neutral.coordinateFormats.centerRelative).toBe("dx=0, dy=0");
    expect(neutral.selection).toMatchObject({
      title: "Raw (128, 128)",
      subtitle: "Resolves to dataset output_id left_stick:neutral"
    });
    expect(corner.coordinateFormats.rawAbsolute).toBe("(255, 0)");
    expect(corner.coordinateFormats.centerRelative).toBe("dx=127, dy=-128");
  });

  it("shows explicit missing state when no output mapping exists", () => {
    const viewModel = buildAdvancedInspectionViewModel(
      createContext({
        selection: {
          kind: "raw",
          rawCoord: {
            raw_x: 3,
            raw_y: 4
          }
        }
      })
    );

    expect(viewModel.coordinateFormats.outputId).toBe("Missing");
    expect(viewModel.coordinateFormats.effective).toBe("Missing");
    expect(viewModel.equivalence.status).toBe("missing");
  });

  it("summarizes effective selections with multiple raw sources", () => {
    const viewModel = buildAdvancedInspectionViewModel(
      createContext({
        selection: {
          kind: "effective",
          outputId: "left_stick:right"
        }
      })
    );

    expect(viewModel.equivalence.rawSourceCount).toBe(2);
    expect(viewModel.equivalence.rawSources).toEqual([
      {
        raw_x: 200,
        raw_y: 128
      },
      {
        raw_x: 201,
        raw_y: 128
      }
    ]);
    expect(viewModel.selection.status).toBe("selected");
    expect(viewModel.selection).toMatchObject({
      title: "Dataset output_id left_stick:right",
      subtitle: "2 raw sources share this output_id"
    });
    expect(viewModel.equivalence.summary).toBe(
      "2 raw sources share this dataset output_id/effective output."
    );
  });

  it("builds a semantic matrix across all loaded maps", () => {
    const rawViewModel = buildAdvancedInspectionViewModel(
      createContext({
        selection: {
          kind: "raw",
          rawCoord: {
            raw_x: 200,
            raw_y: 128
          }
        }
      })
    );
    const effectiveViewModel = buildAdvancedInspectionViewModel(
      createContext({
        selection: {
          kind: "effective",
          outputId: "left_stick:right"
        }
      })
    );

    expect(rawViewModel.semanticMatrix.rows.map((row) => row.mapLabel)).toEqual([
      "Ground Movement",
      "Forward Attack"
    ]);
    expect(rawViewModel.semanticMatrix.rows[0]).toMatchObject({
      status: "resolved",
      outcomeLabels: ["Walk"]
    });
    expect(effectiveViewModel.semanticMatrix.rows[0]).toMatchObject({
      status: "mixed",
      outcomeLabels: ["Dash", "Walk"]
    });
  });

  it("evaluates selected raw coordinates against the current solver query", () => {
    const query: SingleSlotQuery = {
      query_id: "inspection-query",
      dataset_id: "test-left-stick",
      controller_family: "rectangle",
      input_source: "LEFT_STICK",
      target_direction_key: 6,
      search_space: "ALL_RAW_COORDS",
      hard_constraints: [
        {
          kind: "effective_range",
          constraint_id: "right-output",
          field: "effective_x",
          range: {
            min: 80
          }
        }
      ],
      soft_objectives: []
    };
    const dataset = createInspectionDataset();
    const result = {
      query_id: query.query_id,
      dataset_id: query.dataset_id,
      input_source: query.input_source,
      target_direction_key: query.target_direction_key,
      candidates_evaluated: 3,
      feasible_count: 2,
      candidates: [
        {
          raw_coord: {
            raw_x: 200,
            raw_y: 128
          },
          output_id: "left_stick:right",
          feasible: true,
          hard_constraint_results: [],
          objective_results: [],
          total_score: 0,
          notes: []
        }
      ],
      explanation: {
        hard_constraints_applied: ["right-output"],
        soft_objectives_applied: [],
        notes: []
      }
    };

    const viewModel = buildAdvancedInspectionViewModel(
      createContext({
        dataset,
        selection: {
          kind: "raw",
          rawCoord: {
            raw_x: 128,
            raw_y: 128
          }
        },
        solverSnapshot: {
          currentQuery: query,
          currentResult: result,
          activeCandidate: result.candidates[0],
          feasibleCandidates: result.candidates
        }
      })
    );

    expect(viewModel.queryFit.status).toBe("evaluated");
    if (viewModel.queryFit.status === "evaluated") {
      expect(viewModel.queryFit.feasible).toBe(false);
      expect(viewModel.queryFit.hardConstraintRows[0]).toMatchObject({
        id: "right-output",
        satisfied: false
      });
      expect(viewModel.queryFit.rank).toBeUndefined();
      expect(viewModel.queryFit.activeMatch).toBe(false);
    }
  });

  it("labels profile impact and different raw same effective comparison", () => {
    const dataset = createInspectionDataset();
    const profile: Profile = {
      profile_id: "profile",
      profile_format_version: 1,
      controller_family: "rectangle",
      dataset_id: "test-left-stick",
      modifiers: [
        {
          modifier_id: "modifier-1",
          label: "Modifier 1",
          outputs_by_direction: {
            "6": {
              raw_x: 201,
              raw_y: 128
            }
          },
          symmetry_mode: "NONE"
        }
      ]
    };

    const viewModel = buildAdvancedInspectionViewModel(
      createContext({
        dataset,
        profile,
        selection: {
          kind: "raw",
          rawCoord: {
            raw_x: 200,
            raw_y: 128
          }
        }
      })
    );

    expect(viewModel.profileImpact.wouldReplaceSelectedDirection).toBe(true);
    expect(viewModel.profileImpact.sameOutputAsSelectedDirection).toBe(true);
    expect(viewModel.comparison.flags).toContain(
      "Different raw, same effective output as profile assignment"
    );
  });

  it("lists multi-modifier assignment matches and compares against the active modifier", () => {
    const dataset = createInspectionDataset();
    const profile: Profile = {
      profile_id: "profile",
      profile_format_version: 1,
      controller_family: "rectangle",
      dataset_id: "test-left-stick",
      modifiers: [
        {
          modifier_id: "modifier-1",
          label: "Modifier 1",
          outputs_by_direction: {
            "6": {
              raw_x: 200,
              raw_y: 128
            }
          },
          symmetry_mode: "NONE"
        },
        {
          modifier_id: "modifier-2",
          label: "Modifier 2",
          outputs_by_direction: {
            "4": {
              raw_x: 200,
              raw_y: 128
            },
            "6": {
              raw_x: 128,
              raw_y: 128
            }
          },
          symmetry_mode: "NONE"
        }
      ]
    };

    const viewModel = buildAdvancedInspectionViewModel(
      createContext({
        dataset,
        profile,
        activeModifierId: "modifier-2",
        selectedDirectionKey: 6,
        selection: {
          kind: "raw",
          rawCoord: {
            raw_x: 200,
            raw_y: 128
          }
        }
      })
    );

    expect(viewModel.profileImpact.selectedDirectionLabel).toBe(
      "Modifier 2 / 6 - Right"
    );
    expect(viewModel.profileImpact.message).toBe(
      "Saving would replace Modifier 2 / 6 - Right."
    );
    expect(viewModel.profileImpact.assignmentMatches).toEqual([
      {
        modifierId: "modifier-1",
        modifierLabel: "Modifier 1",
        directionKey: 6,
        directionLabel: "6 - Right",
        rawCoord: {
          raw_x: 200,
          raw_y: 128
        }
      },
      {
        modifierId: "modifier-2",
        modifierLabel: "Modifier 2",
        directionKey: 4,
        directionLabel: "4 - Left",
        rawCoord: {
          raw_x: 200,
          raw_y: 128
        }
      }
    ]);
    expect(viewModel.comparison.items.at(-1)).toMatchObject({
      id: "profile-modifier-2-6",
      label: "Profile Modifier 2 / 6 - Right",
      rawCoord: {
        raw_x: 128,
        raw_y: 128
      }
    });
    expect(viewModel.comparison.flags).toContain(
      "Different effective output from profile assignment"
    );
  });
});

function createContext(
  overrides: Partial<InspectionContext> = {}
): InspectionContext {
  const dataset = overrides.dataset ?? createInspectionDataset();

  return {
    dataset,
    profile:
      overrides.profile ??
      {
        profile_id: "profile",
        profile_format_version: 1,
        controller_family: "rectangle",
        dataset_id: dataset.datasetId,
        modifiers: [
          {
            modifier_id: "modifier-1",
            label: "Modifier 1",
            outputs_by_direction: {},
            symmetry_mode: "NONE"
          }
        ]
      },
    activeModifierId: overrides.activeModifierId ?? "modifier-1",
    selectedDirectionKey: overrides.selectedDirectionKey ?? 6,
    selection: overrides.selection,
    semanticOverlay:
      overrides.semanticOverlay ??
      {
        visible: true,
        mapVariantId: "movement.ground",
        includedOutcomeLabels: [],
        opacity: 0.52
      },
    solverSnapshot:
      overrides.solverSnapshot ??
      {
        currentQuery: undefined,
        currentResult: undefined,
        activeCandidate: undefined,
        feasibleCandidates: []
      }
  };
}

function createInspectionDataset() {
  return loadIndexedDatasetBundle(
    createParsedDatasetBundle({
      manifest: {
        compiler: "test-compiler",
        compiler_version: "0.0.0",
        dataset_id: "test-left-stick",
        files: [],
        input_source: "LEFT_STICK",
        source: {
          file_count: 0,
          root: "data/source",
          total_size_bytes: 0
        },
        validation: {
          derived_metric_count: 4,
          effective_output_count: 3,
          fixture_result_count: 0,
          magnitude_mismatch_count: 0,
          raw_mapping_count: 4,
          raw_mapping_count_expected: 4
        }
      },
      effectiveOutputs: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_outputs: [
          makeOutput("left_stick:right", 100, 0, 0, 100),
          makeOutput("left_stick:neutral", 0, 0, 0, 0),
          makeOutput("left_stick:corner", 110, -110, -45, 120)
        ]
      },
      rawToEffective: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        raw_to_effective: [
          makeMapping(200, 128, "left_stick:right"),
          makeMapping(201, 128, "left_stick:right"),
          makeMapping(128, 128, "left_stick:neutral"),
          makeMapping(255, 0, "left_stick:corner")
        ]
      },
      effectiveEquivalence: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_equivalence: [
          {
            output_id: "left_stick:right",
            raw_sources: [
              {
                raw_x: 200,
                raw_y: 128
              },
              {
                raw_x: 201,
                raw_y: 128
              }
            ],
            raw_source_count: 2
          },
          makeEquivalence("left_stick:neutral", 128, 128),
          makeEquivalence("left_stick:corner", 255, 0)
        ]
      },
      derivedMetrics: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        metrics: [
          makeMetric("left_stick:right", "horizontal_component_magnitude", 100),
          makeMetric("left_stick:neutral", "horizontal_component_magnitude", 0),
          makeMetric("left_stick:corner", "horizontal_component_magnitude", 110),
          makeMetric("left_stick:corner", "vertical_component_magnitude", 110)
        ],
        workbook_magnitude_verification: {
          row_count: 4,
          mismatch_count: 0,
          tolerance: 0.000001,
          mismatches: []
        }
      },
      ruleLegends: {
        dataset_id: "test-left-stick",
        rule_legends: [
          makeLegend("movement", "Walk", "#00AA00"),
          makeLegend("movement", "Dash", "#AA0000"),
          makeLegend("attack", "F-Tilt", "#0000AA")
        ]
      },
      mapVariants: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        map_variants: [
          makeMapVariant("movement.ground", "movement", "Ground Movement"),
          makeMapVariant("attack.forward", "attack", "Forward Attack")
        ]
      },
      resolvedOutcomeLookups: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        resolved_outcome_lookups: [
          {
            map_variant_id: "movement.ground",
            input_source: "LEFT_STICK",
            strategy: "FIXTURE_EXTRACTED",
            outcomes_by_output_id: {
              "left_stick:right": "Walk",
              "left_stick:neutral": "No Action",
              "left_stick:corner": "Dash"
            },
            raw_overrides: [
              {
                raw_x: 201,
                raw_y: 128,
                outcome_label: "Dash",
                color_rgb: "#AA0000"
              }
            ]
          },
          {
            map_variant_id: "attack.forward",
            input_source: "LEFT_STICK",
            strategy: "FIXTURE_EXTRACTED",
            outcomes_by_output_id: {
              "left_stick:right": "F-Tilt",
              "left_stick:neutral": "Jab",
              "left_stick:corner": "F-Smash"
            },
            raw_overrides: []
          }
        ]
      },
      semanticFixtureResults: {
        dataset_id: "test-left-stick",
        semantic_fixture_results: []
      }
    })
  );
}

function makeOutput(
  outputId: string,
  effectiveX: number,
  effectiveY: number,
  angleValue: number,
  radiusValue: number
) {
  return {
    output_id: outputId,
    input_source: "LEFT_STICK",
    effective_x: effectiveX,
    effective_y: effectiveY,
    angle_value: angleValue,
    radius_value: radiusValue,
    angle_source: "mapped",
    radius_source: "mapped",
    uniqueness: "unique"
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

function makeEquivalence(outputId: string, rawX: number, rawY: number) {
  return {
    output_id: outputId,
    raw_sources: [
      {
        raw_x: rawX,
        raw_y: rawY
      }
    ],
    raw_source_count: 1
  };
}

function makeMetric(outputId: string, metricId: string, value: number) {
  return {
    output_id: outputId,
    metric_id: metricId,
    value,
    source: "TEST",
    formula_id: "test"
  };
}

function makeLegend(mapFamilyId: string, label: string, colorRgb: string) {
  return {
    map_family_id: mapFamilyId,
    sheet_name: "Standing",
    row: 1,
    label,
    color_rgb: colorRgb
  };
}

function makeMapVariant(
  mapVariantId: string,
  mapFamilyId: string,
  label: string
) {
  return {
    map_variant_id: mapVariantId,
    dataset_id: "test-left-stick",
    label,
    map_family_id: mapFamilyId,
    input_source: "LEFT_STICK",
    context: {
      state_group: "GROUNDED"
    },
    workbook_path: "test.xlsx",
    sheet_name: "Standing",
    png_paths: ["test.png"],
    source_authority: "AUTHORITATIVE_WORKBOOK"
  };
}
