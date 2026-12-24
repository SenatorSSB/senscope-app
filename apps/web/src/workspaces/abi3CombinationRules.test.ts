import { describe, expect, it } from "vitest";
import { createAbi3ScenarioEvaluator, type Abi3Effect, type Abi3Point } from "@senscope/glyph-native";
import { blankAbi3Source } from "@senscope/glyph-project";
import { exampleModifierCombination, modifierActivation, moveStickRules, removeModifierRule, writeModifierCombination } from "./abi3CombinationRules";
import { orderedEffects } from "./abi3HoldRules";

function trio() {
  const source = blankAbi3Source();
  source.modifiers = ["First","Second","Alternate"];
  source.groups = source.modifiers.map((modifier,index)=>({
    physical:"RF"+(index+1),base:{directions:[],digital:[],modifier},overrides:[],
  }));
  source.modifiers.forEach((role,index)=>{
    source.assets[role] = Array.from({length:9},(_,i):Abi3Point=>[128+i,128+index]);
    source.effects.push({target:"leftStick",priority:1+3*index,asset:role,when:"true",modifiers:[role],xSource:"lsX",ySource:"lsY"});
  });
  source.predicates.push({name:"VerticalOnly",all:["original:RF4"],any:[],none:[]});
  source.predicates.push({name:"Blocked",all:["original:RF5"],any:[],none:[]});
  return source;
}

