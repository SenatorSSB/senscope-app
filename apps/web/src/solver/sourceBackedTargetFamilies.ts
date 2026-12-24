import { noSmashGroundedAttackSourceModel } from "../realization/noSmashGroundedAttackSourceModel";
import { NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID } from "../realization/requirementSemanticSourceRegistry";

export type SourceBackedTargetGroupId =
  | "no-smash"
  | "grounded-attack"
  | "standing-movement"
  | "walking-movement"
  | "crouching-movement"
  | "running-movement"
  | "dashing-movement"
  | "aerial-movement"
  | "special-attacks"
  | "other-source-backed";

export type SimplifiedSourceBackedTargetFilterId =
  | "all"
  | "no-smash"
  | "grounded-attack"
  | "standing-movement"
  | "walking-movement"
  | "crouching-movement"
  | "running-movement"
  | "dashing-movement"
  | "aerial-movement"
  | "special-attacks";

export type SourceBackedTargetIdentity = {
  presetId?: string | undefined;
  registryId?: string | undefined;
  sourceId?: string | undefined;
  mapVariantId?: string | undefined;
  scope?: string | undefined;
  sourceKind?: string | undefined;
};

export const NO_SMASH_SCOPE_LABEL =
  "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK";
export const GROUNDED_ATTACK_FORWARD_SCOPE_LABEL =
  "Grounded Attacks / Standing / 6 - Forward / LEFT_STICK";
export const STANDING_MOVEMENT_SCOPE_LABEL =
  "Grounded Movements / Standing / LEFT_STICK";
export const WALKING_MOVEMENT_SCOPE_LABEL =
  "Grounded Movements / Walking / LEFT_STICK";
export const WALKING_GROUND_AT_EDGE_SCOPE_LABEL =
  "Grounded Movements / Walking / Ground - At The Edge / LEFT_STICK";
export const WALKING_PLATFORM_AT_EDGE_SCOPE_LABEL =
  "Grounded Movements / Walking / Platform - At The Edge / LEFT_STICK";
export const CROUCHING_MOVEMENT_SCOPE_LABEL =
  "Grounded Movements / Crouching / General / LEFT_STICK";
export const RUNNING_MOVEMENT_SCOPE_LABEL =
  "Grounded Movements / Running / General / LEFT_STICK";
export const RUNNING_GENERAL_AT_EDGE_SCOPE_LABEL =
  "Grounded Movements / Running / General (At The Edge) / LEFT_STICK";
export const DASHING_DASH_F15_TAP_JUMP_OFF_SCOPE_LABEL =
  "Grounded Movements / Dashing / Dash / F15 (No Tap Jump) / LEFT_STICK";
export const DASHING_DASH_F16_ONWARD_TAP_JUMP_OFF_SCOPE_LABEL =
  "Grounded Movements / Dashing / Dash / F16 Onward (No Tap Jump) / LEFT_STICK";
export const DASHING_DASH_F15_TAP_JUMP_ON_SCOPE_LABEL =
  "Grounded Movements / Dashing / Dash / F15 / LEFT_STICK";
export const DASHING_DASH_F15_AT_EDGE_TAP_JUMP_ON_SCOPE_LABEL =
  "Grounded Movements / Dashing / Dash / F15 (At The Edge) / LEFT_STICK";
export const DASHING_DASH_F16_ONWARD_TAP_JUMP_ON_SCOPE_LABEL =
  "Grounded Movements / Dashing / Dash / F16 Onward / LEFT_STICK";
export const DASHING_DASH_F16_ONWARD_AT_EDGE_TAP_JUMP_ON_SCOPE_LABEL =
  "Grounded Movements / Dashing / Dash / F16 Onward (At The Edge) / LEFT_STICK";
export const DASHING_DASH_TO_RUN_F2_TO_F6_TAP_JUMP_OFF_SCOPE_LABEL =
  "Grounded Movements / Dashing / Dash to Run / F2 to F6 (No Tap Jump) / LEFT_STICK";
export const DASHING_DASH_TO_RUN_F7_TO_RUN_TRANSITION_1_TAP_JUMP_OFF_SCOPE_LABEL =
  "Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1 (No Tap Jump) / LEFT_STICK";
export const DASHING_DASH_TO_RUN_RUN_TRANSITION_TAP_JUMP_OFF_SCOPE_LABEL =
  "Grounded Movements / Dashing / Dash to Run / Run Transition (No Tap Jump) / LEFT_STICK";
export const DASHING_DASH_TO_RUN_F2_TO_F6_TAP_JUMP_ON_SCOPE_LABEL =
  "Grounded Movements / Dashing / Dash to Run / F2 to F6 / LEFT_STICK";
