import {createAbi3ScenarioEvaluator, type Abi3Effect, type Abi3ScenarioFrame, type Abi3Source} from "@senscope/glyph-native";
import type {NativePhysicalButton} from "@senscope/glyph-project";
import {abi3BundleEquals, abi3BundleAt, emptyAbi3Bundle} from "./abi3VisualModel";

type Button = NativePhysicalButton;
type Stick = Abi3Effect["target"];
type Selection = Abi3ScenarioFrame["selectedBundles"][number];

/** Base identifies the main holds for changes to other buttons. When inspecting
 * a sublayer, include its alternative holds, but never expand through blockers. */
export function layoutHoldMarkers(source:Abi3Source, plate:readonly Button[], selected:string) {
  const markers = new Map<Button,string>();
  const signals = new Map<string,{all:Set<Button>; possible:Set<Button>}>();
  for (const button of plate) {
    if (button === "MB1") continue;
    signals.set("original:"+button,{all:new Set([button]),possible:new Set([button])});
    const alias = source.preprocessing.remaps.find(row=>row.physical===button)?.activates ?? button;
    if (alias==="none") continue;
    const key = "preSocd:"+alias;
    const possible = signals.get(key)?.possible ?? new Set<Button>();
    possible.add(button);
    signals.set(key,{all:possible.size===1 ? possible : new Set(),possible});
  }
  for (const row of source.predicates) {
    const possible = new Set([...row.all,...row.any].flatMap(term=>[...(signals.get(term)?.possible ?? [])]));
    const all = new Set(row.all.flatMap(term=>[...(signals.get(term)?.all ?? [])]));
    if (row.any.length) for (const button of possible) {
      if (row.any.every(term=>signals.get(term)?.all.has(button))) all.add(button);
    }
    signals.set("condition:"+row.name,{all,possible});
    if (selected) {
      if (row.name===selected) for (const button of possible) markers.set(button,row.name);
      continue;
    }
    for (const group of source.groups) {
      const replacement = group.overrides.find(o=>o.predicate===row.name);
      if (!replacement || !plate.some(id=>id===group.physical)) continue;
      const previous = abi3BundleAt(source,group.physical,row.name,{inherit:true});
      if (abi3BundleEquals({...previous,modifier:null},{...replacement.bundle,modifier:null})) continue;
      for (const button of all.size ? all : possible) {
        if (button!==group.physical && !markers.has(button)) markers.set(button,row.name);
      }
    }
  }
  return markers;
}

export type InputPreviewRow = {
  partner:Button | null;
  solo?:Selection["bundle"];
  samples:string[][];
  assignments:{button:Button; before:Selection["bundle"]; after:Selection}[];
  sticks:{stick:Stick; winner:Abi3ScenarioFrame["winners"][Stick]; effect:Abi3Effect}[];
  buttons:Abi3ScenarioFrame["buttons"];
};

/** Compare winners, not coordinates. Two different modifiers can both be
 * centered in slot 5. Replaying a row must use the exact same press order. */
export function previewInputHolds(source:Abi3Source, input:Button, plate:readonly Button[], layer="", held:readonly string[]=[]) {
  const evaluator = createAbi3ScenarioEvaluator(source);
  const context = held.filter(id=>id!==input);
  const start = context.length ? [[],context] : [[]];
  const samples = [...start,[...context,input]];
  function play(steps:string[][]) {
    let frame = evaluator.step(steps[0]!);
    for (const keys of steps.slice(1)) frame = evaluator.step(keys);
    return frame;
  }
  const rest = play(start);
  const alone = play(samples);
  const rows:InputPreviewRow[] = [];
  if (layer && !alone.predicates.includes(layer)) return rows;
  for (const partner of [null,...plate]) {
    if (partner==="MB1" || partner===input || (partner && context.includes(partner))) continue;
    const other = partner ? play([...start,[...context,partner]]) : rest;
    const steps = partner ? [...samples,[...context,input,partner]] : samples;
    const frame = partner ? play(steps) : alone;
    if (layer && !frame.predicates.includes(layer)) continue;
    const assignments:InputPreviewRow["assignments"] = [];
    for (const button of partner ? [input,partner] : [input]) {
      const after = frame.selectedBundles.find(row=>row.physical===button);
      if (!after) continue;
      const before = partner ? (button===input ? alone : other).selectedBundles.find(row=>row.physical===button)?.bundle
        : abi3BundleAt(source,input,layer);
      if (before && !abi3BundleEquals(before,after.bundle)) assignments.push({button,before,after});
    }
    const sticks:InputPreviewRow["sticks"] = [];
    for (const stick of ["leftStick","rightStick"] as const) {
      const winner = frame.winners[stick];
      const changed = winner.priority!==other.winners[stick].priority &&
        (!partner || winner.priority!==alone.winners[stick].priority);
      if (!changed && !(partner && assignments.length && winner.priority!==rest.winners[stick].priority)) continue;
      const effect = source.effects.find(e=>e.target===stick && e.priority===winner.priority);
      if (effect) sticks.push({stick,winner,effect});
    }
    if (!partner || assignments.length || sticks.length) rows.push({
      partner,samples:steps,assignments,sticks,buttons:frame.buttons,
      ...(!partner && {solo:frame.selectedBundles.find(row=>row.physical===input)?.bundle ?? emptyAbi3Bundle()}),
    });
  }
  // Surface resulting modifiers before plain cancellations and fallbacks.
  const rank = (row:InputPreviewRow) => !row.partner ? 0 : row.sticks.some(({winner})=>winner.priority!==255) ? 1 : 2;
  return rows.sort((a,b)=>rank(a)-rank(b));
}
