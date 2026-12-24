import { useState } from "react";
import type { Abi3Effect, Abi3Source } from "@senscope/glyph-native";
import type { NativePhysicalButton } from "@senscope/glyph-project";
import { Abi3StickRuleSummary, abi3ModifierBindings } from "./Abi3StickRuleSummary";
import { abi3ConditionLabel, type Abi3ConditionExplanation } from "./abi3InputRules";
import { abi3ModifierName, abi3RoleName, abi3DpadHold, moveAbi3StickEffect } from "./abi3VisualModel";
import { holdOutput, holdText, orderedEffects, pairedHoldRule, readHoldRule } from "./abi3HoldRules";
import { VisibleChoices, stickChoices } from "./VisibleChoices";
import { moveStickRules } from "./abi3CombinationRules";
import "./abi3ModifierRules.css";

const stickInputNames = {
  lsX: "left stick X", rsX: "right stick X", neutralX: "no horizontal input",
  lsY: "left stick Y", rsY: "right stick Y", neutralY: "no vertical input",
};

export function Abi3StickEffects({source, disabled, update, explainCondition, editInput, editRule, editModifier, onInputs, onDesign, onAdvanced}: {
  source: Abi3Source;
  disabled: boolean;
  update: (edit: () => Abi3Source) => void;
  explainCondition: (when: string, inline: boolean) => Abi3ConditionExplanation;
  editInput: (button: NativePhysicalButton, layer: string) => void;
  editRule:(effect:Abi3Effect)=>void;
  editModifier?:(effect:Abi3Effect)=>void;
  onInputs: () => void;
  onDesign: () => void;
  onAdvanced: () => void;
}) {
  const [stick, setStick] = useState<Abi3Effect["target"]>("leftStick");
  const [query,setQuery] = useState("");
  const [picked,setPicked] = useState<Abi3Effect[]>([]);
  const effects = source.effects.filter(effect => effect.target === stick).sort((a,b) => a.priority - b.priority);
  const fallback = effects.find(effect => effect.priority === 255);
  const rules = orderedEffects(source,stick);
  const selected = rules.filter(row=>picked.includes(row));
  const first = selected.length ? rules.indexOf(selected[0]!) : -1;
  const last = selected.length ? rules.indexOf(selected.at(-1)!) : -1;
  const remaining = rules.filter(row=>!selected.includes(row));
  function move(before?:Abi3Effect) {
    update(()=>moveStickRules(source,stick,selected,before));
    setPicked([]);
  }
  const dpad = abi3DpadHold(source);
  const ownX = stick === "leftStick" ? "lsX" : "rsX";
  const ownY = stick === "leftStick" ? "lsY" : "rsY";

  function mapLabel(asset: string) {
    const points = source.assets[asset];
    const name = asset === "BaseLeft" ? "Base left stick" : asset === "BaseRight" ? "Base right stick" : abi3ModifierName(source, asset);
    if (points?.length !== 1) return name;
    const [x,y] = points[0]!;
    return `${name} · fixed at (${x - 128}, ${y - 128})`;
  }
  function changeDefault(asset: string) {
    const fixed = source.assets[asset]?.length === 1;
    update(() => ({...source, effects:source.effects.map(effect => effect === fallback ? {
      ...effect, asset, xSource:fixed ? "neutralX" : ownX, ySource:fixed ? "neutralY" : ownY,
    } : effect)}));
  }
  const maps = Object.keys(source.assets).map(asset => [asset,mapLabel(asset)] as const);
  const roles = abi3ModifierBindings(source);
  const filter = rules.length > 8 ? query.trim().toLowerCase() : "";
  const displayed = rules.map((effect,index)=>({effect,index})).filter(({effect}) => {
    if (!filter) return true;
    const hold=readHoldRule(source,effect,true);
    const condition = effect.when === "true" ? undefined : explainCondition(effect.when,true);
    const modifiers = [...effect.modifiers, ...(effect.excludeModifiers ?? [])];
    return [
      mapLabel(effect.asset), hold && holdText(hold), effect === dpad?.effect ? "Center for D-pad" : "", effect.when,
      condition?.text, ...(condition?.definitions.flatMap(d => [d.name,d.text]) ?? []),
      ...modifiers.flatMap(role => [role, abi3RoleName(source,role),
        ...(roles.get(role) ?? []).flatMap(({button,layer}) => [button,layer && abi3ConditionLabel(source,layer)])]),
    ].join(" ").toLowerCase().includes(filter);
  });
  function mapInput(effect: Abi3Effect) {
    if (source.assets[effect.asset]?.length === 1 || (effect.xSource === ownX && effect.ySource === ownY)) return null;
    return <small className="abi3-stick-input">Uses {stickInputNames[effect.xSource]} and {stickInputNames[effect.ySource]}</small>;
  }
  function compactCondition(signal:string) {
    const condition = explainCondition(signal,true);
    return {text:condition.text,definitions:[]};
  }

  return <div className="abi3-stick-effects">
    <VisibleChoices label="Show effects for" value={stick} options={stickChoices} onChange={value=>{setQuery("");setPicked([]);setStick(value);}} />
    {fallback && <section>
      <h3>Usual output</h3>
      <p>{mapLabel(fallback.asset)}{mapInput(fallback)}</p>
      {maps.length > 1 && <div key={stick}>
        {maps.length <= 4 ? <VisibleChoices label="Default stick output" value={fallback.asset} options={maps}
          onChange={changeDefault} disabled={disabled} /> : <label>Default stick output
          <select value={fallback.asset} disabled={disabled} onChange={event => changeDefault(event.currentTarget.value)}>
            {maps.map(([id,label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>}
      </div>}
    </section>}
    <section>
      <h3>Override order</h3>
      {rules.length ? <>
        <p>Glyph uses the first matching rule in this list. If none match, it uses the usual output.</p>
        {rules.length > 8 && <label>Find an output or button
          <input type="search" value={query} onChange={event=>{setPicked([]);setQuery(event.target.value);}} />
        </label>}
        {filter && <div className="inspection-toolbar">
          <span role="status">{displayed.length} of {rules.length} rules. Clear search to reorder.</span>
          <button type="button" onClick={()=>setQuery("")}>Clear search</button>
        </div>}
        {!filter && rules.length>1 && <div className="abi3-priority-actions">
          {!selected.length ? <span>Check rules to move them together. Their relative order stays the same.</span> : <>
            <strong>{selected.length} selected</strong>
            {last-first+1>selected.length && <button type="button" disabled={disabled}
              onClick={()=>setPicked(rules.slice(first,last+1))}>Include rules {first+1}–{last+1}</button>}
            <button type="button" disabled={disabled || last===selected.length-1}
              onClick={()=>move(remaining[0])}>Move to top</button>
            <button type="button" disabled={disabled || first===rules.length-selected.length}
              onClick={()=>move()}>Move to bottom</button>
            <button type="button" onClick={()=>setPicked([])}>Clear selection</button>
            <span>Or choose a row below to move above it.</span>
          </>}
        </div>}
        <div className="inspection-scroll"><table className="abi3-rule-table" aria-label="Stick override order">
          <thead><tr><th scope="col">#</th><th scope="col">Output</th><th scope="col">When it applies</th>{rules.length > 1 && <th scope="col">Move</th>}</tr></thead>
          <tbody>{displayed.map(({effect,index}) => {
            const row = readHoldRule(source,effect,true);
            const name = row ? holdOutput(source,row) : effect === dpad?.effect ? "Center for D-pad" : mapLabel(effect.asset);
            const modifier = effect.modifiers.length === 1 ? effect.modifiers[0] : undefined;
            const bindings = modifier ? roles.get(modifier) : undefined;
            const input = bindings?.length === 1 ? bindings[0] : undefined;
            const checked = selected.includes(effect);
            return <tr key={effect.priority} data-picked={checked}><td>
              {rules.length>1 && !filter ? <label className="abi3-priority-pick">
                <input type="checkbox" checked={checked} disabled={disabled} aria-label={`Select rule ${index+1} · ${name}`}
                  onChange={()=>setPicked(checked ? selected.filter(row=>row!==effect) : [...selected,effect])} />
                {index+1}
              </label> : index+1}</td>
              <th scope="row">{name}{mapInput(effect)}</th>
              <td>
                {row ? <>{holdText(row)}{pairedHoldRule(source,row) && <small>Both sticks</small>}
                  <button type="button" onClick={()=>editRule(effect)}>Edit hold</button></> :
                  <Abi3StickRuleSummary source={source} effect={effect} bindings={roles} explain={compactCondition} />}
                {input && <button type="button" onClick={() => editInput(input.button,input.layer)}>Edit {input.button} in Inputs</button>}
                {editModifier && !!effect.modifiers.length && <button type="button"
                  aria-label={`Edit rule ${index+1} · ${name}`} onClick={()=>editModifier(effect)}>Edit modifier rule</button>}
              </td>
              {rules.length > 1 && <td><div className="controller-layout-options">
                {selected.length ? checked ? <span>Selected</span> : <button type="button" disabled={disabled}
                  aria-label={`Move above rule ${index+1} · ${name}`} onClick={()=>move(effect)}>Move above</button> :
                  ([-1,1] as const).map(offset => <button key={offset} type="button" disabled={disabled || !!filter || !rules[index+offset]}
                  aria-label={`Move rule ${index+1} ${offset < 0 ? "up" : "down"} · ${name}`}
                  onClick={() => update(() => moveAbi3StickEffect(source,stick,effect.priority,rules[index+offset]!.priority))}>
                  {offset < 0 ? "↑" : "↓"}
                </button>)}
              </div></td>}
            </tr>;
          })}</tbody>
        </table></div>
      </> : <p>This stick always uses its usual output.</p>}
    </section>
    <div className="controller-layout-options">
      <button type="button" onClick={onInputs}>Assign a modifier in Inputs</button>
      <button type="button" onClick={onDesign}>Edit stick outputs in Design</button>
      <button type="button" onClick={onAdvanced}>Edit advanced stick rules</button>
    </div>
  </div>;
}
