import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { scalarMetricIds } from "@senscope/domain";
import {
  loadIndexedDatasetBundle,
  type IndexedDataset,
  type ParsedDatasetBundle,
  type RawCoordLookup
} from "../src/index.js";

const compiledBundleUrl = new URL(
  "../../../data/compiled/ssbu-13.0.1-gc-left-stick/",
  import.meta.url
);

const walkingEdgeCandidateMapVariantIds = [
  "grounded_movements.walking.ground.at_edge.tap_jump_on",
  "grounded_movements.walking.platform.at_edge.tap_jump_on"
] as const;

const runningEdgeCandidateMapVariantId =
  "grounded_movements.running.general.at_edge.tap_jump_on";
const aerialRunOffFirst4fCandidateMapVariantId =
  "aerial_movements.airborne.run_off_first_4f";
const runningEdgePromotedReference = {
  registry_id: "running_grounded_movement_general_at_edge_left_stick",
  source_id: "ssbu_left_stick_grounded_movement_running_general_at_edge_v0"
} as const;
const teeterCandidateMapVariantIds = [
  "grounded_movements.standing.teeter.tap_jump_off",
  "grounded_movements.standing.teeter.tap_jump_on"
] as const;
const teeterCandidatePromotedReferences = {
  "grounded_movements.standing.teeter.tap_jump_off": {
    registry_id: "standing_grounded_movement_teeter_tap_jump_off_left_stick",
    source_id: "ssbu_left_stick_grounded_movement_standing_teeter_tap_jump_off_v0"
  },
  "grounded_movements.standing.teeter.tap_jump_on": {
    registry_id: "standing_grounded_movement_teeter_tap_jump_on_left_stick",
    source_id: "ssbu_left_stick_grounded_movement_standing_teeter_tap_jump_on_v0"
  }
} as const;
const teeterFusedLabel = "Walk / Walk - Teeter / Turnaround";

const dashingDashCandidateMapVariantIds = [
  "grounded_movements.dashing.dash.f15.tap_jump_off",
  "grounded_movements.dashing.dash.f16_onward.tap_jump_off",
  "grounded_movements.dashing.dash.f15.tap_jump_on",
  "grounded_movements.dashing.dash.f16_onward.tap_jump_on"
] as const;
const dashingEdgeCandidateMapVariantIds = [
  "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on",
  "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on"
] as const;
const allDashingCandidateMapVariantIds = [
  "grounded_movements.dashing.dash.f15.tap_jump_off",
  "grounded_movements.dashing.dash.f16_onward.tap_jump_off",
  "grounded_movements.dashing.dash.f15.tap_jump_on",
  "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on",
  "grounded_movements.dashing.dash.f16_onward.tap_jump_on",
  "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on"
] as const;
const dashToRunCandidateMapVariantIds = [
  "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_off",
  "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_off",
  "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_off",
  "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_on",
  "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on",
  "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_on",
  "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.at_edge.tap_jump_on",
  "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_on",
  "grounded_movements.dashing.dash_to_run.run_transition.at_edge.tap_jump_on"
] as const;
const dashingDashPromotedReferences = {
  "grounded_movements.dashing.dash.f15.tap_jump_off": {
    registry_id: "dashing_grounded_movement_dash_f15_tap_jump_off_left_stick",
    source_id: "ssbu_left_stick_grounded_movement_dashing_dash_f15_tap_jump_off_v0"
  },
  "grounded_movements.dashing.dash.f16_onward.tap_jump_off": {
    registry_id: "dashing_grounded_movement_dash_f16_onward_tap_jump_off_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_dashing_dash_f16_onward_tap_jump_off_v0"
  },
  "grounded_movements.dashing.dash.f15.tap_jump_on": {
    registry_id: "dashing_grounded_movement_dash_f15_tap_jump_on_left_stick",
    source_id: "ssbu_left_stick_grounded_movement_dashing_dash_f15_tap_jump_on_v0"
  },
  "grounded_movements.dashing.dash.f16_onward.tap_jump_on": {
    registry_id: "dashing_grounded_movement_dash_f16_onward_tap_jump_on_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_dashing_dash_f16_onward_tap_jump_on_v0"
  }
} as const;
const dashingEdgePromotedReferences = {
  "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on": {
    registry_id: "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_dashing_dash_f15_at_edge_tap_jump_on_v0"
  },
  "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on": {
    registry_id:
      "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_dashing_dash_f16_onward_at_edge_tap_jump_on_v0"
  }
} as const;
const dashToRunPromotedReferences = {
  "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_off": {
    registry_id:
      "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_off_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f2_to_f6_tap_jump_off_v0"
  },
  "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_off": {
    registry_id:
      "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_off_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f7_to_run_transition_1_tap_jump_off_v0"
  },
  "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_off": {
    registry_id:
      "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_off_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_dashing_dash_to_run_run_transition_tap_jump_off_v0"
  },
  "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_on": {
    registry_id:
      "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_on_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f2_to_f6_tap_jump_on_v0"
  },
  "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on": {
    registry_id:
      "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f2_to_f6_at_edge_tap_jump_on_v0"
  },
  "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_on": {
    registry_id:
      "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_on_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f7_to_run_transition_1_tap_jump_on_v0"
  },
  "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.at_edge.tap_jump_on": {
    registry_id:
      "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_at_edge_tap_jump_on_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f7_to_run_transition_1_at_edge_tap_jump_on_v0"
  },
  "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_on": {
    registry_id:
      "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_on_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_dashing_dash_to_run_run_transition_tap_jump_on_v0"
  },
  "grounded_movements.dashing.dash_to_run.run_transition.at_edge.tap_jump_on": {
    registry_id:
      "dashing_grounded_movement_dash_to_run_run_transition_at_edge_tap_jump_on_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_dashing_dash_to_run_run_transition_at_edge_tap_jump_on_v0"
  }
} as const;
const dashToRunPromotedRegistryIds = dashToRunCandidateMapVariantIds.map(
  (mapVariantId) => dashToRunPromotedReferences[mapVariantId].registry_id
);
const dashToRunMembershipCountsByMapVariantId = {
  "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_off": 4,
  "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_off": 3,
  "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_off": 3,
  "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_on": 6,
  "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on": 7,
  "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_on": 5,
  "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.at_edge.tap_jump_on": 6,
  "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_on": 5,
  "grounded_movements.dashing.dash_to_run.run_transition.at_edge.tap_jump_on": 6
} as const;
const dashToRunMembershipCountByRegistryId = Object.fromEntries(
  dashToRunCandidateMapVariantIds.map((mapVariantId) => [
    dashToRunPromotedReferences[mapVariantId].registry_id,
    dashToRunMembershipCountsByMapVariantId[mapVariantId]
  ])
);

