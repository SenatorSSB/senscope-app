import { useState } from "react";
import type { Abi3Direction, Abi3Effect, Abi3ScenarioAxis, Abi3ScenarioFrame, Abi3Source } from "@senscope/glyph-native";
import type { GlyphProfileBackend, NativePhysicalButton } from "@senscope/glyph-project";
import { abi3AssignmentLabel } from "../builder/GlyphPlateInputs";
import { abi3ConditionLabel, type inspectAbi3InputRules } from "./abi3InputRules";
import { abi3ModifierName, abi3StickAxisNames } from "./abi3VisualModel";
import { slotNames } from "./abi3GameplayRules";
import { orderedEffects } from "./abi3HoldRules";
import { effectBlock } from "./abi3Trace";
import "./abi3OutputTrace.css";

type TraceProps = {
  source: Abi3Source;
  frame: Abi3ScenarioFrame;
  names: Record<string,string>;
  rules: ReturnType<typeof inspectAbi3InputRules>;
  backends: readonly GlyphProfileBackend[];
  editAssignment: ((physical: NativePhysicalButton, layer: string) => void) | undefined;
  showStickEffects: (() => void) | undefined;
};

const stages = ["Buttons", "SOCD", "Modifiers", "Stick rules", "Coordinates"] as const;
const sticks = {leftStick:"Left stick", rightStick:"Right stick"};
const directions = (values: Abi3Direction[]) => values.map(d => d.replace(/^(left|right)Stick/,"")).join(" + ") || "Centered";
const active = (frame: Abi3ScenarioFrame, name: string) => frame.predicates.includes(name);
const roles = (names: TraceProps["names"], ids: string[]) => ids.map(id => names[id]).join(" + ");

function axisReason(axis: Abi3ScenarioAxis) {
  if (axis.locked.length) return directions(axis.locked) + " locked until released";
  if (axis.held.length < 2) return axis.held.length ? "No opposition" : "No input";
  switch (axis.policy) {
    case "neutral": return "Opposites cancel";
    case "off": return "Both retained";
    case "preferNegative":
    case "preferPositive": return directions(axis.cleaned) + " has priority";
    case "last":
    case "lastNoReactivation":
      return axis.sign === 0 ? "Both started together" : directions(axis.cleaned) + " started second";
  }
}

function buttonRows({source, frame, names, rules, backends, editAssignment}: TraceProps) {
  if (!frame.held.length) return <p>Press a button on the layout to see which assignment wins.</p>;
  return <table>
    <caption>First active sublayer wins on each held button</caption>
    <thead><tr><th>Button</th><th>Winning assignment</th><th>Why</th></tr></thead>
    <tbody>{frame.held.map(id => {
      const current = frame.selectedBundles.find(row => row.physical === id);
      const layer = current?.predicate;
      const scope = layer ? abi3ConditionLabel(source,layer) : "Base";
      const others = source.groups.find(group => group.physical === id)?.overrides
        .filter(row => row.predicate !== layer && active(frame,row.predicate)) ?? [];
      const remap = source.preprocessing.remaps.find(row => row.physical === id);
      return <tr key={id}><th scope="row">{editAssignment ?
        <button type="button" aria-label={"Edit "+id+" in "+scope} onClick={() => editAssignment(id as NativePhysicalButton, layer ?? "")}>{id}</button> : id}</th>
        <td><strong>{scope}</strong><small>{current && abi3AssignmentLabel(current.bundle,backends,names) || "No direct assignment"}</small>
          {rules.dpadInputs.has(id) && <small>Used for D-pad routing</small>}</td>
        <td>{layer ? rules.explainCondition("condition:"+layer).text : "No active replacement"}
          {others.length > 0 && <small>Also active, lower priority · {others.map(row => abi3ConditionLabel(source,row.predicate)).join(", ")}</small>}
          {remap && <small>Remapped signal · {remap.activates}</small>}</td></tr>;
    })}</tbody>
  </table>;
}

