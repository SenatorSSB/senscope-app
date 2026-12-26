import type {
  AssignmentSemanticInspection,
  CompoundMovementPresetFitInspection
} from "../realization/semanticAssignmentInspection";

export type NoSmashAssignmentStatus =
  | "excluded"
  | "not_excluded"
  | "unavailable"
  | "unresolved_output_id";

export type MovementOutcomeContextStatus =
  | "matched"
  | "not_matched"
  | "unresolved_output_id"
  | "no_semantic_data"
  | "source_unavailable";

export type CompoundPresetFitStatus =
  | "fully_matched"
  | "partially_matched"
  | "not_matched"
  | "not_evaluable";

export type MovementOutcomeContextPresentation = {
  registryId: string;
  sourceState?: "Standing" | "Walking" | "Crouching" | "Running" | "Dashing" | "Airborne";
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
  mapVariantId: string;
  mapVariantLabel: string;
  status: MovementOutcomeContextStatus;
  membershipCount: number;
  matchedOutcomeLabels: readonly string[];
  matchedMembershipIds: readonly string[];
  reviewTrace: string;
  sourceBoundaryNote: string;
  explanation: string;
};

const missingDataDiagnosticCodes = new Set([
  "output_id_missing",
  "output_unknown",
  "source_missing",
  "membership_missing"
]);

const unknownSourceContextLabel = "Unknown source context";
const noSmashScopeLabel = "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK";
const movementNotStatefulNote =
  "Movement context review is source-backed output_id membership review only, not stateful/frame-specific movement logic.";
const crawlMaxSpeedNote =
  "Crawl max speed is a source outcome label, not manual proof or speed verification.";
const airborneInputNote =
  "Platform fallthrough and ledge avoidance depend on holding down. Fast fall also requires a quick downward input while falling.";
const runOffBoundaryNote =
  "Run Off First 4F stays within the Airborne source-backed map and does not model Dashing, Dash-to-run transition timing/history, generic stateful/frame-specific movement logic outside the named source context, ledge-grab behavior, or character-specific behavior. air_context: RUN_OFF_FIRST_4F is a source qualifier under Aerial movement, not a separate movement state.";
const walkingBoundaryNote =
  "Walking source maps describe final resolved outcomes within the named Walking context; they do not model entering Walking state. Walk / Turnaround is an approved Walking-only fused source outcome label for same-color source rows.";
const teeterBoundaryNote =
  "Teeter source maps describe final resolved outcomes within the named Standing Teeter source context; they do not model entering Teeter state, ledge-grab behavior, generic edge-state behavior, Dashing, or Dash-to-run. edge_context: TEETER is a source qualifier, not a separate movement state. Walk / Walk - Teeter / Turnaround is an approved Teeter-only fused label for same-color Standing source rows.";
const walkingEdgeBoundaryNote =
  "Walking edge source maps describe final resolved outcomes within the named Walking edge context; they do not model entering Walking state, ledge grab behavior, Teeter behavior, or generic edge-state behavior outside the named source context. edge_context: AT_EDGE is a source qualifier, not a separate movement state. Walk / Turnaround is an approved Walking-only fused source outcome label for same-color source rows.";
const runningBoundaryNote =
  "Running source maps describe final resolved outcomes within the Running context; they do not model entering Running state, dash-to-run transition, run-entry history, or frame-specific behavior.";
const runningEdgeBoundaryNote =
  "Running edge source maps describe final resolved outcomes within the Running / General (At The Edge) source context; they do not model ledge-grab behavior, entering Running state, dash-to-run transition/history, or generic edge-state behavior. edge_context: AT_EDGE is a source qualifier, not a separate movement state.";
const dashingBoundaryNote =
  "Dashing source maps describe final resolved outcomes within the named Dashing / Dash source context and frame window only; they do not model entering Dash state, generic Dash behavior across all frames, Dash-to-run transition behavior, run-entry history, ledge-grab behavior, generic edge-state behavior outside the named source context, or character-specific behavior.";
const dashingNonEdgeBoundaryNote =
  "Non-edge Dashing source maps remain distinct from the Dashing edge source maps promoted for at-edge contexts.";
const dashingEdgeBoundaryNote =
  "Dashing edge source maps describe final resolved outcomes within the named Dashing / Dash at-edge source context and frame window only; they do not model entering Dash state, generic Dash behavior across all frames, Dash-to-run transition behavior, run-entry history, ledge-grab behavior, generic edge-state behavior outside the named source context, or character-specific behavior. edge_context: AT_EDGE is a source qualifier, not a separate movement state.";
