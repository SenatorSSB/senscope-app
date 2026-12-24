import {ChoiceIndex} from "./InspectionViews";
import { VisibleChoices, stickChoices } from "./VisibleChoices";
import { useState } from "react";
import {
  ABI3_AXES, ABI3_DPAD, ABI3_GATES, ABI3_INPUTS, ABI3_POLICIES,
  ABI3_TRIGGERS,
  type Abi3Bundle, type Abi3Effect, type Abi3Source, type Abi3Point,
} from "@senscope/glyph-native";

import type {GlyphProfileBackend} from "@senscope/glyph-project";
import {abi3AssignmentLabel} from "../builder/GlyphPlateInputs";
import {Abi3PlatePicker, Abi3SignalPicker} from "./Abi3PlatePicker";
import {Abi3ActionTiles} from "./Abi3ActionTiles";
import {abi3RoleName} from "./abi3VisualModel";

const inputs = ABI3_INPUTS.filter(input => input !== "MB1");
const emptyBundle = (): Abi3Bundle => ({directions: [], digital: [], modifier: null});
const axisNames = ["LS horizontal", "LS vertical", "RS horizontal", "RS vertical"];
const validName = (name: string) => /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(name);

function Select<T extends string>({label, values, value, set}: {
  label:string; values: readonly T[]; value: T; set:(value:T)=>void;
}) {
  return <label>{label}<select aria-label={label} value={value} onChange={event => set(event.target.value as T)}>
    {values.map(item => <option key={item} value={item}>{item || "None"}</option>)}
  </select></label>;
}
function Several<T extends string>({label, values, value, set}: {
  label:string; values: readonly T[]; value: readonly T[]; set:(value:T[])=>void;
}) {
  return <label>{label}<select multiple aria-label={label} value={value as T[]}
    onChange={event => set(Array.from(event.target.selectedOptions, option => option.value as T))}>
    {values.map(item => <option key={item}>{item}</option>)}
  </select></label>;
}
function BundleFields({bundle, roles, backends, set}: {bundle:Abi3Bundle; roles:string[]; backends:readonly GlyphProfileBackend[]; set:(bundle:Abi3Bundle)=>void}) {
  return <>
    <Abi3ActionTiles bundle={bundle} backends={backends} set={set} allowOpposingDirections/>
    <Select label="Modifier role" values={["", ...roles]} value={bundle.modifier ?? ""} set={modifier => set({...bundle, modifier: modifier || null})} />
  </>;
}

