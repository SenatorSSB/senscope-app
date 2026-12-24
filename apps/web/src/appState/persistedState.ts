import type { IndexedDataset } from "@senscope/dataset";
import {
  directionKeySchema,
  profileSchema,
  type DirectionKey,
  type Profile
} from "@senscope/domain";
import {
  createDefaultProfile,
  ensureActiveModifierId,
  ensureProfileHasModifier
} from "../profile";
import {
  defaultOverlayLayerState,
  type SemanticOverlayState,
  type ViewerOverlayLayerState
} from "../viewer";
import type { SolverWorkflowMode } from "../solver";

export const persistedAppStateVersion = 1;
export const defaultSelectedDirectionKey: DirectionKey = 6;
export const defaultSemanticOverlayOpacity = 0.52;

export type PersistedAppStateV1 = {
  version: 1;
  dataset_id: string;
  profile: Profile;
  active_modifier_id: string;
  selected_direction_key: DirectionKey;
  workflow_mode: SolverWorkflowMode;
  overlay_layers: ViewerOverlayLayerState;
  semantic_overlay: SemanticOverlayState;
};

export type PersistedAppStateLoadResult = {
  state: PersistedAppStateV1;
  loadedFromStorage: boolean;
  repairs: readonly string[];
};

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function getPersistedAppStateStorageKey(datasetId: string): string {
  return `senscope:v1:${datasetId}:app-state`;
}

export function loadPersistedAppState(
  dataset: IndexedDataset,
  storage: StorageLike | undefined = getBrowserLocalStorage()
): PersistedAppStateLoadResult {
  const defaultState = buildDefaultPersistedAppState(dataset);

  if (storage === undefined) {
    return {
      state: defaultState,
      loadedFromStorage: false,
      repairs: ["localStorage is unavailable."]
    };
  }

  const rawState = safeGetItem(
    storage,
    getPersistedAppStateStorageKey(dataset.datasetId)
  );

  if (rawState === undefined || rawState === null) {
    return {
      state: defaultState,
      loadedFromStorage: false,
      repairs: []
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawState);
  } catch {
    return {
      state: defaultState,
      loadedFromStorage: false,
      repairs: ["Ignored malformed saved app state."]
    };
  }

  const repaired = repairPersistedAppState(dataset, parsed);

  return {
    state: repaired.state,
    loadedFromStorage: repaired.accepted,
    repairs: repaired.repairs
  };
}

export function savePersistedAppState(
  state: PersistedAppStateV1,
  storage: StorageLike | undefined = getBrowserLocalStorage()
): void {
  if (storage === undefined) {
    return;
  }

  try {
    storage.setItem(
      getPersistedAppStateStorageKey(state.dataset_id),
      JSON.stringify(state)
    );
  } catch {
    // Persistence is best-effort; the editing workflow must continue without it.
  }
}

export function clearPersistedAppState(
  datasetId: string,
  storage: StorageLike | undefined = getBrowserLocalStorage()
): void {
  if (storage === undefined) {
    return;
  }

  try {
    storage.removeItem(getPersistedAppStateStorageKey(datasetId));
  } catch {
    // Best-effort cleanup only.
  }
}

export function buildDefaultPersistedAppState(
  dataset: IndexedDataset
): PersistedAppStateV1 {
  const profile = createDefaultProfile(dataset.datasetId);

  return {
    version: persistedAppStateVersion,
    dataset_id: dataset.datasetId,
    profile,
    active_modifier_id: ensureActiveModifierId(profile, "modifier-1"),
    selected_direction_key: defaultSelectedDirectionKey,
    workflow_mode: "simplified",
    overlay_layers: defaultOverlayLayerState,
    semantic_overlay: buildDefaultSemanticOverlayState(dataset)
  };
}

