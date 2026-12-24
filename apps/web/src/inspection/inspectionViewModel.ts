import { evaluateSingleSlotCandidate } from "@senscope/solver";
import type { IndexedDataset } from "@senscope/dataset";
import {
  scalarMetricIds,
  type DirectionKey,
  type EffectiveOutput,
  type MapVariant,
  type Profile,
  type RawCoord,
  type ScalarMetricId,
  type SingleSlotCandidate,
  type SingleSlotConstraintResult,
  type SingleSlotObjectiveResult
} from "@senscope/domain";
import { formatDirectionLabel } from "../solver";
import {
  getEditableModifier,
  getHorizontalMirrorPair,
  getModifierRawCoord
} from "../profile";
import type { ViewerSelection } from "../viewer";
import type {
  AdvancedInspectionViewModel,
  CandidateComparisonViewModel,
  ComparisonItemViewModel,
  CoordinateFormatViewModel,
  CoordinateScalarMetricViewModel,
  EffectiveEquivalenceViewModel,
  InspectionContext,
  InspectionSelectionViewModel,
  ProfileAssignmentMatchViewModel,
  ProfileImpactViewModel,
  QueryFitConstraintRowViewModel,
  QueryFitObjectiveRowViewModel,
  QueryFitViewModel,
  SemanticOutcomeMatrixRowViewModel,
  SemanticOutcomeMatrixViewModel
} from "./types";

const emptyCoordinateFormats: CoordinateFormatViewModel = {
  rawAbsolute: "No selection",
  centerRelative: "No selection",
  centerRelativeNote: "Center-relative offsets are display/debug values only.",
  effective: "No selection",
  outputId: "No selection",
  angle: "No selection",
  radius: "No selection",
  angleSource: "Unavailable",
  radiusSource: "Unavailable",
  scalarMetrics: scalarMetricIds.map((metricId) => ({
    metricId,
    label: formatMetricLabel(metricId),
    value: "No selection",
    source: "Unavailable"
  }))
};

export function buildAdvancedInspectionViewModel(
  context: InspectionContext
): AdvancedInspectionViewModel {
  const resolved = resolveSelection(context.dataset, context.selection);

  return {
    selection: buildSelectionViewModel(resolved),
    coordinateFormats: buildCoordinateFormatViewModel(context.dataset, resolved),
    equivalence: buildEffectiveEquivalenceViewModel(context.dataset, resolved),
    semanticMatrix: buildSemanticOutcomeMatrixViewModel(context.dataset, resolved),
    queryFit: buildQueryFitViewModel(context, resolved),
    profileImpact: buildProfileImpactViewModel(context, resolved),
    comparison: buildCandidateComparisonViewModel(context, resolved)
  };
}

export function resolveSelection(
  dataset: IndexedDataset,
  selection: ViewerSelection | undefined
): ResolvedInspectionSelection {
  if (selection === undefined) {
    return {
      selection: undefined,
      rawCoord: undefined,
      outputId: undefined,
      effectiveOutput: undefined,
      rawSources: []
    };
  }

  const outputId =
    selection.kind === "raw"
      ? dataset.getOutputIdForRawCoord(selection.rawCoord)
      : selection.outputId;
  const effectiveOutput =
    outputId === undefined ? undefined : dataset.getEffectiveOutput(outputId);
  const rawSources =
    outputId === undefined ? [] : dataset.getRawSourcesForOutput(outputId);

  return {
    selection,
    rawCoord: selection.kind === "raw" ? selection.rawCoord : undefined,
    outputId,
    effectiveOutput,
    rawSources
  };
}

export type ResolvedInspectionSelection = {
  selection: ViewerSelection | undefined;
  rawCoord: RawCoord | undefined;
  outputId: string | undefined;
  effectiveOutput: EffectiveOutput | undefined;
  rawSources: readonly RawCoord[];
};