const allWalkingCandidateMapVariantIds = [
  "grounded_movements.walking.ground.tap_jump_off",
  "grounded_movements.walking.platform.tap_jump_off",
  "grounded_movements.walking.ground.tap_jump_on",
  "grounded_movements.walking.ground.at_edge.tap_jump_on",
  "grounded_movements.walking.platform.tap_jump_on",
  "grounded_movements.walking.platform.at_edge.tap_jump_on"
] as const;

const walkingCandidatePromotedReferences = {
  "grounded_movements.walking.ground.tap_jump_off": {
    registry_id: "walking_grounded_movement_ground_tap_jump_off_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_walking_ground_tap_jump_off_v0"
  },
  "grounded_movements.walking.platform.tap_jump_off": {
    registry_id: "walking_grounded_movement_platform_tap_jump_off_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_walking_platform_tap_jump_off_v0"
  },
  "grounded_movements.walking.ground.tap_jump_on": {
    registry_id: "walking_grounded_movement_ground_tap_jump_on_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_walking_ground_tap_jump_on_v0"
  },
  "grounded_movements.walking.ground.at_edge.tap_jump_on": {
    registry_id: "walking_grounded_movement_ground_at_edge_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_walking_ground_at_edge_v0"
  },
  "grounded_movements.walking.platform.tap_jump_on": {
    registry_id: "walking_grounded_movement_platform_tap_jump_on_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_walking_platform_tap_jump_on_v0"
  },
  "grounded_movements.walking.platform.at_edge.tap_jump_on": {
    registry_id: "walking_grounded_movement_platform_at_edge_left_stick",
    source_id:
      "ssbu_left_stick_grounded_movement_walking_platform_at_edge_v0"
  }
} as const;

