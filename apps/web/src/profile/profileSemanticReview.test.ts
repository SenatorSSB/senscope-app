import {
  type IndexedDataset
} from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import { createDefaultProfile, upsertProfileAssignment } from ".";
import { createCommittedSemanticIndexedDataset } from "../test/datasetFixtures";
import { buildProfileDiagnostics } from "./profileDiagnostics";
import { buildProfileReviewViewModel } from "./profileReview";
import { buildProfileSemanticReview } from "./profileSemanticReview";
import { createDefaultProfileWithKnownAssignment } from "./testProfileReviewFixtures";

describe("buildProfileSemanticReview", () => {
  it("summarizes an empty profile deterministically", () => {
    const dataset = createFullSemanticDataset();
    const profile = createDefaultProfile(dataset.datasetId);
    const review = buildProfileSemanticReview({
      dataset,
      profile
    });

    expect(review.available).toBe(true);
    expect(review.totalAssignedDirections).toBe(0);
    expect(review.inspectedAssignmentCount).toBe(0);
    expect(review.assignmentsWithKnownOutputId).toBe(0);
    expect(review.assignmentsExcludedByNoSmash).toBe(0);
    expect(review.compoundPresetSummaries).toHaveLength(4);
    expect(
      review.compoundPresetSummaries.every(
        (summary) =>
          summary.satisfiedCount === 0 && summary.inspectedAssignmentCount === 0
      )
    ).toBe(true);
    expect(review.groupedSummary.noSmash).toEqual({
      excludedCount: 0,
      notExcludedCount: 0,
      unavailableCount: 0,
      unresolvedOutputIdCount: 0
    });
    expect(review.groupedSummary.movementSources).toHaveLength(0);
  });

  it("summarizes one saved assignment with no-smash and output_id inspection", () => {
    const dataset = createFullSemanticDataset();
    const noSmashMembership = dataset.getSemanticMembershipByRegistryId(
      "no_smash_grounded_attacks_standing_neutral_left_stick"
    );
    const outputId = noSmashMembership?.output_ids[0];
    const rawCoord = dataset.getRawSourcesForOutput(outputId ?? "")[0];

    expect(rawCoord).toBeDefined();
    const profile = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      directionKey: 5,
      rawCoord: rawCoord!
    });
    const review = buildProfileSemanticReview({
      dataset,
      profile
    });

    expect(review.totalAssignedDirections).toBe(1);
    expect(review.inspectedAssignmentCount).toBe(1);
    expect(review.assignmentsWithKnownOutputId).toBe(1);
    expect(review.assignmentsExcludedByNoSmash).toBe(1);
    expect(review.assignments[0]?.inspection.noSmash.excludedByNoSmash).toBe(true);
    expect(review.groupedSummary.noSmash.excludedCount).toBe(1);
    expect(review.groupedSummary.movementSources).toHaveLength(35);
    expect(
      review.groupedSummary.movementSources.map((summary) => summary.registryId)
    ).toEqual([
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
      "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_off_left_stick",
      "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_off_left_stick",
      "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_off_left_stick",
      "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_on_left_stick",
      "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick",
      "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_on_left_stick",
      "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_at_edge_tap_jump_on_left_stick",
      "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_on_left_stick",
      "dashing_grounded_movement_dash_to_run_run_transition_at_edge_tap_jump_on_left_stick",
      "aerial_movement_general_tap_jump_off_left_stick",
      "aerial_movement_general_tap_jump_on_left_stick",
      "aerial_movement_airborne_run_off_first_4f_left_stick"
    ]);
  });

  it("summarizes multiple assignments and keeps compound preset counts stable", () => {
    const dataset = createFullSemanticDataset();
    const firstOutputId = dataset.effectiveOutputs[0]?.output_id;
    const secondOutputId = dataset.effectiveOutputs[1]?.output_id;

    expect(firstOutputId).toBeDefined();
    expect(secondOutputId).toBeDefined();
    const profile = upsertProfileAssignment(
      upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
        directionKey: 5,
        rawCoord: dataset.getRawSourcesForOutput(firstOutputId ?? "")[0]!
      }),
      {
        directionKey: 6,
        rawCoord: dataset.getRawSourcesForOutput(secondOutputId ?? "")[0]!
      }
    );
    const review = buildProfileSemanticReview({
      dataset,
      profile
    });

    expect(review.totalAssignedDirections).toBe(2);
    expect(review.inspectedAssignmentCount).toBe(2);
    expect(review.compoundPresetSummaries.map((summary) => summary.presetId)).toEqual([
      "semantic-standing-ground-walk-not-dash-compound",
      "semantic-standing-platform-drop-compound",
      "semantic-standing-ground-short-hop-not-full-hop-compound",
      "semantic-standing-platform-full-hop-compound"
    ]);
    expect(
      review.compoundPresetSummaries.every(
        (summary) => summary.inspectedAssignmentCount === 2
      )
    ).toBe(true);
    expect(review.groupedSummary.compoundPresetFits).toHaveLength(4);
    expect(
      review.groupedSummary.compoundPresetFits.every((summary) =>
        summary.fullyMatchedCount +
          summary.partiallyMatchedCount +
          summary.notMatchedCount +
          summary.notEvaluableCount ===
        2
      )
    ).toBe(true);
  });

  it("reports unresolved output_id assignments in grouped semantic warnings", () => {
    const dataset = createFullSemanticDataset();
    const profile = createDefaultProfile(dataset.datasetId);
    profile.modifiers[0]!.outputs_by_direction["6"] = {
      raw_x: -1,
      raw_y: 999
    };
    const review = buildProfileSemanticReview({
      dataset,
      profile
    });

    expect(review.assignmentsWithKnownOutputId).toBe(0);
    expect(review.groupedSummary.noSmash.unresolvedOutputIdCount).toBe(1);
    expect(review.groupedSummary.warnings.unresolvedOutputIdCount).toBe(1);
    expect(review.groupedSummary.compoundPresetFits.every((summary) => summary.notEvaluableCount === 1)).toBe(
      true
    );
  });

  it("keeps profile review export flow non-blocking with semantic summary attached", () => {
    const dataset = createFullSemanticDataset();
    const profile = createDefaultProfileWithKnownAssignment({
      dataset,
      directionKey: 5
    });
    const review = buildProfileReviewViewModel({
      dataset,
      profile,
      diagnostics: buildProfileDiagnostics(profile, dataset)
    });

    expect(review.status).toBe("ready");
    expect(review.statusMessage).toBe(
      "Ready to export app-owned neutral Profile JSON."
    );
    expect(review.semanticReview.note).toContain("source-backed output_id memberships");
  });
});

function createFullSemanticDataset(): IndexedDataset {
  return createCommittedSemanticIndexedDataset();
}
