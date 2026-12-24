import { IdeNotice } from "./IdeNotice";
import { createPortal } from "react-dom";
import { useWorkspaceSidebarHost } from "./WorkspaceSidebar";
import { VisibleChoices, stickChoices } from "./VisibleChoices";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { IndexedDataset } from "@senscope/dataset";
import type { Abi3Source } from "@senscope/glyph-native";
import { abi3LayerName, abi3MapRemoval, newAbi3AssetSymbol } from "./abi3VisualModel";
import type {
  DirectionKey,
  RawCoord,
  RightStickSetting,
  ModifierDirectionalMap,
} from "@senscope/domain";
import {
  createSingleSlotHardConstraintMatcher,
  solveSingleSlotQuery,
  type SingleSlotSolverDataset,
} from "@senscope/solver";
import { loadDesignDataset, loadShieldDataset, shieldContext, type ShieldData } from "../dataset/shieldDesignerDataset";
import { acceptsTapJump, forTapJump } from "./designTapJump";
import { shieldGoalOptions, type DesignPreset } from "./gameplayGoalOptions";
import { useDatasetLoad, type DatasetShellProps } from "../dataset/useDatasetLoad";
import { defaultLeftStickDataset } from "../dataset/defaultDataset";
import { downloadBuilderBytes } from "../builder/lifecycle";
import {
  type DatasetLoader,
} from "../dataset/loadDataset";
import {
  exportProfileJson,
  profileDownloadFilename,
  clearProfileAssignment,
  getEditableModifier,
  getModifierRawCoord,
  nextModifierLabel,
  parseManualRawAssignment,
} from "../profile";
import {
  formatDirectionLabel,
  directionLabels,
} from "../solver";
import { buildTargetRequirementQuery } from "../solver/targetRequirementPresets";
import { createAssignmentSemanticInspector } from "../realization/semanticAssignmentInspection";
import { DesignMaps, EffectiveAngleMagnitude, effectiveText, leftEffectiveReadout, RightStickDesignMaps, rawText, type DesignMapView, type RightStickDesignSelection } from "./DesignMaps";
import { explainGoalOverlap, type GoalAlternative } from "./designGoalOverlap";
import { DesignerSession } from "./designerSession";
import { PairedDirectionEdit } from "./PairedDirectionEdit";
import { buildDesignerQuery, designerGoalPresets, designGoalChoices, hasGoalEvidence, preferDesignerSide, preferredHorizontalSide } from "./designerGoals";
import { DesignTaxonomyPicker } from "./DesignTaxonomyPicker";
import {
  formatNumericValue, initialNumericGoal, leftNumericValue, NumericDesignGoal, numericGoalLabel,
  numericGoalQuery, numericGoalRange, numericMetricName, numericTargetChoice, rightNumericValue, type NumericGoalDraft,
} from "./NumericDesignGoal";
import { linkedFixedModifier } from "./abi3HoldRules";
import { abi3DesignRouting, abi3MapUses, isFixedDesign } from "./abi3Designer";
import { Abi3DesignUses } from "./Abi3DesignUses";
import { useRightStickDesignData } from "./rightStickDesignData";
import { describeRightStickMap } from "./rightStickDesignMaps";
import { findRightStickCoordinates, rightStickGoalChoices, type DesignerCandidate, type DesignerFindResult } from "./rightStickDesignGoals";
import { includeAerialDesignerDataset, type AerialDesignerDataset } from "../dataset/aerialDesignerDataset";
import { canMirrorDirections, directionRow, directionRows, offset, offsetText, opposingDirection, rawMirror, stickCenter, usesMirroredDirections } from "./designDirections";
import "./profileDesigner.css";

const directions = directionRows.flat();
const basicDirections = [2, 3, 6, 9, 8] as const;
const signs = ["", "↙", "↓", "↘", "←", "", "→", "↖", "↑", "↗"];
const stickLabels = { leftStick: "Left stick", rightStick: "Right stick" } as const;
type Stick = keyof typeof stickLabels;
type AssignModifier = (id: string, stick: Stick) => void;

export function ProfileDesigner({
  session,
  active = true,
  loadDataset,
  datasetDescriptor = defaultLeftStickDataset,
  nativeSource,
  onAssignModifier,
}: DatasetShellProps & { session: DesignerSession; nativeSource?: Abi3Source | undefined; onAssignModifier?: AssignModifier | undefined }) {
  const loader = useCallback<DatasetLoader>(
    (descriptor = datasetDescriptor) => loadDesignDataset(descriptor),
    [datasetDescriptor],
  );
  const { loadState, retry } = useDatasetLoad(
    loadDataset ?? loader,
    datasetDescriptor,
    !loadDataset,
  );
  const baseDataset = loadState.status === "loaded" ? loadState.dataset : undefined;
  const hasAerialGeometry = (["effectiveOutputs", "rawToEffective", "effectiveEquivalence"] as const)
    .every(role => datasetDescriptor.artifacts[role] === defaultLeftStickDataset.artifacts[role]);
  const [aerial, setAerial] = useState<{base:IndexedDataset; result?:AerialDesignerDataset}>();
  useEffect(() => {
    if (!active || loadDataset || !baseDataset || !hasAerialGeometry) return;
    let activeLoad = true;
    void includeAerialDesignerDataset(baseDataset).then(
      result => { if (activeLoad) setAerial({base:baseDataset,result}); },
      () => { if (activeLoad) setAerial({base:baseDataset}); },
    );
    return () => { activeLoad = false; };
  }, [active, baseDataset, hasAerialGeometry, loadDataset]);
  const [shield, setShield] = useState<{base: IndexedDataset; data?: ShieldData}>();
  const [shieldAttempt, retryShield] = useState(0);
  useEffect(() => {
    if (!active || loadDataset || !baseDataset || !hasAerialGeometry) return;
    let current = true;
    void loadShieldDataset(baseDataset).then(
      data => { if (current) setShield({base:baseDataset, data}); },
      () => { if (current) setShield({base:baseDataset}); },
    );
    return () => { current = false; };
  }, [active, baseDataset, hasAerialGeometry, loadDataset, shieldAttempt]);
  const aerialResult = aerial?.base === baseDataset ? aerial?.result : undefined;
  const datasetStatus = loadState.status === "loading" ? (
    <section className="design-loading" role="status">Loading the Smash left-stick dataset…</section>
  ) : loadState.status === "error" ? (
    <section className="design-loading" aria-label="Design data unavailable">
      <h2>Design data could not be loaded</h2>
      {session.options.profileAdapter ? <>
        <p role="alert">The color maps and Smash goals are unavailable. You can still edit and save stick offsets.</p>
        <details><summary>Load details</summary><p>{loadState.error.message}</p></details>
      </> : <p role="alert">{loadState.error.message}</p>}
      <button onClick={retry}>Retry dataset load</button>
    </section>
  ) : undefined;
  if (datasetStatus && !session.options.profileAdapter) return datasetStatus;
  return (
    <DesignWorkspace
      dataset={aerialResult?.dataset ?? baseDataset}
      aerial={aerialResult}
      aerialFailed={!!aerial && aerial.base === baseDataset && !aerial.result}
      shield={shield?.base === baseDataset ? shield?.data : undefined}
      datasetStatus={shield && shield.base === baseDataset && !shield.data
        ? <p role="status">Shield data unavailable. Other maps still work. <button type="button" onClick={() => {
          setShield(undefined);
          retryShield(n => n + 1);
        }}>Retry shield data</button></p> : datasetStatus}
      nativeSource={nativeSource}
      onAssignModifier={onAssignModifier}
      session={session}
      active={active}
    />
  );
}

const compactDesignQuery = "(max-width: 1320px)";

function subscribeDesignLayout(listener: () => void) {
  const query = window.matchMedia?.(compactDesignQuery);
  query?.addEventListener("change", listener);
  return () => query?.removeEventListener("change", listener);
}

function compactDesignLayout() {
  return window.matchMedia?.(compactDesignQuery).matches ?? false;
}

