import { IdeNotice } from "./IdeNotice";
import { AfterSocd, ActivationConditions, OutputOrder, exampleActivation, winMessage } from "./Abi3Activation";
import { Abi3NewModifier } from "./Abi3NewModifier";
import { plateInputs } from "../builder/GlyphPlateInputs";
import { useState } from "react";
import type { Abi3Effect, Abi3Point } from "@senscope/glyph-native";
import { previewRule, RulePreview, toggleKey, type RuleProps } from "./Abi3RulePreview";
import { DirectionPad } from "./Abi3StickRules";
import { VisibleChoices, stickChoices } from "./VisibleChoices";
import { defaultPoints, stickName, type Stick } from "./abi3GameplayRules";
import { abi3ModifierName } from "./abi3VisualModel";
import { holdOutput, holdText, orderedEffects, positionName, readHoldRule, removeHoldRule, writeHoldRule,
  matchingHoldRule, pairedHoldRule, type HoldDraft, type HoldRule, type StickPosition } from "./abi3HoldRules";

type Choice={target:Stick;effect?:Abi3Effect;start?:string[]};
type Selection={kind:"holds"|"unless";index:number};

export function Abi3HoldRules({props,initial}:{props:RuleProps;initial:Abi3Effect|"new"|undefined}) {
  const [choice,choose]=useState<Choice>(initial==="new" ? {target:"leftStick",start:[]} : initial ? {target:initial.target,effect:initial} : {target:"leftStick"});
  const [message,setMessage]=useState("");
  const {target}=choice;
  const order=orderedEffects(props.source,target);
  const rules=order.flatMap(effect=>{
    const row=readHoldRule(props.source,effect,true);
    return row ? [row] : [];
  });
  const selected=rules.find(row=>row.effect.priority===choice.effect?.priority && row.effect.when===choice.effect.when && row.effect.asset===choice.effect.asset);
  function open(next:Choice,status="") {
    choose(next);
    setMessage(status);
  }
  const editing=!!selected || !!choice.start || !rules.length;
  return <>
    <div className="gameplay-switch">
      <VisibleChoices label="Stick to change" value={target} options={stickChoices} onChange={value=>open({target:value})}/>
      <IdeNotice onDismiss={() => setMessage("")}>{message}</IdeNotice>
      {editing && !!rules.length && <button type="button" onClick={()=>open({target})}>Back to saved holds</button>}
    </div>
    {editing ? <HoldEditor key={JSON.stringify([target,selected,choice.start])} props={props} target={target} existing={selected}
      start={choice.start ?? []} saved={effect=>open({target},
        !effect?"Rule removed":"Rule saved in this profile")}/>
    : <div className="gameplay-work">
      <RulePreview key={target} props={props} target={target} candidate={undefined} example={[]} beside={frame=>
        <section className="gameplay-saved">
          <div className="controller-input-heading">
            <h3>Saved holds</h3>
            <button type="button" className="gameplay-save" onClick={()=>open({target,start:frame.held})}>
              {frame.held.length?"New rule from held buttons":"New hold rule"}
            </button>
          </div>
          <p>Try buttons on the layout. The first matching rule wins. Numbers show the order across all stick rules in Priorities.</p>
          <table className="abi3-rule-table" aria-label="Saved holds">
            <thead><tr><th>#</th><th>Output and holds</th><th>Edit</th></tr></thead>
            <tbody>{rules.map(row=>{
              const active=frame.winners[target].priority===row.effect.priority;
              const held=(keys:string[])=>keys.every(key=>frame.held.includes(key));
              return <tr key={row.effect.priority} aria-current={active}>
                <td>{order.indexOf(row.effect)+1}</td>
                <td><strong>{holdOutput(props.source,row)}</strong> {active && <strong>· Wins</strong>}
                  {pairedHoldRule(props.source,row) && <small> · Both sticks</small>}
                  {([row.holds,row.unless]).map((list,i)=>list.length>0 && <div key={i} className="gameplay-keysets">
                    {!!i && <small>Unless</small>}
                    {list.map(keys=><span key={keys.join()} data-held={held(keys)}>{keys.join(" + ")}</span>)}
                  </div>)}
                  {holdText({...row,holds:[],unless:[]}) && <small>{holdText({...row,holds:[],unless:[]})}</small>}
                </td>
                <td><button type="button" aria-label={"Edit "+holdText(row)} onClick={()=>open({target,effect:row.effect})}>Edit</button></td>
              </tr>;
            })}</tbody>
          </table>
        </section>}/>
    </div>}
  </>;
}

