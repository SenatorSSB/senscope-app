import { ABI3_INPUTS, type Abi3Axis, type Abi3Effect, type Abi3Point, type Abi3Source } from "@senscope/glyph-native";
import { removeUnusedParts } from "./abi3References";
import { abi3LayerName, abi3ModifierName } from "./abi3VisualModel";
import { slotNames, type Stick } from "./abi3GameplayRules";

export interface Activation {
  require?:string[];
  block?:string[];
}

export interface AxisTest {
  requireAxes?:Abi3Axis[];
  neutralAxes?:Abi3Axis[];
}

export interface StickPosition {
  output:Abi3Point;
  modifier?:string;
  ignoreX?:boolean;
  ignoreY?:boolean;
}

export interface HoldDraft extends Activation, AxisTest, StickPosition {
  holds:string[][];
  unless:string[][];
}
export interface HoldRule extends HoldDraft {
  effect:Abi3Effect;
  parts:Set<string>;
}

export function orderedEffects(source:Abi3Source,target:Stick) {
  return source.effects.filter(e=>e.target===target && e.priority!==255).sort((a,b)=>a.priority-b.priority);
}

export function positionName([x,y]:Abi3Point) {
  return slotNames[5+Math.sign(x-128)+3*Math.sign(y-128)]!;
}

export function holdOutput(source:Abi3Source,rule:HoldDraft) {
  if (rule.modifier) return abi3ModifierName(source,rule.modifier);
  const [x,y] = rule.output;
  return positionName(rule.output)+(x===128 && y===128 ? "" : " ("+(x-128)+", "+(y-128)+")");
}
export function holdText(rule:Pick<HoldDraft,"holds"|"unless"> & Activation & AxisTest) {
  const format=(holds:string[][])=>holds.map(keys=>keys.join(" + ")).join(" or ");
  const parts = [format(rule.holds), ...(rule.require ?? []).map(abi3LayerName)].filter(Boolean);
  const blocks = [format(rule.unless), ...(rule.block ?? []).map(abi3LayerName)].filter(Boolean);
  return [parts.join(" and "), blocks.length ? "unless "+blocks.join(" or ") : "",
    ...(rule.requireAxes ?? []).map(axis=>axisName(axis)+" held"),
    ...(rule.neutralAxes ?? []).map(axis=>axisName(axis)+" centered")].filter(Boolean).join(" · ");
}

export const axisName=(axis:Abi3Axis)=>(axis.startsWith("ls")?"Left":"Right")+" stick "+(axis.endsWith("Horizontal")?"horizontal":"vertical");

const physical = (key:string)=>"original:"+key;
const signal = (name:string)=>"condition:"+name;
const validKey = (key:string)=>key!=="MB1" && ABI3_INPUTS.includes(key);
const signature = (keys:string[])=>keys.slice().sort().join("+");

// Private predicates keep paired outputs and reusable conditions associated in
// the project without changing the native format. Unmarked rules stay independent.
const linked = /^HoldPart_(Pair|Link|Lookup)_\d+$/;
const helper = /^HoldPart_(?:(?:Pair|Link|Lookup)_)?\d+$/;

export function readActivation(source:Abi3Source,when:string) {
  const name=when.slice(10);
  const row=when.startsWith("condition:") && linked.test(name) && source.predicates.find(p=>p.name===name);
  if (!row || row.any.length>1 || ![...row.all,...row.none].every(s=>s.startsWith("condition:")))
    return {when,require:[],block:[],pair:false};
  const pair=name.startsWith("HoldPart_Pair_");
  const require=row.all.map(s=>s.slice(10));
  const gate=row.any[0] ?? "true";
  // Earlier linked pairs used a single named condition in "any". Keep it
  // live if an exception is edited, even when it currently names just one key.
  const named=pair && gate.startsWith("condition:") && !helper.test(gate.slice(10));
  if (named && !require.includes(gate.slice(10))) require.push(gate.slice(10));
  return {when:named?"true":gate,require,block:row.none.map(s=>s.slice(10)),pair,part:name};
}

