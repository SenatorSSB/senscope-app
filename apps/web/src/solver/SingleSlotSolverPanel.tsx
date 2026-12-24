import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement
} from "react";
import type { IndexedDataset } from "@senscope/dataset";
import {
  solveSingleSlotQuery,
  type SingleSlotSolverDataset
} from "@senscope/solver";
import type {
  DirectionKey,
  EffectiveOutput,
  Profile,
  RawCoord,
  ScalarMetricId,
  SingleSlotHardConstraint,
  SingleSlotCandidate,
  SingleSlotQuery,
  SingleSlotResult
} from "@senscope/domain";
import { scalarMetricIds } from "@senscope/domain";
import type { ViewerSelection } from "../viewer";
import {
  buildCandidateExplanationViewModel,
  type CandidateExplanationViewModel,
  type ExplanationRow
} from "./explanation";
import {
  buildSolverQuerySummary,
  type SolverQuerySummaryViewModel
} from "./solverQuerySummary";
import {
  buildSimplifiedPresetQuery,
  defaultSimplifiedPresetCategoryId,
  formatDirectionLabel,
  getCategoriesForAvailability,
  getPresetsForAvailability,
  getPresetsForCategory,
  getSimplifiedQueryPreset,
  queryPresetCategories,
  type QueryPresetCategoryId,
  type SimplifiedQueryPresetId
} from "./presets";
import {
  getMovementCompoundPreset,
  listMovementCompoundPresets,
  movementCompoundPresetToHardConstraints,
  type MovementCompoundPresetId
} from "./movementSemanticPresets";
import { TargetRequirementPresetPanel } from "./TargetRequirementPresetPanel";
import {
  applyResolvedOutcomeConstraintsToProState,
  allocateNextProObjectiveId,
  buildProQueryFromState,
  createDefaultProQueryState,
  createProObjectiveState,
  directionKeys,
  effectiveFieldIds,
  formatEffectiveFieldLabel,
  formatMetricLabel,
  formatObjectiveGoal,
  numericSourceKinds,
  objectiveGoals,
  seedProQueryStateFromPreset,
  type EffectiveFieldId,
  type NumericRangeState,
  type ProObjectiveState,
  type ProQueryBuildResult,
  type ProQueryState
} from "./proQuery";
import { inspectAssignmentSemantics } from "../realization";
import { summarizeMovementRequirementOverlap } from "../realization/standingGroundedMovementMembershipSetOperations";
import {
  buildProQueryStateFromTargetRequirementPreset,
  buildTargetRequirementPresetQuery,
  getTargetRequirementPreset,
  getTargetRequirementPresetsForCategory,
  type TargetRequirementPresetCategoryId,
  type TargetRequirementPresetId
} from "./targetRequirementPresets";
import {
  buildTargetRequirementPresetViewModels,
  type TargetRequirementPresetViewModel
} from "./targetRequirementPresetViewModel";
import {
  buildSourceBackedTargetExplanation,
  type SourceBackedTargetExplanation,
  type SourceBackedTargetReference
} from "./sourceBackedTargetExplanation";
import {
  buildSolverSaveIntent,
  type SolverSaveAssignmentSummary,
  type SolverSaveIntentViewModel
} from "./solverSaveIntent";
import {
  classifySourceBackedTargetGroupForConstraints,
  simplifiedSourceBackedTargetFilterMetadata,
  simplifiedSourceBackedTargetFilterOrder,
  sourceBackedTargetGroupMetadata,
  sourceBackedTargetGroupOrder,
  type SimplifiedSourceBackedTargetFilterId,
  type SourceBackedTargetGroupId
} from "./sourceBackedTargetFamilies";

export type SolverWorkflowMode = "simplified" | "pro";

export type SolverOverlaySnapshot = {
  currentQuery: SingleSlotQuery | undefined;
  currentResult: SingleSlotResult | undefined;
  activeCandidate: SingleSlotCandidate | undefined;
  feasibleCandidates: readonly SingleSlotCandidate[];
};

export type SolverRunSnapshot = {
  query: SingleSlotQuery;
  result: SingleSlotResult;
  source:
    | {
        mode: "simplified";
        targetKind: "preset" | "source-backed-target";
        shortLabel: string;
        label: string;
        targetRequirementPresetId?: TargetRequirementPresetId;
      }
    | {
        mode: "pro";
      };
};

export type SolverRunState = {
  solverRun?: SolverRunSnapshot | undefined;
  activeCandidateKey?: string | undefined;
};

type SimplifiedTargetKind = "preset" | "source-backed-target";

type SimplifiedTargetSelection = {
  targetKind: SimplifiedTargetKind;
  query: SingleSlotQuery;
  shortLabel: string;
  label: string;
  targetRequirementPresetId?: TargetRequirementPresetId;
};

type SaveCandidateAssignment = {
  modifierId: string;
  directionKey: DirectionKey;
  rawCoord: RawCoord;
};

type SourceBackedTargetGroup = {
  id: SourceBackedTargetGroupId;
  label: string;
  description: string;
  presets: readonly TargetRequirementPresetViewModel[];
};

function classifySourceBackedTargetPreset(
  preset: TargetRequirementPresetViewModel
): SourceBackedTargetGroupId {
  const resolvedOutcomeMapVariantIds = preset.queryPreview.hard_constraints.flatMap(
    (constraint) =>
      constraint.kind === "resolved_outcome" ? [constraint.map_variant_id] : []
  );

  return classifySourceBackedTargetGroupForConstraints({
    presetId: preset.id,
    mapVariantIds: resolvedOutcomeMapVariantIds
  });
}

function groupSourceBackedTargetPresets(
  presets: readonly TargetRequirementPresetViewModel[]
): readonly SourceBackedTargetGroup[] {
  const grouped = new Map<SourceBackedTargetGroupId, TargetRequirementPresetViewModel[]>();

  for (const preset of presets) {
    const groupId = classifySourceBackedTargetPreset(preset);
    const group = grouped.get(groupId) ?? [];
    group.push(preset);
    grouped.set(groupId, group);
  }

  return sourceBackedTargetGroupOrder.flatMap((groupId) => {
    const groupPresets = grouped.get(groupId);
    if (groupPresets === undefined || groupPresets.length === 0) {
      return [];
    }

    const metadata = sourceBackedTargetGroupMetadata[groupId];
    return [
      {
        id: groupId,
        label: metadata.label,
        description: metadata.description,
        presets: Object.freeze([...groupPresets])
      } satisfies SourceBackedTargetGroup
    ];
  });
}