function modifierNameProblem(session: DesignerSession, source: Abi3Source | undefined, label: string, currentId?: string) {
  if (!source || !label.trim()) return undefined;
  if (session.getSnapshot().profile.modifiers.some(row => row.modifier_id !== currentId && row.label === label.trim())) {
    return "Choose a different name. This modifier already exists.";
  }
  try {
    newAbi3AssetSymbol(label, Object.keys(source.assets));
    return undefined;
  } catch (error) {
    return error instanceof Error ? error.message : "Choose another modifier name.";
  }
}

function DesignWorkspace({
  dataset,
  aerial,
  aerialFailed,
  shield,
  datasetStatus,
  nativeSource,
  session,
  active,
  onAssignModifier,
}: {
  dataset: IndexedDataset | undefined;
  aerial: AerialDesignerDataset | undefined;
  aerialFailed: boolean;
  shield: ShieldData | undefined;
  datasetStatus: ReactNode;
  nativeSource: Abi3Source | undefined;
  session: DesignerSession;
  active: boolean;
  onAssignModifier: AssignModifier | undefined;
}) {
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const sidebar = useWorkspaceSidebarHost();
  const docked = active && !!sidebar;
  const compact = useSyncExternalStore(subscribeDesignLayout, compactDesignLayout, () => false) && !docked;
  const { profile, modifierId, direction } = state;
  const modifier = profile.modifiers.find(row => row.modifier_id === modifierId);
  const routing = session.options.profileAdapter && abi3DesignRouting(nativeSource,modifierId);
  const fixed = !!(session.options.profileAdapter && modifier && isFixedDesign(modifier));
  const centered = session.options.profileAdapter && modifier && Object.values(modifier.outputs_by_direction).every(
    point => point?.raw_x === stickCenter.raw_x && point.raw_y === stickCenter.raw_y);
  const uses = useMemo(() => nativeSource && abi3MapUses(nativeSource,modifierId), [nativeSource,modifierId]);
  const linkedHold = fixed && nativeSource && uses?.editable.length===2 && linkedFixedModifier(nativeSource,uses.editable[0]!);
  const [modifierPreviewSticks, setModifierPreviewSticks] = useState<ReadonlyMap<string, Stick>>(new Map());
  const [assignmentSticks, setAssignmentSticks] = useState<ReadonlyMap<string, Stick>>(new Map());
  const editorKey = session.editorKey(modifierId);
  const baseStick = session.baseStick(modifierId);
  const usualStick = (routing?.rightOnly ? "rightStick" : session.startingStick(modifierId)) ?? "leftStick";
  const previewStick = baseStick ?? modifierPreviewSticks.get(editorKey) ?? usualStick;
  const assignmentStick = assignmentSticks.get(editorKey) ?? usualStick;
  const isRightStick = previewStick === "rightStick";
  const [labelDraft, setLabelDraft] = useState<string>();
  const newLabel = labelDraft ?? nextModifierLabel(profile.modifiers.map(row => row.label));
  const [adding, setAdding] = useState(profile.modifiers.every(row => session.baseStick(row.modifier_id)));
  const [newStick, setNewStick] = useState<Stick>();
  const [startFromBase, setStartFromBase] = useState(true);
  const startingStick = newStick ?? previewStick;
  const [mapSize, setMapSize] = useState(130);
  const [tapJump, setTapJump] = useState(false);
  const [rightStickSetting, setRightStickSetting] = useState<RightStickSetting>("C_STICK_TILT");
  const [leftStickMapId, setLeftStickMapId] = useState<string>();
  const [showLeftEffective, setShowLeftEffective] = useState(false);
  const [showRightEffective, setShowRightEffective] = useState(true);
  const [rightStickMapId, setRightStickMapId] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  const [independentEdits, setIndependentEdits] = useState<ReadonlyMap<string, boolean>>(new Map());
  const allDirections = Boolean([1, 4, 7].includes(direction)) ||
    (independentEdits.get(editorKey) ?? (modifier ? !usesMirroredDirections(modifier) : false));
  const visibleDirections = allDirections ? directions : [...basicDirections, 5] as const;
  function selectModifier(id: string) {
    const next = profile.modifiers.find(row => row.modifier_id === id);
    if (!next) return;
    const independent = independentEdits.get(session.editorKey(id)) ?? !usesMirroredDirections(next);
    session.select(id, !independent && [1, 4, 7].includes(direction) ? opposingDirection[direction]! : direction);
  }
  function showAll(show: boolean) {
    setIndependentEdits(previous => new Map(previous).set(editorKey, show));
    if (!show && [1, 4, 7].includes(direction)) session.select(modifierId, opposingDirection[direction]!);
  }
  useEffect(() => {
    if (adding && active) input.current?.focus();
  }, [adding, active]);
  const mismatch = dataset && profile.dataset_id !== dataset.datasetId ? (
      <section className="design-loading">
        <h2>Dataset mismatch</h2>
        <p>
          This modifier study uses {profile.dataset_id}. The loaded dataset is{" "}
          {dataset.datasetId}. Its raw assignments remain in the study.
        </p>
      </section>
    ) : undefined;
  if (mismatch && !session.options.profileAdapter) return mismatch;
  const previewStickControls = session.options.profileAdapter && !baseStick && <fieldset className="design-taxonomy-level">
    <legend>Preview stick</legend>
    <div className="design-taxonomy-options">{(["leftStick", "rightStick"] as const).map(stick => <button key={stick}
      type="button" aria-pressed={previewStick === stick}
      onClick={() => setModifierPreviewSticks(previous => new Map(previous).set(editorKey, stick))}>
      {stickLabels[stick]}
    </button>)}</div>
  </fieldset>;
  const loadStatus = !isRightStick && (mismatch || (!dataset && !session.options.profileAdapter && datasetStatus));
  const nameProblem = adding || !modifier ? modifierNameProblem(session, nativeSource, newLabel) : undefined;
  const addControls = (
    <>
      {adding || !modifier ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newLabel.trim() && !nameProblem) {
              session.add(newLabel, session.options.profileAdapter ? {stick: startingStick, fromBase: startFromBase} : undefined);
              setLabelDraft(undefined);
              setNewStick(undefined);
              setStartFromBase(true);
              setAdding(false);
            }
          }}
        >
          <label>
            Modifier name
            <input
              ref={input}
              autoComplete="off"
              maxLength={80}
              value={newLabel}
              onChange={(e) => setLabelDraft(e.target.value)}
            />
          </label>
          {session.options.profileAdapter && <fieldset className="design-starting-offsets">
            <legend>Starting offsets</legend>
            <VisibleChoices label="Starting stick" value={startingStick} options={stickChoices} onChange={setNewStick} />
            <label><input type="radio" name="modifier-start" checked={startFromBase}
              onChange={() => setStartFromBase(true)} />Start from base stick</label>
            <label><input type="radio" name="modifier-start" checked={!startFromBase}
              onChange={() => setStartFromBase(false)} />Start centered</label>
            <p className="design-caption">{startFromBase
              ? "Copy the nine offsets from the selected base stick."
              : "All nine directions start at the center."}</p>
          </fieldset>}
          {nameProblem && <small role="alert">{nameProblem}</small>}
          <button disabled={!newLabel.trim() || !!nameProblem}>Add</button>{" "}
          {modifier && <button type="button" onClick={() => {setLabelDraft(undefined); setAdding(false);}}>Cancel</button>}
        </form>
      ) : (
        <button onClick={() => setAdding(true)}>Add modifier</button>
      )}
    </>
  );
  const modifierPicker = (
    <aside key={active ? "active" : "hidden"} className="design-modifiers" aria-label="Modifiers">
      <div className="design-modifier-heading">
        <h2>Modifiers</h2>
        {docked && !adding && modifier && <div className="design-add">{addControls}</div>}
      </div>
      {docked && (adding || !modifier) && <div className="design-add">{addControls}</div>}
      {!compact && <div className="design-modifier-list" role="group" aria-label="Select modifier">
        {profile.modifiers.map(m => (
          <div className="design-modifier-row" key={m.modifier_id}>
            <button aria-pressed={modifierId === m.modifier_id} onClick={() => selectModifier(m.modifier_id)}>
              {m.label}
            </button>
            {!session.baseStick(m.modifier_id) && <ModifierActions key={m.label} session={session} modifier={m} nativeSource={nativeSource} />}
          </div>
        ))}
      </div>}
      {modifier && compact && <>
        <label className="design-compact-picker">
          Modifier
          <select aria-label="Modifier" value={modifierId} onChange={e => selectModifier(e.target.value)}>
            {profile.modifiers.map(m => <option key={m.modifier_id} value={m.modifier_id}>{m.label}</option>)}
          </select>
        </label>
        {!session.baseStick(modifier.modifier_id) && <div className="design-compact-picker">
          <ModifierActions key={modifier.modifier_id + modifier.label} session={session} modifier={modifier} nativeSource={nativeSource} />
        </div>}
      </>}
      {!docked && <div className="design-add">{addControls}</div>}
      {session.options.standalone && <>
        <DesignDocumentName key={profile.profile_id} name={profile.profile_id}
          onName={name => session.replace({ ...profile, profile_id: name })} />
        <StudyDownload profile={profile} />
      </>}
    </aside>
  );
  return (
    <section aria-label="Smash modifier Designer" className="profile-design" data-docked-modifiers={docked || undefined}>
      {session.options.revision && (
        <p className="design-linked">
          Based on the controller’s pinned{" "}
          {session.options.revision.content.label} design. Save your study
          locally, then use Controller to review and adopt a revision.
        </p>
      )}
      {docked ? createPortal(modifierPicker, sidebar) : modifierPicker}
      {modifier ? (loadStatus ? (previewStickControls ? <section className="design-inspect">{previewStickControls}{loadStatus}</section> : loadStatus) : <DirectionEditor
        key={JSON.stringify([
          session.options.documentId,
          session.options.revision?.revision_id,
          editorKey,
          direction,
          previewStick,
        ])}
        dataset={dataset}
        aerial={aerial}
        aerialFailed={aerialFailed}
        shield={shield}
        isRightStick={isRightStick}
        tapJump={tapJump} setTapJump={setTapJump}
        leftStick={{mapId:leftStickMapId,setMapId:setLeftStickMapId,showEffective:showLeftEffective,setShowEffective:setShowLeftEffective}}
        rightStick={{setting:rightStickSetting,setSetting:setRightStickSetting,mapId:rightStickMapId,setMapId:setRightStickMapId,
          showEffective:showRightEffective,setShowEffective:setShowRightEffective}}
        session={session}
        mapSize={mapSize}
        onMapSizeChange={setMapSize}
        mirrored={!fixed && !allDirections}
        fixed={fixed}
        previewStickControls={previewStickControls}
        assignToButton={onAssignModifier && !baseStick && <div className="design-assignment-controls">
            <VisibleChoices label="Assign to stick" value={assignmentStick} options={stickChoices}
              onChange={stick => setAssignmentSticks(previous => new Map(previous).set(editorKey, stick))} />
            <button type="button" onClick={() => onAssignModifier(modifierId, assignmentStick)}>Assign to a button</button>
          </div>}
        assignments={(uses || routing?.description) && <>
          {routing?.description && <p className="design-caption">{routing.description}</p>}
          {uses && nativeSource && Object.hasOwn(nativeSource.assets,uses.asset) &&
            <Abi3DesignUses uses={uses} source={nativeSource} base={!!baseStick} fixed={fixed || nativeSource.assets[uses.asset]?.length === 1}
              separate={effect=>session.separateUse(effect)} />}
        </>}
      >
        {changeTapJump => <>
          <h2>
            {modifier.label} · {fixed ? "Fixed output" : direction + " / " + directionLabels[direction]}
          </h2>
          {linkedHold && <p className="design-caption">Holding <strong>{linkedHold.button}</strong> applies this modifier to both sticks through one hold rule. Editing this position changes both outputs.</p>}
          <div className="design-direction-controls">
            {!fixed && <div
              className="design-directions"
              role="group"
              aria-label="Input direction"
            >
              {visibleDirections.map(d => {
                const assigned = session.isDirectionAssigned(modifier, d);
                return (
                  <button
                    key={d}
                    aria-label={formatDirectionLabel(d)}
                    aria-description={assigned ? "Coordinate set" : session.options.profileAdapter ? "Centered · X 0, Y 0" : "Coordinate not set"}
                    aria-pressed={direction === d}
                    data-assigned={assigned || undefined}
                    onClick={() => session.select(modifierId, d)}
                  >
                    {d} {signs[d]}
                  </button>
                );
              })}
            </div>}
            <div className="design-direction-settings">
              {!fixed && <label className="design-direction-mode">
                <input type="checkbox" checked={allDirections}
                  onChange={(event) => showAll(event.target.checked)} />
                Edit all nine independently
              </label>}
              <label className="design-direction-mode" title="Match your in-game Tap Jump setting for movement maps and goals.">
                <input type="checkbox" checked={tapJump}
                  onChange={event => changeTapJump(event.target.checked)} />
                Tap Jump
              </label>
            </div>
          </div>
          {centered && !baseStick && <small className="design-caption">
            {fixed ? "Fixed at center" : "All nine directions currently output center"} · X 0, Y 0
          </small>}
          {!allDirections && !fixed && !canMirrorDirections(modifier) && <small className="design-caption">
            Applying an offset updates its left/right pair. Other stored offsets keep their values.
          </small>}
          {!isRightStick && !dataset && previewStickControls}
          {!isRightStick && datasetStatus}
        </>}
      </DirectionEditor>) : (
        <section className="design-inspect design-empty">
          <h2>Design a modifier</h2>
          <p>Name a modifier to start choosing stick offsets.</p>
          {session.options.profileAdapter && state.saveState === "Could not save" && <>
            <p role="status">{state.message}</p>
            <button type="button" onClick={() => session.discard()}>Discard pending design changes</button>
          </>}
        </section>
      )}
    </section>
  );
}

