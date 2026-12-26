import {
  loadIndexedDatasetBundle,
  type ParsedDatasetBundle
} from "@senscope/dataset";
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
import semanticSourceCandidatesArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_source_candidates.left_stick.json";
import semanticSourcesArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_sources.left_stick.json";
import sourceInventoryArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/source_files.json";
import { describe, expect, it } from "vitest";
import {
  deriveMovementSourceState,
  getMovementSourceStateSortOrder,
  getMovementOutcomeMemberships,
  listPromotedMovementSources,
  listPromotedMovementSourcesByState,
  movementSourceStateOrder
} from "./movementOutcomeMemberships";

const runningEdgeCandidateMapVariantId =
  "grounded_movements.running.general.at_edge.tap_jump_on";
const dashingF15EdgeCandidateMapVariantId =
  "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on";
const dashingF16EdgeCandidateMapVariantId =
  "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on";
const dashToRunF2ToF6EdgeCandidateMapVariantId =
  "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on";
const dashToRunRunTransitionCandidateMapVariantId =
  "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_on";
const promotedDashToRunRegistryIds = [
  "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick",
  "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_off_left_stick",
  "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_on_left_stick",
  (
    "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_at_edge_"
    + "tap_jump_on_left_stick"
  ),
  "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_off_left_stick",
  "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_on_left_stick",
  "dashing_grounded_movement_dash_to_run_run_transition_at_edge_tap_jump_on_left_stick",
  "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_off_left_stick",
  "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_on_left_stick"
];