export function SingleSlotSolverPanel({
  activeModifierId,
  activeModifierLabel,
  dataset,
  onProfileDirectionChange,
  onSaveCandidate,
  onSelectCandidate,
  onOverlayDataChange,
  profileAssignmentCount,
  profile,
  selectedProfileDirectionKey,
  solverRunState,
  onSolverRunStateChange,
  workflowMode
}: {
  dataset: IndexedDataset;
  profile: Profile;
  activeModifierId: string;
  activeModifierLabel: string;
  selectedProfileDirectionKey: DirectionKey;
  solverRunState?: SolverRunState;
  onSolverRunStateChange?: (state: SolverRunState) => void;
  onProfileDirectionChange: (directionKey: DirectionKey) => void;
  onSaveCandidate: (assignment: SaveCandidateAssignment) => void;
  onSelectCandidate: (selection: ViewerSelection) => void;
  onOverlayDataChange?: (snapshot: SolverOverlaySnapshot) => void;
  profileAssignmentCount: number;
  workflowMode: SolverWorkflowMode;
}): ReactElement {
  const movementCompoundPresets = listMovementCompoundPresets();
  const [selectedPresetId, setSelectedPresetId] =
    useState<SimplifiedQueryPresetId>("strong-right");
  const [selectedSimplifiedTargetKind, setSelectedSimplifiedTargetKind] =
    useState<SimplifiedTargetKind>("preset");
  const [selectedMovementCompoundPresetId, setSelectedMovementCompoundPresetId] =
    useState<MovementCompoundPresetId>(
      movementCompoundPresets[0]?.presetId ??
        "semantic-standing-ground-walk-not-dash-compound"
    );
  const [selectedTargetRequirementPresetId, setSelectedTargetRequirementPresetId] =
    useState<TargetRequirementPresetId>(
      "target-no-smash-grounded-attack-standing-neutral"
    );
  const [
    selectedTargetRequirementCategoryId,
    setSelectedTargetRequirementCategoryId
  ] = useState<TargetRequirementPresetCategoryId>("source-backed-semantic");
  const [selectedPresetCategoryId, setSelectedPresetCategoryId] =
    useState<QueryPresetCategoryId>(defaultSimplifiedPresetCategoryId);
  const [proQueryState, setProQueryState] = useState(createDefaultProQueryState);
  const [localSolverRunState, setLocalSolverRunState] = useState<SolverRunState>({});
  const currentSolverRunState = solverRunState ?? localSolverRunState;
  const solverRun = currentSolverRunState.solverRun;
  const activeCandidateKey = currentSolverRunState.activeCandidateKey;
  const [error, setError] = useState<string | undefined>();
  function updateSolverRunState(patch: Partial<SolverRunState>): void {
    const nextState = { ...currentSolverRunState, ...patch };
    if (onSolverRunStateChange === undefined) {
      setLocalSolverRunState(nextState);
    } else {
      onSolverRunStateChange(nextState);
    }
  }
  const proQueryBuild = useMemo(
    () =>
      buildProQueryFromState({
        datasetId: dataset.datasetId,
        state: proQueryState
      }),
    [dataset.datasetId, proQueryState]
  );
  const targetRequirementPresetViewModels = useMemo(
    () => buildTargetRequirementPresetViewModels({ dataset }),
    [dataset]
  );
  const simplifiedSourceBackedTargetPresets = useMemo(() => {
    return targetRequirementPresetViewModels.filter(
      (preset) => preset.categoryId === "source-backed-semantic"
    );
  }, [targetRequirementPresetViewModels]);
  const sourceBackedTargetExplanationsById = useMemo(
    () =>
      new Map(
        simplifiedSourceBackedTargetPresets.map((preset) => [
          preset.id,
          buildSourceBackedTargetExplanation({
            dataset,
            preset
          })
        ])
      ),
    [dataset, simplifiedSourceBackedTargetPresets]
  );
  const activeSimplifiedTargetSelection = useMemo<SimplifiedTargetSelection>(() => {
    if (selectedSimplifiedTargetKind === "source-backed-target") {
      const sourceBackedPreset = getTargetRequirementPreset(
        selectedTargetRequirementPresetId,
        { dataset }
      );

      return {
        targetKind: "source-backed-target",
        shortLabel: sourceBackedPreset.shortLabel,
        label: sourceBackedPreset.label,
        targetRequirementPresetId: sourceBackedPreset.id,
        query: buildTargetRequirementPresetQuery({
          datasetId: dataset.datasetId,
          presetId: sourceBackedPreset.id,
          dataset
        })
      };
    }

    const simplifiedPreset = getSimplifiedQueryPreset(selectedPresetId);
    return {
      targetKind: "preset",
      shortLabel: simplifiedPreset.shortLabel,
      label: simplifiedPreset.label,
      query: buildSimplifiedPresetQuery({
        datasetId: dataset.datasetId,
        presetId: simplifiedPreset.id
      })
    };
  }, [
    dataset,
    dataset.datasetId,
    selectedPresetId,
    selectedSimplifiedTargetKind,
    selectedTargetRequirementPresetId
  ]);
  const pendingQuery = useMemo((): SingleSlotQuery | undefined => {
    if (workflowMode === "simplified") {
      return activeSimplifiedTargetSelection.query;
    }

    return proQueryBuild.status === "success" ? proQueryBuild.query : undefined;
  }, [activeSimplifiedTargetSelection.query, proQueryBuild, workflowMode]);
  const isPreviousRun =
    solverRun !== undefined &&
    (pendingQuery === undefined || !areSingleSlotQueriesEqual(solverRun.query, pendingQuery));
  const pendingRunDescription =
    workflowMode === "simplified"
      ? `Pending target: ${activeSimplifiedTargetSelection.shortLabel}.`
      : proQueryBuild.status === "success"
        ? "Pending pro query is awaiting Run query."
        : "Pending pro query is unavailable. Fix its validation errors, then run query.";
  const querySummary = useMemo(
    () =>
      buildSolverQuerySummary({
        dataset,
        query: solverRun?.query ?? pendingQuery,
        queryLabel:
          solverRun === undefined
            ? workflowMode === "simplified"
              ? `Pending target: ${activeSimplifiedTargetSelection.shortLabel}`
              : "Pending pro query"
            : solverRun.source.mode === "simplified"
              ? `Ran target: ${solverRun.source.shortLabel}`
              : "Ran pro query"
      }),
    [activeSimplifiedTargetSelection.shortLabel, dataset, pendingQuery, solverRun, workflowMode]
  );

  useEffect(() => {
    if (
      workflowMode !== "simplified" ||
      selectedSimplifiedTargetKind !== "source-backed-target"
    ) {
      return;
    }

    if (simplifiedSourceBackedTargetPresets.length === 0) {
      return;
    }

    if (
      simplifiedSourceBackedTargetPresets.some(
        (preset) => preset.id === selectedTargetRequirementPresetId
      )
    ) {
      return;
    }

    setSelectedTargetRequirementPresetId(simplifiedSourceBackedTargetPresets[0]!.id);
  }, [
    selectedSimplifiedTargetKind,
    selectedTargetRequirementPresetId,
    simplifiedSourceBackedTargetPresets,
    workflowMode
  ]);

  useEffect(() => {
    setProQueryState((currentState) =>
      currentState.targetDirection === selectedProfileDirectionKey
        ? currentState
        : {
            ...currentState,
            targetDirection: selectedProfileDirectionKey
        }
    );
  }, [selectedProfileDirectionKey]);

  useEffect(() => {
    if (onOverlayDataChange === undefined) {
      return;
    }

    if (solverRun === undefined) {
      onOverlayDataChange({
        currentQuery: undefined,
        currentResult: undefined,
        activeCandidate: undefined,
        feasibleCandidates: []
      });
      return;
    }

    onOverlayDataChange({
      currentQuery: solverRun.query,
      currentResult: solverRun.result,
      activeCandidate: getActiveCandidate(solverRun.result, activeCandidateKey),
      feasibleCandidates: solverRun.result.candidates
    });
  }, [activeCandidateKey, onOverlayDataChange, solverRun]);

  function runQuery(): void {
    const query = buildRunnableQuery();

    if (query === undefined) {
      return;
    }

    try {
      const nextResult = solveSingleSlotQuery(query, dataset as SingleSlotSolverDataset);
      updateSolverRunState({
        activeCandidateKey:
          nextResult.best_candidate === undefined
            ? undefined
            : candidateKey(nextResult.best_candidate),
        solverRun: {
        query,
        result: nextResult,
        source:
          workflowMode === "simplified"
            ? {
                mode: "simplified",
                targetKind: activeSimplifiedTargetSelection.targetKind,
                shortLabel: activeSimplifiedTargetSelection.shortLabel,
                label: activeSimplifiedTargetSelection.label,
                ...(activeSimplifiedTargetSelection.targetRequirementPresetId ===
                undefined
                  ? {}
                  : {
                      targetRequirementPresetId:
                        activeSimplifiedTargetSelection.targetRequirementPresetId
                    })
              }
          : {
              mode: "pro"
            }
        }
      });
      setError(undefined);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error ? caughtError.message : String(caughtError)
      );
    }
  }

  function buildRunnableQuery(): SingleSlotQuery | undefined {
    if (workflowMode === "simplified") {
      return activeSimplifiedTargetSelection.query;
    }

    if (proQueryBuild.status === "error") {
      setError(proQueryBuild.errors.join(" "));
      return undefined;
    }

    return proQueryBuild.query;
  }

  function selectSimplifiedPreset(presetId: SimplifiedQueryPresetId): void {
    setSelectedPresetId(presetId);
    setSelectedSimplifiedTargetKind("preset");
  }

  function selectSimplifiedSourceBackedTarget(
    presetId: TargetRequirementPresetId
  ): void {
    setSelectedTargetRequirementPresetId(presetId);
    setSelectedSimplifiedTargetKind("source-backed-target");
  }

  function seedProFromSelectedPreset(): void {
    const nextState = seedProQueryStateFromPreset(
      getSimplifiedQueryPreset(selectedPresetId)
    );

    setProQueryState(nextState);
    onProfileDirectionChange(nextState.targetDirection);
    setError(undefined);
  }

  function loadMovementCompoundPresetIntoPro(): void {
    const movementCompoundPreset = getMovementCompoundPreset(
      selectedMovementCompoundPresetId
    );
    const resolvedOutcomeConstraints = movementCompoundPresetToHardConstraints(
      movementCompoundPreset
    ).filter(isResolvedOutcomeConstraint);
    const nextState = applyResolvedOutcomeConstraintsToProState({
      state: proQueryState,
      targetDirection: movementCompoundPreset.targetDirectionKey,
      constraints: resolvedOutcomeConstraints
    });

    setProQueryState(nextState);
    setSelectedPresetId(movementCompoundPreset.presetId);
    onProfileDirectionChange(movementCompoundPreset.targetDirectionKey);
    setError(undefined);
  }

  function applyTargetRequirementPresetIntoPro(): void {
    const preset = getTargetRequirementPreset(selectedTargetRequirementPresetId, {
      dataset
    });
    const nextState = buildProQueryStateFromTargetRequirementPreset(
      selectedTargetRequirementPresetId,
      { dataset }
    );

    setProQueryState(nextState);
    if (preset.sourcePresetId !== undefined) {
      setSelectedPresetId(preset.sourcePresetId);
    }
    onProfileDirectionChange(nextState.targetDirection);
    setError(undefined);
  }

  function selectTargetRequirementCategory(
    categoryId: TargetRequirementPresetCategoryId
  ): void {
    setSelectedTargetRequirementCategoryId(categoryId);

    const firstPreset = getTargetRequirementPresetsForCategory(categoryId, {
      dataset
    })[0];
    if (firstPreset !== undefined) {
      setSelectedTargetRequirementPresetId(firstPreset.id);
    }
  }

  function updateProTargetDirection(directionKey: DirectionKey): void {
    setProQueryState({
      ...proQueryState,
      targetDirection: directionKey
    });
    onProfileDirectionChange(directionKey);
  }

  return (
    <section
      id="targets-section"
      className="panel solver-panel"
      aria-labelledby="solver-title"
    >
      <div className="panel-heading compact-heading">
        <div>
          <p className="section-label">
            {workflowMode === "simplified" ? "Choose a target" : "Solver"}
          </p>
          <h2 id="solver-title">
            {workflowMode === "simplified"
              ? "Pick a common target"
              : "Single-slot query"}
          </h2>
          <p className="panel-intro">
            Select one target result for a single modifier direction, then run the
            solver for matching raw coordinates.
          </p>
        </div>
        <button className="retry-button" type="button" onClick={runQuery}>
          {workflowMode === "simplified" ? "Run selected target" : "Run query"}
        </button>
      </div>

      {workflowMode === "simplified" ? (
        <SimplifiedPresetControls
          selectedCategoryId={selectedPresetCategoryId}
          selectedSourceBackedPresetId={selectedTargetRequirementPresetId}
          selectedTargetKind={selectedSimplifiedTargetKind}
          selectedPresetId={selectedPresetId}
          onSelectCategory={setSelectedPresetCategoryId}
          sourceBackedPresets={simplifiedSourceBackedTargetPresets}
          sourceBackedTargetExplanationsById={sourceBackedTargetExplanationsById}
          onSelectPreset={selectSimplifiedPreset}
          onSelectSourceBackedPreset={selectSimplifiedSourceBackedTarget}
        />
      ) : (
        <ProSolverControls
          buildResult={proQueryBuild}
          dataset={dataset}
          targetRequirementPresetCategoryId={selectedTargetRequirementCategoryId}
          targetRequirementPresetViewModels={targetRequirementPresetViewModels}
          selectedMovementCompoundPresetId={selectedMovementCompoundPresetId}
          selectedPresetId={selectedPresetId}
          selectedTargetRequirementPresetId={selectedTargetRequirementPresetId}
          onApplyTargetRequirementPreset={applyTargetRequirementPresetIntoPro}
          state={proQueryState}
          onSelectTargetRequirementCategory={selectTargetRequirementCategory}
          onSelectTargetRequirementPreset={setSelectedTargetRequirementPresetId}
          onLoadMovementCompoundPreset={loadMovementCompoundPresetIntoPro}
          onSelectedMovementCompoundPresetIdChange={
            setSelectedMovementCompoundPresetId
          }
          onSeedFromPreset={seedProFromSelectedPreset}
          onSelectedPresetIdChange={setSelectedPresetId}
          onStateChange={setProQueryState}
          onTargetDirectionChange={updateProTargetDirection}
        />
      )}

      <SolverQuerySummaryPanel summary={querySummary} isPreviousRun={isPreviousRun} />

      {error === undefined ? null : (
        <div className="solver-error" role="alert">
          {error}
        </div>
      )}

      <SolverResultSummary
        dataset={dataset}
        solverRun={solverRun}
        isPreviousRun={isPreviousRun}
        pendingRunDescription={pendingRunDescription}
        activeCandidateKey={activeCandidateKey}
        activeModifierId={activeModifierId}
        activeModifierLabel={activeModifierLabel}
        profile={profile}
        onActivateCandidate={(key) =>
          updateSolverRunState({ activeCandidateKey: key })
        }
        onSaveCandidate={onSaveCandidate}
        onSelectCandidate={onSelectCandidate}
        profileAssignmentCount={profileAssignmentCount}
        selectedProfileDirectionKey={selectedProfileDirectionKey}
        workflowMode={workflowMode}
      />
    </section>
  );
}