function HoldEditor({props,target,existing,start,saved}:{
  props:RuleProps;target:Stick;existing:HoldRule|undefined;start:string[];saved:(effect?:Abi3Effect)=>void;
}) {
  const {source}=props;
  const [draft,setDraft]=useState<HoldDraft>(existing ?? {holds:[start],unless:[],output:[128,128]});
  const [picking,setPicking]=useState<Selection|undefined>(existing || start.length ? undefined : {kind:"holds",index:0});
  const other=target==="leftStick"?"rightStick":"leftStick";
  const linked=existing && pairedHoldRule(source,existing);
  const partner=linked ?? (existing && matchingHoldRule(source,existing));
  const [both,setBoth]=useState(!!linked);
  const [extra,setExtra]=useState<StickPosition>(partner ?? {output:[128,128]});
  const [at,setAt]=useState(existing ? orderedEffects(source,target).indexOf(existing.effect) : 0);
  const [otherAt,setOtherAt]=useState(partner ? orderedEffects(source,other).indexOf(partner.effect) : 0);
  const [removing,setRemoving]=useState(false);
  const [useModifier,setUseModifier]=useState(!!existing?.modifier);
  const [extraModifier,setExtraModifier]=useState(!!partner?.modifier);
  const result=previewRule(props,()=>{
    if (useModifier && !draft.modifier) throw new Error("Choose a modifier for the stick.");
    if (both && extraModifier && !extra.modifier) throw new Error("Choose a modifier for the second stick.");
    return writeHoldRule(source,target,draft,existing,at,both?{position:extra,at:otherAt,linkExisting:!!partner && !linked}:undefined);
  });
  const priority=result.priority;
  const picked=picking ? draft[picking.kind][picking.index]! : [];
  const firstHold=draft.holds[0] ?? [];
  const example=(buttons:string[])=>exampleActivation(source,draft,buttons,plateInputs(props.plate));
  const sample=example(!picking ? firstHold : picking.kind==="holds" ? picked : [...new Set([...firstHold,...picked])]);

  function changeParts(kind:Selection["kind"],next:string[][],index?:number) {
    setDraft({...draft,[kind]:next});
    setPicking(index===undefined ? undefined : {kind,index});
  }
  function pick(key:string) {
    if (!picking) return;
    const {kind,index}=picking;
    changeParts(kind,draft[kind].map((keys,i)=>index===i ? toggleKey(keys,key) : keys),index);
  }
  function clauses(kind:Selection["kind"]) {
    const required=kind==="holds";
    const list=draft[kind];
    return <div className="gameplay-clauses">
      {(required || !!list.length) && <strong>{required?"When held together":"Unless held together"}</strong>}
      {list.map((keys,index)=>{
        const active=picking?.kind===kind && picking.index===index;
        return <div className="gameplay-clause" key={index}>
          <button type="button" aria-pressed={active} onClick={()=>setPicking(active?undefined:{kind,index})}>
            <span>{index ? "or" : required?"Hold":"Block"}</span>
            <strong>{keys.join(" + ") || "Pick on layout"}</strong>
          </button>
          {(!required || list.length>1 || !!draft.require?.length) && <button type="button" aria-label={"Remove "+(required?"hold ":"exception ")+(index+1)}
            onClick={()=>changeParts(kind,list.filter((_,i)=>i!==index))}>×</button>}
        </div>;
      })}
      <button type="button" disabled={list.some(keys=>!keys.length) || (!required && !firstHold.length && !draft.require?.length)} onClick={()=>changeParts(kind,[...list,[]],list.length)}>
        {required?list.length?"Add alternative hold":"Add button hold":"Add exception"}
      </button>
    </div>;
  }
  const tests=[...draft.holds,...draft.unless.map(keys=>[...new Set([...firstHold,...keys])])].filter(keys=>keys.length);
  const examples=[...new Map(tests.map(keys=>[keys.join(" + "),keys])).entries()].map(([label,keys])=>({label,keys:example(keys)}));
  return <div className="gameplay-work">
    <RulePreview key={JSON.stringify([draft.holds,draft.unless,picking,sample])} props={props} target={target} candidate={result.candidate}
      example={sample} examples={picking ? [] : examples}
      picking={picking ? {title:picking.kind==="holds"?"Pick buttons to hold together":"Pick buttons that block this rule",
        keys:picked,pick,allowed:()=>true} : undefined}
      explain={frame=>{
        if (!result.candidate || priority===undefined) return "";
        const held=(keys:string[])=>keys.every(key=>frame.held.includes(key));
        if (draft.unless.some(held)) return "An exception blocks this rule.";
        if (draft.holds.length && !draft.holds.some(held)) return "Try one of the holds above to activate this rule.";
        const main=winMessage(result.candidate,frame,target,priority);
        if (!both) return main;
        const second=orderedEffects(result.candidate,other)[otherAt]!;
        return main+" "+winMessage(result.candidate,frame,other,second.priority);
      }}>
      {picking && <p>{picking.kind==="holds"
        ? "Click a button again to release it. Add an alternative for another way to get the same output."
        : "These buttons must all be held to block the rule. The exception applies to every alternative."}</p>}
    </RulePreview>
    <fieldset className="gameplay-editor" disabled={props.disabled}>
      <legend>{existing?"Edit hold rule":"New hold rule"}</legend>

      {both && <strong>{stickName(target)}</strong>}
      <Position props={props} target={target} useModifier={useModifier} setUseModifier={setUseModifier}
        value={draft} set={next=>{
          const {modifier,ignoreX,ignoreY,...rest}=draft;
          setDraft({...rest,...next});
        }}/>
      {partner && !linked && <small>The {stickName(other).toLowerCase()} has a separate rule for the same holds.
        Saving a link will let you edit or remove both outputs together.</small>}
      <button type="button" aria-pressed={both} onClick={()=>setBoth(!both)}>
        {partner && !linked?"Link both stick outputs":"Also change "+stickName(other).toLowerCase()}
      </button>
      {both ? <>
        <strong>{stickName(other)}</strong>
        <small>Both outputs share the same holds, exceptions and stick checks.</small>
        <Position props={props} target={other} useModifier={extraModifier} setUseModifier={setExtraModifier}
          value={extra} set={setExtra}/>
      </> : linked && <p>Saving will remove the linked {stickName(other).toLowerCase()} output.</p>}
      {clauses("holds")}
      {clauses("unless")}
      {picking && <button type="button" disabled={!picked.length} onClick={()=>setPicking(undefined)}>Try these holds</button>}
      <ActivationConditions source={source} plate={props.plate} update={props.update} value={draft} change={conditions=>{
        const conditionOnly=!!conditions.require?.length && draft.holds.length===1 && !firstHold.length;
        setDraft({...draft,...conditions,...(conditionOnly ? {holds:[]}: {})});
        if (conditionOnly) setPicking(undefined);
      }}/>
      <AfterSocd value={draft} change={test=>setDraft({...draft,...test})}/>
      <OutputOrder source={source} target={target} existing={existing?.effect} at={at} set={setAt}/>
      {both && <OutputOrder source={source} target={other} existing={partner?.effect} at={otherAt} set={setOtherAt}/>}
      {result.error && <small role="status">{result.error}</small>}
      <div className="controller-layout-options">
        <button type="button" className="gameplay-save" disabled={!result.next || result.next===source} onClick={()=>{
          const next=result.next;
          if (next && props.update(()=>next)) saved(next.effects.find(e=>e.target===target && e.priority===priority));
        }}>{existing?"Save rule changes":"Add hold rule"}</button>
        {existing && <button type="button" className="ide-danger-quiet" onClick={()=>setRemoving(true)}>Remove rule</button>}
      </div>
      {existing && removing && <div className="controller-layout-options">
        {linked && <p>Remove both linked stick outputs?</p>}
        <button type="button" onClick={()=>{if (props.update(()=>removeHoldRule(source,existing))) saved();}}>Confirm removal</button>
        <button type="button" onClick={()=>setRemoving(false)}>Cancel</button>
      </div>}
    </fieldset>
  </div>;
}

