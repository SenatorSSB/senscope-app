import type { IndexedDataset } from "@senscope/dataset";
import type { DirectionKey, FrameOneSpecialRuleProvenance, SingleSlotHardConstraint } from "@senscope/domain";
import {
  getRequirementSemanticSources,
  type RequirementSemanticSourceRegistryEntry
} from "../realization/requirementSemanticSourceRegistry";
import {
  classifySourceBackedTargetGroupForConstraints,
  formatSourceBackedTargetGroupLabel,
  inferScopeFromMapVariant,
  NO_SMASH_SCOPE_LABEL,
  type SourceBackedTargetGroupId
} from "./sourceBackedTargetFamilies";
import type {
  TargetRequirementPreset,
  TargetRequirementPresetSourceReference
} from "./targetRequirementPresets";
import type { TargetRequirementPresetViewModel } from "./targetRequirementPresetViewModel";

export type SourceBackedTargetReference = {
  registryId?: string | undefined;
  sourceId?: string | undefined;
  mapVariantId?: string | undefined;
  scope?: string | undefined;
  sourceOutcomeLabel?: string | undefined;
  ruleProvenance?: FrameOneSpecialRuleProvenance | undefined;
  edgeContext?: "AT_EDGE" | "TEETER" | undefined;
  dashContext?: "DASH" | "DASH_TO_RUN" | undefined;
  airContext?: "RUN_OFF_FIRST_4F" | undefined;
  frameWindow?:
    | "F2_TO_F6"
    | "F7_TO_RUN_TRANSITION_1"
    | "RUN_TRANSITION"
    | "F15"
    | "F16_ONWARD"
    | undefined;
  tapJump?: "ON" | "OFF" | "EITHER" | undefined;
};

export type SourceBackedTargetExplanation = {
  targetId: string;
  targetLabel: string;
  targetShortLabel: string;
  targetDirectionKey: DirectionKey;
  targetDirectionLabel: string;
  sourceBacked: boolean;
  groupId?: SourceBackedTargetGroupId;
  groupLabel?: string;
  requiredSourceOutcomeLabels: readonly string[];
  scopeLabels: readonly string[];
  sourceReferences: readonly SourceBackedTargetReference[];
  authorityNotes: readonly string[];
  boundaryNotes: readonly string[];
  familyNotes: readonly string[];
};

const noSmashScopeLabel = NO_SMASH_SCOPE_LABEL;

const noStrongInputBoundaryNote =
  "No source-backed target here is no-strong-input.";
const notStatefulBoundaryNote =
  "Source-backed targets here are not stateful or frame-specific movement logic.";
const promotedMembershipBoundaryNote =
  "Source-backed targets here are promoted final resolved outcome memberships over output_id.";
const crawlMaxSpeedBoundaryNote =
  "Crawl max speed is a source outcome label from workbook/clean fixture normalization, not manual proof or speed verification.";
const airborneInputBoundaryNote =
  "Platform fallthrough and ledge avoidance depend on holding down. Fast fall also requires a quick downward input while falling.";
const fusedWalkingBoundaryNote =
  "Walk / Turnaround is an approved Walking-only fused source outcome label for same-color source rows.";
const walkingContextBoundaryNote =
  "Walking source maps describe final resolved outcomes within the named Walking context; they do not model entering Walking state.";
const walkingEdgeBoundaryNote =
  "Walking edge targets stay scoped to edge-marked Walking source maps only; they do not model ledge mechanics, generic edge eligibility, or Teeter behavior.";
const runOffBoundaryNote =
  "Run Off First 4F stays within the Airborne source-backed map and does not model Dashing, Dash-to-run transition timing/history, generic stateful/frame-specific movement logic outside the named source context, ledge-grab behavior, or character-specific behavior.";
const runningContextBoundaryNote =
  "Running source maps describe final resolved outcomes within the Running context; they do not model entering Running state.";
const runningTransitionBoundaryNote =
  "Running source-backed targets do not model dash-to-run transition, run-entry history, or frame-specific behavior.";
const runningEdgeBoundaryNote =
  "Running edge targets stay within the Running / General (At The Edge) source context and do not model ledge-grab behavior, entering Running state, dash-to-run transition/history, or generic edge-state behavior.";
