import { useState } from "react";
import type { Abi3Axis, Abi3Effect, Abi3Source } from "@senscope/glyph-native";
import { VisibleChoices, stickChoices } from "./VisibleChoices";
import { plateInputs } from "../builder/GlyphPlateInputs";
import { nextModifierLabel } from "../profile";
import { IdeNotice } from "./IdeNotice";
import { AfterSocd, ActivationConditions, OutputOrder, exampleActivation, winMessage } from "./Abi3Activation";
import { Abi3NewModifier } from "./Abi3NewModifier";
import { insertStickEffect, linkActivation, orderedEffects, readActivation, type Activation, type AxisTest } from "./abi3HoldRules";
import { removeUnusedParts } from "./abi3References";
import { abi3LayerName, abi3ModifierName, newAbi3AssetSymbol } from "./abi3VisualModel";
import { RulePreview, offsetText, previewRule, type RuleProps } from "./Abi3RulePreview";
import { arrows, slotNames, slotOrder, stickName, type Stick } from "./abi3GameplayRules";
import "./abi3Activation.css";

function compactOffset(point:readonly [number,number]) {
  return offsetText(point).split(", ").map(part=><span key={part}>{part}</span>);
}

function lookupGate(source:Abi3Source,effect:Abi3Effect) {
  const gate=readActivation(source,effect.when);
  if (gate.when.startsWith("condition:") && !gate.part) return {...gate,when:"true",require:[effect.when.slice(10)]};
  return gate;
}

function crossRules(source:Abi3Source,target:Stick) {
  return orderedEffects(source,target).filter(e=>{
    if (e.modifiers.length || e.excludeModifiers?.length || e.skipWhenDpadBypass ||
        source.assets[e.asset]?.length!==9 || e.xSource==="neutralX" || e.ySource==="neutralY") return false;
    const gate=lookupGate(source,e);
    if (!(gate.when==="true" || gate.when.startsWith("original:"))) return false;
    return gate.part?.startsWith("HoldPart_Lookup_") || e.when==="true" ||
      (e.xSource==="lsX")!==(target==="leftStick") || (e.ySource==="lsY")!==(target==="leftStick");
  });
}

function gateText(source:Abi3Source,effect:Abi3Effect) {
  const gate=lookupGate(source,effect);
  const items=[...(gate.when==="true"?[]:[gate.when.slice(9)]),...gate.require.map(abi3LayerName)];
  if (items.length) return items.join(" + ");
  if ((effect.xSource==="lsX")!==(effect.ySource==="lsY")) return "Both sticks";
  return effect.xSource==="lsX"?"Left stick":"Right stick";
}

function withoutLookup(source:Abi3Source,existing?:Abi3Effect) {
  if (existing && !source.effects.includes(existing)) throw new Error("Open this rule again before editing.");
  const next=structuredClone(source);
  if (existing) {
    next.effects.splice(source.effects.indexOf(existing),1);
    const gate=lookupGate(source,existing);
    if (gate.part) removeUnusedParts(next,new Set([gate.part]));
  }
  return next;
}

export function Abi3MixedStick({props}:{props:RuleProps}) {
  const [target,setTarget] = useState<Stick>("rightStick");
  const [selected,setSelected] = useState<number>();
  const [slot,setSlot] = useState<number>();
  const [message,setMessage] = useState("");
  const rules = crossRules(props.source,target);
  const existing = selected===undefined ? rules[0] : rules.find(e=>e.priority===selected);
  function choose(priority?:number) {
    setSelected(priority);
    setMessage("");
    setSlot(undefined);
  }
  return <>
    <div className="gameplay-switch">
      <VisibleChoices label="Stick to change" value={target} options={stickChoices}
        onChange={value=>{setTarget(value);choose();}}/>
      {rules.map(e=><button type="button" key={e.priority} aria-pressed={e===existing} onClick={()=>choose(e.priority)}>
        {abi3ModifierName(props.source,e.asset)} · {gateText(props.source,e)}</button>)}
      {!!rules.length && <button type="button" onClick={()=>choose(-1)}>New combination</button>}
      {message && <IdeNotice onDismiss={()=>setMessage("")}>{message}</IdeNotice>}
    </div>
    <MixEditor key={JSON.stringify([target,existing])} props={props} target={target} existing={existing}
      slot={slot} setSlot={setSlot} select={value=>{
        setSelected(value);
        if (value===undefined) setSlot(undefined);
        setMessage(value===undefined?"Combination removed":"Combination saved to this profile");
      }}/>
  </>;
}