function Position({props,target,value,set,useModifier,setUseModifier}:{
  props:RuleProps;target:Stick;value:StickPosition;set:(value:StickPosition)=>void;
  useModifier:boolean;setUseModifier:(on:boolean)=>void;
}) {
  const {source}=props;
  const available=Object.keys(source.assets).filter(asset=>source.assets[asset]?.length===9 || asset.startsWith("Map_"));
  const fixed=value.modifier && source.assets[value.modifier]?.length===1;
  const choose=(modifier:string)=>set({...value,modifier,...(source.assets[modifier]?.length===1?{ignoreX:false,ignoreY:false}:{})});
  const points=defaultPoints(source,target);
  return <section className="gameplay-clauses" aria-label={stickName(target)+" output"}>
      <VisibleChoices label="While active" options={[["fixed","Hold a position"],["modifier","Use modifier coordinates"]]}
        value={useModifier?"modifier":"fixed"} onChange={mode=>{
          setUseModifier(mode==="modifier");
          const next={...value};
          if (mode==="fixed") {delete next.modifier;delete next.ignoreX;delete next.ignoreY;}
          set(next);
        }}/>
      {useModifier ? <>
        <small>{fixed?"The output stays fixed.":"The cleaned direction picks a coordinate."} This doesn’t activate the modifier for combinations.</small>
        {available.length<=5?<VisibleChoices label="Output modifier" value={value.modifier}
          options={available.map(asset=>[asset,abi3ModifierName(source,asset)])} onChange={choose}/>:
          <label>Output modifier<select value={value.modifier ?? ""} onChange={event=>choose(event.target.value)}>
            <option value="">Choose a modifier</option>
            {available.map(asset=><option key={asset} value={asset}>{abi3ModifierName(source,asset)}</option>)}
          </select></label>}
        <Abi3NewModifier source={source} target={target} label={"Design a "+stickName(target).toLowerCase()+" modifier"}
          create={(next,modifier)=>{
            if (!props.update(()=>next)) return false;
            set({...value,modifier,ignoreX:false,ignoreY:false});
            return true;
          }}/>
        {!fixed && <div className="controller-layout-options">
          <button type="button" aria-pressed={!!value.ignoreX} onClick={()=>set({...value,ignoreX:!value.ignoreX})}>Ignore horizontal</button>
          <button type="button" aria-pressed={!!value.ignoreY} onClick={()=>set({...value,ignoreY:!value.ignoreY})}>Ignore vertical</button>
        </div>}
        {(value.ignoreX || value.ignoreY) && <small>{value.ignoreX && value.ignoreY ? "Always use the modifier’s neutral position (5)." :
          value.ignoreX ? "Use Down, neutral or Up (2, 5, 8), even when you hold Left or Right." :
          "Use Left, neutral or Right (4, 5, 6), even when you hold Up or Down."}</small>}
      </> : <>
        <div className="gameplay-holds">
          <DirectionPad label="Stick position" value={points.findIndex(([x,y])=>x===value.output[0] && y===value.output[1])+1}
            select={slot=>set({...value,output:points[slot-1]!})}/>
          <div><strong>{value.output.every(Number.isFinite) ? positionName(value.output) : "Enter an offset"}</strong>
            <small>Pick a base position or enter offsets. This sets the final position after SOCD.</small></div>
        </div>
        <div className="gameplay-fields">
          {(["X","Y"] as const).map((axis,i)=><label key={axis}>{axis} offset
            <input type="number" min={-128} max={127} value={Number.isNaN(value.output[i])?"":value.output[i]!-128}
              onChange={event=>{
                const output:Abi3Point=[...value.output];
                output[i]=event.target.valueAsNumber+128;
                set({...value,output});
              }}/>
          </label>)}
        </div>
      </>}

  </section>;
}
