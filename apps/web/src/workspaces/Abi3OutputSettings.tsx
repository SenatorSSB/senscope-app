import { useState } from "react";
import type { Abi3Source, Abi3Trigger } from "@senscope/glyph-native";
import { abi3GuidedTriggerEditor } from "../builder/abi3GameCubeTriggers";

// Only edit an analog press when the normal assignment editor has proved
// it follows the digital button. Independent analog rules must stay intact.
function TriggerStrength({rule, update}:{rule:Abi3Trigger; update:(value:number)=>void}) {
  const [draft,setDraft] = useState(String(rule.value));
  const strength = Number(draft);
  const valid = Number.isInteger(strength) && strength >= 1 && strength <= 254;
  const side = rule.target === "triggerL" ? "L" : "R";
  return <form className="ide-actions abi3-trigger-strength" onSubmit={event => {
    event.preventDefault();
    if (valid && strength !== rule.value) update(strength);
  }}>
    <label>{side} press value
      <input type="number" min={1} max={254} required value={draft} onChange={event=>setDraft(event.target.value)} />
    </label>
    <button type="submit" disabled={!valid || strength === rule.value}>Set {side} value</button>
    {!valid && <small>Enter a whole number from 1 to 254.</small>}
  </form>;
}

export function Abi3OutputSettings({source, gameCube, disabled, update}: {
  source:Abi3Source; gameCube:boolean; disabled:boolean; update:(source:Abi3Source)=>void;
}) {
  const custom = gameCube ? abi3GuidedTriggerEditor(source).source.triggers : [];
  return <>
    <fieldset className="controller-form-section abi3-output-settings" disabled={disabled}>
      <legend>Digital stick directions</legend>
      <p>Include the directions left after SOCD in the controller’s digital output. This keeps the stick coordinates unchanged.</p>
      {(["leftStickDigital","rightStickDigital"] as const).map(gate=>{
        const signal = source.gates[gate];
        const label = gate === "leftStickDigital" ? "Left stick" : "Right stick";
        if (signal !== "true" && signal !== "false") return <p key={gate}>{label} follows a condition in Advanced authoring.</p>;
        return <label key={gate} className="controller-check">
          <input type="checkbox" checked={signal === "true"} onChange={event=>update({...source,
            gates:{...source.gates,[gate]:String(event.target.checked)}})} />
          {label} digital directions
        </label>;
      })}
      {source.dpad.suppressLeftStickDigital && source.gates.dpad !== "false" &&
        <small>While the D-pad rule is active, left stick digital directions are suppressed.</small>}
    </fieldset>
    {gameCube && <fieldset className="controller-form-section abi3-output-settings" disabled={disabled}>
      <legend>GameCube trigger strength</legend>
      <p>Each L or R press also sends an analog value. Set it once for all layouts. The default is 254.</p>
      {(["triggerL","triggerR"] as const).map(target=>{
        const rule = source.triggers.find(t=>t.target===target);
        const side = target === "triggerL" ? "L" : "R";
        if (!rule) return <p key={target}>Assign {side} in Inputs to set its strength.</p>;
        if (custom.some(t=>t.target===target)) return <p key={target}>{side} uses independent analog rules in Advanced authoring.</p>;
        const digital = target === "triggerL" ? "triggerLDigital" : "triggerRDigital";
        if (!source.groups.some(group=>group.base.digital.includes(digital) ||
            group.overrides.some(row=>row.bundle.digital.includes(digital)))) {
          return <p key={target}>Assign {side} in Inputs to change its saved strength of {rule.value}.</p>;
        }
        return <TriggerStrength key={target+rule.value} rule={rule} update={value=>update({...source,
          triggers:source.triggers.map(t=>t===rule ? {...t,value} : t)})}/>;
      })}
    </fieldset>}
  </>;
}