export function buildPersistedAppState({
  activeModifierId,
  dataset,
  overlayLayers,
  profile,
  selectedDirectionKey,
  semanticOverlay,
  workflowMode
}: {
  dataset: IndexedDataset;
  profile: Profile;
  activeModifierId: string;
  selectedDirectionKey: DirectionKey;
  workflowMode: SolverWorkflowMode;
  overlayLayers: ViewerOverlayLayerState;
  semanticOverlay: SemanticOverlayState;
}): PersistedAppStateV1 {
  const repairedProfile = ensureProfileHasModifier(profile);
  const repairedActiveModifierId = ensureActiveModifierId(
    repairedProfile,
    activeModifierId
  );

  return {
    version: persistedAppStateVersion,
    dataset_id: dataset.datasetId,
    profile: repairedProfile,
    active_modifier_id: repairedActiveModifierId,
    selected_direction_key: directionKeySchema.safeParse(selectedDirectionKey).success
      ? selectedDirectionKey
      : defaultSelectedDirectionKey,
    workflow_mode: workflowMode === "pro" ? "pro" : "simplified",
    overlay_layers: repairOverlayLayerState(overlayLayers),
    semantic_overlay: repairSemanticOverlayState(dataset, semanticOverlay).state
  };
}

export function repairPersistedAppState(
  dataset: IndexedDataset,
  candidate: unknown
): {
  accepted: boolean;
  state: PersistedAppStateV1;
  repairs: readonly string[];
} {
  const defaultState = buildDefaultPersistedAppState(dataset);
  const repairs: string[] = [];

  if (!isRecord(candidate)) {
    return {
      accepted: false,
      state: defaultState,
      repairs: ["Ignored schema-invalid saved app state."]
    };
  }

  if (candidate.version !== persistedAppStateVersion) {
    return {
      accepted: false,
      state: defaultState,
      repairs: ["Ignored unsupported saved app state version."]
    };
  }

  if (candidate.dataset_id !== dataset.datasetId) {
    return {
      accepted: false,
      state: defaultState,
      repairs: ["Ignored saved app state for a different dataset."]
    };
  }

  const parsedProfile = profileSchema.safeParse(candidate.profile);
  if (!parsedProfile.success) {
    return {
      accepted: false,
      state: defaultState,
      repairs: ["Ignored saved app state with an invalid profile."]
    };
  }

  if (parsedProfile.data.dataset_id !== dataset.datasetId) {
    return {
      accepted: false,
      state: defaultState,
      repairs: ["Ignored saved profile for a different dataset."]
    };
  }

  const profile = ensureProfileHasModifier(parsedProfile.data);
  if (parsedProfile.data.modifiers.length === 0) {
    repairs.push("Repaired saved profile with no modifiers.");
  }

  const requestedActiveModifierId =
    typeof candidate.active_modifier_id === "string"
      ? candidate.active_modifier_id
      : defaultState.active_modifier_id;
  const activeModifierId = ensureActiveModifierId(profile, requestedActiveModifierId);
  if (activeModifierId !== requestedActiveModifierId) {
    repairs.push("Repaired stale active modifier.");
  }

  const selectedDirection = directionKeySchema.safeParse(
    candidate.selected_direction_key
  );
  const selectedDirectionKey = selectedDirection.success
    ? selectedDirection.data
    : defaultSelectedDirectionKey;
  if (!selectedDirection.success) {
    repairs.push("Repaired invalid selected direction.");
  }

  const workflowMode =
    candidate.workflow_mode === "pro" || candidate.workflow_mode === "simplified"
      ? candidate.workflow_mode
      : defaultState.workflow_mode;
  if (
    candidate.workflow_mode !== undefined &&
    candidate.workflow_mode !== "pro" &&
    candidate.workflow_mode !== "simplified"
  ) {
    repairs.push("Repaired invalid workflow mode.");
  }

  const overlayLayers = repairOverlayLayerState(candidate.overlay_layers);
  const semanticOverlayResult = repairSemanticOverlayState(
    dataset,
    candidate.semantic_overlay
  );
  repairs.push(...semanticOverlayResult.repairs);

  return {
    accepted: true,
    state: {
      version: persistedAppStateVersion,
      dataset_id: dataset.datasetId,
      profile,
      active_modifier_id: activeModifierId,
      selected_direction_key: selectedDirectionKey,
      workflow_mode: workflowMode,
      overlay_layers: overlayLayers,
      semantic_overlay: semanticOverlayResult.state
    },
    repairs
  };
}