const dashToRunBoundaryNote =
  "Dash-to-run source maps describe final resolved outcomes within the named Dashing / Dash to Run source context, frame window, tap-jump setting, and edge qualifier only; they remain distinct from Dashing / Dash source maps and do not model generic Dashing, generic Running, entering Dash state, run-entry history, generic Dash-to-run behavior across all frames, ledge-grab behavior, generic edge-state behavior outside the named source context, C-stick behavior, Pro Controller behavior, or character-specific behavior.";
const dashToRunEdgeBoundaryNote =
  "Dash-to-run edge source maps describe final resolved outcomes within the named Dashing / Dash to Run at-edge source context, frame window, tap-jump setting, and edge qualifier only; edge_context: AT_EDGE is a source qualifier, not a separate movement state.";

export function classifyCompoundPresetFit(
  fit: CompoundMovementPresetFitInspection
): CompoundPresetFitStatus {
  if (fit.evaluatedRequirementCount === 0) {
    return "not_evaluable";
  }

  if (
    fit.diagnostics.some((diagnostic) =>
      missingDataDiagnosticCodes.has(diagnostic.code)
    )
  ) {
    return "not_evaluable";
  }

  if (fit.satisfied) {
    return "fully_matched";
  }

  if (fit.satisfiedRequirementCount > 0) {
    return "partially_matched";
  }

  return "not_matched";
}

export function getCompoundPresetFitStatusLabel(
  status: CompoundPresetFitStatus
): string {
  switch (status) {
    case "fully_matched":
      return "Fully matched";
    case "partially_matched":
      return "Partially matched";
    case "not_matched":
      return "Not matched";
    case "not_evaluable":
      return "Not evaluable";
  }
}

export function getNoSmashAssignmentStatus(
  inspection: AssignmentSemanticInspection
): NoSmashAssignmentStatus {
  if (inspection.outputId === undefined) {
    return "unresolved_output_id";
  }

  if (!inspection.noSmash.available) {
    return "unavailable";
  }

  return inspection.noSmash.excludedByNoSmash ? "excluded" : "not_excluded";
}

export function getNoSmashAssignmentStatusLabel(status: NoSmashAssignmentStatus): string {
  switch (status) {
    case "excluded":
      return "Excluded by no-smash";
    case "not_excluded":
      return "Not excluded by no-smash";
    case "unavailable":
      return "No-smash source data unavailable";
    case "unresolved_output_id":
      return "Unresolved output_id";
  }
}

export function buildNoSmashAssignmentExplanation(
  inspection: AssignmentSemanticInspection
): string {
  const raw = formatRawCoord(inspection.rawCoord);

  if (inspection.outputId === undefined) {
    return `${raw} -> output_id unresolved -> no-smash status cannot be evaluated.`;
  }

  const membershipChain =
    inspection.noSmash.membershipId === undefined
      ? "membership_id unavailable (source-backed no-smash lookup)"
      : `membership_id ${inspection.noSmash.membershipId}`;
  const contextLabel = inspection.noSmash.contextLabel ?? noSmashScopeLabel;

  if (!inspection.noSmash.available) {
    const diagnostic =
      inspection.noSmash.diagnostic ?? "source-backed no-smash lookup unavailable.";
    return `${raw} -> output_id ${inspection.outputId} -> ${membershipChain} (${contextLabel}) unavailable: ${diagnostic} No-smash excludes source-backed smash outcomes only; it is not no-strong-input.`;
  }

  const statusText = inspection.noSmash.excludedByNoSmash
    ? "excluded by no-smash"
    : "not excluded by no-smash";
  return `${raw} -> output_id ${inspection.outputId} -> ${membershipChain} (${contextLabel}) -> ${statusText}. No-smash excludes source-backed smash outcomes only; it is not no-strong-input.`;
}

