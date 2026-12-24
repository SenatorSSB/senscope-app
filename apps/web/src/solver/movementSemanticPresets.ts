import type { DirectionKey, SingleSlotHardConstraint } from "@senscope/domain";
import {
  requirementToSingleSlotResolvedOutcomeConstraint,
  type StandingGroundedMovementOutcomeRequirement
} from "../realization/standingGroundedMovementOutcomeRequirements";
import type { StandingGroundedMovementCompoundRequirement } from "../realization/standingGroundedMovementCompoundRequirements";

export const movementRequirementSeeds = Object.freeze({
  standingGroundTapJumpOffWalkIn: {
    kind: "standing_grounded_movement_outcome_membership",
    requirement_id: "preset-standing-ground-tap-jump-off-walk-in",
    label: "Standing Ground / Tap Jump Off resolves to Walk",
    registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
    source_outcome_label: "Walk",
    operator: "IN"
  } as const satisfies StandingGroundedMovementOutcomeRequirement,
  standingGroundTapJumpOffDashNotIn: {
    kind: "standing_grounded_movement_outcome_membership",
    requirement_id: "preset-standing-ground-tap-jump-off-dash-not-in",
    label: "Standing Ground / Tap Jump Off not in Dash membership for this source",
    registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
    source_outcome_label: "Dash",
    operator: "NOT_IN"
  } as const satisfies StandingGroundedMovementOutcomeRequirement,
  standingPlatformTapJumpOffPlatformDropIn: {
    kind: "standing_grounded_movement_outcome_membership",
    requirement_id: "preset-standing-platform-tap-jump-off-platform-drop-in",
    label: "Standing Platform / Tap Jump Off resolves to Platform Drop",
    registry_id: "standing_grounded_movement_platform_tap_jump_off_left_stick",
    source_outcome_label: "Platform Drop",
    operator: "IN"
  } as const satisfies StandingGroundedMovementOutcomeRequirement,
  standingGroundTapJumpOnShortHopIn: {
    kind: "standing_grounded_movement_outcome_membership",
    requirement_id: "preset-standing-ground-tap-jump-on-short-hop-in",
    label: "Standing Ground / Tap Jump On resolves to Short Hop",
    registry_id: "standing_grounded_movement_ground_tap_jump_on_left_stick",
    source_outcome_label: "Short Hop",
    operator: "IN"
  } as const satisfies StandingGroundedMovementOutcomeRequirement,
  standingGroundTapJumpOnFullHopNotIn: {
    kind: "standing_grounded_movement_outcome_membership",
    requirement_id: "preset-standing-ground-tap-jump-on-full-hop-not-in",
    label: "Standing Ground / Tap Jump On not in Full Hop membership for this source",
    registry_id: "standing_grounded_movement_ground_tap_jump_on_left_stick",
    source_outcome_label: "Full Hop",
    operator: "NOT_IN"
  } as const satisfies StandingGroundedMovementOutcomeRequirement,
  standingPlatformTapJumpOnFullHopIn: {
    kind: "standing_grounded_movement_outcome_membership",
    requirement_id: "preset-standing-platform-tap-jump-on-full-hop-in",
    label: "Standing Platform / Tap Jump On resolves to Full Hop",
    registry_id: "standing_grounded_movement_platform_tap_jump_on_left_stick",
    source_outcome_label: "Full Hop",
    operator: "IN"
  } as const satisfies StandingGroundedMovementOutcomeRequirement
});

export type MovementCompoundPresetId =
  | "semantic-standing-ground-walk-not-dash-compound"
  | "semantic-standing-platform-drop-compound"
  | "semantic-standing-ground-short-hop-not-full-hop-compound"
  | "semantic-standing-platform-full-hop-compound";

export type MovementCompoundPreset = {
  presetId: MovementCompoundPresetId;
  label: string;
  shortLabel: string;
  description: string;
  targetDirectionKey: DirectionKey;
  summary: string;
  intent: string;
  detail: string;
  compoundRequirement: StandingGroundedMovementCompoundRequirement;
};

