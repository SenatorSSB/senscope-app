import type { IndexedDataset } from "@senscope/dataset";
import type {
  CompiledSemanticMembership,
  CompiledSemanticSource
} from "@senscope/domain";
import { NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID } from "./requirementSemanticSourceRegistry";

export type MovementSourceState =
  | "Standing"
  | "Walking"
  | "Crouching"
  | "Running"
  | "Dashing"
  | "Airborne";

export type MovementEdgeContext = "AT_EDGE" | "TEETER";
export type MovementDashContext = "DASH" | "DASH_TO_RUN";
export type MovementAirContext = "RUN_OFF_FIRST_4F";
export type MovementFrameWindow =
  | "F2_TO_F6"
  | "F7_TO_RUN_TRANSITION_1"
  | "RUN_TRANSITION"
  | "F15"
  | "F16_ONWARD";
export type MovementTapJump = "ON" | "OFF" | "EITHER";

export const movementSourceStateOrder: readonly MovementSourceState[] = Object.freeze([
  "Standing",
  "Walking",
  "Crouching",
  "Running",
  "Dashing",
  "Airborne"
] as const);

export type MovementPromotedSource = {
  registryId: string;
  sourceId: string;
  sourceKind: "validated_resolved_outcome_membership";
  sourceState: MovementSourceState;
  mapVariantId: string;
  mapVariantLabel: string;
  mapVariantHeader: string;
  requirementLabel: string;
  scope: string;
  context: string;
  edgeContext?: MovementEdgeContext;
  dashContext?: MovementDashContext;
  airContext?: MovementAirContext;
  frameWindow?: MovementFrameWindow;
  tapJump?: MovementTapJump;
};

export type MovementOutcomeMembership = CompiledSemanticMembership & {
  registry_id: string;
  source_outcome_label: string;
};

export type MovementOutcomeMembershipEvaluationStatus =
  | "matched"
  | "not_matched"
  | "source_missing"
  | "membership_missing"
  | "output_unknown";

export type MovementOutcomeMembershipEvaluation = {
  satisfied: boolean;
  status: MovementOutcomeMembershipEvaluationStatus;
};

export function listPromotedMovementSources(
  dataset: IndexedDataset
): readonly MovementPromotedSource[] {
  const sources = resolveSemanticSources(dataset)
    .filter(isPromotedMovementSemanticSource)
    .flatMap((source) => {
      const sourceState = deriveMovementSourceState({
        mapVariantId: source.map_variant_id,
        scope: source.scope
      });
      if (sourceState === undefined) {
        return [];
      }
      const edgeContext = deriveMovementEdgeContext({
        mapVariantId: source.map_variant_id,
        scope: source.scope,
        context: source.context
      });
      const movementMetadata = getCompiledSourceMovementMetadata(source);

      return [
        {
          registryId: source.registry_id,
          sourceId: source.source_id,
          sourceKind: source.source_kind,
          sourceState,
          mapVariantId: source.map_variant_id,
          mapVariantLabel: source.map_variant_label,
          mapVariantHeader: source.map_variant_header,
          requirementLabel: source.requirement_label,
          scope: source.scope,
          context: source.context,
          ...(edgeContext === undefined ? {} : { edgeContext }),
          ...movementMetadata
        } as const satisfies MovementPromotedSource
      ];
    })
    .sort((left, right) => {
      const stateOrdering =
        getMovementSourceStateSortOrder(left.sourceState) -
        getMovementSourceStateSortOrder(right.sourceState);
      return stateOrdering !== 0
        ? stateOrdering
        : left.registryId.localeCompare(right.registryId);
    });

  return Object.freeze(sources);
}

export function listPromotedMovementSourcesByState(
  dataset: IndexedDataset
): ReadonlyMap<MovementSourceState, readonly MovementPromotedSource[]> {
  const groups = new Map<MovementSourceState, MovementPromotedSource[]>();

  for (const source of listPromotedMovementSources(dataset)) {
    const stateGroup = groups.get(source.sourceState) ?? [];
    stateGroup.push(source);
    groups.set(source.sourceState, stateGroup);
  }

  return new Map(
    [...groups.entries()].map(([sourceState, sources]) => [
      sourceState,
      Object.freeze([...sources])
    ])
  );
}