export function buildMovementOutcomeContextPresentations(
  inspection: AssignmentSemanticInspection
): readonly MovementOutcomeContextPresentation[] {
  return inspection.movementOutcomes.map((movement) => {
    const mapVariantLabel = normalizeSourceContextLabel(movement.mapVariantLabel);
    const scopeLabel = inferMovementScopeLabel(movement.mapVariantId);
    const sourceStateLabel =
      movement.sourceState === undefined ? "Unknown source state" : movement.sourceState;
    const sourceBoundaryNote = buildMovementBoundaryNote({
      mapVariantId: movement.mapVariantId,
      outcomeLabels: movement.matchedOutcomeLabels,
      edgeContext: movement.edgeContext,
      airContext: movement.airContext
    });
    const edgeContextNote = buildEdgeContextNote(movement.edgeContext);
    const airContextNote = buildAirContextNote(movement.airContext);
    const sourceQualifierNote = `${edgeContextNote}${airContextNote}${movementNotStatefulNote}`;
    const movementMetadata = {
      ...(movement.dashContext === undefined ? {} : { dashContext: movement.dashContext }),
      ...(movement.airContext === undefined ? {} : { airContext: movement.airContext }),
      ...(movement.frameWindow === undefined ? {} : { frameWindow: movement.frameWindow }),
      ...(movement.tapJump === undefined ? {} : { tapJump: movement.tapJump })
    } satisfies Pick<
      MovementOutcomeContextPresentation,
      "dashContext" | "airContext" | "frameWindow" | "tapJump"
    >;

    if (inspection.outputId === undefined) {
      const reviewTrace = `${formatRawCoord(inspection.rawCoord)} -> output_id unresolved -> ${sourceStateLabel} / ${mapVariantLabel} (${scopeLabel}) membership match unavailable`;

      return {
        registryId: movement.registryId,
        sourceState: movement.sourceState,
        ...(movement.edgeContext === undefined
          ? {}
          : { edgeContext: movement.edgeContext }),
        ...movementMetadata,
        mapVariantId: movement.mapVariantId,
        mapVariantLabel,
        status: "unresolved_output_id",
        membershipCount: movement.membershipCount,
        matchedOutcomeLabels: movement.matchedOutcomeLabels,
        matchedMembershipIds: movement.matchedMembershipIds,
        reviewTrace,
        sourceBoundaryNote: sourceQualifierNote,
        explanation: `${reviewTrace}. ${sourceQualifierNote}`
      } satisfies MovementOutcomeContextPresentation;
    }

    if (movement.membershipCount === 0) {
      const reviewTrace = `${formatRawCoord(inspection.rawCoord)} -> output_id ${inspection.outputId} -> no source-backed memberships available for ${sourceStateLabel} / ${mapVariantLabel} (${scopeLabel})`;

      return {
        registryId: movement.registryId,
        sourceState: movement.sourceState,
        ...(movement.edgeContext === undefined
          ? {}
          : { edgeContext: movement.edgeContext }),
        ...movementMetadata,
        mapVariantId: movement.mapVariantId,
        mapVariantLabel,
        status: "no_semantic_data",
        membershipCount: movement.membershipCount,
        matchedOutcomeLabels: movement.matchedOutcomeLabels,
        matchedMembershipIds: movement.matchedMembershipIds,
        reviewTrace,
        sourceBoundaryNote: sourceQualifierNote,
        explanation: `${reviewTrace}. ${sourceQualifierNote}`
      } satisfies MovementOutcomeContextPresentation;
    }

    if (movement.matchedOutcomeLabels.length > 0) {
      const reviewTrace = `${formatRawCoord(inspection.rawCoord)} -> output_id ${inspection.outputId} -> ${sourceStateLabel} / ${mapVariantLabel} (${scopeLabel}) -> membership_id ${movement.matchedMembershipIds.join(", ")} -> included outcomes: ${movement.matchedOutcomeLabels.join(", ")}`;

      return {
        registryId: movement.registryId,
        sourceState: movement.sourceState,
        ...(movement.edgeContext === undefined
          ? {}
          : { edgeContext: movement.edgeContext }),
        ...movementMetadata,
        mapVariantId: movement.mapVariantId,
        mapVariantLabel,
        status: "matched",
        membershipCount: movement.membershipCount,
        matchedOutcomeLabels: movement.matchedOutcomeLabels,
        matchedMembershipIds: movement.matchedMembershipIds,
        reviewTrace,
        sourceBoundaryNote: `${sourceBoundaryNote} ${movementNotStatefulNote}`,
        explanation: `${reviewTrace}. ${sourceBoundaryNote} ${movementNotStatefulNote}`
      } satisfies MovementOutcomeContextPresentation;
    }

    const reviewTrace = `${formatRawCoord(inspection.rawCoord)} -> output_id ${inspection.outputId} -> no matched memberships in ${sourceStateLabel} / ${mapVariantLabel} (${scopeLabel})`;

    return {
      registryId: movement.registryId,
      sourceState: movement.sourceState,
      ...(movement.edgeContext === undefined
        ? {}
        : { edgeContext: movement.edgeContext }),
      ...movementMetadata,
      mapVariantId: movement.mapVariantId,
      mapVariantLabel,
      status: "not_matched",
      membershipCount: movement.membershipCount,
      matchedOutcomeLabels: movement.matchedOutcomeLabels,
      matchedMembershipIds: movement.matchedMembershipIds,
      reviewTrace,
      sourceBoundaryNote: sourceQualifierNote,
      explanation: `${reviewTrace}. ${sourceQualifierNote}`
    } satisfies MovementOutcomeContextPresentation;
  });
}

