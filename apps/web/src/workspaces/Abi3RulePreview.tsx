import { contrastingRelease } from "./abi3ContrastingRelease";
import { Abi3PreviewCheck } from "./Abi3PreviewCheck";
import { holdOutput, holdText, orderedEffects, readHoldRule } from "./abi3HoldRules";
import { plateInputs } from "../builder/GlyphPlateInputs";
import { useState, type ReactNode } from "react";
import { evaluateAbi3Scenario, parseNativeAbi3Source, type Abi3Source } from "@senscope/glyph-native";
import { GlyphPlateInputs } from "../builder/GlyphPlateInputs";
import { Abi3StickRuleSummary, abi3ModifierBindings } from "./Abi3StickRuleSummary";
import type { GlyphProfileBackend } from "@senscope/glyph-project";
import { abi3SoloInputOutputs, inspectAbi3InputRules } from "./abi3InputRules";
import { abi3DpadHold, abi3ModifierName } from "./abi3VisualModel";
import { arrows, stickName } from "./abi3GameplayRules";
import "./abi3GameplayRules.css";

export interface RuleProps {
  projectId?:string;
  source:Abi3Source;
  original:Abi3Source;
  plate:string;
  backends:readonly GlyphProfileBackend[];
  labels:Record<string,string>;
  disabled:boolean;
  realize:(draft:Abi3Source)=>Abi3Source;
  update:(edit:()=>Abi3Source)=>boolean;
}

export function previewRule(props:RuleProps, edit:()=>Abi3Source|{source:Abi3Source;layer:string}|{source:Abi3Source;priority:number}) {
  try {
    const editResult = edit();
    const next = "source" in editResult ? editResult.source : editResult;
    const candidate = props.realize(next);
    parseNativeAbi3Source(JSON.stringify(candidate));
    return {next,candidate,error:"",priority:"priority" in editResult ? editResult.priority : undefined,meta:"layer" in editResult ? editResult.layer : undefined};
  } catch (reason) {
    return {next:undefined,candidate:undefined,error:reason instanceof Error ? reason.message : String(reason)};
  }
}

export function toggleKey(keys:string[],input:string) {
  return keys.includes(input) ? keys.filter(key=>key!==input) : [...keys,input];
}

export function offsetText([x,y]:readonly [number,number]) {
  const format = (n:number) => (n>128 ? "+" : "")+(n-128);
  return "X "+format(x)+", Y "+format(y);
}