const movementCompoundPresets: readonly MovementCompoundPreset[] = Object.freeze([
  {
    presetId: "semantic-standing-ground-walk-not-dash-compound",
    label: "Ground (Tap Jump Off): Walk and not Dash",
    shortLabel: "Ground Off Walk/not Dash",
    description:
      "Require Walk and require not in Dash membership for the same Standing Ground / Tap Jump Off source.",
    targetDirectionKey: 6,
    summary:
      "Standing Ground / Tap Jump Off: IN Walk AND NOT_IN Dash membership for this source.",
    intent:
      "Find a coordinate that resolves to Walk while staying outside Dash membership in the same promoted source context.",
    detail:
      "Compound source-backed direct requirements over output_id memberships only; not stateful movement logic.",
    compoundRequirement: buildCompoundRequirement({
      requirementId: "compound-standing-ground-tap-jump-off-walk-not-dash",
      label: "Standing Ground (Tap Jump Off): Walk and not Dash",
      description:
        "All child requirements use exact source-backed final resolved outcome memberships over output_id.",
      requirements: [
        movementRequirementSeeds.standingGroundTapJumpOffWalkIn,
        movementRequirementSeeds.standingGroundTapJumpOffDashNotIn
      ]
    })
  },
  {
    presetId: "semantic-standing-platform-drop-compound",
    label: "Platform (Tap Jump Off): Platform Drop",
    shortLabel: "Platform Off Drop",
    description:
      "Require Platform Drop in the Standing Platform / Tap Jump Off source context.",
    targetDirectionKey: 6,
    summary: "Standing Platform / Tap Jump Off: IN Platform Drop.",
    intent:
      "Find a coordinate that resolves to Platform Drop in the Standing Platform / Tap Jump Off source context.",
    detail:
      "Compound source-backed direct requirements over output_id memberships only; not stateful movement logic.",
    compoundRequirement: buildCompoundRequirement({
      requirementId: "compound-standing-platform-tap-jump-off-platform-drop",
      label: "Standing Platform (Tap Jump Off): Platform Drop",
      description:
        "All child requirements use exact source-backed final resolved outcome memberships over output_id.",
      requirements: [movementRequirementSeeds.standingPlatformTapJumpOffPlatformDropIn]
    })
  },
  {
    presetId: "semantic-standing-ground-short-hop-not-full-hop-compound",
    label: "Ground (Tap Jump On): Short Hop and not Full Hop",
    shortLabel: "Ground On Short/not Full",
    description:
      "Require Short Hop and require not in Full Hop membership for the same Standing Ground / Tap Jump On source.",
    targetDirectionKey: 8,
    summary:
      "Standing Ground / Tap Jump On: IN Short Hop AND NOT_IN Full Hop membership for this source.",
    intent:
      "Find a coordinate that resolves to Short Hop while staying outside Full Hop membership in the same promoted source context.",
    detail:
      "Compound source-backed direct requirements over output_id memberships only; not stateful movement logic.",
    compoundRequirement: buildCompoundRequirement({
      requirementId: "compound-standing-ground-tap-jump-on-short-hop-not-full-hop",
      label: "Standing Ground (Tap Jump On): Short Hop and not Full Hop",
      description:
        "All child requirements use exact source-backed final resolved outcome memberships over output_id.",
      requirements: [
        movementRequirementSeeds.standingGroundTapJumpOnShortHopIn,
        movementRequirementSeeds.standingGroundTapJumpOnFullHopNotIn
      ]
    })
  },
  {
    presetId: "semantic-standing-platform-full-hop-compound",
    label: "Platform (Tap Jump On): Full Hop",
    shortLabel: "Platform On Full Hop",
    description:
      "Require Full Hop in the Standing Platform / Tap Jump On source context.",
    targetDirectionKey: 8,
    summary: "Standing Platform / Tap Jump On: IN Full Hop.",
    intent:
      "Find a coordinate that resolves to Full Hop in the Standing Platform / Tap Jump On source context.",
    detail:
      "Compound source-backed direct requirements over output_id memberships only; not stateful movement logic.",
    compoundRequirement: buildCompoundRequirement({
      requirementId: "compound-standing-platform-tap-jump-on-full-hop",
      label: "Standing Platform (Tap Jump On): Full Hop",
      description:
        "All child requirements use exact source-backed final resolved outcome memberships over output_id.",
      requirements: [movementRequirementSeeds.standingPlatformTapJumpOnFullHopIn]
    })
  }
]);

export function listMovementCompoundPresets(): readonly MovementCompoundPreset[] {
  return movementCompoundPresets;
}

export function getMovementCompoundPreset(
  presetId: MovementCompoundPresetId
): MovementCompoundPreset {
  return (
    movementCompoundPresets.find((preset) => preset.presetId === presetId) ??
    movementCompoundPresets[0]!
  );
}

export function movementCompoundPresetToHardConstraints(
  preset: MovementCompoundPreset
): readonly SingleSlotHardConstraint[] {
  return preset.compoundRequirement.requirements.map((requirement) =>
    requirementToSingleSlotResolvedOutcomeConstraint(requirement)
  );
}

function buildCompoundRequirement(args: {
  requirementId: string;
  label: string;
  description: string;
  requirements: readonly StandingGroundedMovementOutcomeRequirement[];
}): StandingGroundedMovementCompoundRequirement {
  return {
    kind: "standing_grounded_movement_compound_outcome_membership",
    requirement_id: args.requirementId,
    label: args.label,
    description: args.description,
    operator: "ALL",
    requirements: args.requirements
  };
}
