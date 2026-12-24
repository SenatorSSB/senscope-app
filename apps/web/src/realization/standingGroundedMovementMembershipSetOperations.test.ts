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
  differenceMovementOutcomeMemberships,
  intersectMovementOutcomeMemberships,
  summarizeMovementRequirementOverlap,
  unionMovementOutcomeMemberships
} from "./standingGroundedMovementMembershipSetOperations";

describe("standingGroundedMovementMembershipSetOperations", () => {
  it("computes deterministic intersection and union counts", () => {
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

    const requirements = [
      {
        kind: "standing_grounded_movement_outcome_membership" as const,
        requirement_id: "walk-in",
        label: "Walk in",
        registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick" as const,
        source_outcome_label: "Walk",
        operator: "IN" as const
      },
      {
        kind: "standing_grounded_movement_outcome_membership" as const,
        requirement_id: "dash-in",
        label: "Dash in",
        registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick" as const,
        source_outcome_label: "Dash",
        operator: "IN" as const
      }
    ];

    const intersection = intersectMovementOutcomeMemberships(dataset, requirements);
    const union = unionMovementOutcomeMemberships(dataset, requirements);

    const walkSet = new Set(walkMembership!.output_ids);
    const dashSet = new Set(dashMembership!.output_ids);
    const expectedIntersection = Array.from(walkSet).filter((outputId) =>
      dashSet.has(outputId)
    );
    const expectedUnion = new Set([...walkSet, ...dashSet]);

    expect(intersection.outputIdCount).toBe(expectedIntersection.length);
    expect(union.outputIdCount).toBe(expectedUnion.size);
    expect(intersection.diagnostics).toEqual([]);
    expect(union.diagnostics).toEqual([]);
  });

  it("represents NOT_IN requirements as output_id exclusion against dataset outputs", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const dashMembership = getStandingGroundedMovementOutcomeMembership(
      dataset,
      "standing_grounded_movement_ground_tap_jump_off_left_stick",
      "Dash"
    );

    expect(dashMembership).toBeDefined();

    const notInDashSummary = intersectMovementOutcomeMemberships(dataset, [
      {
        kind: "standing_grounded_movement_outcome_membership",
        requirement_id: "dash-not-in",
        label: "Dash NOT_IN",
        registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        source_outcome_label: "Dash",
        operator: "NOT_IN"
      }
    ]);

    expect(notInDashSummary.outputIdCount).toBe(
      dataset.effectiveOutputs.length - dashMembership!.output_ids.length
    );
    expect(
      dashMembership!.output_ids.every(
        (outputId) => !notInDashSummary.outputIds.includes(outputId)
      )
    ).toBe(true);
    expect(notInDashSummary.diagnostics).toEqual([]);
  });

  it("computes include-minus-exclude difference for exact requirement groups", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    const difference = differenceMovementOutcomeMemberships(
      dataset,
      [
        {
          kind: "standing_grounded_movement_outcome_membership",
          requirement_id: "walk-in",
          label: "Walk in",
          registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
          source_outcome_label: "Walk",
          operator: "IN"
        }
      ],
      [
        {
          kind: "standing_grounded_movement_outcome_membership",
          requirement_id: "dash-in",
          label: "Dash in",
          registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
          source_outcome_label: "Dash",
          operator: "IN"
        }
      ]
    );

    const walkSummary = intersectMovementOutcomeMemberships(dataset, [
      {
        kind: "standing_grounded_movement_outcome_membership",
        requirement_id: "walk-in",
        label: "Walk in",
        registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        source_outcome_label: "Walk",
        operator: "IN"
      }
    ]);
    const dashSummary = intersectMovementOutcomeMemberships(dataset, [
      {
        kind: "standing_grounded_movement_outcome_membership",
        requirement_id: "dash-in",
        label: "Dash in",
        registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        source_outcome_label: "Dash",
        operator: "IN"
      }
    ]);
    const dashSet = new Set(dashSummary.outputIds);
    const expected = walkSummary.outputIds.filter((outputId) => !dashSet.has(outputId));

    expect(difference.outputIds).toEqual(expected);
    expect(difference.diagnostics).toEqual([]);
  });

  it("returns explicit diagnostics for missing memberships", () => {
    const dataset = loadIndexedDatasetBundle({
      ...readCommittedM0Bundle(),
      semanticMemberships: undefined
    });

    const summary = unionMovementOutcomeMemberships(dataset, [
      {
        kind: "standing_grounded_movement_outcome_membership",
        requirement_id: "walk-in",
        label: "Walk in",
        registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        source_outcome_label: "Walk",
        operator: "IN"
      }
    ]);

    expect(summary.outputIdCount).toBe(0);
    expect(summary.diagnostics).toEqual([
      expect.objectContaining({
        code: "membership_missing"
      })
    ]);
  });

  it("summarizes overlap with capped raw samples and explicit limitations", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const summary = summarizeMovementRequirementOverlap(dataset, [
      {
        kind: "standing_grounded_movement_outcome_membership",
        requirement_id: "ground-on-short-hop-in",
        label: "Short Hop in",
        registry_id: "standing_grounded_movement_ground_tap_jump_on_left_stick",
        source_outcome_label: "Short Hop",
        operator: "IN"
      },
      {
        kind: "standing_grounded_movement_outcome_membership",
        requirement_id: "ground-on-full-hop-not-in",
        label: "Full Hop not in",
        registry_id: "standing_grounded_movement_ground_tap_jump_on_left_stick",
        source_outcome_label: "Full Hop",
        operator: "NOT_IN"
      }
    ]);

    expect(summary.intersectionOutputIdCount).toBeGreaterThan(0);
    expect(summary.unionOutputIdCount).toBeGreaterThanOrEqual(
      summary.intersectionOutputIdCount
    );
    expect(summary.sampleIntersectionRawCoords.length).toBeLessThanOrEqual(6);
    expect(summary.limitations.join(" ")).toContain(
      "not stateful movement logic"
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