export const DASHING_DASH_TO_RUN_F2_TO_F6_AT_EDGE_TAP_JUMP_ON_SCOPE_LABEL =
  "Grounded Movements / Dashing / Dash to Run / F2 to F6 (At The Edge) / LEFT_STICK";
export const DASHING_DASH_TO_RUN_F7_TO_RUN_TRANSITION_1_TAP_JUMP_ON_SCOPE_LABEL =
  "Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1 / LEFT_STICK";
export const DASHING_DASH_TO_RUN_F7_TO_RUN_TRANSITION_1_AT_EDGE_TAP_JUMP_ON_SCOPE_LABEL =
  "Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1 (At The Edge) / LEFT_STICK";
export const DASHING_DASH_TO_RUN_RUN_TRANSITION_TAP_JUMP_ON_SCOPE_LABEL =
  "Grounded Movements / Dashing / Dash to Run / Run Transition / LEFT_STICK";
export const DASHING_DASH_TO_RUN_RUN_TRANSITION_AT_EDGE_TAP_JUMP_ON_SCOPE_LABEL =
  "Grounded Movements / Dashing / Dash to Run / Run Transition (At The Edge) / LEFT_STICK";
export const AERIAL_MOVEMENT_SCOPE_LABEL = "Aerial Movements / General / LEFT_STICK";
export const AERIAL_RUN_OFF_FIRST_4F_SCOPE_LABEL =
  "Aerial Movements / Airborne / 3 - Run Off First 4F / LEFT_STICK";

const NO_SMASH_PRESET_ID = "target-no-smash-grounded-attack-standing-neutral";

export const sourceBackedTargetGroupOrder: readonly SourceBackedTargetGroupId[] =
  Object.freeze([
    "no-smash",
    "grounded-attack",
    "standing-movement",
    "walking-movement",
    "crouching-movement",
    "running-movement",
    "dashing-movement",
    "aerial-movement",
    "special-attacks",
    "other-source-backed"
  ] as const);

export const sourceBackedTargetGroupMetadata: Readonly<
  Record<
    SourceBackedTargetGroupId,
    {
      label: string;
      description: string;
    }
  >
> = Object.freeze({
  "no-smash": {
    label: "No-smash",
    description: "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK only."
  },
  "grounded-attack": {
    label: "Grounded attack",
    description:
      "Grounded Attacks promoted source-backed memberships only (no-smash stays separate)."
  },
  "standing-movement": {
    label: "Standing movement",
    description:
      "Grounded Movements / Standing promoted source-backed memberships only."
  },
  "walking-movement": {
    label: "Walking movement",
    description:
      "Grounded Movements / Walking promoted source-backed memberships only."
  },
  "crouching-movement": {
    label: "Crouching movement",
    description:
      "Grounded Movements / Crouching / General promoted source-backed memberships only."
  },
  "running-movement": {
    label: "Running movement",
    description:
      "Grounded Movements / Running promoted source-backed memberships only."
  },
  "dashing-movement": {
    label: "Dashing movement",
    description:
      "Grounded Movements / Dashing promoted source-backed memberships only."
  },
  "aerial-movement": {
    label: "Aerial movement",
    description:
      "Aerial Movements promoted source-backed memberships only."
  },
  "special-attacks": {
    label: "Special attacks",
    description: "Frame-one LEFT_STICK B-special outcomes by situation."
  },
  "other-source-backed": {
    label: "Other source-backed",
    description: "Additional promoted source-backed targets in this dataset."
  }
});

export const simplifiedSourceBackedTargetFilterOrder: readonly SimplifiedSourceBackedTargetFilterId[] =
  Object.freeze([
    "all",
    "no-smash",
    "grounded-attack",
    "standing-movement",
    "walking-movement",
    "crouching-movement",
    "running-movement",
    "dashing-movement",
    "aerial-movement",
    "special-attacks"
  ] as const);

export const simplifiedSourceBackedTargetFilterMetadata: Readonly<
  Record<
    SimplifiedSourceBackedTargetFilterId,
    {
      label: string;
    }
  >
> = Object.freeze({
  all: { label: "All" },
  "no-smash": { label: "No-smash" },
  "grounded-attack": { label: "Grounded attack" },
  "standing-movement": { label: "Standing movement" },
  "walking-movement": { label: "Walking movement" },
  "crouching-movement": { label: "Crouching movement" },
  "running-movement": { label: "Running movement" },
  "dashing-movement": { label: "Dashing movement" },
  "aerial-movement": { label: "Aerial movement" },
  "special-attacks": { label: "Special attacks" }
});

