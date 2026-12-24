import type {
  DirectionKey,
  SingleSlotHardConstraint,
  SingleSlotQuery,
  SingleSlotSoftObjective
} from "@senscope/domain";
import {
  requirementToSingleSlotResolvedOutcomeConstraint
} from "../realization/standingGroundedMovementOutcomeRequirements";
import {
  listMovementCompoundPresets,
  movementCompoundPresetToHardConstraints,
  movementRequirementSeeds
} from "./movementSemanticPresets";

export type SimplifiedQueryPresetId =
  | "strong-right"
  | "strong-left"
  | "strong-up"
  | "strong-down"
  | "controlled-right-radius"
  | "controlled-up-radius"
  | "diagonal-up-right"
  | "diagonal-down-right"
  | "horizontal-component-focus"
  | "vertical-component-focus"
  | "maximize-horizontal-output"
  | "maximize-vertical-output"
  | "special-vector-up"
  | "semantic-standing-ground-walk"
  | "semantic-standing-ground-not-dash"
  | "semantic-standing-platform-drop"
  | "semantic-standing-ground-short-hop"
  | "semantic-standing-platform-full-hop"
  | "semantic-standing-ground-walk-not-dash-compound"
  | "semantic-standing-platform-drop-compound"
  | "semantic-standing-ground-short-hop-not-full-hop-compound"
  | "semantic-standing-platform-full-hop-compound"
  | "debug-max-radius"
  | "debug-near-neutral";

export type QueryPresetCategoryId =
  | "common"
  | "controlled"
  | "diagonal"
  | "component"
  | "special-vector"
  | "semantic"
  | "debug";

export type QueryPresetAvailability = "simplified" | "pro" | "both";

export type QueryPresetCategory = {
  id: QueryPresetCategoryId;
  label: string;
  shortLabel: string;
  description: string;
};

export type SimplifiedQueryPreset = {
  id: SimplifiedQueryPresetId;
  label: string;
  shortLabel: string;
  description: string;
  targetDirectionKey: DirectionKey;
  availability: QueryPresetAvailability;
  categoryId: QueryPresetCategoryId;
  tags: readonly string[];
  summary: string;
  intent: string;
  detail: string;
  hardConstraints: readonly SingleSlotHardConstraint[];
  softObjectives: readonly SingleSlotSoftObjective[];
};

export const directionLabels: Record<DirectionKey, string> = {
  1: "Down-left",
  2: "Down",
  3: "Down-right",
  4: "Left",
  5: "Neutral",
  6: "Right",
  7: "Up-left",
  8: "Up",
  9: "Up-right"
};

export const queryPresetCategories: readonly QueryPresetCategory[] = [
  {
    id: "common",
    label: "Strong cardinal outputs",
    shortLabel: "Cardinal",
    description: "High-output numeric presets for the main up/down/left/right directions."
  },
  {
    id: "controlled",
    label: "Controlled magnitude",
    shortLabel: "Controlled",
    description:
      "Cardinal outputs with general-angle and capped output-magnitude windows for tighter numeric control."
  },
  {
    id: "diagonal",
    label: "Diagonal outputs",
    shortLabel: "Diagonal",
    description: "Diagonal numeric targets using effective components and general-angle ranges."
  },
  {
    id: "component",
    label: "Component-focused",
    shortLabel: "Components",
    description: "Rank matches by one axis or restrict the output to a narrow range."
  },
  {
    id: "special-vector",
    label: "Special vector numeric",
    shortLabel: "Special",
    description:
      "Numeric presets using the current special-vector scalar metrics, without action semantics."
  },
  {
    id: "semantic",
    label: "Semantic outcomes",
    shortLabel: "Semantic",
    description:
      "Pro presets that use validated LEFT_STICK final-outcome map constraints."
  },
  {
    id: "debug",
    label: "Exploration and debug",
    shortLabel: "Debug",
    description: "Pro-oriented presets for inspecting broad search behavior."
  }
];

