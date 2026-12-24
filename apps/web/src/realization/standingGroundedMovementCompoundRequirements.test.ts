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
import { evaluateStandingGroundedMovementCompoundRequirement } from "./standingGroundedMovementCompoundRequirements";

describe("standingGroundedMovementCompoundRequirements", () => {
  it("satisfies an ALL compound requirement when every child requirement is satisfied", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const walkMembership = getStandingGroundedMovementOutcomeMembership(
      dataset,
      "standing_grounded_movement_ground_tap_jump_off_left_stick",
      "Walk"
    );

    expect(walkMembership).toBeDefined();
    const outputId = walkMembership!.output_ids[0];
    const result = evaluateStandingGroundedMovementCompoundRequirement({
      dataset,
      requirement: {
        kind: "standing_grounded_movement_compound_outcome_membership",
        requirement_id: "compound-ground-off-walk-not-dash",
        label: "Ground Tap Jump Off: Walk, not in Dash membership",
        description:
          "All child requirements use exact source-backed final resolved outcome memberships over output_id.",
        operator: "ALL",
        requirements: [
          {
            kind: "standing_grounded_movement_outcome_membership",
            requirement_id: "compound-ground-off-walk-in",
            label: "Standing Ground / Tap Jump Off resolves to Walk",
            registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
            source_outcome_label: "Walk",
            operator: "IN"
          },
          {
            kind: "standing_grounded_movement_outcome_membership",
            requirement_id: "compound-ground-off-dash-not-in",
            label:
              "Standing Ground / Tap Jump Off not in Dash membership for this source",
            registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
            source_outcome_label: "Dash",
            operator: "NOT_IN"
          }
        ]
      },
      outputId
    });

    expect(result).toEqual({
      satisfied: true,
      evaluatedRequirementCount: 2,
      satisfiedRequirementCount: 2,
      failedRequirementCount: 0,
      diagnostics: [],
      childEvaluations: [
        expect.objectContaining({
          requirement: expect.objectContaining({
            requirement_id: "compound-ground-off-walk-in"
          }),
          evaluation: expect.objectContaining({
            satisfied: true
          })
        }),
        expect.objectContaining({
          requirement: expect.objectContaining({
            requirement_id: "compound-ground-off-dash-not-in"
          }),
          evaluation: expect.objectContaining({
            satisfied: true
          })
        })
      ]
    });
  });

  it("fails when one child requirement fails", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const deadzoneMembership = getStandingGroundedMovementOutcomeMembership(
      dataset,
      "standing_grounded_movement_ground_tap_jump_off_left_stick",
      "Deadzone"
    );

    expect(deadzoneMembership).toBeDefined();
    const outputId = deadzoneMembership!.output_ids[0];
    const result = evaluateStandingGroundedMovementCompoundRequirement({
      dataset,
      requirement: {
        kind: "standing_grounded_movement_compound_outcome_membership",
        requirement_id: "compound-ground-off-walk-not-dash",
        label: "Ground Tap Jump Off: Walk, not in Dash membership",
        description:
          "All child requirements use exact source-backed final resolved outcome memberships over output_id.",
        operator: "ALL",
        requirements: [
          {
            kind: "standing_grounded_movement_outcome_membership",
            requirement_id: "compound-ground-off-walk-in",
            label: "Standing Ground / Tap Jump Off resolves to Walk",
            registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
            source_outcome_label: "Walk",
            operator: "IN"
          },
          {
            kind: "standing_grounded_movement_outcome_membership",
            requirement_id: "compound-ground-off-dash-not-in",
            label:
              "Standing Ground / Tap Jump Off not in Dash membership for this source",
            registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
            source_outcome_label: "Dash",
            operator: "NOT_IN"
          }
        ]
      },
      outputId
    });

    expect(result.satisfied).toBe(false);
    expect(result.evaluatedRequirementCount).toBe(2);
    expect(result.satisfiedRequirementCount).toBe(1);
    expect(result.failedRequirementCount).toBe(1);
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        code: "in_requirement_not_satisfied"
      })
    ]);
  });

  it("returns explicit diagnostics when output_id is missing", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const result = evaluateStandingGroundedMovementCompoundRequirement({
      dataset,
      requirement: {
        kind: "standing_grounded_movement_compound_outcome_membership",
        requirement_id: "compound-missing-output-id",
        label: "Missing output id",
        description: "Compound output_id missing coverage.",
        operator: "ALL",
        requirements: [
          {
            kind: "standing_grounded_movement_outcome_membership",
            requirement_id: "compound-ground-off-walk-in",
            label: "Standing Ground / Tap Jump Off resolves to Walk",
            registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
            source_outcome_label: "Walk",
            operator: "IN"
          }
        ]
      },
      outputId: undefined
    });

    expect(result).toEqual({
      satisfied: false,
      evaluatedRequirementCount: 1,
      satisfiedRequirementCount: 0,
      failedRequirementCount: 1,
      diagnostics: [
        expect.objectContaining({
          code: "output_id_missing"
        })
      ],
      childEvaluations: [
        expect.objectContaining({
          evaluation: expect.objectContaining({
            status: "output_id_missing"
          })
        })
      ]
    });
  });

  it("propagates source/membership diagnostics from child requirements", () => {
    const missingSourceDataset = loadIndexedDatasetBundle({
      ...readCommittedM0Bundle(),
      semanticSources: undefined,
      semanticMemberships: undefined
    });
    const missingMembershipDataset = loadIndexedDatasetBundle({
      ...readCommittedM0Bundle(),
      semanticMemberships: undefined
    });

    const missingSourceResult = evaluateStandingGroundedMovementCompoundRequirement({
      dataset: missingSourceDataset,
      requirement: {
        kind: "standing_grounded_movement_compound_outcome_membership",
        requirement_id: "compound-missing-source",
        label: "Missing source",
        description: "Missing source propagation.",
        operator: "ALL",
        requirements: [
          {
            kind: "standing_grounded_movement_outcome_membership",
            requirement_id: "missing-source-child",
            label: "Missing source child",
            registry_id:
              "standing_grounded_movement_ground_tap_jump_off_left_stick",
            source_outcome_label: "Walk",
            operator: "IN"
          }
        ]
      },
      outputId: "left_stick:09580"
    });

    expect(missingSourceResult.diagnostics).toEqual([
      expect.objectContaining({
        code: "source_missing"
      })
    ]);

    const missingMembershipResult =
      evaluateStandingGroundedMovementCompoundRequirement({
        dataset: missingMembershipDataset,
        requirement: {
          kind: "standing_grounded_movement_compound_outcome_membership",
          requirement_id: "compound-missing-membership",
          label: "Missing membership",
          description: "Missing membership propagation.",
          operator: "ALL",
          requirements: [
            {
              kind: "standing_grounded_movement_outcome_membership",
              requirement_id: "missing-membership-child",
              label: "Missing membership child",
              registry_id:
                "standing_grounded_movement_ground_tap_jump_off_left_stick",
              source_outcome_label: "Walk",
              operator: "IN"
            }
          ]
        },
        outputId: "left_stick:09580"
      });

    expect(missingMembershipResult.diagnostics).toEqual([
      expect.objectContaining({
        code: "membership_missing"
      })
    ]);
  });

  it("fails an empty ALL compound requirement with an explicit diagnostic", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    expect(
      evaluateStandingGroundedMovementCompoundRequirement({
        dataset,
        requirement: {
          kind: "standing_grounded_movement_compound_outcome_membership",
          requirement_id: "compound-empty",
          label: "Empty compound",
          description: "Invalid empty child list.",
          operator: "ALL",
          requirements: []
        },
        outputId: "left_stick:09580"
      })
    ).toEqual({
      satisfied: false,
      evaluatedRequirementCount: 0,
      satisfiedRequirementCount: 0,
      failedRequirementCount: 1,
      diagnostics: [
        expect.objectContaining({
          code: "compound_requirement_empty"
        })
      ],
      childEvaluations: []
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
