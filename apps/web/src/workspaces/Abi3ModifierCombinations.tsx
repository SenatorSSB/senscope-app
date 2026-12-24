import { useMemo, useRef, useState } from "react";
import { evaluateAbi3Scenario, type Abi3Effect, type Abi3Point, type Abi3Source } from "@senscope/glyph-native";
import { plateInputs } from "../builder/GlyphPlateInputs";
import { nextModifierLabel } from "../profile";
import { Abi3PlatePicker } from "./Abi3PlatePicker";
import { Abi3StickRuleSummary, abi3ModifierBindings } from "./Abi3StickRuleSummary";
import { abi3ModifierName, abi3RoleName, abi3StickAxisNames, newAbi3AssetSymbol } from "./abi3VisualModel";
import { abi3ConditionLabel, type Abi3ConditionExplanation } from "./abi3InputRules";
import { exampleModifierCombination, modifierActivation, removeModifierRule, writeModifierCombination, type ModifierCombinationDraft } from "./abi3CombinationRules";
import { orderedEffects } from "./abi3HoldRules";
import { ActivationConditions, AfterSocd } from "./Abi3Activation";
import { contrastingRelease } from "./abi3ContrastingRelease";
import { Abi3PreviewCheck } from "./Abi3PreviewCheck";
import { Abi3NewModifier } from "./Abi3NewModifier";
import { toggleKey, type RuleProps } from "./Abi3RulePreview";
import { arrows } from "./abi3GameplayRules";
import { VisibleChoices } from "./VisibleChoices";
import "./abi3ModifierRules.css";

type Props = {
  source: Abi3Source;
  stick: Abi3Effect["target"];
  plate: string;
  disabled: boolean;
  update: (edit: () => Abi3Source) => void | boolean;
  explain: (when: string, inline: boolean) => Abi3ConditionExplanation;
  initialRole?: string | undefined;
  initialEffect?: Abi3Effect | undefined;
  previewProps?: Pick<RuleProps,"realize"|"labels"|"projectId">;
};

type Editor = {single:boolean; original?:Abi3Effect; draft:ModifierCombinationDraft};
function forEffect(effect:Abi3Effect):Editor {
  return {single:effect.modifiers.length===1,original:effect,draft:{
    required:effect.modifiers,excluded:effect.excludeModifiers ?? [],asset:effect.asset,
  }};
}
function directionLabel(slot:number) {
  return slot === 5 ? "5 (center)" : slot+" "+arrows[slot];
}
function optionsField(label:string, value:string, options:readonly (readonly [string,string])[], change:(value:string)=>void) {
  return options.length<=4 ? <VisibleChoices label={label} value={value} options={options} onChange={change}/> :
    <label>{label}<select value={value} onChange={event=>change(event.currentTarget.value)}>
      {!options.some(([id])=>!id) && <option value="">Choose an output</option>}
      {options.map(([asset,name])=><option value={asset} key={asset}>{name}</option>)}
    </select></label>;
}