export function getMovementOutcomeContextStatusLabel(
  status: MovementOutcomeContextStatus
): string {
  switch (status) {
    case "matched":
      return "Matched";
    case "not_matched":
      return "Not matched";
    case "unresolved_output_id":
      return "Unresolved output_id";
    case "no_semantic_data":
      return "No semantic data";
    case "source_unavailable":
      return "Source unavailable";
  }
}

function formatRawCoord(rawCoord: { raw_x: number; raw_y: number }): string {
  return `raw (${rawCoord.raw_x}, ${rawCoord.raw_y})`;
}

function normalizeSourceContextLabel(value: unknown): string {
  if (typeof value !== "string") {
    return unknownSourceContextLabel;
  }

  const normalized = value.trim();
  return normalized.length > 0 ? normalized : unknownSourceContextLabel;
}

function buildMovementBoundaryNote(args: {
  mapVariantId: string;
  outcomeLabels: readonly string[];
  edgeContext?: "AT_EDGE" | "TEETER" | undefined;
  airContext?: "RUN_OFF_FIRST_4F" | undefined;
}): string {
  if (args.airContext === "RUN_OFF_FIRST_4F") {
    return args.outcomeLabels.includes("Platform fallthrough")
      ? `${runOffBoundaryNote} ${airborneInputNote}`
      : runOffBoundaryNote;
  }

  if (args.outcomeLabels.includes("Platform fallthrough")) {
    return airborneInputNote;
  }

  if (args.outcomeLabels.includes("Crawl max speed")) {
    return crawlMaxSpeedNote;
  }

  if (
    args.edgeContext === "TEETER" &&
    args.mapVariantId.startsWith("grounded_movements.standing.")
  ) {
    return teeterBoundaryNote;
  }

  if (
    args.edgeContext === "AT_EDGE" &&
    args.mapVariantId.startsWith("grounded_movements.walking.")
  ) {
    return walkingEdgeBoundaryNote;
  }

  if (
    args.edgeContext === "AT_EDGE" &&
    args.mapVariantId.startsWith("grounded_movements.running.")
  ) {
    return runningEdgeBoundaryNote;
  }

  if (
    args.edgeContext === "AT_EDGE" &&
    args.mapVariantId.startsWith("grounded_movements.dashing.dash.")
  ) {
    return dashingEdgeBoundaryNote;
  }

  if (
    args.edgeContext === "AT_EDGE" &&
    args.mapVariantId.startsWith("grounded_movements.dashing.dash_to_run.")
  ) {
    return `${dashToRunBoundaryNote} ${dashToRunEdgeBoundaryNote}`;
  }

  if (args.mapVariantId.startsWith("grounded_movements.walking.")) {
    return walkingBoundaryNote;
  }

  if (args.mapVariantId.startsWith("grounded_movements.running.")) {
    return runningBoundaryNote;
  }

  if (args.mapVariantId.startsWith("grounded_movements.dashing.dash.")) {
    return `${dashingBoundaryNote} ${dashingNonEdgeBoundaryNote}`;
  }

  if (args.mapVariantId.startsWith("grounded_movements.dashing.dash_to_run.")) {
    return dashToRunBoundaryNote;
  }

  return "Outcome labels are source-backed final resolved outcome memberships over output_id.";
}

function buildEdgeContextNote(edgeContext: "AT_EDGE" | "TEETER" | undefined): string {
  if (edgeContext === "AT_EDGE") {
    return "edge_context: AT_EDGE is a source qualifier, not a separate movement state. ";
  }

  return edgeContext === "TEETER"
    ? "edge_context: TEETER is a source qualifier, not a separate movement state. "
    : "";
}

function buildAirContextNote(airContext: "RUN_OFF_FIRST_4F" | undefined): string {
  return airContext === "RUN_OFF_FIRST_4F"
    ? "air_context: RUN_OFF_FIRST_4F is a source qualifier under Aerial movement, not a separate movement state. "
    : "";
}