function axisRows(frame: Abi3ScenarioFrame) {
  return <table>
    <caption>Opposite directions are resolved before stick rules run</caption>
    <thead><tr><th>Axis</th><th>Before SOCD</th><th>After SOCD</th><th>Why</th></tr></thead>
    <tbody>{frame.axes.map(axis => <tr key={axis.axis}>
      <th scope="row">{abi3StickAxisNames[axis.axis]}</th>
      <td>{axis.held.length ? axis.held.map(d => <div key={d}>{directions([d])} · {frame.selectedBundles
        .filter(row => row.bundle.directions.includes(d)).map(row => row.physical).join(", ")}</div>) : "None"}</td>
      <td><strong>{directions(axis.cleaned)}</strong></td><td>{axisReason(axis)}</td>
    </tr>)}</tbody>
  </table>;
}

function modifierRows({frame, names, source}: TraceProps) {
  if (!frame.activeRoles.length) return <p>No held button activates a modifier. Stick rules can still respond to holds and directions.</p>;
  return <table>
    <caption>Buttons sharing a modifier activate it once</caption>
    <thead><tr><th>Active modifier</th><th>Held on</th><th>Used by the winning rule</th></tr></thead>
    <tbody>{frame.activeRoles.map(role => {
      const selected = frame.selectedBundles.filter(row => row.bundle.modifier === role);
      const used = Object.entries(sticks).filter(([id]) => frame.winners[id as Abi3Effect["target"]].modifiers.includes(role));
      return <tr key={role}><th scope="row">{names[role]}</th>
        <td>{selected.map(row => <div key={row.physical}>{row.physical} · {row.predicate ? abi3ConditionLabel(source,row.predicate) : "Base"}</div>)}</td>
        <td>{used.map(([,label]) => label).join(", ") || "Neither stick"}</td></tr>;
    })}</tbody>
  </table>;
}

function reason({source, frame, names, rules}: TraceProps, effect: Abi3Effect) {
  const axes = (which:"held"|"center") => frame.axes.filter(axis =>
    which === "held" ? effect.requireAxes?.includes(axis.axis) && !axis.cleaned.length
      : effect.neutralAxes?.includes(axis.axis) && axis.cleaned.length).map(axis => abi3StickAxisNames[axis.axis]).join(", ");
  switch (effectBlock(source, frame, effect)) {
    case "condition": return effect.when === "false" ? "Disabled" : "Needs · " + rules.explainCondition(effect.when).text;
    case "missing": return "Missing · "+roles(names, effect.modifiers.filter(id => !frame.activeRoles.includes(id)));
    case "excluded": return "Blocked by · "+roles(names, effect.excludeModifiers!.filter(id => frame.activeRoles.includes(id)));
    case "held": return "Needs movement · "+axes("held");
    case "center": return "Needs center · "+axes("center");
    case "bypass": return "D-pad bypass is active";
  }
  if (frame.winners[effect.target].priority !== effect.priority) return "Also matches, lower priority";
  if (effect.priority === 255) return "No override matches";
  const parts = [
    effect.when !== "true" && rules.explainCondition(effect.when).text,
    roles(names, effect.modifiers),
    effect.excludeModifiers?.length && "Inactive · "+effect.excludeModifiers.map(id => names[id]).join(", "),
    ...effect.requireAxes?.map(axis => abi3StickAxisNames[axis]+" held") ?? [],
    ...effect.neutralAxes?.map(axis => abi3StickAxisNames[axis]+" centered") ?? [],
    effect.skipWhenDpadBypass && source.dpad.bypassLeftStick && "D-pad bypass inactive",
  ].filter(Boolean);
  return parts.join(" · ") || "Always active";
}

