import { lazyPanel } from "./lazyPanel";
import {hasNameIndex} from '../builder/abi3Names';
import { useEffect, useRef, useState } from "react";
import { compileNativeAbi3, parseNativeAbi3Source, type Abi3CompileReport, type Abi3Source } from "@senscope/glyph-native";
import { abi3ProjectSource, glyphPlateLabels, type Abi3GlyphProject } from "@senscope/glyph-project";
import { defaultProfileLighting, type ProfileLightingUpdate } from "../builder/ProfileRgbEditor";
import type { Abi3Session } from "../builder/Abi3Session";
import type { Abi3SessionState } from "../builder/Abi3Session";
import { abi3GuidedTriggerEditor } from "../builder/abi3GameCubeTriggers";
import { errorDetail } from "../builder/lifecycle";
import { PlateIllustration } from "./PlateIllustration";
import { WorkspaceIcon } from "./WorkspaceIcon";
import { Abi3Capacity } from "./Abi3Capacity";
import { abi3LayerName, abi3LayoutPredicates } from "./abi3VisualModel";
import type { ProfilePage } from "./profileLocation";
const Abi3ControllerEditor = lazyPanel("advanced authoring", () => import("./Abi3ControllerEditor").then(m => m.Abi3ControllerEditor));
const Abi3VisualController = lazyPanel("Controller", () => import("./Abi3VisualController").then(m => m.Abi3VisualController));
const Abi3ScenarioInspector = lazyPanel("Review", () => import("./Abi3ScenarioInspector").then(m => m.Abi3ScenarioInspector));

function sourceEditLabel(before: Abi3Source, after: Abi3Source) {
  const priorLayers = abi3LayoutPredicates(before);
  const nextLayers = abi3LayoutPredicates(after);
  const added = nextLayers.find(row => !priorLayers.some(layer => layer.name === row.name));
  const removed = priorLayers.find(row => !nextLayers.some(layer => layer.name === row.name));
  if (added && removed) return "rename layer " + abi3LayerName(removed.name);
  if (removed) return "remove layer " + abi3LayerName(removed.name);
  if (added) return "add layer " + abi3LayerName(added.name);
  if (JSON.stringify(before.axisPolicies) !== JSON.stringify(after.axisPolicies)) return "opposite direction settings";
  const inputs = new Set([...before.groups, ...after.groups].map(group => group.physical));
  const changed = [...inputs].filter(id => JSON.stringify(before.groups.find(group => group.physical === id)) !==
    JSON.stringify(after.groups.find(group => group.physical === id)));
  if (changed.length === 1) return changed[0] + " assignments";
  if (JSON.stringify(before.effects) !== JSON.stringify(after.effects)) return "stick effects";
  if (JSON.stringify(before.predicates) !== JSON.stringify(after.predicates)) return "layer hold rules";
  if (JSON.stringify(before.gates) !== JSON.stringify(after.gates)) return "digital directions";
  if (JSON.stringify(before.triggers) !== JSON.stringify(after.triggers)) return "trigger strength";
  return "controller edit";
}

