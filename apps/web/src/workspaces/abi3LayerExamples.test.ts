import {describe, expect, it} from "vitest";
import {ABI3_INPUTS, compileNativeAbi3, decodeAbi3Wrapper, evaluateAbi3Scenario} from "@senscope/glyph-native";
import {blankAbi3Source} from "@senscope/glyph-project";
import {
  abi3BundleAt, abi3ConditionTerms, abi3LayerHold, abi3VisibleConditions, createAbi3Condition, createAbi3Layer,
  editAbi3LayerHold, emptyAbi3Bundle, removeAbi3Condition, removeAbi3Layer, renameAbi3Layer, setAbi3VisualBundle,
  writeAbi3ConditionTerms,
} from "./abi3VisualModel";
import {contrastingRelease} from "./abi3ContrastingRelease";
import {exampleWinningLayer} from "./abi3LayerExamples";

const longHold = ["LT3","RF1","RF2","RF3","RF4","RF5","RT1","LF2"];
const action = {...emptyAbi3Bundle(), digital:["buttonX" as const]};

describe("authoring nested assignments", () => {
  it("round trips all eight holds with blockers and reveals only one editable group", async () => {
    const root = createAbi3Layer(blankAbi3Source(),"Eight button hold","");
    const hold = {parent:"",buttons:longHold,blockedBy:["LF4"]};
    const active = editAbi3LayerHold(root.source,root.layer,hold);
    const scoped = setAbi3VisualBundle(active,"RF9",root.layer,action);
    const {source,layer} = renameAbi3Layer(scoped,root.layer,"A longer hold");
    const visible = abi3VisibleConditions(source);
    expect(visible).toHaveLength(1);
    expect(abi3ConditionTerms(source,visible[0]!).all).toEqual(longHold.map(id => "original:" + id));
    const encoded = await compileNativeAbi3(source);
    const recovered = await decodeAbi3Wrapper(encoded.wrapper,source.preprocessing);
    const name = recovered.groups.find(group => group.physical === "RF9")!.overrides[0]!.predicate;
    expect(abi3LayerHold(recovered,name)).toEqual(hold);
    const frame = [...longHold,"RF9"];
    expect(evaluateAbi3Scenario(recovered, [frame,[...frame,"LF4"],...longHold.map(id => frame.filter(v=>v!==id))])
      .map(row=>row.buttons)).toEqual([["buttonX"],[],...longHold.map(()=>[])]);
    const shortened = editAbi3LayerHold(source,layer,{...hold,buttons:longHold.slice(0,3)});
    expect(shortened.predicates).toHaveLength(2);
    expect(removeAbi3Layer(shortened,layer).predicates).toEqual([]);
  });

  it("supports named conditions, alternatives and blockers together without leaking private helpers", async () => {
    const main = createAbi3Condition(blankAbi3Source(),"Shared");
    const alt = createAbi3Condition(main.source,"Alternate");
    const dependency = writeAbi3ConditionTerms(alt.source,{name:alt.name,all:[],any:["original:RF9","original:LF3"],none:[]});
    const all = [...longHold.map(id => "original:" + id),"condition:" + alt.name];
    const linked = writeAbi3ConditionTerms(dependency,{name:main.name,all,any:["original:LT2","original:LT4"],none:["original:LF4"]});
    const updated = abi3ConditionTerms(linked,linked.predicates.find(row => row.name===main.name)!);
    expect(updated.all).toEqual(all);
    expect(abi3VisibleConditions(linked)).toHaveLength(2);
    await expect(compileNativeAbi3(linked)).resolves.toBeTruthy();
    const frame = [...longHold,"LT4","LF3"];
    expect(evaluateAbi3Scenario(linked,[frame,[...frame,"LF4"],frame.slice(0,-1),[...longHold,"RF9"]])
      .map(result=>result.predicates.includes(main.name))).toEqual([true,false,false,false]);
    expect(() => writeAbi3ConditionTerms(linked,{name:alt.name,all:["condition:" + main.name],any:[],none:[]})).toThrow(/itself/);
    expect(removeAbi3Condition(linked,main.name).predicates).toEqual(dependency.predicates.filter(row=>row.name === alt.name));
  });

  it("inherits unedited parent assignments and snapshots only when requested", () => {
    const p = createAbi3Layer(blankAbi3Source(),"Parent","");
    const assigned = setAbi3VisualBundle(editAbi3LayerHold(p.source,p.layer,{parent:"",buttons:["LT3"]}),"RF1",p.layer,action);
    const child = createAbi3Layer(assigned,"Child",p.layer);
    const nested = editAbi3LayerHold(child.source,child.layer,{parent:p.layer,buttons:["RF2"]});
    expect(nested.groups.find(g=>g.physical==="RF1")?.overrides).toHaveLength(1);
    const copy = createAbi3Layer(nested,"Separate",child.layer,"copy");
    const independent = editAbi3LayerHold(copy.source,copy.layer,{parent:"",buttons:["LF4"]});
    const changed = setAbi3VisualBundle(independent,"RF1",p.layer,{...action,digital:["buttonY"]});
    expect(abi3BundleAt(changed,"RF1",child.layer).digital).toEqual(["buttonY"]);
    expect(abi3BundleAt(changed,"RF1",copy.layer).digital).toEqual(["buttonX"]);
    expect(evaluateAbi3Scenario(changed,[["RF1","RF2"],["RF1","RF2","LT3"],["RF1","LF4"]])
      .map(result=>result.buttons)).toEqual([[],["buttonY"],["buttonX"]]);
  });

  it("finds a winning hold for the chosen button even if the minimal hold loses", () => {
    const source = blankAbi3Source();
    source.predicates = [
      {name:"Stance",all:[],any:["original:RF6","original:RF7","original:RF8"],none:[]},
      {name:"Attack",all:["original:RF5"],any:[],none:["original:RF6","original:RF7"]},
      {name:"AttackUp",all:["original:RF5"],any:[],none:["condition:Stance"]},
    ];
    source.groups = [{physical:"RF5",base:emptyAbi3Bundle(),overrides:[
      {priority:1,predicate:"Attack",bundle:action},
      {priority:0,predicate:"AttackUp",bundle:{...action,directions:["leftStickUp"]}},
    ]}];
    expect(contrastingRelease(source,["RF5","RF8"],{layer:"Attack"})).toBe("RF8");
    expect(exampleWinningLayer(source,"Attack",ABI3_INPUTS,"RF5")).toEqual({held:["RF5","RF8"],button:"RF5",winning:true});
    expect(exampleWinningLayer(source,"Attack",["RF5","RF6","RF7"],"RF5")).toEqual({held:["RF5"],button:"RF5",winning:false});
  });
});