describe("committed M0 dataset bundle", () => {
  it("loads, validates, indexes, and preserves bundle-wide invariants", async () => {
    const bundle = await readCommittedM0Bundle();
    const dataset = loadIndexedDatasetBundle(bundle);
    const knownMetricIds = new Set<string>(scalarMetricIds);
    const expectedRawSourcesByOutputId = new Map<string, Set<string>>();

    expect(dataset.datasetId).toBe("ssbu-13.0.1-gc-left-stick");
    expect(dataset.inputSource).toBe("LEFT_STICK");
    expect(dataset.manifest.validation).toMatchObject({
      derived_metric_count: 61446,
      effective_output_count: 10241,
      fixture_result_count: 176,
      magnitude_mismatch_count: 0,
      raw_mapping_count: 65536,
      raw_mapping_count_expected: 65536
    });
    expect(dataset.effectiveOutputs).toHaveLength(10241);
    expect(dataset.rawToEffective).toHaveLength(65536);
    expect(dataset.derivedMetrics).toHaveLength(61446);
    expect(dataset.fixtureResults).toHaveLength(176);
    expect(dataset.mapVariants).toHaveLength(40);
    expect(dataset.resolvedOutcomeLookups).toHaveLength(40);
    expect(dataset.semanticFixtureResults).toHaveLength(37);
    expect(dataset.semanticSources).toHaveLength(40);
    expect(dataset.semanticMemberships).toHaveLength(234);
    expect(dataset.semanticSourceCandidates).toHaveLength(40);
    expect(dataset.workbookMagnitudeVerification).toMatchObject({
      mismatch_count: 0,
      row_count: 65536
    });

    const effectiveOutputIds = new Set(
      dataset.effectiveOutputs.map((output) => output.output_id)
    );
    for (const lookup of dataset.resolvedOutcomeLookups) {
      expect(
        new Set(Object.keys(lookup.outcomes_by_output_id)),
        `resolved lookup ${lookup.map_variant_id} output coverage`
      ).toEqual(effectiveOutputIds);
    }

    for (const mapping of dataset.rawToEffective) {
      expect(
        dataset.indexes.effectiveOutputById.has(mapping.output_id),
        `raw mapping ${rawCoordKey(mapping)} references ${mapping.output_id}`
      ).toBe(true);

      let rawSources = expectedRawSourcesByOutputId.get(mapping.output_id);
      if (rawSources === undefined) {
        rawSources = new Set<string>();
        expectedRawSourcesByOutputId.set(mapping.output_id, rawSources);
      }
      rawSources.add(rawCoordKey(mapping));
    }

    for (const metric of dataset.derivedMetrics) {
      expect(
        dataset.indexes.effectiveOutputById.has(metric.output_id),
        `metric ${metric.metric_id} references ${metric.output_id}`
      ).toBe(true);
      expect(knownMetricIds.has(metric.metric_id)).toBe(true);
    }

    let equivalenceRawSourceCount = 0;
    for (const equivalence of dataset.effectiveEquivalence) {
      const expectedRawSources = expectedRawSourcesByOutputId.get(
        equivalence.output_id
      );

      expect(
        expectedRawSources,
        `equivalence ${equivalence.output_id} has matching raw mappings`
      ).toBeDefined();
      expect(equivalence.raw_source_count).toBe(expectedRawSources?.size);

      for (const rawSource of equivalence.raw_sources) {
        const key = rawCoordKey(rawSource);
        equivalenceRawSourceCount += 1;
        expect(expectedRawSources?.has(key)).toBe(true);
        expect(dataset.getOutputIdForRawCoord(rawSource)).toBe(
          equivalence.output_id
        );
      }
    }

    expect(equivalenceRawSourceCount).toBe(dataset.rawToEffective.length);
    expect(dataset.effectiveEquivalence).toHaveLength(
      expectedRawSourcesByOutputId.size
    );

    expect(dataset.getOutputIdForRawCoord({ raw_x: 0, raw_y: 0 })).toBe(
      "left_stick:01000"
    );
    expect(
      dataset.getOutputIdForEffectiveCoord({ effective_x: 0, effective_y: 0 })
    ).toBe("left_stick:05120");
    expect(
      dataset.getOutputIdForEffectiveCoord({ effective_x: 120, effective_y: 0 })
    ).toBe("left_stick:10192");
    expect(
      dataset.getOutputIdForEffectiveCoord({ effective_x: 121, effective_y: 0 })
    ).toBeUndefined();
    expect(dataset.getEffectiveOutput("left_stick:01000")).toMatchObject({
      effective_x: -91,
      effective_y: -91
    });
    expect(dataset.getRawSourcesForOutput("left_stick:01000")).toContainEqual({
      raw_x: 0,
      raw_y: 0
    });
    expect(
      dataset.getScalarMetric(
        "left_stick:01000",
        "capped_l2_output_magnitude"
      )
    ).toMatchObject({
      source: "EFFECTIVE_COMPONENTS",
      value: 120
    });
    expect(
      dataset.getMapVariant("grounded_movements.standing.ground.tap_jump_on")
    ).toMatchObject({
      label: "Grounded Movements / Standing / Ground"
    });
    expect(
      dataset.getMapVariant("grounded_movements.crouching.general.tap_jump_off")
    ).toMatchObject({
      input_source: "LEFT_STICK",
      label: "Grounded Movements / Crouching / General (Tap Jump Off)",
      map_family_id: "grounded_movements",
      sheet_name: "Crouching"
    });
    expect(
      dataset.getMapVariant("grounded_movements.walking.ground.tap_jump_off")
    ).toMatchObject({
      input_source: "LEFT_STICK",
      label: "Grounded Movements / Walking / Ground (Tap Jump Off)",
      map_family_id: "grounded_movements",
      sheet_name: "Walking",
      semantic_lookup_policy: "allowed",
      png_role: "semantic_source"
    });
    expect(
      dataset.mapVariants
        .filter((variant) => variant.map_variant_id.includes(".walking."))
        .map((variant) => variant.map_variant_id)
    ).toEqual([...allWalkingCandidateMapVariantIds]);
    expect(
      dataset.mapVariants
        .filter((variant) => variant.map_variant_id.includes(".teeter."))
        .map((variant) => variant.map_variant_id)
    ).toEqual([...teeterCandidateMapVariantIds]);
    expect(
      dataset.mapVariants
        .filter((variant) => variant.map_variant_id.includes(".dashing.dash."))
        .map((variant) => variant.map_variant_id)
    ).toEqual([...allDashingCandidateMapVariantIds]);
    expect(
      dataset.mapVariants
        .filter(
          (variant) =>
            variant.map_variant_id.includes(".dashing.dash.") &&
            variant.map_variant_id.includes(".at_edge.")
        )
        .map((variant) => variant.map_variant_id)
    ).toEqual([...dashingEdgeCandidateMapVariantIds]);
    expect(
      dataset.mapVariants
        .filter((variant) => variant.map_variant_id.includes(".dashing.dash_to_run."))
        .map((variant) => variant.map_variant_id)
    ).toEqual([...dashToRunCandidateMapVariantIds]);
    expect(
      dataset.mapVariants
        .filter((variant) => {
          const haystack = `${variant.map_variant_id} ${variant.label}`.toLowerCase();
          return (
            haystack.includes("run off first 4f") ||
            haystack.includes("run_off_first_4f")
          );
        })
        .map((variant) => variant.map_variant_id)
    ).toEqual([aerialRunOffFirst4fCandidateMapVariantId]);
    expect(
      dataset.semanticSources
        .filter((source) => source.map_variant_id.includes(".dashing.dash_to_run."))
        .map((source) => ({
          mapVariantId: source.map_variant_id,
          registryId: source.registry_id,
          sourceId: source.source_id
        }))
    ).toEqual(
      dashToRunCandidateMapVariantIds.map((mapVariantId) => ({
        mapVariantId,
        registryId: dashToRunPromotedReferences[mapVariantId].registry_id,
        sourceId: dashToRunPromotedReferences[mapVariantId].source_id
      }))
    );
    expect(
      dataset.semanticSources
        .filter((source) => source.map_variant_id.includes(".teeter."))
        .map((source) => ({
          registryId: source.registry_id,
          sourceId: source.source_id
        }))
    ).toEqual([
      {
        registryId: "standing_grounded_movement_teeter_tap_jump_off_left_stick",
        sourceId: "ssbu_left_stick_grounded_movement_standing_teeter_tap_jump_off_v0"
      },
      {
        registryId: "standing_grounded_movement_teeter_tap_jump_on_left_stick",
        sourceId: "ssbu_left_stick_grounded_movement_standing_teeter_tap_jump_on_v0"
      }
    ]);
    expect(dataset.getMapVariant(runningEdgeCandidateMapVariantId)).toMatchObject({
      context: {
        edge_context: "AT_EDGE",
        input_family: "MOVEMENT",
        source_state: "Running",
        state_group: "GROUNDED",
        tap_jump: "ON"
      },
      input_source: "LEFT_STICK",
      label: "Grounded Movements / Running / General (At The Edge)",
      map_family_id: "grounded_movements",
      png_role: "semantic_source",
      semantic_lookup_policy: "allowed",
      sheet_name: "Running"
    });
    expect(
      dataset.semanticSources.some(
        (source) => source.map_variant_id === runningEdgeCandidateMapVariantId
      )
    ).toBe(true);
    expect(dataset.getSemanticSourceByRegistryId(runningEdgePromotedReference.registry_id))
      .toMatchObject({
        ...runningEdgePromotedReference,
        context: "running_grounded_movement_general_at_edge",
        map_variant_header: "3 - General (At The Edge)",
        map_variant_id: runningEdgeCandidateMapVariantId,
        scope: "Grounded Movements / Running / General (At The Edge) / LEFT_STICK",
        source_variant: "3 - General (At The Edge)",
        validation_fixture_path:
          "Grounded Movements / Maps / Without Restrictor Gate / Running / 3 - General (At the Edge).png"
      });
    expect(
      dataset.getMapVariant("grounded_attacks.standing.neutral")
    ).toMatchObject({
      input_source: "LEFT_STICK",
      label: "Grounded Attacks / Standing / Neutral",
      map_family_id: "grounded_attacks",
      sheet_name: "Standing",
      workbook_path: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx"
    });
    expect(
      dataset.getMapVariant("aerial_movements.general.tap_jump_on")
    ).toMatchObject({
      input_source: "LEFT_STICK",
      label: "Aerial Movements / General",
      map_family_id: "aerial_movements",
      sheet_name: "Airborne",
      workbook_path: "IO Stick Maps/IO Stick Maps/Aerial Movements/Values & Maps.xlsx"
    });
    expect(
      dataset.getOutcomeLabels("grounded_movements.standing.ground.tap_jump_on")
    ).toContain("Walk");
    expect(
      dataset.getOutcomeLabels("grounded_movements.standing.teeter.tap_jump_off")
    ).toEqual(["Crouch", "Dash", "Deadzone", "No Action", teeterFusedLabel]);
    expect(
      dataset.getOutcomeLabels("grounded_movements.standing.teeter.tap_jump_on")
    ).toEqual([
      "Crouch",
      "Dash",
      "Deadzone",
      "Full Hop",
      "No Action",
      "Short Hop",
      teeterFusedLabel
    ]);
    expect(dataset.getOutcomeLabels("grounded_attacks.standing.neutral")).toEqual(
      expect.arrayContaining([
        "F-Smash",
        "U-Smash",
        "D-Smash",
        "Upward S-Smash",
        "Downward S-Smash"
      ])
    );
    expect(
      dataset.getResolvedOutcome("grounded_movements.standing.ground.tap_jump_on", {
        raw_x: 255,
        raw_y: 128
      })
    ).toBe("Dash");
    expect(
      dataset.getResolvedOutcome("grounded_movements.standing.ground.tap_jump_on", {
        raw_x: 128,
        raw_y: 128
      })
    ).toBe("No Action");
    expect(
      dataset.getOutcomeLabels("grounded_movements.crouching.general.tap_jump_on")
    ).toEqual(
      expect.arrayContaining([
        "Crawl",
        "Crawl max speed",
        "Crouch",
        "Dash",
        "Full Hop",
        "Short Hop",
        "Uncrouch",
        "Walk"
      ])
    );
    expect(
      dataset.getOutcomeLabels("grounded_movements.walking.ground.tap_jump_off")
    ).toEqual(["Crouch", "Dash", "Deadzone", "No Action", "Walk / Turnaround"]);
    expect(
      dataset.getOutcomeLabels("grounded_movements.walking.platform.tap_jump_on")
    ).toEqual([
      "Crouch",
      "Dash",
      "Deadzone",
      "Full Hop",
      "No Action",
      "Platform drop",
      "Short Hop",
      "Walk / Turnaround"
    ]);
    expect(
      dataset.getOutcomeLabels(
        "grounded_movements.walking.ground.at_edge.tap_jump_on"
      )
    ).toEqual([
      "Buffered Coyote Jump",
      "Crouch",
      "Dash",
      "Deadzone",
      "Full Hop",
      "No Action",
      "Short Hop",
      "Walk / Turnaround"
    ]);
    expect(
      dataset.getOutcomeLabels(
        "grounded_movements.walking.platform.at_edge.tap_jump_on"
      )
    ).toEqual([
      "Buffered Coyote Jump",
      "Crouch",
      "Dash",
      "Deadzone",
      "Full Hop",
      "No Action",
      "Platform drop",
      "Short Hop",
      "Walk / Turnaround"
    ]);
    expect(dataset.getOutcomeLabels(runningEdgeCandidateMapVariantId)).toEqual([
      "Buffered Coyote Jump",
      "Deadzone",
      "Full Hop",
      "No Action",
      "Run",
      "Run-Turnaround",
      "Short Hop"
    ]);
    expect(
      dataset.semanticFixtureResults.every(
        (result) =>
          result.compared_pixels === 65_536 &&
          result.mismatched_pixels === 0 &&
          result.deterministic_by_output_id
      )
    ).toBe(true);
    assertSemanticSourceAndMembershipInvariants(dataset, {
      expectedSourceRegistryIds: [
        "no_smash_grounded_attacks_standing_neutral_left_stick",
        "standing_grounded_movement_ground_tap_jump_off_left_stick",
        "standing_grounded_movement_platform_tap_jump_off_left_stick",
        "standing_grounded_movement_teeter_tap_jump_off_left_stick",
        "standing_grounded_movement_ground_tap_jump_on_left_stick",
        "standing_grounded_movement_platform_tap_jump_on_left_stick",
        "standing_grounded_movement_teeter_tap_jump_on_left_stick",
        "walking_grounded_movement_ground_tap_jump_off_left_stick",
        "walking_grounded_movement_platform_tap_jump_off_left_stick",
        "walking_grounded_movement_ground_tap_jump_on_left_stick",
        "walking_grounded_movement_ground_at_edge_left_stick",
        "walking_grounded_movement_platform_tap_jump_on_left_stick",
        "walking_grounded_movement_platform_at_edge_left_stick",
        "crouching_grounded_movement_general_tap_jump_off_left_stick",
        "crouching_grounded_movement_general_tap_jump_on_left_stick",
        "running_grounded_movement_general_tap_jump_off_left_stick",
        "running_grounded_movement_general_tap_jump_on_left_stick",
        "running_grounded_movement_general_at_edge_left_stick",
        "dashing_grounded_movement_dash_f15_tap_jump_off_left_stick",
        "dashing_grounded_movement_dash_f16_onward_tap_jump_off_left_stick",
        "dashing_grounded_movement_dash_f15_tap_jump_on_left_stick",
        "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick",
        "dashing_grounded_movement_dash_f16_onward_tap_jump_on_left_stick",
        "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick",
        ...dashToRunPromotedRegistryIds,
        "aerial_movement_general_tap_jump_off_left_stick",
        "aerial_movement_general_tap_jump_on_left_stick",
        "aerial_movement_airborne_run_off_first_4f_left_stick",
        "grounded_attacks_standing_forward_left_stick",
        ...specialRegistryIds
      ],
      expectedMembershipCount: 234,
      expectedMembershipCountByRegistryId: {
        standing_grounded_movement_ground_tap_jump_off_left_stick: 5,
        standing_grounded_movement_ground_tap_jump_on_left_stick: 7,
        standing_grounded_movement_platform_tap_jump_off_left_stick: 6,
        standing_grounded_movement_platform_tap_jump_on_left_stick: 8,
        standing_grounded_movement_teeter_tap_jump_off_left_stick: 5,
        standing_grounded_movement_teeter_tap_jump_on_left_stick: 7,
        walking_grounded_movement_ground_tap_jump_off_left_stick: 5,
        walking_grounded_movement_ground_tap_jump_on_left_stick: 7,
        walking_grounded_movement_platform_tap_jump_off_left_stick: 6,
        walking_grounded_movement_platform_tap_jump_on_left_stick: 8,
        walking_grounded_movement_ground_at_edge_left_stick: 8,
        walking_grounded_movement_platform_at_edge_left_stick: 9,
        no_smash_grounded_attacks_standing_neutral_left_stick: 1,
        crouching_grounded_movement_general_tap_jump_off_left_stick: 7,
        crouching_grounded_movement_general_tap_jump_on_left_stick: 9,
        running_grounded_movement_general_tap_jump_off_left_stick: 4,
        running_grounded_movement_general_tap_jump_on_left_stick: 6,
        running_grounded_movement_general_at_edge_left_stick: 7,
        dashing_grounded_movement_dash_f15_tap_jump_off_left_stick: 3,
        dashing_grounded_movement_dash_f16_onward_tap_jump_off_left_stick: 3,
        dashing_grounded_movement_dash_f15_tap_jump_on_left_stick: 5,
        dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick: 6,
        dashing_grounded_movement_dash_f16_onward_tap_jump_on_left_stick: 5,
        dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick: 6,
        ...dashToRunMembershipCountByRegistryId,
        aerial_movement_general_tap_jump_off_left_stick: 5,
        aerial_movement_general_tap_jump_on_left_stick: 6,
        aerial_movement_airborne_run_off_first_4f_left_stick: 7,
        grounded_attacks_standing_forward_left_stick: 13,
        ...Object.fromEntries(specialRegistryIds.map((id) => [id, 5]))
      },
      expectedNoSmashOutputIdCount: 3538,
      expectedValidationCountsByRegistryId: {
        ...Object.fromEntries(specialRegistryIds.map((id) => [id, {
          inspected_output_id_count: 9721,
          matched_output_id_count: 9721,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 0
        }])),
        standing_grounded_movement_ground_tap_jump_off_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        standing_grounded_movement_ground_tap_jump_on_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        standing_grounded_movement_platform_tap_jump_off_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        standing_grounded_movement_platform_tap_jump_on_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        standing_grounded_movement_teeter_tap_jump_off_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        standing_grounded_movement_teeter_tap_jump_on_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        walking_grounded_movement_ground_tap_jump_off_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        walking_grounded_movement_ground_tap_jump_on_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        walking_grounded_movement_platform_tap_jump_off_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        walking_grounded_movement_platform_tap_jump_on_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        walking_grounded_movement_ground_at_edge_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        walking_grounded_movement_platform_at_edge_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        no_smash_grounded_attacks_standing_neutral_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        crouching_grounded_movement_general_tap_jump_off_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        crouching_grounded_movement_general_tap_jump_on_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        running_grounded_movement_general_tap_jump_off_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        running_grounded_movement_general_tap_jump_on_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        running_grounded_movement_general_at_edge_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        dashing_grounded_movement_dash_f15_tap_jump_off_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        dashing_grounded_movement_dash_f16_onward_tap_jump_off_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        dashing_grounded_movement_dash_f15_tap_jump_on_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        dashing_grounded_movement_dash_f16_onward_tap_jump_on_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        ...Object.fromEntries(
          dashToRunPromotedRegistryIds.map((registryId) => [
            registryId,
            {
              inspected_output_id_count: 10241,
              matched_output_id_count: 10241,
              mismatched_output_id_count: 0,
              deterministic_by_output_id: true,
              raw_override_count: 1
            }
          ])
        ),
        aerial_movement_general_tap_jump_off_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        aerial_movement_general_tap_jump_on_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        aerial_movement_airborne_run_off_first_4f_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        grounded_attacks_standing_forward_left_stick: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        }
      }
    });
    assertSemanticCandidateInventoryInvariants(dataset);
  }, 30_000);
});

