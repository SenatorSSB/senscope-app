import type { IndexedDataset } from "@senscope/dataset";
import type {
  CompiledSemanticMembership,
  CompiledSemanticSource,
  DirectionKey,
  SingleSlotHardConstraint,
  SingleSlotQuery,
  SingleSlotSoftObjective
} from "@senscope/domain";
import { noSmashGroundedAttackSourceModel } from "../realization/noSmashGroundedAttackSourceModel";
import {
  NO_SMASH_REQUIREMENT_QUERY_LABEL,
  NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID
} from "../realization/requirementSemanticSourceRegistry";
import {
  buildSimplifiedPresetQuery,
  getSimplifiedQueryPreset,
  simplifiedQueryPresets,
  type SimplifiedQueryPresetId
} from "./presets";
import {
  applyResolvedOutcomeConstraintsToProState,
  createDefaultProQueryState,
  seedProQueryStateFromPreset,
  type ProQueryState
} from "./proQuery";
import {
  classifySourceBackedTargetGroup,
  NO_SMASH_SCOPE_LABEL,
  type SourceBackedTargetGroupId
} from "./sourceBackedTargetFamilies";

type ResolvedOutcomeConstraint = Extract<
  SingleSlotHardConstraint,
  { kind: "resolved_outcome" }
>;

export type TargetRequirementPresetCategoryId =
  | "source-backed-semantic"
  | "numeric-ranking";

export type TargetRequirementPresetId =
  | "target-no-smash-grounded-attack-standing-neutral"
  | "target-crouching-general-tap-jump-off-crawl"
  | "target-crouching-general-tap-jump-off-crawl-max-speed"
  | "target-crouching-general-tap-jump-off-uncrouch"
  | "target-crouching-general-tap-jump-on-short-hop"
  | "target-crouching-general-tap-jump-on-full-hop"
  | "target-crouching-general-tap-jump-on-crawl"
  | "target-crouching-general-tap-jump-on-crawl-max-speed"
  | "target-aerial-general-tap-jump-off-fast-fall-dont-catch-ledge"
  | "target-aerial-general-tap-jump-off-go-through-platform"
  | "target-aerial-general-tap-jump-on-aerial-jump"
  | "target-aerial-general-tap-jump-on-fast-fall-dont-catch-ledge"
  | "target-aerial-general-tap-jump-on-go-through-platform"
  | `target-source-backed-${string}`
  | `target-${SimplifiedQueryPresetId}`;

export type TargetRequirementPresetSourceReference = {
  registryId?: string;
  sourceId?: string;
  mapVariantId?: string;
  sourceLabel?: string;
  sourceOutcomeLabel?: string;
  edgeContext?: "AT_EDGE" | "TEETER";
  dashContext?: "DASH" | "DASH_TO_RUN";
  airContext?: "RUN_OFF_FIRST_4F";
  frameWindow?:
    | "F2_TO_F6"
    | "F7_TO_RUN_TRANSITION_1"
    | "RUN_TRANSITION"
    | "F15"
    | "F16_ONWARD";
  tapJump?: "ON" | "OFF" | "EITHER";
};

export type TargetRequirementPreset = {
  id: TargetRequirementPresetId;
  sourcePresetId?: SimplifiedQueryPresetId;
  label: string;
  shortLabel: string;
  categoryId: TargetRequirementPresetCategoryId;
  description: string;
  targetDirectionKey: DirectionKey;
  hardConstraints: readonly SingleSlotHardConstraint[];
  softObjectives: readonly SingleSlotSoftObjective[];
  sourceReferences: readonly TargetRequirementPresetSourceReference[];
  boundaryNotes: readonly string[];
  safeReason: string;
};

export type TargetRequirementPresetCategory = {
  id: TargetRequirementPresetCategoryId;
  label: string;
  shortLabel: string;
  description: string;
};

export const targetRequirementPresetCategories: readonly TargetRequirementPresetCategory[] =
  Object.freeze([
    {
      id: "source-backed-semantic",
      label: "Source-backed semantic targets",
      shortLabel: "Semantic",
      description:
        "Existing promoted no-smash, standing movement, walking movement, crouching movement, running movement, Dashing movement, and aerial movement requirements only."
    },
    {
      id: "numeric-ranking",
      label: "Numeric requirement and ranking presets",
      shortLabel: "Numeric",
      description:
        "Existing hard numeric filters and scalar/effective ranking objectives without gameplay semantics."
    }
  ] as const);

const noSmashScopeLabel = NO_SMASH_SCOPE_LABEL;
const groundedAttackBoundaryNotes = Object.freeze([
  "Grounded attack targets use promoted final resolved outcome memberships over output_id only.",
  `No-smash remains separately scoped to ${noSmashScopeLabel}.`,
  "Grounded attack targets are not no-strong-input."
] as const);
const standingMovementBoundaryNotes = Object.freeze([
  "Standing movement targets use promoted final resolved outcome memberships over output_id only.",
  "Standing movement scope is limited to Grounded Movements / Standing source maps."
] as const);
const standingTeeterBoundaryNotes = Object.freeze([
  "Teeter targets use promoted final resolved outcome memberships over output_id only.",
  "Teeter source maps describe final resolved outcomes within the named Standing Teeter source context.",
  "Teeter uses source_state: Standing with edge_context: TEETER.",
  "edge_context: TEETER is a source qualifier, not a separate movement state.",
  "Teeter source maps do not model entering Teeter state.",
  "Teeter source maps do not model ledge-grab behavior.",
  "Teeter source maps do not model generic edge-state behavior outside the named source context.",
  "Teeter source maps do not model Dashing or Dash-to-run.",
  "Walk / Walk - Teeter / Turnaround is an approved Teeter-only fused label for same-color Standing source rows."
] as const);
const walkingBoundaryNotes = Object.freeze([
  "Walking movement targets use promoted final resolved outcome memberships over output_id only.",
  "Walking source maps describe final resolved outcomes within the named Walking context; they do not model entering Walking state.",
  "Walking edge targets stay scoped to edge-marked Walking source maps only; they do not model ledge mechanics, generic edge eligibility, or Teeter behavior.",
  "Edge context is part of the source qualifier, not a separate movement state.",
  "Walk / Turnaround is an approved Walking-only fused source outcome label for same-color source rows."
] as const);

