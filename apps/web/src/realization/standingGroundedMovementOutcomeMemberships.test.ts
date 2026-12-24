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
import { describe, expect, it } from "vitest";
import {
  evaluateMovementOutcomeMembershipForOutputId,
  getStandingGroundedMovementOutcomeMembership,
  getStandingGroundedMovementOutcomeMemberships,
  listPromotedStandingGroundedMovementSources
} from "./standingGroundedMovementOutcomeMemberships";
import { NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID } from "./requirementSemanticSourceRegistry";

describe("standingGroundedMovementOutcomeMemberships", () => {
  it("lists exactly the four promoted standing grounded movement sources", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    const sources = listPromotedStandingGroundedMovementSources(dataset);
    expect(sources).toHaveLength(4);
    expect(sources.map((source) => source.registryId)).toEqual([
      "standing_grounded_movement_ground_tap_jump_off_left_stick",
      "standing_grounded_movement_ground_tap_jump_on_left_stick",
      "standing_grounded_movement_platform_tap_jump_off_left_stick",
      "standing_grounded_movement_platform_tap_jump_on_left_stick"
    ]);
    expect(
      sources
        .map((source) => source.registryId as string)
        .includes(NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID)
    ).toBe(false);
    expect(
      sources.some(
        (source) =>
          source.sourceId ===
          "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0"
      )
    ).toBe(false);
    expect(
      sources.some(
        (source) => source.mapVariantId === "grounded_attacks.standing.forward"
      )
    ).toBe(false);
  });

  it("returns movement memberships sorted by source_outcome_label and membership_id", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    const memberships = getStandingGroundedMovementOutcomeMemberships(
      dataset,
      "standing_grounded_movement_ground_tap_jump_on_left_stick"
    );

    expect(memberships.map((membership) => membership.source_outcome_label)).toEqual([
      "Crouch",
      "Dash",
      "Deadzone",
      "Full Hop",
      "No Action",
      "Short Hop",
      "Walk"
    ]);
    expect(memberships.map((membership) => membership.membership_id)).toEqual([
      "standing_grounded_movement_ground_tap_jump_on_left_stick.crouch_output_ids.v1",
      "standing_grounded_movement_ground_tap_jump_on_left_stick.dash_output_ids.v1",
      "standing_grounded_movement_ground_tap_jump_on_left_stick.deadzone_output_ids.v1",
      "standing_grounded_movement_ground_tap_jump_on_left_stick.full_hop_output_ids.v1",
      "standing_grounded_movement_ground_tap_jump_on_left_stick.no_action_output_ids.v1",
      "standing_grounded_movement_ground_tap_jump_on_left_stick.short_hop_output_ids.v1",
      "standing_grounded_movement_ground_tap_jump_on_left_stick.walk_output_ids.v1"
    ]);
  });

  it("looks up memberships by exact source_outcome_label only", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    const walkMembership = getStandingGroundedMovementOutcomeMembership(
      dataset,
      "standing_grounded_movement_ground_tap_jump_off_left_stick",
      "Walk"
    );

    expect(walkMembership?.membership_id).toBe(
      "standing_grounded_movement_ground_tap_jump_off_left_stick.walk_output_ids.v1"
    );
    expect(
      getStandingGroundedMovementOutcomeMembership(
        dataset,
        "standing_grounded_movement_ground_tap_jump_off_left_stick",
        "walk"
      )
    ).toBeUndefined();
  });

  it("evaluates output_id membership matches and misses using membership output_ids", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const walkMembership = getStandingGroundedMovementOutcomeMembership(
      dataset,
      "standing_grounded_movement_ground_tap_jump_off_left_stick",
      "Walk"
    );
    const dashMembership = getStandingGroundedMovementOutcomeMembership(
      dataset,
      "standing_grounded_movement_ground_tap_jump_off_left_stick",
      "Dash"
    );

    expect(walkMembership).toBeDefined();
    expect(dashMembership).toBeDefined();
    const walkOutputId = walkMembership?.output_ids[0];
    const dashOutputId = dashMembership?.output_ids[0];
    expect(walkOutputId).toBeDefined();
    expect(dashOutputId).toBeDefined();

    expect(
      evaluateMovementOutcomeMembershipForOutputId({
        dataset,
        registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        sourceOutcomeLabel: "Walk",
        outputId: walkOutputId!
      })
    ).toEqual({
      satisfied: true,
      status: "matched"
    });
    expect(
      evaluateMovementOutcomeMembershipForOutputId({
        dataset,
        registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        sourceOutcomeLabel: "Walk",
        outputId: dashOutputId!
      })
    ).toEqual({
      satisfied: false,
      status: "not_matched"
    });
  });

  it("returns explicit status for missing source, missing membership, and unknown output", () => {
    const missingSourceDataset = loadIndexedDatasetBundle({
      ...readCommittedM0Bundle(),
      semanticSources: undefined,
      semanticMemberships: undefined
    });
    const missingMembershipDataset = loadIndexedDatasetBundle({
      ...readCommittedM0Bundle(),
      semanticMemberships: undefined
    });

    expect(
      evaluateMovementOutcomeMembershipForOutputId({
        dataset: missingSourceDataset,
        registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        sourceOutcomeLabel: "Walk",
        outputId: "left_stick:09580"
      })
    ).toEqual({
      satisfied: false,
      status: "source_missing"
    });
    expect(
      evaluateMovementOutcomeMembershipForOutputId({
        dataset: missingMembershipDataset,
        registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        sourceOutcomeLabel: "Walk",
        outputId: "left_stick:09580"
      })
    ).toEqual({
      satisfied: false,
      status: "membership_missing"
    });
    expect(
      evaluateMovementOutcomeMembershipForOutputId({
        dataset: missingMembershipDataset,
        registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        sourceOutcomeLabel: "Walk",
        outputId: "left_stick:not-a-real-output-id"
      })
    ).toEqual({
      satisfied: false,
      status: "output_unknown"
    });
  });

  it("handles legacy datasets without movement semantic accessors", () => {
    const legacyDataset = {
      datasetId: "legacy-left-stick",
      inputSource: "LEFT_STICK",
      effectiveOutputs: [{ output_id: "left_stick:09580" }]
    } as unknown as IndexedDataset;

    expect(listPromotedStandingGroundedMovementSources(legacyDataset)).toEqual([]);
    expect(
      getStandingGroundedMovementOutcomeMemberships(
        legacyDataset,
        "standing_grounded_movement_ground_tap_jump_off_left_stick"
      )
    ).toEqual([]);
    expect(
      evaluateMovementOutcomeMembershipForOutputId({
        dataset: legacyDataset,
        registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        sourceOutcomeLabel: "Walk",
        outputId: "left_stick:09580"
      })
    ).toEqual({
      satisfied: false,
      status: "source_missing"
    });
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