const dashingContextBoundaryNote =
  "Dashing source maps describe final resolved outcomes within the named Dashing / Dash source context and frame window only.";
const dashingExcludedBoundaryNote =
  "Dashing source maps do not model entering Dash state, generic Dash behavior across all frames, Dash-to-run transition behavior, run-entry history, ledge-grab behavior, generic edge-state behavior outside the named source context, or character-specific behavior.";
const dashToRunContextBoundaryNote =
  "Dash-to-run source maps describe final resolved outcomes within the named Dashing / Dash to Run source context, frame window, tap-jump setting, and edge qualifier only.";
const dashToRunExcludedBoundaryNote =
  "Dash-to-run source maps do not model generic Dashing, generic Running, entering Dash state, run-entry history, generic Dash-to-run behavior across all frames, ledge-grab behavior, generic edge-state behavior outside the named source context, C-stick behavior, Pro Controller behavior, or character-specific behavior.";
const dashToRunDistinctBoundaryNote =
  "Dash-to-run source maps remain distinct from Dashing / Dash source maps.";
const dashingNonEdgeBoundaryNote =
  "Non-edge Dashing targets remain distinct from the Dashing edge targets promoted for at-edge source contexts.";
const dashingEdgeBoundaryNote =
  "Dashing edge targets stay within the named Dashing / Dash at-edge source context and frame window only.";
const dashToRunEdgeBoundaryNote =
  "Dash-to-run edge targets stay within the named Dashing / Dash to Run at-edge source context, frame window, tap-jump setting, and edge qualifier only.";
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

export function buildSourceBackedTargetExplanation(args: {
  preset: TargetRequirementPreset | TargetRequirementPresetViewModel;
  dataset?: IndexedDataset;
}): SourceBackedTargetExplanation {
  const normalized = normalizePreset(args.preset);
  const resolvedConstraints = normalized.hardConstraints.filter(
    isResolvedOutcomeConstraint
  );
  const sourceBacked = resolvedConstraints.length > 0;
  const sourceEntries =
    args.dataset === undefined
      ? getRequirementSemanticSources()
      : getRequirementSemanticSources({
          dataset: args.dataset
        });
  const sourceEntriesByRegistryId = new Map(
    sourceEntries.map((entry) => [entry.registryId, entry])
  );
  const sourceEntriesByMapVariant = new Map(
    sourceEntries.map((entry) => [entry.mapVariantId, entry])
  );
  const sourceReferences = buildSourceReferences({
    sourceReferences: normalized.sourceReferences,
    resolvedConstraints,
    sourceEntriesByRegistryId,
    sourceEntriesByMapVariant
  });
  const requiredSourceOutcomeLabels = uniqueStrings([
    ...sourceReferences.flatMap((reference) =>
      reference.sourceOutcomeLabel === undefined
        ? []
        : [reference.sourceOutcomeLabel]
    ),
    ...resolvedConstraints.map((constraint) => constraint.outcome_label)
  ]);
  const scopeLabels = uniqueStrings([
    ...sourceReferences.flatMap((reference) =>
      reference.scope === undefined ? [] : [reference.scope]
    ),
    ...resolvedConstraints.map((constraint) => inferScopeFromMapVariant(constraint.map_variant_id))
  ]);
  const groupId = sourceBacked
    ? classifySourceBackedTargetGroupForConstraints({
        presetId: normalized.id,
        mapVariantIds: resolvedConstraints.map(
          (constraint) => constraint.map_variant_id
        ),
        sourceReferences
      })
    : undefined;
  const familyNotes = buildFamilyNotes({
    groupId,
    requiredSourceOutcomeLabels,
    sourceReferences
  });
  const boundaryNotes = uniqueStrings([
    ...normalized.boundaryNotes,
    ...familyNotes
  ]);
  const authorityNotes = sourceBacked
    ? Object.freeze([
        promotedMembershipBoundaryNote,
        noStrongInputBoundaryNote,
        ...(sourceReferences.some((reference) => reference.ruleProvenance !== undefined)
          ? ["Special action selection uses owner-approved frame-one rules. Workbook paint supplies comparison evidence."]
          : [notStatefulBoundaryNote])
      ])
    : Object.freeze([]);

  return {
    targetId: normalized.id,
    targetLabel: normalized.label,
    targetShortLabel: normalized.shortLabel,
    targetDirectionKey: normalized.targetDirectionKey,
    targetDirectionLabel: formatDirectionLabel(normalized.targetDirectionKey),
    sourceBacked,
    ...(groupId === undefined ? {} : { groupId }),
    ...(groupId === undefined
      ? {}
      : {
          groupLabel: formatSourceBackedTargetGroupLabel(groupId)
        }),
    requiredSourceOutcomeLabels,
    scopeLabels,
    sourceReferences,
    authorityNotes,
    boundaryNotes,
    familyNotes
  };
}

