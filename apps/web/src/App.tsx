import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement
} from "react";
import type { IndexedDataset } from "@senscope/dataset";
import type { DirectionKey, Profile, RawCoord } from "@senscope/domain";
import { defaultLeftStickDataset } from "./dataset/defaultDataset";
import { DatasetProvenancePanel } from "./dataset/DatasetProvenancePanel";
import { loadDatasetFromUrls, type DatasetLoader } from "./dataset/loadDataset";
import {
  formatDirectionLabel,
  SingleSlotSolverPanel,
  type SolverRunState,
  type SolverOverlaySnapshot,
  type SolverWorkflowMode
} from "./solver";
import { ModifierEditorPanel } from "./profile/ModifierEditorPanel";
import { ModifierRevisionPanel } from "./modifierAssets/ModifierRevisionPanel";
import type {
  MaterialActionResult,
  MaterialActionControls,
  PendingMaterialAction
} from "./profile/materialAction";
import { ProfilePanel } from "./profile/ProfilePanel";
import {
  buildPersistedAppState,
  loadPersistedAppState,
  savePersistedAppState
} from "./appState";
import {
  clearProfileAssignment,
  clearProfileModifierAssignments,
  copyProfileAssignmentToPairedDirection,
  createDefaultProfile,
  createProfileModifier,
  deleteProfileModifier,
  duplicateProfileModifier,
  ensureActiveModifierId,
  getEditableModifier,
  hasProfileAssignment,
  mirrorProfileAssignmentToPairedDirection,
  removeProfileAssignment,
  renameProfileModifier,
  swapPairedProfileAssignments,
  upsertProfileAssignment
} from "./profile";
import { ProfileTargetSummary } from "./profile/ProfileTargetSummary";
import {
  EffectiveOutputCanvas,
  RawCoordinateCanvas,
  buildViewerOverlayData,
  deriveSelectedDetail,
  prepareRawSemanticOverlayRender,
  prepareViewerData,
  type RawSemanticOverlayRender,
  type SemanticOverlayState,
  type ViewerOverlayLayerState,
  type ViewerSelection
} from "./viewer";
import { InspectionPanel } from "./inspection";
import { useDatasetLoad, type DatasetLoadState, type DatasetShellProps } from "./dataset/useDatasetLoad";
import { SmashBoxEvaluationPanel } from "./controllerTargets";
import {
  buildStandingGroundedMovementOutcomeOverlay,
  buildStandingGroundedMovementOutcomeOverlayRender,
  buildManualSpecialResolverReport,
  buildTargetGeneratorDevReport,
  defaultScalarDerivedPresetId,
  getMovementOutcomeMemberships,
  movementSourceStateOrder,
  listPromotedMovementSources,
  ManualSpecialResolverReportPanel,
  manualSpecialResolverFixtureSeed,
  runManualSpecialResolverFixtureSmoke,
  TargetGeneratorReportPanel,
  type StandingGroundedMovementOutcomeOverlaySummary,
  type MovementPromotedSource
} from "./realization";
import "./styles.css";

const defaultMovementOutcomeOverlayOpacity = 0.58;

type MovementOutcomeOverlayState = {
  visible: boolean;
  registryId: string | undefined;
  sourceOutcomeLabel: string | undefined;
  opacity: number;
};

export { useDatasetLoad, type DatasetShellProps };

export function DatasetShell({
  active = true,
  datasetDescriptor = defaultLeftStickDataset,
  loadDataset
}: DatasetShellProps): ReactElement {
  const defaultLoader = useCallback<DatasetLoader>(
    async (descriptor = datasetDescriptor) => loadDatasetFromUrls(descriptor),
    [datasetDescriptor]
  );
  const { loadState, retry } = useDatasetLoad(
    loadDataset ?? defaultLoader,
    datasetDescriptor,
    loadDataset === undefined
  );

  return (
    <main className="app-shell">
      <section className="workspace" aria-labelledby="workspace-title">
        <header className="workspace-header">
          <div>
            <p className="eyebrow">Source-backed single-slot profile design</p>
            <h1 id="workspace-title" tabIndex={-1}>Senscope</h1>
          </div>
          <DatasetStatusBadge loadState={loadState} />
        </header>

        <div className="content-grid">
          <section className="panel primary-panel" aria-labelledby="dataset-title">
            <div className="panel-heading">
              <div>
                <p className="section-label">Loaded dataset</p>
                <h2 id="dataset-title">{datasetDescriptor.label}</h2>
              </div>
              {loadState.status === "error" ? (
                <button className="retry-button" type="button" onClick={retry}>
                  Retry
                </button>
              ) : null}
            </div>
            <DatasetPanel loadState={loadState} active={active} />
          </section>
        </div>
      </section>
    </main>
  );
}

function DatasetStatusBadge({
  loadState
}: {
  loadState: DatasetLoadState;
}): ReactElement {
  if (loadState.status === "loaded") {
    return <span className="status-badge status-badge-ready">Ready</span>;
  }

  if (loadState.status === "error") {
    return <span className="status-badge status-badge-error">Load failed</span>;
  }

  return <span className="status-badge">Loading</span>;
}

function DatasetPanel({
  loadState,
  active
}: {
  loadState: DatasetLoadState;
  active: boolean;
}): ReactElement {
  if (loadState.status === "loading") {
    return (
      <div className="state-block" role="status">
        Loading and validating dataset artifacts...
      </div>
    );
  }

  if (loadState.status === "error") {
    return (
      <div className="state-block error-block" role="alert">
        <p>{loadState.error.message}</p>
      </div>
    );
  }

  return (
    <LoadedDatasetPanel
      key={loadState.dataset.datasetId}
      dataset={loadState.dataset}
      active={active}
    />
  );
}

