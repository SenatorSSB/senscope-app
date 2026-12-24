export type SpecialActionContext =
  | "STANDING"
  | "CROUCHING"
  | "AIRBORNE";

export type SpecialActionResult =
  | "NEUTRAL_B"
  | "WEAK_SIDE_B"
  | "STRONG_SIDE_B"
  | "UP_B"
  | "DOWN_B";

export type SpecialActionEligibility = {
  sideEligible: boolean;
  strongSideCandidate: boolean;
  upEligible: boolean;
  downEligible: boolean;
  crouchDeepDownOverride: boolean;
};

export type SpecialActionSelectionResolver = {
  resolver_id: string;
  input_source: "LEFT_STICK";
  game_version: string;
  thresholds: {
    side_min_abs_x: number;
    strong_side_min_abs_x: number;
    vertical_min_abs_y: number;
    crouch_deep_down_max_y: number;
  };
  rules_by_context: Record<SpecialActionContext, SpecialActionPriorityRule[]>;
};

export type SpecialActionPriorityRule = {
  condition: string;
  result: SpecialActionResult;
};

export const SPECIAL_ACTION_SELECTION_THRESHOLDS = {
  sideMinAbsX: 72,
  strongSideMinAbsX: 102,
  verticalMinAbsY: 60,
  crouchDeepDownMaxY: -80
} as const;

export function getSpecialActionEligibility(
  effectiveX: number,
  effectiveY: number
): SpecialActionEligibility {
  return {
    sideEligible:
      Math.abs(effectiveX) >= SPECIAL_ACTION_SELECTION_THRESHOLDS.sideMinAbsX,
    strongSideCandidate:
      Math.abs(effectiveX) >=
      SPECIAL_ACTION_SELECTION_THRESHOLDS.strongSideMinAbsX,
    upEligible:
      effectiveY >= SPECIAL_ACTION_SELECTION_THRESHOLDS.verticalMinAbsY,
    downEligible:
      effectiveY <= -SPECIAL_ACTION_SELECTION_THRESHOLDS.verticalMinAbsY,
    crouchDeepDownOverride:
      effectiveY <= SPECIAL_ACTION_SELECTION_THRESHOLDS.crouchDeepDownMaxY
  };
}

export function resolveSpecialActionSelection(
  context: SpecialActionContext,
  effectiveX: number,
  effectiveY: number
): SpecialActionResult {
  switch (context) {
    case "STANDING":
      return resolveSpecialStanding(effectiveX, effectiveY);
    case "CROUCHING":
      return resolveSpecialCrouching(effectiveX, effectiveY);
    case "AIRBORNE":
      return resolveSpecialAirborne(effectiveX, effectiveY);
  }
}

export function resolveSpecialStanding(
  effectiveX: number,
  effectiveY: number
): SpecialActionResult {
  if (effectiveY >= SPECIAL_ACTION_SELECTION_THRESHOLDS.verticalMinAbsY) {
    return "UP_B";
  }
  if (
    Math.abs(effectiveX) >=
    SPECIAL_ACTION_SELECTION_THRESHOLDS.strongSideMinAbsX
  ) {
    return "STRONG_SIDE_B";
  }
  if (Math.abs(effectiveX) >= SPECIAL_ACTION_SELECTION_THRESHOLDS.sideMinAbsX) {
    return "WEAK_SIDE_B";
  }
  if (effectiveY <= -SPECIAL_ACTION_SELECTION_THRESHOLDS.verticalMinAbsY) {
    return "DOWN_B";
  }
  return "NEUTRAL_B";
}

export function resolveSpecialCrouching(
  effectiveX: number,
  effectiveY: number
): SpecialActionResult {
  if (effectiveY >= SPECIAL_ACTION_SELECTION_THRESHOLDS.verticalMinAbsY) {
    return "UP_B";
  }
  if (
    Math.abs(effectiveX) >= SPECIAL_ACTION_SELECTION_THRESHOLDS.sideMinAbsX &&
    effectiveY <= SPECIAL_ACTION_SELECTION_THRESHOLDS.crouchDeepDownMaxY
  ) {
    return "DOWN_B";
  }
  if (
    Math.abs(effectiveX) >=
    SPECIAL_ACTION_SELECTION_THRESHOLDS.strongSideMinAbsX
  ) {
    return "STRONG_SIDE_B";
  }
  if (Math.abs(effectiveX) >= SPECIAL_ACTION_SELECTION_THRESHOLDS.sideMinAbsX) {
    return "WEAK_SIDE_B";
  }
  if (effectiveY <= -SPECIAL_ACTION_SELECTION_THRESHOLDS.verticalMinAbsY) {
    return "DOWN_B";
  }
  return "NEUTRAL_B";
}

export function resolveSpecialAirborne(
  effectiveX: number,
  effectiveY: number
): SpecialActionResult {
  if (effectiveY >= SPECIAL_ACTION_SELECTION_THRESHOLDS.verticalMinAbsY) {
    return "UP_B";
  }
  if (effectiveY <= -SPECIAL_ACTION_SELECTION_THRESHOLDS.verticalMinAbsY) {
    return "DOWN_B";
  }
  if (
    Math.abs(effectiveX) >=
    SPECIAL_ACTION_SELECTION_THRESHOLDS.strongSideMinAbsX
  ) {
    return "STRONG_SIDE_B";
  }
  if (Math.abs(effectiveX) >= SPECIAL_ACTION_SELECTION_THRESHOLDS.sideMinAbsX) {
    return "WEAK_SIDE_B";
  }
  return "NEUTRAL_B";
}