function MixEditor({props,target,existing,select,slot,setSlot}:{
  props:RuleProps;target:Stick;existing:Abi3Effect|undefined;select:(priority:number|undefined)=>void;
  slot:number|undefined;setSlot:(n:number|undefined)=>void;
}) {
  const {source} = props;
  const assets = Object.keys(source.assets).filter(name=>source.assets[name]?.length===9);
  const fallback = source.effects.find(e=>e.target===target && e.priority===255)!.asset;
  const initialAsset = assets.includes(fallback) ? fallback : assets[0] ?? "";
  const [asset,setAsset] = useState(existing?.asset ?? initialAsset);
  const gate=existing && lookupGate(source,existing);
  const [button,setButton] = useState(gate?.when.startsWith("original:")?gate.when.slice(9):"");
  const [conditions,setConditions]=useState<Activation>(gate ?? {});
  const [picking,setPicking] = useState(false);
  const [x,setX] = useState<Stick>((existing ? existing.xSource==="rsX" : target==="leftStick")?"rightStick":"leftStick");
  const [same,setSame]=useState(!!existing && (existing.xSource==="lsX")===(existing.ySource==="lsY"));
  const [test,setTest]=useState<AxisTest>(existing ? {requireAxes:existing.requireAxes ?? [],neutralAxes:existing.neutralAxes ?? []} :
    {requireAxes:x==="leftStick" ? ["lsHorizontal","rsVertical"] : ["rsHorizontal","lsVertical"],
      neutralAxes:[x==="leftStick"?"rsHorizontal":"lsHorizontal"]});
  const [removing,setRemoving] = useState(false);
  const rows=orderedEffects(source,target);
  const [at,setAt]=useState(existing?rows.indexOf(existing):rows.length);
  const leftX=x==="leftStick";
  const leftY=same?leftX:!leftX;
  const other=target==="leftStick"?"rightStick":"leftStick";
  const paired:[Abi3Axis,Abi3Axis] = [leftX?"lsHorizontal":"rsHorizontal",leftY?"lsVertical":"rsVertical"];
  const {requireAxes:required=[],neutralAxes:centered=[]}=test;
  // Hold checks only test whether an axis is active. The winning rule's nine
  // coordinates are the only place ABI3 uses the signs of those two axes.
  const allows=(axis:Abi3Axis,center:boolean)=>!(center?required:centered).includes(axis);
  const allowed=slotOrder.filter(n=>allows(paired[0],n%3===2) && allows(paired[1],n>=4 && n<=6));
  const [designing,setDesigning]=useState(false);
  const [changes,setChanges]=useState<Record<number,number>>({});
  const [copyName,setCopyName]=useState<string>();
  const copying=Object.keys(changes).length>0;
  const names=Object.keys(source.assets).map(id=>abi3ModifierName(source,id));
  const label=copyName ?? nextModifierLabel(names);
  const points=source.assets[asset];
  function discardCopy() {
    setSlot(undefined);
    setChanges({});
    setCopyName(undefined);
    if (!assets.includes(asset)) setAsset(initialAsset);
  }
  const result = previewRule(props,()=>{
    if (!points || !assets.includes(asset)) throw new Error("Choose a modifier with nine directions.");
    if (!required.length && !centered.length && !button && !conditions.require?.length && !conditions.block?.length && !existing)
      throw new Error("Choose a hold, condition or stick direction to trigger the rule.");
    const next=withoutLookup(source,existing);
    let output=asset;
    if (copying) {
      if (names.includes(label.trim())) throw new Error("Choose a different name for the copy.");
      const excluded=slotOrder.find(n=>changes[n] && !allowed.includes(n));
      if (excluded) throw new Error("Your axis checks exclude "+slotNames[excluded]+". Adjust the checks or discard the copy.");
      output=newAbi3AssetSymbol(label,Object.keys(source.assets));
      next.assets[output]=points.map((_,index)=>[...points[(changes[index+1] ?? index+1)-1]!]);
    }
    const when=linkActivation(next,button?"original:"+button:"true",conditions,false,
      same && x===target && !!(button || conditions.require?.length || conditions.block?.length));
    const effect:Abi3Effect = {target,asset:output,priority:existing?.priority ?? 0,when,modifiers:[],
      xSource:leftX?"lsX":"rsX",ySource:leftY?"lsY":"rsY",requireAxes:required,neutralAxes:centered};
    if (existing && rows.indexOf(existing)===at) next.effects.push(effect);
    else insertStickEffect(next,effect,at);
    return {source:next,priority:effect.priority};
  });
  const available:readonly string[] = plateInputs(props.plate);
  function example(input:number) {
    const keys = (["lsHorizontal","lsVertical","rsHorizontal","rsVertical"] as const).flatMap(axis=>{
      if (centered.includes(axis) || !(required.includes(axis) || paired.includes(axis))) return [];
      const stick = axis.startsWith("ls")?"leftStick":"rightStick";
      const sign=axis===paired[0]?(input-1)%3-1:axis===paired[1]?Math.floor((input-1)/3)-1:1;
      if (!sign) return [];
      const direction = stick+(axis.endsWith("Vertical")?(sign>0?"Up":"Down"):(sign>0?"Right":"Left"));
      const groups=source.groups.filter(g=>available.includes(g.physical) && g.physical!=="MB1" && g.base.directions.some(d=>d===direction));
      const match=groups.find(g=>!g.base.digital.length && !g.base.modifier) ?? groups[0];
      return match ? [match.physical] : [];
    });
    if (button) keys.push(button);
    return exampleActivation(source,conditions,keys,available);
  }
  const picked=slot && allowed.includes(slot) ? slot : undefined;
  const sample = example(picked ?? 9);
  const reverse = example(7);
  const swap = (axis:Abi3Axis)=>(axis.startsWith("ls")?"rs":"ls")+axis.slice(2) as Abi3Axis;
  return <div className="gameplay-work">
    <RulePreview target={target} key={JSON.stringify([picked,sample])} props={props} candidate={result.candidate} example={sample}
      examples={!picked && reverse.join()!==sample.join() ? [{label:"Try left",keys:reverse},{label:"Try right",keys:sample}] : []}
      explain={frame=>{
        if (!result.candidate || result.priority===undefined) return "";
        const winner=frame.winners[target];
        if (picked && winner.priority===result.priority && winner.slot!==picked)
          return "These buttons reach "+slotNames[winner.slot!] +". Try a different hold to reach "+slotNames[picked]+".";
        return winMessage(result.candidate,frame,target,result.priority);
      }}
      picking={picking?{
      title:"Choose the activation button",keys:[button],allowed:()=>true,pick:key=>{setButton(key);setPicking(false);},
    }:undefined}/>
    <fieldset className="gameplay-editor" disabled={props.disabled}>
      <legend>Combine directions for the {stickName(target).toLowerCase()}</legend>
      <VisibleChoices label="Use directions from" value={!same?"mixed":x===target?"same":"other"}
        options={[["mixed","Both sticks"],["same","Same stick diagonals"],["other",stickName(other)+" only"]]}
        onChange={choice=>{
          setSame(choice!=="mixed");
          setX(choice==="same"?target:other);
          setTest({requireAxes:[(choice==="same"?target:other)==="leftStick"?"lsHorizontal":"rsHorizontal",
            (choice==="other"?other:target)==="leftStick"?"lsVertical":"rsVertical"],
            neutralAxes:choice==="mixed"?[target==="leftStick"?"lsHorizontal":"rsHorizontal"]:[]});
        }}/>
      {!same && <VisibleChoices label="Horizontal direction" options={stickChoices} value={x} onChange={value=>{
        setX(value);
        setTest({requireAxes:required.map(swap),neutralAxes:centered.map(swap)});
      }}/>}
      <p>{same?"Both directions come from the "+stickName(x).toLowerCase()+". Keep both axes held to apply only on diagonals.":
        "Vertical direction comes from the "+(leftY?"left":"right")+" stick."}</p>
      <div className="controller-layout-options">
        <button type="button" aria-pressed={picking} onClick={()=>setPicking(!picking)}>{button ? "Hold "+button : "Require a button"}</button>
        {button && <button type="button" onClick={()=>{setButton("");setPicking(false);}}>Remove hold</button>}
      </div>
      <ActivationConditions source={source} plate={props.plate} update={props.update} value={conditions} change={setConditions}/>
      <AfterSocd value={test} change={setTest} used={paired}/>
      {copying && !assets.includes(asset) && <div>
        <p role="alert">The original modifier is no longer available. Redo its creation or discard the copy to choose another modifier.</p>
        <button type="button" onClick={discardCopy}>Discard copy</button>
      </div>}
      {!!assets.length && (assets.length<=5?<VisibleChoices label="Use coordinates from" value={asset} options={assets.map(id=>[id,abi3ModifierName(source,id)])} onChange={setAsset} disabled={copying}/>:
        <label>Use coordinates from<select value={asset} disabled={copying} onChange={event=>setAsset(event.target.value)}>
          {assets.map(id=><option key={id} value={id}>{abi3ModifierName(source,id)}</option>)}
        </select></label>)}
      {!designing && points?.length===9 && <section className="gameplay-clauses abi3-direction-copy" aria-label="Direction outputs">
        <strong>Directions allowed by the axis checks</strong>
        <p>Pick an input to change its output in a copy. If this rule wins, every allowed direction uses its coordinates.</p>
        <div className="abi3-direction-grid" role="group" aria-label="Input after SOCD">{slotOrder.map(n=>{
          const point=points[(changes[n] ?? n)-1]!;
          return <button type="button" key={n} disabled={!allowed.includes(n)}
            aria-label={slotNames[n]+" input"} aria-description={allowed.includes(n)?offsetText(point):"Excluded by axis checks"}
            aria-pressed={picked===n} onClick={()=>setSlot(slot===n?undefined:n)}>
            {n} {arrows[n]}<small>{allowed.includes(n)?compactOffset(point):"—"}</small>
          </button>;
        })}</div>
        {slot && allowed.includes(slot) && <>
          <strong>{slotNames[slot]} · copy the offset from</strong>
          <div className="abi3-direction-grid" role="group" aria-label="Copy offset from">{slotOrder.map(n=>
            <button type="button" key={n} aria-label={slotNames[n]+" offset"} aria-description={offsetText(points[n-1]!)}
              aria-pressed={(changes[slot] ?? slot)===n}
              onClick={()=>{
                const next={...changes};
                if (n===slot) delete next[slot];
                else next[slot]=n;
                setChanges(next);
              }}>{n} {arrows[n]}<small>{compactOffset(points[n-1]!)}</small></button>)}</div>
        </>}
        {copying && <>
          <label>New modifier name<input value={label} maxLength={40} onChange={event=>setCopyName(event.target.value)}/></label>
          <small>{slotOrder.filter(n=>changes[n]).map(n=>slotNames[n]+" → "+offsetText(points[changes[n]!-1]!)).join(" · ")}.
            {" "}Saving the rule creates a copy. All other offsets stay the same.</small>
          <button type="button" onClick={discardCopy}>Discard copy</button>
        </>}
      </section>}
      {!copying && <Abi3NewModifier source={source} target={target} directionalOnly editing={setDesigning}
        label={"Design a "+stickName(target).toLowerCase()+" modifier"}
        create={(next,id)=>{
          if (!props.update(()=>next)) return false;
          setAsset(id);
          return true;
        }}/>}
      <OutputOrder source={source} target={target} existing={existing} at={at} set={setAt}/>
      {result.error && <small role="status">{result.error}</small>}
      <div className="controller-layout-options">
        <button type="button" className="gameplay-save" disabled={!result.next || designing} onClick={event=>{
          event.stopPropagation();
          const next=result.next;
          if (next && props.update(()=>next)) select(result.priority);
        }}>{existing?"Save combination":"Add combination"}</button>
        {existing && <button type="button" className="ide-danger-quiet" onClick={()=>setRemoving(true)}>Remove combination</button>}

      </div>
      {removing && <div className="controller-layout-options">
        <button type="button" onClick={()=>{if (props.update(()=>withoutLookup(source,existing))) select(undefined);}}>Confirm removal</button>
        <button type="button" onClick={()=>setRemoving(false)}>Cancel</button>
      </div>}
    </fieldset>
  </div>;
}