export function getMovementOutcomeMemberships(
  dataset: IndexedDataset,
  registryId: string
): readonly MovementOutcomeMembership[] {
  const source = getPromotedMovementSource(dataset, registryId);
  if (source === undefined) {
    return [];
  }

  const memberships = resolveSemanticMembershipsByRegistryId(dataset, registryId)
    .filter((membership): membership is MovementOutcomeMembership => {
      return (
        membership.registry_id === registryId &&
        membership.source_id === source.sourceId &&
        typeof membership.source_outcome_label === "string" &&
        membership.source_outcome_label.length > 0
      );
    })
    .sort((left, right) => {
      const labelOrdering = left.source_outcome_label.localeCompare(
        right.source_outcome_label
      );
      return labelOrdering !== 0
        ? labelOrdering
        : left.membership_id.localeCompare(right.membership_id);
    });

  return Object.freeze([...memberships]);
}

export function getMovementOutcomeMembership(
  dataset: IndexedDataset,
  registryId: string,
  sourceOutcomeLabel: string
): MovementOutcomeMembership | undefined {
  return getMovementOutcomeMemberships(dataset, registryId).find(
    (membership) => membership.source_outcome_label === sourceOutcomeLabel
  );
}

export function getPromotedMovementSource(
  dataset: IndexedDataset,
  registryId: string
): MovementPromotedSource | undefined {
  const listed = listPromotedMovementSources(dataset).find(
    (source) => source.registryId === registryId
  );
  if (listed !== undefined) {
    return listed;
  }

  const source =
    typeof dataset.getSemanticSourceByRegistryId === "function"
      ? dataset.getSemanticSourceByRegistryId(registryId)
      : undefined;
  if (source === undefined || !isPromotedMovementSemanticSource(source)) {
    return undefined;
  }

  const sourceState = deriveMovementSourceState({
    mapVariantId: source.map_variant_id,
    scope: source.scope
  });
  if (sourceState === undefined) {
    return undefined;
  }
  const edgeContext = deriveMovementEdgeContext({
    mapVariantId: source.map_variant_id,
    scope: source.scope,
    context: source.context
  });
  const movementMetadata = getCompiledSourceMovementMetadata(source);

  return {
    registryId: source.registry_id,
    sourceId: source.source_id,
    sourceKind: source.source_kind,
    sourceState,
    mapVariantId: source.map_variant_id,
    mapVariantLabel: source.map_variant_label,
    mapVariantHeader: source.map_variant_header,
    requirementLabel: source.requirement_label,
    scope: source.scope,
    context: source.context,
    ...(edgeContext === undefined ? {} : { edgeContext }),
    ...movementMetadata
  };
}

export function evaluateMovementOutcomeMembershipForOutputId(args: {
  dataset: IndexedDataset;
  registryId: string;
  sourceOutcomeLabel: string;
  outputId: string;
}): MovementOutcomeMembershipEvaluation {
  if (!isKnownOutputId(args.dataset, args.outputId)) {
    return { satisfied: false, status: "output_unknown" };
  }

  if (
    getPromotedMovementSource(args.dataset, args.registryId) === undefined
  ) {
    return { satisfied: false, status: "source_missing" };
  }

  const membership = getMovementOutcomeMembership(
    args.dataset,
    args.registryId,
    args.sourceOutcomeLabel
  );
  if (membership === undefined) {
    return { satisfied: false, status: "membership_missing" };
  }

  const matched = membership.output_ids.includes(args.outputId);
  return {
    satisfied: matched,
    status: matched ? "matched" : "not_matched"
  };
}

export function getMovementSourceSpecifier(
  dataset: IndexedDataset,
  registryId: string
): { registryId: string; mapVariantId: string } | undefined {
  const source = getPromotedMovementSource(dataset, registryId);

  return source === undefined
    ? undefined
    : {
        registryId: source.registryId,
        mapVariantId: source.mapVariantId
      };
}

