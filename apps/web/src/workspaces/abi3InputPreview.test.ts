import {describe,expect,it} from "vitest";
import {blankAbi3Source} from "@senscope/glyph-project";
import {evaluateAbi3Scenario} from "@senscope/glyph-native";
import {abi3SoloInputOutputs} from "./abi3InputRules";
import {emptyAbi3Bundle} from "./abi3VisualModel";
import {layoutHoldMarkers,previewInputHolds} from "./abi3InputPreview";

const plate = ["MB1","LF4","LT3","RF1","RF2","RF3","RF4","RF9","RT1"] as const;

describe("Input hold results",()=>{
  it("limits Base stripes to layout holds, then reveals alternatives for the chosen layer",()=>{
    const source = blankAbi3Source();
    source.predicates = [
      {name:"Choice",all:["original:LT3"],any:["original:RF3","original:RF4"],none:["original:LF4"]},
      {name:"Move",all:["condition:Choice"],any:[],none:[]},
      {name:"Switch",all:["original:LF4","original:RF3"],any:[],none:[]},
      {name:"Pair",all:["original:RT1","original:RF4"],any:[],none:[]},
    ];
    source.groups = [
      {physical:"RF1",base:emptyAbi3Bundle(),overrides:[{predicate:"Move",priority:0,bundle:{...emptyAbi3Bundle(),directions:["leftStickUp"]}}]},
      {physical:"RF3",base:emptyAbi3Bundle(),overrides:[{predicate:"Switch",priority:0,bundle:{...emptyAbi3Bundle(),digital:["buttonB"]}}]},
      {physical:"RT1",base:emptyAbi3Bundle(),overrides:[{predicate:"Pair",priority:0,bundle:{...emptyAbi3Bundle(),modifier:"Tilt"}}]},
    ];
    expect([...layoutHoldMarkers(source,plate,"")]).toEqual([["LT3","Move"],["LF4","Switch"]]);
    expect([...layoutHoldMarkers(source,plate,"Move").keys()].sort()).toEqual(["LT3","RF3","RF4"]);
    expect([...layoutHoldMarkers(source,plate,"Pair").keys()].sort()).toEqual(["RF4","RT1"]);
  });

  it("shows a physical chord, reassignment and modifier combination even when all neutral slots match",()=>{
    const source = blankAbi3Source();
    source.modifiers=["Tilt","Alternate","Mode"];
    source.predicates=[
      {name:"Fine",all:["original:RF4","original:RF2"],any:[],none:["original:LT3"]},
      {name:"Swap",all:["original:RF4","original:RT1"],any:[],none:[]},
      {name:"Layer",all:["original:LT3"],any:[],none:[]},
    ];
    source.groups=[
      {physical:"RF4",base:{...emptyAbi3Bundle(),modifier:"Tilt"},overrides:[]},
      {physical:"RF2",base:{...emptyAbi3Bundle(),digital:["buttonB"]},overrides:[]},
      {physical:"RT1",base:emptyAbi3Bundle(),overrides:[{predicate:"Swap",priority:0,bundle:{...emptyAbi3Bundle(),modifier:"Alternate"}}]},
      {physical:"RF3",base:{...emptyAbi3Bundle(),modifier:"Mode"},overrides:[]},
    ];
    for (const [priority,asset] of ["Fine","Alternate","Together","Tilt"].entries()) {
      source.assets[asset]=Array.from({length:9},()=>[128,128]);
      source.effects.push({asset,priority,target:"leftStick",when:asset==="Fine"?"condition:Fine":"true",
        xSource:"lsX",ySource:"lsY",modifiers:asset==="Fine"?[]:asset==="Together"?["Mode","Tilt"]:[asset]});
    }
    const before = structuredClone(source);
    const results = previewInputHolds(source,"RF4",plate);
    expect(results.map(row=>[row.partner,row.sticks[0]?.winner.asset])).toEqual([
      [null,"Tilt"],["RF2","Fine"],["RF3","Together"],["RT1","Alternate"],
    ]);
    expect(results[1]?.buttons).toEqual(["buttonB"]);
    expect(results[3]?.assignments[0]?.after.predicate).toBe("Swap");
    for (const row of results) {
      expect(evaluateAbi3Scenario(source,row.samples).at(-1)?.winners.leftStick).toEqual(row.sticks[0]?.winner);
    }
    expect(previewInputHolds(source,"RF4",plate,"Layer",["LT3"]).some(row=>row.partner==="RF2")).toBe(false);
    expect(source).toEqual(before);
  });

  it("identifies a named both-stick hold even when both sticks already rest at center",()=>{
    const source = blankAbi3Source();
    source.predicates=[{name:"HoldPart_Pair_1",all:[],any:["original:RF9"],none:[]}];
    source.assets.Map_1_TnVsbGVy=[[128,128]];
    for (const target of ["leftStick","rightStick"] as const) {
      source.effects.push({asset:"Map_1_TnVsbGVy",priority:0,target,when:"condition:HoldPart_Pair_1",
        xSource:"neutralX",ySource:"neutralY",modifiers:[]});
    }
    const solo=abi3SoloInputOutputs(source,plate,[3]);
    expect(solo.get("RF9")?.face).toBe("Nuller");
    expect(solo.get("RF9")?.linkedModifier).toMatchObject({
      name:"Nuller",button:"RF9",effect:{target:"leftStick"},partner:{target:"rightStick"},
    });
    expect(solo.has("RF3")).toBe(false);
    expect(previewInputHolds(source,"RF9",plate).map(row=>row.partner)).toEqual([null]);

    // Identical coordinates on separate designs do not mean one shared assignment.
    source.assets.Map_2_T3RoZXI=[[128,128]];
    source.effects.at(-1)!.asset="Map_2_T3RoZXI";
    expect(abi3SoloInputOutputs(source,plate,[3]).get("RF9")?.linkedModifier).toBeUndefined();
  });
});