describe("guided modifier combinations", () => {
  it("can skip both competing assignments so another modifier or the usual output can win",()=>{
    let source=trio();
    for (const [required,excluded] of [["First","Second"],["Second","First"]] as const) {
      const rule=source.effects.find(e=>e.asset===required)!;
      source=writeModifierCombination(source,"leftStick",{required:[required],asset:required,excluded:[excluded]},rule).source;
    }
    const evaluate=createAbi3ScenarioEvaluator(source);
    expect(evaluate.step(["RF1"]).winners.leftStick.asset).toBe("First");
    expect(evaluate.step(["RF2"]).winners.leftStick.asset).toBe("Second");
    expect(evaluate.step(["RF1","RF2"]).winners.leftStick.asset).toBe("Center");
    expect(evaluate.step(["RF1","RF2","RF3"]).winners.leftStick.asset).toBe("Alternate");
  });

  it("prioritizes a conditional single-modifier lookup with its own horizontal input",()=>{
    const source=trio();
    source.groups.push({physical:"LF1",base:{directions:["leftStickRight"],digital:[],modifier:null},overrides:[]});
    const written=writeModifierCombination(source,"leftStick",{
      required:["First"],asset:"First",excluded:[],conditions:{require:["VerticalOnly"]},xSource:"neutralX",
    });
    expect(written.effect).toMatchObject({priority:0,when:"condition:VerticalOnly",xSource:"neutralX",ySource:"lsY"});
    const evaluate=createAbi3ScenarioEvaluator(written.source);
    expect(evaluate.step(["RF1","LF1"]).winners.leftStick.slot).toBe(6);
    expect(evaluate.step(["RF1","LF1","RF4"]).winners.leftStick.slot).toBe(5);
    expect(exampleModifierCombination(written.source,["First"],["RF1","RF4"],written.effect)).toEqual(["RF1","RF4"]);
    expect(source.predicates).toHaveLength(2);
  });

  it("adds shared exceptions while retaining a physical gate, then cleans up only its own unused gate",()=>{
    const source=trio();
    const imported=source.effects[2]!;
    imported.when="original:LF4";
    const draft={required:["First"],asset:"First",excluded:[],conditions:{require:["VerticalOnly"],block:["Blocked"]}};
    const written=writeModifierCombination(source,"leftStick",draft,imported);
    expect(modifierActivation(written.source,written.effect)).toMatchObject({...draft.conditions,when:"original:LF4"});
    const evaluate=createAbi3ScenarioEvaluator(written.source);
    expect(evaluate.step(["RF1","RF4"]).winners.leftStick.asset).toBe("Center");
    expect(evaluate.step(["RF1","LF4","RF4"]).winners.leftStick.asset).toBe("First");
    expect(evaluate.step(["RF1","LF4","RF4","RF5"]).winners.leftStick.asset).toBe("Center");
    expect(writeModifierCombination(written.source,"leftStick",draft,written.effect).source).toEqual(written.source);
    expect(removeModifierRule(written.source,written.effect).predicates).toEqual(source.predicates);
    expect(written.source.predicates).toHaveLength(3);
    const shared={...written.source,effects:[...written.source.effects,{...written.effect,priority:3}]};
    expect(removeModifierRule(shared,written.effect).predicates).toEqual(written.source.predicates);
  });

  it("repositions a selection in list order, preserving sparse slots and other stick metadata",()=>{
    const source=trio();
    const [a,b,c]=orderedEffects(source,"leftStick") as [Abi3Effect,Abi3Effect,Abi3Effect];
    const moved=moveStickRules(source,"leftStick",[c,b],a);
    expect(orderedEffects(moved,"leftStick").map(e=>[e.asset,e.priority])).toEqual([["Second",1],["Alternate",4],["First",7]]);
    expect(moved.effects.slice(0,2)).toEqual(source.effects.slice(0,2));
    expect(orderedEffects(source,"leftStick").map(e=>e.asset)).toEqual(["First","Second","Alternate"]);
    expect(()=>moveStickRules(source,"leftStick",[source.effects[0]!])).toThrow();
    expect(()=>moveStickRules(source,"leftStick",[a],a)).toThrow();
    const restored=moveStickRules(moved,"leftStick",orderedEffects(moved,"leftStick").slice(0,2));
    expect(restored).toEqual(source);
  });

  it("guards stale assignments and can place a competing rule above the current winner",()=>{
    const source=trio();
    const rule=source.effects[4]!;
    const draft={asset:"Alternate",required:["Alternate"],excluded:[],before:1};
    expect(()=>writeModifierCombination(source,"leftStick",draft,{...rule})).toThrow();
    expect(()=>writeModifierCombination(source,"leftStick",{...draft,excluded:["Alternate"]},rule)).toThrow();
    expect(()=>writeModifierCombination(source,"leftStick",{...draft,required:["Removed"]},rule)).toThrow();
    const moved=writeModifierCombination(source,"leftStick",draft,rule);
    expect(moved.effect.priority).toBe(1);
    expect(createAbi3ScenarioEvaluator(moved.source).step(["RF1","RF3"]).winners.leftStick.asset).toBe("Alternate");
  });
  it("inserts a combination before the single-modifier rules, keeping earlier button conditions", () => {
    const source = blankAbi3Source();
    source.modifiers = ["Mode","X1"];
    source.groups = [
      {physical:"RF8",base:{directions:[],digital:[],modifier:"Mode"},overrides:[]},
      {physical:"LT5",base:{directions:[],digital:[],modifier:"X1"},overrides:[]},
    ];
    source.assets.Hold = [[179,169]];
    const effect = (priority:number, when:string, modifiers:string[]): Abi3Effect => ({
      priority, when, modifiers, target:"leftStick", asset:"Center", xSource:"neutralX",ySource:"neutralY",
    });
    source.effects.push(effect(0,"original:RF3",[]),effect(1,"true",["Mode"]),effect(2,"true",["X1"]));
    const written = writeModifierCombination(source,"leftStick",{required:["Mode","X1"],excluded:[],asset:"Hold"});
    expect(written.effect.priority).toBe(1);
    expect(written.source.effects.find(rule => rule.priority === 0)).toEqual(source.effects[2]);
    expect(written.source.effects.find(rule => rule.target === "rightStick")).toEqual(source.effects[1]);
    expect(createAbi3ScenarioEvaluator(written.source).step(["RF8","LT5"]).winners.leftStick.asset).toBe("Hold");
    expect(createAbi3ScenarioEvaluator(written.source).step(["RF3","RF8","LT5"]).winners.leftStick.asset).toBe("Center");
    expect(exampleModifierCombination(source,["Mode","X1"],["RF8","LT5"])).toEqual(["RF8","LT5"]);
  });

  it("retains a rule's gating, priority and cross-stick selectors when changing a directional output", () => {
    const source = blankAbi3Source();
    source.modifiers = ["Mode","X1","Other"];
    source.assets.Old = Array.from({length:9},():Abi3Point => [128,165]);
    source.assets.New = Array.from({length:9},():Abi3Point => [128,179]);
    const rule:Abi3Effect = {target:"leftStick",priority:7,asset:"Old",when:"original:RF3",modifiers:["Mode","X1"],
      excludeModifiers:["Other"],requireAxes:["rsHorizontal"],xSource:"rsX",ySource:"lsY",skipWhenDpadBypass:true};
    source.effects.push(rule);
    const written = writeModifierCombination(source,"leftStick",{required:rule.modifiers,excluded:["Other"],asset:"New"},rule);
    expect(written.effect).toEqual({...rule,asset:"New"});
    expect(source.effects[2]!.asset).toBe("Old");
  });
});