function buildSourceReferences(args: {
  sourceReferences: readonly TargetRequirementPresetSourceReference[];
  resolvedConstraints: readonly Extract<
    SingleSlotHardConstraint,
    { kind: "resolved_outcome" }
  >[];
  sourceEntriesByRegistryId: ReadonlyMap<
    string,
    RequirementSemanticSourceRegistryEntry
  >;
  sourceEntriesByMapVariant: ReadonlyMap<
    string,
    RequirementSemanticSourceRegistryEntry
  >;
}): readonly SourceBackedTargetReference[] {
  const fromPresetReferences = args.sourceReferences.map((sourceReference) => {
    const sourceEntry = resolveSourceEntry({
      sourceReference,
      sourceEntriesByRegistryId: args.sourceEntriesByRegistryId,
      sourceEntriesByMapVariant: args.sourceEntriesByMapVariant
    });
    const mapVariantId = sourceReference.mapVariantId ?? sourceEntry?.mapVariantId;
    const scope =
      sourceEntry?.scope ??
      (mapVariantId === undefined
        ? undefined
        : inferScopeFromMapVariant(mapVariantId));
    const edgeContext =
      sourceReference.edgeContext ??
      sourceEntry?.edgeContext ??
      deriveSourceEdgeContext({
        mapVariantId,
        scope,
        context: sourceEntry?.context
      });
    const movementMetadata = resolveSourceMovementMetadata(sourceReference, sourceEntry);
    return {
      registryId: sourceReference.registryId ?? sourceEntry?.registryId,
      sourceId: sourceReference.sourceId ?? sourceEntry?.sourceId,
      mapVariantId,
      scope,
      sourceOutcomeLabel:
        sourceReference.sourceOutcomeLabel ?? sourceReference.sourceLabel,
      ...(sourceEntry?.ruleProvenance === undefined ? {} : { ruleProvenance: sourceEntry.ruleProvenance }),
      ...(edgeContext === undefined ? {} : { edgeContext }),
      ...movementMetadata
    } satisfies SourceBackedTargetReference;
  });
  const referencesByMapVariantAndOutcome = new Set(
    fromPresetReferences.map((reference) =>
      `${reference.mapVariantId ?? "none"}::${reference.sourceOutcomeLabel ?? "none"}`
    )
  );
  const derivedFromConstraints = args.resolvedConstraints.flatMap((constraint) => {
    const key = `${constraint.map_variant_id}::${constraint.outcome_label}`;
    if (referencesByMapVariantAndOutcome.has(key)) {
      return [];
    }

    const sourceEntry = args.sourceEntriesByMapVariant.get(constraint.map_variant_id);
    const edgeContext =
      sourceEntry?.edgeContext ??
      deriveSourceEdgeContext({
        mapVariantId: constraint.map_variant_id,
        scope: sourceEntry?.scope,
        context: sourceEntry?.context
      });
    const movementMetadata = resolveSourceMovementMetadata(undefined, sourceEntry);
    return [
      {
        registryId: sourceEntry?.registryId,
        sourceId: sourceEntry?.sourceId,
        mapVariantId: constraint.map_variant_id,
        scope:
          sourceEntry?.scope ??
          inferScopeFromMapVariant(constraint.map_variant_id),
        sourceOutcomeLabel: constraint.outcome_label,
        ...(sourceEntry?.ruleProvenance === undefined ? {} : { ruleProvenance: sourceEntry.ruleProvenance }),
        ...(edgeContext === undefined ? {} : { edgeContext }),
        ...movementMetadata
      } satisfies SourceBackedTargetReference
    ];
  });

  return Object.freeze([...fromPresetReferences, ...derivedFromConstraints]);
}

