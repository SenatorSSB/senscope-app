import { describe, expect, it } from "vitest";
import { singleSlotQuerySchema } from "@senscope/domain";
import {
  loadIndexedDatasetBundle,
  type ParsedDatasetBundle
} from "@senscope/dataset";
import {
  solveSingleSlotQuery,
  type SingleSlotSolverDataset
} from "@senscope/solver";
import derivedMetricsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/derived_metrics.left_stick.json";
import effectiveEquivalenceArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/effective_equivalence.left_stick.json";
import effectiveOutputsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/effective_outputs.left_stick.json";
import fixtureResultsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/fixture_results.json";
import manifestArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/manifest.json";
import mapVariantsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/map_variants.left_stick.json";
import rawToEffectiveArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/raw_to_effective.left_stick.json";
import resolvedOutcomeLookupsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/resolved_outcome_lookups.left_stick.json";
import ruleLegendsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/rule_legends.json";
import semanticFixtureResultsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_fixture_results.left_stick.json";
import semanticMembershipsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_memberships.left_stick.json";
import semanticSourcesArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_sources.left_stick.json";
import sourceInventoryArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/source_files.json";
import {
  getStandingGroundedMovementOutcomeMemberships,
  listPromotedStandingGroundedMovementSources
} from "../realization";
import { listMovementCompoundPresets } from "./movementSemanticPresets";
import {
  buildSimplifiedPresetQuery,
  formatDirectionLabel,
  getCategoriesForAvailability,
  getPresetsForAvailability,
  getPresetsForCategory,
  getSimplifiedQueryPreset,
  queryPresetCategories,
  simplifiedQueryPresets
} from "./presets";

