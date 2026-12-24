import { describe, expect, it } from "vitest";
import { compileNativeAbi3, decodeAbi3Wrapper, evaluateAbi3Scenario, type Abi3Source } from "@senscope/glyph-native";
import { ultimateStarter } from "../builder/ultimateStarter";
import { holdText, orderedEffects, readHoldRule, removeHoldRule, writeHoldRule, type HoldDraft } from "./abi3HoldRules";
import { buildException, directionHold, type ExceptionDraft } from "./abi3GameplayRules";
import { abi3DpadHold, assignAbi3DpadHold, moveAbi3StickEffect, removeAbi3Layer } from "./abi3VisualModel";

const frame = (source:Abi3Source, held:string[])=>evaluateAbi3Scenario(source,[held])[0]!;
async function roundtrip(source:Abi3Source) {
  const built = await compileNativeAbi3(source);
  const inverse = await decodeAbi3Wrapper(built.wrapper,source.preprocessing);
  expect((await compileNativeAbi3(inverse)).wrapper).toEqual(built.wrapper);
  return inverse;
}

describe("Change a button while holding others",()=>{
  const base=ultimateStarter(1,true);
  const hold=directionHold(base,"leftStick",1,base.groups.map(group=>group.physical))!;
  const draft:ExceptionDraft={button:"RT5",target:"rightStick",action:"coordinate",holds:hold.buttons,blockers:hold.blockedBy,
    output:[161,165],slot:9,name:"Angle",asset:""};
  const keys=["LF3","LF5","RT5"];
  it("supports long layered exceptions without requiring a short custom name", async () => {
    const holds=["RF10","RF11","RF12","RF13","RF14","RF15","RF16","LF1"];
    const {source} = buildException(base,{...draft,holds,blockers:[],name:""});
    const loaded=await roundtrip(source);
    expect(frame(loaded,["RT5",...holds]).outputs.rs).toEqual([161,165]);
    for (const key of holds)
      expect(frame(loaded,["RT5",...holds.filter(id=>id!==key)]).outputs.rs).toEqual([128,228]);
  });
  it("keeps slot 8 for an angled coordinate and uses slot 9 for a direction before SOCD",async()=>{
    expect(hold.buttons).toEqual(["LF3","LF5"]);
    expect(hold.blockedBy.sort()).toEqual(["LF1","LF2"]);
    const angle=buildException(base,draft);
    const removed=removeAbi3Layer(angle.source,angle.layer,true);
    expect(removed.effects).toEqual(base.effects);
    expect(removed.modifiers).toHaveLength(0);
    expect(removed.assets).toEqual(base.assets);
    const coordinate=await roundtrip(angle.source);
    const directions=await roundtrip(buildException(base,{...draft,action:"direction"}).source);
    expect(frame(coordinate,keys).winners.rightStick).toMatchObject({slot:8,raw:[161,165]});
    expect(frame(directions,keys).winners.rightStick).toMatchObject({slot:9,raw:[228,228]});
    expect(frame(coordinate,[...keys,"RT3"]).winners.rightStick.slot).toBe(7);
    expect(frame(directions,[...keys,"RT3"]).winners.rightStick.slot).toBe(8);
    for (const source of [directions,coordinate,removeAbi3Layer(angle.source,angle.layer)]) {
      for (const sample of [["RT5"],["RT5","LF3"],[...keys,"LF1"],[...keys,"LF2"]])
        expect(frame(source,sample).outputs.rs).toEqual([128,228]);
    }
    expect(()=>buildException(base,{...draft,holds:["RT5"]})).toThrow(/different button/);
  });
});