export const simplifiedQueryPresets: readonly SimplifiedQueryPreset[] = [
  {
    id: "strong-right",
    label: "Strong right modifier",
    shortLabel: "Strong right",
    description: "Find a strong right-facing effective output.",
    targetDirectionKey: 6,
    availability: "both",
    categoryId: "common",
    tags: ["cardinal", "right", "strength"],
    summary: "Effective X >= 80; maximize horizontal magnitude.",
    intent: "Find a strong right-facing output for a common horizontal modifier.",
    detail: "Requires effective x of at least 80, then ranks by horizontal strength.",
    hardConstraints: [
      {
        kind: "effective_range",
        constraint_id: "preset-strong-right-effective-x",
        label: "Right-facing output",
        field: "effective_x",
        range: {
          min: 80
        }
      }
    ],
    softObjectives: [
      {
        goal: "MAXIMIZE",
        objective_id: "preset-maximize-horizontal",
        label: "Prefer more horizontal strength",
        source: {
          kind: "scalar_metric",
          metric_id: "horizontal_component_magnitude"
        },
        weight: 1
      }
    ]
  },
  {
    id: "strong-left",
    label: "Strong left modifier",
    shortLabel: "Strong left",
    description: "Find a strong left-facing effective output.",
    targetDirectionKey: 4,
    availability: "both",
    categoryId: "common",
    tags: ["cardinal", "left", "strength"],
    summary: "Effective X <= -80; maximize horizontal magnitude.",
    intent: "Find a strong left-facing output for a common horizontal modifier.",
    detail: "Requires effective x of at most -80, then ranks by horizontal strength.",
    hardConstraints: [
      {
        kind: "effective_range",
        constraint_id: "preset-strong-left-effective-x",
        label: "Left-facing output",
        field: "effective_x",
        range: {
          max: -80
        }
      }
    ],
    softObjectives: [
      {
        goal: "MAXIMIZE",
        objective_id: "preset-maximize-left-horizontal",
        label: "Prefer more horizontal strength",
        source: {
          kind: "scalar_metric",
          metric_id: "horizontal_component_magnitude"
        },
        weight: 1
      }
    ]
  },
  {
    id: "strong-up",
    label: "Strong up modifier",
    shortLabel: "Strong up",
    description: "Find a strong upward effective output.",
    targetDirectionKey: 8,
    availability: "both",
    categoryId: "common",
    tags: ["cardinal", "up", "strength"],
    summary: "Effective Y >= 80; maximize vertical magnitude.",
    intent: "Find a strong upward output for a common vertical modifier.",
    detail: "Requires effective y of at least 80, then ranks by vertical strength.",
    hardConstraints: [
      {
        kind: "effective_range",
        constraint_id: "preset-strong-up-effective-y",
        label: "Upward output",
        field: "effective_y",
        range: {
          min: 80
        }
      }
    ],
    softObjectives: [
      {
        goal: "MAXIMIZE",
        objective_id: "preset-maximize-vertical",
        label: "Prefer more vertical strength",
        source: {
          kind: "scalar_metric",
          metric_id: "vertical_component_magnitude"
        },
        weight: 1
      }
    ]
  },
  {
    id: "strong-down",
    label: "Strong down modifier",
    shortLabel: "Strong down",
    description: "Find a strong downward effective output.",
    targetDirectionKey: 2,
    availability: "both",
    categoryId: "common",
    tags: ["cardinal", "down", "strength"],
    summary: "Effective Y <= -80; maximize vertical magnitude.",
    intent: "Find a strong downward output for a common vertical modifier.",
    detail: "Requires effective y of at most -80, then ranks by vertical strength.",
    hardConstraints: [
      {
        kind: "effective_range",
        constraint_id: "preset-strong-down-effective-y",
        label: "Downward output",
        field: "effective_y",
        range: {
          max: -80
        }
      }
    ],
    softObjectives: [
      {
        goal: "MAXIMIZE",
        objective_id: "preset-maximize-down-vertical",
        label: "Prefer more vertical strength",
        source: {
          kind: "scalar_metric",
          metric_id: "vertical_component_magnitude"
        },
        weight: 1
      }
    ]
  },
  {
    id: "controlled-right-radius",
    label: "Controlled right magnitude",
    shortLabel: "Right magnitude",
    description: "Find a right-facing output near capped magnitude 100.",
    targetDirectionKey: 6,
    availability: "both",
    categoryId: "controlled",
    tags: ["cardinal", "right", "magnitude"],
    summary: "General angle -20 to 20; capped magnitude 90 to 110; target 100.",
    intent: "Find a right-facing output near capped magnitude 100.",
    detail:
      "Keeps the general angle near horizontal, requires capped output magnitude 90-110, then targets 100.",
    hardConstraints: [
      {
        kind: "scalar_metric_range",
        constraint_id: "preset-controlled-right-angle",
        label: "Near-horizontal general angle",
        metric_id: "angle_from_horizontal_deg",
        range: {
          min: -20,
          max: 20
        }
      },
      {
        kind: "effective_range",
        constraint_id: "preset-controlled-right-positive-x",
        label: "Right-facing output",
        field: "effective_x",
        range: {
          min: 1
        }
      },
      {
        kind: "scalar_metric_range",
        constraint_id: "preset-controlled-right-radius",
        label: "Capped output magnitude range",
        metric_id: "capped_l2_output_magnitude",
        range: {
          min: 90,
          max: 110
        }
      }
    ],
    softObjectives: [
      {
        goal: "TARGET",
        objective_id: "preset-target-radius-100",
        label: "Prefer capped output magnitude 100",
        source: {
          kind: "scalar_metric",
          metric_id: "capped_l2_output_magnitude"
        },
        target_value: 100,
        weight: 1
      }
    ]
  },
  {
    id: "controlled-up-radius",
    label: "Controlled up magnitude",
    shortLabel: "Up magnitude",
    description: "Find an upward output near capped magnitude 100.",
    targetDirectionKey: 8,
    availability: "both",
    categoryId: "controlled",
    tags: ["cardinal", "up", "magnitude"],
    summary: "General angle 70 to 110; capped magnitude 90 to 110; target 100.",
    intent: "Find an upward output near capped magnitude 100.",
    detail:
      "Keeps the general angle near vertical, requires capped output magnitude 90-110, then targets 100.",
    hardConstraints: [
      {
        kind: "scalar_metric_range",
        constraint_id: "preset-controlled-up-angle",
        label: "Near-up general angle",
        metric_id: "angle_from_horizontal_deg",
        range: {
          min: 70,
          max: 110
        }
      },
      {
        kind: "scalar_metric_range",
        constraint_id: "preset-controlled-up-radius",
        label: "Capped output magnitude range",
        metric_id: "capped_l2_output_magnitude",
        range: {
          min: 90,
          max: 110
        }
      }
    ],
    softObjectives: [
      {
        goal: "TARGET",
        objective_id: "preset-up-target-radius-100",
        label: "Prefer capped output magnitude 100",
        source: {
          kind: "scalar_metric",
          metric_id: "capped_l2_output_magnitude"
        },
        target_value: 100,
        weight: 1
      }
    ]
  },
  {
    id: "diagonal-up-right",
    label: "Up-right diagonal",
    shortLabel: "Up-right",
    description: "Find a clean numeric up-right diagonal output.",
    targetDirectionKey: 9,
    availability: "both",
    categoryId: "diagonal",
    tags: ["diagonal", "up", "right"],
    summary: "Effective X/Y >= 55; general angle 35 to 55; maximize capped L2 magnitude.",
    intent: "Find an up-right output with both effective components present.",
    detail:
      "Requires positive horizontal and vertical components plus a general diagonal-angle window.",
    hardConstraints: [
      {
        kind: "effective_range",
        constraint_id: "preset-up-right-effective-x",
        label: "Right component",
        field: "effective_x",
        range: {
          min: 55
        }
      },
      {
        kind: "effective_range",
        constraint_id: "preset-up-right-effective-y",
        label: "Up component",
        field: "effective_y",
        range: {
          min: 55
        }
      },
      {
        kind: "scalar_metric_range",
        constraint_id: "preset-up-right-angle",
        label: "Up-right angle",
        metric_id: "angle_from_horizontal_deg",
        range: {
          min: 35,
          max: 55
        }
      }
    ],
    softObjectives: [
      {
        goal: "MAXIMIZE",
        objective_id: "preset-up-right-maximize-magnitude",
        label: "Prefer larger output magnitude",
        source: {
          kind: "scalar_metric",
          metric_id: "capped_l2_output_magnitude"
        },
        weight: 1
      }
    ]
  },
  {
    id: "diagonal-down-right",
    label: "Down-right diagonal",
    shortLabel: "Down-right",
    description: "Find a clean numeric down-right diagonal output.",
    targetDirectionKey: 3,
    availability: "both",
    categoryId: "diagonal",
    tags: ["diagonal", "down", "right"],
    summary: "Effective X >= 55, Y <= -55; general angle -55 to -35; maximize capped L2 magnitude.",
    intent: "Find a down-right output with both effective components present.",
    detail:
      "Requires positive horizontal and negative vertical components plus a general diagonal-angle window.",
    hardConstraints: [
      {
        kind: "effective_range",
        constraint_id: "preset-down-right-effective-x",
        label: "Right component",
        field: "effective_x",
        range: {
          min: 55
        }
      },
      {
        kind: "effective_range",
        constraint_id: "preset-down-right-effective-y",
        label: "Down component",
        field: "effective_y",
        range: {
          max: -55
        }
      },
      {
        kind: "scalar_metric_range",
        constraint_id: "preset-down-right-angle",
        label: "Down-right angle",
        metric_id: "angle_from_horizontal_deg",
        range: {
          min: -55,
          max: -35
        }
      }
    ],
    softObjectives: [
      {
        goal: "MAXIMIZE",
        objective_id: "preset-down-right-maximize-magnitude",
        label: "Prefer larger output magnitude",
        source: {
          kind: "scalar_metric",
          metric_id: "capped_l2_output_magnitude"
        },
        weight: 1
      }
    ]
  },
  {
    id: "horizontal-component-focus",
    label: "Moderate right with low vertical output",
    shortLabel: "Moderate right, low vertical",
    description: "Requires effective X from 70 to 105 and effective Y from −8 to 8. Prefers X closest to 85.",
    targetDirectionKey: 6,
    availability: "both",
    categoryId: "component",
    tags: ["component", "horizontal", "controlled"],
    summary: "Effective X 70 to 105; Effective Y -8 to 8; target X 85.",
    intent: "Find a mostly horizontal numeric output with limited vertical component.",
    detail:
      "Constrains the vertical component near zero, then targets a moderate positive effective x.",
    hardConstraints: [
      {
        kind: "effective_range",
        constraint_id: "preset-horizontal-focus-effective-x",
        label: "Moderate right component",
        field: "effective_x",
        range: {
          min: 70,
          max: 105
        }
      },
      {
        kind: "effective_range",
        constraint_id: "preset-horizontal-focus-effective-y",
        label: "Limited vertical component",
        field: "effective_y",
        range: {
          min: -8,
          max: 8
        }
      }
    ],
    softObjectives: [
      {
        goal: "TARGET",
        objective_id: "preset-horizontal-focus-target-x",
        label: "Prefer effective x 85",
        source: {
          kind: "effective_field",
          field: "effective_x"
        },
        target_value: 85,
        weight: 1
      }
    ]
  },
  {
    id: "vertical-component-focus",
    label: "Moderate up with low horizontal output",
    shortLabel: "Moderate up, low horizontal",
    description: "Requires effective Y from 70 to 105 and effective X from −8 to 8. Prefers Y closest to 85.",
    targetDirectionKey: 8,
    availability: "both",
    categoryId: "component",
    tags: ["component", "vertical", "controlled"],
    summary: "Effective Y 70 to 105; Effective X -8 to 8; target Y 85.",
    intent: "Find a mostly vertical numeric output with limited horizontal component.",
    detail:
      "Constrains the horizontal component near zero, then targets a moderate positive effective y.",
    hardConstraints: [
      {
        kind: "effective_range",
        constraint_id: "preset-vertical-focus-effective-y",
        label: "Moderate up component",
        field: "effective_y",
        range: {
          min: 70,
          max: 105
        }
      },
      {
        kind: "effective_range",
        constraint_id: "preset-vertical-focus-effective-x",
        label: "Limited horizontal component",
        field: "effective_x",
        range: {
          min: -8,
          max: 8
        }
      }
    ],
    softObjectives: [
      {
        goal: "TARGET",
        objective_id: "preset-vertical-focus-target-y",
        label: "Prefer effective y 85",
        source: {
          kind: "effective_field",
          field: "effective_y"
        },
        target_value: 85,
        weight: 1
      }
    ]
  },
  {
    id: "maximize-horizontal-output",
    label: "Maximize horizontal output",
    shortLabel: "Maximize horizontal output",
    description: "Ranks matching coordinates by the absolute value of effective X.",
    targetDirectionKey: 6,
    availability: "both",
    categoryId: "component",
    tags: ["component", "horizontal", "ranking"],
    summary: "Maximize |effective X| across matching coordinates.",
    intent: "Find the strongest horizontal component among matches.",
    detail: "Keeps every coordinate that meets the other selected requirements and favors a larger horizontal component.",
    hardConstraints: [],
    softObjectives: [{
      goal: "MAXIMIZE",
      objective_id: "preset-maximize-horizontal-output",
      label: "Maximize horizontal output",
      source: { kind: "scalar_metric", metric_id: "horizontal_component_magnitude" },
      weight: 1
    }]
  },
  {
    id: "maximize-vertical-output",
    label: "Maximize vertical output",
    shortLabel: "Maximize vertical output",
    description: "Ranks matching coordinates by the absolute value of effective Y.",
    targetDirectionKey: 8,
    availability: "both",
    categoryId: "component",
    tags: ["component", "vertical", "ranking"],
    summary: "Maximize |effective Y| across matching coordinates.",
    intent: "Find the strongest vertical component among matches.",
    detail: "Keeps every coordinate that meets the other selected requirements and favors a larger vertical component.",
    hardConstraints: [],
    softObjectives: [{
      goal: "MAXIMIZE",
      objective_id: "preset-maximize-vertical-output",
      label: "Maximize vertical output",
      source: { kind: "scalar_metric", metric_id: "vertical_component_magnitude" },
      weight: 1
    }]
  },
  {
    id: "special-vector-up",
    label: "Special vector up",
    shortLabel: "Special up",
    description: "Use the current special-vector scalar metrics for a strong upward vector.",
    targetDirectionKey: 8,
    availability: "both",
    categoryId: "special-vector",
    tags: ["special-vector", "up", "numeric"],
    summary: "Special angle 80 to 90; special magnitude >= 100; maximize special magnitude.",
    intent:
      "Find an upward numeric special vector using the existing special scalar metrics.",
    detail:
      "Uses special-vector angle and magnitude metrics only; it does not assert move semantics.",
    hardConstraints: [
      {
        kind: "scalar_metric_range",
        constraint_id: "preset-special-up-angle",
        label: "Upward special-vector angle",
        metric_id: "special_angle_from_horizontal_deg",
        range: {
          min: 80,
          max: 90
        }
      },
      {
        kind: "scalar_metric_range",
        constraint_id: "preset-special-up-magnitude",
        label: "Strong special-vector magnitude",
        metric_id: "special_capped_l2_vector_magnitude",
        range: {
          min: 100
        }
      }
    ],
    softObjectives: [
      {
        goal: "MAXIMIZE",
        objective_id: "preset-special-up-maximize-magnitude",
        label: "Prefer larger special-vector magnitude",
        source: {
          kind: "scalar_metric",
          metric_id: "special_capped_l2_vector_magnitude"
        },
        weight: 1
      }
    ]
  },
  {
    id: "semantic-standing-ground-walk",
    label: "Standing Ground (Tap Jump Off): Walk",
    shortLabel: "Ground Off Walk",
    description:
      "Require the Standing Ground (Tap Jump Off) promoted source to resolve to Walk.",
    targetDirectionKey: 6,
    availability: "pro",
    categoryId: "semantic",
    tags: ["semantic", "standing", "ground", "tap-jump-off", "walk"],
    summary: "Standing Ground / Tap Jump Off = Walk.",
    intent:
      "Find a coordinate that resolves to Walk in the Standing Ground / Tap Jump Off source context.",
    detail:
      "Uses direct source-backed final resolved outcome membership for standing_grounded_movement_ground_tap_jump_off_left_stick / Walk.",
    hardConstraints: [
      requirementToSingleSlotResolvedOutcomeConstraint(
        movementRequirementSeeds.standingGroundTapJumpOffWalkIn
      )
    ],
    softObjectives: []
  },
  {
    id: "semantic-standing-ground-not-dash",
    label: "Standing Ground (Tap Jump Off): Not Dash (this source/context)",
    shortLabel: "Ground Off Not Dash",
    description:
      "Exclude Dash membership in the Standing Ground (Tap Jump Off) promoted source context.",
    targetDirectionKey: 6,
    availability: "pro",
    categoryId: "semantic",
    tags: ["semantic", "standing", "ground", "tap-jump-off", "dash"],
    summary: "Standing Ground / Tap Jump Off NOT_IN Dash.",
    intent:
      "Find a coordinate that is not in Dash membership for the Standing Ground / Tap Jump Off source context.",
    detail:
      "Uses direct source-backed final resolved outcome membership for standing_grounded_movement_ground_tap_jump_off_left_stick / Dash with NOT_IN semantics.",
    hardConstraints: [
      requirementToSingleSlotResolvedOutcomeConstraint(
        movementRequirementSeeds.standingGroundTapJumpOffDashNotIn
      )
    ],
    softObjectives: []
  },
  {
    id: "semantic-standing-platform-drop",
    label: "Standing Platform (Tap Jump Off): Platform Drop",
    shortLabel: "Platform Drop",
    description:
      "Require the Standing Platform (Tap Jump Off) promoted source to resolve to Platform Drop.",
    targetDirectionKey: 6,
    availability: "pro",
    categoryId: "semantic",
    tags: ["semantic", "standing", "platform", "tap-jump-off", "platform-drop"],
    summary: "Standing Platform / Tap Jump Off = Platform Drop.",
    intent:
      "Find a coordinate that resolves to Platform Drop in the Standing Platform / Tap Jump Off source context.",
    detail:
      "Uses direct source-backed final resolved outcome membership for standing_grounded_movement_platform_tap_jump_off_left_stick / Platform Drop.",
    hardConstraints: [
      requirementToSingleSlotResolvedOutcomeConstraint(
        movementRequirementSeeds.standingPlatformTapJumpOffPlatformDropIn
      )
    ],
    softObjectives: []
  },
  {
    id: "semantic-standing-ground-short-hop",
    label: "Standing Ground (Tap Jump On): Short Hop",
    shortLabel: "Ground On Short Hop",
    description:
      "Require the Standing Ground (Tap Jump On) promoted source to resolve to Short Hop.",
    targetDirectionKey: 8,
    availability: "pro",
    categoryId: "semantic",
    tags: ["semantic", "standing", "ground", "tap-jump-on", "short-hop"],
    summary: "Standing Ground / Tap Jump On = Short Hop.",
    intent:
      "Find a coordinate that resolves to Short Hop in the Standing Ground / Tap Jump On source context.",
    detail:
      "Uses direct source-backed final resolved outcome membership for standing_grounded_movement_ground_tap_jump_on_left_stick / Short Hop.",
    hardConstraints: [
      requirementToSingleSlotResolvedOutcomeConstraint(
        movementRequirementSeeds.standingGroundTapJumpOnShortHopIn
      )
    ],
    softObjectives: []
  },
  {
    id: "semantic-standing-platform-full-hop",
    label: "Standing Platform (Tap Jump On): Full Hop",
    shortLabel: "Platform Full Hop",
    description:
      "Require the Standing Platform (Tap Jump On) promoted source to resolve to Full Hop.",
    targetDirectionKey: 8,
    availability: "pro",
    categoryId: "semantic",
    tags: ["semantic", "standing", "platform", "tap-jump-on", "full-hop"],
    summary: "Standing Platform / Tap Jump On = Full Hop.",
    intent:
      "Find a coordinate that resolves to Full Hop in the Standing Platform / Tap Jump On source context.",
    detail:
      "Uses direct source-backed final resolved outcome membership for standing_grounded_movement_platform_tap_jump_on_left_stick / Full Hop.",
    hardConstraints: [
      requirementToSingleSlotResolvedOutcomeConstraint(
        movementRequirementSeeds.standingPlatformTapJumpOnFullHopIn
      )
    ],
    softObjectives: []
  },
  ...listMovementCompoundPresets().map((compoundPreset) => ({
    id: compoundPreset.presetId,
    label: compoundPreset.label,
    shortLabel: compoundPreset.shortLabel,
    description: compoundPreset.description,
    targetDirectionKey: compoundPreset.targetDirectionKey,
    availability: "pro" as const,
    categoryId: "semantic" as const,
    tags: [
      "semantic",
      "standing",
      "compound",
      "source-backed",
      "movement"
    ],
    summary: compoundPreset.summary,
    intent: compoundPreset.intent,
    detail: compoundPreset.detail,
    hardConstraints: movementCompoundPresetToHardConstraints(compoundPreset),
    softObjectives: []
  })),
  {
    id: "debug-max-radius",
    label: "Max radius exploration",
    shortLabel: "Max radius",
    description: "Inspect the broad all-raw search ranked by mapped radius.",
    targetDirectionKey: 6,
    availability: "pro",
    categoryId: "debug",
    tags: ["debug", "radius", "all-raw"],
    summary: "No hard constraints; maximize mapped radius.",
    intent: "Explore the largest mapped-radius outputs without hard filtering.",
    detail:
      "Leaves feasibility wide open and ranks by mapped radius, so it is intended for pro inspection.",
    hardConstraints: [],
    softObjectives: [
      {
        goal: "MAXIMIZE",
        objective_id: "preset-debug-max-radius",
        label: "Prefer larger mapped radius",
        source: {
          kind: "effective_field",
          field: "radius_value"
        },
        weight: 1
      }
    ]
  },
  {
    id: "debug-near-neutral",
    label: "Near-neutral raw window",
    shortLabel: "Near neutral",
    description: "Inspect raw coordinates around the center of controller space.",
    targetDirectionKey: 5,
    availability: "pro",
    categoryId: "debug",
    tags: ["debug", "neutral", "raw"],
    summary: "Raw X/Y 120 to 136; target radius 0.",
    intent: "Explore outputs produced by raw coordinates near controller-center.",
    detail:
      "Constrains raw x and y around 128 and targets the lowest mapped radius for pro inspection.",
    hardConstraints: [
      {
        kind: "raw_range",
        constraint_id: "preset-debug-neutral-raw-x",
        label: "Near-center raw x",
        axis: "raw_x",
        range: {
          min: 120,
          max: 136
        }
      },
      {
        kind: "raw_range",
        constraint_id: "preset-debug-neutral-raw-y",
        label: "Near-center raw y",
        axis: "raw_y",
        range: {
          min: 120,
          max: 136
        }
      }
    ],
    softObjectives: [
      {
        goal: "TARGET",
        objective_id: "preset-debug-neutral-target-radius",
        label: "Prefer low mapped radius",
        source: {
          kind: "effective_field",
          field: "radius_value"
        },
        target_value: 0,
        weight: 1
      }
    ]
  }
];