async function readCommittedM0Bundle(): Promise<ParsedDatasetBundle> {
  return {
    manifest: await readJson("manifest.json"),
    effectiveOutputs: await readJson("effective_outputs.left_stick.json"),
    rawToEffective: await readJson("raw_to_effective.left_stick.json"),
    effectiveEquivalence: await readJson(
      "effective_equivalence.left_stick.json"
    ),
    derivedMetrics: await readJson("derived_metrics.left_stick.json"),
    fixtureResults: await readJson("fixture_results.json"),
    ruleLegends: await readJson("rule_legends.json"),
    mapVariants: await readJson("map_variants.left_stick.json"),
    resolvedOutcomeLookups: await readJson("resolved_outcome_lookups.left_stick.json"),
    semanticFixtureResults: await readJson("semantic_fixture_results.left_stick.json"),
    semanticSources: await readJson("semantic_sources.left_stick.json"),
    semanticMemberships: await readJson("semantic_memberships.left_stick.json"),
    semanticSourceCandidates: await readJson(
      "semantic_source_candidates.left_stick.json"
    ),
    sourceInventory: await readJson("source_files.json")
  };
}

async function readJson(fileName: string): Promise<unknown> {
  const contents = await readFile(new URL(fileName, compiledBundleUrl), "utf8");
  return JSON.parse(contents) as unknown;
}

