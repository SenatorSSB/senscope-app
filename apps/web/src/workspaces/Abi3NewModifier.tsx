import { useState } from "react";
import type { Abi3Point, Abi3Source } from "@senscope/glyph-native";
import { nextModifierLabel } from "../profile";
import { VisibleChoices } from "./VisibleChoices";
import { abi3ModifierName, newAbi3AssetSymbol } from "./abi3VisualModel";
import { defaultPoints, slotOrder, arrows, type Stick } from "./abi3GameplayRules";
import "./abi3AssignmentControls.css";

type Kind = "directions" | "fixed" | "center";
type Offsets = [string,string];
export function Abi3NewModifier({source, target, create, directionalOnly, label = "New modifier", submit = "Create and use", initial, editing}: {
  source:Abi3Source; target:Stick; label?:string; submit?:string; directionalOnly?:boolean;
  create:(next:Abi3Source,asset:string)=>boolean;
  initial?:{asset:string;points:Abi3Point[]};
  editing?:(active:boolean)=>void;
}) {
  const [open, setOpen] = useState(false);
  const names = Object.keys(source.assets).map(id => abi3ModifierName(source,id));
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind>("directions");
  const [rows, setRows] = useState<Offsets[]>([]);
  const [fixed, setFixed] = useState<Offsets>(["0","0"]);
  const [error,setError] = useState("");
  function show(value:boolean) {
    setOpen(value);
    editing?.(value);
  }
  if (!open) return <button type="button" onClick={()=>{
    const directional = initial?.points.length===9;
    const fixed = initial?.points.length===1 && !directionalOnly ? initial.points[0] : undefined;
    setName(initial ? abi3ModifierName(source,initial.asset) : nextModifierLabel(names));
    setKind(fixed ? "fixed" : "directions");
    setRows((directional ? initial.points : defaultPoints(source,target)).map(([x,y])=>[String(x-128),String(y-128)]));
    setFixed(fixed ? [String(fixed[0]-128),String(fixed[1]-128)] : ["0","0"]);
    setError("");
    show(true);
  }}>{label}</button>;
  function save() {
    try {
      if (names.includes(name.trim())) throw new Error("Choose a different name. This modifier already exists.");
      const asset = newAbi3AssetSymbol(name,Object.keys(source.assets));
      const points:Abi3Point[] = (kind === "directions" ? rows : kind === "fixed" ? [fixed] : [["0","0"]]).map(pair=>{
        if (!pair.every(v=>v.trim() && Number.isInteger(Number(v)) && Number(v)>=-128 && Number(v)<=127))
          throw new Error("Enter whole offsets between −128 and +127.");
        return [Number(pair[0])+128, Number(pair[1])+128];
      });
      if (create({...source,assets:{...source.assets,[asset]:points}},asset)) show(false);
    } catch (e) {setError(e instanceof Error ? e.message : String(e));}
  }
  return <section className="abi3-quick-design" aria-label="Create a modifier">
    <label>Modifier name<input autoFocus maxLength={40} value={name} onChange={e=>setName(e.target.value)}/></label>
    {!directionalOnly && <VisibleChoices label="Stick output" value={kind} onChange={setKind}
      options={[["directions","By direction"],["fixed","Fixed point"],["center","Always center"]]}/>}
    <small>{kind === "center" ? "Outputs X 0, Y 0 for every direction, including neutral." : kind === "fixed"
      ? "Use the same offset for every direction, including neutral." :
      initial?.points.length===9 ? "Edit the copied offsets or refine them later in Design." :
      "Starts with the base stick. Edit any offset here or refine it later in Design."}</small>
    {kind !== "center" && <div className="abi3-coordinate-grid">
      <strong>Input</strong><strong>X offset</strong><strong>Y offset</strong>
      {(kind === "fixed" ? [5] : slotOrder).map(n=><div key={n}>
        <span>{kind === "fixed" ? "All" : n+" "+arrows[n]}</span>
        {["X","Y"].map((axis,i)=><input key={axis} aria-label={axis+" offset for "+(kind === "fixed" ? "all directions" : "direction "+n)}
          type="number" min="-128" max="127" value={(kind === "fixed" ? fixed : rows[n-1]!)[i]}
          onChange={event=>{
            const next:Offsets = [...(kind === "fixed" ? fixed : rows[n-1]!)];
            next[i] = event.target.value;
            if (kind === "fixed") setFixed(next);
            else setRows(rows.map((row,index)=>index===n-1 ? next : row));
          }}/>)}
      </div>)}
    </div>}
    {error && <p role="alert">{error}</p>}
    <div className="ide-actions"><button type="button" className="ide-primary" onClick={save}>{submit}</button>
      <button type="button" onClick={()=>show(false)}>Cancel</button></div>
  </section>;
}