function isPromotedMovementSemanticSource(
  source: CompiledSemanticSource
): source is CompiledSemanticSource & {
  source_kind: "validated_resolved_outcome_membership";
} {
  return (
    source.source_kind === "validated_resolved_outcome_membership" &&
    source.registry_id !== NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID &&
    (source.map_variant_id.startsWith("grounded_movements.") ||
      source.map_variant_id.startsWith("aerial_movements."))
  );
}

export function deriveMovementSourceState(args: {
  mapVariantId?: string | undefined;
  scope?: string | undefined;
}): MovementSourceState | undefined {
  const mapVariantId = args.mapVariantId ?? "";
  const scope = args.scope ?? "";

  if (
    mapVariantId.startsWith("grounded_movements.standing.") ||
    scope.includes(" / Standing / ")
  ) {
    return "Standing";
  }

  if (
    mapVariantId.startsWith("grounded_movements.walking.") ||
    scope.includes(" / Walking / ")
  ) {
    return "Walking";
  }

  if (
    mapVariantId.startsWith("grounded_movements.crouching.") ||
    scope.includes(" / Crouching / ")
  ) {
    return "Crouching";
  }

  if (
    mapVariantId.startsWith("grounded_movements.running.") ||
    scope.includes(" / Running / ")
  ) {
    return "Running";
  }

  if (
    mapVariantId.startsWith("grounded_movements.dashing.") ||
    scope.includes(" / Dashing / ")
  ) {
    return "Dashing";
  }

  if (
    mapVariantId.startsWith("aerial_movements.") ||
    scope.includes("Aerial Movements / ")
  ) {
    return "Airborne";
  }

  return undefined;
}

export function getMovementSourceStateSortOrder(
  sourceState: MovementSourceState | undefined
): number {
  const index = sourceState === undefined
    ? -1
    : movementSourceStateOrder.indexOf(sourceState);

  return index === -1 ? movementSourceStateOrder.length : index;
}

export function deriveMovementEdgeContext(args: {
  mapVariantId?: string | undefined;
  scope?: string | undefined;
  context?: string | undefined;
}): MovementEdgeContext | undefined {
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

function getCompiledSourceMovementMetadata(
  source: CompiledSemanticSource
): Pick<MovementPromotedSource, "dashContext" | "airContext" | "frameWindow" | "tapJump"> {
  return {
    ...(source.dash_context === undefined ? {} : { dashContext: source.dash_context }),
    ...(source.air_context === undefined ? {} : { airContext: source.air_context }),
    ...(source.frame_window === undefined ? {} : { frameWindow: source.frame_window }),
    ...(source.tap_jump === undefined ? {} : { tapJump: source.tap_jump })
  };
}

function resolveSemanticSources(
  dataset: IndexedDataset
): readonly CompiledSemanticSource[] {
  const sources = (dataset as unknown as { semanticSources?: readonly CompiledSemanticSource[] })
    .semanticSources;

  return Array.isArray(sources) ? sources : [];
}

function resolveSemanticMembershipsByRegistryId(
  dataset: IndexedDataset,
  registryId: string
): readonly CompiledSemanticMembership[] {
  if (typeof dataset.getSemanticMembershipsByRegistryId === "function") {
    return dataset.getSemanticMembershipsByRegistryId(registryId);
  }

  const memberships = (
    dataset as unknown as { semanticMemberships?: readonly CompiledSemanticMembership[] }
  ).semanticMemberships;
  if (!Array.isArray(memberships)) {
    return [];
  }

  return memberships.filter((membership) => membership.registry_id === registryId);
}

function isKnownOutputId(dataset: IndexedDataset, outputId: string): boolean {
  if (typeof dataset.getEffectiveOutput === "function") {
    return dataset.getEffectiveOutput(outputId) !== undefined;
  }

  const effectiveOutputs = (
    dataset as unknown as { effectiveOutputs?: readonly { output_id: string }[] }
  ).effectiveOutputs;
  if (!Array.isArray(effectiveOutputs)) {
    return false;
  }

  return effectiveOutputs.some((output) => output.output_id === outputId);
}