function buildSelectionViewModel(
  resolved: ResolvedInspectionSelection
): InspectionSelectionViewModel {
  if (resolved.selection === undefined) {
    return {
      status: "empty",
      title: "No coordinate selected",
      subtitle: "Hover or lock a raw coordinate or effective output."
    };
  }

  if (resolved.selection.kind === "raw") {
    return {
      status: "selected",
      selectionKind: "raw",
      title: `Raw ${formatRawCoord(resolved.selection.rawCoord)}`,
      subtitle:
        resolved.outputId === undefined
          ? "No dataset output_id/effective output mapping."
          : `Resolves to dataset output_id ${resolved.outputId}`,
      rawCoord: resolved.rawCoord,
      outputId: resolved.outputId,
      effectiveOutput: resolved.effectiveOutput
    };
  }

  return {
    status: "selected",
    selectionKind: "effective",
    title: `Dataset output_id ${resolved.selection.outputId}`,
    subtitle: `${formatInteger(resolved.rawSources.length)} raw source${
      resolved.rawSources.length === 1 ? "" : "s"
    } share this output_id`,
    rawCoord: undefined,
    outputId: resolved.outputId,
    effectiveOutput: resolved.effectiveOutput
  };
}

function buildCoordinateFormatViewModel(
  dataset: IndexedDataset,
  resolved: ResolvedInspectionSelection
): CoordinateFormatViewModel {
  if (resolved.selection === undefined) {
    return emptyCoordinateFormats;
  }

  const displayRawCoord = resolved.rawCoord ?? resolved.rawSources[0];
  const scalarMetrics =
    resolved.outputId === undefined
      ? buildEmptyScalarMetrics("Missing")
      : buildScalarMetrics(dataset, resolved.outputId);

  return {
    rawAbsolute:
      displayRawCoord === undefined
        ? "Choose a raw source"
        : formatRawCoord(displayRawCoord),
    centerRelative:
      displayRawCoord === undefined
        ? "Choose a raw source"
        : `dx=${displayRawCoord.raw_x - 128}, dy=${displayRawCoord.raw_y - 128}`,
    centerRelativeNote: "Center-relative offsets are display/debug values only.",
    effective:
      resolved.effectiveOutput === undefined
        ? "Missing"
        : `(${formatNumber(resolved.effectiveOutput.effective_x)}, ${formatNumber(
            resolved.effectiveOutput.effective_y
          )})`,
    outputId: resolved.outputId ?? "Missing",
    angle: formatNullableNumber(resolved.effectiveOutput?.angle_value),
    radius: formatNullableNumber(resolved.effectiveOutput?.radius_value),
    angleSource: resolved.effectiveOutput?.angle_source ?? "Unavailable",
    radiusSource: resolved.effectiveOutput?.radius_source ?? "Unavailable",
    scalarMetrics
  };
}

function buildEffectiveEquivalenceViewModel(
  dataset: IndexedDataset,
  resolved: ResolvedInspectionSelection
): EffectiveEquivalenceViewModel {
  if (resolved.outputId === undefined) {
    return {
      status: "missing",
      outputId: undefined,
      rawSourceCount: 0,
      rawSources: [],
      summary: "No output_id is available for this selection."
    };
  }

  const rawSources = dataset.getRawSourcesForOutput(resolved.outputId);

  return {
    status: "resolved",
    outputId: resolved.outputId,
    rawSourceCount: rawSources.length,
    rawSources,
    summary: `${formatInteger(rawSources.length)} raw source${
      rawSources.length === 1 ? "" : "s"
    } share this dataset output_id/effective output.`
  };
}

function buildSemanticOutcomeMatrixViewModel(
  dataset: IndexedDataset,
  resolved: ResolvedInspectionSelection
): SemanticOutcomeMatrixViewModel {
  return {
    rows: dataset.getMapVariants().map((mapVariant) =>
      buildSemanticOutcomeMatrixRow(dataset, resolved, mapVariant)
    )
  };
}