function resolveSourceEntry(args: {
  sourceReference: TargetRequirementPresetSourceReference;
  sourceEntriesByRegistryId: ReadonlyMap<
    string,
    RequirementSemanticSourceRegistryEntry
  >;
  sourceEntriesByMapVariant: ReadonlyMap<
    string,
    RequirementSemanticSourceRegistryEntry
  >;
}): RequirementSemanticSourceRegistryEntry | undefined {
  if (args.sourceReference.registryId !== undefined) {
    const byRegistryId = args.sourceEntriesByRegistryId.get(
      args.sourceReference.registryId
    );
    if (byRegistryId !== undefined) {
      return byRegistryId;
    }
  }

  if (args.sourceReference.mapVariantId !== undefined) {
    return args.sourceEntriesByMapVariant.get(args.sourceReference.mapVariantId);
  }

  return undefined;
}

function buildFamilyNotes(args: {
  groupId: SourceBackedTargetGroupId | undefined;
  requiredSourceOutcomeLabels: readonly string[];
  sourceReferences: readonly SourceBackedTargetReference[];
}): readonly string[] {
  if (args.groupId === undefined) {
    return Object.freeze([]);
  }

  const notes: string[] = [];
  if (args.groupId === "no-smash") {
    notes.push(`No-smash remains scoped to ${noSmashScopeLabel}.`);
    notes.push(noStrongInputBoundaryNote);
  }

  if (args.groupId === "grounded-attack") {
    notes.push(
      "Grounded attack targets are promoted final resolved outcome memberships over output_id."
    );
    notes.push(`No-smash remains scoped to ${noSmashScopeLabel}.`);
  }

  if (
    args.groupId === "walking-movement"
  ) {
    notes.push(walkingContextBoundaryNote);
    notes.push(walkingEdgeBoundaryNote);
    if (args.sourceReferences.some((reference) => reference.edgeContext === "AT_EDGE")) {
      notes.push("edge_context: AT_EDGE");
      notes.push(
        "Edge context is part of the source qualifier, not a separate movement state."
      );
    }
    notes.push(fusedWalkingBoundaryNote);
  }

  if (
    args.groupId === "standing-movement" &&
    args.sourceReferences.some((reference) => reference.edgeContext === "TEETER")
  ) {
    notes.push(...standingTeeterBoundaryNotes);
  }

  if (
    args.groupId === "running-movement"
  ) {
    notes.push(runningContextBoundaryNote);
    notes.push(runningTransitionBoundaryNote);
    if (args.sourceReferences.some((reference) => reference.edgeContext === "AT_EDGE")) {
      notes.push(runningEdgeBoundaryNote);
      notes.push("edge_context: AT_EDGE");
      notes.push(
        "Edge context is part of the source qualifier, not a separate movement state."
      );
    }
  }

  if (args.groupId === "dashing-movement") {
    const hasDashContext = args.sourceReferences.some(
      (reference) => reference.dashContext === "DASH"
    );
    const hasDashToRunContext = args.sourceReferences.some(
      (reference) => reference.dashContext === "DASH_TO_RUN"
    );
    const hasDashingEdgeContext = args.sourceReferences.some(
      (reference) =>
        reference.edgeContext === "AT_EDGE" && reference.dashContext !== "DASH_TO_RUN"
    );
    const hasDashToRunEdgeContext = args.sourceReferences.some(
      (reference) =>
        reference.edgeContext === "AT_EDGE" && reference.dashContext === "DASH_TO_RUN"
    );

    if (hasDashContext) {
      notes.push(dashingContextBoundaryNote);
      notes.push(dashingExcludedBoundaryNote);
    }
    if (hasDashToRunContext) {
      notes.push(dashToRunContextBoundaryNote);
      notes.push(dashToRunDistinctBoundaryNote);
      notes.push(dashToRunExcludedBoundaryNote);
    }
    if (hasDashingEdgeContext || hasDashToRunEdgeContext) {
      if (hasDashingEdgeContext) {
        notes.push(dashingEdgeBoundaryNote);
      }
      if (hasDashToRunEdgeContext) {
        notes.push(dashToRunEdgeBoundaryNote);
      }
      notes.push("edge_context: AT_EDGE");
      notes.push(
        "Edge context is part of the source qualifier, not a separate movement state."
      );
    } else {
      notes.push(dashingNonEdgeBoundaryNote);
    }
    if (hasDashContext) {
      notes.push("dash_context: DASH");
    }
    if (hasDashToRunContext) {
      notes.push("dash_context: DASH_TO_RUN");
    }
    for (const frameWindow of uniqueStrings(
      args.sourceReferences.flatMap((reference) =>
        reference.frameWindow === undefined ? [] : [reference.frameWindow]
      )
    )) {
      notes.push(`frame_window: ${frameWindow}`);
    }
    for (const tapJump of uniqueStrings(
      args.sourceReferences.flatMap((reference) =>
        reference.tapJump === undefined ? [] : [reference.tapJump]
      )
    )) {
      notes.push(`tap_jump: ${tapJump}`);
    }
  }

  if (args.groupId === "crouching-movement") {
    notes.push(crawlMaxSpeedBoundaryNote);
  }

  if (args.groupId === "aerial-movement") {
    notes.push(airborneInputBoundaryNote);
    if (
      args.sourceReferences.some(
        (reference) => reference.airContext === "RUN_OFF_FIRST_4F"
      )
    ) {
      notes.push(runOffBoundaryNote);
      notes.push("air_context: RUN_OFF_FIRST_4F");
    }
    notes.push(
      "Aerial movement target coverage here is not stateful or frame-specific semantics."
    );
  }

  return Object.freeze(notes);
}