function SimplifiedPresetControls({
  onSelectCategory,
  onSelectPreset,
  onSelectSourceBackedPreset,
  selectedSourceBackedPresetId,
  selectedCategoryId,
  selectedTargetKind,
  sourceBackedTargetExplanationsById,
  sourceBackedPresets,
  selectedPresetId
}: {
  selectedCategoryId: QueryPresetCategoryId;
  selectedTargetKind: SimplifiedTargetKind;
  onSelectCategory: (categoryId: QueryPresetCategoryId) => void;
  onSelectPreset: (presetId: SimplifiedQueryPresetId) => void;
  onSelectSourceBackedPreset: (presetId: TargetRequirementPresetId) => void;
  selectedSourceBackedPresetId: TargetRequirementPresetId;
  sourceBackedTargetExplanationsById: ReadonlyMap<
    TargetRequirementPresetId,
    SourceBackedTargetExplanation
  >;
  sourceBackedPresets: readonly TargetRequirementPresetViewModel[];
  selectedPresetId: SimplifiedQueryPresetId;
}): ReactElement {
  const groupedSourceBackedPresets = groupSourceBackedTargetPresets(
    sourceBackedPresets
  );
  const initialSourceBackedTargetFilterId = groupedSourceBackedPresets.some(
    (group) => group.id === "no-smash"
  )
    ? "no-smash"
    : simplifiedSourceBackedTargetFilterOrder.find(
          (filterId) =>
            filterId !== "all" &&
            groupedSourceBackedPresets.some((group) => group.id === filterId)
        ) ?? "all";
  const [sourceBackedTargetFilterId, setSourceBackedTargetFilterId] =
    useState<SimplifiedSourceBackedTargetFilterId>(
      initialSourceBackedTargetFilterId
    );
  const categories = getCategoriesForAvailability("simplified");
  const presets = getPresetsForCategory({
    availability: "simplified",
    categoryId: selectedCategoryId
  });
  const selectedSourceBackedPreset =
    sourceBackedPresets.find((preset) => preset.id === selectedSourceBackedPresetId) ??
    sourceBackedPresets[0];
  const selectedSourceBackedTargetExplanation =
    selectedSourceBackedPreset === undefined
      ? undefined
      : sourceBackedTargetExplanationsById.get(selectedSourceBackedPreset.id);
  const boundaryNotes = new Set([
    ...(selectedSourceBackedTargetExplanation?.boundaryNotes ?? []),
    ...(selectedSourceBackedPreset?.boundaryNotes ?? []),
  ]);
  const authorityNotes = [...new Set(selectedSourceBackedTargetExplanation?.authorityNotes)]
    .filter(note => !boundaryNotes.has(note));
  const visibleSourceBackedTargetGroups =
    sourceBackedTargetFilterId === "all"
      ? groupedSourceBackedPresets
      : groupedSourceBackedPresets.filter(
          (group) => group.id === sourceBackedTargetFilterId
        );
  const selectedSourceBackedGroupId =
    selectedSourceBackedPreset === undefined
      ? undefined
      : classifySourceBackedTargetPreset(selectedSourceBackedPreset);
  const selectedSourceBackedPresetHiddenByFilter =
    selectedTargetKind === "source-backed-target" &&
    selectedSourceBackedGroupId !== undefined &&
    sourceBackedTargetFilterId !== "all" &&
    selectedSourceBackedGroupId !== sourceBackedTargetFilterId;
  const sourceBackedTargetCountByFilter = new Map<
    SimplifiedSourceBackedTargetFilterId,
    number
  >([
    [
      "all",
      groupedSourceBackedPresets.reduce(
        (count, group) => count + group.presets.length,
        0
      )
    ],
    ...simplifiedSourceBackedTargetFilterOrder
      .filter((filterId) => filterId !== "all")
      .map(
        (filterId) =>
          [
            filterId,
            groupedSourceBackedPresets.find((group) => group.id === filterId)
              ?.presets.length ?? 0
          ] as const
      )
  ]);

  useEffect(() => {
    if (
      presets.length > 0 &&
      !presets.some((preset) => preset.id === selectedPresetId)
    ) {
      onSelectPreset(presets[0]!.id);
    }
  }, [onSelectPreset, presets, selectedPresetId]);

  useEffect(() => {
    if (sourceBackedTargetFilterId === "all") {
      return;
    }

    if (
      groupedSourceBackedPresets.some(
        (group) => group.id === sourceBackedTargetFilterId
      )
    ) {
      return;
    }

    setSourceBackedTargetFilterId(initialSourceBackedTargetFilterId);
  }, [
    groupedSourceBackedPresets,
    initialSourceBackedTargetFilterId,
    sourceBackedTargetFilterId
  ]);

  function selectCategory(categoryId: QueryPresetCategoryId): void {
    onSelectCategory(categoryId);

    const firstPreset = getPresetsForCategory({
      availability: "simplified",
      categoryId
    })[0];

    if (firstPreset !== undefined) {
      onSelectPreset(firstPreset.id);
    }
  }

  function selectSourceBackedPreset(presetId: TargetRequirementPresetId): void {
    onSelectSourceBackedPreset(presetId);
  }

  return (
    <div className="preset-browser">
      <div
        className="preset-category-tabs"
        role="group"
        aria-label="Preset categories"
        aria-describedby="simplified-preset-category-summary"
      >
        {categories.map((category) => (
          <button
            className={
              category.id === selectedCategoryId
                ? "preset-category-tab preset-category-tab-active"
                : "preset-category-tab"
            }
            key={category.id}
            type="button"
            aria-pressed={category.id === selectedCategoryId}
            onClick={() => selectCategory(category.id)}
          >
            <span>{category.shortLabel}</span>
          </button>
        ))}
        <p
          className="explanation-muted"
          id="simplified-preset-category-summary"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          Showing {categories.find((category) => category.id === selectedCategoryId)?.shortLabel ?? "selected category"}: {presets.length} numeric presets.
        </p>
      </div>
      <div className="preset-grid" aria-label="Simplified query presets">
        {presets.map((preset) => {
          const isSelected =
            selectedTargetKind === "preset" && preset.id === selectedPresetId;

          return (
            <button
              className={isSelected ? "preset-card preset-card-active" : "preset-card"}
              key={preset.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectPreset(preset.id)}
            >
              <span className="preset-title">{preset.label}</span>
              <span className="preset-direction">
                {formatDirectionLabel(preset.targetDirectionKey)}
              </span>
              <span className="preset-intent">{preset.intent}</span>
              <span className="preset-detail">{preset.summary}</span>
            </button>
          );
        })}
      </div>

      <section
        className="simplified-source-backed-panel"
        aria-label="Source-backed targets"
      >
        <div className="pro-section-heading">
          <h3>Source-backed targets</h3>
        </div>
        <p className="explanation-muted">
          Choose a promoted semantic target, then run the solver for matching raw
          coordinates. Use the group filter to narrow the list; source and
          boundary details stay available below the selected target.
        </p>
        <details
          className="simplified-source-backed-details"
          aria-label="Source-backed target browser boundaries"
        >
          <summary>Source-backed browser boundaries</summary>
          <div className="inspection-scroll"><table aria-label="Scope by target">
            <thead><tr><th>Target</th><th>What the source covers</th></tr></thead>
            <tbody>
              <tr><th scope="row">No-smash</th><td>No-smash is scoped to Grounded Attacks / Standing / 5 - Neutral /
              LEFT_STICK.</td></tr>
              <tr><th scope="row">Grounded attacks</th><td>Grounded attack targets use promoted resolved outcome memberships
              and remain separate from no-smash exclusion.</td></tr>
              <tr><th scope="row">Movement</th><td>Movement targets use promoted Standing, Walking, Crouching,
              Running, Dashing including Dashing / Dash, Dash-to-run, and
              edge-qualified Dashing source contexts, and Airborne movement
              memberships.</td></tr>
              <tr><th scope="row">Walking</th><td>Walking source maps describe final resolved outcomes within the
              named Walking context; they do not model entering Walking state.</td></tr>
              <tr><th scope="row">Walking at the edge</th><td>Walking edge targets stay scoped to edge-marked Walking source maps
              only; they do not model ledge mechanics, generic edge eligibility,
              or Teeter behavior.</td></tr>
              <tr><th scope="row">Running</th><td>Running source maps describe final resolved outcomes within the
              Running context; they do not model entering Running state or
              dash-to-run transitions.</td></tr>
              <tr><th scope="row">Dashing</th><td>Non-edge Dashing targets remain distinct from the Dashing edge
              targets promoted for at-edge source contexts.</td></tr>
              <tr><th scope="row">Dashing at the edge</th><td>Dashing edge targets stay within the named Dashing / Dash at-edge
              source context and frame window only; they do not model entering
              Dash state, generic Dash behavior across all frames, Dash-to-run
              transition behavior, run-entry history, ledge-grab behavior,
              generic edge-state behavior outside the named source context, or
              character-specific behavior.</td></tr>
              <tr><th scope="row">Dash to run</th><td>Dash-to-run source maps stay within the named Dashing / Dash to Run
              source context, frame window, tap-jump setting, and edge qualifier
              only; they remain distinct from Dashing / Dash source maps.</td></tr>
              <tr><th scope="row">Airborne</th><td>Aerial source-backed targets stay under Aerial movement, including
              the approved Airborne / Run Off First 4F source qualifier.</td></tr>
              <tr><th scope="row">Run off</th><td>Run Off First 4F is not a separate movement state family.</td></tr>
              <tr><th scope="row">Movement state</th><td>Not stateful movement logic.</td></tr>
              <tr><th scope="row">Input strength</th><td>Not no-strong-input.</td></tr>
            </tbody>
          </table></div>
        </details>

        {sourceBackedPresets.length === 0 ? (
          <p className="explanation-muted">
            No promoted source-backed targets are available in this dataset.
          </p>
        ) : (
          <div aria-label="Simplified source-backed targets">
            <div
              className="source-backed-target-filter"
              aria-label="Source-backed target group filter"
            >
              <span className="source-backed-target-filter-label">Group filter</span>
              <div
                className="source-backed-target-filter-tabs"
                role="group"
                aria-label="Source-backed target groups"
                aria-describedby="source-backed-target-filter-summary"
              >
                {simplifiedSourceBackedTargetFilterOrder.map((filterId) => (
                  <button
                    className={
                      filterId === sourceBackedTargetFilterId
                        ? "source-backed-target-filter-tab source-backed-target-filter-tab-active"
                        : "source-backed-target-filter-tab"
                    }
                    key={filterId}
                    type="button"
                    aria-labelledby={`source-backed-target-filter-label-${filterId}`}
                    aria-pressed={filterId === sourceBackedTargetFilterId}
                    onClick={() => setSourceBackedTargetFilterId(filterId)}
                  >
                    <span id={`source-backed-target-filter-label-${filterId}`}>
                      {simplifiedSourceBackedTargetFilterMetadata[filterId].label}
                    </span>{" "}
                    <span
                      className="source-backed-target-filter-count"
                      id={`source-backed-target-filter-count-${filterId}`}
                    >
                      ({sourceBackedTargetCountByFilter.get(filterId) ?? 0}{" "}
                      {sourceBackedTargetCountByFilter.get(filterId) === 1
                        ? "target"
                        : "targets"})
                    </span>
                  </button>
                ))}
              </div>
              <p
                className="explanation-muted source-backed-target-filter-status"
                id="source-backed-target-filter-summary"
                role="status"
                aria-live="polite"
                aria-atomic="true"
              >
                Showing {simplifiedSourceBackedTargetFilterMetadata[sourceBackedTargetFilterId].label}: {sourceBackedTargetCountByFilter.get(sourceBackedTargetFilterId) ?? 0} source-backed targets.
              </p>
              {selectedSourceBackedPresetHiddenByFilter &&
              selectedSourceBackedGroupId !== undefined ? (
                <p className="explanation-muted source-backed-target-filter-status">
                  Selected target remains active in{" "}
                  {sourceBackedTargetGroupMetadata[selectedSourceBackedGroupId].label} even when
                  hidden by this filter.
                </p>
              ) : null}
            </div>

            {visibleSourceBackedTargetGroups.length === 0 ? (
              <p className="explanation-muted">
                No source-backed targets are available in this group.
              </p>
            ) : null}

            {visibleSourceBackedTargetGroups.map((group) => (
              <section
                className="source-backed-target-group"
                key={group.id}
                aria-label={`${group.label} targets`}
              >
                <div className="source-backed-target-group-heading">
                  <h4>{group.label}</h4>
                  <p className="explanation-muted">{group.description}</p>
                </div>
                <div className="preset-grid">
                  {group.presets.map((preset) => {
                    const isSelected =
                      selectedTargetKind === "source-backed-target" &&
                      preset.id === selectedSourceBackedPresetId;

                    return (
                      <button
                        className={
                          isSelected
                            ? "preset-card preset-card-active"
                            : "preset-card"
                        }
                        key={preset.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => selectSourceBackedPreset(preset.id)}
                      >
                        <span className="preset-title">{preset.label}</span>
                        <span className="preset-direction">
                          {formatDirectionLabel(
                            preset.queryPreview.target_direction_key
                          )}
                        </span>
                        <span className="preset-intent">{preset.description}</span>
                        <span className="preset-detail">
                          {preset.counts.sourceBackedSemanticRequirementCount}{" "}
                          source-backed semantic requirement(s)
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}

        {selectedSourceBackedPreset === undefined ? null : (
          <section
            className="source-backed-selected-summary"
            aria-label="Selected source-backed target summary"
          >
            <p className="section-label">Selected source-backed target</p>
            <h4>{selectedSourceBackedPreset.label}</h4>
            {selectedSourceBackedTargetExplanation === undefined ? null : (
              <dl className="source-backed-selected-summary-grid">
                <div>
                  <dt>Target role</dt>
                  <dd>Source-backed semantic target</dd>
                </div>
                <div>
                  <dt>Hard solver requirements</dt>
                  <dd>
                    {selectedSourceBackedPreset.counts.hardRequirementCount}{" "}
                    mandatory requirement(s)
                  </dd>
                </div>
                <div>
                  <dt>Ranking objectives</dt>
                  <dd>
                    {selectedSourceBackedPreset.counts.softObjectiveCount === 0
                      ? "None configured"
                      : `${selectedSourceBackedPreset.counts.softObjectiveCount} ranking objective(s)`}
                  </dd>
                </div>
                <div>
                  <dt>Group</dt>
                  <dd>
                    {selectedSourceBackedTargetExplanation.groupLabel ??
                      "Other source-backed"}
                  </dd>
                </div>
                <div>
                  <dt>Direction</dt>
                  <dd>{selectedSourceBackedTargetExplanation.targetDirectionLabel}</dd>
                </div>
                <div>
                  <dt>Source-backed membership label(s)</dt>
                  <dd>
                    {selectedSourceBackedTargetExplanation.requiredSourceOutcomeLabels.join(
                      ", "
                    ) || "Unavailable"}
                  </dd>
                </div>
                <div>
                  <dt>Scope</dt>
                  <dd>
                    {selectedSourceBackedTargetExplanation.scopeLabels.join("; ") ||
                      "Unavailable"}
                  </dd>
                </div>
                <div>
                  <dt>Constraint basis</dt>
                  <dd>Promoted source-backed membership over dataset output_id</dd>
                </div>
              </dl>
            )}
            <p className="explanation-muted">
              This selected target constrains dataset/runtime output_id membership. The
              solver still returns a raw coordinate to save into the profile.
            </p>
          </section>
        )}

        {selectedSourceBackedPreset === undefined ? null : (
          <details
            className="simplified-source-backed-details"
            aria-label="Source-backed target details"
          >
            <summary>Source and boundary details</summary>
            <div className="simplified-source-backed-details-content">
              <p className="explanation-muted">{selectedSourceBackedPreset.safeReason}</p>
              {boundaryNotes.size > 0 && <section className="inspection-section">
                <h4>What this target covers</h4>
                <ul className="explanation-notes inspection-scroll">
                  {[...boundaryNotes].map(note => <li key={note}>{note}</li>)}
                </ul>
              </section>}
              {authorityNotes.length > 0 && <section className="inspection-section">
                <h4>Evidence and limitations</h4>
                <ul className="explanation-notes inspection-scroll">
                  {authorityNotes.map(note => <li key={note}>{note}</li>)}
                </ul>
              </section>}
              <section className="inspection-section" aria-label="Advanced source-backed source ids">
                <h4>Advanced source IDs</h4>
                <div className="inspection-tags">{selectedSourceBackedPreset.sourceLabels.map(label=>
                  <span key={label}>{label}</span>)}</div>
              </section>
              {!!selectedSourceBackedTargetExplanation?.sourceReferences.length && (
                <section className="inspection-section" aria-label="Advanced source-backed references">
                  <h4>Advanced source references</h4>
                  {selectedSourceBackedTargetExplanation.sourceReferences.map((reference,index)=>(
                    <dl key={index} className="inspection-facts">
                      <div><dt>Registry</dt><dd>{reference.registryId ?? "registry unavailable"}</dd></div>
                      <div><dt>Source</dt><dd>{reference.sourceId ?? "source_id unavailable"}</dd></div>
                      <div><dt>Map variant</dt><dd>{reference.mapVariantId ?? "map_variant_id unavailable"}</dd></div>
                      <div><dt>Outcome</dt><dd>{reference.sourceOutcomeLabel ?? "source outcome unavailable"}</dd></div>
                      {reference.edgeContext !== undefined && <div><dt>Edge</dt><dd>{String(reference.edgeContext)}</dd></div>}
                      {reference.dashContext !== undefined && <div><dt>Dash</dt><dd>{reference.dashContext}</dd></div>}
                      {reference.airContext !== undefined && <div><dt>Air</dt><dd>{reference.airContext}</dd></div>}
                      {reference.frameWindow !== undefined && <div><dt>Frame window</dt><dd>{reference.frameWindow}</dd></div>}
                      {reference.tapJump !== undefined && <div><dt>Tap jump</dt><dd>{String(reference.tapJump)}</dd></div>}
                    </dl>
                  ))}
                </section>
              )}
            </div>
          </details>
        )}
      </section>
    </div>
  );
}

function ProSolverControls({
  buildResult,
  dataset,
  onApplyTargetRequirementPreset,
  onLoadMovementCompoundPreset,
  onSeedFromPreset,
  onSelectTargetRequirementCategory,
  onSelectTargetRequirementPreset,
  onSelectedMovementCompoundPresetIdChange,
  onSelectedPresetIdChange,
  onStateChange,
  onTargetDirectionChange,
  targetRequirementPresetCategoryId,
  targetRequirementPresetViewModels,
  selectedMovementCompoundPresetId,
  selectedPresetId,
  selectedTargetRequirementPresetId,
  state
}: {
  dataset: IndexedDataset;
  state: ProQueryState;
  buildResult: ProQueryBuildResult;
  targetRequirementPresetCategoryId: TargetRequirementPresetCategoryId;
  targetRequirementPresetViewModels: ReturnType<
    typeof buildTargetRequirementPresetViewModels
  >;
  selectedMovementCompoundPresetId: MovementCompoundPresetId;
  selectedPresetId: SimplifiedQueryPresetId;
  selectedTargetRequirementPresetId: TargetRequirementPresetId;
  onStateChange: (state: ProQueryState) => void;
  onSelectTargetRequirementCategory: (
    categoryId: TargetRequirementPresetCategoryId
  ) => void;
  onSelectTargetRequirementPreset: (presetId: TargetRequirementPresetId) => void;
  onApplyTargetRequirementPreset: () => void;
  onSelectedMovementCompoundPresetIdChange: (
    presetId: MovementCompoundPresetId
  ) => void;
  onSelectedPresetIdChange: (presetId: SimplifiedQueryPresetId) => void;
  onTargetDirectionChange: (directionKey: DirectionKey) => void;
  onSeedFromPreset: () => void;
  onLoadMovementCompoundPreset: () => void;
}): ReactElement {
  function updateRange(
    section: "rawRanges" | "effectiveRanges" | "scalarMetricRanges",
    key: string,
    edge: keyof NumericRangeState,
    value: string
  ): void {
    if (section === "rawRanges") {
      const axis = key as keyof ProQueryState["hardConstraints"]["rawRanges"];
      onStateChange({
        ...state,
        hardConstraints: {
          ...state.hardConstraints,
          rawRanges: {
            ...state.hardConstraints.rawRanges,
            [axis]: {
              ...state.hardConstraints.rawRanges[axis],
              [edge]: value
            }
          }
        }
      });
      return;
    }

    if (section === "effectiveRanges") {
      const field = key as keyof ProQueryState["hardConstraints"]["effectiveRanges"];
      onStateChange({
        ...state,
        hardConstraints: {
          ...state.hardConstraints,
          effectiveRanges: {
            ...state.hardConstraints.effectiveRanges,
            [field]: {
              ...state.hardConstraints.effectiveRanges[field],
              [edge]: value
            }
          }
        }
      });
      return;
    }

    const metricId = key as ScalarMetricId;
    onStateChange({
      ...state,
      hardConstraints: {
        ...state.hardConstraints,
        scalarMetricRanges: {
          ...state.hardConstraints.scalarMetricRanges,
          [metricId]: {
            ...state.hardConstraints.scalarMetricRanges[metricId],
            [edge]: value
          }
        }
      }
    });
  }

  function updateObjective(
    index: number,
    patch: Partial<ProObjectiveState>
  ): void {
    onStateChange({
      ...state,
      objectives: state.objectives.map((objective, objectiveIndex) =>
        objectiveIndex === index
          ? {
              ...objective,
              ...patch
            }
          : objective
      )
    });
  }

  function addObjective(): void {
    onStateChange({
      ...state,
      objectives: [
        ...state.objectives,
        createProObjectiveState(allocateNextProObjectiveId(state.objectives))
      ]
    });
  }

  function removeObjective(index: number): void {
    const nextObjectives = state.objectives.filter(
      (_objective, objectiveIndex) => objectiveIndex !== index
    );

    onStateChange({
      ...state,
      objectives:
        nextObjectives.length === 0
          ? [createProObjectiveState("objective-1")]
          : nextObjectives
    });
  }

  const semanticMapVariants = dataset.getMapVariants();
  const selectedSemanticMap =
    state.hardConstraints.resolvedOutcome.mapVariantId ||
    semanticMapVariants[0]?.map_variant_id ||
    "";
  const semanticOutcomeLabels =
    selectedSemanticMap.length === 0 ? [] : dataset.getOutcomeLabels(selectedSemanticMap);
  const selectedSemanticOutcome =
    state.hardConstraints.resolvedOutcome.outcomeLabel ||
    semanticOutcomeLabels[0] ||
    "";

  function updateResolvedOutcome(
    patch: Partial<ProQueryState["hardConstraints"]["resolvedOutcome"]>
  ): void {
    const nextEnabled = patch.enabled ?? state.hardConstraints.resolvedOutcome.enabled;
    onStateChange({
      ...state,
      hardConstraints: {
        ...state.hardConstraints,
        resolvedOutcome: {
          ...state.hardConstraints.resolvedOutcome,
          mapVariantId: selectedSemanticMap,
          outcomeLabel: selectedSemanticOutcome,
          ...patch
        },
        additionalResolvedOutcomes: nextEnabled
          ? state.hardConstraints.additionalResolvedOutcomes
          : []
      }
    });
  }

  const selectedMovementCompoundPreset = getMovementCompoundPreset(
    selectedMovementCompoundPresetId
  );
  const movementCompoundOverlapSummary = useMemo(
    () =>
      summarizeMovementRequirementOverlap(
        dataset,
        selectedMovementCompoundPreset.compoundRequirement.requirements
      ),
    [dataset, selectedMovementCompoundPreset]
  );
  const loadedResolvedOutcomeConstraints = [
    ...(state.hardConstraints.resolvedOutcome.enabled
      ? [
          {
            kind: "resolved_outcome" as const,
            map_variant_id: state.hardConstraints.resolvedOutcome.mapVariantId,
            outcome_label: state.hardConstraints.resolvedOutcome.outcomeLabel,
            operator: state.hardConstraints.resolvedOutcome.operator
          }
        ]
      : []),
    ...state.hardConstraints.additionalResolvedOutcomes
  ].filter(
    (constraint) =>
      constraint.map_variant_id.length > 0 && constraint.outcome_label.length > 0
  );

  return (
    <div className="pro-query-builder">
      <TargetRequirementPresetPanel
        activeCategoryId={targetRequirementPresetCategoryId}
        presets={targetRequirementPresetViewModels}
        selectedPresetId={selectedTargetRequirementPresetId}
        onApplyPreset={onApplyTargetRequirementPreset}
        onSelectCategory={onSelectTargetRequirementCategory}
        onSelectPreset={onSelectTargetRequirementPreset}
      />

      <div className="pro-toolbar">
        <label>
          <span>Target direction</span>
          <select
            value={state.targetDirection}
            onChange={(event) =>
              onTargetDirectionChange(Number(event.target.value) as DirectionKey)
            }
          >
            {directionKeys.map((directionKey) => (
              <option key={directionKey} value={directionKey}>
                {formatDirectionLabel(directionKey)}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Preset seed</span>
          <select
            value={selectedPresetId}
            onChange={(event) =>
              onSelectedPresetIdChange(event.target.value as SimplifiedQueryPresetId)
            }
          >
            {queryPresetCategories.map((category) => {
              const presets = getPresetsForAvailability("pro").filter(
                (preset) => preset.categoryId === category.id
              );

              if (presets.length === 0) {
                return null;
              }

              return (
                <optgroup key={category.id} label={category.label}>
                  {presets.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.shortLabel}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
        </label>

        <button className="quiet-button" type="button" onClick={onSeedFromPreset}>
          Load preset into pro
        </button>
      </div>

      <section
        className="pro-control-section"
        aria-label="Compound source-backed movement requirements"
      >
        <div className="pro-section-heading">
          <h3>Compound source-backed movement requirements</h3>
        </div>
        <p>
          All child requirements use exact final resolved outcome memberships over
          output_id.
        </p>
        <p>Not stateful movement logic.</p>
        <div className="pro-toolbar">
          <label>
            <span>Movement compound preset</span>
            <select
              aria-label="Movement compound preset"
              value={selectedMovementCompoundPresetId}
              onChange={(event) =>
                onSelectedMovementCompoundPresetIdChange(
                  event.target.value as MovementCompoundPresetId
                )
              }
            >
              {listMovementCompoundPresets().map((preset) => (
                <option key={preset.presetId} value={preset.presetId}>
                  {preset.shortLabel}
                </option>
              ))}
            </select>
          </label>
          <button
            className="quiet-button"
            type="button"
            onClick={onLoadMovementCompoundPreset}
          >
            Load movement compound preset
          </button>
        </div>
        <div className="query-summary" aria-label="Movement compound preset summary">
          <dl className="query-summary-list">
            <div>
              <dt>Preset</dt>
              <dd>{selectedMovementCompoundPreset.label}</dd>
            </div>
            <div>
              <dt>Direction</dt>
              <dd>{formatDirectionLabel(selectedMovementCompoundPreset.targetDirectionKey)}</dd>
            </div>
            <div>
              <dt>Child requirements</dt>
              <dd>
                {selectedMovementCompoundPreset.compoundRequirement.requirements
                  .map((requirement) => requirement.label)
                  .join("; ")}
              </dd>
            </div>
            <div>
              <dt>Loaded constraints</dt>
              <dd>
                {loadedResolvedOutcomeConstraints.length === 0
                  ? "None loaded in current pro query"
                  : loadedResolvedOutcomeConstraints
                      .map(
                        (constraint) =>
                          `${constraint.map_variant_id} ${
                            constraint.operator === "EQUALS" ? "=" : "!="
                          } ${constraint.outcome_label}`
                      )
                      .join("; ")}
              </dd>
            </div>
            <div>
              <dt>Intersection</dt>
              <dd>
                {formatInteger(movementCompoundOverlapSummary.intersectionOutputIdCount)}{" "}
                output_id(s)
              </dd>
            </div>
            <div>
              <dt>Union</dt>
              <dd>
                {formatInteger(movementCompoundOverlapSummary.unionOutputIdCount)} output_id(s)
              </dd>
            </div>
            <div>
              <dt>Sample intersection output_id</dt>
              <dd>
                {movementCompoundOverlapSummary.sampleIntersectionOutputIds.join(", ") ||
                  "none"}
              </dd>
            </div>
            <div>
              <dt>Raw matches</dt>
              <dd>
                {formatInteger(movementCompoundOverlapSummary.rawIntersectionMatchedCount)} raw
                coordinate(s)
              </dd>
            </div>
            <div>
              <dt>Sample raw coords</dt>
              <dd>
                {formatRawCoordList(
                  movementCompoundOverlapSummary.sampleIntersectionRawCoords
                )}
              </dd>
            </div>
            <div>
              <dt>Boundary</dt>
              <dd>
                Computed as membership output_id set intersection; raw samples are
                raw coords whose output_id is in that intersection.
              </dd>
            </div>
            <div>
              <dt>Per requirement counts</dt>
              <dd>
                {movementCompoundOverlapSummary.perRequirementOutputIdCounts
                  .map(
                    (row) =>
                      `${row.requirementId} (${row.operator}, ${row.outputIdCount} output_id)`
                  )
                  .join("; ")}
              </dd>
            </div>
            <div>
              <dt>Limitations</dt>
              <dd>{movementCompoundOverlapSummary.limitations.join(" ")}</dd>
            </div>
          </dl>
          {movementCompoundOverlapSummary.diagnostics.length > 0 ? (
            <ul className="query-errors" aria-label="Movement compound diagnostics">
              {movementCompoundOverlapSummary.diagnostics.map((diagnostic) => (
                <li
                  key={`${diagnostic.code}:${diagnostic.message}:${diagnostic.requirement_id ?? "global"}`}
                >
                  {diagnostic.severity}: {diagnostic.code} - {diagnostic.message}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>

      <PresetSeedSummary presetId={selectedPresetId} />

      <section className="pro-control-section" aria-label="Raw constraints">
        <div className="pro-section-heading">
          <h3>Raw constraints</h3>
        </div>
        <div className="pro-exact-grid">
          <NumberInput
            label="Exact raw X"
            value={state.hardConstraints.exactRawCoord.rawX}
            onChange={(value) =>
              onStateChange({
                ...state,
                hardConstraints: {
                  ...state.hardConstraints,
                  exactRawCoord: {
                    ...state.hardConstraints.exactRawCoord,
                    rawX: value
                  }
                }
              })
            }
          />
          <NumberInput
            label="Exact raw Y"
            value={state.hardConstraints.exactRawCoord.rawY}
            onChange={(value) =>
              onStateChange({
                ...state,
                hardConstraints: {
                  ...state.hardConstraints,
                  exactRawCoord: {
                    ...state.hardConstraints.exactRawCoord,
                    rawY: value
                  }
                }
              })
            }
          />
        </div>
        <RangeInput
          label="Raw X"
          range={state.hardConstraints.rawRanges.raw_x}
          onMinChange={(value) => updateRange("rawRanges", "raw_x", "min", value)}
          onMaxChange={(value) => updateRange("rawRanges", "raw_x", "max", value)}
        />
        <RangeInput
          label="Raw Y"
          range={state.hardConstraints.rawRanges.raw_y}
          onMinChange={(value) => updateRange("rawRanges", "raw_y", "min", value)}
          onMaxChange={(value) => updateRange("rawRanges", "raw_y", "max", value)}
        />
      </section>

      <section className="pro-control-section" aria-label="Effective constraints">
        <div className="pro-section-heading">
          <h3>Effective constraints</h3>
        </div>
        <div className="pro-range-grid">
          {effectiveFieldIds.map((field) => (
            <RangeInput
              key={field}
              label={formatEffectiveFieldLabel(field)}
              range={state.hardConstraints.effectiveRanges[field]}
              onMinChange={(value) =>
                updateRange("effectiveRanges", field, "min", value)
              }
              onMaxChange={(value) =>
                updateRange("effectiveRanges", field, "max", value)
              }
            />
          ))}
        </div>
      </section>

      <section className="pro-control-section" aria-label="Scalar metric constraints">
        <div className="pro-section-heading">
          <h3>Scalar metric constraints</h3>
        </div>
        <div className="pro-range-grid pro-range-grid-wide">
          {scalarMetricIds.map((metricId) => (
            <RangeInput
              key={metricId}
              label={formatMetricLabel(metricId)}
              range={state.hardConstraints.scalarMetricRanges[metricId]}
              onMinChange={(value) =>
                updateRange("scalarMetricRanges", metricId, "min", value)
              }
              onMaxChange={(value) =>
                updateRange("scalarMetricRanges", metricId, "max", value)
              }
            />
          ))}
        </div>
      </section>

      <section className="pro-control-section" aria-label="Semantic outcome constraints">
        <div className="pro-section-heading">
          <h3>Semantic outcome constraint</h3>
        </div>
        {semanticMapVariants.length === 0 ? (
          <div className="state-block solver-empty">No semantic maps loaded.</div>
        ) : (
          <div className="semantic-constraint-grid">
            <label className="objective-enable">
              <input
                type="checkbox"
                checked={state.hardConstraints.resolvedOutcome.enabled}
                onChange={(event) =>
                  updateResolvedOutcome({
                    enabled: event.target.checked
                  })
                }
              />
              <span>Enabled</span>
            </label>
            <label>
              <span>Map</span>
              <select
                value={selectedSemanticMap}
                onChange={(event) => {
                  const nextMapVariantId = event.target.value;
                  const nextOutcome =
                    dataset.getOutcomeLabels(nextMapVariantId)[0] ?? "";
                  updateResolvedOutcome({
                    mapVariantId: nextMapVariantId,
                    outcomeLabel: nextOutcome
                  });
                }}
              >
                {semanticMapVariants.map((mapVariant) => (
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
              <span>Operator</span>
              <select
                value={state.hardConstraints.resolvedOutcome.operator}
                onChange={(event) =>
                  updateResolvedOutcome({
                    operator: event.target.value as "EQUALS" | "NOT_EQUALS"
                  })
                }
              >
                <option value="EQUALS">Equals</option>
                <option value="NOT_EQUALS">Does not equal</option>
              </select>
            </label>
            <label>
              <span>Outcome</span>
              <select
                value={selectedSemanticOutcome}
                onChange={(event) =>
                  updateResolvedOutcome({
                    outcomeLabel: event.target.value
                  })
                }
              >
                {semanticOutcomeLabels.map((outcomeLabel) => (
                  <option key={outcomeLabel} value={outcomeLabel}>
                    {outcomeLabel}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </section>

      <section className="pro-control-section" aria-label="Soft objectives">
        <div className="pro-section-heading">
          <h3>Soft objectives</h3>
          <button className="quiet-button" type="button" onClick={addObjective}>
            Add objective
          </button>
        </div>
        <div className="objective-list">
          {state.objectives.map((objective, index) => (
            <ObjectiveControl
              key={objective.id}
              objective={objective}
              canRemove={state.objectives.length > 1}
              onChange={(patch) => updateObjective(index, patch)}
              onRemove={() => removeObjective(index)}
            />
          ))}
        </div>
      </section>

      <ProQuerySummaryPanel buildResult={buildResult} />
    </div>
  );
}

function PresetSeedSummary({
  presetId
}: {
  presetId: SimplifiedQueryPresetId;
}): ReactElement {
  const preset = getSimplifiedQueryPreset(presetId);

  return (
    <section className="preset-seed-summary" aria-label="Selected preset seed">
      <div>
        <span className="preset-seed-label">{preset.shortLabel}</span>
        <strong>{preset.label}</strong>
      </div>
      <span>{formatDirectionLabel(preset.targetDirectionKey)}</span>
      <span>{preset.summary}</span>
    </section>
  );
}

function NumberInput({
  ariaLabel,
  label,
  onChange,
  placeholder = "Optional",
  value
}: {
  label: string;
  value: string;
  ariaLabel?: string;
  placeholder?: string;
  onChange: (value: string) => void;
}): ReactElement {
  return (
    <label>
      <span>{label}</span>
      <input
        aria-label={ariaLabel}
        inputMode="decimal"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function RangeInput({
  label,
  onMaxChange,
  onMinChange,
  range
}: {
  label: string;
  range: NumericRangeState;
  onMinChange: (value: string) => void;
  onMaxChange: (value: string) => void;
}): ReactElement {
  return (
    <div className="range-control">
      <span>{label}</span>
      <NumberInput
        label="Min"
        ariaLabel={`${label} min`}
        placeholder="Min"
        value={range.min}
        onChange={onMinChange}
      />
      <NumberInput
        label="Max"
        ariaLabel={`${label} max`}
        placeholder="Max"
        value={range.max}
        onChange={onMaxChange}
      />
    </div>
  );
}

function ObjectiveControl({
  canRemove,
  objective,
  onChange,
  onRemove
}: {
  objective: ProObjectiveState;
  canRemove: boolean;
  onChange: (patch: Partial<ProObjectiveState>) => void;
  onRemove: () => void;
}): ReactElement {
  return (
    <div className="objective-row">
      <label className="objective-enable">
        <input
          type="checkbox"
          checked={objective.enabled}
          onChange={(event) => onChange({ enabled: event.target.checked })}
        />
        <span>Enabled</span>
      </label>

      <label>
        <span>Goal</span>
        <select
          value={objective.goal}
          onChange={(event) =>
            onChange({ goal: event.target.value as ProObjectiveState["goal"] })
          }
        >
          {objectiveGoals.map((goal) => (
            <option key={goal} value={goal}>
              {formatObjectiveGoal(goal)}
            </option>
          ))}
        </select>
      </label>

      <label>
        <span>Source type</span>
        <select
          value={objective.sourceKind}
          onChange={(event) =>
            onChange({
              sourceKind: event.target.value as ProObjectiveState["sourceKind"]
            })
          }
        >
          {numericSourceKinds.map((sourceKind) => (
            <option key={sourceKind} value={sourceKind}>
              {sourceKind === "effective_field" ? "Effective field" : "Scalar metric"}
            </option>
          ))}
        </select>
      </label>

      {objective.sourceKind === "effective_field" ? (
        <label>
          <span>Effective source</span>
          <select
            value={objective.effectiveField}
            onChange={(event) =>
              onChange({
                effectiveField: event.target.value as EffectiveFieldId
              })
            }
          >
            {effectiveFieldIds.map((field) => (
              <option key={field} value={field}>
                {formatEffectiveFieldLabel(field)}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label>
          <span>Metric source</span>
          <select
            value={objective.scalarMetricId}
            onChange={(event) =>
              onChange({
                scalarMetricId: event.target.value as ScalarMetricId
              })
            }
          >
            {scalarMetricIds.map((metricId) => (
              <option key={metricId} value={metricId}>
                {formatMetricLabel(metricId)}
              </option>
            ))}
          </select>
        </label>
      )}

      <NumberInput
        label="Weight"
        placeholder="Weight"
        value={objective.weight}
        onChange={(value) => onChange({ weight: value })}
      />

      {objective.goal === "TARGET" ? (
        <NumberInput
          label="Target"
          placeholder="Target"
          value={objective.targetValue}
          onChange={(value) => onChange({ targetValue: value })}
        />
      ) : null}

      <button
        className="quiet-button"
        type="button"
        disabled={!canRemove}
        onClick={onRemove}
      >
        Remove
      </button>
    </div>
  );
}

function ProQuerySummaryPanel({
  buildResult
}: {
  buildResult: ProQueryBuildResult;
}): ReactElement {
  const { summary } = buildResult;

  return (
    <section className="query-summary" aria-label="Pro query summary">
      <div className="pro-section-heading">
        <h3>Query preview</h3>
        <span
          className={
            buildResult.status === "success"
              ? "query-status query-status-ready"
              : "query-status query-status-error"
          }
        >
          {buildResult.status === "success" ? "Ready to run" : "Needs changes"}
        </span>
      </div>
      <dl className="query-summary-list">
        <div>
          <dt>Direction</dt>
          <dd>{formatDirectionLabel(summary.targetDirection)}</dd>
        </div>
        <div>
          <dt>Hard constraints</dt>
          <dd>
            {summary.hardConstraintLabels.length === 0
              ? "None"
              : summary.hardConstraintLabels.join("; ")}
          </dd>
        </div>
        <div>
          <dt>Soft objectives</dt>
          <dd>
            {summary.softObjectiveLabels.length === 0
              ? "None"
              : summary.softObjectiveLabels.join("; ")}
          </dd>
        </div>
      </dl>
      {buildResult.status === "error" ? (
        <ul className="query-errors" aria-label="Pro query validation errors">
          {buildResult.errors.map((validationError) => (
            <li key={validationError}>{validationError}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function SolverQuerySummaryPanel({
  summary,
  isPreviousRun
}: {
  summary: SolverQuerySummaryViewModel;
  isPreviousRun: boolean;
}): ReactElement {
  return (
    <details
      className="query-summary"
      aria-label={
        isPreviousRun ? "Previous solver run query summary" : "Active solver query summary"
      }
    >
      <summary className="pro-section-heading">
        <h3>Why this coordinate matches</h3>
      <span
        className={
          isPreviousRun
            ? "query-status query-status-previous"
            : summary.status === "ready"
              ? "query-status query-status-ready"
              : "query-status query-status-error"
        }
      >
          {isPreviousRun
            ? "Previous run"
            : summary.status === "ready"
              ? "Ready/ran"
              : "Unavailable"}
        </span>
      </summary>
      <p className="explanation-muted">{summary.queryLabel}</p>
      <dl className="query-summary-list">
        <div>
          <dt>Query ID</dt>
          <dd>{summary.queryId}</dd>
        </div>
        <div>
          <dt>Dataset</dt>
          <dd>{summary.datasetId}</dd>
        </div>
        <div>
          <dt>Input source</dt>
          <dd>{summary.inputSource}</dd>
        </div>
        <div>
          <dt>Direction</dt>
          <dd>{summary.targetDirectionLabel}</dd>
        </div>
        <div>
          <dt>Search space</dt>
          <dd>{summary.searchSpace}</dd>
        </div>
      </dl>

      <QueryRequirementRows
        title="Hard constraints"
        emptyText="No hard constraints configured."
        rows={summary.hardConstraintRows}
      />
      <QueryRequirementRows
        title="Soft objectives"
        emptyText="No soft objectives configured."
        rows={summary.softObjectiveRows}
      />
      <QueryRequirementRows
        title="Source-backed semantic requirements"
        emptyText="No source-backed semantic requirements are active in this query."
        rows={summary.sourceBackedSemanticRows}
      />

      <section className="explanation-section" aria-label="Query boundary notes">
        <h4>Boundary notes</h4>
        <ul className="explanation-notes">
          {summary.boundaryNotes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </section>
    </details>
  );
}

function QueryRequirementRows({
  emptyText,
  rows,
  title
}: {
  title: string;
  emptyText: string;
  rows: readonly {
    id: string;
    label: string;
    summary: string;
    classifications: readonly string[];
    sourceDetail?: string;
  }[];
}): ReactElement {
  return (
    <section className="explanation-section" aria-label={title}>
      <h4>{title}</h4>
      {rows.length === 0 ? (
        <p className="explanation-muted">{emptyText}</p>
      ) : (
        <div className="explanation-rows">
          {rows.map((row) => (
            <div className="explanation-row" key={row.id}>
              <div>
                <span className="explanation-row-label">{row.label}</span>
                <span className="explanation-row-detail">{row.summary}</span>
                <span className="explanation-row-detail">
                  {row.classifications.join(" / ")}
                </span>
                {row.sourceDetail === undefined ? null : (
                  <span className="explanation-row-note">{row.sourceDetail}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function SolverResultSummary({
  activeModifierId,
  activeModifierLabel,
  dataset,
  profile,
  solverRun,
  isPreviousRun,
  pendingRunDescription,
  activeCandidateKey,
  onActivateCandidate,
  onSaveCandidate,
  onSelectCandidate,
  profileAssignmentCount,
  selectedProfileDirectionKey,
  workflowMode
}: {
  dataset: IndexedDataset;
  profile: Profile;
  activeModifierId: string;
  activeModifierLabel: string;
  solverRun: SolverRunSnapshot | undefined;
  isPreviousRun: boolean;
  pendingRunDescription: string;
  activeCandidateKey: string | undefined;
  onActivateCandidate: (candidateKey: string) => void;
  onSaveCandidate: (assignment: SaveCandidateAssignment) => void;
  onSelectCandidate: (selection: ViewerSelection) => void;
  profileAssignmentCount: number;
  selectedProfileDirectionKey: DirectionKey;
  workflowMode: SolverWorkflowMode;
}): ReactElement {
  if (solverRun === undefined) {
    return (
      <div className="state-block solver-empty" role="status" aria-live="polite">
        {workflowMode === "simplified"
          ? "Choose a target, then run it to get a recommended coordinate."
          : "No query has been run in this session."}
      </div>
    );
  }

  const { query, result } = solverRun;
  const runLabel =
    solverRun.source.mode === "simplified"
      ? solverRun.source.shortLabel
      : "Ran pro query";
  const runTargetLabel =
    solverRun.source.mode === "simplified"
      ? solverRun.source.label
      : "Custom pro query";
  const runTargetLabelText =
    solverRun.source.mode === "simplified"
      ? solverRun.source.targetKind === "source-backed-target"
        ? "Run source-backed target"
        : "Run preset"
      : "Run query";
  const topCandidates = result.candidates.slice(0, 8);
  const activeCandidate = getActiveCandidate(result, activeCandidateKey);
  const activeKey =
    activeCandidate === undefined ? undefined : candidateKey(activeCandidate);
  const explanation =
    activeCandidate === undefined
      ? undefined
      : buildCandidateExplanationViewModel({
          candidate: activeCandidate,
          dataset,
          query,
          result
        });
  const selectedSourceBackedTargetExplanation =
    solverRun.source.mode !== "simplified" ||
    solverRun.source.targetKind !== "source-backed-target" ||
    solverRun.source.targetRequirementPresetId === undefined
      ? undefined
      : buildSourceBackedTargetExplanation({
          dataset,
          preset: getTargetRequirementPreset(
            solverRun.source.targetRequirementPresetId,
            { dataset }
          )
        });
  const relevantMetricIds = getQueryRelevantMetricIds(query);
  const resultStatusMessage = buildResultStatusMessage({
    result,
    workflowMode
  });
  const saveIntent =
    activeCandidate === undefined
      ? undefined
      : buildSolverSaveIntent({
          profile,
          dataset,
          activeModifierId,
          activeModifierLabel,
          targetDirectionKey: selectedProfileDirectionKey,
          candidateRawCoord: activeCandidate.raw_coord,
          candidateOutputId: activeCandidate.output_id
        });

  return (
    <div className="solver-results">
      {isPreviousRun ? (
        <div className="state-block solver-previous-run" role="status" aria-live="polite">
          <p>Results from a previous run. Current controls have changed; run again to update these results.</p>
          <p>{pendingRunDescription}</p>
        </div>
      ) : null}
      <div className="state-block" role="status" aria-live="polite">
        {resultStatusMessage}
      </div>
      <div className="solver-summary" aria-label="Solver result summary">
        <span>Evaluated raw coordinates: {formatInteger(result.candidates_evaluated)}</span>
        <span>Feasible matches: {formatInteger(result.feasible_count)}</span>
        {workflowMode === "pro" && activeCandidate !== undefined ? (
          <span>Active candidate: {formatCandidateRawCoord(activeCandidate)}</span>
        ) : null}
        {workflowMode === "pro" ? (
          <button
            className="quiet-button"
            type="button"
            disabled={activeCandidate === undefined}
            onClick={() => {
              saveCandidateToProfile(
                activeModifierId,
                selectedProfileDirectionKey,
                activeCandidate,
                onSaveCandidate
              );
            }}
          >
            {saveIntent === undefined
              ? `Save assignment to ${activeModifierLabel} / ${formatDirectionLabel(
                  selectedProfileDirectionKey
                )}`
              : formatSaveActionButtonLabel(saveIntent)}
          </button>
        ) : null}
      </div>

      {workflowMode === "pro" && saveIntent !== undefined ? (
        <SolverSaveIntentPanel intent={saveIntent} />
      ) : null}

      {workflowMode === "simplified" ? (
        <RecommendedCandidatePanel
          activeCandidate={activeCandidate}
          dataset={dataset}
          explanation={explanation}
          profile={profile}
          selectedTargetLabel={runTargetLabel}
          selectedTargetLabelText={runTargetLabelText}
          query={query}
          result={result}
          runLabel={runLabel}
          runSnapshot={solverRun}
          selectedProfileDirectionKey={selectedProfileDirectionKey}
          {...(selectedSourceBackedTargetExplanation === undefined
            ? {}
            : {
                selectedSourceBackedTargetExplanation
              })}
          onSaveCandidate={onSaveCandidate}
          activeModifierId={activeModifierId}
          activeModifierLabel={activeModifierLabel}
        />
      ) : null}

      {result.feasible_count > 0 ? (
        <p className="solver-result-count">
          Showing {formatInteger(topCandidates.length)} of {formatInteger(result.feasible_count)} feasible matches.
        </p>
      ) : null}

      <div className="solver-output-grid">
        {topCandidates.length === 0 ? (
          <div className="state-block solver-empty" role="status" aria-live="polite">
            {buildNoResultsMessage({
              result,
              workflowMode
            })}
          </div>
        ) : workflowMode === "pro" ? (
          <ProCandidateTable
            activeKey={activeKey}
            candidates={topCandidates}
            dataset={dataset}
            metricIds={relevantMetricIds}
            onActivateCandidate={onActivateCandidate}
            onSelectCandidate={onSelectCandidate}
          />
        ) : (
          <ol className="candidate-list" aria-label="Simplified candidate list">
            {topCandidates.map((candidate, index) => {
              const key = candidateKey(candidate);
              const isActive = key === activeKey;
              const outputId =
                candidate.output_id ?? dataset.getOutputIdForRawCoord(candidate.raw_coord);
              const effectiveOutput =
                outputId === undefined ? undefined : dataset.getEffectiveOutput(outputId);

              return (
                <li key={key}>
                  <button
                    className={
                      isActive
                        ? "candidate-button candidate-button-active"
                        : "candidate-button"
                    }
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      onActivateCandidate(key);
                      onSelectCandidate({
                        kind: "raw",
                        rawCoord: candidate.raw_coord
                      });
                    }}
                  >
                    <span className="candidate-button-field">
                      <span>Rank / raw coordinate</span>
                      <strong>#{index + 1} {formatCandidateRawCoord(candidate)}</strong>
                    </span>
                    <span className="candidate-button-field">
                      <span>Dataset output_id</span>
                      <strong>{outputId ?? "Missing output"}</strong>
                    </span>
                    <span className="candidate-button-field">
                      <span>Dataset effective X/Y</span>
                      <strong>{formatEffectiveXY(effectiveOutput)}</strong>
                    </span>
                    <span className="candidate-button-field">
                      <span>Ranking score</span>
                      <strong>{formatScore(candidate.total_score)}</strong>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}

        <CandidateExplanationPanel explanation={explanation} />
      </div>
    </div>
  );
}

function ProCandidateTable({
  activeKey,
  candidates,
  dataset,
  metricIds,
  onActivateCandidate,
  onSelectCandidate
}: {
  candidates: readonly SingleSlotCandidate[];
  dataset: IndexedDataset;
  metricIds: readonly ScalarMetricId[];
  activeKey: string | undefined;
  onActivateCandidate: (candidateKey: string) => void;
  onSelectCandidate: (selection: ViewerSelection) => void;
}): ReactElement {
  return (
    <div className="candidate-table" aria-label="Pro candidate table">
      <div className="candidate-table-row candidate-table-heading">
        <span>Rank</span>
        <span>Raw</span>
        <span>output_id</span>
        <span>Effective</span>
        <span>Angle</span>
        <span>Radius</span>
        {metricIds.map((metricId) => (
          <span key={metricId}>{formatMetricLabel(metricId)}</span>
        ))}
        <span>Objective score</span>
      </div>
      {candidates.map((candidate, index) => {
        const key = candidateKey(candidate);
        const isActive = key === activeKey;
        const outputId =
          candidate.output_id ?? dataset.getOutputIdForRawCoord(candidate.raw_coord);
        const effectiveOutput =
          outputId === undefined ? undefined : dataset.getEffectiveOutput(outputId);

        return (
          <button
            className={
              isActive
                ? "candidate-table-row candidate-table-button candidate-table-button-active"
                : "candidate-table-row candidate-table-button"
            }
            key={key}
            type="button"
            aria-pressed={isActive}
            aria-label={`${formatCandidateRawCoord(candidate)} ${outputId ?? "Missing output"}`}
            onClick={() => {
              onActivateCandidate(key);
              onSelectCandidate({
                kind: "raw",
                rawCoord: candidate.raw_coord
              });
            }}
          >
            <span>{index + 1}</span>
            <span>{formatCandidateRawCoord(candidate)}</span>
            <span>{outputId ?? "Missing output"}</span>
            <span>{formatEffectiveXY(effectiveOutput)}</span>
            <span>{formatNullableNumber(effectiveOutput?.angle_value)}</span>
            <span>{formatNullableNumber(effectiveOutput?.radius_value)}</span>
            {metricIds.map((metricId) => (
              <span key={metricId}>
                {formatNullableNumber(
                  outputId === undefined
                    ? undefined
                    : dataset.getScalarMetric(outputId, metricId)?.value
                )}
              </span>
            ))}
            <span>{formatScore(candidate.total_score)}</span>
          </button>
        );
      })}
    </div>
  );
}

function RecommendedCandidatePanel({
  activeModifierId,
  activeModifierLabel,
  activeCandidate,
  dataset,
  explanation,
  onSaveCandidate,
  profile,
  selectedTargetLabel,
  selectedTargetLabelText,
  query,
  result,
  runLabel,
  runSnapshot,
  selectedProfileDirectionKey,
  selectedSourceBackedTargetExplanation
}: {
  activeModifierId: string;
  activeModifierLabel: string;
  activeCandidate: SingleSlotCandidate | undefined;
  dataset: IndexedDataset;
  explanation: CandidateExplanationViewModel | undefined;
  profile: Profile;
  query: SingleSlotQuery;
  result: SingleSlotResult;
  runLabel: string;
  runSnapshot: SolverRunSnapshot;
  selectedProfileDirectionKey: DirectionKey;
  selectedTargetLabel: string;
  selectedTargetLabelText: string;
  selectedSourceBackedTargetExplanation?: SourceBackedTargetExplanation;
  onSaveCandidate: (assignment: SaveCandidateAssignment) => void;
}): ReactElement {
  const [saveConfirmation, setSaveConfirmation] = useState<
    | {
        status: SolverSaveIntentViewModel["status"];
        targetLabel: string;
        rawCoordLabel: string;
        candidateKey: string;
        modifierId: string;
        modifierLabel: string;
        directionKey: DirectionKey;
        saveDestinationDirectionKey: DirectionKey;
        runSnapshot: SolverRunSnapshot;
      }
    | undefined
  >();
  const saveDirectionTransitionPending = useRef(false);

  useEffect(() => {
    if (saveConfirmation === undefined) {
      return;
    }
    if (
      activeCandidate === undefined ||
      saveConfirmation.candidateKey !== candidateKey(activeCandidate) ||
      saveConfirmation.modifierId !== activeModifierId ||
      saveConfirmation.modifierLabel !== activeModifierLabel ||
      saveConfirmation.runSnapshot !== runSnapshot
    ) {
      saveDirectionTransitionPending.current = false;
      setSaveConfirmation(undefined);
      return;
    }
    if (saveConfirmation.directionKey !== selectedProfileDirectionKey) {
      if (
        saveDirectionTransitionPending.current &&
        saveConfirmation.saveDestinationDirectionKey === selectedProfileDirectionKey
      ) {
        saveDirectionTransitionPending.current = false;
        setSaveConfirmation({
          ...saveConfirmation,
          directionKey: selectedProfileDirectionKey
        });
        return;
      }
      saveDirectionTransitionPending.current = false;
      setSaveConfirmation(undefined);
      return;
    }
    saveDirectionTransitionPending.current = false;
  }, [
    activeCandidate?.raw_coord.raw_x,
    activeCandidate?.raw_coord.raw_y,
    activeModifierId,
    activeModifierLabel,
    runSnapshot,
    saveConfirmation,
    selectedProfileDirectionKey
  ]);

  const candidateSemanticInspection = useMemo(() => {
    if (
      activeCandidate === undefined ||
      !selectedSourceBackedTargetExplanation?.sourceBacked
    ) {
      return undefined;
    }

    return inspectAssignmentSemantics({
      dataset,
      request: {
        rawCoord: activeCandidate.raw_coord
      }
    });
  }, [
    activeCandidate?.raw_coord,
    dataset,
    selectedSourceBackedTargetExplanation?.sourceBacked
  ]);

  if (activeCandidate === undefined) {
    return (
      <section className="recommended-panel" aria-label="Recommended coordinate">
        <h3>Recommended coordinate</h3>
        <p>
          {result.feasible_count === 0
            ? "No recommended coordinate: every evaluated raw coordinate failed at least one hard constraint."
            : "Select a candidate to review it here."}
        </p>
      </section>
    );
  }
  const saveIntent = buildSolverSaveIntent({
    profile,
    dataset,
    activeModifierId,
    activeModifierLabel,
    targetDirectionKey: query.target_direction_key,
    candidateRawCoord: activeCandidate.raw_coord,
    candidateOutputId: activeCandidate.output_id
  });
  const candidateRank = result.candidates.findIndex((candidate) =>
    candidateKey(candidate) === candidateKey(activeCandidate)
  );
  const visibleSaveConfirmation =
    saveConfirmation !== undefined &&
    saveConfirmation.candidateKey === candidateKey(activeCandidate) &&
    saveConfirmation.modifierId === activeModifierId &&
    saveConfirmation.modifierLabel === activeModifierLabel &&
    saveConfirmation.directionKey === selectedProfileDirectionKey &&
    saveConfirmation.runSnapshot === runSnapshot
      ? saveConfirmation
      : undefined;
  const hardConstraintSummary = summarizeExplanationRows(
    explanation?.hardConstraintRows,
    "No hard constraints were configured."
  );
  const objectiveSummary = summarizeExplanationRows(
    explanation?.objectiveRows,
    "No soft objectives were configured."
  );
  const sourceBackedRequirementRows = explanation?.semanticRequirementRows ?? [];
  const matchedSourceBackedRequirementCount = sourceBackedRequirementRows.filter(
    (row) => row.status === "pass"
  ).length;
  const allSourceBackedRequirementsSatisfied =
    sourceBackedRequirementRows.length > 0 &&
    matchedSourceBackedRequirementCount === sourceBackedRequirementRows.length;
  const candidateOutputId = saveIntent.candidateAssignment.outputIdLabel;
  const equivalentRawCoordCount =
    candidateOutputId === "unavailable"
      ? 0
      : dataset.getRawSourcesForOutput(candidateOutputId).length;
  const matchedMovementContexts =
    candidateSemanticInspection?.movementOutcomes.filter(
      (movement) => movement.matchedOutcomeLabels.length > 0
    ) ?? [];
  const matchedMovementMembershipCount = matchedMovementContexts.reduce(
    (count, movement) => count + movement.matchedMembershipIds.length,
    0
  );

  return (
    <section className="recommended-panel" aria-label="Recommended coordinate">
      <div>
        <p className="section-label">Recommended coordinate</p>
        <h3>{formatCandidateRawCoord(activeCandidate)}</h3>
        <p>
          {candidateRank === 0
            ? `Top-ranked feasible candidate for ${runLabel}.`
            : candidateRank > 0
              ? `Selected candidate ranked #${candidateRank + 1} of ${result.candidates.length} feasible candidates for ${runLabel}.`
              : `Selected candidate for ${runLabel}; no rank is available.`}
        </p>
      </div>
      <div className="recommended-grid">
        <div>
          <span>{selectedTargetLabelText}</span>
          <strong>{selectedTargetLabel}</strong>
        </div>
        <div>
          <span>Target direction</span>
          <strong>{formatDirectionLabel(query.target_direction_key)}</strong>
        </div>
        <div>
          <span>Selected raw coordinate</span>
          <strong>{saveIntent.candidateAssignment.rawCoordLabel}</strong>
        </div>
        <div>
          <span>Dataset effective X/Y</span>
          <strong>{saveIntent.candidateAssignment.effectiveXYLabel}</strong>
        </div>
        <div>
          <span>Dataset output_id</span>
          <strong>{saveIntent.candidateAssignment.outputIdLabel}</strong>
        </div>
        <div>
          <span>output_id equivalence</span>
          <strong>
            {candidateOutputId === "unavailable"
              ? "Unavailable"
              : `${formatInteger(equivalentRawCoordCount)} raw coordinate${
                  equivalentRawCoordCount === 1 ? "" : "s"
                } share this output_id`}
          </strong>
        </div>
        <div>
          <span>Rank / ranking score</span>
          <strong>
            {candidateRank === -1
              ? `Unranked / ${formatScore(activeCandidate.total_score)}`
              : `#${candidateRank + 1} / ${formatScore(activeCandidate.total_score)}`}
          </strong>
        </div>
      </div>
      <p className="explanation-muted">
        Saving stores the raw coordinate shown above. Effective output, output_id,
        and source-backed requirement matches are dataset/runtime facts for that raw
        coordinate.
      </p>
      <div className="recommended-explanation">
        <p>Why this candidate matches</p>
        <ul className="explanation-notes">
          <li>
            Hard constraints, all mandatory: {hardConstraintSummary}
          </li>
          <li>
            Soft objectives, ranking only: {objectiveSummary}
          </li>
        </ul>
      </div>
      {selectedSourceBackedTargetExplanation === undefined ||
      !selectedSourceBackedTargetExplanation.sourceBacked ? null : (
        <section
          className="recommended-source-backed-explanation"
          aria-label="Source-backed target result explanation"
        >
          <h4>Why this source-backed candidate matches</h4>
          <ul className="explanation-notes">
            <li>
              Raw coordinate {saveIntent.candidateAssignment.rawCoordLabel} maps to
              output_id {saveIntent.candidateAssignment.outputIdLabel} and effective X/Y{" "}
              {saveIntent.candidateAssignment.effectiveXYLabel}.
            </li>
            <li>
              Run source-backed target: {selectedSourceBackedTargetExplanation.targetLabel} (
              {selectedSourceBackedTargetExplanation.groupLabel ?? "Other source-backed"}).
            </li>
            <li>
              Required source outcome label(s):{" "}
              {selectedSourceBackedTargetExplanation.requiredSourceOutcomeLabels.join(
                ", "
              ) || "Unavailable"}.
            </li>
            <li>
              Scope/context:{" "}
              {selectedSourceBackedTargetExplanation.scopeLabels.join("; ") ||
                "Unavailable"}.
            </li>
            <li>
              Promoted source-backed reference(s):{" "}
              {selectedSourceBackedTargetExplanation.sourceReferences.length === 0
                ? "Unavailable"
                : selectedSourceBackedTargetExplanation.sourceReferences
                    .map((reference) => formatSourceBackedReferenceSummary(reference))
                    .join(" | ")}
            </li>
            <li>
              Source-backed hard requirements matched:{" "}
              {matchedSourceBackedRequirementCount}/
              {sourceBackedRequirementRows.length || 0} (
              {sourceBackedRequirementRows.length === 0
                ? "No source-backed hard requirements in query."
                : allSourceBackedRequirementsSatisfied
                  ? "All matched."
                  : "At least one requirement not matched."}
              )
            </li>
            <li>Ranking objectives only: {objectiveSummary}</li>
          </ul>
          {sourceBackedRequirementRows.length === 0 ? null : (
            <ul className="explanation-notes">
              {sourceBackedRequirementRows.map((row) => (
                <li key={row.id}>
                  {row.label}: {row.value}
                  {row.detail === undefined ? "" : ` (${row.detail})`}
                </li>
              ))}
            </ul>
          )}
          <ul className="explanation-notes">
            {selectedSourceBackedTargetExplanation.authorityNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
          {candidateSemanticInspection === undefined ? null : (
            <div
              className="source-backed-overlap-summary"
              aria-label="Source-backed candidate overlap summary"
            >
              <p>Candidate semantic overlap</p>
              <div className="recommended-grid source-backed-overlap-grid">
                <div>
                  <span>No-smash overlap</span>
                  <strong>
                    {formatNoSmashOverlapLabel(candidateSemanticInspection)}
                  </strong>
                </div>
                <div>
                  <span>Matched promoted source contexts</span>
                  <strong>
                    {matchedMovementContexts.length}/
                    {candidateSemanticInspection.movementOutcomes.length}
                  </strong>
                </div>
                <div>
                  <span>Matched membership_id values</span>
                  <strong>{formatInteger(matchedMovementMembershipCount)}</strong>
                </div>
                <div>
                  <span>Equivalent raw coordinates for this output_id</span>
                  <strong>
                    {candidateOutputId === "unavailable"
                      ? "Unavailable"
                      : `${formatInteger(equivalentRawCoordCount)} raw coordinate${
                          equivalentRawCoordCount === 1 ? "" : "s"
                        }`}
                  </strong>
                </div>
              </div>
              <p className="explanation-muted">
                This overlap review is output_id-backed. Equivalent raw
                coordinates that share output_id {candidateOutputId} share the
                source-backed memberships below, while saving still stores the
                specific raw coordinate {saveIntent.candidateAssignment.rawCoordLabel}.
              </p>
              <p className="explanation-muted">
                No-smash overlap stays scoped to Grounded Attacks / Standing / 5
                - Neutral / LEFT_STICK only. It is not no-strong-input.
              </p>
              {matchedMovementContexts.length === 0 ? (
                <p className="explanation-muted">
                  No promoted movement source contexts matched this candidate
                  output_id.
                </p>
              ) : (
                <ul className="explanation-notes source-backed-context-list">
                  {groupMatchedMovementContextsByState(
                    matchedMovementContexts
                  ).map((group) => (
                    <li key={group.sourceState}>
                      <strong>{group.sourceState}</strong>:{" "}
                      {group.contexts
                        .map((movement) =>
                          `${formatMovementContextHeading(
                            movement.sourceState,
                            movement.mapVariantLabel
                          )}: ${movement.matchedOutcomeLabels.join(", ")}`
                        )
                        .join(" | ")}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}
      <SolverSaveIntentPanel intent={saveIntent} />
      <div className="recommended-actions">
        <button
          className="retry-button"
          type="button"
          onClick={() => {
            saveDirectionTransitionPending.current = true;
            saveCandidateToProfile(
              activeModifierId,
              query.target_direction_key,
              activeCandidate,
              onSaveCandidate
            );
            setSaveConfirmation({
              status: saveIntent.status,
              targetLabel: saveIntent.targetLabel,
              rawCoordLabel: saveIntent.candidateAssignment.rawCoordLabel,
              candidateKey: candidateKey(activeCandidate),
              modifierId: activeModifierId,
              modifierLabel: activeModifierLabel,
              directionKey: selectedProfileDirectionKey,
              saveDestinationDirectionKey: query.target_direction_key,
              runSnapshot
            });
          }}
        >
          {formatSaveActionButtonLabel(saveIntent)}
        </button>
        <a className="quiet-link" href="#review-section">
          Review/export profile
        </a>
      </div>
      {visibleSaveConfirmation === undefined ? null : (
        <section className="solver-save-success" aria-label="Save confirmation">
          <p>
            Saved raw {visibleSaveConfirmation.rawCoordLabel} to{" "}
            {visibleSaveConfirmation.targetLabel}.
          </p>
          <p>
            {visibleSaveConfirmation.status === "replace"
              ? "Replaced previous assignment."
              : "Created assignment."}
          </p>
          <p>Saved to profile data only; export/device steps are separate.</p>
          <div className="solver-save-next-actions">
            <a className="quiet-link" href="#review-section">
              Review/export profile
            </a>
            <a className="quiet-link" href="#targets-section">
              Choose another direction
            </a>
          </div>
        </section>
      )}
    </section>
  );
}

function summarizeExplanationRows(
  rows: readonly ExplanationRow[] | undefined,
  emptyText: string
): string {
  if (rows === undefined || rows.length === 0) {
    return emptyText;
  }

  const preview = rows.slice(0, 2).map((row) => `${row.label}: ${row.value}`);
  const remainingCount = rows.length - preview.length;

  return remainingCount > 0
    ? `${preview.join("; ")}; +${remainingCount} more`
    : preview.join("; ");
}

function formatSaveActionButtonLabel(intent: SolverSaveIntentViewModel): string {
  return intent.status === "replace"
    ? `${intent.actionLabel} for ${intent.targetLabel}`
    : `${intent.actionLabel} to ${intent.targetLabel}`;
}

function SolverSaveIntentPanel({
  intent
}: {
  intent: SolverSaveIntentViewModel;
}): ReactElement {
  return (
    <section className="solver-save-intent" aria-label="Candidate save impact">
      <div className="solver-save-intent-heading">
        <div>
          <p className="section-label">Save impact</p>
          <h3>
            {intent.status === "replace"
              ? "Replace existing assignment"
              : "Create assignment"}
          </h3>
        </div>
        <span className="query-status query-status-ready">{intent.targetLabel}</span>
      </div>
      <p className="explanation-muted">{intent.statusLabel}</p>
      <AssignmentComparisonGrid intent={intent} />
      {intent.diagnostics.length === 0 ? null : (
        <ul className="explanation-notes" aria-label="Candidate save diagnostics">
          {intent.diagnostics.map((diagnostic) => (
            <li key={diagnostic}>{diagnostic}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AssignmentComparisonGrid({
  intent
}: {
  intent: SolverSaveIntentViewModel;
}): ReactElement {
  const rows: {
    label: string;
    summary: SolverSaveAssignmentSummary;
  }[] =
    intent.currentAssignment === undefined
      ? [
          {
            label: "Candidate",
            summary: intent.candidateAssignment
          }
        ]
      : [
          {
            label: "Current saved",
            summary: intent.currentAssignment
          },
          {
            label: "Candidate",
            summary: intent.candidateAssignment
          }
        ];

  return (
    <div
      className={
        intent.currentAssignment === undefined
          ? "solver-save-comparison solver-save-comparison-single"
          : "solver-save-comparison"
      }
      aria-label={
        intent.currentAssignment === undefined
          ? "Candidate assignment details"
          : "Current and candidate assignment comparison"
      }
    >
      {rows.map((row) => (
        <div className="solver-save-comparison-card" key={row.label}>
          <strong>{row.label}</strong>
          <dl>
            <div>
              <dt>Raw</dt>
              <dd>{row.summary.rawCoordLabel}</dd>
            </div>
            <div>
              <dt>Output</dt>
              <dd>{row.summary.outputIdLabel}</dd>
            </div>
            <div>
              <dt>Effective</dt>
              <dd>{row.summary.effectiveXYLabel}</dd>
            </div>
            <div>
              <dt>Angle</dt>
              <dd>{row.summary.angleLabel}</dd>
            </div>
            <div>
              <dt>Radius</dt>
              <dd>{row.summary.radiusLabel}</dd>
            </div>
          </dl>
        </div>
      ))}
    </div>
  );
}

function CandidateExplanationPanel({
  explanation
}: {
  explanation: CandidateExplanationViewModel | undefined;
}): ReactElement {
  if (explanation === undefined) {
    return (
      <div className="state-block solver-empty" role="status" aria-live="polite">
        No candidate selected for explanation
      </div>
    );
  }

  return (
    <section className="candidate-explanation" aria-labelledby="candidate-explanation-title">
      <div className="candidate-explanation-heading">
        <p className="section-label">Explanation</p>
        <h3 id="candidate-explanation-title">{explanation.heading}</h3>
      </div>

      <div className="explanation-summary" aria-label="Candidate summary">
        {explanation.summaryItems.map((item) => (
          <div className="explanation-summary-item" key={item.label}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
          </div>
        ))}
      </div>

      <ExplanationSection
        title="Eligibility and selection"
        rows={explanation.eligibilityRows}
      />
      <ExplanationSection title="Raw/effective dataset values" rows={explanation.effectiveRows} />
      <ExplanationSection title="Scalar metrics" rows={explanation.scalarMetricRows} />
      <ExplanationSection
        emptyText="No hard constraints were applied"
        title="Hard constraints (must pass)"
        rows={explanation.hardConstraintRows}
      />
      <ExplanationSection
        emptyText="No semantic requirements were active in this query."
        title="Source-backed semantic requirement status"
        rows={explanation.semanticRequirementRows}
      />
      <ExplanationSection
        emptyText="No soft objectives were applied"
        title="Soft objectives (ranking only)"
        rows={explanation.objectiveRows}
      />
      <section className="explanation-section" aria-label="Ranking summary">
        <h4>Ranking summary</h4>
        <p className="explanation-muted">{explanation.rankingSummary}</p>
        <p className="explanation-muted">{explanation.rankingTieBreakerNote}</p>
      </section>

      <NoteSection title="Caveats" notes={explanation.caveats} />
      <NoteSection title="Result notes" notes={explanation.resultNotes} />
    </section>
  );
}

function ExplanationSection({
  emptyText,
  rows,
  title
}: {
  emptyText?: string;
  rows: readonly ExplanationRow[];
  title: string;
}): ReactElement {
  return (
    <section className="explanation-section" aria-label={title}>
      <h4>{title}</h4>
      {rows.length === 0 ? (
        <p className="explanation-muted">{emptyText ?? "No rows to show"}</p>
      ) : (
        <div className="explanation-rows">
          {rows.map((row) => (
            <ExplanationRowView key={row.id} row={row} />
          ))}
        </div>
      )}
    </section>
  );
}

function ExplanationRowView({ row }: { row: ExplanationRow }): ReactElement {
  return (
    <div className="explanation-row">
      <div>
        <span className="explanation-row-label">{row.label}</span>
        {row.detail === undefined ? null : (
          <span className="explanation-row-detail">{row.detail}</span>
        )}
        {row.note === undefined ? null : (
          <span className="explanation-row-note">{row.note}</span>
        )}
      </div>
      <span className={statusClassName(row.status)}>{row.value}</span>
    </div>
  );
}

function NoteSection({
  notes,
  title
}: {
  notes: readonly string[];
  title: string;
}): ReactElement {
  if (notes.length === 0) {
    return (
      <section className="explanation-section" aria-label={title}>
        <h4>{title}</h4>
        <p className="explanation-muted">None</p>
      </section>
    );
  }

  return (
    <section className="explanation-section" aria-label={title}>
      <h4>{title}</h4>
      <ul className="explanation-notes">
        {notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </section>
  );
}

function buildResultStatusMessage(args: {
  result: SingleSlotResult;
  workflowMode: SolverWorkflowMode;
}): string {
  if (args.result.candidates_evaluated === 0) {
    return "Query ran with an empty candidate set; no raw coordinates were evaluated.";
  }

  if (args.result.feasible_count === 0) {
    return "Query ran, but every evaluated raw coordinate failed at least one hard constraint.";
  }

  if (args.workflowMode === "simplified") {
    return "Simplified target query ran successfully. Ranked results show feasible candidates only.";
  }

  return "Pro query ran successfully. Ranked results show feasible candidates only.";
}

function buildNoResultsMessage(args: {
  result: SingleSlotResult;
  workflowMode: SolverWorkflowMode;
}): string {
  if (args.result.candidates_evaluated === 0) {
    return "No results: the query ran with an empty search space, so no candidates were evaluated.";
  }

  if (args.workflowMode === "simplified") {
    return "No results: every evaluated raw coordinate failed at least one hard constraint for this target. Review the active query summary, choose another target, or switch to pro mode to relax constraints.";
  }

  return "No results: every evaluated raw coordinate failed at least one current pro hard constraint. Review the active query summary and relax constraints as needed.";
}

function candidateKey(candidate: SingleSlotCandidate): string {
  return `${candidate.raw_coord.raw_x},${candidate.raw_coord.raw_y}`;
}

function getQueryRelevantMetricIds(query: SingleSlotQuery): readonly ScalarMetricId[] {
  const metricIds = new Set<ScalarMetricId>();

  for (const constraint of query.hard_constraints) {
    if (constraint.kind === "scalar_metric_range") {
      metricIds.add(constraint.metric_id);
    }
  }

  for (const objective of query.soft_objectives) {
    if (objective.source.kind === "scalar_metric") {
      metricIds.add(objective.source.metric_id);
    }
  }

  return [...metricIds];
}

export function areSingleSlotQueriesEqual(
  left: SingleSlotQuery,
  right: SingleSlotQuery
): boolean {
  return stableSerialize(left) === stableSerialize(right);
}

function stableSerialize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableSerialize).join(",")}]`;
  }

  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableSerialize(record[key])}`)
      .join(",")}}`;
  }

  return JSON.stringify(value) ?? "undefined";
}

function getActiveCandidate(
  result: SingleSlotResult,
  activeCandidateKey: string | undefined
): SingleSlotCandidate | undefined {
  if (activeCandidateKey === undefined) {
    return result.best_candidate;
  }

  return (
    result.candidates.find((candidate) => candidateKey(candidate) === activeCandidateKey) ??
    result.best_candidate
  );
}

function saveCandidateToProfile(
  modifierId: string,
  directionKey: DirectionKey,
  candidate: SingleSlotCandidate | undefined,
  onSaveCandidate: (assignment: SaveCandidateAssignment) => void
): void {
  if (candidate === undefined) {
    return;
  }

  onSaveCandidate({
    modifierId,
    directionKey,
    rawCoord: candidate.raw_coord
  });
}

function statusClassName(status: ExplanationRow["status"]): string {
  if (status === "pass") {
    return "explanation-value explanation-value-pass";
  }

  if (status === "fail") {
    return "explanation-value explanation-value-fail";
  }

  return "explanation-value";
}

function formatCandidateRawCoord(candidate: SingleSlotCandidate): string {
  return `(${candidate.raw_coord.raw_x}, ${candidate.raw_coord.raw_y})`;
}

function formatEffectiveXY(output: EffectiveOutput | undefined): string {
  if (output === undefined) {
    return "Missing";
  }

  return `(${formatScore(output.effective_x)}, ${formatScore(output.effective_y)})`;
}

function formatNullableNumber(value: number | null | undefined): string {
  if (value === undefined) {
    return "Missing";
  }

  if (value === null) {
    return "Unknown";
  }

  return formatScore(value);
}

function formatScore(score: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 3
  }).format(score);
}

function formatInteger(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0
  }).format(value);
}

function formatRawCoordList(rawCoords: readonly RawCoord[]): string {
  if (rawCoords.length === 0) {
    return "none";
  }

  return rawCoords.map((rawCoord) => `(${rawCoord.raw_x}, ${rawCoord.raw_y})`).join(", ");
}

function formatSourceBackedReferenceSummary(
  reference: SourceBackedTargetReference
): string {
  const base = [
    reference.registryId ?? "registry unavailable",
    reference.sourceOutcomeLabel ?? "source outcome unavailable",
    reference.scope ?? "scope unavailable"
  ];

  if (reference.edgeContext !== undefined) {
    base.push(`edge_context ${reference.edgeContext}`);
  }
  if (reference.dashContext !== undefined) {
    base.push(`dash_context ${reference.dashContext}`);
  }
  if (reference.airContext !== undefined) {
    base.push(`air_context ${reference.airContext}`);
  }
  if (reference.frameWindow !== undefined) {
    base.push(`frame_window ${reference.frameWindow}`);
  }
  if (reference.tapJump !== undefined) {
    base.push(`tap_jump ${reference.tapJump}`);
  }

  return base.join("; ");
}

function formatNoSmashOverlapLabel(inspection: ReturnType<typeof inspectAssignmentSemantics>): string {
  if (inspection.outputId === undefined) {
    return "Unresolved output_id";
  }

  if (!inspection.noSmash.available) {
    return "No-smash membership unavailable";
  }

  return inspection.noSmash.excludedByNoSmash
    ? "Excluded by no-smash"
    : "Not excluded by no-smash";
}

type CandidateMovementInspection =
  ReturnType<typeof inspectAssignmentSemantics>["movementOutcomes"][number];

function formatMovementContextHeading(
  sourceState:
    | "Standing"
    | "Walking"
    | "Crouching"
    | "Running"
    | "Dashing"
    | "Airborne",
  mapVariantLabel: string
): string {
  const prefix = `${sourceState} / `;
  return mapVariantLabel.startsWith(prefix)
    ? mapVariantLabel
    : `${prefix}${mapVariantLabel}`;
}

function groupMatchedMovementContextsByState(
  movements: readonly CandidateMovementInspection[]
): readonly {
  sourceState:
    | "Standing"
    | "Walking"
    | "Crouching"
    | "Running"
    | "Dashing"
    | "Airborne";
  contexts: readonly CandidateMovementInspection[];
}[] {
  const grouped = new Map<
    | "Standing"
    | "Walking"
    | "Crouching"
    | "Running"
    | "Dashing"
    | "Airborne",
    CandidateMovementInspection[]
  >();
  const order = ["Standing", "Walking", "Crouching", "Running", "Dashing", "Airborne"] as const;

  for (const movement of movements) {
    const bucket = grouped.get(movement.sourceState) ?? [];
    bucket.push(movement);
    grouped.set(movement.sourceState, bucket);
  }

  return order.flatMap((sourceState) => {
    const contexts = grouped.get(sourceState);
    if (contexts === undefined || contexts.length === 0) {
      return [];
    }

    return [
      {
        sourceState,
        contexts
      }
    ];
  });
}

function isResolvedOutcomeConstraint(
  constraint: SingleSlotHardConstraint
): constraint is Extract<SingleSlotHardConstraint, { kind: "resolved_outcome" }> {
  return constraint.kind === "resolved_outcome";
}