describe("Stick outputs from physical holds",()=>{
  const keys=["LF8","LF7","LF6","RF10","RF16"];
  const fixed=(holds:string[][],x:number,y:number):HoldDraft=>({holds,unless:[],output:[128+x,128+y]});
  const grouped=(source:Abi3Source)=>orderedEffects(source,"leftStick").flatMap(effect=>readHoldRule(source,effect) ?? []);

  it("can reproduce the five-button example using only ordinary alternatives, in all 32 states", async()=>{
    const [a,b,c,d,e]=keys as [string,string,string,string,string];
    const drafts=[
      fixed([[a],[c],[e]],-67,-77),fixed([[b],[d]],67,77),
      fixed([[a,b],[c,d]],67,-77),fixed([[b,c],[d,e]],-67,77),
      fixed([[a,c],[a,d],[a,e],[b,d],[b,e],[c,e]],0,0),
    ];
    let source=ultimateStarter(1,true);
    for(const draft of drafts) source=writeHoldRule(source,"leftStick",draft).source;
    for(const project of [source,await roundtrip(source)]) {
      const rules=grouped(project);
      expect(rules).toHaveLength(5);
      expect(holdText(rules[1]!)).toBe("LF7 + LF6 or RF10 + RF16");
      for(let mask=0;mask<32;mask++){
        const held=keys.filter((_,i)=>mask & (1<<i));
        const first=keys.indexOf(held[0]!);
        const adjacent=held.length===2 && keys[first+1]===held[1];
        const expected=!held.length?[195,128]:held.length===1 ? (first%2 ? [195,205] : [61,51])
          : adjacent ? (first%2 ? [61,205] : [195,51]) : [128,128];
        expect(frame(project,[...held,"LF1"]).outputs.ls).toEqual(expected);
      }
    }
  });

  it("uses arbitrary holds, alternative button sets, exceptions and both output sticks",async()=>{
    const base=ultimateStarter(1,true);
    const draft={...fixed([["RF1","LT1","RT1"],["MB2"]],-45,89),unless:[["RF6","RF7"],["RT4"]]};
    const source=writeHoldRule(base,"rightStick",draft).source;
    const project=await roundtrip(source);
    expect(readHoldRule(project,orderedEffects(project,"rightStick")[0]!)).toMatchObject(draft);
    for(const keys of draft.holds) {
      expect(frame(project,keys).outputs.rs).toEqual([83,217]);
      expect(frame(project,[...keys,"RF6"]).outputs.rs).toEqual([83,217]);
      expect(frame(project,[...keys,"RF6","RF7"]).outputs.rs).toEqual([128,128]);
      expect(frame(project,[...keys,"RT4"]).outputs.rs).toEqual([228,128]);
    }
    const map=writeHoldRule(base,"rightStick",{...draft,modifier:"BaseLeft"}).source;
    expect(frame(map,["MB2","RT5"]).winners.rightStick).toMatchObject({raw:[128,205],slot:8});
    expect(()=>writeHoldRule(base,"leftStick",{...draft,unless:[["MB2"]]})).toThrow(/cancels/);
    expect(()=>writeHoldRule(base,"leftStick",fixed([["MB1"]],1,2))).toThrow(/Choose buttons/);
  });

  it("edits an imported nested hold without rewriting shared conditions, coordinates or custom gates",async()=>{
    const base=ultimateStarter(1,true);
    base.predicates=[
      {name:"Pair",all:["original:RF1"],any:["original:RF2","original:RF3"],none:[]},
      {name:"Other",all:[],any:["condition:Pair","original:RF4"],none:[]},
    ];
    base.assets.Shared=[[200,101]];
    const effect={target:"leftStick",asset:"Shared",priority:15,when:"condition:Other",modifiers:[],xSource:"neutralX",ySource:"neutralY"} as const;
    base.effects.push({...effect,modifiers:[]},{...effect,modifiers:[],target:"rightStick"});
    const rule=grouped(base)[0]!;
    expect(holdText(rule)).toBe("RF1 + RF2 or RF1 + RF3 or RF4");
    expect(writeHoldRule(base,"leftStick",rule,rule).source).toBe(base);
    const edited=writeHoldRule(base,"leftStick",fixed([["RF7"]],10,40),rule).source;
    expect(frame(edited,["RF4"]).outputs).toMatchObject({ls:[128,128],rs:[200,101]});
    expect(frame(edited,["RF7"]).outputs.ls).toEqual([138,168]);
    expect(edited.predicates).toEqual(base.predicates);
    expect(grouped(edited)[0]?.effect.priority).toBe(15);
    const removed=removeHoldRule(edited,grouped(edited)[0]!);
    expect(removed.assets).toEqual(base.assets);
    await roundtrip(removed);
    for(const custom of [{when:"preSocd:LF8"},{skipWhenDpadBypass:true},{requireAxes:["rsVertical"] as const}]) {
      expect(readHoldRule(base,{...effect,modifiers:[],...custom} as typeof rule.effect)).toBeUndefined();
    }
  });

  it("respects D-pad and explicit priority, cleans private helpers on removal",async()=>{
    const base=assignAbi3DpadHold(ultimateStarter(1,true),"RF13");
    let source=writeHoldRule(base,"leftStick",fixed([["RF1"],["RF2"]],-45,78)).source;
    source=writeHoldRule(source,"leftStick",fixed([["RF1","RF2"]],60,40),undefined,false).source;
    expect(frame(source,["RF1","RF2"]).outputs.ls).toEqual([83,206]);
    const [first,second]=grouped(source);
    source=moveAbi3StickEffect(source,"leftStick",first!.effect.priority,second!.effect.priority);
    expect(frame(source,["RF1","RF2"]).outputs.ls).toEqual([188,168]);
    expect(frame(source,["RF13","RF1","RF2"]).outputs.ls).toEqual([128,128]);
    while(grouped(source).length) source=removeHoldRule(source,grouped(source)[0]!);
    expect(source.predicates).toEqual(base.predicates);
    expect(source.assets).toEqual(base.assets);
    await roundtrip(source);
  });
});


it("keeps the existing D-pad gate separate from general holds even on the same button",()=>{
  const base=assignAbi3DpadHold(ultimateStarter(1,true),"RF13");
  const direct=abi3DpadHold(base)!;
  base.gates.dpad=direct.effect.when="original:RF13";
  const gate=direct.effect.when;
  const next=writeHoldRule(base,"leftStick",{holds:[["RF13"]],unless:[],output:[128,128]}).source;
  expect(abi3DpadHold(next)?.button).toBe("RF13");
  expect(orderedEffects(next,"leftStick").filter(row=>row.when===gate)).toHaveLength(1);
  base.predicates.push({name:"Blocked",all:["original:RF13"],any:[],none:["original:LF4"]});
  base.gates.dpad=direct.effect.when="condition:Blocked";
  expect(readHoldRule(base,direct.effect)).toBeUndefined();
});
