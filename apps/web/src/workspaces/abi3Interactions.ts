import {
  ABI3_DIRECTIONS, ABI3_AXES, ABI3_STICKS, createAbi3ScenarioEvaluator,
  type Abi3ScenarioFrame, type Abi3Source,
} from "@senscope/glyph-native";
import { effectBlock } from "./abi3Trace";
import { abi3ConditionLabel } from "./abi3InputRules";
import { abi3ModifierName } from "./abi3VisualModel";
import { stickName } from "./abi3GameplayRules";

export const buttonLimit = 6;
const sampleLimit = 640;

function overlap(source:Abi3Source, frame:Abi3ScenarioFrame) {
  const crowded = [];
  for (const {physical, predicate} of frame.selectedBundles) {
    if (!predicate) continue;
    const group = source.groups.find(g=>g.physical===physical)!;
    if (group.overrides.some(o=>o.predicate!==predicate && frame.predicates.includes(o.predicate))) {
      crowded.push(physical+" · "+abi3ConditionLabel(source,predicate));
    }
  }
  for (const stick of ABI3_STICKS) {
    const winner = frame.winners[stick];
    if (winner.priority !== 255 && source.effects.some(effect =>
      effect.target===stick && effect.priority!==255 && effect.priority!==winner.priority &&
      !effectBlock(source,frame,effect))) {
      crowded.push(stickName(stick)+" · "+abi3ModifierName(source,winner.asset));
    }
  }
  return crowded;
}

// Always start at rest. In particular a pair pressed together can have a different
// winner under second-input priority from the same pair pressed one at a time.
function reader(source:Abi3Source) {
  const evaluator = createAbi3ScenarioEvaluator(source);
  return (held:string[]) => {
    evaluator.step([]);
    const frame = evaluator.step(held);
    return {frame, overlaps:overlap(source,frame)};
  };
}

export type Combination = ReturnType<ReturnType<typeof reader>>;

export function buttonCombinations(source:Abi3Source, buttons:readonly string[]) {
  if (buttons.length>buttonLimit || buttons.includes("MB1") || new Set(buttons).size!==buttons.length)
    throw new Error("Select up to six different gameplay buttons.");
  const read = reader(source);
  return Array.from({length:2**buttons.length}, (_,mask)=>
    read(buttons.filter((_,index)=>mask & (1<<index))))
    .sort((a,b)=>a.frame.held.length-b.frame.held.length);
}

const union = (a:string[], b:string[]) => [...new Set([...a,...b])];
const combine = (sets:string[][][]) => sets.reduce<string[][]>((left,right)=>
  left.flatMap(a=>right.map(b=>union(a,b))).filter(keys=>keys.length<=buttonLimit).slice(0,4),[[]]);

// Short, bounded examples only. Include blockers as possible additions and use
// physical sources of remapped signals. The evaluator decides whether any given
// candidate actually changes an assignment or output.
function candidates(source:Abi3Source, plate:readonly string[]) {
  const inputs = plate.filter(id=>id!=="MB1");
  const signals = new Map<string,string[][]>([["true",[[]]]]);
  for (const key of inputs) {
    signals.set("original:"+key,[[key]]);
    const logical = source.preprocessing.remaps.find(r=>r.physical===key)?.activates ?? key;
    if (logical!=="none") {
      const term = "preSocd:"+logical;
      signals.set(term,[...signals.get(term) ?? [],[key]]);
    }
  }
  const examples = (signal:string)=>signals.get(signal) ?? [];
  const layers:string[][] = [];
  for (const row of source.predicates) {
    const all = row.all.map(examples);
    if (row.any.length) all.push(row.any.flatMap(examples));
    const holds = combine(all);
    signals.set("condition:"+row.name,holds);
    for (const blocker of row.none) layers.push(...combine([holds,examples(blocker)]));
  }

  const roles = new Map<string,string[][]>();
  const axes = new Map<string,string[][]>();
  const forward = new Map<string,string>();
  const add = (bank:Map<string,string[][]>, key:string, holds:string[][]) =>
    bank.set(key,[...bank.get(key) ?? [],...holds].sort((a,b)=>a.length-b.length).slice(0,4));
  for (const group of source.groups) {
    if (!inputs.includes(group.physical)) continue;
    const others:string[][] = [];
    for (const assignment of [{bundle:group.base,predicate:""}, ...group.overrides]) {
      const {bundle,predicate} = assignment;
      const holds = combine([[[group.physical]],predicate ? examples("condition:"+predicate) : [[]]]);
      if (predicate) {
        layers.push(...holds);
        for (const other of others) layers.push(...combine([[other],holds]));
        if (holds[0]) others.push(holds[0]);
      }
      if (bundle.modifier) add(roles,bundle.modifier,holds);
      for (const direction of bundle.directions) {
        add(axes,ABI3_AXES[Math.floor(ABI3_DIRECTIONS.indexOf(direction)/2)]!,holds);
        if (!predicate && direction.endsWith("Right")) forward.set(direction,group.physical);
      }
    }
  }

  const seeds = new Map<string,string[]>();
  function offer(keys:string[]) {
    if (keys.length<2 || keys.length>buttonLimit || seeds.size>=sampleLimit) return;
    seeds.set([...keys].sort().join(","),keys);
  }
  const rules = source.effects.filter(e=>e.priority!==255).map(effect=>{
    const holds = combine([examples(effect.when), ...effect.modifiers.map(role=>roles.get(role) ?? []),
      ...(effect.requireAxes ?? []).map(axis=>axes.get(axis) ?? [])]);
    holds.forEach(offer);
    return {effect,holds};
  });
  layers.forEach(offer);
  // Cross two rules on the same stick, even if they explicitly exclude each
  // other. A direction often reveals a priority change hidden at center.
  for (let distance=1; distance<rules.length && seeds.size<sampleLimit; distance++) {
    for (let i=0; i+distance<rules.length; i++) {
      const a = rules[i]!, b = rules[i+distance]!;
      if (a.effect.target!==b.effect.target || !a.holds[0] || !b.holds[0]) continue;
      const both = union(a.holds[0],b.holds[0]);
      offer(both);
      if (a.effect.modifiers.length || b.effect.modifiers.length) {
        const axis = a.effect.target==="leftStick" ? "lsHorizontal" : "rsHorizontal";
        const key = forward.get(a.effect.target+"Right");
        const direction = key ? [key] : axes.get(axis)?.[0];
        if (direction) offer(union(both,direction));
      }
    }
  }
  return [...seeds.values()];
}