export function Abi3ModifierCombinations({source, stick, plate, disabled, update, explain, initialRole,initialEffect,previewProps}: Props) {
  const [editor,setEditor] = useState<Editor|undefined>(()=>initialEffect?.target===stick ? forEffect(initialEffect) : undefined);
  const [newOutput,setNewOutput] = useState<{asset:string; points:Abi3Point[]; copiedFrom?:string; customized?:boolean}>();
  const [customizing,setCustomizing] = useState(false);
  const [showAll,setShowAll] = useState(!initialRole);
  const [history,setHistory] = useState<string[][]>();
  const [confirmRemoval,setConfirmRemoval] = useState(false);
  const form = useRef<HTMLFieldSetElement>(null);
  const bindings = useMemo(() => abi3ModifierBindings(source),[source]);
  const roles = source.modifiers;
  const inputs = useMemo(() => plateInputs(plate).filter(input => input !== "MB1"),[plate]);
  const allRules = orderedEffects(source,stick);
  const modifierRules = allRules.filter(effect => effect.modifiers.length &&
    (showAll || initialRole && effect.modifiers.includes(initialRole)));
  const existing = allRules.find(effect => effect.priority === editor?.original?.priority);
  const stale = !!editor?.original && JSON.stringify(existing)!==JSON.stringify(editor.original);
  const draft = editor?.draft;
  const single = editor?.single;
  const kind = single ? "modifier rule" : "combination";
  const requiredCount = single ? 1 : 2;
  const candidate = useMemo(() => {
    if (!draft || draft.required.length < requiredCount || !draft.asset || stale) return;
    try {
      if (newOutput && draft.asset === newOutput.asset && Object.hasOwn(source.assets,newOutput.asset))
        throw new Error("An output with this name was added. Close this edit and add the output again.");
      const withOutput = newOutput && draft.asset === newOutput.asset
        ? {...source,assets:{...source.assets,[newOutput.asset]:newOutput.points}} : source;
      const written = writeModifierCombination(withOutput,stick,draft,existing);
      const realized = previewProps ? previewProps.realize(written.source) : written.source;
      const example = exampleModifierCombination(realized,draft.required,inputs,written.effect);
      return {...written,example,realized};
    } catch (reason) {
      return {error:reason instanceof Error ? reason.message : String(reason)};
    }
  },[draft,requiredCount,stale,existing,newOutput,source,stick,inputs,previewProps]);
  const preview = candidate && "source" in candidate ? candidate : undefined;
  const changed = preview && JSON.stringify(preview.effect)!==JSON.stringify(existing);
  const samples = useMemo(()=>history ?? (preview?.example ? [preview.example] : []),[history,preview]);
  const held = samples.at(-1);
  const frame = useMemo(()=>preview && samples.length ? evaluateAbi3Scenario(preview.realized,samples).at(-1) : undefined,[preview,samples]);
  const axis = stick==="leftStick" ? 0 : 2;
  const slot = frame ? 5+frame.axes[axis]!.sign+3*frame.axes[axis+1]!.sign : 5;
  const winner = frame?.winners[stick];
  const selectedWins = preview && winner?.priority === preview.effect.priority;
  const alternate = preview && held && !history && contrastingRelease(preview.realized,held,{stick});
  const winnerIndex = preview && winner ? preview.source.effects.findIndex(rule=>rule.target===stick && rule.priority===winner.priority) : -1;
  const winningRule = preview?.source.effects[winnerIndex];
  const order = preview ? orderedEffects(preview.source,stick) : [];
  const rank = order.findIndex(row=>row.priority===preview?.effect.priority)+1;
  const blocker = preview && frame && !selectedWins && (() => {
    const rule = preview.effect;
    const inactive = rule.modifiers.filter(role=>!frame.activeRoles.includes(role));
    if (inactive.length) return "Inactive here · "+inactive.map(roleName).join(", ");
    const active = rule.excludeModifiers?.filter(role=>frame.activeRoles.includes(role));
    if (active?.length) return "Blocked by · "+active.map(roleName).join(", ");
    const activeSignal = (signal:string)=>signal==="true" ||
      signal.startsWith("condition:") && frame.predicates.includes(signal.slice(10)) ||
      signal.startsWith("original:") && frame.held.includes(signal.slice(9)) ||
      signal.startsWith("preSocd:") && frame.remapped.includes(signal.slice(8));
    if (!activeSignal(rule.when)) {
      const {when,require,block} = modifierActivation(preview.source,rule);
      const missing = require.find(id=>!frame.predicates.includes(id));
      const blocked = block.find(id=>frame.predicates.includes(id));
      if (missing) return "Requires "+abi3ConditionLabel(source,missing);
      if (blocked) return "Blocked by "+abi3ConditionLabel(source,blocked);
      return when==="false" ? "This rule is disabled." : "Requires "+explain(when,true).text;
    }
    for (const axis of frame.axes) {
      if (rule.requireAxes?.includes(axis.axis) && !axis.cleaned.length) return abi3StickAxisNames[axis.axis]+" must be active.";
      if (rule.neutralAxes?.includes(axis.axis) && axis.cleaned.length) return abi3StickAxisNames[axis.axis]+" must be centered.";
    }
    if (rule.skipWhenDpadBypass && source.dpad.bypassLeftStick && activeSignal(source.gates.dpad)) return "D-pad bypass blocks this rule.";
    return "";
  })();

  function roleName(role:string) {
    const buttons = [...new Set(bindings.get(role)?.map(binding => binding.button))];
    return [abi3RoleName(source,role),buttons.length ? buttons.join(", ") : ""].filter(Boolean).join(" · ");
  }
  function pointsFor(asset:string) {
    return newOutput?.asset===asset ? newOutput.points : source.assets[asset];
  }
  function outputName(asset:string) {
    const points = pointsFor(asset);
    const name = abi3ModifierName(source, asset);
    if (points?.length !== 1) return name;
    const [x,y] = points[0]!;
    return `${name} · fixed at (${x - 128}, ${y - 128})`;
  }
  function open(single:boolean,effect?:Abi3Effect) {
    setEditor(effect ? forEffect(effect) : {single,draft:{required:initialRole && roles.includes(initialRole) ? [initialRole] : [],
      excluded:[],asset:""}});
    setNewOutput(undefined);
    setCustomizing(false);
    setHistory(undefined);
    setConfirmRemoval(false);
    requestAnimationFrame(() => form.current?.focus());
  }
  function change(patch:Partial<ModifierCombinationDraft>,points=patch.asset ? pointsFor(patch.asset) : undefined) {
    if (!editor) return;
    setConfirmRemoval(false);
    const draft = {...editor.draft,...patch};
    if (patch.asset && points?.length!==pointsFor(editor.draft.asset)?.length) {
      delete draft.xSource;
      delete draft.ySource;
    }
    setEditor({...editor,draft});
  }
  function createOutput() {
    const names = Object.keys(source.assets);
    const asset = newAbi3AssetSymbol(nextModifierLabel(names.map(asset => abi3ModifierName(source, asset))),names);
    const fallback = source.effects.find(effect => effect.target === stick && effect.priority === 255);
    const base = fallback && source.assets[fallback.asset];
    const selected = draft?.asset && source.assets[draft.asset];
    const points = selected ? structuredClone(selected)
      : Array.from({length:9},(_,index):Abi3Point => base?.[index] ?? base?.[0] ?? [128,128]);
    setNewOutput({asset,points,...(selected && draft ? {copiedFrom:outputName(draft.asset)} : {})});
    change({asset},points);
  }
  const outputs = [...Object.keys(source.assets),...(newOutput ? [newOutput.asset] : [])].map(asset => [asset,outputName(asset)] as const);
  const gate = modifierActivation(source,existing);
  const conditions = draft?.conditions ?? gate;
  const singleAssignment = existing && single && !source.effects.some(row=>row!==existing && row.modifiers.length===1 &&
    row.modifiers[0]===existing.modifiers[0]);
  const directional = pointsFor(draft?.asset ?? "")?.length===9;

  return <section className="abi3-combinations" aria-label="Modifier combinations">
    <div className="controller-layout-options">
      <button type="button" disabled={disabled || roles.length < 2} onClick={() => open(false)}>Add combination</button>
      <button type="button" disabled={disabled || !roles.length} onClick={() => open(true)}>Add modifier rule</button>
      {initialRole && <label className="controller-check"><input type="checkbox" checked={showAll}
        onChange={event=>{setShowAll(event.currentTarget.checked);setEditor(undefined);}}/>Show all modifiers</label>}
    </div>
    {!roles.length ? <p>Assign a modifier to a button in Inputs first.</p> :
      <p>Edit a modifier to set exceptions. Add a rule to change its output under another condition.</p>}
    {modifierRules.length > 0 && <div className="abi3-rule-scroll"><table className="abi3-rule-table" aria-label="Modifier combination rules">
      <thead><tr><th scope="col">Required modifiers</th><th scope="col">Output</th><th scope="col">Edit</th></tr></thead>
      <tbody>{modifierRules.map(effect => <tr key={effect.priority} aria-current={existing===effect}>
        <th scope="row">{effect.modifiers.map(roleName).join(" + ")}
          {effect.when!=="true" && <small>{effect.when.startsWith("condition:") && !effect.when.startsWith("condition:HoldPart_") ? abi3ConditionLabel(source,effect.when.slice(10)) : explain(effect.when,true).text}</small>}
          {!!effect.excludeModifiers?.length && <small>Blocked by {effect.excludeModifiers.map(role=>abi3RoleName(source,role)).join(", ")}</small>}
        </th><td>{outputName(effect.asset)}<small>Priority {allRules.indexOf(effect)+1}</small></td>
        <td><button type="button" disabled={disabled} aria-pressed={existing===effect}
          aria-label={`Edit ${effect.modifiers.length===1 ? "modifier rule" : "combination"} ${effect.modifiers.map(role => abi3RoleName(source,role)).join(" + ")} for ${outputName(effect.asset)}`}
          onClick={() => open(effect.modifiers.length===1,effect)}>Edit</button></td>
      </tr>)}</tbody>
    </table></div>}
    {stale && <div>
      <p role="alert">This rule changed. Reopen it before making further changes.</p>
      <button type="button" onClick={()=>setEditor(undefined)}>Close editor</button>
    </div>}
    {!stale && editor && draft && <fieldset key={editor.original?.priority ?? kind} className="controller-form-section" ref={form} tabIndex={-1} disabled={disabled}>
      <legend>{existing ? "Edit" : "New"} {kind}</legend>
      <div className="abi3-modifier-work">
      <div className="abi3-modifier-options">
      {single && existing ? <strong>While held · {roleName(existing.modifiers[0]!)}</strong> :
      <fieldset><legend>{single ? "Required modifier" : "Hold together"}</legend><div className="controller-layout-options">
        {roles.map(role => <button key={role} type="button" aria-pressed={draft.required.includes(role)}
          onClick={() => {
            const required = single ? [role] : draft.required.includes(role) ? draft.required.filter(id=>id!==role) : [...draft.required,role];
            change({required,excluded:draft.excluded.filter(id=>!required.includes(id))});
            setHistory(undefined);
          }}>{roleName(role)}</button>)}
      </div></fieldset>}
      {!customizing && optionsField("Output modifier",draft.asset,outputs,asset => change({asset}))}
      {!newOutput && <div><button type="button" onClick={createOutput}>New output modifier</button></div>}
      {newOutput && draft.asset===newOutput.asset && <div>
        <Abi3NewModifier source={source} target={stick} initial={newOutput} label="Customize output"
          submit="Use this output" editing={setCustomizing} create={(next,asset)=>{
            const points=next.assets[asset]!;
            setNewOutput({asset,points,customized:true});
            change({asset},points);
            return true;
          }}/>
        {!customizing && <small>{newOutput.customized ? "Output ready." :
          "Starts with "+(newOutput.copiedFrom ? "offsets from "+newOutput.copiedFrom : "the base stick offsets")+"."}
          {" "}Apply the {kind} to add this modifier to Design.</small>}
      </div>}
      {gate.when!=="true" && <small>Existing requirement · {explain(gate.when,true).text}</small>}
      <ActivationConditions source={source} plate={plate} update={update} value={conditions} change={conditions=>{
        change({conditions});setHistory(undefined);
      }}/>
      {roles.some(role=>!draft.required.includes(role)) && <fieldset>
        <legend>Modifiers that must be released</legend>
        <div className="controller-layout-options">
          {roles.filter(role => !draft.required.includes(role)).map(role => <button type="button" key={role}
            aria-pressed={draft.excluded.includes(role)} onClick={() => change({excluded:draft.excluded.includes(role)
              ? draft.excluded.filter(id => id !== role) : [...draft.excluded,role]})}>{roleName(role)}</button>)}
        </div>
        <small>When a selected modifier is held, Glyph skips this rule and checks the next one.</small>
      </fieldset>}
      {directional && <fieldset className="abi3-rule-routing">
        <legend>Direction after SOCD</legend>
        <VisibleChoices label="Horizontal input" value={preview?.effect.xSource ?? draft.xSource ?? (stick==="leftStick"?"lsX":"rsX")}
          options={[["lsX","Left stick"],["rsX","Right stick"],["neutralX","Ignore horizontal"]]} onChange={xSource=>change({xSource})}/>
        <VisibleChoices label="Vertical input" value={preview?.effect.ySource ?? draft.ySource ?? (stick==="leftStick"?"lsY":"rsY")}
          options={[["lsY","Left stick"],["rsY","Right stick"],["neutralY","Ignore vertical"]]} onChange={ySource=>change({ySource})}/>
      </fieldset>}
      <AfterSocd value={draft.requireAxes ? draft : existing ?? {}} change={axes=>{
        change(axes);setHistory(undefined);
      }}/>
      {existing?.skipWhenDpadBypass && source.dpad.bypassLeftStick && <small>Skipped during D-pad bypass.</small>}
      </div>
      <section className="abi3-modifier-preview" aria-label="Combination preview">
        <h4>Which rule wins?</h4>
        {customizing && <p>Choose “Use this output” to preview your edited offsets.</p>}
        {preview && <p>Priority {rank} of {order.length} for this stick. The first matching rule wins.</p>}
        {winner && frame ? <>
          <p>After SOCD {directionLabel(slot)} · {winner.slot ? "Output slot "+directionLabel(winner.slot) : "Fixed output"}</p>
          <p role="status">{selectedWins ? (single ? "This modifier rule wins" : "This combination wins") : winner.priority === 255 ? "Default output wins" : "Another rule wins"} · {outputName(winner.asset)} · X {winner.miniscreen[0]}, Y {winner.miniscreen[1]}</p>
          {!selectedWins && winningRule && <Abi3StickRuleSummary source={source} effect={winningRule} bindings={bindings}
            explain={when=>({...explain(when,true),definitions:[]})} />}
          {blocker && <p>{blocker}</p>}
          {blocker==="" && winningRule && winningRule.priority!==255 && source.effects[winnerIndex] && <button type="button"
            onClick={()=>change({before:source.effects[winnerIndex]!.priority})}>Put above this winner</button>}
          {draft.before!==undefined && <button type="button" onClick={()=>{
            const reset = {...draft};delete reset.before;setEditor({...editor,draft:reset});
          }}>Restore original order</button>}
        </> : <p>{!preview ? single ? "Pick a modifier and an output." : "Pick at least two modifiers and an output." : "Choose physical buttons to preview this rule."}</p>}
        <p>Press or release buttons in order to test a different hold.</p>
        <Abi3PlatePicker label="Combination preview buttons" plate={plate} labels={previewProps?.labels} value={held ?? []} allowed={inputs} mode="multiple"
          onChange={button=>setHistory([...samples,toggleKey(held ?? [],button)])}/>
        <div className="controller-layout-options">
          <button type="button" onClick={()=>setHistory(undefined)}>Use example holds</button>
          {alternate && held && <button type="button" onClick={()=>setHistory([...samples,toggleKey(held,alternate)])}>
            Compare without {alternate}
          </button>}
          <button type="button" onClick={()=>setHistory([[]])}>Release all</button>
        </div>
        {!customizing && previewProps?.projectId && preview && <Abi3PreviewCheck projectId={previewProps.projectId} preview={preview.realized} samples={samples}/>}
      </section>
      </div>
      {candidate && "error" in candidate && <p role="alert">{candidate.error}</p>}
      <div className="controller-layout-options">
        <button type="button" disabled={customizing || !changed} onClick={()=>{
          if (!preview || update(()=>preview.source)===false) return;
          setNewOutput(undefined);
          setEditor(forEffect(preview.effect));
        }}>Apply {kind}</button>
        <button type="button" onClick={()=>setEditor(undefined)}>Close editor</button>
        {existing && !singleAssignment && (confirmRemoval ? <button type="button" onClick={()=>{
          if (update(()=>removeModifierRule(source,existing))!==false) setEditor(undefined);
        }}>Confirm removal</button> : <button type="button" onClick={()=>setConfirmRemoval(true)}>Remove {kind}</button>)}
      </div>
    </fieldset>}
  </section>;
}