export function linkActivation(next:Abi3Source,when:string,draft:Activation,pair=false,lookup=false) {
  const {require=[],block=[]}=draft;
  if (!pair && !lookup && !require.length && !block.length) return when;
  const names=new Set(next.predicates.map(p=>p.name));
  const terms=[...require,...block];
  if (terms.some(name=>!names.has(name))) throw new Error("Choose a condition from this profile.");
  if (new Set(terms).size!==terms.length) throw new Error("Choose each condition once.");
  if (require.length>2 || block.length>9) throw new Error("Combine additional requirements in Rules & conditions.");
  const prefix=pair?"HoldPart_Pair_":lookup?"HoldPart_Lookup_":"HoldPart_Link_";
  let index=1;
  while (names.has(prefix+index)) index++;
  const name=prefix+index;
  next.predicates.push({name,all:require.map(signal),any:when==="true"?[]:[when],none:block.map(signal)});
  return signal(name);
}

function pairActivation(next:Abi3Source,when:string) {
  const gate=readActivation(next,when);
  if (gate.part) return linkActivation(next,gate.when,gate,true);
  if (when.startsWith("condition:") && !helper.test(when.slice(10)))
    return linkActivation(next,"true",{require:[when.slice(10)]},true);
  return linkActivation(next,when,{},true);
}

// Read physical holds, including nested groups after firmware readback. Decline
// other predicates rather than treating remapped, negative or gated terms as keys.
// Bound expression expansion for shared, deeply nested imported condition graphs.
export function readHoldRule(source:Abi3Source,effect:Abi3Effect,includeConditional=false):HoldRule|undefined {
  const points=source.assets[effect.asset];
  if (!points || effect.priority===255 || effect.modifiers.length || effect.excludeModifiers?.length ||
      (!includeConditional && (effect.requireAxes?.length || effect.neutralAxes?.length)) || effect.skipWhenDpadBypass ||
      (effect.target==="leftStick" && effect.when===source.gates.dpad && points.length===1 && points[0]!.every(n=>n===128))) return;
  const left=effect.target==="leftStick";
  if (points.length===1 ? effect.xSource!=="neutralX" || effect.ySource!=="neutralY" :
      (effect.xSource!=="neutralX" && effect.xSource!==(left?"lsX":"rsX")) ||
      (effect.ySource!=="neutralY" && effect.ySource!==(left?"lsY":"rsY"))) return;
  const bySignal=new Map(source.predicates.map(p=>[signal(p.name),p]));
  const parts=new Set<string>();
  const gate=readActivation(source,effect.when);
  if (gate.part?.startsWith("HoldPart_Lookup_")) return;
  if (gate.part) parts.add(gate.part);
  const root=bySignal.get(gate.when);
  let budget=1024;
  function expand(term:string,top=false):string[][]|undefined {
    if (--budget<0) return;
    if (term.startsWith("original:") && validKey(term.slice(9))) return [[term.slice(9)]];
    const row=bySignal.get(term);
    if (!row || (!top && row.none.length) || (!row.all.length && !row.any.length)) return;
    parts.add(row.name);
    let groups:string[][]=row.any.length ? [] : [[]];
    for (const alternate of row.any) {
      const options=expand(alternate);
      if (!options || groups.length+options.length>96) return;
      groups.push(...options);
    }
    for (const required of row.all.slice().reverse()) {
      const matches=expand(required);
      if (!matches || matches.length*groups.length>96) return;
      groups=groups.flatMap(group=>matches.map(keys=>[...new Set([...keys,...group])]));
    }
    return groups;
  }
  const require=gate.require.slice();
  const block=gate.block.slice();
  const onlyNamed=require.length && (gate.when==="true" || (root && !root.all.length && !root.any.length));
  if (onlyNamed && root) parts.add(root.name);
  // A shared named trigger stays a reference even on the first edit. Expanding
  // its buttons here would detach both sticks when linking and adding a blocker
  // in the same save. Private groups remain editable as ordinary hold buttons.
  const sharedName = includeConditional && !gate.part && root && !helper.test(root.name) &&
    source.effects.some(other => other !== effect && other.when === effect.when);
  const holds=onlyNamed ? [] : sharedName ? undefined : expand(gate.when,true);
  const unless:string[][]=[];
  if (!holds) {
    // A named condition can include remaps and exclusions. Keep its identity.
    if (!includeConditional || !root || root.name.startsWith("HoldPart_")) return;
    require.push(root.name);
  } else for (const term of root?.none ?? []) {
    const named=bySignal.get(term);
    if (includeConditional && named && !named.name.startsWith("HoldPart_")) block.push(named.name);
    else {
      const blocked=expand(term);
      if (!blocked || blocked.length+unless.length>96) return;
      unless.push(...blocked);
    }
  }
  const unique=(sets:string[][])=>[...new Map(sets.map(keys=>[signature(keys),keys])).values()];
  return {effect,parts,holds:unique(holds ?? []),unless:unique(unless),
    ...(require.length ? {require}:{}),...(block.length ? {block}:{}),
    ...(effect.requireAxes?.length ? {requireAxes:effect.requireAxes}:{}),
    ...(effect.neutralAxes?.length ? {neutralAxes:effect.neutralAxes}:{}),
    ...(points.length===9 && effect.xSource==="neutralX" ? {ignoreX:true}:{}),
    ...(points.length===9 && effect.ySource==="neutralY" ? {ignoreY:true}:{}),
    output:points.length===9 ? [128,128] : points[0]!,
    ...(points.length===9 || effect.asset.startsWith("Map_") ? {modifier:effect.asset} : {})};
}