type Preview =
  | { kind: "manual"; x: string; y: string }
  | { kind: "candidate"; index: number }
  | { kind: "effective"; outputId: string };
type Pin = { id: string; raw: RawCoord; results: readonly { label: string; status: string }[] };

function GoalOverlapResults({ analysis, rankingOnly, selected, onSelect }: {
  analysis: ReturnType<typeof explainGoalOverlap>;
  rankingOnly: boolean;
  selected: GoalAlternative | undefined;
  onSelect: (option: GoalAlternative | undefined) => void;
}) {
  const [limit, setLimit] = useState(3);
  return <section className="design-candidates" aria-label="Goal overlap">
    {analysis.everyPairMatches
      ? <p>Every pair has matching offsets, but no offset meets all three goals.</p>
      : analysis.maximum > 0 && <p>At most {analysis.maximum} of {analysis.total} requirements match at one offset.</p>}
    {analysis.mirrorExcludedMatches > 0 && <p>
      Independent directions would allow {analysis.mirrorExcludedMatches.toLocaleString()} matching {analysis.mirrorExcludedMatches === 1 ? "offset" : "offsets"} at X −128. That offset has no mirrored partner.
    </p>}
    {analysis.unavailableAlone.length > 0 && <p>No eligible offset meets {analysis.unavailableAlone.join(" or ")}, even on its own.</p>}
    {rankingOnly && <small>Ranking preferences only order the matches.</small>}
    {analysis.alternatives.slice(0, limit).map((option, index) => {
      const description = option.omitted.length <= option.kept.length
        ? `Preview without ${option.omitted.join(" + ")}` : `Preview only ${option.kept.join(" + ")}`;
      return <button type="button" aria-pressed={selected === option} key={index}
        onClick={() => onSelect(selected === option ? undefined : option)}>
        {description} · {option.count.toLocaleString()} {option.count === 1 ? "offset" : "offsets"}
      </button>;
    })}
    {analysis.alternatives.length > limit && <button type="button" onClick={() => setLimit(limit + 3)}>Show more combinations</button>}
  </section>;
}

type GoalRow = { key: number; id: string; started?: boolean; numeric?: NumericGoalDraft };