export function classifySourceBackedTargetGroup(
  identity: SourceBackedTargetIdentity
): SourceBackedTargetGroupId {
  if (isNoSmashTargetIdentity(identity)) {
    return "no-smash";
  }

  const mapVariantId = identity.mapVariantId ?? "";
  if (/^special_action_selection\.(standing|crouching|airborne)\.frame_one$/.test(mapVariantId)) {
    return "special-attacks";
  }
  if (mapVariantId.startsWith("grounded_attacks.")) {
    return "grounded-attack";
  }

  if (mapVariantId.startsWith("grounded_movements.standing.")) {
    return "standing-movement";
  }

  if (mapVariantId.startsWith("grounded_movements.walking.")) {
    return "walking-movement";
  }

  if (mapVariantId.startsWith("grounded_movements.crouching.")) {
    return "crouching-movement";
  }

  if (mapVariantId.startsWith("grounded_movements.running.")) {
    return "running-movement";
  }

  if (
    mapVariantId.startsWith("grounded_movements.dashing.dash.") ||
    mapVariantId.startsWith("grounded_movements.dashing.dash_to_run.")
  ) {
    return "dashing-movement";
  }

  if (mapVariantId.startsWith("aerial_movements.")) {
    return "aerial-movement";
  }

  const scope = identity.scope ?? "";
  if (scope.includes("Grounded Attacks /")) {
    return "grounded-attack";
  }

  if (scope.includes("Grounded Movements / Standing /")) {
    return "standing-movement";
  }

  if (scope.includes("Grounded Movements / Walking /")) {
    return "walking-movement";
  }

  if (scope.includes("Grounded Movements / Crouching /")) {
    return "crouching-movement";
  }

  if (scope.includes("Grounded Movements / Running /")) {
    return "running-movement";
  }

  if (
    scope.includes("Grounded Movements / Dashing / Dash /") ||
    scope.includes("Grounded Movements / Dashing / Dash to Run /")
  ) {
    return "dashing-movement";
  }

  if (scope.includes("Aerial Movements /")) {
    return "aerial-movement";
  }

  return "other-source-backed";
}

export function classifySourceBackedTargetGroupForConstraints(args: {
  presetId?: string | undefined;
  mapVariantIds: readonly string[];
  sourceReferences?: readonly SourceBackedTargetIdentity[] | undefined;
}): SourceBackedTargetGroupId {
  if (isNoSmashTargetIdentity({ presetId: args.presetId })) {
    return "no-smash";
  }

  for (const sourceReference of args.sourceReferences ?? []) {
    if (isNoSmashTargetIdentity(sourceReference)) {
      return "no-smash";
    }
  }

  const families = new Set<SourceBackedTargetGroupId>();
  for (const mapVariantId of args.mapVariantIds) {
    families.add(
      classifySourceBackedTargetGroup({
        mapVariantId
      })
    );
  }

  if (families.has("grounded-attack")) {
    return "grounded-attack";
  }
  if (families.has("standing-movement") && families.size === 1) {
    return "standing-movement";
  }
  if (families.has("walking-movement") && families.size === 1) {
    return "walking-movement";
  }
  if (families.has("crouching-movement") && families.size === 1) {
    return "crouching-movement";
  }
  if (families.has("running-movement") && families.size === 1) {
    return "running-movement";
  }
  if (families.has("dashing-movement") && families.size === 1) {
    return "dashing-movement";
  }
  if (families.has("aerial-movement") && families.size === 1) {
    return "aerial-movement";
  }
  if (families.has("special-attacks") && families.size === 1) {
    return "special-attacks";
  }

  return families.size === 0 ? "other-source-backed" : "other-source-backed";
}

