import { useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { ABI3_INPUTS, evaluateAbi3Scenario, parseNativeAbi3Source, type Abi3ScenarioSample } from "@senscope/glyph-native";

import { Abi3AssignmentFace, abi3AssignmentLabel, GlyphPlateInputs, plateInputs } from "../builder/GlyphPlateInputs";
import { GameControlIcon } from "../builder/GameControlIcon";
import type { GlyphProfileBackend, NativePhysicalButton } from "@senscope/glyph-project";
import { digitalPresentation } from "../builder/controllerObjects";
import { abi3BundleEquals, abi3ModifierName, abi3LayerName, abi3LayoutPredicates, abi3RoleName, abi3VisibleConditions } from "./abi3VisualModel";
import { contrastingRelease } from "./abi3ContrastingRelease";
import { orderedEffects } from "./abi3HoldRules";
import { Abi3SavedChecks } from "./Abi3SavedChecks";
import { abi3ConditionLabel, abi3SoloInputOutputs, inspectAbi3InputRules } from "./abi3InputRules";
import { Abi3PlatePicker } from "./Abi3PlatePicker";
import { Abi3OutputTrace } from "./Abi3OutputTrace";
import { Abi3InteractionExplorer } from "./Abi3InteractionExplorer";
import { IdeNotice } from "./IdeNotice";
import "../builder/profile-controller.css";
import "./abi3Scenario.css";

function Reading({label, children}: {label:string; children:ReactNode}) {
  return <tr><th scope="row">{label}</th><td><div className="scenario-reading">{children}</div></td></tr>;
}

const display = (items: readonly string[]) => items.join(", ") || "None";
const defaultBackends: readonly GlyphProfileBackend[] = [];

export type TryHoldsTimeline = {samples: Abi3ScenarioSample[]; index: number; resumed?: boolean};

export function Abi3ScenarioInspector({source, plate, backends = defaultBackends, condition, projectId, editAssignment, showStickEffects, timeline, startingNote}: {
  source: string;
  startingNote?: string | undefined;
  projectId?: string;
  timeline?: MutableRefObject<TryHoldsTimeline | undefined>;
  editAssignment?: (input: NativePhysicalButton, layer: string) => void;
  showStickEffects?: () => void;
  plate?: string;
  backends?: readonly GlyphProfileBackend[];
  condition?: string | undefined;
}) {
  const [samples, setSamples] = useState<Abi3ScenarioSample[]>(() => timeline?.current?.samples ?? [[]]);
  const [explorer,setExplorer] = useState<"unused"|"open"|"closed">("unused");
  const [trace,setTrace] = useState(false);
  const [beforeTrial,setBeforeTrial] = useState<TryHoldsTimeline>();
  const [sequenceKey,newSequence] = useState(0);
  function replaceSequence(steps: Abi3ScenarioSample[], at: number) {
    setSamples(steps);
    setIndex(at);
    // A name being typed for the previous sequence must not be used for this one.
    newSequence(value => value + 1);
  }
  const [initial] = useState(() => timeline?.current?.resumed ? undefined : samples);
  const exploreButton = useRef<HTMLButtonElement>(null);
  const [buttons, setButtons] = useState<string[]>([]);
  const stepSummary = useRef<HTMLParagraphElement>(null);
  const [index, setIndex] = useState(() => timeline?.current?.index ?? 0);
  useEffect(() => {
    if (timeline) timeline.current = {samples, index, resumed:true};
  }, [samples, index, timeline]);
  useEffect(() => {
    if (explorer === "closed") exploreButton.current?.focus();
  }, [explorer]);
  const [watched, setWatched] = useState("");
  const [inspectSteps, setInspectSteps] = useState(false);
  const result = useMemo(() => {
    try {
      const parsed = parseNativeAbi3Source(source);
      const rules = inspectAbi3InputRules(parsed);
      return {parsed, rules,
        solo:plate ? abi3SoloInputOutputs(parsed,plateInputs(plate),backends) : undefined,
        dpadInputs:rules.dpadInputs,
        groups:parsed.groups.map(group => ({...group,overrides:group.overrides.slice().sort((a,b) => a.priority - b.priority)})),
        layers:abi3LayoutPredicates(parsed),
        conditions:abi3VisibleConditions(parsed),
        names:Object.fromEntries(parsed.modifiers.map(role => [role,abi3RoleName(parsed,role)]))};
    }
    catch (error) { return {error: error instanceof Error ? error.message : String(error)}; }
  }, [source,plate,backends]);
  const simulation = useMemo(() => {
    try { return {frames:result.parsed ? evaluateAbi3Scenario(result.parsed, samples) : []}; }
    catch (error) { return {frames:[], error:error instanceof Error ? error.message : String(error)}; }
  }, [result, samples]);
  const frame = simulation.frames[index];
  const activePredicates = new Set(frame?.predicates);
  const ruleName = (id:string) => result.parsed ? abi3ConditionLabel(result.parsed,id) : abi3LayerName(id);
  const activeLayouts = result.layers?.filter(row => activePredicates.has(row.name)).map(row => ruleName(row.name)) ?? [];
  const selectedBundles = new Map(frame?.selectedBundles.map(row => [row.physical, row]));
  const labels: Record<string,string> = {};
  const faces: Record<string,ReactNode> = {};
  const descriptions: Record<string,string> = {};
  const changedButtons = new Set<string>();
  if (result.names) {
    const roles = result.names;
    for (const group of result.groups) {
      const selected = selectedBundles.get(group.physical);
      const override = group.overrides.find(row => activePredicates.has(row.predicate));
      const predicate = selected ? selected.predicate : override?.predicate;
      const bundle = selected?.bundle ?? override?.bundle ?? group.base;
      labels[group.physical] = abi3AssignmentLabel(bundle, backends, result.names);
      faces[group.physical] = <Abi3AssignmentFace bundle={bundle} backends={backends} roles={roles}
        dpad={result.dpadInputs.has(group.physical)} />;
      if (predicate) {
        descriptions[group.physical] = "Layer " + ruleName(predicate);
        if (!abi3BundleEquals(group.base, bundle)) changedButtons.add(group.physical);
      }
    }
    for (const input of result.dpadInputs) {
      labels[input] = [labels[input], "D-pad"].filter(Boolean).join(" · ");
      faces[input] ??= <span className="controller-plate-game-icons"><GameControlIcon glyph="D-pad" /></span>;
    }
    for (const [id,output] of result.solo ?? []) {
      if ((!frame?.held.length || (frame.held.length === 1 && frame.held[0] === id)) && !labels[id]) {
        labels[id] = output.face;
        if (output.digital?.length) faces[id] = <Abi3AssignmentFace backends={backends} roles={roles}
          bundle={{digital:output.digital,directions:[],modifier:null}} extra={Object.values(output.stickFaces)} />;
        else delete faces[id];
        descriptions[id] = [descriptions[id],"Pressed alone · " + output.description].filter(Boolean).join(" · ");
      }
    }
  }
  const watchedCondition = condition ?? result.conditions?.find(row => row.name === watched)?.name;
  const stickSummary = ([x, y]: readonly [number, number]) => x === 0 && y === 0 ? "Centered" :
    [x && `${x > 0 ? "Right" : "Left"} ${Math.abs(x)}`, y && `${y > 0 ? "Up" : "Down"} ${Math.abs(y)}`].filter(Boolean).join(" · ");
  const roleName = (role:string) => result.names?.[role] ?? role;
  function append(action: "press" | "release" | "hold" | "replace", inputs = buttons) {
    const next = samples.slice(0, index + 1);
    next.push(action === "replace" ? inputs : action === "hold" ? {} : {[action]: inputs});
    setSamples(next);
    setIndex(next.length - 1);
  }
  const alternate = editAssignment && condition && frame && result.parsed && index===1 && Array.isArray(samples[index])
    ? contrastingRelease(result.parsed,frame.held,{layer:condition}) : undefined;
  const stepActions = frame && [
    frame.pressed.length ? "Pressed " + frame.pressed.join(" + ") : "",
    frame.released.length ? "Released " + frame.released.join(" + ") : "",
  ].filter(Boolean).join(" · ");
  return <section className="ide-panel abi3-scenario" aria-label="Scenario inspector">
    <header className="scenario-heading">
      <h2>{explorer === "open" ? "Explore combinations" : editAssignment ? "Try holds" : "Scenario inspector"}</h2>
      <div className="ide-actions">
        {beforeTrial && explorer !== "open" && <button type="button" onClick={() => {
          replaceSequence(beforeTrial.samples,beforeTrial.index);
          setBeforeTrial(undefined);
        }}>Return to previous sequence</button>}
        {frame && explorer !== "open" && <button type="button" aria-expanded={trace}
          onClick={() => setTrace(!trace)}>Why this output?</button>}
        {editAssignment && result.parsed && plate && <button ref={exploreButton} type="button" onClick={() =>
          setExplorer(explorer === "open" ? "closed" : "open")}>
          {explorer === "open" ? "Back to Try holds" : "Explore combinations"}
        </button>}
      </div>
    </header>
    {explorer !== "unused" && result.parsed && plate && <div hidden={explorer !== "open"}>
      <Abi3InteractionExplorer source={result.parsed} plate={plate} backends={backends} projectId={projectId}
        tryHolds={held => {
          // A table row represents simultaneous inputs from rest, never a sequence.
          if (!beforeTrial && samples.length > 1) setBeforeTrial({samples,index});
          replaceSequence([[],[...held]],1);
          setExplorer("closed");
          setTrace(true);
        }}/>
    </div>}
    <div hidden={explorer === "open"}>
    {startingNote && samples === initial && index === initial.length-1 && <IdeNotice>{startingNote}</IdeNotice>}
    {frame ? <>
      {plate && <p>Simulation only. Click to press or release a button. This does not change your profile or Glyph.</p>}
      <div className="scenario-columns">
        {(plate || trace) && <div>
        {plate && <div className="profile-controller abi3-scenario-plate" role="group" aria-label="Press or release a button">
          <GlyphPlateInputs plate={plate} showIds nameById labels={labels} faces={faces} descriptions={descriptions} pressed={button => frame.held.includes(button)}
            changed={button => changedButtons.has(button)} included={button => button !== "MB1"}
            onSelect={(button: NativePhysicalButton) => append(frame.held.includes(button) ? "release" : "press", [button])} />
        </div>}
        {trace && result.parsed && <Abi3OutputTrace source={result.parsed} frame={frame} names={result.names} rules={result.rules}
          backends={backends} editAssignment={editAssignment} showStickEffects={showStickEffects}/>}
        </div>}
        <section className="scenario-output" aria-label="Controller output">
          <table className="scenario-readings scenario-live-readings">
            <caption>What Glyph would send</caption>
            <tbody aria-live="polite">
              <Reading label="Held on Glyph">{display(frame.held)}</Reading>
              <Reading label="Game buttons">{display(frame.buttons.map(button => digitalPresentation(button, backends).label))}</Reading>
              <Reading label="Left stick">{stickSummary(frame.winners.leftStick.miniscreen)}</Reading>
              <Reading label="Right stick">{stickSummary(frame.winners.rightStick.miniscreen)}</Reading>
              <Reading label="D-pad">{display(["Left", "Right", "Down", "Up"].filter((_, bit) => frame.outputs.dpad & (1 << bit)))}</Reading>
              <Reading label="Active sublayers">{activeLayouts.length ? display(activeLayouts) : "Base only"}</Reading>
              <Reading label="Held modifiers">{display(frame.activeRoles.map(roleName))}</Reading>
              {(["leftStick","rightStick"] as const).map(stick=>{
                const winner = frame.winners[stick];
                const rank = result.parsed && orderedEffects(result.parsed,stick).findIndex(e => e.priority === winner.priority);
                return <Reading key={stick} label={stick === "leftStick" ? "Winner · Left stick" : "Winner · Right stick"}>
                  {abi3ModifierName(result.parsed,winner.asset)} · {rank === undefined || rank === -1 ? "Usual output" : "Priority " + (rank+1)} · {winner.slot === null ? "Fixed" : "Direction " + winner.slot}
                </Reading>;
              })}
              {watchedCondition && <Reading label="Watched condition">{ruleName(watchedCondition)} · {frame.predicates.includes(watchedCondition) ? "Active" : "Inactive"}</Reading>}
            </tbody>
          </table>
          {!condition && !!result.conditions?.length && <label>Watch a condition
            <select value={watchedCondition ?? ""} onChange={event => setWatched(event.target.value)}>
              <option value="">Choose a condition</option>
              {result.conditions.map(row => <option key={row.name} value={row.name}>{ruleName(row.name)}</option>)}
            </select>
          </label>}
        </section>
      </div>
      {editAssignment && condition && result.groups?.some(group => group.overrides.some(row => row.predicate === condition)) &&
        <div className="scenario-table-scroll"><table><caption>Which assignment wins?</caption>
          <thead><tr><th>Button</th><th>{ruleName(condition)}</th><th>With the current holds</th><th>Winning rule</th></tr></thead>
          <tbody>{result.groups.map(group => {
            const isolated = group.overrides.find(row => row.predicate === condition);
            if (!isolated) return null;
            const winner = group.overrides.find(row => activePredicates.has(row.predicate));
            const label = (bundle:typeof group.base) => abi3AssignmentLabel(bundle,backends,result.names ?? {}) || "Empty";
            return <tr key={group.physical}><th scope="row">{group.physical}</th><td>{label(isolated.bundle)}</td>
              <td>{label(winner?.bundle ?? group.base)}</td><td><button type="button" onClick={() => editAssignment(group.physical as NativePhysicalButton,winner?.predicate ?? "")}>
                {winner ? ruleName(winner.predicate) : "Base"}
              </button></td></tr>;
          })}</tbody></table></div>}
      <p ref={stepSummary} tabIndex={-1} className="scenario-step" role="status">Step {index} · {stepActions || (frame.held.length ? "Hold" : "At rest")}</p>
      <div className="ide-actions">
        {alternate && <button type="button" onClick={()=>append("release",[alternate])}>Compare without {alternate}</button>}
        <button type="button" disabled={!index} onClick={() => setIndex(index - 1)}>Previous step</button>
        <button type="button" disabled={index >= samples.length-1} onClick={() => setIndex(index + 1)}>Next step</button>
        <button type="button" disabled={!frame.held.length} onClick={() => append("replace", [])}>Release all</button>
        <button type="button" onClick={() => replaceSequence([[]],0)}>Reset scenario</button>
      </div>
      {projectId && result.parsed && <Abi3SavedChecks key={sequenceKey} project={projectId} source={result.parsed} backends={backends}
        frames={simulation.frames} index={index} replay={(steps, at) => {replaceSequence(steps,at); stepSummary.current?.focus();}}/>}
      <details className="scenario-details" onToggle={event => setInspectSteps(event.currentTarget.open)}>
        <summary>Step-by-step diagnostics</summary>
        {inspectSteps && <>
        <Abi3PlatePicker label="Scenario inputs" plate={plate ?? ""} value={buttons} allowed={ABI3_INPUTS} labels={labels}
          mode="multiple" onChange={input => setButtons(selected => selected.includes(input) ? selected.filter(id => id !== input) : [...selected,input])}/>
        <div className="ide-actions">
          <button type="button" disabled={!buttons.length || buttons.some(button => frame.held.includes(button))} onClick={() => append("press")}>Press together</button>
          <button type="button" disabled={!buttons.length || buttons.some(button => !frame.held.includes(button))} onClick={() => append("release")}>Release together</button>
          <button type="button" onClick={() => append("hold")}>Hold</button>
          <button type="button" onClick={() => append("replace")}>Set all held inputs in one step</button>
        </div>
        <table className="scenario-readings"><caption>Input state at step {index}</caption><tbody>
          <Reading label="Held on Glyph">{display(frame.held)}</Reading>
          <Reading label="Pressed">{display(frame.pressed)}</Reading>
          <Reading label="Released">{display(frame.released)}</Reading>
          <Reading label="Active sublayers and conditions">{display(frame.predicates.filter(name => !name.startsWith("Part_Layout_")).map(ruleName))}</Reading>
          <Reading label="Active roles">{display(frame.activeRoles.map(roleName))}</Reading>
          <Reading label="Aggregate rising edges">{display(frame.risingDirections)}</Reading>
          <Reading label="Aggregate falling edges">{display(frame.fallingDirections)}</Reading>
        </tbody></table>
        <table><caption>Selected bundles</caption><thead><tr><th>Physical input</th><th>Active assignment</th><th>Contributions</th></tr></thead>
          <tbody>{frame.selectedBundles.map(({physical, predicate, priority, bundle}) =>
            <tr key={physical}><th scope="row">{physical}</th><td>{predicate ? ruleName(predicate) + " · priority " + priority : "Base"}</td>
              <td>{display([...bundle.directions, ...bundle.digital, ...(bundle.modifier ? [roleName(bundle.modifier)] : [])])}</td></tr>)}</tbody></table>
        <div className="scenario-table-scroll"><table><caption>Axis cleaning</caption><thead><tr>{["Axis","Policy","Contributors","Cleaned","Locked"].map(s => <th key={s}>{s}</th>)}</tr></thead>
          <tbody>{frame.axes.map(axis => <tr key={axis.axis}><th scope="row">{axis.axis}</th><td>{axis.policy}</td><td>{display(axis.held)}</td>
            <td>{display(axis.cleaned)}</td><td>{display(axis.locked)}</td></tr>)}</tbody></table></div>
        <div className="scenario-table-scroll"><table><caption>Winning stick effects</caption>
          <thead><tr><th>Stick</th><th>Effect</th><th>Priority</th><th>Slot</th><th>Axis sources</th><th>Raw</th><th>Miniscreen</th></tr></thead>
          <tbody>{Object.entries(frame.winners).map(([stick, winner]) => <tr key={stick}><th scope="row">{stick === "leftStick" ? "Left stick" : "Right stick"}</th>
            <td>{abi3ModifierName(result.parsed, winner.asset)}</td><td>{winner.priority}</td><td>{winner.kind === "fixed" ? "Fixed" : winner.slot}</td>
            <td>{winner.xSource} / {winner.ySource}</td><td>({winner.raw.join(", ")})</td><td>({winner.miniscreen.join(", ")})</td></tr>)}</tbody></table></div>
        <table className="scenario-readings"><caption>Controller report</caption><tbody>
          <Reading label="Buttons">{display(frame.buttons)}</Reading>
          <Reading label="Cardinal flags">{frame.outputs.cardinals}</Reading>
          <Reading label="Digital cardinal flags">{frame.outputs.digitalCardinals}</Reading>
          <Reading label="D-pad flags">{frame.outputs.dpad}</Reading>
          <Reading label="Analog trigger bytes">L {frame.outputs.triggers[0]} · R {frame.outputs.triggers[1]}</Reading>
        </tbody></table>
        </>}
      </details>
    </> : <><p role="alert">{result.error ?? simulation.error}</p>
      {samples.length > 1 && <button type="button" onClick={() => replaceSequence([[]],0)}>Reset scenario</button>}</>}
    </div>
  </section>;
}