export const defaultSimplifiedPresetCategoryId: QueryPresetCategoryId = "common";

export function getSimplifiedQueryPreset(
  presetId: SimplifiedQueryPresetId
): SimplifiedQueryPreset {
  return (
    simplifiedQueryPresets.find((preset) => preset.id === presetId) ??
    simplifiedQueryPresets[0]!
  );
}

export function getQueryPresetCategory(
  categoryId: QueryPresetCategoryId
): QueryPresetCategory {
  return (
    queryPresetCategories.find((category) => category.id === categoryId) ??
    queryPresetCategories[0]!
  );
}

export function getPresetsForAvailability(
  availability: Exclude<QueryPresetAvailability, "both">
): readonly SimplifiedQueryPreset[] {
  return simplifiedQueryPresets.filter(
    (preset) => preset.availability === availability || preset.availability === "both"
  );
}

export function getPresetsForCategory({
  availability,
  categoryId
}: {
  availability: Exclude<QueryPresetAvailability, "both">;
  categoryId: QueryPresetCategoryId;
}): readonly SimplifiedQueryPreset[] {
  return getPresetsForAvailability(availability).filter(
    (preset) => preset.categoryId === categoryId
  );
}

export function getCategoriesForAvailability(
  availability: Exclude<QueryPresetAvailability, "both">
): readonly QueryPresetCategory[] {
  const categoryIds = new Set(
    getPresetsForAvailability(availability).map((preset) => preset.categoryId)
  );

  return queryPresetCategories.filter((category) => categoryIds.has(category.id));
}

export function buildSimplifiedPresetQuery({
  datasetId,
  presetId
}: {
  datasetId: string;
  presetId: SimplifiedQueryPresetId;
}): SingleSlotQuery {
  const preset = getSimplifiedQueryPreset(presetId);

  return {
    query_id: `web-simplified-${preset.id}`,
    dataset_id: datasetId,
    controller_family: "rectangle",
    input_source: "LEFT_STICK",
    target_direction_key: preset.targetDirectionKey,
    hard_constraints: preset.hardConstraints.map((constraint) => ({
      ...constraint
    })),
    soft_objectives: preset.softObjectives.map((objective) => ({
      ...objective
    })),
    search_space: "ALL_RAW_COORDS"
  };
}

export function formatDirectionLabel(directionKey: DirectionKey): string {
  return `${directionKey} - ${directionLabels[directionKey]}`;
}