export function inferScopeFromMapVariant(mapVariantId: string): string {
  const specialSituation = /^special_action_selection\.(standing|crouching|airborne)\.frame_one$/.exec(mapVariantId)?.[1];
  if (specialSituation !== undefined) {
    const state = specialSituation[0]!.toUpperCase() + specialSituation.slice(1);
    return `Special attacks / ${state} / Frame one / LEFT_STICK`;
  }
  if (mapVariantId.startsWith("grounded_attacks.standing.neutral")) {
    return NO_SMASH_SCOPE_LABEL;
  }

  if (mapVariantId.startsWith("grounded_attacks.standing.forward")) {
    return GROUNDED_ATTACK_FORWARD_SCOPE_LABEL;
  }

  if (mapVariantId.startsWith("grounded_movements.standing.")) {
    return STANDING_MOVEMENT_SCOPE_LABEL;
  }

  if (mapVariantId.startsWith("grounded_movements.walking.")) {
    if (mapVariantId.includes(".ground.at_edge.")) {
      return WALKING_GROUND_AT_EDGE_SCOPE_LABEL;
    }

    if (mapVariantId.includes(".platform.at_edge.")) {
      return WALKING_PLATFORM_AT_EDGE_SCOPE_LABEL;
    }

    return WALKING_MOVEMENT_SCOPE_LABEL;
  }

  if (mapVariantId.startsWith("grounded_movements.crouching.")) {
    return CROUCHING_MOVEMENT_SCOPE_LABEL;
  }

  if (mapVariantId.startsWith("grounded_movements.running.")) {
    if (mapVariantId.includes(".general.at_edge.")) {
      return RUNNING_GENERAL_AT_EDGE_SCOPE_LABEL;
    }

    return RUNNING_MOVEMENT_SCOPE_LABEL;
  }

  if (mapVariantId.startsWith("grounded_movements.dashing.dash.")) {
    if (mapVariantId.includes(".f15.at_edge.tap_jump_on")) {
      return DASHING_DASH_F15_AT_EDGE_TAP_JUMP_ON_SCOPE_LABEL;
    }

    if (mapVariantId.includes(".f15.tap_jump_off")) {
      return DASHING_DASH_F15_TAP_JUMP_OFF_SCOPE_LABEL;
    }

    if (mapVariantId.includes(".f16_onward.at_edge.tap_jump_on")) {
      return DASHING_DASH_F16_ONWARD_AT_EDGE_TAP_JUMP_ON_SCOPE_LABEL;
    }

    if (mapVariantId.includes(".f16_onward.tap_jump_off")) {
      return DASHING_DASH_F16_ONWARD_TAP_JUMP_OFF_SCOPE_LABEL;
    }

    if (mapVariantId.includes(".f15.tap_jump_on")) {
      return DASHING_DASH_F15_TAP_JUMP_ON_SCOPE_LABEL;
    }

    if (mapVariantId.includes(".f16_onward.tap_jump_on")) {
      return DASHING_DASH_F16_ONWARD_TAP_JUMP_ON_SCOPE_LABEL;
    }
  }

  if (mapVariantId.startsWith("grounded_movements.dashing.dash_to_run.")) {
    if (mapVariantId.includes(".f2_to_f6.at_edge.tap_jump_on")) {
      return DASHING_DASH_TO_RUN_F2_TO_F6_AT_EDGE_TAP_JUMP_ON_SCOPE_LABEL;
    }

    if (mapVariantId.includes(".f2_to_f6.tap_jump_off")) {
      return DASHING_DASH_TO_RUN_F2_TO_F6_TAP_JUMP_OFF_SCOPE_LABEL;
    }

    if (mapVariantId.includes(".f2_to_f6.tap_jump_on")) {
      return DASHING_DASH_TO_RUN_F2_TO_F6_TAP_JUMP_ON_SCOPE_LABEL;
    }

    if (mapVariantId.includes(".f7_to_run_transition_1.at_edge.tap_jump_on")) {
      return DASHING_DASH_TO_RUN_F7_TO_RUN_TRANSITION_1_AT_EDGE_TAP_JUMP_ON_SCOPE_LABEL;
    }

    if (mapVariantId.includes(".f7_to_run_transition_1.tap_jump_off")) {
      return DASHING_DASH_TO_RUN_F7_TO_RUN_TRANSITION_1_TAP_JUMP_OFF_SCOPE_LABEL;
    }

    if (mapVariantId.includes(".f7_to_run_transition_1.tap_jump_on")) {
      return DASHING_DASH_TO_RUN_F7_TO_RUN_TRANSITION_1_TAP_JUMP_ON_SCOPE_LABEL;
    }

    if (mapVariantId.includes(".run_transition.at_edge.tap_jump_on")) {
      return DASHING_DASH_TO_RUN_RUN_TRANSITION_AT_EDGE_TAP_JUMP_ON_SCOPE_LABEL;
    }

    if (mapVariantId.includes(".run_transition.tap_jump_off")) {
      return DASHING_DASH_TO_RUN_RUN_TRANSITION_TAP_JUMP_OFF_SCOPE_LABEL;
    }

    if (mapVariantId.includes(".run_transition.tap_jump_on")) {
      return DASHING_DASH_TO_RUN_RUN_TRANSITION_TAP_JUMP_ON_SCOPE_LABEL;
    }
  }

  if (mapVariantId.startsWith("aerial_movements.")) {
    if (mapVariantId === "aerial_movements.airborne.run_off_first_4f") {
      return AERIAL_RUN_OFF_FIRST_4F_SCOPE_LABEL;
    }

    return AERIAL_MOVEMENT_SCOPE_LABEL;
  }

  return `${mapVariantId} / LEFT_STICK`;
}

export function formatSourceBackedTargetGroupLabel(
  groupId: SourceBackedTargetGroupId
): string {
  return sourceBackedTargetGroupMetadata[groupId].label;
}

function isNoSmashTargetIdentity(identity: SourceBackedTargetIdentity): boolean {
  return (
    identity.presetId === NO_SMASH_PRESET_ID ||
    identity.registryId === NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID ||
    identity.sourceId === noSmashGroundedAttackSourceModel.sourceId ||
    identity.sourceKind === "validated_semantic_exclusion"
  );
}
