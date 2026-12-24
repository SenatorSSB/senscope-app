import {describe,expect,it} from "vitest";
import {compileNativeAbi3,decodeAbi3Wrapper,evaluateAbi3Scenario} from "@senscope/glyph-native";
import {blankAbi3Source} from "@senscope/glyph-project";
import {abi3LayerHold,createAbi3Layer,editAbi3LayerHold,emptyAbi3Bundle,setAbi3VisualBundle} from "./abi3VisualModel";
import {abi3HoldDescription,abi3SoloInputOutputs,abi3StickCombinations,exampleAbi3LayerHold,inspectAbi3InputRules} from "./abi3InputRules";

describe("recovered physical holds",() => {
  it("explains alternative holds without showing generated predicate names",() => {
    const source = blankAbi3Source();
    source.predicates = [
      {name:"p1",all:["original:LF8","original:LF7"],any:[],none:[]},
      {name:"p2",all:["original:LF6","original:RF10"],any:[],none:[]},
      {name:"p3",all:[],any:["condition:p1","condition:p2"],none:[]},
    ];
    expect(inspectAbi3InputRules(source).explainCondition("condition:p3",true)).toEqual({
      text:"((LF8 held and LF7 held) or (LF6 held and RF10 held))", definitions:[],
    });
  });
  it("explains a blocked OR in button names and retains conditional wording for a blocked chord",() => {
    const source = blankAbi3Source();
    source.predicates = [
      {name:"p1",all:[],any:["original:RT3","original:RT4"],none:[]},
      {name:"p2",all:["original:LF4"],any:[],none:["condition:p1"]},
      {name:"p3",all:["original:RT3","original:RT4"],any:[],none:[]},
      {name:"p4",all:["original:LF4"],any:[],none:["condition:p3"]},
    ];
    expect(abi3HoldDescription(source,"condition:p2")).toBe("Hold LF4 · Release RT3, RT4");
    expect(abi3HoldDescription(source,"condition:p4")).toBe("Hold LF4 · Other conditions apply");
  });
  it("reopens a four-button hold, preserves its exclusions and edits only its own conjunction",async () => {
    const newLayer = createAbi3Layer(blankAbi3Source(),"Chord","");
    const spec = {parent:"",buttons:["LT3","RF3","RF5","RT4"],blockedBy:["LF4"]};
    const linked = editAbi3LayerHold(newLayer.source,newLayer.layer,spec);
    const source = setAbi3VisualBundle(linked,"RF1",newLayer.layer,{...emptyAbi3Bundle(),digital:["buttonX"]});
    const compiled = await compileNativeAbi3(source);
    const recovered = await decodeAbi3Wrapper(compiled.wrapper,source.preprocessing);
    const name = recovered.groups.find(group => group.physical === "RF1")!.overrides[0]!.predicate;
    expect(abi3LayerHold(recovered,name)).toEqual(spec);
    expect(editAbi3LayerHold(recovered,name,spec)).toBe(recovered);
    const moved = editAbi3LayerHold(recovered,name,{...spec,buttons:["LT3","RF2","RF5","RT4"]});
    const [old,updated,blocked] = evaluateAbi3Scenario(moved,[
      [...spec.buttons,"RF1"],["LT3","RF2","RF5","RT4","RF1"],["LT3","RF2","RF5","RT4","RF1","LF4"]
    ]);
    expect(old?.buttons).toEqual([]);
    expect(updated?.buttons).toEqual(["buttonX"]);
    expect(blocked?.buttons).toEqual([]);
    const shared = structuredClone(recovered);
    shared.gates.rightStickDigital = "condition:" + shared.predicates[0]!.name;
    expect(abi3LayerHold(shared,name)).toBeUndefined();
    expect(() => editAbi3LayerHold(shared,name,spec)).toThrow(/Rules & conditions/);
  });

  it("shows a solo stick movement without assigning a constant default or a pure layer hold to every button",() => {
    const source = blankAbi3Source();
    source.assets.Idle = [[135,140]];
    source.effects.find(row => row.target === "leftStick")!.asset = "Idle";
    source.assets.Press = [[61,51]];
    source.effects.push({target:"leftStick",priority:3,when:"original:LF8",asset:"Press",xSource:"neutralX",ySource:"neutralY",modifiers:[]});
    source.predicates.push({name:"p1",all:["original:LT3"],any:[],none:[]});
    source.groups.push({physical:"RF1",base:emptyAbi3Bundle(),overrides:[{predicate:"p1",priority:1,bundle:{...emptyAbi3Bundle(),digital:["buttonA"]}}]});
    const solo = abi3SoloInputOutputs(source,["MB1","LF8","LT3","RF2"],[3]);
    expect([...solo.keys()]).toEqual(["LF8"]);
    expect(solo.get("LF8")).toMatchObject({
      face:"L↙", description:"Left stick down-left (X -67, Y -77)", stickFaces:{leftStick:"L↙"}, analogChanged:false,
      stickOutputs:[{stick:"leftStick", winner:{asset:"Press", slot:null, raw:[61,51]}}],
    });
  });

  it("chooses a verified hold when one choice is blocked and leaves unreachable conditions unselected",() => {
    const source = blankAbi3Source();
    source.predicates = [
      {name:"p1",all:["original:LT3"],any:["original:RF3","original:RF4"],none:["original:RF3"]},
      {name:"p2",all:["condition:p1"],any:[],none:["original:LT3"]},
    ];
    expect(exampleAbi3LayerHold(source,"p1")).toEqual(["LT3","RF4"]);
    expect(exampleAbi3LayerHold(source,"p2")).toBeUndefined();
  });

  it("finds fixed diagonal combinations that differ from both single presses",() => {
    const source = blankAbi3Source();
    const add = (name:string, buttons:string[], point:[number,number], priority:number) => {
      source.predicates.push({name,all:buttons.map(button => "original:" + button),any:[],none:[]});
      source.assets[name] = [point];
      source.effects.push({target:"leftStick",priority,when:"condition:" + name,asset:name,xSource:"neutralX",ySource:"neutralY",modifiers:[]});
    };
    add("DownRight",["LF8","LF7"],[195,51],0);
    add("UpLeft",["LF7","LF6"],[61,205],1);
    add("FirstCorner",["LF8"],[61,51],2);
    add("SecondCorner",["LF7"],[195,205],3);
    add("ThirdCorner",["LF6"],[61,51],4);
    const results = abi3StickCombinations(source, ["LF8","LF7","LF6","RF1"]);
    expect(results.get("LF7")).toEqual([
      {partner:"LF8",stick:"leftStick",output:[67,-77]},
      {partner:"LF6",stick:"leftStick",output:[-67,77]},
    ]);
    expect(results.has("RF1")).toBe(false);
    source.predicates.push({name:"Layer",all:["original:LT3"],any:[],none:["condition:DownRight"]});
    const layered = abi3StickCombinations(source, ["LT3","LF8","LF7","LF6","RF1"],{layer:"Layer",held:["LT3"]});
    expect(layered.get("LF7")).toEqual([{partner:"LF6",stick:"leftStick",output:[-67,77]}]);
    expect(layered.has("LF8")).toBe(false);
  });
});