function buildSemanticOutcomeMatrixRow(
  dataset: IndexedDataset,
  resolved: ResolvedInspectionSelection,
  mapVariant: MapVariant
): SemanticOutcomeMatrixRowViewModel {
  const rawSources =
    resolved.rawCoord === undefined
      ? resolved.rawSources
      : [resolved.rawCoord];
  const outcomeLabels = Array.from(
    new Set(
      rawSources.flatMap((rawSource) => {
        const outcome = dataset.getResolvedOutcome(
          mapVariant.map_variant_id,
          rawSource
        );

        return outcome === undefined ? [] : [outcome];
      })
    )
  ).sort((left, right) => left.localeCompare(right));
  const status =
    outcomeLabels.length === 0
      ? "missing"
      : outcomeLabels.length === 1
        ? "resolved"
        : "mixed";

  return {
    mapVariantId: mapVariant.map_variant_id,
    mapLabel: mapVariant.label,
    mapContext: formatMapContext(mapVariant),
    status,
    outcomeLabels,
    outcomeColors: outcomeLabels.map(
      (outcomeLabel) =>
        dataset.getOutcomeColor(mapVariant.map_variant_id, outcomeLabel) ??
        "#6E746D"
    ),
    canFilterSingleOutcome: status === "resolved"
  };
}

function buildQueryFitViewModel(
  context: InspectionContext,
  resolved: ResolvedInspectionSelection
): QueryFitViewModel {
  const query = context.solverSnapshot.currentQuery;
  const result = context.solverSnapshot.currentResult;

  if (query === undefined || result === undefined) {
    return {
      status: "inactive",
      title: "No solver run",
      message: "Run a simplified preset or pro query to inspect selected-coordinate fit."
    };
  }

  const rawCoord = resolved.rawCoord ?? resolved.rawSources[0];

  if (rawCoord === undefined) {
    return {
      status: "needs_raw",
      title: "Choose a raw source",
      message:
        "Raw-specific solver constraints require selecting a raw coordinate from this effective output."
    };
  }

  const candidate = evaluateSingleSlotCandidate(query, context.dataset, rawCoord);
  const rank = result.candidates.findIndex((resultCandidate) =>
    rawCoordsEqual(resultCandidate.raw_coord, rawCoord)
  );

  return {
    status: "evaluated",
    title: candidate.feasible ? "Fits current query" : "Fails current query",
    subjectLabel:
      resolved.rawCoord === undefined
        ? `Representative raw ${formatRawCoord(rawCoord)}`
        : `Selected raw ${formatRawCoord(rawCoord)}`,
    rawCoord,
    feasible: candidate.feasible,
    outputId: candidate.output_id,
    rank: rank < 0 ? undefined : rank + 1,
    activeMatch:
      context.solverSnapshot.activeCandidate !== undefined &&
      rawCoordsEqual(context.solverSnapshot.activeCandidate.raw_coord, rawCoord),
    totalScore: formatNumber(candidate.total_score),
    hardConstraintRows: candidate.hard_constraint_results.map(formatConstraintRow),
    objectiveRows: candidate.objective_results.map(formatObjectiveRow),
    notes: candidate.notes
  };
}

function buildProfileImpactViewModel(
  context: InspectionContext,
  resolved: ResolvedInspectionSelection
): ProfileImpactViewModel {
  const selectedRawCoord = resolved.rawCoord ?? resolved.rawSources[0];
  const activeModifier = getEditableModifier(context.profile, context.activeModifierId);
  const selectedDirectionAssignment = buildProfileDirectionComparisonItem(
    context,
    context.selectedDirectionKey
  );
  const pairDirectionKey = getHorizontalMirrorPair(context.selectedDirectionKey);
  const pairAssignment =
    pairDirectionKey === undefined
      ? undefined
      : buildProfileDirectionComparisonItem(context, pairDirectionKey);
  const assignmentMatches =
    selectedRawCoord === undefined
      ? []
      : findProfileAssignmentMatches(context.profile, selectedRawCoord);
  const selectedDirectionRawCoord = getProfileRawCoord(
    context.profile,
    context.activeModifierId,
    context.selectedDirectionKey
  );
  const selectedDirectionOutputId =
    selectedDirectionRawCoord === undefined
      ? undefined
      : context.dataset.getOutputIdForRawCoord(selectedDirectionRawCoord);
  const sameOutputAsSelectedDirection =
    selectedDirectionOutputId === undefined || resolved.outputId === undefined
      ? undefined
      : selectedDirectionOutputId === resolved.outputId;
  const selectedMapOutcomeSame = compareSelectedMapOutcome({
    context,
    left: selectedRawCoord,
    right: selectedDirectionRawCoord
  });

  return {
    selectedDirectionLabel: `${activeModifier.label} / ${formatDirectionLabel(
      context.selectedDirectionKey
    )}`,
    activeModifierLabel: activeModifier.label,
    selectedDirectionAssignment,
    assignmentMatches,
    wouldReplaceSelectedDirection:
      selectedRawCoord !== undefined && selectedDirectionRawCoord !== undefined,
    sameOutputAsSelectedDirection,
    sameSelectedMapOutcomeAsSelectedDirection: selectedMapOutcomeSame,
    pairLabel:
      pairDirectionKey === undefined
        ? "Neutral has no pair"
        : formatDirectionLabel(pairDirectionKey),
    pairAssignment,
    pairState:
      pairDirectionKey === undefined
        ? "Neutral-only direction"
        : pairAssignment === undefined
          ? "Pair unassigned"
          : "Pair assigned",
    message:
      selectedRawCoord === undefined
        ? "Choose a raw coordinate before saving or replacing a profile direction."
        : selectedDirectionRawCoord === undefined
          ? `Saving would assign ${activeModifier.label} / ${formatDirectionLabel(
              context.selectedDirectionKey
            )}.`
          : rawCoordsEqual(selectedRawCoord, selectedDirectionRawCoord)
            ? "Selected raw coordinate already matches the selected direction."
            : `Saving would replace ${activeModifier.label} / ${formatDirectionLabel(
                context.selectedDirectionKey
              )}.`
  };
}

