import { useEffect, useMemo, useState } from "react";
import type { Abi3ScenarioFrame, Abi3Source } from "@senscope/glyph-native";
import type { GlyphProfileBackend } from "@senscope/glyph-project";
import { GlyphPlateInputs, plateInputs, Abi3AssignmentFace, abi3AssignmentLabel } from "../builder/GlyphPlateInputs";
import { digitalPresentation } from "../builder/controllerObjects";
import { abi3ModifierName, abi3RoleName } from "./abi3VisualModel";
import { inspectAbi3InputRules } from "./abi3InputRules";
import { buttonCombinations, buttonLimit, findInteractions, type Combination, type Comparison } from "./abi3Interactions";
import "./abi3Interactions.css";

type Props = {
  source:Abi3Source;
  plate:string;
  backends:readonly GlyphProfileBackend[];
  tryHolds:(held:string[])=>void;
  projectId?:string | undefined;
};
type Search = {examples:Comparison[];checked:number};

function useInteractionSearch(source:Abi3Source, inputs:readonly string[]) {
  const [results,setResults] = useState<{source:Abi3Source; inputs:readonly string[]; result:Search}>();
  useEffect(()=>{
    const work = findInteractions(source,inputs);
    let timer:number;
    function next() {
      const until = performance.now()+10;
      do {
        const batch = work.next();
        if (batch.done) {
          setResults({source,inputs,result:batch.value});
          return;
        }
      } while (performance.now()<until);
      timer = window.setTimeout(next,0);
    }
    timer = window.setTimeout(next,0);
    return ()=>window.clearTimeout(timer);
  },[source,inputs]);
  return results?.source===source && results.inputs===inputs ? results.result : undefined;
}

const keys = (held:readonly string[])=>held.join(" + ") || "No buttons";
const arrows = ["↙","↓","↘","←","·","→","↖","↑","↗"];
function Stick({source,winner}:{source:Abi3Source; winner:Abi3ScenarioFrame["winners"]["leftStick"]}) {
  const [x,y] = winner.miniscreen;
  return <>
    <strong>{x || y ? arrows[4+Math.sign(x)+3*Math.sign(y)]+" ("+x+", "+y+")" : "Centered"}</strong>
    <small>{abi3ModifierName(source,winner.asset)}</small>
  </>;
}

function ResultRow({item,source,backends,tryHolds,added}:Pick<Props,"source"|"backends"|"tryHolds"> & {
  item:Combination; added?:string;
}) {
  const {frame,overlaps} = item;
  const buttons = frame.buttons.map(id=>digitalPresentation(id,backends).label.replace(/^Digital /,""));
  const dpad = ["←","→","↓","↑"].filter((_,i)=>frame.outputs.dpad & (1<<i)).join("");
  if (dpad) buttons.push("D-pad "+dpad);
  const [l,r] = frame.outputs.triggers;
  return <tr>
    <th scope="row">{keys(frame.held.filter(k=>k!==added))}{added && <span className="abi3-extra-key"> + {added}</span>}</th>
    <td>{buttons.join(" + ") || "None"}{(l>0 || r>0) && <small>Analog L {l} · R {r}</small>}</td>
    <td><Stick source={source} winner={frame.winners.leftStick}/></td>
    <td><Stick source={source} winner={frame.winners.rightStick}/></td>
    <td>{overlaps.length ? overlaps.map(name=><span className="abi3-match" key={name}>{name}</span>) : "—"}</td>
    <td><button type="button" aria-label={"Try "+keys(frame.held)} onClick={()=>tryHolds(frame.held)}>Inspect</button></td>
  </tr>;
}

function ButtonGroup({source,plate,backends,selected,change}:Pick<Props,"source"|"plate"|"backends"> & {
  selected:string[];change:(keys:string[])=>void;
}) {
  const roles = Object.fromEntries(source.modifiers.map(role=>[role,abi3RoleName(source,role)]));
  const dpad = useMemo(()=>inspectAbi3InputRules(source).dpadInputs,[source]);
  const labels:Record<string,string> = {};
  const faces:Record<string,React.ReactNode> = {};
  for (const id of plateInputs(plate)) {
    const bundle = source.groups.find(group=>group.physical===id)?.base;
    labels[id] = [bundle && abi3AssignmentLabel(bundle,backends,roles),dpad.has(id) && "D-pad"].filter(Boolean).join(" · ");
    faces[id] = <Abi3AssignmentFace bundle={bundle} backends={backends} roles={roles} dpad={dpad.has(id)}/>;
  }
  return <div className="abi3-interaction-select">
    <div className="profile-controller" role="group" aria-label="Choose buttons to compare">
      <GlyphPlateInputs plate={plate} showIds nameById labels={labels} faces={faces}
        included={id=>id!=="MB1" && (selected.length<buttonLimit || selected.includes(id))}
        pressed={id=>selected.includes(id)}
        onSelect={id=>change(selected.includes(id) ? selected.filter(k=>k!==id) : [...selected,id])}/>
    </div>
    <div className="abi3-selection">
      <strong>Selected · {selected.length} of {buttonLimit}</strong>
      <p>Pick up to six buttons on the Base layout to compare every subset. Each result includes any sublayers that activate.</p>
      <div className="ide-actions">{selected.map(key=><button type="button" key={key} aria-label={"Remove "+key}
        onClick={()=>change(selected.filter(k=>k!==key))}>{key} ×</button>)}</div>
      <button type="button" disabled={!selected.length} onClick={()=>change([])}>Clear selection</button>
    </div>
  </div>;
}

