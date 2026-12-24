import { useState } from "react";
import { ABI3_AXES, type Abi3Axis, type Abi3Effect, type Abi3Source, type Abi3ScenarioFrame } from "@senscope/glyph-native";
import { plateInputs } from "../builder/GlyphPlateInputs";
import { IdeDialog } from "./IdeDialog";
import { Abi3PlatePicker } from "./Abi3PlatePicker";
import { createAbi3Condition, writeAbi3ConditionTerms } from "./abi3VisualModel";
import { VisibleChoices } from "./VisibleChoices";
import { abi3ConditionLabel, exampleAbi3LayerHold } from "./abi3InputRules";
import { abi3DpadHold, abi3ModifierName, abi3RoleName, abi3VisibleConditions } from "./abi3VisualModel";
import { axisName, holdOutput, holdText, orderedEffects, readHoldRule, type Activation, type AxisTest } from "./abi3HoldRules";
import { stickName, type Stick } from "./abi3GameplayRules";

type ConditionEditor = {
  source:Abi3Source; plate:string; value:Activation; change:(next:Activation)=>void;
  update:(edit:()=>Abi3Source)=>boolean|void;
};

function NewCondition({source,plate,value,change,update,close}:ConditionEditor & {close:()=>void}) {
  const {require=[],block=[]}=value;
  const [name,setName]=useState("");
  const [kind,setKind]=useState<"require"|"block">(require.length<2?"require":"block");
  const [mode,setMode]=useState<"all"|"any">("all");
  const [keys,setKeys]=useState<string[]>([]);
  const [error,setError]=useState("");
  const inputs=plateInputs(plate).filter(input=>input!=="MB1");
  function save() {
    try {
      if (abi3VisibleConditions(source).some(row=>abi3ConditionLabel(source,row.name)===name.trim()))
        throw new Error("A condition with this name already exists.");
      const created=createAbi3Condition(source,name);
      const next=writeAbi3ConditionTerms(created.source,{
        name:created.name,all:[],any:[],none:[],[mode]:keys.map(key=>"original:"+key),
      });
      if (update(()=>next)===false) {
        setError("Could not add the condition. Check profile capacity and try again.");
        return;
      }
      change({require,block,[kind]:[...(kind==="require"?require:block),created.name]});
      close();
    } catch (reason) {setError(reason instanceof Error?reason.message:String(reason));}
  }
  return <IdeDialog title="New reusable condition" onStay={close}>
    <section className="abi3-quick-condition">
      <label>Condition name<input value={name} onChange={event=>setName(event.target.value)} /></label>
      <VisibleChoices label="Use in this rule" value={kind} onChange={setKind}
        options={[["require","Require",require.length>=2],["block","Block if active",block.length>=9]]}/>
      <VisibleChoices label="Physical buttons" value={mode} onChange={setMode}
        options={[["all","Hold all"],["any","Hold any"]]}/>
      <Abi3PlatePicker label="Condition buttons" plate={plate} value={keys} mode="multiple" allowed={inputs}
        onChange={key=>setKeys(keys.includes(key)?keys.filter(id=>id!==key):[...keys,key])}/>
      {mode==="any" && keys.length>4 && <p role="alert">Choose up to four alternatives. For more, combine groups in Rules &amp; conditions.</p>}
      <small>This saves a reusable condition in the profile. You can finish the stick rule afterwards.</small>
      {error && <p role="alert">{error}</p>}
      <div className="ide-actions"><button type="button" onClick={close}>Cancel</button>
        <button type="button" className="ide-primary" onClick={save}
          disabled={!name.trim() || !keys.length || (mode==="any" && keys.length>4)}>Create and use condition</button>
      </div>
    </section>
  </IdeDialog>;
}