function resolveSourceMovementMetadata(
  sourceReference: TargetRequirementPresetSourceReference | undefined,
  sourceEntry: RequirementSemanticSourceRegistryEntry | undefined
): Pick<SourceBackedTargetReference, "dashContext" | "airContext" | "frameWindow" | "tapJump"> {
  return {
    ...(sourceReference?.dashContext === undefined && sourceEntry?.dashContext === undefined
      ? {}
      : { dashContext: sourceReference?.dashContext ?? sourceEntry?.dashContext }),
    ...(sourceReference?.airContext === undefined && sourceEntry?.airContext === undefined
      ? {}
      : { airContext: sourceReference?.airContext ?? sourceEntry?.airContext }),
    ...(sourceReference?.frameWindow === undefined && sourceEntry?.frameWindow === undefined
      ? {}
      : { frameWindow: sourceReference?.frameWindow ?? sourceEntry?.frameWindow }),
    ...(sourceReference?.tapJump === undefined && sourceEntry?.tapJump === undefined
      ? {}
      : { tapJump: sourceReference?.tapJump ?? sourceEntry?.tapJump })
  };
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

function normalizePreset(
  preset: TargetRequirementPreset | TargetRequirementPresetViewModel
): {
  id: string;
  label: string;
  shortLabel: string;
  targetDirectionKey: DirectionKey;
  hardConstraints: readonly SingleSlotHardConstraint[];
  sourceReferences: readonly TargetRequirementPresetSourceReference[];
  boundaryNotes: readonly string[];
} {
  if ("queryPreview" in preset) {
    return {
      id: preset.id,
      label: preset.label,
      shortLabel: preset.shortLabel,
      targetDirectionKey: preset.queryPreview.target_direction_key,
      hardConstraints: preset.queryPreview.hard_constraints,
      sourceReferences: [],
      boundaryNotes: preset.boundaryNotes
    };
  }

  return {
    id: preset.id,
    label: preset.label,
    shortLabel: preset.shortLabel,
    targetDirectionKey: preset.targetDirectionKey,
    hardConstraints: preset.hardConstraints,
    sourceReferences: preset.sourceReferences,
    boundaryNotes: preset.boundaryNotes
  };
}

function isResolvedOutcomeConstraint(
  constraint: SingleSlotHardConstraint
): constraint is Extract<SingleSlotHardConstraint, { kind: "resolved_outcome" }> {
  return constraint.kind === "resolved_outcome";
}

function uniqueStrings(values: readonly string[]): readonly string[] {
  return Object.freeze(Array.from(new Set(values)));
}

function formatDirectionLabel(directionKey: DirectionKey): string {
  const labels: Record<number, string> = {
    1: "1 - Down left",
    2: "2 - Down",
    3: "3 - Down right",
    4: "4 - Left",
    5: "5 - Neutral",
    6: "6 - Right",
    7: "7 - Up left",
    8: "8 - Up",
    9: "9 - Up right"
  };

  return labels[directionKey] ?? String(directionKey);
}