const excludedPresetIds = new Set<SimplifiedQueryPresetId>([
  "special-vector-up",
  "debug-near-neutral"
]);

const noSmashSourceLabels = noSmashGroundedAttackSourceModel.sourceLabelBindings.map(
  (binding) => ({
    canonicalLabel: binding.canonicalLabel,
    sourceLabel: binding.sourceLabel,
    userFacingLabel: binding.userFacingLabel
  })
);

const noSmashPreset: TargetRequirementPreset = Object.freeze({
  id: "target-no-smash-grounded-attack-standing-neutral",
  label: "No-smash: Grounded Attack Standing Neutral",
  shortLabel: "No-smash neutral",
  categoryId: "source-backed-semantic",
  description:
    "Exclude the five source-backed smash outcomes in Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK.",
  targetDirectionKey: 5,
  hardConstraints: noSmashSourceLabels.map((label) => ({
    kind: "resolved_outcome" as const,
    constraint_id: `preset-no-smash-${label.canonicalLabel}-not-in`,
    label: `No-smash excludes ${label.userFacingLabel}`,
    map_variant_id:
      noSmashGroundedAttackSourceModel.context.selectedMapVariantId,
    outcome_label: label.sourceLabel,
    operator: "NOT_EQUALS" as const
  })),
  softObjectives: [],
  sourceReferences: noSmashSourceLabels.map((label) => ({
    registryId: NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID,
    sourceId: noSmashGroundedAttackSourceModel.sourceId,
    mapVariantId:
      noSmashGroundedAttackSourceModel.context.selectedMapVariantId,
    sourceLabel: label.sourceLabel,
    sourceOutcomeLabel: label.sourceLabel
  })),
  boundaryNotes: Object.freeze([
    `No-smash remains scoped to ${noSmashScopeLabel}.`,
    "No-smash excludes source-backed smash attack outcomes only; it is not no-strong-input."
  ]),
  safeReason: `${NO_SMASH_REQUIREMENT_QUERY_LABEL}; uses existing promoted source labels without adding a new semantic source.`
});

const crouchingSourceReferences = {
  tapJumpOff: {
    registryId: "crouching_grounded_movement_general_tap_jump_off_left_stick",
    sourceId: "ssbu_left_stick_grounded_movement_crouching_general_tap_jump_off_v0",
    mapVariantId: "grounded_movements.crouching.general.tap_jump_off"
  },
  tapJumpOn: {
    registryId: "crouching_grounded_movement_general_tap_jump_on_left_stick",
    sourceId: "ssbu_left_stick_grounded_movement_crouching_general_tap_jump_on_v0",
    mapVariantId: "grounded_movements.crouching.general.tap_jump_on"
  }
} as const;

const aerialSourceReferences = {
  tapJumpOff: {
    registryId: "aerial_movement_general_tap_jump_off_left_stick",
    sourceId: "ssbu_left_stick_aerial_movement_general_tap_jump_off_v0",
    mapVariantId: "aerial_movements.general.tap_jump_off"
  },
  tapJumpOn: {
    registryId: "aerial_movement_general_tap_jump_on_left_stick",
    sourceId: "ssbu_left_stick_aerial_movement_general_tap_jump_on_v0",
    mapVariantId: "aerial_movements.general.tap_jump_on"
  }
} as const;

const crouchingBoundaryNotes = Object.freeze([
  "Crouching movement targets use promoted final resolved outcome memberships over output_id only.",
  "Crouching scope is limited to Grounded Movements / Crouching / General source maps.",
  "Crawl max speed is a source outcome label from workbook/clean fixture normalization, not manual proof or speed verification."
] as const);

const aerialBoundaryNotes = Object.freeze([
  "Uses promoted final resolved outcome membership over output_id.",
  "Scoped to promoted Aerial movement source maps.",
  "Fast Fall / Don't Catch Ledge is a fused source outcome label for the shared Airborne #00FF00 threshold region.",
  "Aerial movement target coverage here is not stateful or frame-specific semantics.",
  "Run Off First 4F is part of the Airborne source qualifier, not a separate movement state family."
] as const);
const aerialRunOffBoundaryNotes = Object.freeze([
  "Run Off First 4F uses promoted final resolved outcome memberships over output_id only.",
  "Run Off First 4F stays within the Airborne source-backed map and does not model Dashing, Dash-to-run transition timing/history, generic stateful/frame-specific movement logic outside the named source context, ledge-grab behavior, or character-specific behavior.",
  "air_context: RUN_OFF_FIRST_4F"
] as const);
const runningBoundaryNotes = Object.freeze([
  "Running movement targets use promoted final resolved outcome memberships over output_id only.",
  "Running source maps describe final resolved outcomes within the Running context; they do not model entering Running state.",
  "Running source-backed targets do not model dash-to-run transition, run-entry history, or frame-specific behavior."
] as const);
const runningEdgeBoundaryNote =
  "Running edge targets stay within the Running / General (At The Edge) source context and do not model ledge-grab behavior, entering Running state, dash-to-run transition/history, or generic edge-state behavior.";