export interface Comparison {
  full:Combination;
  less:Combination;
  added:string;
  changed:string;
  score:number;
}

function changes(source:Abi3Source,full:Combination, less:Combination) {
  const current = full.frame;
  const prior = less.frame;
  const affected:string[] = [];
  for (const item of prior.selectedBundles) {
    if (current.selectedBundles.find(row=>row.physical===item.physical)?.predicate!==item.predicate) {
      affected.push(item.physical+" assignment");
    }
  }
  const layers = affected.length>0;
  let changedStick = false;
  let blocked = false;
  for (const stick of ABI3_STICKS) {
    const after = current.winners[stick];
    const before = prior.winners[stick];
    if (before.priority===after.priority) continue;
    if (before.priority===255 && !layers && !full.overlaps.length && after.modifiers.length<=1 &&
        current.activeRoles.length<2 && !after.when.startsWith("condition:")) continue;
    const previous = source.effects.find(e=>e.target===stick && e.priority===before.priority);
    if (previous?.excludeModifiers?.length && effectBlock(source,current,previous)==="excluded") {
      affected.push(stickName(stick)+" · "+abi3ModifierName(source,before.asset)+" blocked");
      blocked = true;
    } else affected.push(stickName(stick)+" rule");
    changedStick ||= after.raw.some((v,i)=>v!==before.raw[i]);
  }
  if (!affected.length) return;
  const added = current.held.find(key=>!prior.held.includes(key))!;
  const score = (changedStick ? 6 : 0) + (layers ? 3 : 0) + (full.overlaps.length ? 4 : 0)
    + (current.activeRoles.length>=2 ? 5 : 0) + (blocked ? 6 : 0) - current.held.length/10;
  return {full,less,added,changed:affected.join(", "),score};
}

// Yield between candidates so large profiles can be explored without locking
// the controller or making a pending search outlive its profile.
export function* findInteractions(source:Abi3Source,plate:readonly string[]) {
  const cache = new Map<string,Combination>();
  const read = reader(source);
  function get(keys:string[]) {
    const id = [...keys].sort().join(",");
    if (!cache.has(id)) cache.set(id,read(keys));
    return cache.get(id)!;
  }
  const found = new Map<string,Comparison>();
  for (const held of candidates(source,plate)) {
    const full = get(held);
    for (const key of held) {
      const change = changes(source,full,get(held.filter(k=>k!==key)));
      if (!change) continue;
      const summary = (row:Combination) => ABI3_STICKS.map(stick=>row.frame.winners[stick].priority).join("/");
      const id = [change.changed,summary(change.full),summary(change.less),change.added].join(":");
      if (change.score > (found.get(id)?.score ?? -Infinity)) found.set(id,change);
    }
    yield;
  }
  const sorted = [...found.values()].sort((a,b)=>b.score-a.score);
  // Keep the first page varied even on profiles with hundreds of interactions.
  const seen = new Set<string>();
  const changeTypes = new Set<string>();
  const examples:Comparison[] = [], more:Comparison[] = [];
  for (const item of sorted) {
    const key = item.full.frame.held.join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    (changeTypes.has(item.changed) ? more : examples).push(item);
    changeTypes.add(item.changed);
  }
  return {checked:cache.size,examples:[...examples,...more].slice(0,24)};
}