function LoadedDatasetPanel({
  dataset,
  active
}: {
  dataset: IndexedDataset;
  active: boolean;
}): ReactElement {
  const activeRef = useRef(active);
  activeRef.current = active;
  const viewerData = useMemo(() => prepareViewerData(dataset), [dataset]);
  const initialAppState = useMemo(
    () => loadPersistedAppState(dataset),
    [dataset]
  );
  const [profile, setProfile] = useState(() => initialAppState.state.profile);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const [profileMessage, setProfileMessage] = useState<string | undefined>(() => {
    const messages = [
      ...(initialAppState.loadedFromStorage
        ? ["Restored app-local workspace state from this browser."]
        : []),
      ...initialAppState.repairs
    ];
    return messages.length === 0 ? undefined : messages.join(" ");
  });
  const [workflowMode, setWorkflowMode] =
    useState<SolverWorkflowMode>(initialAppState.state.workflow_mode);
  const [solverRunState, setSolverRunState] = useState<SolverRunState>({});
  const [overlayLayers, setOverlayLayers] =
    useState<ViewerOverlayLayerState>(initialAppState.state.overlay_layers);
  const [semanticOverlay, setSemanticOverlay] = useState<SemanticOverlayState>(
    () => initialAppState.state.semantic_overlay
  );
  const [movementOutcomeOverlay, setMovementOutcomeOverlay] =
    useState<MovementOutcomeOverlayState>(() =>
      buildDefaultMovementOutcomeOverlayState(dataset)
    );
  const [solverOverlaySnapshot, setSolverOverlaySnapshot] =
    useState<SolverOverlaySnapshot>({
      currentQuery: undefined,
      currentResult: undefined,
      activeCandidate: undefined,
      feasibleCandidates: []
    });
  const [activeModifierId, setActiveModifierId] = useState(
    initialAppState.state.active_modifier_id
  );
  const [selectedDirectionKey, setSelectedDirectionKey] = useState<DirectionKey>(
    initialAppState.state.selected_direction_key
  );
  const [pendingMaterialAction, setPendingMaterialAction] = useState<
    PendingMaterialAction | undefined
  >();
  const [materialActionStatus, setMaterialActionStatus] = useState("");
  const requestMaterialAction = useCallback((action: PendingMaterialAction) => {
    setPendingMaterialAction(action);
  }, []);
  const cancelMaterialAction = useCallback(() => {
    const initiatorId = pendingMaterialAction?.initiatorId;
    setPendingMaterialAction(undefined);
    if (initiatorId !== undefined) {
      requestAnimationFrame(() => {
        if (activeRef.current) document.getElementById(initiatorId)?.focus();
      });
    }
  }, [pendingMaterialAction]);
  const confirmMaterialAction = useCallback(() => {
    if (pendingMaterialAction === undefined) return;
    const result: MaterialActionResult = pendingMaterialAction.execute();
    setPendingMaterialAction(undefined);
    setMaterialActionStatus(result.message);
    requestAnimationFrame(() => {
      if (activeRef.current) document.getElementById("material-action-status")?.focus();
    });
  }, [pendingMaterialAction]);
  useLayoutEffect(() => {
    if (!active) {
      setPendingMaterialAction(undefined);
      return;
    }
    if (pendingMaterialAction === undefined) return;
    const frame = requestAnimationFrame(() => {
      if (activeRef.current) document.getElementById("material-action-confirm")?.focus();
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector(".book-dialog[open]")) {
        event.preventDefault();
        cancelMaterialAction();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [active, cancelMaterialAction, pendingMaterialAction]);
  const materialActionControls: MaterialActionControls = {
    pendingAction: pendingMaterialAction,
    requestAction: requestMaterialAction,
    cancelAction: cancelMaterialAction,
    confirmAction: confirmMaterialAction
  };
  const [targetGeneratorScenarioId, setTargetGeneratorScenarioId] = useState(
    "standing-side-b-weak"
  );
  const [targetGeneratorScalarPresetId, setTargetGeneratorScalarPresetId] =
    useState(defaultScalarDerivedPresetId);
  const [targetGeneratorReportActivated, setTargetGeneratorReportActivated] =
    useState(false);
  useEffect(() => {
    const nextActiveModifierId = ensureActiveModifierId(profile, activeModifierId);

    if (nextActiveModifierId !== activeModifierId) {
      setActiveModifierId(nextActiveModifierId);
    }
  }, [activeModifierId, profile]);
  useEffect(() => {
    savePersistedAppState(
      buildPersistedAppState({
        dataset,
        profile,
        activeModifierId,
        selectedDirectionKey,
        workflowMode,
        overlayLayers,
        semanticOverlay
      })
    );
  }, [
    activeModifierId,
    dataset,
    overlayLayers,
    profile,
    selectedDirectionKey,
    semanticOverlay,
    workflowMode
  ]);
  const [hoverSelection, setHoverSelection] = useState<ViewerSelection | undefined>();
  const [lockedSelection, setLockedSelection] = useState<ViewerSelection | undefined>();
  const activeSelection = hoverSelection ?? lockedSelection;
  const activeDetail = useMemo(
    () => deriveSelectedDetail(dataset, activeSelection, semanticOverlay.mapVariantId),
    [activeSelection, dataset, semanticOverlay.mapVariantId]
  );
  const lockSelection = useCallback((selection: ViewerSelection) => {
    setHoverSelection(undefined);
    setLockedSelection(selection);
  }, []);
  const lockRawSelection = useCallback(
    (rawCoord: RawCoord) =>
      lockSelection({
        kind: "raw",
        rawCoord
      }),
    [lockSelection]
  );
  const profileAssignmentCount = useMemo(
    () => countProfileAssignments(profile),
    [profile]
  );
  const activeModifier = useMemo(
    () => getEditableModifier(profile, activeModifierId),
    [activeModifierId, profile]
  );
  const activeModifierLabel = activeModifier.label;
  const viewerOverlays = useMemo(
    () =>
      buildViewerOverlayData({
        dataset,
        effectivePlot: viewerData.effectivePlot,
        profile,
        activeModifierId,
        selectedDirectionKey,
        activeCandidate: solverOverlaySnapshot.activeCandidate,
        feasibleCandidates: solverOverlaySnapshot.feasibleCandidates,
        layers: overlayLayers
      }),
    [
      dataset,
      activeModifierId,
      overlayLayers,
      profile,
      selectedDirectionKey,
      solverOverlaySnapshot,
      viewerData.effectivePlot
    ]
  );
  const rawSemanticOverlay = useMemo(
    () => prepareRawSemanticOverlayRender(dataset, semanticOverlay),
    [dataset, semanticOverlay]
  );
  const promotedMovementSources = useMemo(
    () => listPromotedMovementSources(dataset),
    [dataset]
  );
  const selectedMovementRegistryId = useMemo(() => {
    if (
      movementOutcomeOverlay.registryId !== undefined &&
      promotedMovementSources.some(
        (source) => source.registryId === movementOutcomeOverlay.registryId
      )
    ) {
      return movementOutcomeOverlay.registryId;
    }

    return promotedMovementSources[0]?.registryId;
  }, [movementOutcomeOverlay.registryId, promotedMovementSources]);
  const selectedMovementOutcomeMemberships = useMemo(
    () =>
      selectedMovementRegistryId === undefined
        ? []
        : getMovementOutcomeMemberships(
            dataset,
            selectedMovementRegistryId
          ),
    [dataset, selectedMovementRegistryId]
  );
  const selectedMovementOutcomeLabel = useMemo(() => {
    if (
      movementOutcomeOverlay.sourceOutcomeLabel !== undefined &&
      selectedMovementOutcomeMemberships.some(
        (membership) =>
          membership.source_outcome_label ===
          movementOutcomeOverlay.sourceOutcomeLabel
      )
    ) {
      return movementOutcomeOverlay.sourceOutcomeLabel;
    }

    return selectedMovementOutcomeMemberships[0]?.source_outcome_label;
  }, [movementOutcomeOverlay.sourceOutcomeLabel, selectedMovementOutcomeMemberships]);
  const movementOutcomeOverlaySummary = useMemo(() => {
    if (
      selectedMovementRegistryId === undefined ||
      selectedMovementOutcomeLabel === undefined
    ) {
      return undefined;
    }

    return buildStandingGroundedMovementOutcomeOverlay({
      dataset,
      registryId: selectedMovementRegistryId,
      sourceOutcomeLabel: selectedMovementOutcomeLabel
    });
  }, [dataset, selectedMovementOutcomeLabel, selectedMovementRegistryId]);
  const rawMovementOutcomeOverlay = useMemo(() => {
    if (
      !movementOutcomeOverlay.visible ||
      movementOutcomeOverlaySummary === undefined
    ) {
      return undefined;
    }

    return buildStandingGroundedMovementOutcomeOverlayRender({
      dataset,
      summary: movementOutcomeOverlaySummary,
      opacity: movementOutcomeOverlay.opacity
    });
  }, [
    dataset,
    movementOutcomeOverlay.opacity,
    movementOutcomeOverlay.visible,
    movementOutcomeOverlaySummary
  ]);
  const manualSpecialResolverSmoke = useMemo(
    () =>
      runManualSpecialResolverFixtureSmoke({
        fixture: manualSpecialResolverFixtureSeed,
        dataset
      }),
    [dataset]
  );
  const manualSpecialResolverReport = useMemo(
    () =>
      buildManualSpecialResolverReport({
        fixture: manualSpecialResolverFixtureSeed,
        smokeResult: manualSpecialResolverSmoke
      }),
    [manualSpecialResolverSmoke]
  );
  const targetGeneratorReport = useMemo(
    () => {
      if (!targetGeneratorReportActivated) return undefined;

      return buildTargetGeneratorDevReport({
        dataset,
        selectedScenarioId: targetGeneratorScenarioId,
        selectedScalarPresetId: targetGeneratorScalarPresetId
      });
    },
    [
      dataset,
      targetGeneratorReportActivated,
      targetGeneratorScalarPresetId,
      targetGeneratorScenarioId
    ]
  );
  const saveProfileAssignment = useCallback(
    ({
      directionKey,
      modifierId,
      rawCoord
    }: {
      directionKey: DirectionKey;
      modifierId: string;
      rawCoord: RawCoord;
    }) => {
      const baseProfile =
        profile.dataset_id === dataset.datasetId
          ? profile
          : createDefaultProfile(dataset.datasetId);
      const baseModifier = getEditableModifier(baseProfile, modifierId);
      const modifierLabel =
        baseModifier.modifier_id === modifierId
          ? baseModifier.label
          : activeModifierLabel;
      const replaced = hasProfileAssignment(baseProfile, modifierId, directionKey);

      setProfile(
        upsertProfileAssignment(baseProfile, {
          directionKey,
          modifierId,
          modifierLabel,
          rawCoord
        })
      );
      setActiveModifierId(modifierId);
      setSelectedDirectionKey(directionKey);
      setProfileMessage(
        `${replaced ? "Replaced" : "Saved"} ${modifierLabel} / ${formatDirectionLabel(
          directionKey
        )} as (${rawCoord.raw_x}, ${rawCoord.raw_y}).`
      );
    },
    [activeModifierLabel, dataset.datasetId, profile]
  );
  const clearSelectedProfileAssignment = useCallback(
    (directionKey: DirectionKey) => {
      setProfile((currentProfile) =>
        clearProfileAssignment(currentProfile, {
          directionKey,
          modifierId: activeModifierId
        })
      );
      setProfileMessage(
        `Cleared ${activeModifierLabel} / ${formatDirectionLabel(directionKey)}.`
      );
    },
    [activeModifierId, activeModifierLabel]
  );
  const applySymmetryAction = useCallback(
    (action: "mirror" | "copy" | "swap") => {
      const result =
        action === "mirror"
          ? mirrorProfileAssignmentToPairedDirection(
              profile,
              dataset,
              selectedDirectionKey,
              activeModifierId
            )
          : action === "copy"
            ? copyProfileAssignmentToPairedDirection(
                profile,
                selectedDirectionKey,
                activeModifierId
              )
            : swapPairedProfileAssignments(
                profile,
                selectedDirectionKey,
                activeModifierId
              );

      setProfileMessage(result.message);

      if (result.status === "success") {
        setProfile(result.profile);
        setSelectedDirectionKey(
          action === "swap" ? selectedDirectionKey : result.destinationDirectionKey
        );
      }
    },
    [activeModifierId, dataset, profile, selectedDirectionKey]
  );
  const applyModifierAction = useCallback(
    (result: ReturnType<typeof createProfileModifier>) => {
      setProfileMessage(result.message);

      if (result.status === "success") {
        setProfile(result.profile);
        setActiveModifierId(result.activeModifierId);
      }
    },
    []
  );
  const createModifier = useCallback(() => {
    applyModifierAction(createProfileModifier(profile));
  }, [applyModifierAction, profile]);
  const renameActiveModifier = useCallback(
    (label: string) => {
      applyModifierAction(renameProfileModifier(profile, activeModifierId, label));
    },
    [activeModifierId, applyModifierAction, profile]
  );
  const duplicateActiveModifier = useCallback(() => {
    applyModifierAction(duplicateProfileModifier(profile, activeModifierId));
  }, [activeModifierId, applyModifierAction, profile]);
  const deleteActiveModifier = useCallback(() => {
    const targetLabel = getEditableModifier(profile, activeModifierId).label;
    requestMaterialAction({
      kind: "delete-modifier",
      targetId: activeModifierId,
      targetLabel,
      initiatorId: "delete-active-modifier",
      execute: () => {
        if (!profileRef.current.modifiers.some((modifier) => modifier.modifier_id === activeModifierId)) {
          return { status: "stale", message: "Action cancelled because its target changed. Start it again." };
        }
        applyModifierAction(deleteProfileModifier(profileRef.current, activeModifierId));
        return { status: "success", message: `Deleted ${targetLabel}.` };
      }
    });
  }, [activeModifierId, applyModifierAction, profile, requestMaterialAction]);
  const editSavedProfileAssignment = useCallback(
    ({
      directionKey,
      modifierId
    }: {
      directionKey: DirectionKey;
      modifierId: string;
    }) => {
      const nextActiveModifierId = ensureActiveModifierId(profile, modifierId);
      const modifierLabel = getEditableModifier(profile, nextActiveModifierId).label;

      setActiveModifierId(nextActiveModifierId);
      setSelectedDirectionKey(directionKey);
      setProfileMessage(
        `Editing ${modifierLabel} / ${formatDirectionLabel(
          directionKey
        )}. Apply a raw coordinate or save a candidate to replace it.`
      );
    },
    [profile]
  );
  const removeSavedProfileAssignment = useCallback(
    ({
      directionKey,
      modifierId
    }: {
      directionKey: DirectionKey;
      modifierId: string;
    }) => {
      const nextActiveModifierId = ensureActiveModifierId(profile, modifierId);
      const modifierLabel = getEditableModifier(profile, nextActiveModifierId).label;

      setProfile((currentProfile) =>
        removeProfileAssignment(currentProfile, {
          directionKey,
          modifierId: nextActiveModifierId
        })
      );
      setActiveModifierId(nextActiveModifierId);
      setSelectedDirectionKey(directionKey);
      setProfileMessage(
        `Removed ${modifierLabel} / ${formatDirectionLabel(directionKey)}.`
      );
    },
    [profile]
  );
  const clearSavedModifierAssignments = useCallback(
    (modifierId: string) => {
      const modifierLabel = getEditableModifier(profile, modifierId).label;
      requestMaterialAction({
        kind: "clear-modifier-assignments",
        targetId: modifierId,
        targetLabel: modifierLabel,
        initiatorId: `clear-modifier-assignments-${modifierId}`,
        execute: () => {
          if (!profileRef.current.modifiers.some((modifier) => modifier.modifier_id === modifierId)) {
            return { status: "stale", message: "Action cancelled because its target changed. Start it again." };
          }
          setProfile((currentProfile) => clearProfileModifierAssignments(currentProfile, modifierId));
          setActiveModifierId(ensureActiveModifierId(profileRef.current, modifierId));
          setProfileMessage(`Cleared all assignments for ${modifierLabel}.`);
          return { status: "success", message: `Cleared all assignments for ${modifierLabel}.` };
        }
      });
    },
    [profile, requestMaterialAction]
  );
  const showSemanticMap = useCallback((mapVariantId: string) => {
    setSemanticOverlay((currentOverlay) => ({
      ...currentOverlay,
      visible: true,
      mapVariantId,
      includedOutcomeLabels: []
    }));
  }, []);
  const filterSemanticOutcome = useCallback(
    (mapVariantId: string, outcomeLabel: string) => {
      setSemanticOverlay((currentOverlay) => ({
        ...currentOverlay,
        visible: true,
        mapVariantId,
        includedOutcomeLabels: [outcomeLabel]
      }));
    },
    []
  );
  const selectProfileTarget = useCallback(
    ({
      directionKey,
      modifierId
    }: {
      directionKey: DirectionKey;
      modifierId: string;
    }) => {
      setActiveModifierId(ensureActiveModifierId(profile, modifierId));
      setSelectedDirectionKey(directionKey);
    },
    [profile]
  );

  const modifierEditorPanel = (
    <ModifierEditorPanel
      dataset={dataset}
      profile={profile}
      activeModifierId={activeModifierId}
      selectedDirectionKey={selectedDirectionKey}
      onActiveModifierChange={setActiveModifierId}
      onModifierCreate={createModifier}
      onModifierRename={renameActiveModifier}
      onModifierDuplicate={duplicateActiveModifier}
      onModifierDelete={deleteActiveModifier}
      materialActionControls={materialActionControls}
      onSelectedDirectionChange={setSelectedDirectionKey}
      onApplyManualAssignment={({ directionKey, rawCoord }) =>
        saveProfileAssignment({
          modifierId: activeModifierId,
          directionKey,
          rawCoord
        })
      }
      onClearAssignment={clearSelectedProfileAssignment}
      onSymmetryAction={applySymmetryAction}
    />
  );
  const solverPanel = (
    <SingleSlotSolverPanel
      dataset={dataset}
      profile={profile}
      activeModifierId={activeModifierId}
      activeModifierLabel={activeModifierLabel}
      selectedProfileDirectionKey={selectedDirectionKey}
      solverRunState={solverRunState}
      onSolverRunStateChange={setSolverRunState}
      onProfileDirectionChange={setSelectedDirectionKey}
      onOverlayDataChange={setSolverOverlaySnapshot}
      onSaveCandidate={saveProfileAssignment}
      onSelectCandidate={lockSelection}
      profileAssignmentCount={profileAssignmentCount}
      workflowMode={workflowMode}
    />
  );

  return (
    <div className="viewer-layout">
      <dl className="metric-grid" aria-label="Dataset counts">
        <Metric label="Dataset ID" value={dataset.datasetId} />
        <Metric label="Input source" value={dataset.inputSource} />
        <Metric
          label="Raw mappings"
          value={formatInteger(dataset.rawToEffective.length)}
        />
        <Metric
          label="Effective outputs"
          value={formatInteger(dataset.effectiveOutputs.length)}
        />
        <Metric
          label="Equivalence classes"
          value={formatInteger(dataset.effectiveEquivalence.length)}
        />
        <Metric
          label="Derived metrics"
          value={formatInteger(dataset.derivedMetrics.length)}
        />
      </dl>

      <WorkflowModeSwitch
        workflowMode={workflowMode}
        onWorkflowModeChange={setWorkflowMode}
      />

      <WorkflowGuide />

      <ProfileTargetSummary
        dataset={dataset}
        profile={profile}
        activeModifierId={activeModifierId}
        selectedDirectionKey={selectedDirectionKey}
      />

      <WorkflowNavigation />

      <div className="viewer-grid">
        <section
          id="design-section"
          className="workflow-stack design-stack"
          aria-label="Design stack"
        >
          {workflowMode === "simplified" ? (
            <>
              {solverPanel}
              <details
                className="manual-editor-disclosure advanced-disclosure"
                aria-label="Manual profile editor"
              >
                <summary>
                  Manual profile editor
                  <span>
                    Use this to edit raw coordinates, mirror pairs, or manage
                    modifiers directly.
                  </span>
                </summary>
                {modifierEditorPanel}
              </details>
            </>
          ) : (
            <>
              {modifierEditorPanel}
              {solverPanel}
            </>
          )}
          <ModifierRevisionPanel modifier={profile.modifiers.find((modifier) => modifier.modifier_id === activeModifierId)} />
        </section>

        <details
          key={workflowMode}
          className="advanced-workspace"
          aria-label="Advanced inspection and maps"
          {...(workflowMode === "pro" ? { open: true } : {})}
        >
          <summary>
            Advanced inspection and maps
            <span>
              Raw/effective maps, overlays, semantic inspection, and source-backed
              expert tools.
            </span>
          </summary>
          <div className="advanced-workspace-grid">
            <section
              id="maps-section"
              className="workflow-stack viewer-stack"
              aria-label="Viewer stack"
            >
              <OverlayControls
                layers={overlayLayers}
                onLayerChange={setOverlayLayers}
              />
              <SemanticMapControls
                dataset={dataset}
                overlay={semanticOverlay}
                render={rawSemanticOverlay}
                onOverlayChange={setSemanticOverlay}
              />
              {workflowMode === "pro" ? (
                <MovementOverlayControls
                  sources={promotedMovementSources}
                  selectedRegistryId={selectedMovementRegistryId}
                  selectedOutcomeLabel={selectedMovementOutcomeLabel}
                  memberships={selectedMovementOutcomeMemberships}
                  overlayState={movementOutcomeOverlay}
                  summary={movementOutcomeOverlaySummary}
                  onOverlayStateChange={setMovementOutcomeOverlay}
                />
              ) : null}
            </section>
            <section className="map-panel" aria-labelledby="raw-map-title">
              <div className="map-panel-heading">
                <p className="section-label">Raw space</p>
                <h2 id="raw-map-title">Controller coordinates</h2>
              </div>
              <RawCoordinateCanvas
                rawMap={viewerData.rawMap}
                semanticOverlay={rawSemanticOverlay}
                movementOverlay={rawMovementOutcomeOverlay}
                overlays={viewerOverlays}
                activeRaw={activeDetail?.rawCoord}
                onPreview={setHoverSelection}
                onLock={lockSelection}
              />
              <div className="axis-caption" aria-hidden="true">
                <span>(0, 255)</span>
                <span>(255, 255)</span>
                <span>(0, 0)</span>
                <span>(255, 0)</span>
              </div>
            </section>

            <section className="map-panel" aria-labelledby="effective-map-title">
              <div className="map-panel-heading">
                <p className="section-label">Effective space</p>
                <h2 id="effective-map-title">In-game outputs</h2>
              </div>
              <EffectiveOutputCanvas
                effectivePlot={viewerData.effectivePlot}
                overlays={viewerOverlays}
                activeOutputId={activeDetail?.outputId}
                onPreview={setHoverSelection}
                onLock={lockSelection}
              />
              <div className="effective-caption">
                Centered axes, extent +/-{viewerData.effectivePlot.bounds.axis_extent}
              </div>
            </section>

            <div id="inspect-section" className="workflow-anchor">
              <InspectionPanel
                dataset={dataset}
                selection={activeSelection}
                lockedSelection={lockedSelection}
                semanticOverlay={semanticOverlay}
                solverSnapshot={solverOverlaySnapshot}
                profile={profile}
                activeModifierId={activeModifierId}
                selectedDirectionKey={selectedDirectionKey}
                onClearLockedSelection={() => setLockedSelection(undefined)}
                onLockRawSelection={lockRawSelection}
                onShowSemanticMap={showSemanticMap}
                onFilterSemanticOutcome={filterSemanticOutcome}
                onSelectProfileTarget={selectProfileTarget}
                onLockActiveCandidate={lockRawSelection}
              />
            </div>

            <SmashBoxEvaluationPanel dataset={dataset} profile={profile} />

          </div>
        </details>
        {workflowMode === "pro" ? (
          <details
            className="developer-report-disclosure"
            aria-label="Developer/debug reports"
            onToggle={(event) => {
              if (event.currentTarget.open) {
                setTargetGeneratorReportActivated(true);
              }
            }}
          >
            <summary>
              Developer/debug reports
              <span>
                Experimental target-generator, manual-special, scalar, and
                realization diagnostics. Not required for normal modifier design.
              </span>
            </summary>
            <div className="developer-report-stack">
              {targetGeneratorReport === undefined ? null : (
                <TargetGeneratorReportPanel
                  report={targetGeneratorReport}
                  manualResolver={<ManualSpecialResolverReportPanel report={manualSpecialResolverReport} />}
                  onSelectedScenarioIdChange={setTargetGeneratorScenarioId}
                  onSelectedScalarPresetIdChange={setTargetGeneratorScalarPresetId}
                />
              )}
            </div>
          </details>
        ) : null}

        <section className="workflow-stack profile-stack" aria-label="Profile stack">
          <ProfilePanel
            dataset={dataset}
            profile={profile}
            activeModifierId={activeModifierId}
            message={profileMessage}
            onExportMessage={setProfileMessage}
            onEditAssignment={editSavedProfileAssignment}
            onRemoveAssignment={removeSavedProfileAssignment}
            onClearModifierAssignments={clearSavedModifierAssignments}
            materialActionControls={materialActionControls}
            onImportProfile={(nextProfile, message) => {
              setProfile(nextProfile);
              setActiveModifierId(
                ensureActiveModifierId(nextProfile, activeModifierId)
              );
              setProfileMessage(message);
            }}
          />

          <DatasetProvenancePanel dataset={dataset} />
          <div
            id="material-action-status"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            tabIndex={-1}
            className="sr-only"
          >
            {materialActionStatus}
          </div>
        </section>
      </div>
    </div>
  );
}

function WorkflowGuide(): ReactElement {
  const steps = [
    {
      label: "Choose target",
      href: "#targets-section",
      description: "Pick a preset or use pro controls."
    },
    {
      label: "Run solver",
      href: "#targets-section",
      description: "Generate candidate coordinates."
    },
    {
      label: "Inspect candidate",
      href: "#inspect-section",
      description: "Check raw and semantic context."
    },
    {
      label: "Save assignment",
      href: "#design-section",
      description: "Store the coordinate in the active modifier slot."
    },
    {
      label: "Review/export",
      href: "#review-section",
      description: "Review warnings and export neutral JSON."
    }
  ] as const;

  return (
    <section className="workflow-guide" aria-labelledby="workflow-guide-title">
      <div className="workflow-guide-heading">
        <div>
          <p className="section-label">Recommended next step</p>
          <h2 id="workflow-guide-title">Start with a target, then save a candidate</h2>
        </div>
        <a href="#targets-section">Choose a target</a>
      </div>
      <ol className="workflow-stepper" aria-label="Modifier design workflow">
        {steps.map((step, index) => (
          <li key={step.label}>
            <a href={step.href}>
              <span>{index + 1}</span>
              <strong>{step.label}</strong>
              <small>{step.description}</small>
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}

function WorkflowNavigation(): ReactElement {
  return (
    <nav className="workflow-nav" aria-label="Workflow sections">
      <span>Workflow</span>
      <a href="#targets-section">Choose target</a>
      <a href="#design-section">Save assignment</a>
      <a href="#inspect-section">Inspect</a>
      <a href="#review-section">Review</a>
      <a href="#export-section">Export</a>
      <a href="#dataset-provenance-section">Source-backed details</a>
    </nav>
  );
}

function SemanticMapControls({
  dataset,
  onOverlayChange,
  overlay,
  render
}: {
  dataset: IndexedDataset;
  overlay: SemanticOverlayState;
  render: RawSemanticOverlayRender | undefined;
  onOverlayChange: (overlay: SemanticOverlayState) => void;
}): ReactElement {
  const mapVariants = dataset.getMapVariants();
  const selectedMapVariantId =
    overlay.mapVariantId ?? mapVariants[0]?.map_variant_id;
  const outcomeLabels =
    selectedMapVariantId === undefined
      ? []
      : dataset.getOutcomeLabels(selectedMapVariantId);
  const includedOutcomeLabels =
    overlay.includedOutcomeLabels.length === 0
      ? outcomeLabels
      : overlay.includedOutcomeLabels;

  function updateMapVariant(mapVariantId: string): void {
    onOverlayChange({
      ...overlay,
      mapVariantId,
      includedOutcomeLabels: []
    });
  }

  function toggleOutcome(outcomeLabel: string, checked: boolean): void {
    const current = new Set(includedOutcomeLabels);
    if (checked) {
      current.add(outcomeLabel);
    } else {
      current.delete(outcomeLabel);
    }
    onOverlayChange({
      ...overlay,
      includedOutcomeLabels:
        current.size === outcomeLabels.length
          ? []
          : outcomeLabels.filter((label) => current.has(label))
    });
  }

  return (
    <section className="overlay-panel semantic-panel" aria-labelledby="semantic-title">
      <div>
        <p className="section-label">Semantic maps</p>
        <h2 id="semantic-title">Final outcomes</h2>
      </div>
      {mapVariants.length === 0 || selectedMapVariantId === undefined ? (
        <div className="state-block solver-empty">No semantic artifacts loaded.</div>
      ) : (
        <>
          <div className="semantic-controls">
            <OverlayToggle
              checked={overlay.visible}
              label="Show regions"
              onChange={(checked) =>
                onOverlayChange({
                  ...overlay,
                  visible: checked
                })
              }
            />
            <label>
              <span>Map</span>
              <select
                value={selectedMapVariantId}
                onChange={(event) => updateMapVariant(event.target.value)}
              >
                {mapVariants.map((mapVariant) => (
                  <option
                    key={mapVariant.map_variant_id}
                    value={mapVariant.map_variant_id}
                  >
                    {mapVariant.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Opacity</span>
              <input
                type="range"
                min="0.15"
                max="0.85"
                step="0.05"
                value={overlay.opacity}
                onChange={(event) =>
                  onOverlayChange({
                    ...overlay,
                    opacity: Number(event.target.value)
                  })
                }
              />
            </label>
          </div>
          <div className="semantic-filter" aria-label="Semantic outcome filters">
            {outcomeLabels.map((outcomeLabel) => {
              const checked = includedOutcomeLabels.includes(outcomeLabel);
              const finalOutcome = checked && includedOutcomeLabels.length === 1;
              return (
                <OverlayToggle
                  key={outcomeLabel}
                  checked={checked}
                  label={outcomeLabel}
                  ariaDisabled={finalOutcome}
                  describedBy={
                    finalOutcome ? "semantic-filter-guidance" : undefined
                  }
                  onKeyDown={
                    finalOutcome
                      ? (event) => {
                          if (event.key === " ") event.preventDefault();
                        }
                      : undefined
                  }
                  onChange={(nextChecked) => {
                    if (finalOutcome && !nextChecked) return;
                    toggleOutcome(outcomeLabel, nextChecked);
                  }}
                />
              );
            })}
            {includedOutcomeLabels.length === 1 ? (
              <p id="semantic-filter-guidance">
                Keep at least one outcome selected. To hide all regions, turn off
                Show regions.
              </p>
            ) : null}
          </div>
          <div className="semantic-count-details inspection-scroll" tabIndex={0}>
            <table aria-label="Semantic outcome legend">
              <thead><tr><th>Outcome</th><th>Raw coordinates</th><th>Effective outputs</th></tr></thead>
              <tbody>{(render?.legendItems ?? []).map((item) => (
                <tr key={item.outcomeLabel}>
                  <th scope="row"><span className="legend-item">
                    <span className="legend-marker" style={{ background: item.color }} aria-hidden="true" />
                    {item.outcomeLabel}
                  </span></th>
                  <td>{formatInteger(item.rawCellCount)}</td>
                  <td>{formatInteger(item.effectiveOutputCount)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

function MovementOverlayControls({
  sources,
  selectedRegistryId,
  selectedOutcomeLabel,
  memberships,
  overlayState,
  summary,
  onOverlayStateChange
}: {
  sources: readonly MovementPromotedSource[];
  selectedRegistryId: string | undefined;
  selectedOutcomeLabel: string | undefined;
  memberships: readonly {
    source_outcome_label: string;
  }[];
  overlayState: MovementOutcomeOverlayState;
  summary: StandingGroundedMovementOutcomeOverlaySummary | undefined;
  onOverlayStateChange: (state: MovementOutcomeOverlayState) => void;
}): ReactElement {
  const groupedSources = groupMovementOverlaySourcesByState(sources);

  return (
    <section
      className="overlay-panel semantic-panel"
      aria-label="Movement outcome overlay panel"
      aria-labelledby="movement-overlay-title"
    >
      <div>
        <p className="section-label">Movement outcome overlay</p>
        <h2 id="movement-overlay-title">Movement outcome overlay</h2>
      </div>
      {sources.length === 0 ? (
        <div className="state-block solver-empty">
          No promoted movement sources available.
        </div>
      ) : (
        <>
          <div className="semantic-controls">
            <OverlayToggle
              checked={overlayState.visible}
              label="Movement outcome overlay"
              onChange={(checked) =>
                onOverlayStateChange({
                  ...overlayState,
                  visible: checked
                })
              }
            />
            <label>
              <span>Movement source context</span>
              <select
                aria-label="Movement source context"
                value={selectedRegistryId ?? ""}
                onChange={(event) =>
                  onOverlayStateChange({
                    ...overlayState,
                    registryId:
                      event.target.value.length === 0
                        ? undefined
                        : event.target.value,
                    sourceOutcomeLabel: undefined
                  })
                }
              >
                {groupedSources.map((group) => (
                  <optgroup
                    key={group.sourceState}
                    label={`${group.sourceState} movement`}
                  >
                    {group.sources.map((source) => (
                      <option key={source.registryId} value={source.registryId}>
                        {source.mapVariantHeader}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <label>
              <span>Source outcome label</span>
              <select
                aria-label="Source outcome label"
                value={selectedOutcomeLabel ?? ""}
                onChange={(event) =>
                  onOverlayStateChange({
                    ...overlayState,
                    sourceOutcomeLabel:
                      event.target.value.length === 0
                        ? undefined
                        : event.target.value
                  })
                }
              >
                {memberships.map((membership) => (
                  <option
                    key={membership.source_outcome_label}
                    value={membership.source_outcome_label}
                  >
                    {membership.source_outcome_label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Overlay opacity</span>
              <input
                aria-label="Overlay opacity"
                type="range"
                min="0.15"
                max="0.85"
                step="0.05"
                value={overlayState.opacity}
                onChange={(event) =>
                  onOverlayStateChange({
                    ...overlayState,
                    opacity: Number(event.target.value)
                  })
                }
              />
            </label>
          </div>
          <div
            className="semantic-filter"
            aria-label="Movement overlay summary"
          >
            <span className="movement-overlay-summary-note">
              Highlights source-backed final resolved outcome memberships; not
              stateful movement logic.
            </span>
            {summary === undefined ? null : (
              <div
                className="movement-overlay-membership-summary"
                aria-label="Movement overlay membership legend"
              >
                <div className="movement-overlay-membership-card">
                  <span>Source context</span>
                  <strong>
                    {formatMovementOverlayContext(
                      summary.sourceState,
                      summary.mapVariantLabel
                    )}
                  </strong>
                </div>
                <div className="movement-overlay-membership-card">
                  <span>Selected membership</span>
                  <strong>{summary.sourceOutcomeLabel}</strong>
                </div>
                <div className="movement-overlay-membership-card">
                  <span>Membership output_id coverage</span>
                  <strong>{formatInteger(summary.membershipOutputIdCount)}</strong>
                </div>
                <div className="movement-overlay-membership-card">
                  <span>Shaded raw coordinates</span>
                  <strong>{formatInteger(summary.matchedRawCoordCount)}</strong>
                </div>
              </div>
            )}
            <span className="movement-overlay-summary-note">
              Shaded regions use existing source-backed output_id membership only.
              Equivalent raw coordinates can share one output_id/effective output, so
              one effective output may occupy multiple shaded raw cells.
            </span>
            {summary !== undefined &&
            summary.matchedRawCoordCount > summary.membershipOutputIdCount ? (
              <span className="movement-overlay-summary-note">
                This selected membership currently covers{" "}
                {formatInteger(summary.matchedRawCoordCount)} raw coordinates across{" "}
                {formatInteger(summary.membershipOutputIdCount)} output_id values, so
                at least one matched output_id has multiple raw coordinates.
              </span>
            ) : null}
            <section className="movement-overlay-source-details" aria-label="Movement overlay source details">
              <h4>Movement overlay source details</h4>
              {summary === undefined ? (
                <p className="movement-overlay-source-details-empty">No movement overlay summary available.</p>
              ) : (
                <dl className="movement-overlay-source-details-content inspection-facts inspection-scroll" tabIndex={0}>
                  <div><dt>Source state</dt><dd>{summary.sourceState}</dd></div>
                  <div><dt>Scope</dt><dd>{summary.scope}</dd></div>
                  <div><dt>Selected outcome</dt><dd>{summary.sourceOutcomeLabel}</dd></div>
                  <div><dt>Matched raw coordinates</dt><dd>{formatInteger(summary.matchedRawCoordCount)}</dd></div>
                  <div><dt>Total raw coordinates</dt><dd>{formatInteger(summary.totalRawCoordCount)}</dd></div>
                  <div><dt>Distinct output IDs</dt><dd>{formatInteger(summary.membershipOutputIdCount)}</dd></div>
                  <div><dt>Raw coordinate sample</dt><dd>{formatRawCoordList(summary.sampleMatchedRawCoords)}</dd></div>
                  <div><dt>Mapping basis</dt><dd>{summary.mappingBasisNote}</dd></div>
                  <div><dt>Registry ID</dt><dd>{summary.registryId}</dd></div>
                  <div><dt>Source ID</dt><dd>{summary.sourceId}</dd></div>
                  <div><dt>Source kind</dt><dd>{summary.sourceKind}</dd></div>
                  <div><dt>Map variant ID</dt><dd>{summary.mapVariantId} ({summary.mapVariantLabel})</dd></div>
                  <div><dt>Membership ID</dt><dd>{summary.membershipId}</dd></div>
                </dl>
              )}
              {summary !== undefined && summary.diagnostics.length > 0 ? (
                <div
                  className="semantic-legend"
                  aria-label="Movement overlay diagnostics"
                >
                  {summary.diagnostics.map((diagnostic) => (
                    <span key={`${diagnostic.code}:${diagnostic.message}`}>
                      {diagnostic.severity}: {diagnostic.code} — {diagnostic.message}
                    </span>
                  ))}
                </div>
              ) : null}
            </section>
          </div>
        </>
      )}
    </section>
  );
}

function groupMovementOverlaySourcesByState(
  sources: readonly MovementPromotedSource[]
): readonly {
  sourceState: MovementPromotedSource["sourceState"];
  sources: readonly MovementPromotedSource[];
}[] {
  const grouped = new Map<MovementPromotedSource["sourceState"], MovementPromotedSource[]>();

  for (const source of sources) {
    const bucket = grouped.get(source.sourceState) ?? [];
    bucket.push(source);
    grouped.set(source.sourceState, bucket);
  }

  return movementSourceStateOrder.flatMap((sourceState) => {
    const groupedSources = grouped.get(sourceState);
    if (groupedSources === undefined || groupedSources.length === 0) {
      return [];
    }

    return [
      {
        sourceState,
        sources: groupedSources
      }
    ];
  });
}

function OverlayControls({
  layers,
  onLayerChange
}: {
  layers: ViewerOverlayLayerState;
  onLayerChange: (layers: ViewerOverlayLayerState) => void;
}): ReactElement {
  return (
    <section className="overlay-panel" aria-labelledby="overlay-title">
      <div>
        <p className="section-label">Layers</p>
        <h2 id="overlay-title">Map overlays</h2>
      </div>
      <div className="overlay-toggle-group" aria-label="Map overlay layers">
        <OverlayToggle
          checked={layers.profileAssignments}
          label="Profile"
          onChange={(checked) =>
            onLayerChange({
              ...layers,
              profileAssignments: checked
            })
          }
        />
        <OverlayToggle
          checked={layers.selectedDirection}
          label="Selected"
          onChange={(checked) =>
            onLayerChange({
              ...layers,
              selectedDirection: checked
            })
          }
        />
        <OverlayToggle
          checked={layers.activeCandidate}
          label="Active candidate"
          onChange={(checked) =>
            onLayerChange({
              ...layers,
              activeCandidate: checked
            })
          }
        />
        <OverlayToggle
          checked={layers.feasibleCandidates}
          label="Feasible candidates"
          onChange={(checked) =>
            onLayerChange({
              ...layers,
              feasibleCandidates: checked
            })
          }
        />
      </div>
      <div className="overlay-legend" aria-label="Overlay legend">
        <LegendItem toneClass="legend-profile" label="Profile" />
        <LegendItem toneClass="legend-profile-active" label="Active modifier" />
        <LegendItem toneClass="legend-selected" label="Selected" />
        <LegendItem toneClass="legend-active" label="Active" />
        <LegendItem toneClass="legend-candidate" label="Feasible" />
      </div>
    </section>
  );
}

function OverlayToggle({
  checked,
  label,
  onChange,
  ariaDisabled,
  describedBy,
  onKeyDown
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
  ariaDisabled?: boolean;
  describedBy?: string | undefined;
  onKeyDown?:
    | ((event: ReactKeyboardEvent<HTMLInputElement>) => void)
    | undefined;
}): ReactElement {
  return (
    <label className="overlay-toggle">
      <input
        type="checkbox"
        checked={checked}
        aria-disabled={ariaDisabled || undefined}
        aria-describedby={describedBy}
        onKeyDown={onKeyDown}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

function LegendItem({
  label,
  toneClass
}: {
  label: string;
  toneClass: string;
}): ReactElement {
  return (
    <span className="legend-item">
      <span className={`legend-marker ${toneClass}`} aria-hidden="true" />
      {label}
    </span>
  );
}

function WorkflowModeSwitch({
  onWorkflowModeChange,
  workflowMode
}: {
  workflowMode: SolverWorkflowMode;
  onWorkflowModeChange: (workflowMode: SolverWorkflowMode) => void;
}): ReactElement {
  return (
    <section className="mode-panel" aria-labelledby="workflow-mode-title">
      <div>
        <p className="section-label">Workflow</p>
        <h2 id="workflow-mode-title">
          {workflowMode === "simplified" ? "Simplified mode" : "Pro mode"}
        </h2>
      </div>
      <div className="mode-copy">
        {workflowMode === "simplified"
          ? "Use safe presets over the current single-slot solver, then save and export the result."
          : "Use explicit single-slot controls with the same solver, viewer, explanation, and profile state."}
      </div>
      <div className="mode-switch" role="group" aria-label="Workflow mode">
        <button
          className={
            workflowMode === "simplified"
              ? "mode-button mode-button-active"
              : "mode-button"
          }
          type="button"
          aria-pressed={workflowMode === "simplified"}
          onClick={() => onWorkflowModeChange("simplified")}
        >
          Simplified
        </button>
        <button
          className={
            workflowMode === "pro" ? "mode-button mode-button-active" : "mode-button"
          }
          type="button"
          aria-pressed={workflowMode === "pro"}
          onClick={() => onWorkflowModeChange("pro")}
        >
          Pro
        </button>
      </div>
    </section>
  );
}

function countProfileAssignments(profile: Profile): number {
  return profile.modifiers.reduce(
    (count, modifier) =>
      count +
      Object.values(modifier.outputs_by_direction).filter(
        (rawCoord) => rawCoord !== undefined
      ).length,
    0
  );
}

function buildDefaultMovementOutcomeOverlayState(
  dataset: IndexedDataset
): MovementOutcomeOverlayState {
  const source = listPromotedMovementSources(dataset)[0];
  const membership =
    source === undefined
      ? undefined
      : getMovementOutcomeMemberships(dataset, source.registryId)[0];

  return {
    visible: false,
    registryId: source?.registryId,
    sourceOutcomeLabel: membership?.source_outcome_label,
    opacity: defaultMovementOutcomeOverlayOpacity
  };
}

function Metric({
  label,
  value
}: {
  label: string;
  value: string;
}): ReactElement {
  return (
    <div className="metric">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function formatRawCoordList(rawCoords: readonly RawCoord[]): string {
  if (rawCoords.length === 0) {
    return "none";
  }

  return rawCoords
    .map((rawCoord) => `(${rawCoord.raw_x}, ${rawCoord.raw_y})`)
    .join(", ");
}

function formatMovementOverlayContext(
  sourceState: MovementPromotedSource["sourceState"],
  mapVariantLabel: string
): string {
  const prefix = `${sourceState} / `;
  return mapVariantLabel.startsWith(prefix)
    ? mapVariantLabel
    : `${prefix}${mapVariantLabel}`;
}

function formatInteger(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0
  }).format(value);
}