export function buildDefaultSemanticOverlayState(
  dataset: IndexedDataset
): SemanticOverlayState {
  return {
    visible: true,
    mapVariantId: dataset.getMapVariants()[0]?.map_variant_id,
    includedOutcomeLabels: [],
    opacity: defaultSemanticOverlayOpacity
  };
}

export function repairSemanticOverlayState(
  dataset: IndexedDataset,
  candidate: unknown
): {
  state: SemanticOverlayState;
  repairs: readonly string[];
} {
  const defaultState = buildDefaultSemanticOverlayState(dataset);
  const repairs: string[] = [];

  if (!isRecord(candidate)) {
    return {
      state: defaultState,
      repairs:
        candidate === undefined
          ? []
          : ["Repaired invalid semantic overlay state."]
    };
  }

  const mapVariants = dataset.getMapVariants();
  const requestedMapVariantId =
    typeof candidate.mapVariantId === "string"
      ? candidate.mapVariantId
      : undefined;
  const mapVariantId =
    requestedMapVariantId !== undefined &&
    dataset.getMapVariant(requestedMapVariantId) !== undefined
      ? requestedMapVariantId
      : defaultState.mapVariantId;

  if (requestedMapVariantId !== undefined && requestedMapVariantId !== mapVariantId) {
    repairs.push("Repaired unavailable semantic map variant.");
  }

  const availableOutcomeLabels =
    mapVariantId === undefined ? [] : dataset.getOutcomeLabels(mapVariantId);
  const availableOutcomes = new Set(availableOutcomeLabels);
  const requestedOutcomeLabels = Array.isArray(candidate.includedOutcomeLabels)
    ? candidate.includedOutcomeLabels.filter(
        (label): label is string => typeof label === "string"
      )
    : [];
  const includedOutcomeLabels = requestedOutcomeLabels.filter((label) =>
    availableOutcomes.has(label)
  );

  if (includedOutcomeLabels.length !== requestedOutcomeLabels.length) {
    repairs.push("Repaired unavailable semantic outcome filters.");
  }

  const opacity =
    typeof candidate.opacity === "number" && Number.isFinite(candidate.opacity)
      ? clamp(candidate.opacity, 0.15, 0.85)
      : defaultState.opacity;

  if (typeof candidate.opacity === "number" && opacity !== candidate.opacity) {
    repairs.push("Clamped semantic overlay opacity.");
  }

  return {
    state: {
      visible:
        typeof candidate.visible === "boolean"
          ? candidate.visible
          : defaultState.visible,
      mapVariantId: mapVariants.length === 0 ? undefined : mapVariantId,
      includedOutcomeLabels,
      opacity
    },
    repairs
  };
}

export function repairOverlayLayerState(
  candidate: unknown
): ViewerOverlayLayerState {
  if (!isRecord(candidate)) {
    return defaultOverlayLayerState;
  }

  return {
    profileAssignments:
      typeof candidate.profileAssignments === "boolean"
        ? candidate.profileAssignments
        : defaultOverlayLayerState.profileAssignments,
    selectedDirection:
      typeof candidate.selectedDirection === "boolean"
        ? candidate.selectedDirection
        : defaultOverlayLayerState.selectedDirection,
    activeCandidate:
      typeof candidate.activeCandidate === "boolean"
        ? candidate.activeCandidate
        : defaultOverlayLayerState.activeCandidate,
    feasibleCandidates:
      typeof candidate.feasibleCandidates === "boolean"
        ? candidate.feasibleCandidates
        : defaultOverlayLayerState.feasibleCandidates
  };
}

function getBrowserLocalStorage(): StorageLike | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

function safeGetItem(storage: StorageLike, key: string): string | null | undefined {
  try {
    return storage.getItem(key);
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