function rawCoordKey(rawCoord: RawCoordLookup): string {
  return `${rawCoord.raw_x},${rawCoord.raw_y}`;
}

type SemanticInvariantOptions = {
  expectedSourceRegistryIds: readonly string[];
  expectedMembershipCount: number;
  expectedMembershipCountByRegistryId: Record<string, number>;
  expectedNoSmashOutputIdCount: number;
  expectedValidationCountsByRegistryId: Record<
    string,
    {
      inspected_output_id_count: number;
      matched_output_id_count: number;
      mismatched_output_id_count: number;
      deterministic_by_output_id: boolean;
      raw_override_count: number;
    }
  >;
};

function assertSemanticSourceAndMembershipInvariants(
  dataset: IndexedDataset,
  options: SemanticInvariantOptions
): void {
  expect(dataset.semanticSources).toHaveLength(options.expectedSourceRegistryIds.length);
  expect(dataset.semanticMemberships).toHaveLength(options.expectedMembershipCount);

  expect(dataset.semanticSources.map((source) => source.registry_id)).toEqual(
    options.expectedSourceRegistryIds
  );
  const membershipCountByRegistryId = Object.fromEntries(
    Object.entries(
      dataset.semanticMemberships.reduce(
        (accumulator, membership) => {
          accumulator[membership.registry_id] =
            (accumulator[membership.registry_id] ?? 0) + 1;
          return accumulator;
        },
        {} as Record<string, number>
      )
    ).sort(([left], [right]) => left.localeCompare(right))
  );
  expect(membershipCountByRegistryId).toEqual(
    options.expectedMembershipCountByRegistryId
  );

  for (const source of dataset.semanticSources) {
    expect(source.input_source).toBe("LEFT_STICK");
    expect(dataset.indexes.mapVariantById.has(source.map_variant_id)).toBe(true);
    expect(source.validation_counts).toEqual(
      options.expectedValidationCountsByRegistryId[source.registry_id]
    );
  }

  for (const membership of dataset.semanticMemberships) {
    expect(membership.input_source).toBe("LEFT_STICK");
    expect(membership.output_id_count).toBe(membership.output_ids.length);
    expect(membership.validation_counts).toEqual(
      options.expectedValidationCountsByRegistryId[membership.registry_id]
    );
    expect(membership.output_ids.length).toBe(new Set(membership.output_ids).size);

    const sourceFromRegistry = dataset.getSemanticSourceByRegistryId(
      membership.registry_id
    );
    const sourceFromSourceId = dataset.getSemanticSourceBySourceId(
      membership.source_id
    );
    expect(sourceFromRegistry).toBeDefined();
    expect(sourceFromSourceId).toBeDefined();
    expect(sourceFromRegistry?.source_id).toBe(membership.source_id);
    expect(sourceFromSourceId?.registry_id).toBe(membership.registry_id);

    for (const outputId of membership.output_ids) {
      expect(dataset.indexes.effectiveOutputById.has(outputId)).toBe(true);
    }
  }

  const noSmashMembership = dataset.getSemanticMembershipByMembershipId(
    "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1"
  );
  expect(noSmashMembership?.output_id_count).toBe(options.expectedNoSmashOutputIdCount);
  expect(
    dataset.getSemanticMembershipsByRegistryId(
      "standing_grounded_movement_ground_tap_jump_on_left_stick"
    ).length
  ).toBe(7);
}