export function ActivationConditions(props:ConditionEditor) {
  const {source,value,change}=props;
  const [creating,setCreating]=useState(false);
  const conditions=abi3VisibleConditions(source);
  const {require=[],block=[]}=value;
  const [open,setOpen]=useState(!!(require.length || block.length));
  const create = (require.length<2 || block.length<9) && <>
    <button type="button" onClick={()=>setCreating(true)}>New reusable condition</button>
    {creating && <NewCondition {...props} close={()=>{setCreating(false);setOpen(true);}}/>}
  </>;
  if (!conditions.length && !require.length && !block.length) return create;
  if (!open) return <button type="button" onClick={()=>setOpen(true)}>Use saved conditions</button>;
  const labels=conditions.filter(row=>!require.includes(row.name) && !block.includes(row.name))
    .map(row=>[row.name,abi3ConditionLabel(source,row.name)] as const);
  function picker(list:string[],kind:"require"|"block",label:string,limit:number) {
    const set=(items:string[])=>change({require,block,[kind]:items});
    return <div className="gameplay-clauses">
      {!!list.length && <div className="controller-layout-options">{list.map(name=>
        <button type="button" key={name} onClick={()=>set(list.filter(id=>id!==name))}>
          {kind==="require"?"Require":"Block if"} {abi3ConditionLabel(source,name)} ×
        </button>)}</div>}
      {labels.length>0 && list.length<limit && (labels.length<=4 ?
        <VisibleChoices label={label} value={undefined} options={labels} onChange={name=>set([...list,name])}/> :
        <label>{label}<select value="" onChange={event=>set([...list,event.target.value])}>
          <option value="">Choose a condition</option>
          {labels.map(([id,text])=><option key={id} value={id}>{text}</option>)}
        </select></label>)}
    </div>;
  }
  return <section className="gameplay-clauses" aria-label="Saved conditions">
    <strong>Saved conditions</strong>
    <p>Every required condition must hold. Any blocker stops this rule.</p>
    {picker(require,"require","Require condition",2)}
    {picker(block,"block","Block condition",9)}
    {create}
  </section>;
}

export function AfterSocd({value,change,used=[]}:{
  value:AxisTest;change:(next:AxisTest)=>void;used?:Abi3Axis[];
}) {
  const {requireAxes=[],neutralAxes=[]}=value;
  const [open,setOpen]=useState(!!(requireAxes.length || neutralAxes.length || used.length));
  if (!open) return <button type="button" onClick={()=>setOpen(true)}>Check stick directions after SOCD</button>;
  return <section className="gameplay-clauses" aria-label="After SOCD">
    <strong>After SOCD</strong>
    <p>Held accepts either direction on an axis after SOCD. Centered requires neither direction.</p>
    <small>{used.length
      ? "The arrows in the modifier choose the output for each direction. These checks only decide whether the rule can run."
      : "For a different output on Left and Right, use a modifier with separate coordinates for those directions."}</small>
    {ABI3_AXES.map(axis=><VisibleChoices key={axis} label={axisName(axis)+(used.includes(axis)?" · used for output":"")}
      value={requireAxes.includes(axis)?"active":neutralAxes.includes(axis)?"center":"any"}
      options={[["active","Held"],["center","Centered"],["any","Either"]]}
      onChange={state=>{
        const without=(list:Abi3Axis[])=>list.filter(id=>id!==axis);
        change({requireAxes:state==="active"?[...without(requireAxes),axis]:without(requireAxes),
          neutralAxes:state==="center"?[...without(neutralAxes),axis]:without(neutralAxes)});
      }}/>)}
  </section>;
}