function DirectionEditor({
  tapJump, setTapJump,
  dataset,
  aerial,
  aerialFailed,
  shield,
  isRightStick,
  rightStick, leftStick,
  session,
  children, previewStickControls, assignToButton, assignments,
  mirrored,
  mapSize,
  onMapSizeChange,
  fixed,
}: {
  dataset: IndexedDataset | undefined;
  aerial: AerialDesignerDataset | undefined;
  aerialFailed: boolean;
  shield: ShieldData | undefined;
  isRightStick: boolean;
  leftStick: DesignMapView;
  rightStick: RightStickDesignSelection;
  session: DesignerSession;
  tapJump: boolean;
  setTapJump: (enabled: boolean) => void;
  children: (changeTapJump: (enabled: boolean) => void) => ReactNode;
  previewStickControls: ReactNode;
  assignToButton: ReactNode;
  assignments: ReactNode;
  mirrored: boolean;
  mapSize: number;
  onMapSizeChange: (value: number) => void;
  fixed:boolean;
}) {
  const { profile, modifierId, direction, message, saveState } =
    useSyncExternalStore(session.subscribe, session.getSnapshot);
  const modifier = getEditableModifier(profile, modifierId);
  const baseStick = session.baseStick(modifierId);
  const assigned = getModifierRawCoord(profile, modifierId, direction);
  const configured = session.isDirectionAssigned(modifier, direction);
  const canReset = configured && !(session.options.profileAdapter && direction === 5 &&
    assigned?.raw_x === 128 && assigned.raw_y === 128);
  const rightData = useRightStickDesignData(isRightStick ? rightStick.setting : undefined);
  const rightGoals = useMemo(() => rightStickGoalChoices(rightData.maps), [rightData.maps]);
  const presets = useMemo<DesignPreset[]>(
    () => isRightStick || !dataset ? [] : [
      ...designerGoalPresets(dataset),
      ...(aerial?.goals ?? []),
      ...(shield ? shieldGoalOptions(shield) : []),
    ],
    [aerial, dataset, isRightStick, shield],
  );
  const allGoalChoices = useMemo(() => {
    if (isRightStick) return rightData.outputs?.length ? [...rightGoals.map(goal => goal.choice), numericTargetChoice] : [];
    return dataset ? [...designGoalChoices(presets, dataset, aerial?.sources), numericTargetChoice] : [];
  }, [presets, dataset, isRightStick, aerial, rightGoals, rightData.outputs]);
  const goalChoices = allGoalChoices.filter(choice => acceptsTapJump(choice, tapJump));
  const nextRow = useRef(1);
  const [selections, setGoals] = useState<GoalRow[]>([{ key: 0, id: "" }]);
  const maps = isRightStick ? rightStick : leftStick;
  const previousMap = useRef<string | undefined>(undefined);
  const rankingIndex = selections.findIndex(selection => selection.numeric && selection.numeric.operation !== "range");
  const ranking = selections[rankingIndex]?.numeric;
  const unavailableGoal = selections.some(({id, numeric}) =>
    id && !numeric && !goalChoices.some(choice => choice.id === id));
  const selectedRightGoals = useMemo(() => unavailableGoal ? [] : selections.flatMap(({ id }) =>
    rightGoals.find(goal => goal.choice.id === id) ?? []), [unavailableGoal, selections, rightGoals]);
  const rightRequirements = useMemo(() => [
    ...selectedRightGoals,
    ...selections.flatMap(({ numeric }, index) => {
      if (!numeric || !rightData.outputs) return [];
      const range = numericGoalRange(numeric);
      if (!range) return [];
      const displayLabel = numericGoalLabel(numeric);
      const matching = new Set(rightData.outputs.filter(({ effective_x, effective_y }) => {
        const value = rightNumericValue(numeric, effective_x, effective_y);
        return value >= range.min && value <= range.max;
      }).map(output => output.outputId));
      return [{
        choice: { id: `numeric-${index}`, path: numericTargetChoice.path, label: displayLabel },
        displayLabel,
        matches: (outputId: string) => matching.has(outputId),
      }];
    }),
  ], [selections, selectedRightGoals, rightData.outputs]);
  const goals = useMemo(() => unavailableGoal ? [] : selections.flatMap(({ id }) => {
    const preset = presets.find(p => p.id === id);
    return preset ? [preset] : [];
  }), [selections, presets, unavailableGoal]);
  const [result, setResult] = useState<DesignerFindResult>();
  const [analysis, setAnalysis] = useState<ReturnType<typeof explainGoalOverlap>>();
  const [alternative, setAlternative] = useState<GoalAlternative>();
  const [preview, setPreview] = useState<Preview>();
  const [pins, setPins] = useState<Pin[]>([]);
  const [solving, setSolving] = useState(false);
  const [notice, setNotice] = useState("");
  const inputTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const goalQueries = useMemo(
    () => isRightStick || !dataset ? [] : [...goals.map(preset => ({
      label: preset.shortLabel,
      id: preset.id,
      query: buildTargetRequirementQuery(dataset.datasetId, preset),
    })), ...selections.flatMap(({ numeric }, index) => {
      if (!numeric || (numeric.operation === "range" && !numericGoalRange(numeric))) return [];
      const id = `numeric-${index}`;
      return [{ id, label: numericGoalLabel(numeric), query: numericGoalQuery(numeric, id, dataset.datasetId, direction) }];
    })],
    [goals, dataset, isRightStick, selections, direction],
  );
  const query = useMemo(
    () => buildDesignerQuery(goalQueries.map(goal => ranking && goal.id !== `numeric-${rankingIndex}`
      ? { ...goal.query, soft_objectives: [] } : goal.query)),
    [goalQueries, ranking, rankingIndex],
  );
  const hasExplicitRanking = !!ranking || goalQueries.some(goal => goal.query.soft_objectives.length > 0);
  const missingEvidence = query && dataset && !hasGoalEvidence(query, dataset);
  const missingRankingValues = useMemo(() => !isRightStick && ranking && dataset
    ? dataset.effectiveOutputs.some(output => leftNumericValue(ranking, dataset, output.output_id) == null)
    : false, [isRightStick, ranking, dataset]);
  const hasCompleteGoals = selections.every(({ id, numeric }) => numeric
    ? numeric.operation !== "range" || !!numericGoalRange(numeric)
    : goalChoices.some(choice => choice.id === id));
  const canSolve = hasCompleteGoals && !solving && (isRightStick
    ? !!rightData.rawToEffective && !!rightData.outputs && (rightRequirements.length > 0 || !!ranking)
    : !!query && !!dataset && !missingEvidence && !missingRankingValues);
  useEffect(() => () => clearTimeout(inputTimer.current), []);
  useEffect(() => {
    clearTimeout(inputTimer.current);
    setSolving(false);
    setResult(undefined);
    setAnalysis(undefined);
    setAlternative(undefined);
    setNotice("");
    setPreview(previous => previous?.kind === "candidate" ? undefined : previous);
  }, [mirrored]);
  const candidate =
    preview?.kind === "candidate"
      ? result?.candidates[preview.index]
      : undefined;
  const manual =
    preview?.kind === "manual"
      ? parseManualRawAssignment({
          rawX: offset(preview.x),
          rawY: offset(preview.y),
        })
      : undefined;
  const raw =
    manual?.status === "success" ? manual.rawCoord : candidate?.raw_coord;
  // Undo, redo and paired edits can change this cell without changing the
  // direction. Keep an applied preview only while it agrees with the new value.
  const previousAssignment = useRef(assigned);
  useEffect(() => {
    const before = previousAssignment.current;
    previousAssignment.current = assigned;
    if (before?.raw_x === assigned?.raw_x && before?.raw_y === assigned?.raw_y) return;
    if (!raw || raw.raw_x !== assigned?.raw_x || raw.raw_y !== assigned?.raw_y) setPreview(undefined);
  }, [assigned, raw]);
  const numericResults = candidate ? selections.flatMap(({ numeric }, index) => {
    if (!numeric) return [];
    const raw = candidate.raw_coord;
    let value: number | null | undefined;
    if (isRightStick) {
      const effective = rightData.geometry?.lookup(rightStick.setting, raw).effective;
      if (effective) value = rightNumericValue(numeric, effective.x, effective.y);
    } else {
      const outputId = dataset?.getOutputIdForRawCoord(raw);
      if (dataset && outputId) value = leftNumericValue(numeric, dataset, outputId);
    }
    return value == null ? [] : [{ index, label: numericMetricName(numeric), value: formatNumericValue(numeric, value) }];
  }) : [];
  const defaultCenter = assigned && !configured ? assigned : undefined;
  const pointToApply = raw ?? (preview ? undefined : defaultCenter);
  const pointForAllDirections = pointToApply ?? (preview ? undefined : assigned);
  const mirrorImpossible = Boolean(mirrored && opposingDirection[direction] && raw && !rawMirror(raw));
  const effectiveSources =
    preview?.kind !== "effective" ? [] : isRightStick
      ? rightData.rawToEffective?.filter(row => row.output_id === preview.outputId) ?? []
      : dataset?.getRawSourcesForOutput(preview.outputId) ?? [];
  function displayEffective(raw: RawCoord) {
    if (!isRightStick) return dataset ? effectiveText(dataset,raw) : "unavailable";
    const effective = rightData.geometry?.lookup(rightStick.setting,raw).effective;
    return effective ? `(${effective.x}, ${effective.y})` : "unavailable";
  }
  function chooseGoals(values: typeof selections) {
    clearTimeout(inputTimer.current);
    setSolving(false);
    setGoals(values.length ? values : [{key: nextRow.current++, id: ""}]);
    setResult(undefined);
    setAnalysis(undefined);
    setAlternative(undefined);
    if (preview?.kind === "candidate") setPreview(undefined);
    setNotice(
      result && values.some(row => row.id)
        ? "Query changed. Find coordinates again to see current results."
        : "",
    );
  }
  const viewingGoals = maps.mapId === "together" || maps.mapId?.startsWith("numeric-")
    || allGoalChoices.some(choice => choice.id === maps.mapId);
  function showGoalMap() {
    if (!viewingGoals) previousMap.current = maps.mapId;
    maps.setMapId("together");
  }
  function removeGoal(key: number) {
    const remaining = selections.filter(row => row.key !== key);
    chooseGoals(remaining);
    // Numeric layer IDs include the row number. Never leave a different
    // goal selected just because it shifted into the same row.
    if (viewingGoals) {
      maps.setMapId(remaining.some(row => row.id) ? "together" : previousMap.current);
    }
  }
  function changeTapJump(enabled: boolean) {
    setTapJump(enabled);
    if (!selections.some(row => allGoalChoices.find(choice => choice.id === row.id)?.tapJump)) return;
    // Keep an unmatched ID so switching back restores it. Until then the
    // incomplete row blocks both the query and its color overlay.
    const focused = forTapJump(allGoalChoices, maps.mapId, enabled);
    if (focused && focused.id !== maps.mapId) maps.setMapId(focused.id);
    chooseGoals(selections.map(row => {
      const match = forTapJump(allGoalChoices, row.id, enabled);
      return match && match.id !== row.id ? {...row, id: match.id} : row;
    }));
    setPins([]);
  }
  function changeNumericGoal(index: number, draft: NumericGoalDraft) {
    chooseGoals(selections.map((selection, i) => i === index ? { ...selection, numeric: draft } : selection));
    showGoalMap();
  }
  function solve() {
    if (!canSolve) return;
    setSolving(true);
    setResult(undefined);
    setAnalysis(undefined);
    setAlternative(undefined);
    setPreview(undefined);
    setNotice("");
    inputTimer.current = setTimeout(() => {
      try {
        let next: DesignerFindResult;
        if (isRightStick) {
          next = findRightStickCoordinates(rightData, rightRequirements, direction, mirrored && !!opposingDirection[direction], ranking);
        } else {
          if (!query || !dataset) return;
          const found = solveSingleSlotQuery(
            {
              ...query,
              target_direction_key: direction,
              hard_constraints: mirrored && opposingDirection[direction]
                ? [...query.hard_constraints, {
                  kind:"raw_range", constraint_id:"mirrored-raw-x", axis:"raw_x", range:{min:1},
                }]
                : query.hard_constraints,
            },
            dataset as SingleSlotSolverDataset,
          );
          next = preferDesignerSide(found, direction, hasExplicitRanking);
        }
        if (next.feasible_count === 0 && selections.length > 1) {
          const paired = mirrored && !!opposingDirection[direction];
          const choices = goalChoices.filter(choice => selections.some(selection => selection.id === choice.id));
          const labels = new Map(choices.map(choice => [choice.id, choices.some(other => other !== choice && other.label === choice.label)
            ? [...choice.path, choice.label].join(" · ") : choice.label]));
          if (isRightStick && rightData.rawToEffective) {
            setAnalysis(explainGoalOverlap(rightData.rawToEffective, rightRequirements.map(goal => ({
              label: labels.get(goal.choice.id) ?? goal.displayLabel, matches: row => goal.matches(row.output_id),
            })), paired));
          } else if (dataset) {
            const requirements = goalQueries.flatMap(goal => goal.query.hard_constraints.length
              ? [{label: labels.get(goal.id) ?? goal.label, matches: createSingleSlotHardConstraintMatcher(goal.query, dataset)}] : []);
            setAnalysis(explainGoalOverlap(dataset.rawToEffective, requirements, paired));
          }
        }
        setResult(next);
        setPreview(
          next.best_candidate ? { kind: "candidate", index: 0 } : undefined,
        );
        setNotice(
          next.feasible_count
            ? `${next.feasible_count.toLocaleString()} coordinates match this query.`
              : selections.length > 1 ? "No coordinate meets every goal." : "No matching coordinates.",
        );
      } catch (error) {
        setNotice(error instanceof Error ? error.message : String(error));
      } finally {
        setSolving(false);
      }
    }, 0);
  }
  function manualRaw(value: RawCoord) {
    setPreview({
      kind: "manual",
      x: String(value.raw_x - 128),
      y: String(value.raw_y - 128),
    });
  }
  function editAxis(axis: "x" | "y", value: string) {
    setPreview({
      kind: "manual",
      x: preview?.kind === "manual" ? preview.x : String((detail?.raw_x ?? 128) - 128),
      y: preview?.kind === "manual" ? preview.y : String((detail?.raw_y ?? 128) - 128),
      [axis]: value,
    });
  }
  const pin = (value: DesignerCandidate) => {
    if (!isRightStick && !dataset) return;
    const raw = value.raw_coord;
    const id = JSON.stringify([raw.raw_x, raw.raw_y, selections.map(({id, numeric}) => [id, numeric])]);
    const outputId = isRightStick && rightData.geometry?.lookup(rightStick.setting,raw).outputId;
    setPins(previous => previous.some(pin => pin.id === id) ? previous : [...previous, {
      id,
      raw,
      results: isRightStick ? [...rightRequirements.map(goal => ({label:goal.displayLabel,
        status:outputId && goal.matches(outputId) ? "Matches" as const : "Outside zone" as const})),
        ...(ranking ? [{ label: numericGoalLabel(ranking), status: "Ranking" as const }] : [])] : goalQueries.map(goal => ({
        label: goals.find(preset => preset.id === goal.id)?.label ?? goal.label,
        status: !goal.query.hard_constraints.length ? "Ranking"
          : createSingleSlotHardConstraintMatcher(goal.query, dataset!)(raw) ? "Matches" : "Outside zone",
      })),
    }]);
  };
  const detail = raw ?? assigned;
  const canFillDirections = Boolean(session.options.profileAdapter && !baseStick);
  const canEditPair = !isRightStick && !!dataset && !!opposingDirection[direction];
  return (
    <>
      <section className="design-inspect">
        {children(changeTapJump)}
        {unavailableGoal && <p role="status">Goal colors are paused. Change the unavailable goal, remove it or switch back.</p>}
        {isRightStick ? <RightStickDesignMaps tapJump={tapJump} previewStickControls={previewStickControls} {...rightStick} alternative={alternative} onEndAlternative={() => setAlternative(undefined)} assigned={assigned} defaultCenter={!!defaultCenter} preview={raw} mapSize={mapSize}
          previewOutputId={preview?.kind === "effective" ? preview.outputId : undefined}
          data={rightData} goals={unavailableGoal ? [] : rightRequirements} hasRanking={!!ranking} pins={pins.map(pin => pin.raw)}
          setSetting={setting => {
            if (setting === rightStick.setting) return;
            const retained = selections.filter(({ id }) => rightGoals.find(goal => goal.choice.id === id)?.map.kind !== "gameplay");
            chooseGoals(retained);
            if (preview?.kind === "effective") setPreview(undefined);
            setPins([]);
            rightStick.setSetting(setting);
          }}
          onMapSizeChange={onMapSizeChange} onManual={manualRaw} onOutput={outputId => setPreview({kind:"effective", outputId})} /> : dataset && <DesignMaps tapJump={tapJump} {...leftStick}
          previewStickControls={previewStickControls}
          dataset={dataset}
          alternative={alternative}
          onEndAlternative={() => setAlternative(undefined)}
          profile={profile}
          modifierId={modifierId}
          direction={direction}
          assigned={assigned}
          defaultCenter={!!defaultCenter}
          preview={raw}
          previewOutputId={preview?.kind === "effective" ? preview.outputId : undefined}
          pins={pins.map(pin => pin.raw)}
          goalQueries={unavailableGoal ? [] : goalQueries}
          shield={shield}
          {...(aerial && {aerialSources:aerial.sources})}
          mapSize={mapSize}
          onMapSizeChange={onMapSizeChange}
          onManual={manualRaw}
          onOutput={(outputId) => setPreview({ kind: "effective", outputId })}
        />}
        {(isRightStick || !shield || leftStick.mapId !== shieldContext || alternative) && <small className="design-source-scope">
          GameCube / GC adapter · Smash Ultimate {isRightStick ? "right stick" : "left stick"}
        </small>}
        {!isRightStick && aerialFailed && <p role="status">Aerial attack data could not be loaded.</p>}
      </section>
      <section className="design-query" aria-label="Coordinate and goal controls">
        <section className="design-offset" aria-label="Selected offset">
          <h2>Selected offset</h2>
          <fieldset className="design-manual">
            <legend>Offset from center</legend>
            <label>
              X offset
              <input
                inputMode="numeric"
                value={
                  preview?.kind === "manual" ? preview.x : detail ? detail.raw_x - 128 : ""
                }
                onChange={(e) => editAxis("x", e.target.value)}
              />
            </label>
            <label>
              Y offset
              <input
                inputMode="numeric"
                value={
                  preview?.kind === "manual" ? preview.y : detail ? detail.raw_y - 128 : ""
                }
                onChange={(e) => editAxis("y", e.target.value)}
              />
            </label>
          </fieldset>
          {preview?.kind === "effective" && (
            <label>
              Choose an exact stick position
              <select
                value=""
                onChange={(e) => {
                  const value = effectiveSources[Number(e.target.value)];
                  if (value) manualRaw(value);
                }}
              >
                <option value="">Select offsets</option>
                {effectiveSources.map((r, i) => (
                  <option key={i} value={i}>
                    {offsetText(r)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <p className="design-caption" aria-live="polite">
            {manual?.status === "error"
              ? "Enter whole offsets from −128 to +127."
              : preview?.kind === "manual"
                ? "Offset ready to apply."
                : candidate
                  ? "Selected offset " + offsetText(candidate.raw_coord)
                  : preview?.kind === "effective"
                    ? "Choose an exact offset for this effective output."
                    : defaultCenter
                      ? "Apply the center coordinate or enter another offset."
                      : "Pick a point or enter an X and Y offset."}
          </p>
        <div className="design-action">
          {mirrorImpossible && <small role="status">The −128 X offset has no opposite byte. Choose an independent direction to use it.</small>}
          <button
            className="design-primary"
            disabled={!pointToApply || mirrorImpossible || saveState === "Saving…"}
            onClick={() => pointToApply && session.apply(modifierId, direction, pointToApply, mirrored)}
          >
            Apply to {modifier.label}{fixed ? "" : " · " + direction}
          </button>
          {session.options.profileAdapter && !baseStick && !fixed && <button type="button" onClick={() => void session.saveReusable(modifierId)}>
            Save as reusable modifier
          </button>}
          {assignToButton}
          {saveState === "Could not save" ? <p role="alert">{message}</p> : <IdeNotice>{message}</IdeNotice>}
          {session.options.profileAdapter && saveState === "Could not save" &&
            <button type="button" onClick={() => session.discard()}>Discard pending design changes</button>}
        </div>
        </section>
        {(isRightStick ? goalChoices.length > 0 : !!dataset) && <section className="design-query-body" aria-label="Smash goals">
          <h2>Design from a Smash goal</h2>
          {isRightStick && <p className="design-caption">Each goal checks its own context in the selected in-game setting. Projected outcomes assume the original left-stick rules. Airborne movement goals match individual thresholds.</p>}
          {selections.map(({ key, id: selected, numeric, started }, index) => {
            const label = index === 0 ? "Goal" : `Goal ${index + 1}`;
            const selection = allGoalChoices.find(choice => choice.id === selected);
            const unavailable = selected && !numeric && !goalChoices.some(choice => choice.id === selected);
            const selectedPreset = !unavailable && presets.find(preset => preset.id === selected);
            return (
              <div className="design-goal-row" key={key}>
                <div className="design-goal-heading">
                  <h3>Goal {index + 1}{selection && " · " + (numeric ? numericGoalLabel(numeric) : selection.label)}</h3>
                  <button type="button" aria-label={`Remove goal ${index + 1}`}
                    disabled={!started && selections.length === 1} onClick={() => removeGoal(key)}>
                    <span aria-hidden="true">×</span> Remove
                  </button>
                </div>
                <DesignTaxonomyPicker
                  label={label}
                  choices={goalChoices}
                  value={selected}
                  excluded={selections.filter((_, i) => i !== index).map(selection => selection.id)}
                  onChange={id => {
                    const next = id === numericTargetChoice.id ? {
                      id, numeric: rankingIndex === -1 ? initialNumericGoal : { ...initialNumericGoal, operation: "range" as const },
                    } : { id };
                    chooseGoals(selections.map((value, i) => i === index ? {key, started: true, ...next} : value));
                    if (id) showGoalMap();
                  }}
                />
                {unavailable && <p role="status">{selection?.tapJump
                  ? selection.path.slice(1).join(" · ") + " needs Tap Jump " + (selection.tapJump.enabled ? "on" : "off") + " for this goal."
                  : "This goal is unavailable for this right-stick setting."} Switch back, choose another goal or remove it.</p>}
                {selectedPreset && selectedPreset.design && <p className="design-goal-explanation">{selectedPreset.description}</p>}
                {numeric && <NumericDesignGoal label={label} draft={numeric}
                  rankingAvailable={rankingIndex === -1 || rankingIndex === index}
                  onChange={draft => changeNumericGoal(index, draft)} />}
              </div>
            );
          })}
          <button type="button" disabled={!hasCompleteGoals} onClick={() => chooseGoals([...selections, {key: nextRow.current++, id: ""}])}>
            Add goal
          </button>
          {selectedRightGoals.length > 0 && <details>
            <summary>Goal requirements and sources</summary>
            {selectedRightGoals.map(goal => {
              const {mode, scope, source, inferred} = describeRightStickMap(goal.map);
              return <section key={goal.choice.id} className="design-req">
                <h3>{goal.displayLabel}</h3>
                <p>{mode} · {scope}</p>
                {goal.threshold && <small>{goal.threshold}</small>}
                {inferred && <small>Richter’s angled aerial band uses inferred boundaries.</small>}
                <div className="inspection-tags">{source.map(path => <span key={path}>{path}</span>)}</div>
              </section>;
            })}
          </details>}
          {dataset && goals.length > 0 && (
            <details>
              <summary>Goal requirements and sources</summary>
              {goals.map(preset => {
                const aerialSource = aerial?.sources.find(source => preset.sourceReferences.some(ref => ref.registryId === source.registry_id));
                if (aerialSource) return <section key={preset.id} className="design-req">
                  <h3>{preset.label}</h3>
                  <p>{preset.description}</p>
                  <small><a download="aerial-source.json" href={`data:application/json,${encodeURIComponent(JSON.stringify(aerialSource,null,2))}`}>
                    Download source details
                  </a></small>
                  {aerialSource.context_metadata.fighter === "Richter" && <small>Richter’s angle cutoffs are inferred.</small>}
                </section>;
                const references = preset.sourceReferences.map(ref => {
                  const source = ref.registryId ? dataset.getSemanticSourceByRegistryId(ref.registryId) : undefined;
                  return { ref, source, rule: source && "rule_provenance" in source ? source.rule_provenance : undefined };
                });
                const ruleBacked = references.some(reference => reference.rule);
                const notes = ruleBacked ? preset.boundaryNotes.filter(note => !/\bframe-one\b/i.test(note)) : preset.boundaryNotes;
                return <section key={preset.id} className="design-req">
                  <h3>{preset.label}</h3>
                  <p>{ruleBacked ? "Uses the approved B-special rules and measured left-stick outputs." : preset.description}</p>
                  {references.map(({ ref, source, rule }, index) => rule && source
                    ? <small key={index}><a download="specials-source.json" href={`data:application/json,${encodeURIComponent(JSON.stringify({
                        reference: ref, scope: source.scope, rule_provenance: rule,
                      }, null, 2))}`}>Download source details</a></small>
                    : <dl className="inspection-facts" key={index}>
                        {ref.sourceLabel && <div><dt>Source</dt><dd>{ref.sourceLabel}</dd></div>}
                        {ref.registryId && <div><dt>Registry</dt><dd>{ref.registryId}</dd></div>}
                        {ref.sourceId && <div><dt>Source ID</dt><dd>{ref.sourceId}</dd></div>}
                        {ref.mapVariantId && <div><dt>Variant</dt><dd>{ref.mapVariantId}</dd></div>}
                      </dl>)}
                  {notes.map(note => <small key={note}>{note}</small>)}
                </section>;
              })}
            </details>
          )}
          {missingEvidence && (
            <p role="alert">
              The required gameplay source is unavailable in this dataset.
            </p>
          )}
          {missingRankingValues && ranking && (
            <p role="alert">This dataset is missing {numericMetricName(ranking)} values needed for ranking.</p>
          )}
          <button
            className="design-find"
            disabled={!canSolve}
            onClick={solve}
          >
            {solving ? "Finding coordinates…" : "Find coordinates"}
          </button>
          {solving ? <p className="design-feedback" role="status">Finding coordinates for the selected goals…</p> :
            <IdeNotice onDismiss={() => setNotice("")}>{notice}</IdeNotice>}
          {analysis && <GoalOverlapResults analysis={analysis} selected={alternative} onSelect={setAlternative}
            rankingOnly={!!ranking || goalQueries.some(goal => !goal.query.hard_constraints.length)} />}
          {result && result.feasible_count > 0 && (
            <div className="design-candidates">
              <p className="design-caption">{hasExplicitRanking ? "Ranked by the selected goals." : `Prefers the ${preferredHorizontalSide(direction)} side, then the largest stick output.`}</p>
              <label>
                Compare candidates
                <select
                  aria-label="Compare candidates"
                  value={
                    preview?.kind === "candidate" ? String(preview.index) : ""
                  }
                  onChange={(e) => {
                    if (e.target.value !== "")
                      setPreview({
                        kind: "candidate",
                        index: Number(e.target.value),
                      });
                  }}
                >
                  <option value="">Select a result</option>
                  {result.candidates.slice(0, 20).map((c, i) => (
                    <option key={i} value={i}>
                      {i === 0 ? "Recommended" : "#" + (i + 1)} · raw{" "}
                      {offsetText(c.raw_coord)} →{" "}
                      {displayEffective(c.raw_coord)}
                    </option>
                  ))}
                </select>
              </label>
              {numericResults.length > 0 && <dl className="inspection-facts" aria-label="Candidate numeric values">
                {numericResults.map(({ index, label, value }) =>
                  <div key={index}><dt>{label}</dt><dd>{value}</dd></div>)}
              </dl>}
              <button
                disabled={!candidate}
                onClick={() => candidate && pin(candidate)}
              >
                Pin for comparison
              </button>
            </div>
          )}
          {pins.length > 0 && (
            <section className="design-pins">
              <h3>Comparison pins ({pins.length})</h3>
              <ul>
                {pins.map((p) => (
                  <li key={p.id} className="design-pin">
                    <strong>{offsetText(p.raw)}</strong>
                    <small>Effective {displayEffective(p.raw)}</small>
                    <ul>{p.results.map(result => <li key={result.label}>{result.label} · {result.status}</li>)}</ul>
                    <button type="button" onClick={() => manualRaw(p.raw)}>Preview offset</button>{" "}
                    <button type="button" onClick={() => setPins(pins.filter(other => other !== p))}
                      aria-label={"Remove pin " + offsetText(p.raw)}>Remove</button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </section>}
      </section>
      <DesignTools title="Modifier tools" items={[
        {label:"All directions while held", description:"Check the output for each input, including neutral.", content: !fixed && <div className="design-held-outputs">
          <p className="design-caption">Rows show Up, no vertical input and Down. Columns show Left, no horizontal input and Right. The middle cell is what you send with no direction held.</p>
          <dl>
            {directions.map(key => {
              const output = modifier.outputs_by_direction[key];
              return <div key={key}>
                <dt>{key} {signs[key]} {directionLabels[key]}</dt>
                <dd>{output ? offsetText(output) : session.options.profileAdapter ? "X 0, Y 0" : "Unassigned"}</dd>
              </div>;
            })}
          </dl>
        </div>},
        {label:"Direction tools", description:canFillDirections ? "Set a fixed output, ignore vertical input or edit one direction." : "Copy, mirror or reset a direction.", content: !fixed && (canFillDirections || canEditPair || canReset) && <div className="design-direction-tools">
          {canFillDirections && <DirectionShortcuts modifier={modifier} direction={direction}
            point={pointForAllDirections} previewing={!!preview} saving={saveState === "Saving…"}
            apply={fill => {
              session.fillStickMap(modifierId, fill);
              setPreview(undefined);
            }} />}
          {canEditPair && dataset && <PairedDirectionEdit session={session} dataset={dataset} />}
          {canReset && <section>
            <h4>{session.options.profileAdapter ? "Return to center" : "Remove the assignment"}</h4>
            <p className="design-caption">{[direction, ...(mirrored ? [opposingDirection[direction]] : [])]
              .map(key => key && directionLabels[key]).filter(Boolean).join(" and ")}
              {session.options.profileAdapter ? " will send X 0, Y 0." : " will become unassigned."} Other directions stay the same.</p>
            <button type="button" onClick={() => {
              setPreview(undefined);
              if (session.options.profileAdapter) {
                session.apply(modifierId, direction, {raw_x:128, raw_y:128}, mirrored, false);
                return;
              }
              const next = clearProfileAssignment(profile, { modifierId, directionKey: direction });
              const pair = mirrored ? opposingDirection[direction] : undefined;
              session.replace(pair ? clearProfileAssignment(next, { modifierId, directionKey: pair }) : next);
            }}>
              {session.options.profileAdapter ? "Reset" : "Clear"} {modifier.label} · {direction}{mirrored && opposingDirection[direction] ? ` and ${opposingDirection[direction]}` : ""}
            </button>
          </section>}
        </div>},
        {label:"Button assignments", description:"See when this output is used and which stick it controls.", content:assignments},
        {label:"Coordinate details", description:"Inspect the selected point and its measured gameplay outcomes.", content: !isRightStick && dataset && detail && <SourceDetails dataset={dataset} raw={detail} />},
      ]} />
    </>
  );
}

function DirectionShortcuts({ modifier, direction, point, previewing, saving, apply }: {
  modifier: ModifierDirectionalMap;
  direction: DirectionKey;
  point: RawCoord | undefined;
  previewing: boolean;
  saving: boolean;
  apply: (fill: {point: RawCoord} | {row: DirectionKey}) => void;
}) {
  const [vertical, setVertical] = useState(directionRow(direction)[1]);
  const sources = directionRow(vertical);
  const outputs = sources.map(key => modifier.outputs_by_direction[key]);
  return <>
    <section>
      <h4>Send one fixed position</h4>
      <p className="design-caption">Give all nine inputs the same output, including neutral. For example, a Down Smash modifier can send straight Down even when you hold Up.</p>
      <p className="design-fill-point">{point ? (previewing ? "Preview · " : "Applied · ") + offsetText(point) : "Select a valid offset first."}</p>
      <button type="button" disabled={!point || saving} onClick={() => point && apply({point})}>
        Set all 9 inputs to this position
      </button>
    </section>
    <section className="design-horizontal-only">
      <h4>Ignore Up and Down</h4>
      <p className="design-caption">Keep control over Left and Right. For example, Left, Up-left and Down-left will all send the same offset.</p>
      <VisibleChoices label="Copy applied offsets from" value={vertical} onChange={setVertical}
        options={[[8, "Up"], [5, "No vertical input"], [2, "Down"]]} />
      {previewing && <p className="design-caption">Apply your preview first if you want to include it here.</p>}
      <table className="design-fill-preview" aria-label="Outputs after ignoring vertical input">
        <thead><tr><th>When you hold</th><th>Copy from</th><th>New offset</th></tr></thead>
        <tbody>{sources.map((key, index) => <tr key={key}>
          <th scope="row">{["Left or either left diagonal", "Up, neutral or Down", "Right or either right diagonal"][index]}</th>
          <td>{key} {signs[key]} {directionLabels[key]}</td>
          <td>{outputs[index] ? offsetText(outputs[index]).replace(/([XY]) /g, "$1\u00a0") : "Unassigned"}</td>
        </tr>)}</tbody>
      </table>
      <button type="button" disabled={saving || outputs.some(value => !value)} onClick={() => apply({row: vertical})}>
        Use these three offsets for all 9 inputs
      </button>
    </section>
  </>;
}

function DesignTools({title, items}: {
  title: string;
  items: {label: string; description: string; content: ReactNode}[];
}) {
  const available = items.filter(item => item.content);
  const [selection, select] = useState<string>();
  const current = available.find(item => item.label === selection) ?? available[0];
  if (!available.length) return null;
  return <section className="design-advanced design-toolbox" aria-label={title}>
    <h2>{title}</h2>
    <div className="design-tool-choices" role="group" aria-label={title + " options"}>
      {available.map(item => <button key={item.label} type="button" aria-pressed={current === item}
        onClick={() => select(item.label)}>
        <strong>{item.label}</strong><small>{item.description}</small>
      </button>)}
    </div>
    {current && <div className="design-tool-content" role="region" aria-label={current.label}>{current.content}</div>}
  </section>;
}

function StudyDownload({profile}: { profile: ReturnType<DesignerSession["getSnapshot"]>["profile"] }) {
  const [failed, setFailed] = useState(false);
  function download() {
    try {
      const bytes = new TextEncoder().encode(exportProfileJson(profile));
      setFailed(!downloadBuilderBytes(profileDownloadFilename(profile), bytes));
    } catch {
      setFailed(true);
    }
  }
  return <>
    <button type="button" onClick={download}>Download study</button>
    {failed && <IdeNotice onDismiss={() => setFailed(false)}>Could not download this study.</IdeNotice>}
  </>;
}

function DesignDocumentName({ name, onName }: { name: string; onName: (value: string) => void }) {
  const [draft, setDraft] = useState(name);
  return (
    <details>
      <summary>Design document name</summary>
      <form onSubmit={event => {
        event.preventDefault();
        if (draft.trim()) onName(draft.trim());
      }}>
        <label>Document name<input value={draft} onChange={event => setDraft(event.target.value)} /></label>
        <button disabled={!draft.trim() || draft.trim() === name}>Save document name</button>
      </form>
    </details>
  );
}

function ModifierActions({ session, modifier, nativeSource }: {
  session: DesignerSession;
  modifier: ModifierDirectionalMap;
  nativeSource: Abi3Source | undefined;
}) {
  const menuId = useId();
  const [label, setLabel] = useState(modifier.label);
  const [action, setAction] = useState<"rename" | "delete">();
  const nameProblem = action === "rename" ? modifierNameProblem(session, nativeSource, label, modifier.modifier_id) : undefined;
  const removal = action === "delete" && nativeSource ? abi3MapRemoval(nativeSource, modifier.modifier_id) : undefined;
  const dpadCenter = removal && nativeSource ? abi3MapUses(nativeSource,modifier.modifier_id).dpad?.effect : undefined;
  const bindings = removal?.bindings ?? [];
  const blockers = removal?.blockers.filter(row => row !== dpadCenter) ?? [];
  return (
    <div className="design-modifier-actions">
      <button type="button" aria-label={`Manage ${modifier.label}`} popoverTarget={menuId}>···</button>
      <div className="design-modifier-menu" id={menuId} popover="auto" onToggle={event => {
        if (event.newState === "closed") {
          setAction(undefined);
          setLabel(modifier.label);
        }
      }}>
        <button type="button" onClick={() => setAction("rename")}>Rename</button>
        <button type="button" popoverTarget={menuId} popoverTargetAction="hide"
          onClick={() => session.duplicate(modifier.modifier_id)}>Duplicate</button>
        <button className="ide-danger-quiet" type="button" onClick={() => setAction("delete")}>Delete</button>
        {action === "rename" && <form onSubmit={event => {
          event.preventDefault();
          if (nameProblem) return;
          if (label.trim()) session.rename(label.trim(), modifier.modifier_id);
          setAction(undefined);
        }}>
          <label>New modifier name<input autoFocus value={label} maxLength={80} onChange={event => setLabel(event.target.value)} /></label>
          {nameProblem && <small role="alert">{nameProblem}</small>}
          <button disabled={!label.trim() || !!nameProblem || label.trim() === modifier.label}>Save name</button>
        </form>}
        {action === "delete" && <div>
          <p>Delete {modifier.label} and its offsets from this design?</p>
          {!!bindings.length && <>
            <p>Remove the modifier from these button assignments</p>
            <ul>{bindings.map(({input, layer}) => <li key={input + layer}>{input} · {layer ? abi3LayerName(layer) : "Base"}</li>)}</ul>
          </>}
          {blockers.length ? <>
            <p>Change or remove these rules in Controller → Advanced authoring → Stick effects first.</p>
            <ul>{blockers.map(effect => <li key={effect.target + effect.priority}>
              {stickLabels[effect.target]} · Priority {effect.priority}{effect.when !== "true" && " · Conditional"}
            </li>)}</ul>
          </> : <button className="ide-danger" type="button" onClick={() => session.remove(modifier.modifier_id)}>
            {bindings.length ? "Unassign and delete" : "Confirm deletion"}
          </button>}
        </div>}
        {action && <button type="button" onClick={() => setAction(undefined)}>Cancel</button>}
      </div>
    </div>
  );
}

function SourceDetails({
  dataset,
  raw,
}: {
  dataset: IndexedDataset;
  raw: RawCoord;
}) {
  const inspect = useMemo(
    () => createAssignmentSemanticInspector({ dataset }),
    [dataset],
  );
  const info = useMemo(
    () => inspect({ rawCoord: raw }),
    [inspect, raw.raw_x, raw.raw_y],
  );
  const sources = info.outputId
    ? dataset.getRawSourcesForOutput(info.outputId)
    : [];
  return (
    <section>
      <h3>How the game reads this position</h3>
      <p>
        Raw {rawText(raw)} → effective {effectiveText(dataset, raw)}
      </p>
      <div className="design-coordinate-scalars">
        <EffectiveAngleMagnitude effective={leftEffectiveReadout(dataset, info.outputId)} />
      </div>
      <h4>Equivalent stick positions</h4>
      <p className="design-caption">Each position below produces the same effective X and Y in Ultimate.</p>
      <div className="design-coordinate-list" tabIndex={0} aria-label="Equivalent raw coordinates">
        {sources.map(source => <code key={source.raw_x + "," + source.raw_y}>{rawText(source)}</code>)}
      </div>
      <h4>What this position can do</h4>
      <table className="design-evidence-table">
        <thead><tr><th>Gameplay context</th><th>Outcome</th></tr></thead>
        <tbody>{info.movementOutcomes.map(m => <tr key={m.registryId}>
          <th scope="row">{m.mapVariantLabel}</th>
          <td>{dataset.getResolvedOutcome(m.mapVariantId, raw) ?? "No matched label"}</td>
        </tr>)}</tbody>
      </table>
      <p className="design-caption">Some positions share an effective output but have different movement results. The table uses the exact raw position.</p>
    </section>
  );
}