describe("simplified query presets", () => {
  it("defines the E3 preset catalog with stable ids", () => {
    expect(simplifiedQueryPresets.map((preset) => preset.id)).toEqual([
      "strong-right",
      "strong-left",
      "strong-up",
      "strong-down",
      "controlled-right-radius",
      "controlled-up-radius",
      "diagonal-up-right",
      "diagonal-down-right",
      "horizontal-component-focus",
      "vertical-component-focus",
      "maximize-horizontal-output",
      "maximize-vertical-output",
      "special-vector-up",
      "semantic-standing-ground-walk",
      "semantic-standing-ground-not-dash",
      "semantic-standing-platform-drop",
      "semantic-standing-ground-short-hop",
      "semantic-standing-platform-full-hop",
      "semantic-standing-ground-walk-not-dash-compound",
      "semantic-standing-platform-drop-compound",
      "semantic-standing-ground-short-hop-not-full-hop-compound",
      "semantic-standing-platform-full-hop-compound",
      "debug-max-radius",
      "debug-near-neutral"
    ]);
  });

  it("defines categorized simplified and pro preset availability", () => {
    expect(queryPresetCategories.map((category) => category.id)).toEqual([
      "common",
      "controlled",
      "diagonal",
      "component",
      "special-vector",
      "semantic",
      "debug"
    ]);
    expect(getCategoriesForAvailability("simplified").map((category) => category.id)).toEqual([
      "common",
      "controlled",
      "diagonal",
      "component",
      "special-vector"
    ]);
    expect(getCategoriesForAvailability("pro").map((category) => category.id)).toEqual([
      "common",
      "controlled",
      "diagonal",
      "component",
      "special-vector",
      "semantic",
      "debug"
    ]);
    expect(getPresetsForCategory({
      availability: "simplified",
      categoryId: "debug"
    })).toEqual([]);
    expect(getPresetsForAvailability("pro").map((preset) => preset.id)).toContain(
      "debug-near-neutral"
    );
    expect(getPresetsForCategory({
      availability: "pro",
      categoryId: "semantic"
    })).toHaveLength(9);
  });

  it("builds every preset as a valid LEFT_STICK single-slot query", () => {
    for (const preset of simplifiedQueryPresets) {
      const query = buildSimplifiedPresetQuery({
        datasetId: "test-left-stick",
        presetId: preset.id
      });

      expect(() => singleSlotQuerySchema.parse(query)).not.toThrow();
      expect(query).toMatchObject({
        query_id: `web-simplified-${preset.id}`,
        dataset_id: "test-left-stick",
        controller_family: "rectangle",
        input_source: "LEFT_STICK",
        target_direction_key: preset.targetDirectionKey,
        search_space: "ALL_RAW_COORDS"
      });
      expect(preset.label.length).toBeGreaterThan(0);
      expect(preset.shortLabel.length).toBeGreaterThan(0);
      expect(preset.description.length).toBeGreaterThan(0);
      expect(preset.summary.length).toBeGreaterThan(0);
      expect(preset.tags.length).toBeGreaterThan(0);
    }
  });

  it("builds a strong-right query over the existing single-slot model", () => {
    const query = buildSimplifiedPresetQuery({
      datasetId: "test-left-stick",
      presetId: "strong-right"
    });

    expect(query).toMatchObject({
      query_id: "web-simplified-strong-right",
      dataset_id: "test-left-stick",
      controller_family: "rectangle",
      input_source: "LEFT_STICK",
      target_direction_key: 6,
      search_space: "ALL_RAW_COORDS"
    });
    expect(query.hard_constraints).toEqual([
      expect.objectContaining({
        kind: "effective_range",
        field: "effective_x",
        range: {
          min: 80
        }
      })
    ]);
    expect(query.soft_objectives).toEqual([
      expect.objectContaining({
        goal: "MAXIMIZE",
        source: {
          kind: "scalar_metric",
          metric_id: "horizontal_component_magnitude"
        }
      })
    ]);
  });

  it("builds vertical and controlled-radius presets without solver changes", () => {
    expect(
      buildSimplifiedPresetQuery({
        datasetId: "test-left-stick",
        presetId: "strong-up"
      })
    ).toMatchObject({
      target_direction_key: 8,
      hard_constraints: [
        expect.objectContaining({
          field: "effective_y",
          range: {
            min: 80
          }
        })
      ],
      soft_objectives: [
        expect.objectContaining({
          source: {
            kind: "scalar_metric",
            metric_id: "vertical_component_magnitude"
          }
        })
      ]
    });

    expect(
      buildSimplifiedPresetQuery({
        datasetId: "test-left-stick",
        presetId: "controlled-right-radius"
      })
    ).toMatchObject({
      target_direction_key: 6,
      hard_constraints: [
        expect.objectContaining({
          kind: "scalar_metric_range",
          metric_id: "angle_from_horizontal_deg",
          range: {
            min: -20,
            max: 20
          }
        }),
        expect.objectContaining({
          kind: "effective_range",
          field: "effective_x",
          range: { min: 1 }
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

  it("uses general angles for the four ordinary numeric presets", () => {
    const expectedRanges = {
      "controlled-right-radius": { min: -20, max: 20 },
      "controlled-up-radius": { min: 70, max: 110 },
      "diagonal-up-right": { min: 35, max: 55 },
      "diagonal-down-right": { min: -55, max: -35 }
    } as const;

    for (const [presetId, range] of Object.entries(expectedRanges)) {
      const query = buildSimplifiedPresetQuery({
        datasetId: "test-left-stick",
        presetId: presetId as keyof typeof expectedRanges
      });
      expect(query.hard_constraints).toContainEqual(
        expect.objectContaining({
          kind: "scalar_metric_range",
          metric_id: "angle_from_horizontal_deg",
          range
        })
      );
    }
  });

  it("keeps all four ordinary presets feasible and ranks by capped magnitude", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const presetIds = [
      "controlled-right-radius",
      "controlled-up-radius",
      "diagonal-up-right",
      "diagonal-down-right"
    ] as const;

    for (const presetId of presetIds) {
      const result = solveSingleSlotQuery(
        buildSimplifiedPresetQuery({ datasetId: dataset.datasetId, presetId }),
        dataset as SingleSlotSolverDataset
      );
      expect(result.feasible_count, presetId).toBeGreaterThan(0);

      if (presetId === "controlled-right-radius") {
        expect(
          result.candidates.every((candidate) => {
            const outputId = candidate.output_id;
            return (
              outputId !== undefined &&
              (dataset.getEffectiveOutput(outputId)?.effective_x ?? 0) > 0
            );
          })
        ).toBe(true);
      }

      const rankedMagnitudes = result.candidates.map(
        (candidate) => {
          const outputId = candidate.output_id;
          if (outputId === undefined) {
            throw new Error(`Candidate for ${presetId} has no output_id.`);
          }
          const magnitude = dataset.getScalarMetric(
            outputId,
            "capped_l2_output_magnitude"
          )?.value;
          if (magnitude === undefined || magnitude === null) {
            throw new Error(`Candidate ${outputId} has no capped magnitude metric.`);
          }
          return magnitude;
        }
      );
      if (presetId.startsWith("controlled-")) {
        const bestCandidate = result.best_candidate;
        if (bestCandidate?.output_id === undefined) {
          throw new Error(`Preset ${presetId} returned no best candidate output.`);
        }
        const topMagnitude = dataset.getScalarMetric(
          bestCandidate.output_id,
          "capped_l2_output_magnitude"
        )?.value;
        if (topMagnitude === undefined || topMagnitude === null) {
          throw new Error(`Best candidate for ${presetId} has no capped magnitude metric.`);
        }
        expect(Math.abs(topMagnitude - 100)).toBe(
          Math.min(...rankedMagnitudes.map((value) => Math.abs(value - 100)))
        );
      } else {
        expect(rankedMagnitudes[0]).toBe(Math.max(...rankedMagnitudes));
      }
    }
  });

  it("builds source-backed movement semantic presets as resolved_outcome constraints", () => {
    expect(
      buildSimplifiedPresetQuery({
        datasetId: "test-left-stick",
        presetId: "semantic-standing-ground-not-dash"
      }).hard_constraints
    ).toEqual([
      expect.objectContaining({
        kind: "resolved_outcome",
        constraint_id: "preset-standing-ground-tap-jump-off-dash-not-in",
        map_variant_id: "grounded_movements.standing.ground.tap_jump_off",
        outcome_label: "Dash",
        operator: "NOT_EQUALS"
      })
    ]);

    expect(
      buildSimplifiedPresetQuery({
        datasetId: "test-left-stick",
        presetId: "semantic-standing-platform-drop"
      }).hard_constraints
    ).toEqual([
      expect.objectContaining({
        kind: "resolved_outcome",
        constraint_id: "preset-standing-platform-tap-jump-off-platform-drop-in",
        map_variant_id: "grounded_movements.standing.platform.tap_jump_off",
        outcome_label: "Platform drop",
        operator: "EQUALS"
      })
    ]);

    expect(
      buildSimplifiedPresetQuery({
        datasetId: "test-left-stick",
        presetId: "semantic-standing-ground-walk-not-dash-compound"
      }).hard_constraints
    ).toEqual([
      expect.objectContaining({
        kind: "resolved_outcome",
        constraint_id: "preset-standing-ground-tap-jump-off-walk-in",
        map_variant_id: "grounded_movements.standing.ground.tap_jump_off",
        outcome_label: "Walk",
        operator: "EQUALS"
      }),
      expect.objectContaining({
        kind: "resolved_outcome",
        constraint_id: "preset-standing-ground-tap-jump-off-dash-not-in",
        map_variant_id: "grounded_movements.standing.ground.tap_jump_off",
        outcome_label: "Dash",
        operator: "NOT_EQUALS"
      })
    ]);
  });

  it("defines compound presets only with promoted source-backed movement outcomes", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const promotedRegistryIds = new Set(
      listPromotedStandingGroundedMovementSources(dataset).map(
        (source) => source.registryId
      )
    );

    for (const compoundPreset of listMovementCompoundPresets()) {
      expect(compoundPreset.compoundRequirement.operator).toBe("ALL");
      expect(compoundPreset.compoundRequirement.requirements.length).toBeGreaterThan(0);

      for (const requirement of compoundPreset.compoundRequirement.requirements) {
        expect(promotedRegistryIds.has(requirement.registry_id)).toBe(true);
        expect(
          getStandingGroundedMovementOutcomeMemberships(
            dataset,
            requirement.registry_id
          ).some(
            (membership) =>
              membership.source_outcome_label === requirement.source_outcome_label
          )
        ).toBe(true);
      }
    }
  });

  it("filters candidates correctly with movement outcome hard constraints", () => {
    const query = buildSimplifiedPresetQuery({
      datasetId: "test-left-stick",
      presetId: "semantic-standing-platform-drop"
    });
    const result = solveSingleSlotQuery(query, {
      datasetId: "test-left-stick",
      inputSource: "LEFT_STICK",
      rawToEffective: [
        { input_source: "LEFT_STICK", raw_x: 128, raw_y: 120, output_id: "drop" },
        { input_source: "LEFT_STICK", raw_x: 200, raw_y: 128, output_id: "dash" }
      ],
      getOutputIdForRawCoord(rawCoord) {
        if (rawCoord.raw_x === 128 && rawCoord.raw_y === 120) {
          return "drop";
        }
        if (rawCoord.raw_x === 200 && rawCoord.raw_y === 128) {
          return "dash";
        }
        return undefined;
      },
      getEffectiveOutput(outputId) {
        if (outputId === "drop") {
          return {
            output_id: "drop",
            input_source: "LEFT_STICK",
            effective_x: 0,
            effective_y: -80,
            angle_value: -90,
            radius_value: 80,
            angle_source: "mapped",
            radius_source: "mapped",
            uniqueness: "non_unique"
          };
        }
        if (outputId === "dash") {
          return {
            output_id: "dash",
            input_source: "LEFT_STICK",
            effective_x: 100,
            effective_y: 0,
            angle_value: 0,
            radius_value: 100,
            angle_source: "mapped",
            radius_source: "mapped",
            uniqueness: "non_unique"
          };
        }
        return undefined;
      },
      getScalarMetric() {
        return undefined;
      },
      getMapVariant(mapVariantId) {
        if (mapVariantId !== "grounded_movements.standing.platform.tap_jump_off") {
          return undefined;
        }
        return {
          map_variant_id: mapVariantId,
          dataset_id: "test-left-stick",
          label: "Standing / 2 - Platform (Tap Jump Off)",
          map_family_id: "grounded_movements",
          input_source: "LEFT_STICK",
          context: {
            state_group: "GROUNDED",
            input_family: "MOVEMENT",
            source_state: "Standing"
          },
          workbook_path: "mock",
          sheet_name: "Standing",
          png_paths: [],
          source_authority: "AUTHORITATIVE_WORKBOOK"
        };
      },
      getOutcomeGroup: () => undefined,
      getResolvedOutcome(mapVariantId, rawCoord) {
        if (mapVariantId !== "grounded_movements.standing.platform.tap_jump_off") {
          return undefined;
        }
        if (rawCoord.raw_x === 128 && rawCoord.raw_y === 120) {
          return "Platform drop";
        }
        if (rawCoord.raw_x === 200 && rawCoord.raw_y === 128) {
          return "Dash";
        }
        return undefined;
      }
    });

    expect(result.feasible_count).toBe(1);
    expect(result.candidates).toEqual([
      expect.objectContaining({
        output_id: "drop",
        raw_coord: {
          raw_x: 128,
          raw_y: 120
        }
      })
    ]);
  });

  it("applies all child constraints for compound movement presets", () => {
    const query = buildSimplifiedPresetQuery({
      datasetId: "test-left-stick",
      presetId: "semantic-standing-ground-walk-not-dash-compound"
    });
    const result = solveSingleSlotQuery(query, {
      datasetId: "test-left-stick",
      inputSource: "LEFT_STICK",
      rawToEffective: [
        { input_source: "LEFT_STICK", raw_x: 160, raw_y: 129, output_id: "walk" },
        { input_source: "LEFT_STICK", raw_x: 200, raw_y: 128, output_id: "dash" }
      ],
      getOutputIdForRawCoord(rawCoord) {
        if (rawCoord.raw_x === 160 && rawCoord.raw_y === 129) {
          return "walk";
        }
        if (rawCoord.raw_x === 200 && rawCoord.raw_y === 128) {
          return "dash";
        }
        return undefined;
      },
      getEffectiveOutput(outputId) {
        if (outputId === "walk") {
          return {
            output_id: "walk",
            input_source: "LEFT_STICK",
            effective_x: 75,
            effective_y: 6,
            angle_value: 4,
            radius_value: 75,
            angle_source: "mapped",
            radius_source: "mapped",
            uniqueness: "non_unique"
          };
        }
        if (outputId === "dash") {
          return {
            output_id: "dash",
            input_source: "LEFT_STICK",
            effective_x: 100,
            effective_y: 0,
            angle_value: 0,
            radius_value: 100,
            angle_source: "mapped",
            radius_source: "mapped",
            uniqueness: "non_unique"
          };
        }
        return undefined;
      },
      getScalarMetric() {
        return undefined;
      },
      getMapVariant(mapVariantId) {
        if (mapVariantId !== "grounded_movements.standing.ground.tap_jump_off") {
          return undefined;
        }
        return {
          map_variant_id: mapVariantId,
          dataset_id: "test-left-stick",
          label: "Standing / 1 - Ground (Tap Jump Off)",
          map_family_id: "grounded_movements",
          input_source: "LEFT_STICK",
          context: {
            state_group: "GROUNDED",
            input_family: "MOVEMENT",
            source_state: "Standing"
          },
          workbook_path: "mock",
          sheet_name: "Standing",
          png_paths: [],
          source_authority: "AUTHORITATIVE_WORKBOOK"
        };
      },
      getOutcomeGroup: () => undefined,
      getResolvedOutcome(mapVariantId, rawCoord) {
        if (mapVariantId !== "grounded_movements.standing.ground.tap_jump_off") {
          return undefined;
        }
        if (rawCoord.raw_x === 160 && rawCoord.raw_y === 129) {
          return "Walk";
        }
        if (rawCoord.raw_x === 200 && rawCoord.raw_y === 128) {
          return "Dash";
        }
        return undefined;
      }
    });

    expect(result.feasible_count).toBe(1);
    expect(result.candidates).toEqual([
      expect.objectContaining({
        output_id: "walk",
        raw_coord: {
          raw_x: 160,
          raw_y: 129
        }
      })
    ]);
  });

  it("formats direction labels for the UI", () => {
    expect(formatDirectionLabel(6)).toBe("6 - Right");
    expect(formatDirectionLabel(8)).toBe("8 - Up");
    expect(formatDirectionLabel(5)).toBe("5 - Neutral");
    expect(getSimplifiedQueryPreset("strong-right").label).toBe(
      "Strong right modifier"
    );
  });
});

function readCommittedM0Bundle(): ParsedDatasetBundle {
  return {
    manifest: manifestArtifact,
    effectiveOutputs: effectiveOutputsArtifact,
    rawToEffective: rawToEffectiveArtifact,
    effectiveEquivalence: effectiveEquivalenceArtifact,
    derivedMetrics: derivedMetricsArtifact,
    fixtureResults: fixtureResultsArtifact,
    ruleLegends: ruleLegendsArtifact,
    mapVariants: mapVariantsArtifact,
    resolvedOutcomeLookups: resolvedOutcomeLookupsArtifact,
    semanticFixtureResults: semanticFixtureResultsArtifact,
    semanticSources: semanticSourcesArtifact,
    semanticMemberships: semanticMembershipsArtifact,
    sourceInventory: sourceInventoryArtifact
  };
}