export function Abi3InteractionExplorer({source,plate,backends,tryHolds,projectId}:Props) {
  const inputs = useMemo(()=>plateInputs(plate),[plate]);
  const search = useInteractionSearch(source,inputs);
  const [mode,setMode] = useState<"auto"|"pick">("auto");
  const [selection,setSelection] = useState<string[]>([]);
  const [limit,setLimit] = useState(6);
  const [overlaps,setOverlaps] = useState(false);
  const selected = useMemo(()=>selection.filter(k=>inputs.some(id=>id===k)),[inputs,selection]);
  const rows = useMemo(()=>selected.length ? buttonCombinations(source,selected) : [],[source,selected]);
  const shown = rows.filter(row=>!overlaps || row.overlaps.length);
  const examples = search?.examples ?? [];
  const props = {source,backends,tryHolds};
  function compare(keys:string[]) {
    setSelection(keys);
    setOverlaps(false);
    setMode("pick");
  }
  return <section className="abi3-interactions" aria-label="Explore combinations">
    <div className="controller-layout-options">
      <button type="button" aria-pressed={mode==="auto"} onClick={()=>setMode("auto")}>Suggested checks</button>
      <button type="button" aria-pressed={mode==="pick"} onClick={()=>setMode("pick")}>Choose buttons</button>
    </div>
    <p>Each row presses the buttons together from rest. Inspect a row to see why{projectId ? " or save a check" : ""}. Use Try holds for other press orders.</p>
    {mode==="pick" ? <>
      <ButtonGroup source={source} plate={plate} backends={backends} selected={selected} change={compare}/>
      {!!rows.length && <div className="ide-actions">
        <strong role="status">{shown.length} of {rows.length} combinations</strong>
        <label><input type="checkbox" checked={overlaps} onChange={event=>setOverlaps(event.target.checked)}/> Only overlaps</label>
      </div>}
      {!!rows.length && !shown.length && <p>No competing rules in these simultaneous holds.</p>}
    </> : !search ? <p role="status">Checking holds from your rules…</p> :
      <p role="status">Sampled {search.checked} holds. {examples.length ? "In each pair, the highlighted button changes which rule wins." :
        "No rule changes found in this sample. Choose buttons to check a specific group."}</p>}
    {(mode==="auto" ? examples.length>0 : shown.length>0) && <>
      <p className="abi3-interaction-legend">Stick values are (X, Y) offsets from center. Overlaps show which rule wins for the same button or stick.</p>
      <div className="scenario-table-scroll">
        <table aria-label={mode==="auto" ? "Suggested hold comparisons" : "Simultaneous button combinations"}>
          <thead><tr><th>Hold together</th><th>Game buttons</th><th>Left stick</th><th>Right stick</th><th>Overlap winners</th><th>Details</th></tr></thead>
          {mode==="auto" ? examples.slice(0,limit).map(({full,less,added,changed})=>
            <tbody key={keys(full.frame.held)}>
              <tr className="abi3-interaction-pair"><th scope="rowgroup" colSpan={6}>
                <div><strong>{changed}</strong><button type="button" onClick={()=>compare(full.frame.held)}>Compare all {2**full.frame.held.length} holds</button></div>
              </th></tr>
              <ResultRow {...props} item={less}/>
              <ResultRow {...props} item={full} added={added}/>
            </tbody>) :
            <tbody>{shown.map(item=><ResultRow {...props} key={keys(item.frame.held)} item={item}/>)}</tbody>}
        </table>
      </div>
      {mode==="auto" && examples.length>limit && <button type="button" onClick={()=>setLimit(limit+6)}>
        More comparisons · {examples.length-limit} remaining
      </button>}
    </>}
  </section>;
}
