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
import semanticSourcesArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_sources.left_stick.json";
import sourceInventoryArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/source_files.json";
import { describe, expect, it } from "vitest";
import { getStandingGroundedMovementOutcomeMembership } from "./standingGroundedMovementOutcomeMemberships";
import {
  evaluateStandingGroundedMovementOutcomeRequirement,
  requirementToSingleSlotResolvedOutcomeConstraint
} from "./standingGroundedMovementOutcomeRequirements";

describe("standingGroundedMovementOutcomeRequirements", () => {
  it("evaluates IN requirements for known output_ids in membership", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const membership = getStandingGroundedMovementOutcomeMembership(
      dataset,
      "standing_grounded_movement_ground_tap_jump_off_left_stick",
      "Walk"
    );

    expect(membership).toBeDefined();
    const outputId = membership!.output_ids[0];
    const result = evaluateStandingGroundedMovementOutcomeRequirement({
      dataset,
      requirement: {
        kind: "standing_grounded_movement_outcome_membership",
        requirement_id: "movement-ground-off-walk-in",
        label: "Standing Ground Tap Jump Off resolves to Walk",
        registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        source_outcome_label: "Walk",
        operator: "IN"
      },
      outputId
    });

    expect(result).toEqual({
      satisfied: true,
      status: "matched",
      diagnostics: []
    });
  });

  it("evaluates IN requirements as failed outside membership", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const dashMembership = getStandingGroundedMovementOutcomeMembership(
      dataset,
      "standing_grounded_movement_ground_tap_jump_off_left_stick",
      "Dash"
    );

    expect(dashMembership).toBeDefined();
    const result = evaluateStandingGroundedMovementOutcomeRequirement({
      dataset,
      requirement: {
        kind: "standing_grounded_movement_outcome_membership",
        requirement_id: "movement-ground-off-walk-in",
        label: "Standing Ground Tap Jump Off resolves to Walk",
        registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        source_outcome_label: "Walk",
        operator: "IN"
      },
      outputId: dashMembership!.output_ids[0]
    });

    expect(result.satisfied).toBe(false);
    expect(result.status).toBe("not_matched");
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        code: "in_requirement_not_satisfied"
      })
    ]);
  });

  it("evaluates NOT_IN requirements inversely", () => {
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

    const notInPass = evaluateStandingGroundedMovementOutcomeRequirement({
      dataset,
      requirement: {
        kind: "standing_grounded_movement_outcome_membership",
        requirement_id: "movement-ground-off-dash-not-in",
        label: "Standing Ground Tap Jump Off not in Dash membership",
        registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        source_outcome_label: "Dash",
        operator: "NOT_IN"
      },
      outputId: walkMembership!.output_ids[0]
    });
    const notInFail = evaluateStandingGroundedMovementOutcomeRequirement({
      dataset,
      requirement: {
        kind: "standing_grounded_movement_outcome_membership",
        requirement_id: "movement-ground-off-dash-not-in",
        label: "Standing Ground Tap Jump Off not in Dash membership",
        registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        source_outcome_label: "Dash",
        operator: "NOT_IN"
      },
      outputId: dashMembership!.output_ids[0]
    });

    expect(notInPass).toEqual({
      satisfied: true,
      status: "not_matched",
      diagnostics: []
    });
    expect(notInFail.satisfied).toBe(false);
    expect(notInFail.status).toBe("matched");
    expect(notInFail.diagnostics).toEqual([
      expect.objectContaining({
        code: "not_in_requirement_not_satisfied"
      })
    ]);
  });

  it("returns explicit failed diagnostics for missing membership and missing output_id", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    expect(
      evaluateStandingGroundedMovementOutcomeRequirement({
        dataset,
        requirement: {
          kind: "standing_grounded_movement_outcome_membership",
          requirement_id: "movement-missing-membership",
          label: "Missing movement membership",
          registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
          source_outcome_label: "Teeter",
          operator: "IN"
        },
        outputId: "left_stick:09580"
      })
    ).toEqual({
      satisfied: false,
      status: "membership_missing",
      diagnostics: [
        expect.objectContaining({
          code: "membership_missing"
        })
      ]
    });
    expect(
      evaluateStandingGroundedMovementOutcomeRequirement({
        dataset,
        requirement: {
          kind: "standing_grounded_movement_outcome_membership",
          requirement_id: "movement-output-missing",
          label: "Movement output missing",
          registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
          source_outcome_label: "Walk",
          operator: "IN"
        },
        outputId: undefined
      })
    ).toEqual({
      satisfied: false,
      status: "output_id_missing",
      diagnostics: [
        expect.objectContaining({
          code: "output_id_missing"
        })
      ]
    });
  });

  it("maps requirements to single-slot resolved_outcome hard constraints", () => {
    expect(
      requirementToSingleSlotResolvedOutcomeConstraint({
        kind: "standing_grounded_movement_outcome_membership",
        requirement_id: "movement-ground-off-walk-in",
        label: "Standing Ground Tap Jump Off resolves to Walk",
        registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        source_outcome_label: "Walk",
        operator: "IN"
      })
    ).toEqual({
      kind: "resolved_outcome",
      constraint_id: "movement-ground-off-walk-in",
      label: "Standing Ground Tap Jump Off resolves to Walk",
      map_variant_id: "grounded_movements.standing.ground.tap_jump_off",
      outcome_label: "Walk",
      operator: "EQUALS"
    });
    expect(
      requirementToSingleSlotResolvedOutcomeConstraint({
        kind: "standing_grounded_movement_outcome_membership",
        requirement_id: "movement-ground-off-dash-not-in",
        label: "Standing Ground Tap Jump Off not in Dash membership",
        registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        source_outcome_label: "Dash",
        operator: "NOT_IN"
      })
    ).toEqual({
      kind: "resolved_outcome",
      constraint_id: "movement-ground-off-dash-not-in",
      label: "Standing Ground Tap Jump Off not in Dash membership",
      map_variant_id: "grounded_movements.standing.ground.tap_jump_off",
      outcome_label: "Dash",
      operator: "NOT_EQUALS"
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
