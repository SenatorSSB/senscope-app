import { describe, expect, it } from "vitest";
import {
  compiledSemanticMembershipSchema,
  compiledSemanticSourceCandidateSchema,
  compilerManifestSchema,
  derivedMetricsArtifactSchema,
  directionKeySchema,
  directionOutputKeySchema,
  effectiveEquivalenceArtifactSchema,
  effectiveOutputEquivalenceSchema,
  effectiveOutputsArtifactSchema,
  effectiveOutputSchema,
  fixtureResultsArtifactSchema,
  mapVariantsArtifactSchema,
  modifierDirectionalMapSchema,
  profileSchema,
  rawCoordSchema,
  rawToEffectiveArtifactSchema,
  rawToEffectiveMapSchema,
  resolvedOutcomeLookupsArtifactSchema,
  ruleLegendsArtifactSchema,
  scalarMetricIdSchema,
  semanticMembershipsArtifactSchema,
  semanticArtifactAuditSchema,
  semanticSourceCandidatesArtifactSchema,
  semanticSourcesArtifactSchema,
  semanticValidationResultsArtifactSchema,
  semanticFixtureResultsArtifactSchema,
  singleSlotHardConstraintSchema,
  singleSlotQuerySchema,
  singleSlotResultSchema,
  singleSlotSoftObjectiveSchema,
  sourceInventorySchema,
  stickInputSourceSchema
} from "./index.js";