function inferMovementScopeLabel(mapVariantId: string): string {
  if (mapVariantId.startsWith("grounded_movements.standing.")) {
    return "Grounded Movements / Standing / LEFT_STICK";
  }

  if (mapVariantId.startsWith("grounded_movements.walking.")) {
    if (mapVariantId.includes(".ground.at_edge.")) {
      return "Grounded Movements / Walking / Ground - At The Edge / LEFT_STICK";
    }

    if (mapVariantId.includes(".platform.at_edge.")) {
      return "Grounded Movements / Walking / Platform - At The Edge / LEFT_STICK";
    }

    return "Grounded Movements / Walking / LEFT_STICK";
  }

  if (mapVariantId.startsWith("grounded_movements.crouching.")) {
    return "Grounded Movements / Crouching / General / LEFT_STICK";
  }

  if (mapVariantId.startsWith("grounded_movements.running.")) {
    if (mapVariantId.includes(".general.at_edge.")) {
      return "Grounded Movements / Running / General (At The Edge) / LEFT_STICK";
    }

    return "Grounded Movements / Running / General / LEFT_STICK";
  }

  if (mapVariantId.startsWith("grounded_movements.dashing.dash.")) {
    if (mapVariantId.includes(".f15.at_edge.tap_jump_on")) {
      return "Grounded Movements / Dashing / Dash / F15 (At The Edge) / LEFT_STICK";
    }

    if (mapVariantId.includes(".f15.tap_jump_off")) {
      return "Grounded Movements / Dashing / Dash / F15 (No Tap Jump) / LEFT_STICK";
    }

    if (mapVariantId.includes(".f16_onward.at_edge.tap_jump_on")) {
      return "Grounded Movements / Dashing / Dash / F16 Onward (At The Edge) / LEFT_STICK";
    }

    if (mapVariantId.includes(".f16_onward.tap_jump_off")) {
      return "Grounded Movements / Dashing / Dash / F16 Onward (No Tap Jump) / LEFT_STICK";
    }

    if (mapVariantId.includes(".f15.tap_jump_on")) {
      return "Grounded Movements / Dashing / Dash / F15 / LEFT_STICK";
    }

    if (mapVariantId.includes(".f16_onward.tap_jump_on")) {
      return "Grounded Movements / Dashing / Dash / F16 Onward / LEFT_STICK";
    }
  }

  if (mapVariantId.startsWith("grounded_movements.dashing.dash_to_run.")) {
    if (mapVariantId.includes(".f2_to_f6.at_edge.tap_jump_on")) {
      return "Grounded Movements / Dashing / Dash to Run / F2 to F6 (At The Edge) / LEFT_STICK";
    }

    if (mapVariantId.includes(".f2_to_f6.tap_jump_off")) {
      return "Grounded Movements / Dashing / Dash to Run / F2 to F6 (No Tap Jump) / LEFT_STICK";
    }

    if (mapVariantId.includes(".f2_to_f6.tap_jump_on")) {
      return "Grounded Movements / Dashing / Dash to Run / F2 to F6 / LEFT_STICK";
    }

    if (mapVariantId.includes(".f7_to_run_transition_1.at_edge.tap_jump_on")) {
      return "Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1 (At The Edge) / LEFT_STICK";
    }

    if (mapVariantId.includes(".f7_to_run_transition_1.tap_jump_off")) {
      return "Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1 (No Tap Jump) / LEFT_STICK";
    }

    if (mapVariantId.includes(".f7_to_run_transition_1.tap_jump_on")) {
      return "Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1 / LEFT_STICK";
    }

    if (mapVariantId.includes(".run_transition.at_edge.tap_jump_on")) {
      return "Grounded Movements / Dashing / Dash to Run / Run Transition (At The Edge) / LEFT_STICK";
    }

    if (mapVariantId.includes(".run_transition.tap_jump_off")) {
      return "Grounded Movements / Dashing / Dash to Run / Run Transition (No Tap Jump) / LEFT_STICK";
    }

    if (mapVariantId.includes(".run_transition.tap_jump_on")) {
      return "Grounded Movements / Dashing / Dash to Run / Run Transition / LEFT_STICK";
    }
  }

  if (mapVariantId.startsWith("aerial_movements.")) {
    if (mapVariantId === "aerial_movements.airborne.run_off_first_4f") {
      return "Aerial Movements / Airborne / 3 - Run Off First 4F / LEFT_STICK";
    }

    return "Aerial Movements / General / LEFT_STICK";
  }

  return `${mapVariantId} / LEFT_STICK`;
}
