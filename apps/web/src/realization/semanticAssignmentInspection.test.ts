import {
  loadIndexedDatasetBundle,
  type IndexedDataset,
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
import semanticSourcesArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_sources.left_stick.json";
import sourceInventoryArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/source_files.json";
import type { RawCoord } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import {
  getStandingGroundedMovementOutcomeMembership,
  getStandingGroundedMovementOutcomeMemberships
} from "./standingGroundedMovementOutcomeMemberships";
import { getMovementOutcomeMemberships } from "./movementOutcomeMemberships";
import { inspectAssignmentSemantics } from "./semanticAssignmentInspection";

describe("inspectAssignmentSemantics", () => {
  it("resolves output_id and marks assignment excluded by promoted no-smash membership", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const membership = dataset.getSemanticMembershipByRegistryId(
      "no_smash_grounded_attacks_standing_neutral_left_stick"
    );
    const outputId = membership?.output_ids[0];

    expect(outputId).toBeDefined();
    const rawCoord = firstRawForOutput(dataset, outputId!);
    const inspection = inspectAssignmentSemantics({
      dataset,
      request: {
        rawCoord
      }
    });

    expect(inspection.outputId).toBe(outputId);
    expect(inspection.noSmash.available).toBe(true);
    expect(inspection.noSmash.excludedByNoSmash).toBe(true);
    expect(inspection.noSmash.outputIdCount).toBe(3538);
  });

  it("marks assignments outside no-smash membership as not excluded", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const membership = dataset.getSemanticMembershipByRegistryId(
      "no_smash_grounded_attacks_standing_neutral_left_stick"
    );
    const excludedOutputIds = new Set(membership?.output_ids ?? []);
    const nonExcludedOutput = dataset.effectiveOutputs.find(
      (output) => !excludedOutputIds.has(output.output_id)
    );

    expect(nonExcludedOutput).toBeDefined();
    const inspection = inspectAssignmentSemantics({
      dataset,
      request: {
        rawCoord: firstRawForOutput(dataset, nonExcludedOutput!.output_id)
      }
    });

    expect(inspection.outputId).toBe(nonExcludedOutput?.output_id);
    expect(inspection.noSmash.excludedByNoSmash).toBe(false);
  });

  it("keeps movement source contexts separate and returns exact matched outcome labels", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const walkMemberships = getStandingGroundedMovementOutcomeMemberships(
      dataset,
      "standing_grounded_movement_ground_tap_jump_off_left_stick"
    ).filter((membership) => membership.source_outcome_label === "Walk");
    const walkOutputId = walkMemberships[0]?.output_ids[0];

    expect(walkOutputId).toBeDefined();
    const inspection = inspectAssignmentSemantics({
      dataset,
      request: {
        rawCoord: firstRawForOutput(dataset, walkOutputId!)
      }
    });
    const sourceMatch = inspection.movementOutcomes.find(
      (movement) =>
        movement.registryId ===
        "standing_grounded_movement_ground_tap_jump_off_left_stick"
    );

    expect(inspection.movementOutcomes).toHaveLength(35);
    expect(
      inspection.movementOutcomes.some(
        (movement) => movement.registryId === "grounded_attacks.standing.forward"
      )
    ).toBe(false);
    expect(sourceMatch?.matchedOutcomeLabels).toEqual(["Walk"]);
    expect(sourceMatch?.sourceState).toBe("Standing");
    expect(sourceMatch?.matchedMembershipIds).toEqual([
      "standing_grounded_movement_ground_tap_jump_off_left_stick.walk_output_ids.v1"
    ]);
    expect(
      inspection.movementOutcomes.find(
        (movement) =>
          movement.registryId === "walking_grounded_movement_ground_at_edge_left_stick"
      )?.edgeContext
    ).toBe("AT_EDGE");
    expect(
      inspection.movementOutcomes.find(
        (movement) =>
          movement.registryId ===
          "walking_grounded_movement_platform_at_edge_left_stick"
      )?.edgeContext
    ).toBe("AT_EDGE");
    expect(
      inspection.movementOutcomes.find(
        (movement) =>
          movement.registryId ===
          "standing_grounded_movement_teeter_tap_jump_off_left_stick"
      )?.edgeContext
    ).toBe("TEETER");
    const runningEdgeSource = inspection.movementOutcomes.find(
      (movement) =>
        movement.registryId ===
        "running_grounded_movement_general_at_edge_left_stick"
    );
    expect(runningEdgeSource?.sourceState).toBe("Running");
    expect(runningEdgeSource?.edgeContext).toBe("AT_EDGE");
    expect(runningEdgeSource?.mapVariantId).toBe(
      "grounded_movements.running.general.at_edge.tap_jump_on"
    );
    expect(runningEdgeSource?.membershipCount).toBe(7);
    const dashingSource = inspection.movementOutcomes.find(
      (movement) =>
        movement.registryId ===
        "dashing_grounded_movement_dash_f15_tap_jump_off_left_stick"
    );
    const dashingEdgeSource = inspection.movementOutcomes.find(
      (movement) =>
        movement.registryId ===
        "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick"
    );
    expect(dashingSource).toMatchObject({
      sourceState: "Dashing",
      dashContext: "DASH",
      frameWindow: "F15",
      tapJump: "OFF",
      mapVariantId: "grounded_movements.dashing.dash.f15.tap_jump_off",
      membershipCount: 3
    });
    expect(dashingEdgeSource).toMatchObject({
      sourceState: "Dashing",
      dashContext: "DASH",
      edgeContext: "AT_EDGE",
      frameWindow: "F15",
      tapJump: "ON",
      mapVariantId: "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on",
      membershipCount: 5
    });
    expect(
      inspection.movementOutcomes.find(
        (movement) =>
          movement.registryId ===
          "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick"
      )
    ).toMatchObject({
      sourceState: "Dashing",
      dashContext: "DASH_TO_RUN",
      edgeContext: "AT_EDGE",
      frameWindow: "F2_TO_F6",
      tapJump: "ON",
      mapVariantId: "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on",
      membershipCount: 7
    });
    expect(
      inspection.movementOutcomes.find(
        (movement) =>
          movement.registryId ===
          "aerial_movement_airborne_run_off_first_4f_left_stick"
      )
    ).toMatchObject({
      sourceState: "Airborne",
      airContext: "RUN_OFF_FIRST_4F",
      mapVariantId: "aerial_movements.airborne.run_off_first_4f",
      membershipCount: 6
    });
  });

  it("evaluates compound movement preset fits with satisfied and failed child counts", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const platformDropMembership = getStandingGroundedMovementOutcomeMembership(
      dataset,
      "standing_grounded_movement_platform_tap_jump_off_left_stick",
      "Platform Drop"
    );
    const dashMembership = getStandingGroundedMovementOutcomeMembership(
      dataset,
      "standing_grounded_movement_ground_tap_jump_off_left_stick",
      "Dash"
    );

    expect(platformDropMembership?.output_ids[0]).toBeDefined();
    expect(dashMembership?.output_ids[0]).toBeDefined();
    const satisfiedInspection = inspectAssignmentSemantics({
      dataset,
      request: {
        rawCoord: firstRawForOutput(dataset, platformDropMembership!.output_ids[0]!)
      }
    });
    const failedInspection = inspectAssignmentSemantics({
      dataset,
      request: {
        rawCoord: firstRawForOutput(dataset, dashMembership!.output_ids[0]!)
      }
    });
    const satisfiedPreset = satisfiedInspection.compoundMovementPresetFits.find(
      (fit) => fit.presetId === "semantic-standing-platform-drop-compound"
    );
    const failedPreset = failedInspection.compoundMovementPresetFits.find(
      (fit) => fit.presetId === "semantic-standing-ground-walk-not-dash-compound"
    );

    expect(satisfiedPreset).toMatchObject({
      satisfied: true,
      evaluatedRequirementCount: 1,
      satisfiedRequirementCount: 1,
      failedRequirementCount: 0
    });
    expect(failedPreset).toMatchObject({
      satisfied: false
    });
    expect((failedPreset?.failedRequirementCount ?? 0) > 0).toBe(true);
  });

  it("inspects promoted crouching movement memberships", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const crawlMembership = getMovementOutcomeMemberships(
      dataset,
      "crouching_grounded_movement_general_tap_jump_on_left_stick"
    ).find((membership) => membership.source_outcome_label === "Crawl");

    expect(crawlMembership?.output_ids[0]).toBeDefined();
    const inspection = inspectAssignmentSemantics({
      dataset,
      request: {
        rawCoord: firstRawForOutput(dataset, crawlMembership!.output_ids[0]!)
      }
    });
    const sourceMatch = inspection.movementOutcomes.find(
      (movement) =>
        movement.registryId ===
        "crouching_grounded_movement_general_tap_jump_on_left_stick"
    );

    expect(sourceMatch?.sourceState).toBe("Crouching");
    expect(sourceMatch?.matchedOutcomeLabels).toContain("Crawl");
  });

  it("inspects promoted Walking memberships and keeps fused label", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const fusedMembership = getMovementOutcomeMemberships(
      dataset,
      "walking_grounded_movement_ground_tap_jump_off_left_stick"
    ).find((membership) => membership.source_outcome_label === "Walk / Turnaround");

    expect(fusedMembership?.output_ids[0]).toBeDefined();
    const inspection = inspectAssignmentSemantics({
      dataset,
      request: {
        rawCoord: firstRawForOutput(dataset, fusedMembership!.output_ids[0]!)
      }
    });
    const sourceMatch = inspection.movementOutcomes.find(
      (movement) =>
        movement.registryId ===
        "walking_grounded_movement_ground_tap_jump_off_left_stick"
    );

    expect(sourceMatch?.sourceState).toBe("Walking");
    expect(sourceMatch?.matchedOutcomeLabels).toContain("Walk / Turnaround");
    expect(sourceMatch?.matchedOutcomeLabels).not.toContain("Walk");
    expect(sourceMatch?.matchedOutcomeLabels).not.toContain("Turnaround");
  });

  it("inspects promoted Dashing Dash memberships with frame-window metadata", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const dashMembership = getMovementOutcomeMemberships(
      dataset,
      "dashing_grounded_movement_dash_f16_onward_tap_jump_on_left_stick"
    ).find((membership) => membership.source_outcome_label === "Dash");

    expect(dashMembership?.output_ids[0]).toBeDefined();
    const inspection = inspectAssignmentSemantics({
      dataset,
      request: {
        rawCoord: firstRawForOutput(dataset, dashMembership!.output_ids[0]!)
      }
    });
    const sourceMatch = inspection.movementOutcomes.find(
      (movement) =>
        movement.registryId ===
        "dashing_grounded_movement_dash_f16_onward_tap_jump_on_left_stick"
    );

    expect(sourceMatch).toMatchObject({
      sourceState: "Dashing",
      dashContext: "DASH",
      frameWindow: "F16_ONWARD",
      tapJump: "ON"
    });
    expect(sourceMatch?.matchedOutcomeLabels).toContain("Dash");
  });

  it("inspects promoted Dashing edge memberships with at-edge metadata", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const edgeMembership = getMovementOutcomeMemberships(
      dataset,
      "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick"
    ).find((membership) => membership.source_outcome_label === "Buffered Coyote Jump");

    expect(edgeMembership?.output_ids[0]).toBeDefined();
    const inspection = inspectAssignmentSemantics({
      dataset,
      request: {
        rawCoord: firstRawForOutput(dataset, edgeMembership!.output_ids[0]!)
      }
    });
    const sourceMatch = inspection.movementOutcomes.find(
      (movement) =>
        movement.registryId ===
        "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick"
    );

    expect(sourceMatch).toMatchObject({
      sourceState: "Dashing",
      dashContext: "DASH",
      edgeContext: "AT_EDGE",
      frameWindow: "F16_ONWARD",
      tapJump: "ON",
      mapVariantId: "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on"
    });
    expect(sourceMatch?.matchedOutcomeLabels).toContain("Buffered Coyote Jump");
  });

  it("inspects promoted Dash-to-run memberships with source metadata", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const dashToRunMembership = getMovementOutcomeMemberships(
      dataset,
      "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick"
    ).find((membership) => membership.source_outcome_label === "Dash to Run");

    expect(dashToRunMembership?.output_ids[0]).toBeDefined();
    const inspection = inspectAssignmentSemantics({
      dataset,
      request: {
        rawCoord: firstRawForOutput(dataset, dashToRunMembership!.output_ids[0]!)
      }
    });
    const sourceMatch = inspection.movementOutcomes.find(
      (movement) =>
        movement.registryId ===
        "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick"
    );

    expect(sourceMatch).toMatchObject({
      sourceState: "Dashing",
      dashContext: "DASH_TO_RUN",
      edgeContext: "AT_EDGE",
      frameWindow: "F2_TO_F6",
      tapJump: "ON",
      mapVariantId:
        "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on"
    });
    expect(sourceMatch?.matchedOutcomeLabels).toContain("Dash to Run");
  });

  it("inspects promoted airborne movement memberships and keeps fused label", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const fusedMembership = getMovementOutcomeMemberships(
      dataset,
      "aerial_movement_general_tap_jump_on_left_stick"
    ).find(
      (membership) =>
        membership.source_outcome_label === "Fast Fall / Don't Catch Ledge"
    );

    expect(fusedMembership?.output_ids[0]).toBeDefined();
    const inspection = inspectAssignmentSemantics({
      dataset,
      request: {
        rawCoord: firstRawForOutput(dataset, fusedMembership!.output_ids[0]!)
      }
    });
    const sourceMatch = inspection.movementOutcomes.find(
      (movement) =>
        movement.registryId === "aerial_movement_general_tap_jump_on_left_stick"
    );

    expect(sourceMatch?.sourceState).toBe("Airborne");
    expect(sourceMatch?.matchedOutcomeLabels).toContain(
      "Fast Fall / Don't Catch Ledge"
    );
    expect(sourceMatch?.matchedOutcomeLabels).not.toContain("Fast Fall");
    expect(sourceMatch?.matchedOutcomeLabels).not.toContain("Don't Catch Ledge");
  });

  it("returns diagnostics when raw coordinate cannot be resolved", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const inspection = inspectAssignmentSemantics({
      dataset,
      request: {
        rawCoord: {
          raw_x: -1,
          raw_y: 999
        } as RawCoord
      }
    });

    expect(inspection.outputId).toBeUndefined();
    expect(inspection.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "assignment_output_id_missing"
        })
      ])
    );
  });

  it("degrades gracefully when semantic memberships are unavailable", () => {
    const dataset = loadIndexedDatasetBundle({
      ...readCommittedM0Bundle(),
      semanticMemberships: undefined
    });
    const rawCoord = firstRawForOutput(dataset, dataset.effectiveOutputs[0]!.output_id);
    const inspection = inspectAssignmentSemantics({
      dataset,
      request: {
        rawCoord
      }
    });

    expect(inspection.noSmash.available).toBe(true);
    expect(inspection.noSmash.diagnostic).toContain("fallback");
    expect(
      inspection.diagnostics.some(
        (diagnostic) => diagnostic.code === "movement_membership_unavailable"
      )
    ).toBe(true);
  });

  it("marks no-smash inspection unavailable for legacy datasets missing semantic lookup surfaces", () => {
    const dataset = loadIndexedDatasetBundle({
      ...readCommittedM0Bundle(),
      mapVariants: undefined,
      resolvedOutcomeLookups: undefined,
      semanticFixtureResults: undefined,
      semanticSources: undefined,
      semanticMemberships: undefined
    });
    const inspection = inspectAssignmentSemantics({
      dataset,
      request: {
        rawCoord: firstRawForOutput(dataset, dataset.effectiveOutputs[0]!.output_id)
      }
    });

    expect(inspection.noSmash.available).toBe(false);
    expect(inspection.noSmash.excludedByNoSmash).toBe(false);
    expect(inspection.noSmash.diagnostic).toBeDefined();
  });
});

function firstRawForOutput(dataset: IndexedDataset, outputId: string): RawCoord {
  const rawCoord = dataset.getRawSourcesForOutput(outputId)[0];
  if (rawCoord === undefined) {
    throw new Error(`Missing raw source for output_id ${outputId}`);
  }

  return rawCoord;
}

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