describe("domain schemas", () => {
  it("accepts raw byte coordinates", () => {
    expect(rawCoordSchema.parse({ raw_x: 0, raw_y: 255 })).toEqual({
      raw_x: 0,
      raw_y: 255
    });
  });

  it("rejects invalid raw coordinates", () => {
    expect(() => rawCoordSchema.parse({ raw_x: -1, raw_y: 128 })).toThrow();
    expect(() => rawCoordSchema.parse({ raw_x: 128.5, raw_y: 128 })).toThrow();
    expect(() => rawCoordSchema.parse({ raw_x: 128, raw_y: 256 })).toThrow();
  });

  it("defines the accepted stick input sources", () => {
    expect(stickInputSourceSchema.options).toEqual([
      "LEFT_STICK",
      "C_STICK_TILT",
      "C_STICK_SMASH",
      "C_STICK_SPECIAL_UNKNOWN",
      "C_STICK_SPECIAL"
    ]);
  });

  it("defines scalar metric ids used by the compiler", () => {
    expect(scalarMetricIdSchema.options).toEqual([
      "horizontal_component_magnitude",
      "vertical_component_magnitude",
      "angle_from_horizontal_deg",
      "capped_l2_output_magnitude",
      "special_angle_from_horizontal_deg",
      "special_capped_l2_vector_magnitude"
    ]);
  });

  it("accepts the nine internal direction keys", () => {
    expect(directionKeySchema.parse(1)).toBe(1);
    expect(directionKeySchema.parse(9)).toBe(9);
    expect(() => directionKeySchema.parse(0)).toThrow();
    expect(() => directionKeySchema.parse(10)).toThrow();
  });

  it("accepts JSON object direction keys for profile outputs", () => {
    expect(directionOutputKeySchema.options).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
      "9"
    ]);
  });

  it("accepts effective outputs with mapped values", () => {
    expect(
      effectiveOutputSchema.parse({
        output_id: "left_stick:0001",
        input_source: "LEFT_STICK",
        effective_x: 80,
        effective_y: -24,
        angle_value: -16.699244,
        radius_value: 83.522452,
        angle_source: "mapped",
        radius_source: "mapped",
        uniqueness: "non_unique"
      })
    ).toMatchObject({
      output_id: "left_stick:0001",
      input_source: "LEFT_STICK"
    });
  });

  it("accepts raw-to-effective records", () => {
    expect(
      rawToEffectiveMapSchema.parse({
        input_source: "LEFT_STICK",
        raw_x: 128,
        raw_y: 128,
        output_id: "left_stick:neutral"
      })
    ).toEqual({
      input_source: "LEFT_STICK",
      raw_x: 128,
      raw_y: 128,
      output_id: "left_stick:neutral"
    });
  });

  it("requires equivalence counts to match raw sources", () => {
    const valid = effectiveOutputEquivalenceSchema.parse({
      output_id: "left_stick:neutral",
      raw_sources: [
        {
          raw_x: 128,
          raw_y: 128
        }
      ],
      raw_source_count: 1
    });

    expect(valid.raw_source_count).toBe(valid.raw_sources.length);

    expect(() =>
      effectiveOutputEquivalenceSchema.parse({
        output_id: "left_stick:neutral",
        raw_sources: [
          {
            raw_x: 128,
            raw_y: 128
          }
        ],
        raw_source_count: 2
      })
    ).toThrow("raw_source_count must match raw_sources.length");
  });

  it("validates source inventory aggregate counts", () => {
    const sourceFile = {
      path: "GC Left Stick Values & Vectors.xlsx",
      sha256: "0".repeat(64),
      size_bytes: 12
    };

    expect(
      sourceInventorySchema.parse({
        file_count: 1,
        files: [sourceFile],
        root: "/repo/data/source",
        total_size_bytes: 12
      })
    ).toMatchObject({
      file_count: 1
    });

    expect(() =>
      sourceInventorySchema.parse({
        file_count: 2,
        files: [sourceFile],
        root: "/repo/data/source",
        total_size_bytes: 12
      })
    ).toThrow("file_count must match files.length");
  });

  it("validates compiler artifact envelopes", () => {
    const effectiveOutput = {
      output_id: "left_stick:00001",
      input_source: "LEFT_STICK",
      effective_x: 0,
      effective_y: 80,
      angle_value: null,
      radius_value: null,
      angle_source: "unknown",
      radius_source: "unknown",
      uniqueness: "non_unique"
    };
    const rawCoord = {
      raw_x: 128,
      raw_y: 200
    };

    expect(
      compilerManifestSchema.parse({
        compiler: "senscope dataset compiler",
        compiler_version: "m0",
        dataset_id: "ssbu-13.0.1-gc-left-stick",
        files: ["manifest.json"],
        input_source: "LEFT_STICK",
        source: {
          file_count: 1,
          root: "/repo/data/source",
          total_size_bytes: 12
        },
        validation: {
          derived_metric_count: 6,
          effective_output_count: 1,
          fixture_result_count: 1,
          magnitude_mismatch_count: 0,
          raw_mapping_count: 1,
          raw_mapping_count_expected: 65536
        }
      })
    ).toMatchObject({
      compiler_version: "m0"
    });

    expect(
      effectiveOutputsArtifactSchema.parse({
        dataset_id: "ssbu-13.0.1-gc-left-stick",
        input_source: "LEFT_STICK",
        effective_outputs: [effectiveOutput]
      }).effective_outputs
    ).toHaveLength(1);

    expect(
      rawToEffectiveArtifactSchema.parse({
        dataset_id: "ssbu-13.0.1-gc-left-stick",
        input_source: "LEFT_STICK",
        raw_to_effective: [
          {
            input_source: "LEFT_STICK",
            ...rawCoord,
            output_id: "left_stick:00001"
          }
        ]
      }).raw_to_effective
    ).toHaveLength(1);

    expect(
      effectiveEquivalenceArtifactSchema.parse({
        dataset_id: "ssbu-13.0.1-gc-left-stick",
        input_source: "LEFT_STICK",
        effective_equivalence: [
          {
            output_id: "left_stick:00001",
            raw_source_count: 1,
            raw_sources: [rawCoord]
          }
        ]
      }).effective_equivalence
    ).toHaveLength(1);

    expect(
      derivedMetricsArtifactSchema.parse({
        dataset_id: "ssbu-13.0.1-gc-left-stick",
        input_source: "LEFT_STICK",
        metrics: [
          {
            output_id: "left_stick:00001",
            metric_id: "vertical_component_magnitude",
            value: 80,
            source: "EFFECTIVE_Y",
            formula_id: "component_magnitude:v1"
          }
        ],
        workbook_magnitude_verification: {
          row_count: 65536,
          mismatch_count: 0,
          tolerance: 0.0000001,
          mismatches: []
        }
      }).metrics
    ).toHaveLength(1);

    expect(
      fixtureResultsArtifactSchema.parse({
        dataset_id: "ssbu-13.0.1-gc-left-stick",
        fixture_results: [
          {
            height: 256,
            orientation_samples: {
              bottom_left_pixel: {
                raw_x: 0,
                raw_y: 0
              },
              top_left_pixel: {
                raw_x: 0,
                raw_y: 255
              }
            },
            path: "IO Stick Maps/example.png",
            status: "passed",
            width: 256
          }
        ]
      }).fixture_results
    ).toHaveLength(1);
  });

  it("validates neutral profile data", () => {
    const modifier = modifierDirectionalMapSchema.parse({
      modifier_id: "modifier-1",
      label: "Modifier 1",
      outputs_by_direction: {
        "5": {
          raw_x: 128,
          raw_y: 128
        },
        "6": {
          raw_x: 200,
          raw_y: 128
        }
      },
      symmetry_mode: "NONE",
      notes: ["Saved from a single-slot query."]
    });

    expect(modifier.outputs_by_direction["6"]).toEqual({
      raw_x: 200,
      raw_y: 128
    });

    expect(
      profileSchema.parse({
        profile_id: "profile-a",
        profile_format_version: 1,
        controller_family: "rectangle",
        dataset_id: "ssbu-13.0.1-gc-left-stick",
        modifiers: [modifier],
        notes: ["Neutral Senscope profile."]
      })
    ).toMatchObject({
      profile_id: "profile-a",
      profile_format_version: 1
    });
  });

  it("accepts sparse 9-way assignments including non-center neutral", () => {
    const parsed = profileSchema.parse({
      profile_id: "profile-a",
      profile_format_version: 1,
      controller_family: "rectangle",
      dataset_id: "ssbu-13.0.1-gc-left-stick",
      modifiers: [
        {
          modifier_id: "modifier-1",
          label: "Modifier 1",
          outputs_by_direction: {
            "1": {
              raw_x: 0,
              raw_y: 25
            },
            "5": {
              raw_x: 0,
              raw_y: 11
            },
            "9": {
              raw_x: 255,
              raw_y: 200
            }
          },
          symmetry_mode: "NONE"
        }
      ]
    });

    expect(parsed.modifiers[0]?.outputs_by_direction).toEqual({
      "1": {
        raw_x: 0,
        raw_y: 25
      },
      "5": {
        raw_x: 0,
        raw_y: 11
      },
      "9": {
        raw_x: 255,
        raw_y: 200
      }
    });
  });

  it("rejects malformed profile data", () => {
    expect(() =>
      modifierDirectionalMapSchema.parse({
        modifier_id: "modifier-1",
        label: "Modifier 1",
        outputs_by_direction: {
          "10": {
            raw_x: 128,
            raw_y: 128
          }
        },
        symmetry_mode: "NONE"
      })
    ).toThrow();

    expect(() =>
      profileSchema.parse({
        profile_id: "profile-a",
        profile_format_version: 1,
        controller_family: "rectangle",
        dataset_id: "ssbu-13.0.1-gc-left-stick",
        modifiers: [
          {
            modifier_id: "modifier-1",
            label: "Modifier 1",
            outputs_by_direction: {},
            symmetry_mode: "NONE"
          },
          {
            modifier_id: "modifier-1",
            label: "Modifier 1 duplicate",
            outputs_by_direction: {},
            symmetry_mode: "NONE"
          }
        ]
      })
    ).toThrow("modifier_id must be unique");

    expect(() =>
      profileSchema.parse({
        profile_id: "profile-a",
        profile_format_version: 1,
        controller_family: "rectangle",
        dataset_id: "ssbu-13.0.1-gc-left-stick",
        modifiers: [
          {
            modifier_id: "modifier-1",
            label: "Modifier 1",
            outputs_by_direction: {
              "6": {
                raw_x: 256,
                raw_y: 128
              }
            },
            symmetry_mode: "NONE"
          }
        ]
      })
    ).toThrow();
  });

  it("reports raw coordinate bounds on the offending profile fields", () => {
    const result = profileSchema.safeParse({
      profile_id: "profile-a",
      profile_format_version: 1,
      controller_family: "rectangle",
      dataset_id: "ssbu-13.0.1-gc-left-stick",
      modifiers: [
        {
          modifier_id: "modifier-1",
          label: "Modifier 1",
          outputs_by_direction: {
            "5": {
              raw_x: -1,
              raw_y: 11
            },
            "6": {
              raw_x: 200,
              raw_y: 256
            }
          },
          symmetry_mode: "NONE"
        }
      ]
    });

    expect(result.success).toBe(false);
    if (result.success) {
      throw new Error("expected invalid profile");
    }

    expect(result.error.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: ["modifiers", 0, "outputs_by_direction", "5", "raw_x"]
        }),
        expect.objectContaining({
          path: ["modifiers", 0, "outputs_by_direction", "6", "raw_y"]
        })
      ])
    );
  });

  it("validates single-slot hard constraints and soft objectives", () => {
    expect(
      singleSlotHardConstraintSchema.parse({
        kind: "scalar_metric_range",
        constraint_id: "min-horizontal",
        metric_id: "horizontal_component_magnitude",
        range: {
          min: 60
        }
      })
    ).toMatchObject({
      constraint_id: "min-horizontal"
    });

    expect(() =>
      singleSlotHardConstraintSchema.parse({
        kind: "effective_range",
        constraint_id: "empty-range",
        field: "radius_value",
        range: {}
      })
    ).toThrow("range must define at least min or max");

    expect(
      singleSlotSoftObjectiveSchema.parse({
        goal: "TARGET",
        objective_id: "prefer-special-mag",
        source: {
          kind: "scalar_metric",
          metric_id: "special_capped_l2_vector_magnitude"
        },
        target_value: 60,
        weight: 2
      })
    ).toMatchObject({
      objective_id: "prefer-special-mag"
    });

    expect(() =>
      singleSlotSoftObjectiveSchema.parse({
        goal: "TARGET",
        objective_id: "missing-target",
        source: {
          kind: "effective_field",
          field: "radius_value"
        },
        weight: 1
      })
    ).toThrow();
  });

  it("validates single-slot query and result envelopes", () => {
    expect(
      singleSlotQuerySchema.parse({
        query_id: "query-a",
        dataset_id: "ssbu-13.0.1-gc-left-stick",
        controller_family: "rectangle",
        input_source: "LEFT_STICK",
        target_direction_key: 6,
        hard_constraints: [],
        soft_objectives: [],
        search_space: "ALL_RAW_COORDS"
      })
    ).toMatchObject({
      target_direction_key: 6
    });

    expect(() =>
      singleSlotQuerySchema.parse({
        query_id: "query-b",
        dataset_id: "ssbu-13.0.1-gc-left-stick",
        controller_family: "rectangle",
        input_source: "LEFT_STICK",
        target_direction_key: 6,
        hard_constraints: [],
        soft_objectives: [],
        search_space: "CANDIDATE_SUBSET"
      })
    ).toThrow("candidate_subset is required");

    expect(
      singleSlotResultSchema.parse({
        query_id: "query-a",
        dataset_id: "ssbu-13.0.1-gc-left-stick",
        input_source: "LEFT_STICK",
        target_direction_key: 6,
        candidates_evaluated: 1,
        feasible_count: 0,
        candidates: [],
        explanation: {
          hard_constraints_applied: [],
          soft_objectives_applied: [],
          notes: ["No feasible candidates."]
        }
      })
    ).toMatchObject({
      candidates_evaluated: 1
    });
  });

  it("validates semantic final-outcome artifact wrappers", () => {
    expect(() =>
      ruleLegendsArtifactSchema.parse({
        dataset_id: "test-left-stick",
        rule_legends: [
          {
            map_family_id: "grounded_movements",
            sheet_name: "Standing",
            row: 13,
            label: "Walk",
            color_rgb: "#FF0000",
            raw_fill_encoding: "style=24;fill=10"
          }
        ]
      })
    ).not.toThrow();

    expect(() =>
      mapVariantsArtifactSchema.parse({
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        map_variants: [
          {
            map_variant_id: "grounded_movements.standing.ground.tap_jump_on",
            dataset_id: "test-left-stick",
            label: "Grounded Movements / Standing / Ground",
            map_family_id: "grounded_movements",
            input_source: "LEFT_STICK",
            context: {
              state_group: "GROUNDED",
              input_family: "MOVEMENT",
              movement_surface: "GROUND",
              tap_jump: "ON",
              source_state: "Standing"
            },
            workbook_path: "Grounded Movements/Values & Maps.xlsx",
            sheet_name: "Standing",
            png_paths: ["Standing/4 - Ground.png"],
            png_role: "semantic_source",
            semantic_lookup_policy: "allowed",
            source_authority: "AUTHORITATIVE_WORKBOOK"
          },
          {
            map_variant_id:
              "grounded_movements.walking.ground.at_edge.tap_jump_on",
            dataset_id: "test-left-stick",
            label: "Grounded Movements / Walking / Ground - At The Edge",
            map_family_id: "grounded_movements",
            input_source: "LEFT_STICK",
            context: {
              state_group: "GROUNDED",
              input_family: "MOVEMENT",
              movement_surface: "GROUND",
              tap_jump: "ON",
              source_state: "Walking",
              edge_context: "AT_EDGE"
            },
            workbook_path: "Grounded Movements/Values & Maps.xlsx",
            sheet_name: "Walking",
            png_paths: ["Walking/4 - Ground - At The Edge.png"],
            png_role: "semantic_source",
            semantic_lookup_policy: "allowed",
            source_authority: "AUTHORITATIVE_WORKBOOK"
          },
          {
            map_variant_id:
              "grounded_movements.dashing.dash.f16_onward.tap_jump_on",
            dataset_id: "test-left-stick",
            label: "Grounded Movements / Dashing / Dash / F16 Onward",
            map_family_id: "grounded_movements",
            input_source: "LEFT_STICK",
            context: {
              state_group: "GROUNDED",
              input_family: "MOVEMENT",
              source_state: "Dashing",
              dash_context: "DASH",
              frame_window: "F16_ONWARD",
              tap_jump: "ON",
              edge_context: "NONE"
            },
            workbook_path: "Grounded Movements/Values & Maps.xlsx",
            sheet_name: "Dashing",
            png_paths: ["Dashing/Dash/5 - F16 Onward.png"],
            png_role: "semantic_source",
            semantic_lookup_policy: "allowed",
            source_authority: "AUTHORITATIVE_WORKBOOK"
          }
        ]
      })
    ).not.toThrow();

    expect(() =>
      resolvedOutcomeLookupsArtifactSchema.parse({
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        resolved_outcome_lookups: [
          {
            map_variant_id: "grounded_movements.standing.ground.tap_jump_on",
            input_source: "LEFT_STICK",
            strategy: "FIXTURE_EXTRACTED",
            outcomes_by_output_id: {
              "left_stick:0001": "Walk"
            },
            raw_overrides: [
              {
                raw_x: 128,
                raw_y: 128,
                outcome_label: "No Action",
                color_rgb: "#FFFFFF"
              }
            ]
          }
        ]
      })
    ).not.toThrow();

    expect(() =>
      semanticFixtureResultsArtifactSchema.parse({
        dataset_id: "test-left-stick",
        semantic_fixture_results: [
          {
            map_variant_id: "grounded_movements.standing.ground.tap_jump_on",
            png_path: "Standing/4 - Ground.png",
            strategy: "FIXTURE_EXTRACTED",
            compared_pixels: 65_536,
            mismatched_pixels: 0,
            deterministic_by_output_id: true,
            raw_override_count: 1,
            png_role: "semantic_source",
            semantic_extraction_allowed: true
          },
          {
            map_variant_id: "grounded_attacks.standing.neutral",
            png_path:
              "Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png",
            strategy: "FIXTURE_BLOCKED_SHADOWED_PNG",
            compared_pixels: 65_536,
            mismatched_pixels: 0,
            deterministic_by_output_id: false,
            raw_override_count: 0,
            png_role: "visual_artifact_shadowed",
            semantic_extraction_allowed: false,
            notes: ["Semantic extraction is blocked for this fixture."]
          }
        ]
      })
    ).not.toThrow();

    expect(() =>
      semanticSourcesArtifactSchema.parse({
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        semantic_sources: [
          {
            source_id:
              "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
            registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick",
            source_kind: "validated_semantic_exclusion",
            requirement_label: "No-smash validated semantic exclusion",
            input_source: "LEFT_STICK",
            scope: "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK",
            context: "standing_neutral_grounded_attack",
            authority_kind: "rule_compiled_semantic_lookup",
            validation_status: "exact_clean_fixture_match",
            source_authority: "workbook_rules_and_labels",
            source_label_authority: "workbook_labels",
            source_workbook: "Grounded Attacks / Values & Maps.xlsx",
            source_sheet: "Standing",
            source_variant: "5 - Neutral",
            map_variant_id: "grounded_attacks.standing.neutral",
            map_variant_label: "Standing / 5 - Neutral",
            map_variant_header: "5 - Neutral",
            validation_fixture_path:
              "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png",
            limitations: ["No second semantic source is promoted."],
            validation_counts: {
              inspected_output_id_count: 10241,
              matched_output_id_count: 10241,
              mismatched_output_id_count: 0,
              deterministic_by_output_id: true,
              raw_override_count: 1
            },
            raw_override_summary: {
              raw_center_override: {
                raw_x: 128,
                raw_y: 128,
                effective_x: 0,
                effective_y: 0,
                override_source_label: "No Attack",
                output_equivalence_majority_source_label: "Jab",
                note: "Center override."
              }
            }
          }
        ]
      })
    ).not.toThrow();

    expect(() =>
      semanticSourcesArtifactSchema.parse({
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        semantic_sources: [
          {
            source_id:
              "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
            registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
            source_kind: "validated_resolved_outcome_membership",
            requirement_label:
              "Standing grounded movement outcome memberships — Ground (Tap Jump Off)",
            input_source: "LEFT_STICK",
            scope:
              "Grounded Movements / Standing / Ground (Tap Jump Off) / LEFT_STICK",
            context: "standing_grounded_movement_ground_tap_jump_off",
            authority_kind: "rule_compiled_semantic_lookup",
            validation_status: "exact_clean_fixture_match",
            source_authority: "workbook_rules_and_labels",
            source_label_authority: "workbook_labels",
            source_workbook: "Grounded Movements / Values & Maps.xlsx",
            source_sheet: "Standing",
            source_variant: "1 - Ground (Tap Jump Off)",
            map_variant_id: "grounded_movements.standing.ground.tap_jump_off",
            map_variant_label: "Standing / 1 - Ground (Tap Jump Off)",
            map_variant_header: "1 - Ground (Tap Jump Off)",
            validation_fixture_path:
              "Grounded Movements / Maps / Without Restrictor Gate / Standing / 1 - Ground (Tap Jump Off).png",
            limitations: [
              "Promoted as final resolved outcome memberships over output_id for Standing grounded movement only."
            ],
            validation_counts: {
              inspected_output_id_count: 10241,
              matched_output_id_count: 10241,
              mismatched_output_id_count: 0,
              deterministic_by_output_id: true,
              raw_override_count: 1
            },
            raw_override_summary: {
              raw_center_override: {
                raw_x: 128,
                raw_y: 128,
                effective_x: 0,
                effective_y: 0,
                override_source_label: "No Action",
                output_equivalence_majority_source_label: "Deadzone",
                note: "Center override."
              }
            }
          }
        ]
      })
    ).not.toThrow();

    expect(() =>
      semanticMembershipsArtifactSchema.parse({
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        artifact_version: "m0.semantic_memberships.v1",
        semantic_memberships: [
          {
            membership_id:
              "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1",
            source_id:
              "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
            registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick",
            input_source: "LEFT_STICK",
            membership_kind: "output_id_set",
            membership_version: "v1",
            source_outcome_label: "F-Smash",
            output_ids: ["left_stick:00001", "left_stick:00002"],
            output_id_count: 2,
            output_ids_sha256:
              "ec8e95f76f274828172cdd91288d4934a72f57f2ecf0d612cc65ae33f7e6f069",
            source_artifact: {
              artifact: "semantic_sources.left_stick.json",
              source_id:
                "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
              registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick"
            },
            validation_counts: {
              inspected_output_id_count: 10241,
              matched_output_id_count: 10241,
              mismatched_output_id_count: 0,
              deterministic_by_output_id: true,
              raw_override_count: 1
            }
          }
        ]
      })
    ).not.toThrow();

    expect(() =>
      semanticSourceCandidatesArtifactSchema.parse({
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        artifact_version: "m0.semantic_source_candidates.v1",
        semantic_source_candidates: [
          {
            candidate_id: "candidate.grounded_movements.standing.ground.tap_jump_on.v1",
            candidate_status: "unreviewed",
            promotion_status: "currently_promoted_reference",
            map_variant_id: "grounded_movements.standing.ground.tap_jump_on",
            map_family_id: "grounded_movements",
            map_variant_label: "Grounded Movements / Standing / Ground",
            input_source: "LEFT_STICK",
            context: {
              state_group: "GROUNDED",
              input_family: "MOVEMENT",
              movement_surface: "GROUND",
              tap_jump: "ON",
              source_state: "Standing"
            },
            source_authority_observed: "AUTHORITATIVE_WORKBOOK",
            png_role: "semantic_source",
            semantic_lookup_policy: "allowed",
            fixture_result_summary: {
              compared_pixels: 65536,
              mismatched_pixels: 0,
              deterministic_by_output_id: true,
              raw_override_count: 0,
              semantic_extraction_allowed: true,
              strategy: "FIXTURE_EXTRACTED"
            },
            resolved_lookup_available: true,
            notes: [
              "Inventory-only candidate record.",
              "Non-promoting artifact."
            ],
            promoted_source_reference: {
              source_id:
                "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
              registry_id:
                "no_smash_grounded_attacks_standing_neutral_left_stick",
              membership_id:
                "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1"
            }
          },
          {
            candidate_id: "candidate.grounded_attacks.standing.neutral.v1",
            candidate_status: "unreviewed",
            promotion_status: "currently_promoted_reference",
            map_variant_id: "grounded_attacks.standing.neutral",
            map_family_id: "grounded_attacks",
            map_variant_label: "Grounded Attacks / Standing / Neutral",
            input_source: "LEFT_STICK",
            context: {
              state_group: "GROUNDED",
              input_family: "ATTACK",
              source_state: "Standing"
            },
            source_authority_observed: "AUTHORITATIVE_WORKBOOK",
            png_role: "semantic_source",
            semantic_lookup_policy: "allowed",
            fixture_result_summary: {
              compared_pixels: 65536,
              mismatched_pixels: 0,
              deterministic_by_output_id: true,
              raw_override_count: 1,
              semantic_extraction_allowed: true,
              strategy: "FIXTURE_EXTRACTED"
            },
            resolved_lookup_available: true,
            notes: ["Already promoted no-smash source reference."],
            promoted_source_reference: {
              source_id:
                "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
              registry_id:
                "no_smash_grounded_attacks_standing_neutral_left_stick",
              membership_id:
                "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1"
            }
          },
          {
            candidate_id:
              "candidate.grounded_movements.dashing.dash.f15.tap_jump_off.v1",
            candidate_status: "unreviewed",
            promotion_status: "not_promoted",
            map_variant_id:
              "grounded_movements.dashing.dash.f15.tap_jump_off",
            map_family_id: "grounded_movements",
            map_variant_label:
              "Grounded Movements / Dashing / Dash / F15 (No Tap Jump)",
            input_source: "LEFT_STICK",
            context: {
              state_group: "GROUNDED",
              input_family: "MOVEMENT",
              source_state: "Dashing",
              dash_context: "DASH",
              frame_window: "F15",
              tap_jump: "OFF",
              edge_context: "NONE"
            },
            source_authority_observed: "AUTHORITATIVE_WORKBOOK",
            png_role: "semantic_source",
            semantic_lookup_policy: "allowed",
            fixture_result_summary: {
              compared_pixels: 65536,
              mismatched_pixels: 0,
              deterministic_by_output_id: true,
              raw_override_count: 1,
              semantic_extraction_allowed: true,
              strategy: "FIXTURE_EXTRACTED"
            },
            resolved_lookup_available: true,
            notes: ["Dashing Dash frame-window candidate; not promoted."]
          }
        ]
      })
    ).not.toThrow();

    expect(() =>
      semanticValidationResultsArtifactSchema.parse({
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        semantic_validation_results: []
      })
    ).not.toThrow();
  });

  it("rejects invalid semantic final-outcome artifact data", () => {
    expect(() =>
      mapVariantsArtifactSchema.parse({
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        map_variants: [
          {
            map_variant_id: "bad",
            dataset_id: "test-left-stick",
            label: "Bad",
            map_family_id: "bad",
            input_source: "C_STICK_TILT",
            context: {},
            workbook_path: "bad.xlsx",
            sheet_name: "Standing",
            png_paths: [],
            source_authority: "AUTHORITATIVE_WORKBOOK"
          }
        ]
      })
    ).toThrow();

    expect(() =>
      resolvedOutcomeLookupsArtifactSchema.parse({
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        resolved_outcome_lookups: [
          {
            map_variant_id: "bad",
            input_source: "LEFT_STICK",
            strategy: "FIXTURE_EXTRACTED",
            outcomes_by_output_id: {
              "": "Walk"
            },
            raw_overrides: [
              {
                raw_x: 256,
                raw_y: 128,
                outcome_label: "Walk",
                color_rgb: "red"
              }
            ]
          }
        ]
      })
    ).toThrow();

    expect(() =>
      semanticSourcesArtifactSchema.parse({
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        semantic_sources: [
          {
            source_id:
              "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
            registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick",
            source_kind: "not_a_real_source_kind",
            requirement_label: "No-smash validated semantic exclusion",
            input_source: "LEFT_STICK",
            scope: "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK",
            context: "standing_neutral_grounded_attack",
            authority_kind: "rule_compiled_semantic_lookup",
            validation_status: "exact_clean_fixture_match",
            source_authority: "workbook_rules_and_labels",
            source_label_authority: "workbook_labels",
            source_workbook: "Grounded Attacks / Values & Maps.xlsx",
            source_sheet: "Standing",
            source_variant: "5 - Neutral",
            map_variant_id: "grounded_attacks.standing.neutral",
            map_variant_label: "Standing / 5 - Neutral",
            map_variant_header: "5 - Neutral",
            validation_fixture_path:
              "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png",
            limitations: ["Invalid source kind sample."],
            validation_counts: {
              inspected_output_id_count: 10241,
              matched_output_id_count: 10241,
              mismatched_output_id_count: 0,
              deterministic_by_output_id: true,
              raw_override_count: 1
            },
            raw_override_summary: {
              raw_center_override: {
                raw_x: 128,
                raw_y: 128,
                effective_x: 0,
                effective_y: 0,
                override_source_label: "No Attack",
                output_equivalence_majority_source_label: "Jab",
                note: "Center override."
              }
            }
          }
        ]
      })
    ).toThrow();

    expect(() =>
      compiledSemanticMembershipSchema.parse({
        membership_id:
          "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1",
        source_id:
          "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
        registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick",
        input_source: "LEFT_STICK",
        membership_kind: "output_id_set",
        membership_version: "v1",
        output_ids: ["left_stick:00001", "left_stick:00002"],
        output_id_count: 1,
        output_ids_sha256:
          "ec8e95f76f274828172cdd91288d4934a72f57f2ecf0d612cc65ae33f7e6f069",
        source_artifact: {
          artifact: "semantic_sources.left_stick.json",
          source_id:
            "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
          registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick"
        },
        validation_counts: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        }
      })
    ).toThrow("output_id_count must match output_ids.length");

    expect(() =>
      compiledSemanticMembershipSchema.parse({
        membership_id:
          "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1",
        source_id:
          "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
        registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick",
        input_source: "LEFT_STICK",
        membership_kind: "output_id_set",
        membership_version: "v1",
        output_ids: ["left_stick:00001", "left_stick:00001"],
        output_id_count: 2,
        output_ids_sha256:
          "ec8e95f76f274828172cdd91288d4934a72f57f2ecf0d612cc65ae33f7e6f069",
        source_artifact: {
          artifact: "semantic_sources.left_stick.json",
          source_id:
            "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
          registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick"
        },
        validation_counts: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        }
      })
    ).toThrow("output_ids must be unique");

    expect(() =>
      compiledSemanticMembershipSchema.parse({
        membership_id:
          "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1",
        source_id:
          "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0_mismatch",
        registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick",
        input_source: "LEFT_STICK",
        membership_kind: "output_id_set",
        membership_version: "v1",
        output_ids: ["left_stick:00001"],
        output_id_count: 1,
        output_ids_sha256:
          "ec8e95f76f274828172cdd91288d4934a72f57f2ecf0d612cc65ae33f7e6f069",
        source_artifact: {
          artifact: "semantic_sources.left_stick.json",
          source_id:
            "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
          registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick_mismatch"
        },
        validation_counts: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        }
      })
    ).toThrow("source_id must match source_artifact.source_id");

    expect(() =>
      compiledSemanticSourceCandidateSchema.parse({
        candidate_id: "candidate.grounded_movements.standing.ground.tap_jump_on.v1",
        candidate_status: "unreviewed",
        promotion_status: "not_promoted",
        map_variant_id: "grounded_movements.standing.ground.tap_jump_on",
        map_family_id: "grounded_movements",
        map_variant_label: "Grounded Movements / Standing / Ground",
        input_source: "LEFT_STICK",
        context: {
          state_group: "GROUNDED",
          input_family: "MOVEMENT",
          movement_surface: "GROUND",
          tap_jump: "ON",
          source_state: "Standing"
        },
        source_authority_observed: "AUTHORITATIVE_WORKBOOK",
        resolved_lookup_available: true,
        notes: ["Inventory-only candidate."],
        promoted_source_reference: {
          source_id:
            "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
          registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick"
        }
      })
    ).toThrow(
      "unpromoted candidates must not expose promoted source references"
    );

    expect(() =>
      semanticSourceCandidatesArtifactSchema.parse({
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        artifact_version: "m0.semantic_source_candidates.v1",
        semantic_source_candidates: [
          {
            candidate_id: "duplicate-candidate-id",
            candidate_status: "unreviewed",
            promotion_status: "not_promoted",
            map_variant_id: "grounded_movements.standing.ground.tap_jump_on",
            map_family_id: "grounded_movements",
            map_variant_label: "Grounded Movements / Standing / Ground",
            input_source: "LEFT_STICK",
            context: {
              state_group: "GROUNDED",
              input_family: "MOVEMENT",
              movement_surface: "GROUND",
              tap_jump: "ON",
              source_state: "Standing"
            },
            source_authority_observed: "AUTHORITATIVE_WORKBOOK",
            resolved_lookup_available: true,
            notes: ["First"]
          },
          {
            candidate_id: "duplicate-candidate-id",
            candidate_status: "unreviewed",
            promotion_status: "not_promoted",
            map_variant_id: "grounded_movements.standing.platform.tap_jump_on",
            map_family_id: "grounded_movements",
            map_variant_label: "Grounded Movements / Standing / Platform",
            input_source: "LEFT_STICK",
            context: {
              state_group: "GROUNDED",
              input_family: "MOVEMENT",
              movement_surface: "PLATFORM",
              tap_jump: "ON",
              source_state: "Standing"
            },
            source_authority_observed: "AUTHORITATIVE_WORKBOOK",
            resolved_lookup_available: true,
            notes: ["Second"]
          }
        ]
      })
    ).toThrow("candidate_id must be unique");

    expect(() =>
      semanticArtifactAuditSchema.parse({
        artifact_presence: {
          map_variants: true,
          resolved_outcome_lookups: true,
          semantic_fixture_results: true,
          semantic_memberships: true,
          semantic_source_candidates: true,
          semantic_sources: true
        },
        artifact_version: "m0.semantic_artifact_audit.v1",
        candidate_count: 6,
        candidate_status_counts: {
          unreviewed: 6
        },
        dataset_id: "ssbu-13.0.1-gc-left-stick",
        input_source: "LEFT_STICK",
        invariant_results: [
          {
            check_id: "candidate_ids_unique",
            message: "Candidate IDs are unique.",
            status: "passed"
          }
        ],
        no_smash_baseline: {
          membership_id:
            "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1",
          output_id_count: 3538,
          registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick",
          source_id:
            "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
          validation_counts: {
            inspected_output_id_count: 10241,
            matched_output_id_count: 10241,
            mismatched_output_id_count: 0,
            deterministic_by_output_id: true,
            raw_override_count: 1
          }
        },
        notes: [
          "Deterministic inspection artifact for human audit and future Codex checks."
        ],
        promoted_membership_ids_sha256: "0".repeat(64),
        promoted_semantic_membership_count: 27,
        promoted_semantic_source_count: 5,
        promoted_source_keys: [
          {
            registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick",
            source_id:
              "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0"
          }
        ],
        promoted_source_keys_sha256: "1".repeat(64),
        promotion_status_counts: {
          currently_promoted_reference: 5
        }
      })
    ).not.toThrow();
  });
});