function buildCandidateComparisonViewModel(
  context: InspectionContext,
  resolved: ResolvedInspectionSelection
): CandidateComparisonViewModel {
  const selectedRawCoord = resolved.rawCoord ?? resolved.rawSources[0];
  const selectedItem =
    selectedRawCoord === undefined
      ? undefined
      : buildRawComparisonItem({
          context,
          id: "selection",
          label:
            resolved.rawCoord === undefined
              ? "Representative raw source"
              : "Selected coordinate",
          rawCoord: selectedRawCoord
        });
  const activeCandidate = context.solverSnapshot.activeCandidate;
  const activeCandidateItem =
    activeCandidate === undefined
      ? undefined
      : buildCandidateComparisonItem(context, activeCandidate, "active-candidate");
  const profileItem = buildProfileDirectionComparisonItem(
    context,
    context.selectedDirectionKey
  );
  const items = [selectedItem, activeCandidateItem, profileItem].filter(
    (item): item is ComparisonItemViewModel => item !== undefined
  );

  return {
    items,
    flags: buildComparisonFlags({
      context,
      selectedRawCoord,
      activeCandidate,
      profileRawCoord: getProfileRawCoord(
        context.profile,
        context.activeModifierId,
        context.selectedDirectionKey
      )
    })
  };
}

function buildCandidateComparisonItem(
  context: InspectionContext,
  candidate: SingleSlotCandidate,
  id: string
): ComparisonItemViewModel {
  const rank = context.solverSnapshot.currentResult?.candidates.findIndex(
    (resultCandidate) => rawCoordsEqual(resultCandidate.raw_coord, candidate.raw_coord)
  );

  return buildRawComparisonItem({
    context,
    id,
    label: "Active candidate",
    rawCoord: candidate.raw_coord,
    rank: rank === undefined || rank < 0 ? undefined : rank + 1,
    score: candidate.total_score
  });
}

function buildProfileDirectionComparisonItem(
  context: InspectionContext,
  directionKey: DirectionKey
): ComparisonItemViewModel | undefined {
  const modifier = getEditableModifier(context.profile, context.activeModifierId);
  const rawCoord = getProfileRawCoord(
    context.profile,
    context.activeModifierId,
    directionKey
  );

  if (rawCoord === undefined) {
    return undefined;
  }

  return buildRawComparisonItem({
    context,
    id: `profile-${modifier.modifier_id}-${directionKey}`,
    label: `Profile ${modifier.label} / ${formatDirectionLabel(directionKey)}`,
    rawCoord
  });
}