// Use actual physical buttons in examples. The evaluator is authoritative when a
// layer, alias or opposite button changes the direction that reaches the stick.
export function exampleActivation(source:Abi3Source,activation:Activation & AxisTest,buttons:string[],available:readonly string[]) {
  const keys=new Set(buttons);
  for (const name of activation.require ?? []) {
    for (const k of exampleAbi3LayerHold(source,name) ?? []) if (available.includes(k)) keys.add(k);
  }
  for (const axis of activation.requireAxes ?? []) {
    const stick=axis.startsWith("ls")?"leftStick":"rightStick";
    const [a,b]=axis.endsWith("Horizontal")?["Right","Left"]:["Up","Down"];
    const choices=source.groups.filter(g=>g.physical!=="MB1" && available.includes(g.physical) &&
      g.base.directions.some(d=>d===stick+a || d===stick+b));
    if (choices.some(g=>keys.has(g.physical))) continue;
    const match=choices.find(g=>g.base.directions.includes((stick+a) as typeof g.base.directions[number]) &&
      !g.base.digital.length && !g.base.modifier) ?? choices[0];
    if (match) keys.add(match.physical);
  }
  return [...keys];
}

function ruleTitle(source:Abi3Source,e:Abi3Effect) {
  const hold=readHoldRule(source,e,true);
  if (hold) return holdOutput(source,hold)+" · "+holdText(hold);
  if (e===abi3DpadHold(source)?.effect) return "Center for D-pad";
  const reason=e.modifiers.length ? e.modifiers.map(role=>abi3RoleName(source,role)).join(" + ") :
    e.when.startsWith("condition:")?abi3ConditionLabel(source,e.when.slice(10)):e.when.startsWith("original:")?e.when.slice(9):"";
  const name=abi3ModifierName(source,e.asset);
  return reason && name!==reason?name+" · "+reason:name;
}

export function OutputOrder({source,target,existing,at,set}:{
  source:Abi3Source;target:Stick;existing:Abi3Effect|undefined;at:number;set:(index:number)=>void;
}) {
  const rows=orderedEffects(source,target).filter(e=>e!==existing);
  const choices=[["first","Before all rules"],...(rows.length>1?[["pick","Choose position"] as const]:[]),["last","After all rules"]] as const;
  const [picking,setPicking]=useState(at>0 && at<rows.length);
  if (!rows.length) return null;
  return <section className="gameplay-clauses" aria-label={stickName(target)+" order"}>
    <VisibleChoices label={stickName(target)+" priority"} options={choices}
      value={picking?"pick":at===0?"first":"last"}
      onChange={choice=>{
        setPicking(choice==="pick");
        if (choice!=="pick") set(choice==="first"?0:rows.length);
      }}/>
    {picking && <label>Insert above
      <select value={at} onChange={event=>set(Number(event.target.value))}>
        {rows.map((row,index)=><option value={index} key={row.priority}>{index+1} · {ruleTitle(source,row)}</option>)}
        <option value={rows.length}>Usual output</option>
      </select>
    </label>}
    <small>Position {at+1} of {rows.length+1} across all {stickName(target).toLowerCase()} rules.
      {rows[at]?" Runs before "+ruleTitle(source,rows[at]!)+".":" Runs before the usual output."}</small>
  </section>;
}

export function winMessage(source:Abi3Source,frame:Abi3ScenarioFrame,target:Stick,priority:number) {
  const winner=frame.winners[target];
  const rows=orderedEffects(source,target);
  const effect=rows.find(e=>e.priority===priority);
  const title=stickName(target);
  if (winner.priority===priority) return title+" · This rule wins.";
  if (!effect) return title+" · Check the saved rules.";
  if (effect.when.startsWith("condition:") && !frame.predicates.includes(effect.when.slice(10)) ||
    effect.when.startsWith("original:") && !frame.held.includes(effect.when.slice(9)))
    return title+" · The holds or conditions don’t match.";
  const axis=frame.axes.find(row=>row.cleaned.length ? effect.neutralAxes?.includes(row.axis) : effect.requireAxes?.includes(row.axis));
  if (axis) return title+" · "+axisName(axis.axis)+" must be "+(axis.cleaned.length?"centered.":"held.");
  const win=rows.find(e=>e.priority===winner.priority);
  return title+" · "+(win ? ruleTitle(source,win)+" wins at position "+(rows.indexOf(win)+1)+".":"The usual output wins.");
}
