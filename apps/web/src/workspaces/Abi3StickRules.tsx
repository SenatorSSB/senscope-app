import { Abi3NewModifier } from "./Abi3NewModifier";
import { useState } from "react";
import { plateInputs } from "../builder/GlyphPlateInputs";
import { abi3DpadHold, abi3LayerName, abi3ModifierName, abi3OrderedOverrides, abi3RoleName } from "./abi3VisualModel";
import { arrows, buildException, defaultExceptionName, buttonSlot, defaultPoints, directionHold, slotNames, slotOrder, stickName,
  type ExceptionDraft, type Stick } from "./abi3GameplayRules";
import { previewRule, RulePreview, toggleKey, type RuleProps } from "./Abi3RulePreview";
import { VisibleChoices, stickChoices } from "./VisibleChoices";

export function DirectionPad({label,value,select,available}:{
  label:string;value:number|undefined;select:(n:number)=>void;available?:(n:number)=>boolean;
}) {
  return <div className="gameplay-pad" role="group" aria-label={label}>{slotOrder.map(n=>
    <button type="button" key={n} aria-label={slotNames[n]} disabled={available && !available(n)}
      aria-pressed={value===n} onClick={()=>select(n)}>{arrows[n]}</button>)}</div>;
}

function startRule(props:RuleProps,target:Stick):ExceptionDraft {
  return {button:"",holds:[],blockers:[],name:"",target,action:"direction",slot:5,
    output:defaultPoints(props.source,target)[4]!,asset:""};
}