function StickRules({trace}: {trace: TraceProps}) {
  const {source, frame, editAssignment, showStickEffects, rules} = trace;
  const [stick, chooseStick] = useState<Abi3Effect["target"]>("leftStick");
  const [all, showAll] = useState(false);
  const winner = frame.winners[stick];
  const order = orderedEffects(source,stick);
  const ordinary = source.effects.find(effect => effect.target === stick && effect.priority === 255)!;
  const rows = [...order,ordinary];
  const relevant = rows.filter(effect => effect.priority === winner.priority ||
    effect.priority !== 255 && (!effectBlock(source,frame,effect) ||
      effect.modifiers.some(id => frame.activeRoles.includes(id)) ||
      effect.when !== "true" && effectBlock(source,frame,effect) !== "condition"));
  const hold = new Set(rules.holdInputs(winner.when));
  const from = frame.held.filter(id => {
    const role = frame.selectedBundles.find(row => row.physical === id)?.bundle.modifier;
    return hold.has(id) || role && winner.modifiers.includes(role);
  });
  return <>
    <div className="ide-actions">
      {(["leftStick","rightStick"] as const).map(id => <button key={id} type="button" aria-pressed={stick === id}
        onClick={() => chooseStick(id)}>{sticks[id]}</button>)}
      {relevant.length < rows.length && <button type="button" aria-pressed={all} onClick={() => showAll(!all)}>
        {all ? "Show related rules" : "Show all "+rows.length+" rules"}</button>}
    </div>
    <table><caption>The first matching rule sets the {sticks[stick].toLowerCase()}</caption>
      <thead><tr><th>Priority</th><th>Output</th><th>Why</th></tr></thead>
      <tbody>{(all ? rows : relevant).map(effect => <tr key={effect.priority} data-winner={effect.priority === winner.priority || undefined}>
        <th scope="row">{effect === ordinary ? "Usual" : order.indexOf(effect)+1}</th>
        <td>{abi3ModifierName(source,effect.asset)}{effect.priority === winner.priority && <strong> · Wins</strong>}</td>
        <td>{reason(trace,effect)}</td>
      </tr>)}</tbody>
    </table>
    <div className="ide-actions">{showStickEffects && <button type="button" onClick={showStickEffects}>Open stick priorities</button>}
      {editAssignment && from.map(id => <button key={id} type="button" onClick={() => editAssignment(id as NativePhysicalButton,
        frame.selectedBundles.find(row => row.physical === id)?.predicate ?? "")}>Inspect {id} stick assignment</button>)}</div>
  </>;
}

function coordinates({frame,source}: TraceProps) {
  const axisName = {lsX:"Left stick X",lsY:"Left stick Y",rsX:"Right stick X",rsY:"Right stick Y",neutralX:"Ignore X",neutralY:"Ignore Y"};
  return <table><caption>Direction selects a position. The offset determines what Glyph sends.</caption>
    <thead><tr><th>Stick</th><th>Directions from</th><th>Position</th><th>Offset</th><th>Raw</th></tr></thead>
    <tbody>{(["leftStick","rightStick"] as const).map(id => {
      const winner = frame.winners[id];
      return <tr key={id}><th scope="row">{sticks[id]}</th>
        <td>{winner.kind === "fixed" ? "No direction needed" : axisName[winner.xSource]+", "+axisName[winner.ySource]}</td>
        <td>{abi3ModifierName(source,winner.asset)}<small>{winner.slot === null ? "Fixed" : winner.slot+" · "+slotNames[winner.slot]}</small></td>
        <td><strong>{winner.miniscreen.join(", ")}</strong></td><td>{winner.raw.join(", ")}</td></tr>;
    })}</tbody>
  </table>;
}

export function Abi3OutputTrace(props: TraceProps) {
  const [stage, select] = useState<typeof stages[number]>("Buttons");
  return <section className="abi3-output-trace" aria-label="Output explanation">
    <div className="ide-actions" role="group" aria-label="Trace stage">
      {stages.map((label, index) => <button type="button" key={label} onClick={() => select(label)}
        aria-pressed={stage === label}><span aria-hidden="true">{index+1}</span> {label}</button>)}
    </div>
    <div className="scenario-table-scroll">
      {stage === "Buttons" && buttonRows(props)}
      {stage === "SOCD" && axisRows(props.frame)}
      {stage === "Modifiers" && modifierRows(props)}
      {stage === "Stick rules" && <StickRules trace={props}/>}
      {stage === "Coordinates" && coordinates(props)}
    </div>
  </section>;
}