export function Abi3ControllerEditor({source, stage, plate, backends}: {source: Abi3Source; plate:string; backends:readonly GlyphProfileBackend[]; stage:(source:Abi3Source)=>void}) {
  const [physical, setPhysical] = useState("LF1");
  const [remapInput, setRemapInput] = useState("LF1");
  const [activePredicate,selectPredicate] = useState("");
  const [selectedEffect,selectEffect] = useState<number>();
  const [selectedTrigger,selectTrigger] = useState<number>();
  const [predicate, setPredicate] = useState("");
  const [role, setRole] = useState("");
  const [asset, setAsset] = useState("");
  const [assetType, setAssetType] = useState("Nine slots");
  const [selectedAsset, setSelectedAsset] = useState("");
  const [effectTarget, setTarget] = useState<Abi3Effect["target"]>("leftStick");
  const [triggerTarget, setTrigger] = useState<"triggerL"|"triggerR">("triggerL");
  function edit(change:(draft:Abi3Source)=>void) {
    const draft = structuredClone(source);
    change(draft);
    stage(draft);
  }
  const groupIndex = source.groups.findIndex(group => group.physical === physical);
  const group = source.groups[groupIndex];
  const predicateNames = source.predicates.map(p => p.name);
  const roles = Object.fromEntries(source.modifiers.map(role => [role, abi3RoleName(source, role)]));
  const labels = Object.fromEntries(source.groups.map(group => [group.physical, abi3AssignmentLabel(group.base, backends, roles)]));
  const signalPicker = (label:string, value:string, set:(signal:string)=>void) => <Abi3SignalPicker
    key={label} label={label} plate={plate} labels={labels} inputs={inputs} conditions={predicateNames} value={[value]} change={signals => set(signals[0]!)}/>;
  const assets = Object.keys(source.assets);
  const assetName = assets.includes(selectedAsset) ? selectedAsset : assets[0];
  const selectedPoints = assetName ? source.assets[assetName] : undefined;
  const remaps = source.preprocessing.remaps;
  const remapIndex = remaps.findIndex(row => row.physical === remapInput);
  const remapTarget = remaps[remapIndex]?.activates ?? "";
  function editRemap(activates:string) {
    edit(draft => {
      const row = {physical:remapInput,activates};
      if (remapIndex < 0 && activates) draft.preprocessing.remaps.push(row);
      else if (remapIndex >= 0 && activates) draft.preprocessing.remaps[remapIndex] = row;
      else if (remapIndex >= 0) draft.preprocessing.remaps.splice(remapIndex,1);
    });
  }
  const byPriority = <T extends {priority:number},>(items:T[]) => items.map((item, index) => ({item,index})).sort((a,b) => a.item.priority-b.item.priority);
  const currentPredicate = predicateNames.includes(activePredicate) ? activePredicate : predicateNames[0];
  const effects = byPriority(source.effects).filter(row=>row.item.target===effectTarget);
  const currentEffect = effects.find(row=>row.index===selectedEffect) ?? effects[0];
  const triggers = byPriority(source.triggers);
  const currentTrigger = triggers.find(row=>row.index===selectedTrigger) ?? triggers[0];
  function nextPriority(items: {priority:number}[]) {
    for (let priority=0; priority<255; priority++) if (!items.some(item => item.priority === priority)) return priority;
    return 255;
  }
  return <div className="ide-file-grid abi3-advanced-grid">
    <details className="ide-panel" open><summary>Input contribution bundles</summary>
      <h3>Physical input · {physical}</h3>
      <Abi3PlatePicker label="Physical input" plate={plate} labels={labels} allowed={inputs} value={[physical]} onChange={setPhysical}/>
      {!group ? <button onClick={() => edit(s => s.groups.push({physical, base:emptyBundle(), overrides:[]}))}>Assign input</button> : <>
        <fieldset><legend>Base bundle</legend><BundleFields bundle={group.base} roles={source.modifiers} backends={backends} set={b => edit(s => {s.groups[groupIndex]!.base=b;})}/></fieldset>
        {byPriority(group.overrides).map(({item,index}) =>
          <fieldset key={index}><legend>Replacement priority {item.priority}</legend>
            <Select label="When predicate" value={item.predicate} values={predicateNames} set={v=>edit(s=>{s.groups[groupIndex]!.overrides[index]!.predicate=v;})}/>
            <label>Priority<input type="number" value={item.priority} onChange={e=>edit(s=>{s.groups[groupIndex]!.overrides[index]!.priority=Number(e.target.value);})}/></label>
            <BundleFields bundle={item.bundle} roles={source.modifiers} backends={backends} set={b=>edit(s=>{s.groups[groupIndex]!.overrides[index]!.bundle=b;})}/>
            <button onClick={()=>edit(s=>{s.groups[groupIndex]!.overrides.splice(index,1);})}>Remove replacement</button>
          </fieldset>)}
        <button disabled={!predicateNames.some(p=>!group.overrides.some(o=>o.predicate===p))} onClick={() => edit(s=>{
          s.groups[groupIndex]!.overrides.push({predicate:predicateNames.find(p=>!group.overrides.some(o=>o.predicate===p))!,
            priority:nextPriority(group.overrides),bundle:structuredClone(group.base)});
        })}>Add replacement bundle</button>
        <button onClick={()=>edit(s=>{s.groups.splice(groupIndex,1);})}>Remove input assignment</button>
      </>}
    </details>
    <details className="ide-panel"><summary>Input signal remaps</summary>
      <p>Remaps change the logical signal available to conditions. A button’s game outputs and directional contributions come from its contribution bundle.</p>
      <h3>Physical input · {remapInput}</h3>
      <Abi3PlatePicker label="Remap physical input" plate={plate} labels={labels} allowed={inputs} value={[remapInput]} onChange={setRemapInput}/>
      <h3>Logical signal · {remapTarget === "none" ? "Suppressed" : remapTarget || remapInput}</h3>
      <div className="controller-layout-options">
        <button type="button" aria-pressed={!remapTarget} onClick={() => editRemap("")}>Use input ID</button>
        <button type="button" aria-pressed={remapTarget === "none"} onClick={() => editRemap("none")}>Suppress signal</button>
      </div>
      <section className="inspection-section"><h3>Choose a logical input on the layout</h3>
        <Abi3PlatePicker label="Remapped signal" plate={plate} allowed={inputs} value={remapTarget === "none" ? [] : [remapTarget || remapInput]}
          onChange={input => editRemap(input)}/>
      </section>
      {remaps.length > 0 && <table className="abi3-rule-table"><caption>Configured remaps</caption><thead><tr><th>Physical input</th><th>Logical signal</th><th>Action</th></tr></thead>
        <tbody>{remaps.map(row => <tr key={row.physical}><th scope="row">{row.physical}</th><td>{row.activates === "none" ? "Suppressed" : row.activates}</td>
          <td><button type="button" onClick={()=>setRemapInput(row.physical)}>Edit {row.physical}</button></td></tr>)}</tbody></table>}
    </details>
    <details className="ide-panel"><summary>Ordered predicates and roles</summary>
      <p>Each condition can use earlier conditions. Choose one to change which inputs it requires or blocks.</p>
      {currentPredicate && <ChoiceIndex label="Predicates" items={predicateNames.map((id,i)=>({id,name:(i+1)+". "+id}))}
        value={currentPredicate} select={selectPredicate}/>}
      {source.predicates.map((p,i) => p.name === currentPredicate && <fieldset key={p.name}><legend>{i+1}. {p.name}</legend>
        {(["all","any","none"] as const).map(clause=><Abi3SignalPicker key={clause} multiple label={p.name+" "+clause}
          plate={plate} labels={labels} inputs={inputs} conditions={predicateNames.slice(0,i)} value={p[clause]}
          change={terms=>edit(s=>{s.predicates[i]![clause]=terms;})}/>)}
        <button disabled={!i} onClick={()=>edit(s=>{s.predicates.splice(i-1,0,...s.predicates.splice(i,1));})}>Move predicate earlier</button>
        <button onClick={()=>edit(s=>{s.predicates.splice(i,1);})}>Remove predicate</button>
      </fieldset>)}
      <label>Predicate name<input value={predicate} onChange={e=>setPredicate(e.target.value)} /></label>
      <button disabled={!validName(predicate)||predicateNames.includes(predicate)} onClick={()=>{
        edit(s=>s.predicates.push({name:predicate,all:[],any:[],none:[]}));selectPredicate(predicate);setPredicate("");
      }}>Add predicate</button>
      <h3>Modifier roles</h3>
      <div className="inspection-tags">{source.modifiers.length ? source.modifiers.map(id=><span key={id}>{roles[id]===id ? id : id+" · "+roles[id]}</span>) : "None"}</div>
      <label>Role name<input value={role} onChange={e=>setRole(e.target.value)}/></label>
      <button disabled={!validName(role)||source.modifiers.includes(role)} onClick={()=>{edit(s=>s.modifiers.push(role));setRole("");}}>Define role</button>
    </details>
    <details className="ide-panel"><summary>Axis policies</summary>
      {ABI3_AXES.some(axis => source.axisPolicies[axis] === "off") && <p role="alert">
        Senscope changes Off to Neutral when you reopen or import this profile. Choose Neutral now to test the same behavior you’ll see after reopening.
      </p>}
      {ABI3_AXES.map((axis,i)=>{
        const labels=["Off","Neutral","Prefer "+(i%2?"Down":"Left"),"Prefer "+(i%2?"Up":"Right"),"Last","Last without reactivation"];
        return <VisibleChoices key={axis} label={axisNames[i]!} value={source.axisPolicies[axis]}
          options={ABI3_POLICIES.map((policy,j) => [policy,labels[j]!])}
          onChange={policy=>edit(s=>{s.axisPolicies[axis]=policy;})} />;
      })}
    </details>
    <details className="ide-panel"><summary>Coordinate assets</summary>
      <label>New asset name<input value={asset} onChange={e=>setAsset(e.target.value)}/></label>
      <VisibleChoices label="Asset type" options={[["Nine slots","Nine slots"],["Fixed point","Fixed point"]]} value={assetType} onChange={setAssetType} />
      <button disabled={!validName(asset)||Object.hasOwn(source.assets,asset)} onClick={()=>{
        edit(s=>{s.assets[asset]=Array.from({length:assetType==="Nine slots"?9:1},():Abi3Point=>[128,128]);});
        setSelectedAsset(asset);setAsset("");
      }}>Add coordinate asset</button>
      {assetName && <Select label="Edit asset" values={assets} value={assetName} set={setSelectedAsset}/>}
      {selectedPoints && <table><caption>Raw coordinate bytes and signed miniscreen offsets</caption><thead><tr><th>Slot</th><th>Raw X</th><th>Raw Y</th><th>Offset (X, Y)</th></tr></thead>
        <tbody>{selectedPoints.map((point,i)=><tr key={i}><th>{selectedPoints.length===1?"Fixed":i+1}</th>
          {([0,1] as const).map(axis=><td key={axis}><input aria-label={"Slot "+(i+1)+" raw "+(axis?"Y":"X")} type="number" min={0} max={255} value={point[axis]}
            onChange={e=>edit(s=>{s.assets[assetName!]![i]![axis]=Number(e.target.value);})}/></td>)}<td>{point[0]-128}, {point[1]-128}</td></tr>)}</tbody></table>}
    </details>
    <details id="abi3-native-stick-effects" className="ide-panel"><summary>Stick effects</summary>
      <p>Input bundle directions enter axis cleaning. A fixed effect sets the selected stick coordinates after cleaning.</p>
      <VisibleChoices label="Effect stick" options={stickChoices} value={effectTarget} onChange={setTarget} />
      {currentEffect && effects.length > 4 && <ChoiceIndex key={effectTarget} label="Stick rules" value={currentEffect.index}
        items={effects.map(({item,index})=>({id:index,name:item.asset,hint:item.priority===255 ? "Fallback" : "Priority "+item.priority}))}
        select={selectEffect}/>}
      {effects.map(({item:e,index})=>{
        if (effects.length > 4 && currentEffect?.index !== index) return null;
        const update=(patch:Partial<Abi3Effect>)=>edit(s=>Object.assign(s.effects[index]!,patch));
        return <fieldset key={index}><legend>{e.target} · {e.priority===255?"Fallback":"Priority "+e.priority}</legend>
          {e.priority!==255 && <>
            <label>Effect priority<input type="number" min={0} max={254} value={e.priority} onChange={ev=>update({priority:Number(ev.target.value)})}/></label>
            {signalPicker("Effect gate", e.when, when => update({when}))}
            <Several label="Required roles" values={source.modifiers} value={e.modifiers} set={modifiers=>update({modifiers})}/>
            <Several label="Forbidden roles" values={source.modifiers} value={e.excludeModifiers??[]} set={excludeModifiers=>update({excludeModifiers})}/>
            <Several label="Required active axes" values={ABI3_AXES} value={e.requireAxes??[]} set={requireAxes=>update({requireAxes})}/>
            <Several label="Required neutral axes" values={ABI3_AXES} value={e.neutralAxes??[]} set={neutralAxes=>update({neutralAxes})}/>
            {e.target==="leftStick" && <label><input type="checkbox" checked={e.skipWhenDpadBypass??false} onChange={ev=>update({skipWhenDpadBypass:ev.target.checked})}/>Skip during D-pad bypass</label>}
            <button onClick={()=>edit(s=>{s.effects.splice(index,1);})}>Remove effect</button>
          </>}
          <Select label="Effect asset" value={e.asset} values={assets} set={asset=>update(source.assets[asset]!.length===1?{asset,xSource:"neutralX",ySource:"neutralY"}:{asset})}/>
          <VisibleChoices label="Cleaned X selector" value={e.xSource} options={[["lsX","Left stick X"],["rsX","Right stick X"],["neutralX","Ignore horizontal"]]} onChange={xSource=>update({xSource})} />
          <VisibleChoices label="Cleaned Y selector" value={e.ySource} options={[["lsY","Left stick Y"],["rsY","Right stick Y"],["neutralY","Ignore vertical"]]} onChange={ySource=>update({ySource})} />
        </fieldset>;
      })}
      <button disabled={!assetName} onClick={()=>{selectEffect(source.effects.length);edit(s=>s.effects.push({target:effectTarget,priority:nextPriority(s.effects.filter(e=>e.target===effectTarget)),
        asset:assetName!,when:"true",modifiers:[],xSource:"neutralX",ySource:"neutralY"}));}}>Add stick effect</button>
    </details>
    <details id="abi3-dpad-rules" className="ide-panel"><summary>Digital gates, triggers and D-pad</summary>
      <h3>Output gates</h3>
      <p>Choose when each output is enabled. Select a field to choose a button or a condition.</p>
      <div className="inspection-labels">{ABI3_GATES.map(gate=>signalPicker(gate+" gate", source.gates[gate], v=>edit(s=>{s.gates[gate]=v;})))}
      </div>
      <h3>D-pad routing</h3>
      {ABI3_DPAD.map(flag=><label key={flag}><input type="checkbox" checked={source.dpad[flag]} onChange={ev=>edit(s=>{s.dpad[flag]=ev.target.checked;})}/>{flag}</label>)}
      <h3>Analog trigger rules</h3>
      {currentTrigger && triggers.length > 4 && <ChoiceIndex label="Trigger rules" value={currentTrigger.index}
        items={triggers.map(({item,index})=>({id:index,name:item.target+" · "+item.priority,hint:"Value "+item.value}))} select={selectTrigger}/>}
      {triggers.map(({item:t,index})=>(triggers.length <= 4 || index===currentTrigger?.index) && <fieldset key={index}><legend>{t.target} priority {t.priority}</legend>
        {signalPicker("Trigger gate", t.when, when=>edit(s=>{s.triggers[index]!.when=when;}))}
        <label>Trigger priority<input type="number" value={t.priority} onChange={e=>edit(s=>{s.triggers[index]!.priority=Number(e.target.value);})}/></label>
        <label>Analog trigger raw byte<input type="number" min={0} max={255} value={t.value} onChange={e=>edit(s=>{s.triggers[index]!.value=Number(e.target.value);})}/></label>
        <button onClick={()=>edit(s=>{s.triggers.splice(index,1);})}>Remove trigger rule</button>
      </fieldset>)}
      <Select label="Trigger output" value={triggerTarget} values={ABI3_TRIGGERS} set={setTrigger}/>
      <button onClick={()=>{selectTrigger(source.triggers.length);edit(s=>s.triggers.push({target:triggerTarget,priority:nextPriority(s.triggers.filter(t=>t.target===triggerTarget)),when:"false",value:0}));}}>Add trigger rule</button>
    </details>
  </div>;
}