export function Abi3StickRules({props,openLayer,initial}:{
  props:RuleProps;openLayer:(layer:string,button:string)=>void;initial:Stick;
}) {
  const {source,plate,labels,disabled} = props;
  const [draft,setDraft] = useState(()=>startRule(props,initial));
  const [mode,setMode] = useState<"button"|"holds"|"blockers"|"test">(draft.button ? draft.holds.length ? "test" : "holds" : "button");
  const [custom,setCustom] = useState(false);
  const {target,button,holds,blockers,action,slot,output} = draft;
  const other = target==="leftStick" ? "rightStick" : "leftStick";
  const available = plateInputs(plate);
  const baseSlot = buttonSlot(source,button,target);
  const base = source.groups.find(group=>group.physical===button)?.base;
  const holdFor = (n:number)=>directionHold(source,other,n,available.filter(key=>key!==button));
  const matchingHold = slotOrder.find(n=>{
    const suggested=holdFor(n);
    return n!==5 && suggested && suggested.buttons.length===holds.length && suggested.buttons.every(key=>holds.includes(key));
  });
  const result = previewRule(props,()=>buildException(source,draft));
  const layer = result.meta;
  const prior = abi3OrderedOverrides(source,button);
  function change(patch:Partial<ExceptionDraft>) {
    setDraft({...draft,...patch});
  }
  function choose(key:string) {
    if (mode==="button") {
      const current = buttonSlot(source,key,target);
      change({button:key,holds:holds.filter(id=>id!==key),blockers:blockers.filter(id=>id!==key),
        ...(!button && current!==5 ? {action:"coordinate" as const,slot:current,output:defaultPoints(source,target)[current-1]!}
          : {action:current===5 && action==="coordinate"?"direction":action})});
      setMode(holds.some(id=>id!==key)?"test":"holds");
    } else if (mode==="holds" || mode==="blockers") {
      change({[mode]:toggleKey(draft[mode],key)});
    }
  }
  const picked = mode==="button" ? [button] : mode==="test" ? [] : draft[mode];
  const dpad = abi3DpadHold(source);
  const options = Object.keys(source.assets).filter(id=>id!==dpad?.effect.asset || source.effects.some(effect=>effect.asset===id && effect!==dpad?.effect))
    .map(id=>[id,abi3ModifierName(source,id)] as const);
  const example = [...holds,...(button ? [button] : [])];
  return <div className="gameplay-work">
    <RulePreview target={target} key={[button,...holds,"-",...blockers].join()} props={props} candidate={result.candidate} example={example}
      explain={frame=>{
        const held = frame.selectedBundles.find(row=>row.physical===button);
        if (!held) return "Press "+button+" to try the change.";
        if (held.predicate!==layer) return held.predicate ? abi3LayerName(held.predicate)+" takes priority on "+button+"." :
          "Base is active. Check the required holds and blockers.";
        if (action==="direction") return button+" changes the direction before SOCD. The winning output determines the final position.";
        if (!frame.winners[target].modifiers.includes(held.bundle.modifier!)) return "The sublayer is active, but a different stick rule wins. Check priorities.";
        return "The sublayer is active. The modifier uses the direction after SOCD.";
      }}
      picking={mode==="test"?undefined:{
        title:mode==="button"?"Choose a button to change":mode==="holds"?"Choose required holds":"Choose buttons that cancel the change",
        keys:picked,pick:choose,allowed:key=>mode==="button" || (key!==button && !draft[mode==="holds"?"blockers":"holds"].includes(key)
          && (mode==="holds" || picked.includes(key) || picked.length<9)),
      }}
      examples={button ? [{label:button+" alone",keys:[button]},...blockers.slice(0,3).map(key=>({label:"With "+key,keys:[...example,key]}))] : []}>
      {mode!=="test" && <button type="button" onClick={()=>setMode("test")}>Done choosing · Try holds</button>}
      {button && prior.length>0 && <div className="gameplay-existing">
        <h4>Already on {button} · highest priority first</h4>
        <div className="controller-layout-options">{prior.map(row=>
          <button type="button" key={row.predicate} onClick={()=>openLayer(row.predicate,button)}>
            Edit {abi3LayerName(row.predicate)} in Inputs
          </button>)}</div>
      </div>}
    </RulePreview>
    <fieldset className="gameplay-editor" disabled={disabled}>
      <legend>New sublayer</legend>
      <VisibleChoices label="Stick to change" value={target} options={stickChoices} onChange={value=>{
        const next=startRule(props,value);
        setDraft(next);
        setMode(next.button?"test":"button");
        setCustom(false);
      }}/>
      <button type="button" className="gameplay-pick" aria-pressed={mode==="button"} onClick={()=>setMode(mode==="button"?"test":"button")}>
        <span>Change button</span><strong>{button ? button+" · "+(labels[button] || "Unassigned"):"Pick on layout"}</strong>
      </button>
      <div className="gameplay-holds">
        <DirectionPad label={stickName(other)+" shortcut"} value={matchingHold} available={n=>n!==5 && !!holdFor(n)}
          select={n=>{
            const suggested=holdFor(n)!;
            change({holds:suggested.buttons,blockers:suggested.blockedBy});
            setMode("test");
          }}/>
        <div><strong>Use {stickName(other).toLowerCase()} buttons from Base</strong>
          <small>Arrows select specific buttons before SOCD. For a direction that follows remaps and opposing inputs, use Combine both sticks.</small>
        </div>
      </div>
      {(["holds","blockers"] as const).map(key=><button type="button" className="gameplay-pick" key={key} aria-pressed={mode===key}
        onClick={()=>setMode(mode===key?"test":key)}><span>{key==="holds"?"Hold together":"Unless holding"}</span>
        <strong>{draft[key].join(key==="holds"?" + ":" or ") || (key==="holds"?"Pick on layout":"None")}</strong></button>)}
      <VisibleChoices label={"Then "+(button || "this button")+" should"} value={action}
        options={[["coordinate","Change coordinate",baseSlot===5],["direction","Press directions"],["modifier","Use modifier"]]}
        onChange={value=>change({action:value})}/>
      {action!=="modifier" ? <>
        <div className="gameplay-holds">
          <DirectionPad label="Desired output" value={custom && action==="coordinate"?undefined:slot}
            select={n=>{change({slot:n,output:defaultPoints(source,target)[n-1]!});setCustom(false);}}/>
          <div><strong>{action==="direction" ? slotNames[slot] : "Keep "+slotNames[baseSlot]+" · slot "+baseSlot}</strong>
            <small>{action==="direction" ? "Replaces this stick’s directions before SOCD. Center removes them." :
              "Pick a base coordinate or enter offsets. Other slots copy the default stick."}</small>
          </div>
        </div>
        {action==="coordinate" && <div className="gameplay-fields">
          {(["X","Y"] as const).map((axis,i)=><label key={axis}>{axis} offset
            <input type="number" min={-128} max={127} value={Number.isNaN(output[i])?"":output[i]!-128}
              onChange={event=>{
                const point=structuredClone(output);
                point[i]=event.target.valueAsNumber+128;
                change({output:point});
                setCustom(true);
              }}/>
          </label>)}
        </div>}
      </> : <>
        {options.length<=5?<VisibleChoices label="Output modifier" value={draft.asset} options={options} onChange={asset=>change({asset})}/>
          :<label>Output modifier<select value={draft.asset} onChange={event=>change({asset:event.target.value})}>
            <option value="">Choose a modifier</option>
            {options.map(([id,label])=><option key={id} value={id}>{label}</option>)}
          </select></label>}
        <Abi3NewModifier key={target} source={source} target={target} label="Design a modifier"
          create={(next,asset)=>{
            if (!props.update(()=>next)) return false;
            change({asset});
            return true;
          }} />
      </>}
      {base?.modifier && action!=="direction" && <small>Replaces {abi3RoleName(source,base.modifier)} while the sublayer is active.</small>}
      {action==="coordinate" && <small>Adds a modifier with this name. Adjust its other directions in Design.</small>}
      <label>Sublayer name<input value={draft.name} placeholder={defaultExceptionName(button,holds)} onChange={event=>change({name:event.target.value})}/></label>
      {result.error && <small role="status">{result.error}</small>}
      <button type="button" className="gameplay-save" disabled={!result.next} onClick={()=>{
        const next=result.next;
        if (next && layer && props.update(()=>next)) openLayer(layer,button);
      }}>Add sublayer to Inputs</button>
    </fieldset>
  </div>;
}
