import { holdOutput, holdText, orderedEffects, readHoldRule } from "./abi3HoldRules";
import {ChoiceIndex} from "./InspectionViews";
import { useState, type ReactNode } from "react";
import type { Abi3Bundle, Abi3Effect, Abi3Source } from "@senscope/glyph-native";
import type { NativePhysicalButton } from "@senscope/glyph-project";
import { abi3ConditionLabel, abi3HoldDescription, type Abi3ConditionExplanation, type Abi3InputRule } from "./abi3InputRules";
import { abi3ModifierName, abi3RoleName, abi3StickAxisNames, abi3VisibleConditions } from "./abi3VisualModel";

const stickNames = { leftStick: "Left stick", rightStick: "Right stick" };
const axisNames = { lsX: "left stick X", lsY: "left stick Y", rsX: "right stick X", rsY: "right stick Y", neutralX: "neutral X", neutralY: "neutral Y" };

function EffectDetails({source, effect}: {source: Abi3Source; effect: Abi3Effect}) {
  const points = source.assets[effect.asset];
  const formatRoles = (roles: string[]) => roles.map(role => abi3RoleName(source, role)).join(", ");
  const formatAxes = (axes: (keyof typeof abi3StickAxisNames)[]) => axes.map(axis => abi3StickAxisNames[axis]).join(", ");
  return <>
    <p>{points?.length === 1
      ? `Fixed position (${points[0]![0] - 128}, ${points[0]![1] - 128})`
      : `${abi3ModifierName(source, effect.asset)} uses ${axisNames[effect.xSource]} and ${axisNames[effect.ySource]}`}</p>
    {effect.modifiers.length > 0 && <p>Required modifiers · {formatRoles(effect.modifiers)}</p>}
    {!!effect.excludeModifiers?.length && <p>Excluded modifiers · {formatRoles(effect.excludeModifiers)}</p>}
    {!!effect.requireAxes?.length && <p>Active axes required · {formatAxes(effect.requireAxes)}</p>}
    {!!effect.neutralAxes?.length && <p>Neutral axes required · {formatAxes(effect.neutralAxes)}</p>}
  </>;
}

export function Abi3ConditionDetails({condition}: {condition: Abi3ConditionExplanation}) {
  return <>
    <p>Condition · {condition.text}</p>
    {condition.definitions.length > 0 && <div className="inspection-scroll">
      <table className="abi3-rule-table"><caption>Referenced conditions</caption><thead><tr><th>Condition</th><th>Active when</th></tr></thead>
        <tbody>{condition.definitions.map(({id, name, text}) => <tr key={id}><th scope="row">{name}</th><td>{text}</td></tr>)}</tbody></table>
    </div>}
  </>;
}

export function Abi3InputRulesPanel({source, input, rules, explainCondition, labelAssignment, edit, showCondition, stickSettings, editHold, openStickEffects, openAdvanced}: {
  source: Abi3Source;
  input:NativePhysicalButton;
  rules: readonly Abi3InputRule[];
  explainCondition: (when: string) => Abi3ConditionExplanation;
  labelAssignment: (bundle: Abi3Bundle) => string;
  edit: (button: NativePhysicalButton, layer: string) => void;
  showCondition: (name: string) => void;
  stickSettings: (effect: Abi3Effect) => ReactNode;
  editHold:(effect:Abi3Effect)=>void;
  openStickEffects: () => void;
  openAdvanced: () => void;
}) {
  const sections = new Map<string, Abi3InputRule[]>();
  const editableConditions = new Set(abi3VisibleConditions(source).map(row => "condition:" + row.name));
  for (const rule of rules) {
    const label = rule.kind === "stick" ? stickNames[rule.effect.target] + " changes"
      : rule.kind === "trigger" ? "Analog trigger changes" : "Related layer rules";
    const items = sections.get(label) ?? [];
    items.push(rule);
    sections.set(label, items);
  }
  const [picked,setPicked] = useState("");
  const [selectedRule,setSelectedRule] = useState(0);
  const section = sections.has(picked) ? picked : sections.keys().next().value;
  const items = section ? sections.get(section)! : [];
  const rule = items[selectedRule] ?? items[0];
  const hold = rule?.kind==="stick" ? readHoldRule(source,rule.effect) : undefined;
  const priority=(effect:Abi3Effect)=>orderedEffects(source,effect.target).indexOf(effect)+1;
  function stickLabel(effect:Abi3Effect) {
    const row=readHoldRule(source,effect);
    return (row ? holdOutput(source,row) : abi3ModifierName(source,effect.asset))+" · "+priority(effect);
  }
  return <section className="controller-conditional-input" aria-label="Button behavior">
    {rule && section && <section className="inspection-section">
      <h4>Rules for {input}</h4>
      <p>Choose a group and a rule to see its details. Changing a setting below updates your local profile.</p>
      <ChoiceIndex label="Rule groups" value={section} select={id=>{setPicked(id);setSelectedRule(0);}}
        items={Array.from(sections,([id,group])=>({id,name:id+" ("+group.length+")"}))}/>
      {items.length > 1 && <ChoiceIndex key={section} label="Related rules" value={items.indexOf(rule)} select={setSelectedRule}
        items={items.map((item,id)=>({id,name:item.kind === "assignments" ? abi3ConditionLabel(source,item.when.slice(10)) :
          item.kind === "stick" ? stickLabel(item.effect) : item.trigger.target+" · "+item.trigger.priority}))}/>}
      {rule.kind === "assignments" && <>
        <strong>{abi3HoldDescription(source, rule.when)}</strong>
        <table className="abi3-rule-table"><thead><tr><th>Button</th><th>Assignment</th><th>Priority</th></tr></thead>
          <tbody>{rule.assignments.map(row => <tr key={row.input}><th scope="row">{row.input}</th><td>
            <button type="button" onClick={() => edit(row.input as NativePhysicalButton, rule.when.slice(10))}
              aria-label={`${labelAssignment(row.bundle) || "Unassigned"} — edit ${row.input} in ${abi3ConditionLabel(source,rule.when.slice(10))}`}>
              Edit · {labelAssignment(row.bundle) || "Unassigned"}
            </button></td><td>{row.priority}</td></tr>)}</tbody>
        </table>
        {editableConditions.has(rule.when) && <button type="button" onClick={() => showCondition(rule.when.slice(10))}>Edit hold condition</button>}
      </>}
          {rule.kind === "stick" && <>
            <strong>Priority {priority(rule.effect)}</strong>
            <EffectDetails source={source} effect={rule.effect} />
          </>}
          {rule.kind === "trigger" && <strong>{rule.trigger.target === "triggerL" ? "Left" : "Right"} analog trigger · {rule.trigger.value} · Priority {rule.trigger.priority}</strong>}
          {hold ? <>
            <p>Hold {holdText(hold)}</p>
            <button type="button" onClick={()=>editHold(hold.effect)}>Edit hold</button>
          </> : <Abi3ConditionDetails condition={explainCondition(rule.when)} />}
          {!hold && rule.kind !== "assignments" && editableConditions.has(rule.when) && <button type="button" onClick={() => showCondition(rule.when.slice(10))}>
            Edit {abi3ConditionLabel(source,rule.when.slice(10))} in Conditions
          </button>}
          {rule.kind === "stick" && stickSettings(rule.effect)}
      {rule.kind === "stick" && <button type="button" onClick={openStickEffects}>Open stick priorities</button>}
      {rule.kind === "trigger" && <button type="button" onClick={openAdvanced}>Open advanced authoring</button>}
    </section>}
  </section>;
}