const specialRegistryIds = ["standing", "crouching", "airborne"].map(
  (state) => `special_action_selection_${state}_frame_one_left_stick`
);

function assertSemanticCandidateInventoryInvariants(dataset: IndexedDataset): void {
  const candidates = dataset.getSemanticSourceCandidates();
  const seenCandidateIds = new Set<string>();
  let promotedReferenceCount = 0;
  const promotedCandidates = candidates.filter(
    (candidate) => candidate.promotion_status === "currently_promoted_reference"
  );
  const unpromotedCandidates = candidates.filter(
    (candidate) => candidate.promotion_status === "not_promoted"
  );

  expect(candidates).toHaveLength(40);
  expect(dataset.semanticSources).toHaveLength(40);
  expect(dataset.semanticMemberships).toHaveLength(234);
  expect(promotedCandidates).toHaveLength(40);
  expect(unpromotedCandidates).toHaveLength(0);

  for (const candidate of candidates) {
    expect(candidate.candidate_status).toBe("unreviewed");
    expect(candidate.input_source).toBe("LEFT_STICK");
    expect(seenCandidateIds.has(candidate.candidate_id)).toBe(false);
    seenCandidateIds.add(candidate.candidate_id);

    const mapVariant = dataset.getMapVariant(candidate.map_variant_id);
    expect(mapVariant).toBeDefined();
    expect(candidate.map_family_id).toBe(mapVariant?.map_family_id);
    expect(candidate.map_variant_label).toBe(mapVariant?.label);
    expect(candidate.source_authority_observed).toBe(mapVariant?.source_authority);
    expect(candidate.resolved_lookup_available).toBe(
      dataset.indexes.resolvedOutcomeLookupByMapVariantId.has(
        candidate.map_variant_id
      )
    );
    expect(dataset.getSemanticSourceCandidate(candidate.candidate_id)).toEqual(
      candidate
    );
    expect(
      dataset
        .getSemanticSourceCandidatesForMapVariant(candidate.map_variant_id)
        .some((indexedCandidate) => indexedCandidate.candidate_id === candidate.candidate_id)
    ).toBe(true);

    const fixtureSummary = candidate.fixture_result_summary;
    const fixture = dataset.semanticFixtureResults.find(
      (result) => result.map_variant_id === candidate.map_variant_id
    );
    if (candidate.source_authority_observed === "OWNER_APPROVED_RULE") {
      expect(fixture).toBeUndefined();
      expect(fixtureSummary).toBeUndefined();
      expect(candidate.context.special_input_frame).toBe(1);
    } else {
      expect(fixture).toBeDefined();
      expect(fixtureSummary).toBeDefined();
      expect(fixtureSummary?.compared_pixels).toBe(fixture?.compared_pixels);
      expect(fixtureSummary?.mismatched_pixels).toBe(fixture?.mismatched_pixels);
      expect(fixtureSummary?.deterministic_by_output_id).toBe(
        fixture?.deterministic_by_output_id
      );
      expect(fixtureSummary?.raw_override_count).toBe(fixture?.raw_override_count);
      expect(fixtureSummary?.semantic_extraction_allowed).toBe(
        fixture?.semantic_extraction_allowed
      );
      expect(fixtureSummary?.strategy).toBe(fixture?.strategy);
    }

    if (candidate.promotion_status === "not_promoted") {
      expect(candidate.promoted_source_reference).toBeUndefined();
      continue;
    }

    promotedReferenceCount += 1;
    const promotedReference = candidate.promoted_source_reference;
    expect(promotedReference).toBeDefined();
    const promotedSource = dataset.getSemanticSourceByRegistryId(
      promotedReference!.registry_id
    );
    expect(promotedSource?.source_id).toBe(promotedReference?.source_id);

    if (candidate.map_variant_id === "grounded_attacks.standing.neutral") {
      expect(promotedReference).toMatchObject({
        source_id:
          "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
        registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick",
        membership_id:
          "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1"
      });
      continue;
    }

    if (candidate.map_variant_id === "grounded_attacks.standing.forward") {
      expect(promotedReference).toMatchObject({
        source_id: "ssbu_left_stick_grounded_attack_standing_forward_outcomes_v0",
        registry_id: "grounded_attacks_standing_forward_left_stick"
      });
      expect(promotedReference?.membership_id).toBeUndefined();
      continue;
    }

    if (candidate.map_family_id === "special_action_selection") {
      expect(specialRegistryIds).toContain(promotedReference?.registry_id);
      expect(promotedSource).toHaveProperty("rule_provenance.input_frame", 1);
    } else {
      expect(promotedReference?.registry_id).toMatch(
        /^(standing|walking|crouching|running|dashing)_grounded_movement_|^aerial_movement_/
      );
    }
    expect(promotedReference?.membership_id).toBeUndefined();
  }

  const [aerialRunOffCandidate] =
    dataset.getSemanticSourceCandidatesForMapVariant(
      aerialRunOffFirst4fCandidateMapVariantId
    );
  expect(unpromotedCandidates).toEqual([]);
  expect(aerialRunOffCandidate).toMatchObject({
    candidate_id: "candidate.aerial_movements.airborne.run_off_first_4f.v1",
    context: {
      air_context: "RUN_OFF_FIRST_4F",
      input_family: "MOVEMENT",
      source_state: "Airborne",
      state_group: "AIRBORNE"
    },
    fixture_result_summary: {
      compared_pixels: 65_536,
      deterministic_by_output_id: true,
      mismatched_pixels: 0,
      raw_override_count: 1,
      semantic_extraction_allowed: true,
      strategy: "FIXTURE_EXTRACTED"
    },
    map_family_id: "aerial_movements",
    map_variant_id: aerialRunOffFirst4fCandidateMapVariantId,
    map_variant_label: "Airborne / 3 - Run Off First 4F",
    png_role: "semantic_source",
    promotion_status: "currently_promoted_reference",
    promoted_source_reference: {
      registry_id: "aerial_movement_airborne_run_off_first_4f_left_stick",
      source_id: "ssbu_left_stick_aerial_movement_airborne_run_off_first_4f_v0"
    },
    resolved_lookup_available: true,
    semantic_lookup_policy: "allowed"
  });
  expect(
    dataset.getSemanticSourceCandidatesForMapVariant(
      aerialRunOffFirst4fCandidateMapVariantId
    )
  ).toEqual([aerialRunOffCandidate]);
  expect(
    dataset.semanticSources.some(
      (source) => source.map_variant_id === aerialRunOffFirst4fCandidateMapVariantId
    )
  ).toBe(true);
  expect(
    dataset.semanticMemberships.filter((membership) =>
      membership.membership_id.includes("run_off_first_4f")
    )
  ).toHaveLength(7);
  expect(dataset.getMapVariant(aerialRunOffFirst4fCandidateMapVariantId)).toMatchObject({
    context: {
      air_context: "RUN_OFF_FIRST_4F",
      input_family: "MOVEMENT",
      source_state: "Airborne",
      state_group: "AIRBORNE"
    },
    png_role: "semantic_source",
    semantic_lookup_policy: "allowed",
    source_authority: "AUTHORITATIVE_WORKBOOK"
  });
  expect(
    dataset.getResolvedOutcome(aerialRunOffFirst4fCandidateMapVariantId, {
      raw_x: 128,
      raw_y: 128
    })
  ).toBe("No Action");

  for (const mapVariantId of dashToRunCandidateMapVariantIds) {
    const candidate = dataset.getSemanticSourceCandidatesForMapVariant(mapVariantId)[0];
    const mapVariant = dataset.getMapVariant(mapVariantId);
    const expectedFrameWindow = mapVariantId.includes(".f2_to_f6.")
      ? "F2_TO_F6"
      : mapVariantId.includes(".f7_to_run_transition_1.")
        ? "F7_TO_RUN_TRANSITION_1"
        : "RUN_TRANSITION";
    const expectedEdgeContext = mapVariantId.includes(".at_edge.")
      ? "AT_EDGE"
      : "NONE";
    const expectedTapJump = mapVariantId.endsWith("tap_jump_off") ? "OFF" : "ON";

    expect(mapVariant).toMatchObject({
      context: {
        dash_context: "DASH_TO_RUN",
        edge_context: expectedEdgeContext,
        frame_window: expectedFrameWindow,
        input_family: "MOVEMENT",
        source_state: "Dashing",
        state_group: "GROUNDED",
        tap_jump: expectedTapJump
      },
      png_role: "semantic_source",
      semantic_lookup_policy: "allowed",
      source_authority: "AUTHORITATIVE_WORKBOOK"
    });
    expect(candidate).toMatchObject({
      context: mapVariant?.context,
      map_family_id: "grounded_movements",
      promotion_status: "currently_promoted_reference",
      promoted_source_reference: dashToRunPromotedReferences[mapVariantId],
      resolved_lookup_available: true
    });
    expect(candidate?.promoted_source_reference).toEqual(
      dashToRunPromotedReferences[mapVariantId]
    );
    expect(candidate?.fixture_result_summary).toEqual({
      compared_pixels: 65_536,
      deterministic_by_output_id: true,
      mismatched_pixels: 0,
      raw_override_count: 1,
      semantic_extraction_allowed: true,
      strategy: "FIXTURE_EXTRACTED"
    });
  }

  for (const mapVariantId of dashingDashCandidateMapVariantIds) {
    const expectedTapJump = mapVariantId.endsWith("tap_jump_off") ? "OFF" : "ON";
    const expectedFrameWindow = mapVariantId.includes(".f15.")
      ? "F15"
      : "F16_ONWARD";

    expect(dataset.getMapVariant(mapVariantId)).toMatchObject({
      context: {
        dash_context: "DASH",
        edge_context: "NONE",
        frame_window: expectedFrameWindow,
        input_family: "MOVEMENT",
        source_state: "Dashing",
        state_group: "GROUNDED",
        tap_jump: expectedTapJump
      },
      png_role: "semantic_source",
      semantic_lookup_policy: "allowed",
      source_authority: "AUTHORITATIVE_WORKBOOK"
    });
    expect(
      dataset.getSemanticSourceCandidatesForMapVariant(mapVariantId)
    ).toMatchObject([
      {
        context: {
          dash_context: "DASH",
          edge_context: "NONE",
          frame_window: expectedFrameWindow,
          input_family: "MOVEMENT",
          source_state: "Dashing",
          state_group: "GROUNDED",
          tap_jump: expectedTapJump
        },
        map_family_id: "grounded_movements",
        promotion_status: "currently_promoted_reference",
        promoted_source_reference: dashingDashPromotedReferences[mapVariantId],
        resolved_lookup_available: true
      }
    ]);
  }

  for (const mapVariantId of dashingEdgeCandidateMapVariantIds) {
    const expectedFrameWindow = mapVariantId.includes(".f15.")
      ? "F15"
      : "F16_ONWARD";

    expect(dataset.getMapVariant(mapVariantId)).toMatchObject({
      context: {
        dash_context: "DASH",
        edge_context: "AT_EDGE",
        frame_window: expectedFrameWindow,
        input_family: "MOVEMENT",
        source_state: "Dashing",
        state_group: "GROUNDED",
        tap_jump: "ON"
      },
      png_role: "semantic_source",
      semantic_lookup_policy: "allowed",
      source_authority: "AUTHORITATIVE_WORKBOOK"
    });
    const [candidate] = dataset.getSemanticSourceCandidatesForMapVariant(mapVariantId);
    expect(candidate).toMatchObject({
      context: {
        dash_context: "DASH",
        edge_context: "AT_EDGE",
        frame_window: expectedFrameWindow,
        input_family: "MOVEMENT",
        source_state: "Dashing",
        state_group: "GROUNDED",
        tap_jump: "ON"
      },
      map_family_id: "grounded_movements",
      promotion_status: "currently_promoted_reference",
      promoted_source_reference: dashingEdgePromotedReferences[mapVariantId],
      resolved_lookup_available: true
    });
    expect(candidate.promoted_source_reference).toEqual(
      dashingEdgePromotedReferences[mapVariantId]
    );
    expect(
      dataset.semanticSources.some((source) => source.map_variant_id === mapVariantId)
    ).toBe(true);
  }

  for (const mapVariantId of teeterCandidateMapVariantIds) {
    const expectedTapJump = mapVariantId.endsWith("tap_jump_off") ? "OFF" : "ON";
    const expectedReference =
      teeterCandidatePromotedReferences[mapVariantId];

    expect(
      dataset.getSemanticSourceCandidatesForMapVariant(mapVariantId)
    ).toMatchObject([
      {
        context: {
          edge_context: "TEETER",
          input_family: "MOVEMENT",
          source_state: "Standing",
          state_group: "GROUNDED",
          tap_jump: expectedTapJump
        },
        map_family_id: "grounded_movements",
        promotion_status: "currently_promoted_reference",
        promoted_source_reference: expectedReference,
        resolved_lookup_available: true
      }
    ]);
    expect(
      dataset.getSemanticSourceCandidatesForMapVariant(mapVariantId)[0]
        ?.promoted_source_reference
    ).toEqual(expectedReference);
  }

  expect(
    dataset.getSemanticSourceCandidatesForMapVariant(runningEdgeCandidateMapVariantId)
  ).toMatchObject([
    {
      context: {
        edge_context: "AT_EDGE",
        input_family: "MOVEMENT",
        source_state: "Running",
        state_group: "GROUNDED",
        tap_jump: "ON"
      },
      map_family_id: "grounded_movements",
      promotion_status: "currently_promoted_reference",
      promoted_source_reference: runningEdgePromotedReference,
      resolved_lookup_available: true
    }
  ]);
  expect(
    dataset.getSemanticSourceCandidatesForMapVariant(
      runningEdgeCandidateMapVariantId
    )[0]?.promoted_source_reference
  ).toEqual(runningEdgePromotedReference);

  for (const mapVariantId of walkingEdgeCandidateMapVariantIds) {
    const expectedMovementSurface = mapVariantId.includes(".ground.")
      ? "GROUND"
      : "PLATFORM";

    expect(
      dataset.getSemanticSourceCandidatesForMapVariant(mapVariantId)
    ).toMatchObject([
      {
        map_family_id: "grounded_movements",
        promotion_status: "currently_promoted_reference",
        resolved_lookup_available: true,
        promoted_source_reference:
          walkingCandidatePromotedReferences[mapVariantId],
        context: {
          edge_context: "AT_EDGE",
          input_family: "MOVEMENT",
          movement_surface: expectedMovementSurface,
          source_state: "Walking",
          state_group: "GROUNDED",
          tap_jump: "ON"
        }
      }
    ]);
  }

  for (const mapVariantId of allWalkingCandidateMapVariantIds) {
    expect(
      dataset.getSemanticSourceCandidatesForMapVariant(mapVariantId)
    ).toMatchObject([
      {
        map_family_id: "grounded_movements",
        promotion_status: "currently_promoted_reference",
        resolved_lookup_available: true,
        promoted_source_reference:
          walkingCandidatePromotedReferences[mapVariantId]
      }
    ]);
  }

  expect(
    dataset.getSemanticSourceCandidatesForMapVariant(
      "aerial_movements.general.tap_jump_on"
    )
  ).toMatchObject([
    {
      map_family_id: "aerial_movements",
      promotion_status: "currently_promoted_reference",
      resolved_lookup_available: true,
      promoted_source_reference: {
        registry_id: "aerial_movement_general_tap_jump_on_left_stick",
        source_id: "ssbu_left_stick_aerial_movement_general_tap_jump_on_v0"
      }
    }
  ]);

  expect(
    dataset.getSemanticSourceCandidatesForMapVariant(
      aerialRunOffFirst4fCandidateMapVariantId
    )
  ).toMatchObject([
    {
      map_family_id: "aerial_movements",
      promotion_status: "currently_promoted_reference",
      resolved_lookup_available: true,
      context: {
        air_context: "RUN_OFF_FIRST_4F",
        input_family: "MOVEMENT",
        source_state: "Airborne",
        state_group: "AIRBORNE"
      },
      promoted_source_reference: {
        registry_id: "aerial_movement_airborne_run_off_first_4f_left_stick",
        source_id: "ssbu_left_stick_aerial_movement_airborne_run_off_first_4f_v0"
      }
    }
  ]);

  expect(
    dataset.getSemanticSourceCandidatesForMapVariant(
      "grounded_movements.crouching.general.tap_jump_off"
    )
  ).toMatchObject([
    {
      promotion_status: "currently_promoted_reference",
      resolved_lookup_available: true,
      promoted_source_reference: {
        registry_id: "crouching_grounded_movement_general_tap_jump_off_left_stick",
        source_id:
          "ssbu_left_stick_grounded_movement_crouching_general_tap_jump_off_v0"
      }
    }
  ]);

  expect(
    dataset.getSemanticSourceCandidatesForMapVariant(
      "grounded_movements.running.general.tap_jump_off"
    )
  ).toMatchObject([
    {
      promotion_status: "currently_promoted_reference",
      resolved_lookup_available: true,
      promoted_source_reference: {
        registry_id: "running_grounded_movement_general_tap_jump_off_left_stick",
        source_id: "ssbu_left_stick_grounded_movement_running_general_tap_jump_off_v0"
      }
    }
  ]);

  expect(
    dataset.getSemanticSourceCandidatesForMapVariant(
      "grounded_movements.running.general.tap_jump_on"
    )
  ).toMatchObject([
    {
      promotion_status: "currently_promoted_reference",
      resolved_lookup_available: true,
      promoted_source_reference: {
        registry_id: "running_grounded_movement_general_tap_jump_on_left_stick",
        source_id: "ssbu_left_stick_grounded_movement_running_general_tap_jump_on_v0"
      }
    }
  ]);

  expect(promotedReferenceCount).toBe(40);
}