const dashingBoundaryNotes = Object.freeze([
  "Dashing movement targets use promoted final resolved outcome memberships over output_id only."
] as const);
const dashingDashBoundaryNotes = Object.freeze([
  "Dashing source maps describe final resolved outcomes within the named Dashing / Dash source context and frame window only.",
  "Dashing / Dash source maps do not model entering Dash state, generic Dash behavior across all frames, Dash-to-run transition behavior, run-entry history, ledge-grab behavior, generic edge-state behavior outside the named source context, or character-specific behavior."
] as const);
const dashToRunBoundaryNotes = Object.freeze([
  "Dash-to-run source maps describe final resolved outcomes within the named Dashing / Dash to Run source context, frame window, tap-jump setting, and edge qualifier only.",
  "Dash-to-run source maps remain distinct from Dashing / Dash source maps.",
  "Dash-to-run source maps do not model generic Dashing, generic Running, entering Dash state, run-entry history, generic Dash-to-run behavior across all frames, ledge-grab behavior, generic edge-state behavior outside the named source context, C-stick behavior, Pro Controller behavior, or character-specific behavior."
] as const);
const dashingNonEdgeBoundaryNote =
  "Non-edge Dashing targets remain distinct from the Dashing edge targets promoted for at-edge source contexts.";
const dashingEdgeBoundaryNote =
  "Dashing edge targets stay within the named Dashing / Dash at-edge source context and frame window only.";
const dashToRunEdgeBoundaryNote =
  "Dash-to-run edge targets stay within the named Dashing / Dash to Run at-edge source context, frame window, tap-jump setting, and edge qualifier only.";
const otherSourceBackedBoundaryNotes = Object.freeze([
  "Uses promoted final resolved outcome memberships over output_id only.",
  `No-smash remains separately scoped to ${noSmashScopeLabel}.`,
  "Not no-strong-input."
] as const);

const crouchingMovementPresets: readonly TargetRequirementPreset[] = Object.freeze([
  buildCrouchingMovementPreset({
    id: "target-crouching-general-tap-jump-off-crawl",
    label: "Crouching / General (Tap Jump Off): Crawl",
    shortLabel: "Crouch Off Crawl",
    description: "Require Crawl in the promoted Crouching / General (Tap Jump Off) source.",
    targetDirectionKey: 4,
    source: crouchingSourceReferences.tapJumpOff,
    sourceOutcomeLabel: "Crawl"
  }),
  buildCrouchingMovementPreset({
    id: "target-crouching-general-tap-jump-off-crawl-max-speed",
    label: "Crouching / General (Tap Jump Off): Crawl max speed",
    shortLabel: "Crouch Off Crawl max",
    description:
      "Require the source outcome label Crawl max speed in the promoted Crouching / General (Tap Jump Off) source.",
    targetDirectionKey: 4,
    source: crouchingSourceReferences.tapJumpOff,
    sourceOutcomeLabel: "Crawl max speed"
  }),
  buildCrouchingMovementPreset({
    id: "target-crouching-general-tap-jump-off-uncrouch",
    label: "Crouching / General (Tap Jump Off): Uncrouch",
    shortLabel: "Crouch Off Uncrouch",
    description:
      "Require Uncrouch in the promoted Crouching / General (Tap Jump Off) source.",
    targetDirectionKey: 8,
    source: crouchingSourceReferences.tapJumpOff,
    sourceOutcomeLabel: "Uncrouch"
  }),
  buildCrouchingMovementPreset({
    id: "target-crouching-general-tap-jump-on-short-hop",
    label: "Crouching / General (Tap Jump On): Short Hop",
    shortLabel: "Crouch On Short Hop",
    description:
      "Require Short Hop in the promoted Crouching / General (Tap Jump On) source.",
    targetDirectionKey: 8,
    source: crouchingSourceReferences.tapJumpOn,
    sourceOutcomeLabel: "Short Hop"
  }),
  buildCrouchingMovementPreset({
    id: "target-crouching-general-tap-jump-on-full-hop",
    label: "Crouching / General (Tap Jump On): Full Hop",
    shortLabel: "Crouch On Full Hop",
    description:
      "Require Full Hop in the promoted Crouching / General (Tap Jump On) source.",
    targetDirectionKey: 8,
    source: crouchingSourceReferences.tapJumpOn,
    sourceOutcomeLabel: "Full Hop"
  }),
  buildCrouchingMovementPreset({
    id: "target-crouching-general-tap-jump-on-crawl",
    label: "Crouching / General (Tap Jump On): Crawl",
    shortLabel: "Crouch On Crawl",
    description:
      "Require Crawl in the promoted Crouching / General (Tap Jump On) source.",
    targetDirectionKey: 4,
    source: crouchingSourceReferences.tapJumpOn,
    sourceOutcomeLabel: "Crawl"
  }),
  buildCrouchingMovementPreset({
    id: "target-crouching-general-tap-jump-on-crawl-max-speed",
    label: "Crouching / General (Tap Jump On): Crawl max speed",
    shortLabel: "Crouch On Crawl max",
    description:
      "Require the source outcome label Crawl max speed in the promoted Crouching / General (Tap Jump On) source.",
    targetDirectionKey: 4,
    source: crouchingSourceReferences.tapJumpOn,
    sourceOutcomeLabel: "Crawl max speed"
  })
]);