function compileHolds(source:Abi3Source,holds:string[][],unless:string[][]) {
  let index=1;
  const names=new Set(source.predicates.map(p=>p.name));
  function predicate(all:string[],any:string[],none:string[]=[]) {
    while (names.has("HoldPart_"+index)) index++;
    const name="HoldPart_"+index++;
    source.predicates.push({name,all,any,none});
    return signal(name);
  }
  function together(keys:string[]) {
    const terms=keys.map(physical);
    while (terms.length>1) terms.unshift(predicate(terms.splice(0,2),[]));
    return terms[0]!;
  }
  function alternatives(sets:string[][],limit:number) {
    const terms=sets.map(together);
    while (terms.length>limit) terms.push(predicate([],terms.splice(0,4)));
    return terms;
  }
  const any=alternatives(holds,4);
  if (!any.length && !unless.length) return "true";
  const none=alternatives(unless,9);
  return any.length===1 && !none.length && any[0]!==source.gates.dpad ? any[0]! : predicate([],any,none);
}

function releaseParts(next:Abi3Source,rule:HoldRule) {
  // A named condition or a coordinate can be reused by an unrelated feature.
  removeUnusedParts(next,new Set([...rule.parts].filter(name=>helper.test(name))));
  const id=rule.effect.asset;
  if (/^Position_\d+$/.test(id) && !next.effects.some(e=>e.asset===id)) delete next.assets[id];
}


/** Only offer a link when one eligible output per stick shares the exact
 * activation. Shared signals in imported projects do not imply shared edits. */
export function matchingHoldRule(source:Abi3Source,rule:HoldRule) {
  const {effect}=rule;
  const matches=source.effects.filter(e=>e.when===effect.when);
  const partner=matches.length===2 && matches.find(e=>e.target!==effect.target);
  const tests=(e:Abi3Effect)=>JSON.stringify([e.requireAxes?.slice().sort() ?? [],e.neutralAxes?.slice().sort() ?? []]);
  if (!partner || tests(effect)!==tests(partner)) return;
  return readHoldRule(source,partner,true);
}