describe("movementOutcomeMemberships", () => {
  it("lists promoted Standing, Walking, Crouching, Running, Dashing, and Airborne movement sources from semantic artifacts only", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    const sources = listPromotedMovementSources(dataset);

    expect(sources.map((source) => source.registryId)).toEqual([
      "standing_grounded_movement_ground_tap_jump_off_left_stick",
      "standing_grounded_movement_ground_tap_jump_on_left_stick",
      "standing_grounded_movement_platform_tap_jump_off_left_stick",
      "standing_grounded_movement_platform_tap_jump_on_left_stick",
      "standing_grounded_movement_teeter_tap_jump_off_left_stick",
      "standing_grounded_movement_teeter_tap_jump_on_left_stick",
      "walking_grounded_movement_ground_at_edge_left_stick",
      "walking_grounded_movement_ground_tap_jump_off_left_stick",
      "walking_grounded_movement_ground_tap_jump_on_left_stick",
      "walking_grounded_movement_platform_at_edge_left_stick",
      "walking_grounded_movement_platform_tap_jump_off_left_stick",
      "walking_grounded_movement_platform_tap_jump_on_left_stick",
      "crouching_grounded_movement_general_tap_jump_off_left_stick",
      "crouching_grounded_movement_general_tap_jump_on_left_stick",
      "running_grounded_movement_general_at_edge_left_stick",
      "running_grounded_movement_general_tap_jump_off_left_stick",
      "running_grounded_movement_general_tap_jump_on_left_stick",
      "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick",
      "dashing_grounded_movement_dash_f15_tap_jump_off_left_stick",
      "dashing_grounded_movement_dash_f15_tap_jump_on_left_stick",
      "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick",
      "dashing_grounded_movement_dash_f16_onward_tap_jump_off_left_stick",
      "dashing_grounded_movement_dash_f16_onward_tap_jump_on_left_stick",
      ...promotedDashToRunRegistryIds,
      "aerial_movement_airborne_run_off_first_4f_left_stick",
      "aerial_movement_general_tap_jump_off_left_stick",
      "aerial_movement_general_tap_jump_on_left_stick"
    ]);
    expect(sources.map((source) => source.sourceState)).toEqual([
      "Standing",
      "Standing",
      "Standing",
      "Standing",
      "Standing",
      "Standing",
      "Walking",
      "Walking",
      "Walking",
      "Walking",
      "Walking",
      "Walking",
      "Crouching",
      "Crouching",
      "Running",
      "Running",
      "Running",
      "Dashing",
      "Dashing",
      "Dashing",
      "Dashing",
      "Dashing",
      "Dashing",
      "Dashing",
      "Dashing",
      "Dashing",
      "Dashing",
      "Dashing",
      "Dashing",
      "Dashing",
      "Dashing",
      "Dashing",
      "Airborne",
      "Airborne",
      "Airborne"
    ]);
    expect(
      sources.some(
        (source) => source.mapVariantId === "grounded_attacks.standing.forward"
      )
    ).toBe(false);
    expect(
      sources.filter((source) => source.mapVariantId.startsWith("aerial_movements."))
        .length
    ).toBe(3);
    expect(
      sources.filter((source) =>
        source.mapVariantId.startsWith("grounded_movements.standing.")
      ).length
    ).toBe(6);
    expect(
      sources.filter((source) =>
        source.mapVariantId.startsWith("grounded_movements.running.")
      ).length
    ).toBe(3);
    expect(
      sources.filter((source) =>
        source.mapVariantId.startsWith("grounded_movements.dashing.dash.")
      ).length
    ).toBe(6);
    expect(
      sources.filter((source) =>
        source.mapVariantId.startsWith("grounded_movements.dashing.dash_to_run.")
      ).length
    ).toBe(9);
    expect(
      sources.some((source) => source.mapVariantId === runningEdgeCandidateMapVariantId)
    ).toBe(true);
    expect(
      dataset
        .getSemanticSourceCandidates()
        .filter((candidate) => candidate.map_variant_id.startsWith("grounded_movements.running."))
        .map((candidate) => ({
          mapVariantId: candidate.map_variant_id,
          promotionStatus: candidate.promotion_status
        }))
    ).toEqual([
      {
        mapVariantId: "grounded_movements.running.general.tap_jump_off",
        promotionStatus: "currently_promoted_reference"
      },
      {
        mapVariantId: "grounded_movements.running.general.tap_jump_on",
        promotionStatus: "currently_promoted_reference"
      },
      {
        mapVariantId: runningEdgeCandidateMapVariantId,
        promotionStatus: "currently_promoted_reference"
      }
    ]);
    expect(
      sources.filter((source) =>
        source.mapVariantId.startsWith("grounded_movements.walking.")
      ).length
    ).toBe(6);
    expect(
      dataset
        .getSemanticSourceCandidates()
        .filter((candidate) => candidate.map_variant_id.includes(".walking."))
        .map((candidate) => candidate.map_variant_id)
    ).toEqual([
      "grounded_movements.walking.ground.tap_jump_off",
      "grounded_movements.walking.platform.tap_jump_off",
      "grounded_movements.walking.ground.tap_jump_on",
      "grounded_movements.walking.ground.at_edge.tap_jump_on",
      "grounded_movements.walking.platform.tap_jump_on",
      "grounded_movements.walking.platform.at_edge.tap_jump_on"
    ]);
    const walkingGroundEdge = sources.find(
      (source) =>
        source.mapVariantId === "grounded_movements.walking.ground.at_edge.tap_jump_on"
    );
    const walkingPlatformEdge = sources.find(
      (source) =>
        source.mapVariantId ===
        "grounded_movements.walking.platform.at_edge.tap_jump_on"
    );
    const runningEdge = sources.find(
      (source) => source.mapVariantId === runningEdgeCandidateMapVariantId
    );
    const dashingF15TapJumpOff = sources.find(
      (source) =>
        source.mapVariantId === "grounded_movements.dashing.dash.f15.tap_jump_off"
    );
    const dashingF15Edge = sources.find(
      (source) => source.mapVariantId === dashingF15EdgeCandidateMapVariantId
    );
    const dashingF16TapJumpOn = sources.find(
      (source) =>
        source.mapVariantId ===
        "grounded_movements.dashing.dash.f16_onward.tap_jump_on"
    );
    const dashingF16Edge = sources.find(
      (source) => source.mapVariantId === dashingF16EdgeCandidateMapVariantId
    );
    const dashToRunF2ToF6Edge = sources.find(
      (source) => source.mapVariantId === dashToRunF2ToF6EdgeCandidateMapVariantId
    );
    const dashToRunRunTransition = sources.find(
      (source) => source.mapVariantId === dashToRunRunTransitionCandidateMapVariantId
    );
    const teeterTapJumpOff = sources.find(
      (source) =>
        source.mapVariantId === "grounded_movements.standing.teeter.tap_jump_off"
    );
    const teeterTapJumpOn = sources.find(
      (source) =>
        source.mapVariantId === "grounded_movements.standing.teeter.tap_jump_on"
    );
    const aerialRunOff = sources.find(
      (source) =>
        source.mapVariantId === "aerial_movements.airborne.run_off_first_4f"
    );
    expect(walkingGroundEdge?.edgeContext).toBe("AT_EDGE");
    expect(walkingPlatformEdge?.edgeContext).toBe("AT_EDGE");
    expect(teeterTapJumpOff?.sourceState).toBe("Standing");
    expect(teeterTapJumpOff?.edgeContext).toBe("TEETER");
    expect(teeterTapJumpOn?.sourceState).toBe("Standing");
    expect(teeterTapJumpOn?.edgeContext).toBe("TEETER");
    expect(runningEdge?.sourceState).toBe("Running");
    expect(runningEdge?.edgeContext).toBe("AT_EDGE");
    expect(runningEdge?.scope).toBe(
      "Grounded Movements / Running / General (At The Edge) / LEFT_STICK"
    );
    expect(dashingF15TapJumpOff).toMatchObject({
      sourceState: "Dashing",
      dashContext: "DASH",
      frameWindow: "F15",
      tapJump: "OFF",
      scope: "Grounded Movements / Dashing / Dash / F15 (No Tap Jump) / LEFT_STICK"
    });
    expect(dashingF16TapJumpOn).toMatchObject({
      sourceState: "Dashing",
      dashContext: "DASH",
      frameWindow: "F16_ONWARD",
      tapJump: "ON",
      scope: "Grounded Movements / Dashing / Dash / F16 Onward / LEFT_STICK"
    });
    expect(dashingF15Edge).toMatchObject({
      sourceState: "Dashing",
      dashContext: "DASH",
      edgeContext: "AT_EDGE",
      frameWindow: "F15",
      tapJump: "ON",
      scope:
        "Grounded Movements / Dashing / Dash / F15 (At The Edge) / LEFT_STICK"
    });
    expect(dashingF16Edge).toMatchObject({
      sourceState: "Dashing",
      dashContext: "DASH",
      edgeContext: "AT_EDGE",
      frameWindow: "F16_ONWARD",
      tapJump: "ON",
      scope:
        "Grounded Movements / Dashing / Dash / F16 Onward (At The Edge) / LEFT_STICK"
    });
    expect(dashToRunF2ToF6Edge).toMatchObject({
      sourceState: "Dashing",
      dashContext: "DASH_TO_RUN",
      edgeContext: "AT_EDGE",
      frameWindow: "F2_TO_F6",
      tapJump: "ON",
      scope:
        "Grounded Movements / Dashing / Dash to Run / F2 to F6 (At The Edge) / LEFT_STICK"
    });
    expect(dashToRunRunTransition).toMatchObject({
      sourceState: "Dashing",
      dashContext: "DASH_TO_RUN",
      frameWindow: "RUN_TRANSITION",
      tapJump: "ON",
      scope:
        "Grounded Movements / Dashing / Dash to Run / Run Transition / LEFT_STICK"
    });
    expect(aerialRunOff).toMatchObject({
      sourceState: "Airborne",
      airContext: "RUN_OFF_FIRST_4F",
      scope: "Aerial Movements / Airborne / 3 - Run Off First 4F / LEFT_STICK"
    });
  });

  it("groups promoted movement sources by source state", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    const grouped = listPromotedMovementSourcesByState(dataset);

    expect(grouped.get("Standing")?.map((source) => source.registryId)).toEqual([
      "standing_grounded_movement_ground_tap_jump_off_left_stick",
      "standing_grounded_movement_ground_tap_jump_on_left_stick",
      "standing_grounded_movement_platform_tap_jump_off_left_stick",
      "standing_grounded_movement_platform_tap_jump_on_left_stick",
      "standing_grounded_movement_teeter_tap_jump_off_left_stick",
      "standing_grounded_movement_teeter_tap_jump_on_left_stick"
    ]);
    expect(grouped.get("Walking")?.map((source) => source.registryId)).toEqual([
      "walking_grounded_movement_ground_at_edge_left_stick",
      "walking_grounded_movement_ground_tap_jump_off_left_stick",
      "walking_grounded_movement_ground_tap_jump_on_left_stick",
      "walking_grounded_movement_platform_at_edge_left_stick",
      "walking_grounded_movement_platform_tap_jump_off_left_stick",
      "walking_grounded_movement_platform_tap_jump_on_left_stick"
    ]);
    expect(grouped.get("Crouching")?.map((source) => source.registryId)).toEqual([
      "crouching_grounded_movement_general_tap_jump_off_left_stick",
      "crouching_grounded_movement_general_tap_jump_on_left_stick"
    ]);
    expect(grouped.get("Running")?.map((source) => source.registryId)).toEqual([
      "running_grounded_movement_general_at_edge_left_stick",
      "running_grounded_movement_general_tap_jump_off_left_stick",
      "running_grounded_movement_general_tap_jump_on_left_stick"
    ]);
    expect(grouped.get("Dashing")?.map((source) => source.registryId)).toEqual([
      "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick",
      "dashing_grounded_movement_dash_f15_tap_jump_off_left_stick",
      "dashing_grounded_movement_dash_f15_tap_jump_on_left_stick",
      "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick",
      "dashing_grounded_movement_dash_f16_onward_tap_jump_off_left_stick",
      "dashing_grounded_movement_dash_f16_onward_tap_jump_on_left_stick",
      ...promotedDashToRunRegistryIds
    ]);
    expect(grouped.get("Airborne")?.map((source) => source.registryId)).toEqual([
      "aerial_movement_airborne_run_off_first_4f_left_stick",
      "aerial_movement_general_tap_jump_off_left_stick",
      "aerial_movement_general_tap_jump_on_left_stick"
    ]);
    expect(Array.from(grouped.keys())).toEqual([
      "Standing",
      "Walking",
      "Crouching",
      "Running",
      "Dashing",
      "Airborne"
    ]);
  });

  it("exports the shared promoted movement source-state display order", () => {
    expect(movementSourceStateOrder).toEqual([
      "Standing",
      "Walking",
      "Crouching",
      "Running",
      "Dashing",
      "Airborne"
    ]);
    expect(
      [
        "grounded_movements.standing.ground.tap_jump_off",
        "grounded_movements.walking.ground.tap_jump_off",
        "grounded_movements.crouching.general.tap_jump_off",
        "grounded_movements.running.general.tap_jump_off",
        "grounded_movements.dashing.dash.f15.tap_jump_off",
        "aerial_movements.general.tap_jump_off",
        "aerial_movements.airborne.run_off_first_4f"
      ]
        .map((mapVariantId) => deriveMovementSourceState({ mapVariantId }))
        .map(getMovementSourceStateSortOrder)
    ).toEqual([0, 1, 2, 3, 4, 5, 5]);
  });

  it("returns promoted Walking memberships with fused Walk / Turnaround only", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    const tapJumpOff = getMovementOutcomeMemberships(
      dataset,
      "walking_grounded_movement_ground_tap_jump_off_left_stick"
    );
    const tapJumpOn = getMovementOutcomeMemberships(
      dataset,
      "walking_grounded_movement_platform_tap_jump_on_left_stick"
    );
    const groundAtEdge = getMovementOutcomeMemberships(
      dataset,
      "walking_grounded_movement_ground_at_edge_left_stick"
    );
    const platformAtEdge = getMovementOutcomeMemberships(
      dataset,
      "walking_grounded_movement_platform_at_edge_left_stick"
    );
    const labels = [...tapJumpOff, ...tapJumpOn, ...groundAtEdge, ...platformAtEdge].map(
      (membership) => membership.source_outcome_label
    );

    expect(tapJumpOff.map((membership) => membership.source_outcome_label)).toEqual([
      "Crouch",
      "Dash",
      "Deadzone",
      "No Action",
      "Walk / Turnaround"
    ]);
    expect(tapJumpOn.map((membership) => membership.source_outcome_label)).toEqual([
      "Crouch",
      "Dash",
      "Deadzone",
      "Full Hop",
      "No Action",
      "Platform drop",
      "Short Hop",
      "Walk / Turnaround"
    ]);
    expect(groundAtEdge.map((membership) => membership.source_outcome_label)).toEqual([
      "Buffered Coyote Jump",
      "Crouch",
      "Dash",
      "Deadzone",
      "Full Hop",
      "No Action",
      "Short Hop",
      "Walk / Turnaround"
    ]);
    expect(platformAtEdge.map((membership) => membership.source_outcome_label)).toEqual([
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
    expect(labels).toContain("Walk / Turnaround");
    expect(labels).not.toContain("Walk");
    expect(labels).not.toContain("Turnaround");
  });

  it("returns source-backed crouching memberships with generated source labels", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    const tapJumpOff = getMovementOutcomeMemberships(
      dataset,
      "crouching_grounded_movement_general_tap_jump_off_left_stick"
    );
    const tapJumpOn = getMovementOutcomeMemberships(
      dataset,
      "crouching_grounded_movement_general_tap_jump_on_left_stick"
    );

    expect(tapJumpOff.map((membership) => membership.source_outcome_label)).toEqual([
      "Crawl",
      "Crawl max speed",
      "Crouch",
      "Dash",
      "Deadzone",
      "Uncrouch",
      "Walk"
    ]);
    expect(tapJumpOn.map((membership) => membership.source_outcome_label)).toEqual([
      "Crawl",
      "Crawl max speed",
      "Crouch",
      "Dash",
      "Deadzone",
      "Full Hop",
      "Short Hop",
      "Uncrouch",
      "Walk"
    ]);
  });

  it("returns promoted Running edge memberships with at-edge source labels", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    const runningEdge = getMovementOutcomeMemberships(
      dataset,
      "running_grounded_movement_general_at_edge_left_stick"
    );

    expect(runningEdge.map((membership) => membership.source_outcome_label)).toEqual([
      "Buffered Coyote Jump",
      "Deadzone",
      "Full Hop",
      "No Action",
      "Run",
      "Run-Turnaround",
      "Short Hop"
    ]);
  });

  it("returns promoted Dashing Dash frame-window memberships with generated source labels", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    const f15TapJumpOff = getMovementOutcomeMemberships(
      dataset,
      "dashing_grounded_movement_dash_f15_tap_jump_off_left_stick"
    );
    const f16TapJumpOff = getMovementOutcomeMemberships(
      dataset,
      "dashing_grounded_movement_dash_f16_onward_tap_jump_off_left_stick"
    );
    const f15TapJumpOn = getMovementOutcomeMemberships(
      dataset,
      "dashing_grounded_movement_dash_f15_tap_jump_on_left_stick"
    );
    const f16TapJumpOn = getMovementOutcomeMemberships(
      dataset,
      "dashing_grounded_movement_dash_f16_onward_tap_jump_on_left_stick"
    );
    const f15Edge = getMovementOutcomeMemberships(
      dataset,
      "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick"
    );
    const f16Edge = getMovementOutcomeMemberships(
      dataset,
      "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick"
    );

    expect(f15TapJumpOff.map((membership) => membership.source_outcome_label)).toEqual([
      "Dash",
      "Deadzone",
      "No Action"
    ]);
    expect(f16TapJumpOff.map((membership) => membership.source_outcome_label)).toEqual([
      "Dash",
      "Deadzone",
      "No Action"
    ]);
    expect(f15TapJumpOn.map((membership) => membership.source_outcome_label)).toEqual([
      "Dash",
      "Deadzone",
      "Full Hop",
      "No Action",
      "Short Hop"
    ]);
    expect(f16TapJumpOn.map((membership) => membership.source_outcome_label)).toEqual([
      "Dash",
      "Deadzone",
      "Full Hop",
      "No Action",
      "Short Hop"
    ]);
    expect(f15Edge.map((membership) => membership.source_outcome_label)).toEqual([
      "Buffered Coyote Jump",
      "Dash",
      "Deadzone",
      "Full Hop",
      "No Action",
      "Short Hop"
    ]);
    expect(f16Edge.map((membership) => membership.source_outcome_label)).toEqual([
      "Buffered Coyote Jump",
      "Dash",
      "Deadzone",
      "Full Hop",
      "No Action",
      "Short Hop"
    ]);
  });

  it("returns promoted Dash-to-run memberships with generated source labels", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    const f2ToF6Edge = getMovementOutcomeMemberships(
      dataset,
      "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick"
    );
    const runTransition = getMovementOutcomeMemberships(
      dataset,
      "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_on_left_stick"
    );

    expect(f2ToF6Edge.map((membership) => membership.source_outcome_label)).toEqual([
      "Buffered Coyote Jump",
      "Dash",
      "Dash to Run",
      "Deadzone",
      "Full Hop",
      "No Action",
      "Short Hop"
    ]);
    expect(runTransition.map((membership) => membership.source_outcome_label)).toEqual([
      "Deadzone",
      "Full Hop",
      "No Action",
      "Run",
      "Short Hop"
    ]);
  });

  it("exposes independent overlapping airborne conditions", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    const tapJumpOff = getMovementOutcomeMemberships(
      dataset,
      "aerial_movement_general_tap_jump_off_left_stick"
    );
    const tapJumpOn = getMovementOutcomeMemberships(
      dataset,
      "aerial_movement_general_tap_jump_on_left_stick"
    );

    expect(tapJumpOff.map((membership) => membership.source_outcome_label)).toEqual([
      "Deadzone",
      "Don't catch ledge",
      "Fast fall eligible",
      "No Action",
      "Platform fallthrough"
    ]);
    expect(tapJumpOn.map((membership) => membership.source_outcome_label)).toEqual([
      "Aerial Jump",
      "Deadzone",
      "Don't catch ledge",
      "Fast fall eligible",
      "No Action",
      "Platform fallthrough"
    ]);
    for (const memberships of [tapJumpOff, tapJumpOn]) {
      const ids = (label: string) => memberships.find(m => m.source_outcome_label === label)!.output_ids;
      const through = new Set(ids("Platform fallthrough"));
      const fast = ids("Fast fall eligible");
      expect(through.size - fast.length).toBe(499);
      expect(fast.every(id => through.has(id))).toBe(true);
      expect(ids("Don't catch ledge")).toEqual(fast);
    }
  });

  it("returns promoted Aerial Run Off First 4F memberships with air context", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    const runOffSource = listPromotedMovementSources(dataset).find(
      (source) =>
        source.registryId === "aerial_movement_airborne_run_off_first_4f_left_stick"
    );
    const runOffMemberships = getMovementOutcomeMemberships(
      dataset,
      "aerial_movement_airborne_run_off_first_4f_left_stick"
    );

    expect(runOffSource).toMatchObject({
      sourceState: "Airborne",
      airContext: "RUN_OFF_FIRST_4F",
      context: "aerial_movement_airborne_run_off_first_4f",
      mapVariantId: "aerial_movements.airborne.run_off_first_4f"
    });
    expect(
      runOffMemberships.map((membership) => ({
        label: membership.source_outcome_label,
        count: membership.output_id_count
      }))
    ).toEqual([
      { label: "Aerial Jump", count: 1274 },
      { label: "Coyote Jump", count: 685 },
      { label: "Deadzone", count: 441 },
      { label: "Don't catch ledge", count: 1460 },
      { label: "Fast fall eligible", count: 1460 },
      { label: "No Action", count: 5882 },
      { label: "Platform fallthrough", count: 1959 }
    ]);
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
    semanticSourceCandidates: semanticSourceCandidatesArtifact,
    sourceInventory: sourceInventoryArtifact
  };
}