const aerialMovementPresets: readonly TargetRequirementPreset[] = Object.freeze([
  buildAerialMovementPreset({
    id: "target-aerial-general-tap-jump-off-fast-fall-dont-catch-ledge",
    label: "Aerial / General (Tap Jump Off): Fast Fall / Don't Catch Ledge",
    shortLabel: "Aerial Off Fast Fall/Ledge",
    description:
      "Require Fast Fall / Don't Catch Ledge in the promoted Aerial / General (Tap Jump Off) source.",
    targetDirectionKey: 2,
    source: aerialSourceReferences.tapJumpOff,
    sourceOutcomeLabel: "Fast Fall / Don't Catch Ledge"
  }),
  buildAerialMovementPreset({
    id: "target-aerial-general-tap-jump-off-go-through-platform",
    label: "Aerial / General (Tap Jump Off): Go Through Platform",
    shortLabel: "Aerial Off Through Plat",
    description:
      "Require Go Through Platform in the promoted Aerial / General (Tap Jump Off) source.",
    targetDirectionKey: 2,
    source: aerialSourceReferences.tapJumpOff,
    sourceOutcomeLabel: "Go Through Platform"
  }),
  buildAerialMovementPreset({
    id: "target-aerial-general-tap-jump-on-aerial-jump",
    label: "Aerial / General: Aerial Jump",
    shortLabel: "Aerial On Jump",
    description: "Require Aerial Jump in the promoted Aerial / General source.",
    targetDirectionKey: 8,
    source: aerialSourceReferences.tapJumpOn,
    sourceOutcomeLabel: "Aerial Jump"
  }),
  buildAerialMovementPreset({
    id: "target-aerial-general-tap-jump-on-fast-fall-dont-catch-ledge",
    label: "Aerial / General: Fast Fall / Don't Catch Ledge",
    shortLabel: "Aerial On Fast Fall/Ledge",
    description:
      "Require Fast Fall / Don't Catch Ledge in the promoted Aerial / General source.",
    targetDirectionKey: 2,
    source: aerialSourceReferences.tapJumpOn,
    sourceOutcomeLabel: "Fast Fall / Don't Catch Ledge"
  }),
  buildAerialMovementPreset({
    id: "target-aerial-general-tap-jump-on-go-through-platform",
    label: "Aerial / General: Go Through Platform",
    shortLabel: "Aerial On Through Plat",
    description: "Require Go Through Platform in the promoted Aerial / General source.",
    targetDirectionKey: 2,
    source: aerialSourceReferences.tapJumpOn,
    sourceOutcomeLabel: "Go Through Platform"
  })
]);

const wrappedPresetIds = simplifiedQueryPresets
  .filter((preset) => !excludedPresetIds.has(preset.id))
  .filter(
    (preset) =>
      preset.availability === "pro" ||
      preset.availability === "both"
  )
  .map((preset) => preset.id);

const wrappedPresets: readonly TargetRequirementPreset[] = Object.freeze(
  wrappedPresetIds.map((presetId) => {
    const preset = getSimplifiedQueryPreset(presetId);
    const sourceReferences = preset.hardConstraints.flatMap((constraint) =>
      constraint.kind === "resolved_outcome"
        ? [
            {
              mapVariantId: constraint.map_variant_id,
              sourceOutcomeLabel: constraint.outcome_label
            }
          ]
        : []
    );
    const semantic = sourceReferences.length > 0;

    return Object.freeze({
      id: `target-${preset.id}` as const,
      sourcePresetId: preset.id,
      label: preset.label,
      shortLabel: preset.shortLabel,
      categoryId: semantic ? "source-backed-semantic" : "numeric-ranking",
      description: preset.description,
      targetDirectionKey: preset.targetDirectionKey,
      hardConstraints: preset.hardConstraints,
      softObjectives: preset.softObjectives,
      sourceReferences,
      boundaryNotes: semantic
        ? Object.freeze([
            "Standing grounded movement presets use promoted final resolved outcome memberships over output_id only.",
            "Standing movement presets are limited to the four promoted ordinary standing grounded movement contexts."
          ])
        : Object.freeze([
            "Numeric presets use existing effective-output fields and scalar metrics as ranking/filter inputs.",
            "Numeric ranking objectives are not gameplay semantic outcome truth."
          ]),
      safeReason: semantic
        ? "Reuses existing promoted standing grounded movement source-backed resolved outcome constraints."
        : "Reuses existing numeric hard constraints and ranking objectives without adding gameplay semantics."
    } as const satisfies TargetRequirementPreset);
  })
);