function buildRawComparisonItem({
  context,
  id,
  label,
  rank,
  rawCoord,
  score
}: {
  context: InspectionContext;
  id: string;
  label: string;
  rawCoord: RawCoord;
  rank?: number | undefined;
  score?: number | undefined;
}): ComparisonItemViewModel {
  const outputId = context.dataset.getOutputIdForRawCoord(rawCoord);
  const effectiveOutput =
    outputId === undefined ? undefined : context.dataset.getEffectiveOutput(outputId);

  return {
    id,
    label,
    rawCoord,
    rawCoordLabel: formatRawCoord(rawCoord),
    outputId: outputId ?? "Missing",
    effective:
      effectiveOutput === undefined
        ? "Missing"
        : `(${formatNumber(effectiveOutput.effective_x)}, ${formatNumber(
            effectiveOutput.effective_y
          )})`,
    angle: formatNullableNumber(effectiveOutput?.angle_value),
    radius: formatNullableNumber(effectiveOutput?.radius_value),
    scalarMetrics:
      outputId === undefined
        ? buildEmptyScalarMetrics("Missing")
        : buildScalarMetrics(context.dataset, outputId),
    selectedMapOutcome: formatSelectedMapOutcome(context, rawCoord),
    solverRank: rank,
    solverScore: score === undefined ? undefined : formatNumber(score)
  };
}

function buildComparisonFlags({
  activeCandidate,
  context,
  profileRawCoord,
  selectedRawCoord
}: {
  context: InspectionContext;
  selectedRawCoord: RawCoord | undefined;
  activeCandidate: SingleSlotCandidate | undefined;
  profileRawCoord: RawCoord | undefined;
}): readonly string[] {
  const flags: string[] = [];

  addPairFlags(flags, context, selectedRawCoord, activeCandidate?.raw_coord, "candidate");
  addPairFlags(flags, context, selectedRawCoord, profileRawCoord, "profile assignment");

  if (
    selectedRawCoord !== undefined &&
    profileRawCoord !== undefined &&
    !rawCoordsEqual(selectedRawCoord, profileRawCoord)
  ) {
    flags.push("Candidate would replace selected direction");
  }

  const selectedMap = context.semanticOverlay.mapVariantId;
  if (
    selectedMap !== undefined &&
    selectedRawCoord !== undefined &&
    profileRawCoord !== undefined
  ) {
    const selectedOutcome = context.dataset.getResolvedOutcome(
      selectedMap,
      selectedRawCoord
    );
    const profileOutcome = context.dataset.getResolvedOutcome(
      selectedMap,
      profileRawCoord
    );
    if (
      selectedOutcome !== undefined &&
      profileOutcome !== undefined &&
      selectedOutcome !== profileOutcome
    ) {
      flags.push("Different semantic outcome in selected map");
    }
  }

  return Array.from(new Set(flags));
}

function addPairFlags(
  flags: string[],
  context: InspectionContext,
  left: RawCoord | undefined,
  right: RawCoord | undefined,
  rightLabel: string
): void {
  if (left === undefined || right === undefined) {
    return;
  }

  const leftOutputId = context.dataset.getOutputIdForRawCoord(left);
  const rightOutputId = context.dataset.getOutputIdForRawCoord(right);

  if (rawCoordsEqual(left, right)) {
    flags.push(`Same raw coordinate as ${rightLabel}`);
  } else if (
    leftOutputId !== undefined &&
    rightOutputId !== undefined &&
    leftOutputId === rightOutputId
  ) {
    flags.push(`Different raw, same effective output as ${rightLabel}`);
  } else {
    flags.push(`Different effective output from ${rightLabel}`);
  }
}

function buildScalarMetrics(
  dataset: IndexedDataset,
  outputId: string
): readonly CoordinateScalarMetricViewModel[] {
  return scalarMetricIds.map((metricId) => {
    const metric = dataset.getScalarMetric(outputId, metricId);

    return {
      metricId,
      label: formatMetricLabel(metricId),
      value:
        metric?.value === undefined || metric.value === null
          ? "Missing"
          : formatNumber(metric.value),
      source: metric?.source ?? "Unavailable"
    };
  });
}

function buildEmptyScalarMetrics(
  value: string
): readonly CoordinateScalarMetricViewModel[] {
  return scalarMetricIds.map((metricId) => ({
    metricId,
    label: formatMetricLabel(metricId),
    value,
    source: "Unavailable"
  }));
}