export function pairedHoldRule(source:Abi3Source,rule:HoldRule) {
  return readActivation(source,rule.effect.when).pair ? matchingHoldRule(source,rule) : undefined;
}

/** One button uses one named fixed design through a linked pair of effects.
 * Check the actual trigger and both outputs before describing them together. */
export function linkedFixedModifier(source:Abi3Source,effect:Abi3Effect) {
  if (source.assets[effect.asset]?.length!==1 || !effect.asset.startsWith("Map_")) return;
  const rule=readHoldRule(source,effect);
  if (!rule || rule.holds.length!==1 || rule.holds[0]?.length!==1 ||
      rule.unless.length || rule.require?.length || rule.block?.length) return;
  const partner=pairedHoldRule(source,rule);
  if (!partner || partner.effect.asset!==effect.asset) return;
  return {button:rule.holds[0][0]!,name:abi3ModifierName(source,effect.asset),effect,partner:partner.effect};
}

export function removeHoldRule(source:Abi3Source,rule:HoldRule) {
  if (!source.effects.includes(rule.effect)) throw new Error("Select the rule again before removing it.");
  const partner=pairedHoldRule(source,rule);
  const next=structuredClone(source);
  next.effects=next.effects.filter((_,i)=>source.effects[i]!==rule.effect && source.effects[i]!==partner?.effect);
  releaseParts(next,rule);
  if (partner) releaseParts(next,partner);
  return next;
}

/** Insert into the whole stick order. Keep sparse imported priorities where possible. */
export function insertStickEffect(next:Abi3Source,effect:Abi3Effect,index:number) {
  const order=orderedEffects(next,effect.target);
  if (index<0 || index>order.length || order.length>=255) throw new Error("Choose an available position in the stick order.");
  const priority=(order[index-1]?.priority ?? -1)+1;
  // Shift only a contiguous run of occupied priorities. At the top of the
  // byte range make room on the other side without moving the fallback.
  const used=new Set(order.map(row=>row.priority));
  let free=priority;
  while (free<255 && used.has(free)) free++;
  if (free===255) {
    free=priority-1;
    while (used.has(free)) free--;
    effect.priority=priority-1;
  } else effect.priority=priority;
  next.effects=next.effects.map(row=>{
    if (row.target!==effect.target || row.priority===255) return row;
    if (row.priority>=priority && row.priority<free) return {...row,priority:row.priority+1};
    if (row.priority<priority && row.priority>free) return {...row,priority:row.priority-1};
    return row;
  });
  next.effects.push(effect);
}