function buildCrouchingMovementPreset(args: {
  id: Extract<TargetRequirementPresetId, `target-crouching-${string}`>;
  label: string;
  shortLabel: string;
  description: string;
  targetDirectionKey: DirectionKey;
  source: {
    registryId: string;
    sourceId: string;
    mapVariantId: string;
  };
  sourceOutcomeLabel: string;
}): TargetRequirementPreset {
  return Object.freeze({
    id: args.id,
    label: args.label,
    shortLabel: args.shortLabel,
    categoryId: "source-backed-semantic",
    description: args.description,
    targetDirectionKey: args.targetDirectionKey,
    hardConstraints: [
      {
        kind: "resolved_outcome",
        constraint_id: `${args.id}-in`,
        label: `${args.label} membership`,
        map_variant_id: args.source.mapVariantId,
        outcome_label: args.sourceOutcomeLabel,
        operator: "EQUALS"
      }
    ],
    softObjectives: [],
    sourceReferences: [
      {
        registryId: args.source.registryId,
        sourceId: args.source.sourceId,
        mapVariantId: args.source.mapVariantId,
        sourceLabel: args.sourceOutcomeLabel,
        sourceOutcomeLabel: args.sourceOutcomeLabel
      }
    ],
    boundaryNotes: crouchingBoundaryNotes,
    safeReason: "Uses promoted final resolved outcome membership over output_id."
  } as const satisfies TargetRequirementPreset);
}

function buildAerialMovementPreset(args: {
  id: Extract<TargetRequirementPresetId, `target-aerial-${string}`>;
  label: string;
  shortLabel: string;
  description: string;
  targetDirectionKey: DirectionKey;
  source: {
    registryId: string;
    sourceId: string;
    mapVariantId: string;
  };
  sourceOutcomeLabel: string;
}): TargetRequirementPreset {
  return Object.freeze({
    id: args.id,
    label: args.label,
    shortLabel: args.shortLabel,
    categoryId: "source-backed-semantic",
    description: args.description,
    targetDirectionKey: args.targetDirectionKey,
    hardConstraints: [
      {
        kind: "resolved_outcome",
        constraint_id: `${args.id}-in`,
        label: `${args.label} membership`,
        map_variant_id: args.source.mapVariantId,
        outcome_label: args.sourceOutcomeLabel,
        operator: "EQUALS"
      }
    ],
    softObjectives: [],
    sourceReferences: [
      {
        registryId: args.source.registryId,
        sourceId: args.source.sourceId,
        mapVariantId: args.source.mapVariantId,
        sourceLabel: args.sourceOutcomeLabel,
        sourceOutcomeLabel: args.sourceOutcomeLabel
      }
    ],
    boundaryNotes: aerialBoundaryNotes,
    safeReason:
      "Uses promoted final resolved outcome membership over output_id. Scoped to Aerial Movements / General."
  } as const satisfies TargetRequirementPreset);
}

const baseTargetRequirementPresets: readonly TargetRequirementPreset[] =
  Object.freeze([
    noSmashPreset,
    ...crouchingMovementPresets,
    ...aerialMovementPresets,
    ...wrappedPresets
  ]);

export function listTargetRequirementPresets(args?: {
  dataset?: IndexedDataset;
}): readonly TargetRequirementPreset[] {
  const derivedPresets = listDerivedSourceBackedInclusionPresets({
    dataset: args?.dataset,
    basePresets: baseTargetRequirementPresets
  });

  return derivedPresets.length === 0
    ? baseTargetRequirementPresets
    : Object.freeze([...baseTargetRequirementPresets, ...derivedPresets]);
}

export function getTargetRequirementPreset(
  presetId: TargetRequirementPresetId,
  args?: { dataset?: IndexedDataset }
): TargetRequirementPreset {
  const allPresets = listTargetRequirementPresets(args);

  return (
    allPresets.find((preset) => preset.id === presetId) ??
    allPresets[0]!
  );
}

export function getTargetRequirementPresetsForCategory(
  categoryId: TargetRequirementPresetCategoryId,
  args?: { dataset?: IndexedDataset }
): readonly TargetRequirementPreset[] {
  return listTargetRequirementPresets(args).filter(
    (preset) => preset.categoryId === categoryId
  );
}

export function buildTargetRequirementPresetQuery(args: {
  datasetId: string;
  presetId: TargetRequirementPresetId;
  dataset?: IndexedDataset;
}): SingleSlotQuery {
  const preset =
    args.dataset === undefined
      ? getTargetRequirementPreset(args.presetId)
      : getTargetRequirementPreset(args.presetId, {
          dataset: args.dataset
        });

  return buildTargetRequirementQuery(args.datasetId, preset);
}

