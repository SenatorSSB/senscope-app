import { useMemo } from "react";
import type { Abi3Effect, Abi3Source } from "@senscope/glyph-native";
import type { abi3MapUses } from "./abi3Designer";
import { inspectAbi3InputRules } from "./abi3InputRules";
import { Abi3StickRuleSummary, abi3ModifierBindings } from "./Abi3StickRuleSummary";

const stickNames = {leftStick:"Left stick", rightStick:"Right stick"};
const selectorNames = {lsX:"left-stick X", lsY:"left-stick Y", rsX:"right-stick X", rsY:"right-stick Y", neutralX:"no horizontal input", neutralY:"no vertical input"};

export function Abi3DesignUses({source, uses, base, fixed, separate}: {
  source:Abi3Source; uses:ReturnType<typeof abi3MapUses>; base:boolean; fixed:boolean;
  separate:(effect:Abi3Effect)=>void;
}) {
  const {explainCondition} = useMemo(() => inspectAbi3InputRules(source),[source]);
  const bindings = useMemo(() => abi3ModifierBindings(source),[source]);
  const {editable, separate:otherUses, dpad} = uses;
  const shared = editable.length > 1;
  if (!editable.length) return <p className="design-caption">This modifier isn’t assigned yet.</p>;

  const hasOverrides = editable.some(effect => effect.priority < 255);
  const usesTable = editable.slice().sort((a,b) => a.target.localeCompare(b.target) || a.priority-b.priority);
  function orderLabel(effect: Abi3Effect) {
    if (effect.priority === 255) return "Usual output";
    const earlier = source.effects.filter(rule => rule.target === effect.target && rule.priority < effect.priority).length;
    return "Override " + (earlier + 1);
  }
  return <section className="design-map-uses" aria-label="Stick rule uses">
    <h3>{base ? "How base output is selected" : "Where this modifier is used"}</h3>
    {hasOverrides && <p className="design-caption">For each stick, the first matching override wins.</p>}
    {shared && <p className="design-caption">Edits apply to every rule below. To change just one rule, give it a copy of this modifier first.</p>}
    <div className="design-usage-scroll"><table aria-label="Stick output rules"><thead><tr><th scope="col">Stick</th><th scope="col">When it’s used</th>{!fixed && <th scope="col">Reads X / Y from</th>}</tr></thead>
      <tbody>{usesTable.map(effect => <tr key={effect.target+effect.priority}>
        <th scope="row">{stickNames[effect.target]}<small>{orderLabel(effect)}</small>
          {shared && <button type="button" onClick={()=>separate(effect)}
            aria-label={"Use a copy for " + stickNames[effect.target].toLowerCase() + " · " + orderLabel(effect)}>Use a copy</button>}
        </th>
        <td><Abi3StickRuleSummary source={source} effect={effect} bindings={bindings} explain={explainCondition} /></td>
        {!fixed && <td>{selectorNames[effect.xSource]} / {selectorNames[effect.ySource]}</td>}
      </tr>)}</tbody></table>
    </div>
    {otherUses.some(effect => effect !== dpad?.effect) && <p className="design-caption">Base stick offsets and modifier offsets can be edited independently.</p>}
    {dpad && <p className="design-caption">The D-pad assignment on {dpad.button} keeps its own centered output when you edit this coordinate.</p>}
  </section>;
}