export function RulePreview({props,candidate,example,picking,examples,children,explain,beside,target="leftStick"}: {
  props:RuleProps;
  candidate:Abi3Source|undefined;
  target?:"leftStick"|"rightStick";
  example:string[];
  picking?:{title:string;keys:string[];pick:(key:string)=>void;allowed:(key:string)=>boolean}|undefined;
  examples?:{label:string;keys:string[]}[];
  children?:ReactNode;
  beside?:(frame:ReturnType<typeof evaluateAbi3Scenario>[number])=>ReactNode;
  explain?:(frame:ReturnType<typeof evaluateAbi3Scenario>[number])=>string;
}) {
  const [showOrder,setShowOrder] = useState(false);
  const [history,setHistory] = useState<string[][]>();
  const samples = history ?? [[...new Set(example)]];
  const held = samples.at(-1)!;
  const {plate,labels} = props;
  const preview = candidate ?? props.original;
  const alternate = candidate && !picking && !history && contrastingRelease(preview,held,{stick:target});
  const frame = evaluateAbi3Scenario(preview,samples).at(-1)!;
  const original = candidate ? evaluateAbi3Scenario(props.original,samples).at(-1)! : undefined;
  const names = {...labels};
  const single=abi3SoloInputOutputs(preview,plateInputs(plate),props.backends);
  for (const [id,output] of single) names[id] ||= output.face;
  if (picking) picking.keys.forEach((id,index)=>{names[id] ||= String(index+1);});
  return <><section className="gameplay-preview" aria-label="Rule preview">
    <div className="controller-input-heading"><h3>{picking?.title ?? "Try holds"}</h3>
      {!picking && <div className="controller-layout-options">
        {!beside && <button type="button" onClick={()=>setHistory(undefined)}>Try rule</button>}
        <button type="button" onClick={()=>setHistory([[]])}>Release all</button>
      </div>}
    </div>
    <GlyphPlateInputs plate={plate} nameById showIds labels={names}
      included={key=>key!=="MB1" && (!picking || picking.allowed(key))}
      pressed={key=>(picking?.keys ?? held).includes(key)}
      onSelect={key=>{
        if (picking) picking.pick(key);
        else setHistory([...samples,toggleKey(held,key)]);
      }}/>
    <div className="gameplay-test-options">
      {alternate && <button type="button" onClick={()=>setHistory([...samples,toggleKey(held,alternate)])}>
        Compare without {alternate}
      </button>}
      {examples?.map(row=><button type="button" key={row.label} disabled={!!picking}
        onClick={()=>setHistory([[...new Set(row.keys)]])}>{row.label}</button>)}
    </div>
    <div aria-live="polite">
      <div className="gameplay-held">{candidate ? "Preview" : "Current profile"} · {held.join(" + ") || "No buttons held"}</div>
      <table className="abi3-rule-table" aria-label="Stick results">
        <thead><tr><th>Stick</th><th>After SOCD</th><th>Winning output</th><th>Slot</th><th>Offset</th></tr></thead>
        <tbody>{(["leftStick","rightStick"] as const).map((target,index)=>{
          const winner = frame.winners[target];
          const before = original?.winners[target];
          const slot = 5+frame.axes[index*2]!.sign+3*frame.axes[index*2+1]!.sign;
          const rules=orderedEffects(preview,target);
          const rank=rules.findIndex(e=>e.priority===winner.priority)+1;
          const rule=rank ? readHoldRule(preview,rules[rank-1]!) : undefined;
          const title = rule ? holdOutput(preview,rule) : winner.asset==="BaseLeft" ? "Base left stick" :
            winner.asset==="BaseRight" ? "Base right stick" : abi3ModifierName(preview,winner.asset);
          const changed = before && before.raw.some((n,i)=>n!==winner.raw[i]);
          return <tr key={target}><th scope="row">{stickName(target)}</th>
            <td>{slot} {arrows[slot]}</td><td>{title}
              <small>{winner.priority===255 ? "Usual output" : "Priority "+rank}</small></td>
            <td>{winner.slot ? winner.slot+" "+arrows[winner.slot] : "Fixed"}</td>
            <td><strong>{!winner.slot && arrows[5+Math.sign(winner.raw[0]-128)+3*Math.sign(winner.raw[1]-128)]+" "}{offsetText(winner.raw)}</strong>{changed && <small>Was {offsetText(before.raw)}</small>}</td>
          </tr>;
        })}</tbody>
      </table>
      {candidate && explain && <p className="gameplay-outcome">{explain(frame)}</p>}
    </div>
    {!picking && props.projectId && <Abi3PreviewCheck projectId={props.projectId} preview={preview} samples={samples}/>}
    {candidate && !picking && <div className="gameplay-priority">
      <button type="button" aria-expanded={showOrder} onClick={()=>setShowOrder(!showOrder)}>
        {showOrder ? "Hide priorities" : "Check priorities"} · {stickName(target)}
      </button>
      {showOrder && <PreviewOrder source={candidate} target={target} winner={frame.winners[target].priority}/>}
    </div>}
    {children}
  </section>{beside?.(frame)}</>;
}

function PreviewOrder({source,target,winner}:{source:Abi3Source;target:"leftStick"|"rightStick";winner:number}) {
  const rules = orderedEffects(source,target);
  const fallback = source.effects.find(effect=>effect.target===target && effect.priority===255)!;
  const bindings = abi3ModifierBindings(source);
  const {explainCondition} = inspectAbi3InputRules(source);
  const dpad = abi3DpadHold(source);
  return <>
    <p>First match wins. To change the order, save the rule and open Priorities.</p>
    <div className="gameplay-priority-scroll">
      <table className="abi3-rule-table" aria-label="Preview order">
        <thead><tr><th>Order</th><th>Output</th><th>When it applies</th></tr></thead>
        <tbody>{[...rules,fallback].map((effect,index)=>{
          const rule=readHoldRule(source,effect);
          const active = effect.priority===winner;
          return <tr key={effect.priority} aria-current={active}>
            <td>{effect===fallback?"Last":index+1}{active && <small>Wins</small>}</td>
            <th scope="row">{rule?holdOutput(source,rule):effect===dpad?.effect?"Center for D-pad":abi3ModifierName(source,effect.asset)}</th>
            <td>{rule ? holdText(rule) :
              <Abi3StickRuleSummary effect={effect} source={source} bindings={bindings} explain={explainCondition}/>}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  </>;
}
