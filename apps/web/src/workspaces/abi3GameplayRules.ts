import { ABI3_INPUTS, type Abi3Direction, type Abi3Effect, type Abi3Point, type Abi3Source } from "@senscope/glyph-native";
import { abi3LayerName, abi3BundleAt, assignAbi3CoordinateRole, createAbi3Layer, editAbi3LayerHold, newAbi3AssetSymbol, setAbi3VisualBundle } from "./abi3VisualModel";

export type Stick = Abi3Effect["target"];
export const arrows = ["", "↙", "↓", "↘", "←", "•", "→", "↖", "↑", "↗"];
export const slotNames = ["", "Down-left", "Down", "Down-right", "Left", "Center", "Right", "Up-left", "Up", "Up-right"];
export const slotOrder = [7,8,9,4,5,6,1,2,3];
export const stickName = (stick:Stick) => stick==="leftStick" ? "Left stick" : "Right stick";

export function directionsFor(stick:Stick,slot:number):Abi3Direction[] {
  const horizontal = ["Left","","Right"][(slot-1)%3];
  const vertical = ["Down","","Up"][Math.floor((slot-1)/3)];
  return [horizontal,vertical].filter(Boolean).map(axis=>(stick+axis) as Abi3Direction);
}

export function buttonSlot(source:Abi3Source,key:string,stick:Stick) {
  const directions = abi3BundleAt(source,key,"").directions.filter(direction=>direction.startsWith(stick));
  return slotOrder.find(slot=>{
    const expected = directionsFor(stick,slot);
    return expected.length===directions.length && expected.every(direction=>directions.includes(direction));
  }) ?? 5;
}

// Suggest a specific physical hold only when the base assignments can supply it.
// Every selected key and blocker stays visible and editable for layouts with aliases.
export function directionHold(source:Abi3Source,stick:Stick,slot:number,available:readonly string[]) {
  const directions = directionsFor(stick,slot);
  const candidates = source.groups.filter(group => available.includes(group.physical) && group.physical!=="MB1");
  const buttons = new Set<string>();
  for (const direction of directions) {
    const choices = candidates.filter(group=>group.base.directions.includes(direction) &&
      group.base.directions.every(d=>directions.includes(d)));
    const best = choices.find(group=>!group.base.digital.length && !group.base.modifier) ?? choices[0];
    if (!best) return undefined;
    buttons.add(best.physical);
  }
  const opposite = directionsFor(stick,10-slot);
  const blockedBy = candidates.filter(group=>group.base.directions.some(d=>opposite.includes(d))).map(group=>group.physical);
  return {buttons:[...buttons],blockedBy};
}

export type ExceptionDraft = {
  target:Stick;
  button:string;
  holds:string[];
  blockers:string[];
  action:"coordinate"|"direction"|"modifier";
  slot:number;
  output:Abi3Point;
  asset:string;
  name:string;
};

export function defaultPoints(source:Abi3Source,target:Stick) {
  const base = source.effects.find(effect=>effect.target===target && effect.priority===255)!;
  const points = source.assets[base.asset]!;
  return slotOrder.slice().sort((a,b)=>a-b).map(slot => {
    const x = base.xSource === "neutralX" ? 0 : (slot-1)%3-1;
    const y = base.ySource === "neutralY" ? 0 : Math.floor((slot-1)/3)-1;
    return points.length===1 ? points[0]! : points[4+3*y+x]!;
  });
}

export function defaultExceptionName(button:string, holds:readonly string[]) {
  // Native input IDs are ASCII. Leave room for the encoded layout prefix.
  const label = button+" with "+holds.join("+");
  return label.length <= 35 ? label : button+" with "+holds.length+" buttons";
}

export function buildException(source:Abi3Source,draft:ExceptionDraft) {
  const {button,holds,blockers,target,action,slot,output} = draft;
  if (!ABI3_INPUTS.includes(button) || button==="MB1") throw new Error("Choose the button to change on the layout.");
  if (!holds.length) throw new Error("Choose the buttons to hold together.");
  if (holds.includes(button) || blockers.includes(button)) throw new Error("Choose a different button to change.");
  const base = abi3BundleAt(source,button,"");
  const inputSlot = buttonSlot(source,button,target);
  if (action==="coordinate" && inputSlot===5) throw new Error("Choose a button that already presses a direction on this stick, or assign a direction first.");
  if (action==="coordinate" && !output.every(n=>Number.isInteger(n) && n>=0 && n<=255)) throw new Error("Use whole offsets from −128 to +127.");
  const name = draft.name.trim() || defaultExceptionName(button,holds);
  if (source.predicates.some(row=>abi3LayerName(row.name)===name))
    throw new Error("That name is in use. Edit the existing sublayer or give this one a different name.");
  const created = createAbi3Layer(source,name,"");
  let next = editAbi3LayerHold(created.source,created.layer,{parent:"",buttons:holds,blockedBy:blockers});
  const bundle = structuredClone(base);
  if (action==="direction") {
    bundle.directions = [...base.directions.filter(d=>!d.startsWith(target)),...directionsFor(target,slot)];
  } else {
    let asset = draft.asset;
    if (action==="coordinate") {
      const points = defaultPoints(source,target);
      points[inputSlot-1] = output;
      asset = newAbi3AssetSymbol(name,Object.keys(next.assets));
      next.assets[asset]=points;
    }
    if (!asset) throw new Error("Choose a modifier for this button.");
    const assigned = assignAbi3CoordinateRole(next,asset,target);
    next = assigned.source;
    bundle.modifier = assigned.role;
  }
  return {source:setAbi3VisualBundle(next,button,created.layer,bundle),layer:created.layer};
}
