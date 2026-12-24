import { describe,expect,it } from "vitest";
import { ABI3_INPUTS, evaluateAbi3Scenario } from "@senscope/glyph-native";
import { blankAbi3Source } from "@senscope/glyph-project";
import { buttonCombinations, findInteractions } from "./abi3Interactions";
import { emptyAbi3Bundle } from "./abi3VisualModel";

function search(source:ReturnType<typeof blankAbi3Source>,inputs:readonly string[]=ABI3_INPUTS) {
  const work = findInteractions(source,inputs);
  let sample = work.next();
  while (!sample.done) sample = work.next();
  return sample.value;
}

function sourceWithModifiers() {
  const source = blankAbi3Source();
  source.modifiers=["Mode","X1"];
  for (const [index,role] of source.modifiers.entries()) {
    source.groups.push({physical:"RF"+(index+1),base:{...emptyAbi3Bundle(),modifier:role},overrides:[]});
    source.assets[role]=[[128+index,130]];
    source.effects.push({target:"leftStick",asset:role,modifiers:[role],priority:index,
      when:"true",xSource:"neutralX",ySource:"neutralY"});
  }
  return source;
}

describe("Exploring simultaneous holds",()=>{
  it("uses fresh SOCD history, includes all 64 subsets and excludes the menu",()=>{
    const source=blankAbi3Source();
    source.groups=[
      {physical:"LF1",base:{...emptyAbi3Bundle(),directions:["leftStickRight"]},overrides:[]},
      {physical:"LF2",base:{...emptyAbi3Bundle(),directions:["leftStickLeft"]},overrides:[]},
    ];
    source.axisPolicies.lsHorizontal="lastNoReactivation";
    const buttons=["LF1","LF2","RF3","RF4","RF5","RT1"];
    const rows=buttonCombinations(source,buttons);
    expect(new Set(rows.map(r=>r.frame.held.join())).size).toBe(64);
    for(const {frame} of rows) expect(frame).toEqual(evaluateAbi3Scenario(source,[[],frame.held])[1]);
    expect(()=>buttonCombinations(source,["MB1"])).toThrow();
    expect(()=>buttonCombinations(source,[...buttons,"RF6"])).toThrow();
  });

  it("describes two matching rules separately from one rule blocked by another",()=>{
    const source=sourceWithModifiers();
    const [pair]=search(source).examples;
    expect(pair?.full.overlaps).toEqual(["Left stick · Mode"]);
    expect(pair?.less.frame.winners.leftStick.asset).toBe("X1");
    source.effects.find(e=>e.asset==="Mode")!.excludeModifiers=["X1"];
    const [except]=search(source).examples;
    expect(except?.added).toBe("RF2");
    expect(except?.full.overlaps).toEqual([]);
    expect(except?.changed).toMatch(/Mode blocked/);
    expect(except?.full.frame.winners.leftStick.asset).toBe("X1");
    expect(search(source,["RF1"]).examples).toEqual([]);
  });

  it("samples physical aliases and sees which sublayer wins, including blockers",()=>{
    const source=blankAbi3Source();
    source.preprocessing.remaps=[{physical:"LF1",activates:"LF2"}];
    source.predicates=[
      {name:"Trigger",all:["preSocd:LF2"],any:[],none:[]},
      {name:"Alternate",all:["original:RF5"],any:[],none:["original:RT1"]},
    ];
    source.groups=[{physical:"RF5",base:emptyAbi3Bundle(),overrides:[
      {priority:1,predicate:"Alternate",bundle:{...emptyAbi3Bundle(),digital:["buttonB"]}},
      {priority:0,predicate:"Trigger",bundle:{...emptyAbi3Bundle(),digital:["buttonA"]}},
    ]}];
    const original=structuredClone(source);
    const {examples}=search(source,["LF1","RF5","RT1"]);
    expect(examples.find(c=>c.added==="LF1")?.full.overlaps).toEqual(["RF5 · Trigger"]);
    expect(examples.find(c=>c.added==="RT1")?.full.frame.buttons).toEqual([]);
    expect(source).toEqual(original);
  });

  it("ignores unreachable preconditions and offers no invented interactions",()=>{
    const source=blankAbi3Source();
    expect(search(source).examples).toEqual([]);
    source.effects.push({...source.effects[0]!,priority:0,when:"original:RT4"});
    expect(search(source,["RT1","LT1"]).examples).toEqual([]);
  });
});