export function writeHoldRule(source:Abi3Source,target:Stick,draft:HoldDraft,previous?:HoldRule,
  first:boolean|number=true,second?:{position:StickPosition;at:number;linkExisting?:boolean}) {
  const {holds,unless}=draft;
  if (previous && (!source.effects.includes(previous.effect) || previous.effect.target!==target))
    throw new Error("Select the rule again before editing it.");
  if ((!holds.length && !draft.require?.length) || [...holds,...unless].some(keys=>!keys.length || keys.some(k=>!validKey(k)) || new Set(keys).size!==keys.length))
    throw new Error("Choose buttons or a condition for each hold.");
  for (const groups of [holds,unless]) {
    if (groups.length>96) throw new Error("Use at most 96 alternatives in one rule.");
    if (new Set(groups.map(signature)).size!==groups.length) throw new Error("Each alternative must use a different combination.");
  }
  if (holds.some(keys=>unless.some(block=>block.every(k=>keys.includes(k)))))
    throw new Error("An exception cancels an entire hold. Change those buttons.");
  if (draft.requireAxes?.some(axis=>draft.neutralAxes?.includes(axis))) throw new Error("Each axis can have only one requirement.");
  const linkedPartner=previous && pairedHoldRule(source,previous);
  const partner=previous && second?.linkExisting ? matchingHoldRule(source,previous) : linkedPartner;
  if (second?.linkExisting && !partner) throw new Error("Open the rule again to link the matching output.");
  const activation=(row:HoldDraft)=>JSON.stringify([row.holds,row.unless,row.require ?? [],row.block ?? []]);
  const unchangedTrigger=previous && activation(previous)===activation(draft);
  const sameHolds=unchangedTrigger && !!second===!!linkedPartner;
  const axes=(row:HoldDraft)=>JSON.stringify([row.requireAxes ?? [],row.neutralAxes ?? []]);
  const sameOutput=(position:StickPosition,prior:HoldRule)=>position.modifier===prior.modifier &&
    (position.modifier ? !!position.ignoreX===!!prior.ignoreX && !!position.ignoreY===!!prior.ignoreY :
      prior.output.every((n,i)=>n===position.output[i]));
  const unchangedPosition=(rule:HoldRule,index:boolean|number)=>typeof index==="boolean" ||
    orderedEffects(source,rule.effect.target).indexOf(rule.effect)===index;
  if (sameHolds && axes(previous)===axes(draft) && sameOutput(draft,previous) && unchangedPosition(previous,first)
      && (!second || (partner && sameOutput(second.position,partner) && unchangedPosition(partner,second.at)))) {
    return {source,priority:previous.effect.priority};
  }
  const next=structuredClone(source);
  // Linking an existing pair must not flatten a shared named condition into a
  // copy of the buttons it happens to contain today.
  const when=unchangedTrigger && !linkedPartner && second ? pairActivation(next,previous.effect.when) :
    sameHolds && previous.effect.when!==source.gates.dpad ? previous.effect.when :
      linkActivation(next,compileHolds(next,holds,unless),draft,!!second);
  next.effects=next.effects.filter((_,i)=>source.effects[i]!==previous?.effect && source.effects[i]!==partner?.effect);
  function put(stick:Stick,position:StickPosition,order:boolean|number,prior?:HoldRule) {
    const {output,modifier}=position;
    const directional=modifier && source.assets[modifier]?.length===9;
    if (modifier ? !directional && source.assets[modifier]?.length!==1 : !output.every(n=>Number.isInteger(n) && n>=0 && n<=255))
      throw new Error(modifier?"Choose an available modifier.":"Use whole offsets from −128 to +127.");
    let asset=modifier ?? prior?.effect.asset;
    if (!modifier && !(prior && sameOutput(position,prior))) {
      // Only replace an unshared, editor-created fixed point in place.
      if (!asset || !/^Position_\d+$/.test(asset) || prior?.modifier ||
          source.effects.some(e=>e!==prior?.effect && e.asset===asset)) {
        let number=1;
        while (Object.hasOwn(next.assets,"Position_"+number)) number++;
        asset="Position_"+number;
      }
      next.assets[asset]=[[output[0],output[1]]];
    }
    const effect:Abi3Effect={target:stick,priority:prior?.effect.priority ?? 0,asset:asset!,when,modifiers:[],
      ...(draft.requireAxes?.length ? {requireAxes:draft.requireAxes}:{}),
      ...(draft.neutralAxes?.length ? {neutralAxes:draft.neutralAxes}:{}),
      xSource:directional && !position.ignoreX ? stick==="leftStick"?"lsX":"rsX" : "neutralX",
      ySource:directional && !position.ignoreY ? stick==="leftStick"?"lsY":"rsY" : "neutralY"};
    if (prior && unchangedPosition(prior,order)) next.effects.push(effect);
    else {
      const current=orderedEffects(next,stick);
      const at=typeof order==="number" ? order : order ? current.findIndex(e=>readHoldRule(next,e)) : -1;
      insertStickEffect(next,effect,at<0?current.length:at);
    }
    return effect.priority;
  }
  const priority=put(target,draft,first,previous);
  if (second) put(target==="leftStick"?"rightStick":"leftStick",second.position,second.at,partner);
  if (previous) releaseParts(next,previous);
  if (partner) releaseParts(next,partner);
  return {source:next,priority};
}