function findProfileAssignmentMatches(
  profile: Profile,
  rawCoord: RawCoord
): readonly ProfileAssignmentMatchViewModel[] {
  return profile.modifiers.flatMap((modifier) =>
    Object.entries(modifier.outputs_by_direction).flatMap(
      ([directionOutputKey, assignedRawCoord]) => {
        if (
          assignedRawCoord === undefined ||
          !rawCoordsEqual(rawCoord, assignedRawCoord)
        ) {
          return [];
        }

        const directionKey = Number(directionOutputKey) as DirectionKey;

        return [
          {
            modifierId: modifier.modifier_id,
            modifierLabel: modifier.label,
            directionKey,
            directionLabel: formatDirectionLabel(directionKey),
            rawCoord: assignedRawCoord
          }
        ];
      }
    )
  );
}

function getProfileRawCoord(
  profile: Profile,
  modifierId: string,
  directionKey: DirectionKey
): RawCoord | undefined {
  return getModifierRawCoord(profile, modifierId, directionKey);
}

function compareSelectedMapOutcome({
  context,
  left,
  right
}: {
  context: InspectionContext;
  left: RawCoord | undefined;
  right: RawCoord | undefined;
}): boolean | undefined {
  const mapVariantId = context.semanticOverlay.mapVariantId;
  if (mapVariantId === undefined || left === undefined || right === undefined) {
    return undefined;
  }

  const leftOutcome = context.dataset.getResolvedOutcome(mapVariantId, left);
  const rightOutcome = context.dataset.getResolvedOutcome(mapVariantId, right);

  return leftOutcome === undefined || rightOutcome === undefined
    ? undefined
    : leftOutcome === rightOutcome;
}

function formatSelectedMapOutcome(
  context: InspectionContext,
  rawCoord: RawCoord
): string {
  const mapVariantId = context.semanticOverlay.mapVariantId;

  if (mapVariantId === undefined) {
    return "No selected map";
  }

  return context.dataset.getResolvedOutcome(mapVariantId, rawCoord) ?? "Missing";
}

function formatConstraintRow(
  result: SingleSlotConstraintResult
): QueryFitConstraintRowViewModel {
  return {
    id: result.constraint_id,
    label: result.constraint_id,
    kind: result.kind,
    satisfied: result.satisfied,
    value: formatUnknownValue(result.value),
    note: result.note
  };
}

function formatObjectiveRow(
  result: SingleSlotObjectiveResult
): QueryFitObjectiveRowViewModel {
  return {
    id: result.objective_id,
    label: result.objective_id,
    goal: result.goal,
    value:
      result.value === undefined || result.value === null
        ? "Missing"
        : formatNumber(result.value),
    score: formatNumber(result.score),
    weight: formatNumber(result.weight),
    note: result.note
  };
}

function formatUnknownValue(value: unknown): string {
  if (value === undefined) {
    return "Unavailable";
  }

  if (value === null) {
    return "Missing";
  }

  if (typeof value === "number") {
    return formatNumber(value);
  }

  if (typeof value === "string") {
    return value;
  }

  if (isRawCoord(value)) {
    return formatRawCoord(value);
  }

  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, entryValue]) => `${formatObjectKey(key)}: ${formatUnknownValue(entryValue)}`)
      .join(", ");
  }

  return String(value);
}

function isRawCoord(value: unknown): value is RawCoord {
  return (
    typeof value === "object" &&
    value !== null &&
    "raw_x" in value &&
    "raw_y" in value
  );
}

function formatMapContext(mapVariant: MapVariant): string {
  const contextParts = Object.entries(mapVariant.context)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${formatObjectKey(key)}: ${String(value)}`);

  return [mapVariant.map_family_id, ...contextParts].join(" / ");
}

export function formatMetricLabel(metricId: ScalarMetricId): string {
  return metricId
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatObjectKey(key: string): string {
  return key.replaceAll("_", " ");
}

function rawCoordsEqual(left: RawCoord, right: RawCoord): boolean {
  return left.raw_x === right.raw_x && left.raw_y === right.raw_y;
}

function formatRawCoord(rawCoord: RawCoord): string {
  return `(${rawCoord.raw_x}, ${rawCoord.raw_y})`;
}

function formatNullableNumber(value: number | null | undefined): string {
  return value === undefined || value === null ? "Missing" : formatNumber(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 3
  }).format(value);
}

function formatInteger(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0
  }).format(value);
}