export function buildTargetRequirementQuery(datasetId: string, preset: TargetRequirementPreset): SingleSlotQuery {
  if (preset.sourcePresetId !== undefined) {
    return buildSimplifiedPresetQuery({
      datasetId,
      presetId: preset.sourcePresetId
    });
  }

  return {
    query_id: `web-target-requirement-${preset.id}`,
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

export function buildProQueryStateFromTargetRequirementPreset(
  presetId: TargetRequirementPresetId,
  args?: { dataset?: IndexedDataset }
): ProQueryState {
  const preset =
    args?.dataset === undefined
      ? getTargetRequirementPreset(presetId)
      : getTargetRequirementPreset(presetId, {
          dataset: args.dataset
        });

  if (preset.sourcePresetId !== undefined) {
    return seedProQueryStateFromPreset(
      getSimplifiedQueryPreset(preset.sourcePresetId)
    );
  }

  const state = createDefaultProQueryState();
  state.targetDirection = preset.targetDirectionKey;

  return applyResolvedOutcomeConstraintsToProState({
    state,
    targetDirection: preset.targetDirectionKey,
    constraints: preset.hardConstraints.filter(
      (constraint): constraint is ResolvedOutcomeConstraint =>
        constraint.kind === "resolved_outcome"
    )
  });
}

function listDerivedSourceBackedInclusionPresets(args: {
  dataset: IndexedDataset | undefined;
  basePresets: readonly TargetRequirementPreset[];
}): readonly TargetRequirementPreset[] {
  if (args.dataset === undefined) {
    return Object.freeze([]);
  }

  const existingOutcomePairs = collectExistingSourceBackedInclusionPairs(
    args.basePresets
  );
  const presets: TargetRequirementPreset[] = [];
  for (const source of listSourceBackedInclusionPresetSources(args.dataset)) {
    const groupId = classifySourceBackedTargetGroup({
      registryId: source.registry_id,
      sourceId: source.source_id,
      mapVariantId: source.map_variant_id,
      scope: source.scope,
      sourceKind: source.source_kind
    });
    const memberships = args.dataset
      .getSemanticMembershipsByRegistryId(source.registry_id)
      .filter(
        (membership): membership is CompiledSemanticMembership & {
          source_outcome_label: string;
        } =>
          membership.source_id === source.source_id &&
          typeof membership.source_outcome_label === "string" &&
          membership.source_outcome_label.trim().length > 0
      )
      .sort((left, right) =>
        left.source_outcome_label.localeCompare(right.source_outcome_label)
      );
    if (memberships.length === 0) {
      continue;
    }

    for (const membership of memberships) {
      const pairKey = `${source.map_variant_id}::${membership.source_outcome_label}`;
      if (existingOutcomePairs.has(pairKey)) {
        continue;
      }
      existingOutcomePairs.add(pairKey);

      const id = `target-source-backed-${toPresetSlug(source.registry_id)}-${toPresetSlug(
        membership.source_outcome_label
      )}` as TargetRequirementPresetId;
      const directionDefault = inferDirectionKeyFromSourceHeader(
        source.map_variant_header
      );
      const presentation = buildDerivedSourceBackedPresetPresentation({
        groupId,
        mapVariantHeader: source.map_variant_header,
        mapVariantLabel: source.map_variant_label,
        scope: source.scope,
        sourceOutcomeLabel: membership.source_outcome_label
      });
      const edgeContext = getCompiledSourceEdgeContext(source);
      const movementMetadata = getCompiledSourceMovementMetadata(source);
      presets.push(
        Object.freeze({
          id,
          label: presentation.label,
          shortLabel: presentation.shortLabel,
          categoryId: "source-backed-semantic",
          description: presentation.description,
          targetDirectionKey: directionDefault.directionKey,
          hardConstraints: [
            {
              kind: "resolved_outcome",
              constraint_id: `${id}-in`,
              label: `${source.map_variant_label}: ${membership.source_outcome_label} membership`,
              map_variant_id: source.map_variant_id,
              outcome_label: membership.source_outcome_label,
              operator: "EQUALS"
            }
          ],
          softObjectives: [],
          sourceReferences: [
            {
              registryId: source.registry_id,
              sourceId: source.source_id,
              mapVariantId: source.map_variant_id,
              sourceLabel: membership.source_outcome_label,
              sourceOutcomeLabel: membership.source_outcome_label,
              ...(edgeContext === undefined ? {} : { edgeContext }),
              ...movementMetadata
            }
          ],
          boundaryNotes: buildDerivedBoundaryNotes({
            groupId,
            usedDirectionFallback: directionDefault.usedFallback,
            ...(edgeContext === undefined ? {} : { edgeContext }),
            ...(movementMetadata.dashContext === undefined
              ? {}
              : { dashContext: movementMetadata.dashContext }),
            ...(movementMetadata.airContext === undefined
              ? {}
              : { airContext: movementMetadata.airContext })
          }),
          safeReason: buildDerivedSafeReason(groupId)
        } as const satisfies TargetRequirementPreset)
      );
    }
  }

  return Object.freeze(presets);
}

export function listSourceBackedInclusionPresetSources(
  dataset: IndexedDataset
): readonly CompiledSemanticSource[] {
  const promotedSourceKeys = listCurrentlyPromotedSourceKeys(dataset);

  return dataset.semanticSources
    .filter(
      (source) =>
        source.source_kind === "validated_resolved_outcome_membership" &&
        source.registry_id !== NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID &&
        source.source_id.length > 0 &&
        source.map_variant_id.length > 0 &&
        (promotedSourceKeys.size === 0 ||
          promotedSourceKeys.has(
            `${source.registry_id}::${source.source_id}`
          ))
    )
    .sort((left, right) => left.registry_id.localeCompare(right.registry_id));
}

function collectExistingSourceBackedInclusionPairs(
  presets: readonly TargetRequirementPreset[]
): Set<string> {
  const pairs = new Set<string>();
  for (const preset of presets) {
    if (preset.hardConstraints.length !== 1 || preset.softObjectives.length !== 0) {
      continue;
    }
    const constraint = preset.hardConstraints[0];
    if (
      constraint?.kind === "resolved_outcome" &&
      constraint.operator === "EQUALS"
    ) {
      pairs.add(`${constraint.map_variant_id}::${constraint.outcome_label}`);
    }
  }
  return pairs;
}

function listCurrentlyPromotedSourceKeys(dataset: IndexedDataset): Set<string> {
  const candidates = dataset.getSemanticSourceCandidates();
  const keys = new Set<string>();

  for (const candidate of candidates) {
    if (
      candidate.promotion_status !== "currently_promoted_reference" ||
      candidate.promoted_source_reference === undefined
    ) {
      continue;
    }

    keys.add(
      `${candidate.promoted_source_reference.registry_id}::${candidate.promoted_source_reference.source_id}`
    );
  }

  return keys;
}

function buildDerivedSourceBackedPresetPresentation(args: {
  groupId: SourceBackedTargetGroupId;
  mapVariantHeader: string;
  mapVariantLabel: string;
  scope: string;
  sourceOutcomeLabel: string;
}): {
  label: string;
  shortLabel: string;
  description: string;
} {
  const mapContext = stripNumpadPrefix(args.mapVariantHeader);

  if (args.groupId === "special-attacks") {
    return {
      label: `${mapContext}: ${args.sourceOutcomeLabel}`,
      shortLabel: `${mapContext}: ${args.sourceOutcomeLabel}`,
      description: `Require ${args.sourceOutcomeLabel} in ${args.scope}.`
    };
  }

  if (args.groupId === "grounded-attack") {
    return {
      label: `Grounded attack / ${args.mapVariantHeader}: ${args.sourceOutcomeLabel}`,
      shortLabel: `${args.mapVariantHeader}: ${args.sourceOutcomeLabel}`,
      description: `Require ${args.sourceOutcomeLabel} in ${args.scope}.`
    };
  }

  if (args.groupId === "standing-movement") {
    return {
      label: `Standing / ${mapContext}: ${args.sourceOutcomeLabel}`,
      shortLabel: `Standing ${mapContext}: ${args.sourceOutcomeLabel}`,
      description: `Require ${args.sourceOutcomeLabel} in ${args.scope}.`
    };
  }

  if (args.groupId === "walking-movement") {
    return {
      label: `Walking / ${mapContext}: ${args.sourceOutcomeLabel}`,
      shortLabel: `Walking ${mapContext}: ${args.sourceOutcomeLabel}`,
      description: `Require ${args.sourceOutcomeLabel} in ${args.scope}.`
    };
  }

  if (args.groupId === "crouching-movement") {
    return {
      label: `Crouching / ${mapContext}: ${args.sourceOutcomeLabel}`,
      shortLabel: `Crouching ${mapContext}: ${args.sourceOutcomeLabel}`,
      description: `Require ${args.sourceOutcomeLabel} in ${args.scope}.`
    };
  }

  if (args.groupId === "running-movement") {
    return {
      label: `Running / ${mapContext}: ${args.sourceOutcomeLabel}`,
      shortLabel: `Running ${mapContext}: ${args.sourceOutcomeLabel}`,
      description: `Require ${args.sourceOutcomeLabel} in ${args.scope}.`
    };
  }

  if (args.groupId === "dashing-movement") {
    const dashingContext = args.scope.includes("/ Dash to Run /")
      ? "Dash to Run"
      : "Dash";
    return {
      label: `Dashing / ${dashingContext} / ${mapContext}: ${args.sourceOutcomeLabel}`,
      shortLabel: `Dashing ${dashingContext} ${mapContext}: ${args.sourceOutcomeLabel}`,
      description: `Require ${args.sourceOutcomeLabel} in ${args.scope}.`
    };
  }

  if (args.groupId === "aerial-movement") {
    return {
      label: `Aerial / ${mapContext}: ${args.sourceOutcomeLabel}`,
      shortLabel: `Aerial ${mapContext}: ${args.sourceOutcomeLabel}`,
      description: `Require ${args.sourceOutcomeLabel} in ${args.scope}.`
    };
  }

  return {
    label: `Source-backed / ${args.mapVariantLabel}: ${args.sourceOutcomeLabel}`,
    shortLabel: `${args.mapVariantLabel}: ${args.sourceOutcomeLabel}`,
    description: `Require ${args.sourceOutcomeLabel} in ${args.scope}.`
  };
}

function buildDerivedBoundaryNotes(args: {
  groupId: SourceBackedTargetGroupId;
  usedDirectionFallback: boolean;
  edgeContext?: "AT_EDGE" | "TEETER";
  dashContext?: "DASH" | "DASH_TO_RUN";
  airContext?: "RUN_OFF_FIRST_4F";
}): readonly string[] {
  if (args.groupId === "special-attacks") {
    return Object.freeze([
      "Uses owner-approved frame-one LEFT_STICK B-special rules for the named situation.",
      "Weak and strong describe Side-B input variants. Their move effects depend on the fighter."
    ]);
  }

  const baseBoundaryNotes =
    args.groupId === "grounded-attack"
      ? groundedAttackBoundaryNotes
      : args.groupId === "standing-movement"
        ? standingMovementBoundaryNotes
        : args.groupId === "walking-movement"
          ? walkingBoundaryNotes
          : args.groupId === "crouching-movement"
            ? crouchingBoundaryNotes
            : args.groupId === "running-movement"
              ? runningBoundaryNotes
            : args.groupId === "dashing-movement"
              ? dashingBoundaryNotes
            : args.groupId === "aerial-movement"
              ? aerialBoundaryNotes
              : otherSourceBackedBoundaryNotes;

  const dashingContextNotes =
    args.groupId === "dashing-movement" && args.dashContext === "DASH_TO_RUN"
      ? [...dashToRunBoundaryNotes, "dash_context: DASH_TO_RUN"]
      : args.groupId === "dashing-movement" && args.dashContext === "DASH"
        ? [...dashingDashBoundaryNotes, "dash_context: DASH"]
        : [];

  const edgeNotes =
    args.edgeContext === "TEETER"
      ? standingTeeterBoundaryNotes
      : args.edgeContext === "AT_EDGE" && args.groupId === "running-movement"
        ? [
            runningEdgeBoundaryNote,
            "edge_context: AT_EDGE",
            "Edge context is part of the source qualifier, not a separate movement state."
          ]
        : args.edgeContext === "AT_EDGE" && args.groupId === "dashing-movement"
          ? [
              args.dashContext === "DASH_TO_RUN"
                ? dashToRunEdgeBoundaryNote
                : dashingEdgeBoundaryNote,
              "edge_context: AT_EDGE",
              "Edge context is part of the source qualifier, not a separate movement state."
            ]
        : args.edgeContext === "AT_EDGE"
          ? ["edge_context: AT_EDGE"]
          : [];
  const airContextNotes =
    args.groupId === "aerial-movement" &&
    args.airContext === "RUN_OFF_FIRST_4F"
      ? [...aerialRunOffBoundaryNotes]
      : [];
  const nonEdgeDashingNotes =
    args.groupId === "dashing-movement" && args.edgeContext !== "AT_EDGE"
      ? [dashingNonEdgeBoundaryNote]
      : [];

  const notes =
    edgeNotes.length > 0 ||
    dashingContextNotes.length > 0 ||
    airContextNotes.length > 0 ||
    nonEdgeDashingNotes.length > 0
    ? Object.freeze([
        ...baseBoundaryNotes,
        ...dashingContextNotes,
        ...airContextNotes,
        ...edgeNotes,
        ...nonEdgeDashingNotes
      ])
    : baseBoundaryNotes;

  return args.usedDirectionFallback
    ? Object.freeze([
        ...notes,
        "Target direction defaults to 5 - Neutral when the source map header has no numpad prefix."
      ])
    : notes;
}

function deriveSourceEdgeContext(args: {
  mapVariantId?: string | undefined;
  scope?: string | undefined;
  context?: string | undefined;
}): "AT_EDGE" | "TEETER" | undefined {
  const mapVariantId = args.mapVariantId ?? "";
  const scope = args.scope ?? "";
  const context = args.context ?? "";

  if (
    mapVariantId.includes(".teeter.") ||
    scope.includes(" / Teeter") ||
    context.includes("_teeter")
  ) {
    return "TEETER";
  }

  return mapVariantId.includes(".at_edge.") ||
    scope.includes(" - At The Edge /") ||
    scope.includes("(At The Edge) /") ||
    context.endsWith("_at_edge")
    ? "AT_EDGE"
    : undefined;
}

function getCompiledSourceEdgeContext(
  source: CompiledSemanticSource
): "AT_EDGE" | "TEETER" | undefined {
  const explicitEdgeContext = source.edge_context;

  return explicitEdgeContext === undefined || explicitEdgeContext === "NONE"
    ? deriveSourceEdgeContext({
        mapVariantId: source.map_variant_id,
        scope: source.scope,
        context: source.context
      })
    : explicitEdgeContext;
}

function getCompiledSourceMovementMetadata(
  source: CompiledSemanticSource
): Pick<TargetRequirementPresetSourceReference, "dashContext" | "airContext" | "frameWindow" | "tapJump"> {
  return {
    ...(source.dash_context === undefined ? {} : { dashContext: source.dash_context }),
    ...(source.air_context === undefined ? {} : { airContext: source.air_context }),
    ...(source.frame_window === undefined ? {} : { frameWindow: source.frame_window }),
    ...(source.tap_jump === undefined ? {} : { tapJump: source.tap_jump })
  };
}

function buildDerivedSafeReason(groupId: SourceBackedTargetGroupId): string {
  if (groupId === "special-attacks") {
    return "Derived from the owner-approved frame-one rules and the measured LEFT_STICK lookup.";
  }

  if (groupId === "grounded-attack") {
    return "Derived from promoted validated resolved-outcome memberships for grounded attack sources.";
  }

  if (groupId === "standing-movement") {
    return "Derived from promoted validated resolved-outcome memberships for standing movement sources.";
  }

  if (groupId === "walking-movement") {
    return "Derived from promoted validated resolved-outcome memberships for walking movement sources.";
  }

  if (groupId === "crouching-movement") {
    return "Derived from promoted validated resolved-outcome memberships for crouching movement sources.";
  }

  if (groupId === "running-movement") {
    return "Derived from promoted validated resolved-outcome memberships for running movement sources.";
  }

  if (groupId === "dashing-movement") {
    return "Derived from promoted validated resolved-outcome memberships for Dashing movement sources.";
  }

  if (groupId === "aerial-movement") {
    return "Derived from promoted validated resolved-outcome memberships for aerial movement sources.";
  }

  return "Derived from promoted validated resolved-outcome memberships for source-backed inclusion targets.";
}

function toPresetSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

function stripNumpadPrefix(header: string): string {
  const stripped = header.replace(/^\s*[1-9]\s*-\s*/, "").trim();

  return stripped.length > 0 ? stripped : header.trim();
}

function inferDirectionKeyFromSourceHeader(header: string): {
  directionKey: DirectionKey;
  usedFallback: boolean;
} {
  const match = header.match(/^\s*([1-9])\s*-/);
  if (match === null) {
    return {
      directionKey: 5,
      usedFallback: true
    };
  }

  return {
    directionKey: Number(match[1]) as DirectionKey,
    usedFallback: false
  };
}