export function Abi3ProfileWorkspace({ project, state, session, page, edit, onDesign, modifierToAssign, modifierAssignmentStick, finishModifierAssignment }: {
  project: Abi3GlyphProject;
  state: Abi3SessionState;
  session: Abi3Session;
  page: ProfilePage;
  edit: () => void;
  onDesign: () => void;
  modifierToAssign: string | undefined;
  modifierAssignmentStick: "leftStick" | "rightStick" | undefined;
  finishModifierAssignment: () => void;
}) {
  const [report, setReport] = useState<{ text: string; value: Abi3CompileReport }>();
  const editingSourceText = useRef(false);
  const [formDraft, setFormDraft] = useState<{text: string; source: Abi3Source}>();
  const [compileError, setCompileError] = useState("");
  const [lightingError, setLightingError] = useState("");
  const [scope, setScope] = useState("");
  const [pane, setPane] = useState<Parameters<typeof Abi3VisualController>[0]["pane"]>("Inputs");
  const source = abi3ProjectSource(project);
  const draft = state.abi3Draft;
  const text = draft ?? project.native_source_text;
  useEffect(() => {
    let current = true;
    setCompileError("");
    void compileNativeAbi3(text).then(({ report }) => {
      if (current) setReport({ text, value: report });
    }, reason => { if (current) setCompileError(errorDetail(reason)); });
    return () => { current = false; };
  }, [text]);
  let parsed: Abi3Source | undefined = source;
  let sourceError = "";
  if (draft !== undefined) {
    try { parsed = parseNativeAbi3Source(draft); }
    catch (reason) { parsed = undefined; sourceError = errorDetail(reason); }
  }
  const editable = parsed ?? (formDraft?.text === draft ? formDraft?.source : undefined);
  const previewSource = parsed ?? source;
  const guidedSource = pane === "Priorities" ? editable ?? source : previewSource;
  const triggers = page === "controller" ? abi3GuidedTriggerEditor(guidedSource, {
    gameCubeEnabled: project.package_settings.backends.includes(3),
    preserveDigitalOnly: project.authoring_origin === "reconstructed",
  }) : undefined;
  const disabled = state.editing || state.busy;
  const capacity = {
    source: previewSource,
    report: report?.text === text ? report.value : undefined,
    release: page === "controller" && parsed && !disabled ? stage : undefined,
  };

  function stage(next: Abi3Source) {
    const text = JSON.stringify(next, null, 2) + "\n";
    setFormDraft({text, source:next});
    session.setAbi3SourceDraft(text, sourceEditLabel(editable ?? source, next));
  }
  function stageGuided(next: Abi3Source) {
    const realized = triggers ? triggers.apply(next) : next;
    // Validate limits before replacing a usable draft, including USB-only profiles.
    parseNativeAbi3Source(JSON.stringify(realized));
    stage(realized);
  }

  async function updateLighting(change: ProfileLightingUpdate) {
    const live = session.getSnapshot();
    if (!live.abi3Working || live.abi3Working.project.project_id !== project.project_id) return;
    const settings = live.abi3Working.project.package_settings;
    const current = settings.rgb ?? defaultProfileLighting;
    const rgb = change(current);
    if (rgb === current) return;
    setLightingError("");
    if (!await session.editAbi3Project(live.abi3Working.generation, {
      ...(live.abi3Draft === undefined ? {} : {native_source_text:live.abi3Draft}),
      package_settings:{...settings, rgb},
    }, "button lighting")) setLightingError(session.getSnapshot().diagnostic?.detail ?? "The lighting edit could not be applied.");
  }

  const alert = sourceError || compileError || lightingError || state.diagnostic?.detail;
  const advanced = <>
    {editable && <fieldset disabled={disabled}><Abi3ControllerEditor source={editable} plate={glyphPlateLabels[project.layout_plate]} backends={project.package_settings.backends} stage={stage} /></fieldset>}
    <details open={!editable || undefined}>
      <summary>Native authoring source</summary>
      <p>Edit the complete ABI3 profile here. Apply source checks your changes and updates the local profile. Discard source edit restores the last applied version.</p>
      <label>ABI3 source<textarea aria-label="ABI3 source" rows={20} spellCheck={false} value={text} disabled={disabled}
        onBlur={() => { editingSourceText.current = false; }}
        onChange={event => {
          session.setAbi3SourceDraft(event.target.value, editingSourceText.current ? null : "native source edit");
          editingSourceText.current = true;
        }} /></label>
    </details>
    <button disabled={draft === undefined || disabled}
      onClick={() => void session.editAbi3Project(state.abi3Working!.generation, {native_source_text:text})}>Apply source</button>
    <button disabled={draft === undefined || disabled}
      onClick={() => session.setAbi3SourceDraft(project.native_source_text, "discard source edit")}>Discard source edit</button>
  </>;

  if (page === "controller") return <>
    <Abi3VisualController key={project.project_id} project={project} source={triggers?.source ?? guidedSource}
      stage={stageGuided} stageOutputs={stage} originalSource={previewSource} realize={next=>triggers ? triggers.apply(next) : next} scenarioSource={text} advanced={advanced} disabled={disabled || !parsed}
      updateLighting={change => void updateLighting(change)} capacity={capacity} scope={scope} onScope={setScope}
      pane={pane} onPane={setPane} onDesign={onDesign} modifierToAssign={modifierToAssign}
      modifierAssignmentStick={modifierAssignmentStick}
      finishModifierAssignment={finishModifierAssignment} />
    {alert && <p role="alert">{alert}</p>}
  </>;

  if (page === "review") return <div className="ide-test-layout">
    <Abi3ScenarioInspector key={project.project_id} projectId={project.project_id} source={text} plate={glyphPlateLabels[project.layout_plate]} backends={project.package_settings.backends} />
    {alert && <p role="alert">{alert}</p>}
  </div>;

  return <section className="ide-panel ide-feature">
    <div className="ide-feature-copy">
    <h2>Controller profile</h2>
    <Abi3Capacity {...capacity} />
    {project.authoring_origin === "reconstructed" && (hasNameIndex(project.stored_labels) ? <p>This profile includes a name index. Check the names under Design and Controller.</p> : <details>
      <summary>Recovered names and stored authoring labels</summary>
      <p>The importer generated predicate, role and asset names from the native profile. The authoring manifest keeps stored labels separately.</p>
      <h3>Generated roles</h3>
      <div className="inspection-tags" role="group" aria-label="Generated roles">{source.modifiers.length ? source.modifiers.map(name=><span key={name}>{name}</span>) : "None"}</div>
      <h3>Generated assets</h3>
      <div className="inspection-tags" role="group" aria-label="Generated assets">{Object.keys(source.assets).map(name=><span key={name}>{name}</span>)}</div>
      {project.stored_labels.length > 0 && <div className="inspection-scroll"><table>
        <thead><tr><th>Stored slot</th><th>Label on Glyph</th></tr></thead>
        <tbody>{project.stored_labels.map(label => <tr key={label.slot}><th scope="row">{label.slot+1}</th><td>{label.displayName}</td></tr>)}</tbody>
      </table></div>}
    </details>)}
    <div className="ide-actions"><button className="ide-primary" onClick={edit}><WorkspaceIcon name="controller" /> Edit controller inputs</button><button onClick={onDesign}><WorkspaceIcon name="design" /> Design a modifier</button></div>
    {alert && <p role="alert">{alert}</p>}
    </div>
    <PlateIllustration plate={glyphPlateLabels[project.layout_plate]} highlighted={new Set(previewSource.groups.filter(({base}) => base.digital.length || base.directions.length || base.modifier).map(group => group.physical))} />
  </section>;
}
