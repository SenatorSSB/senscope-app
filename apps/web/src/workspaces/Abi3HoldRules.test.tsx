import { useState } from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { compileNativeAbi3, decodeAbi3Wrapper, evaluateAbi3Scenario, type Abi3Source } from "@senscope/glyph-native";
import { ultimateStarter } from "../builder/ultimateStarter";
import { Abi3HoldRules } from "./Abi3HoldRuleEditor";
import { Abi3MixedStick } from "./Abi3MixedStick";
import { type RuleProps } from "./Abi3RulePreview";
import { insertStickEffect, orderedEffects, pairedHoldRule, readHoldRule, removeHoldRule, writeHoldRule } from "./abi3HoldRules";
import { abi3DpadHold, abi3ModifierName, assignAbi3DpadHold } from "./abi3VisualModel";

function press(...keys:string[]) {
  for (const name of keys) fireEvent.click(screen.getByRole("button",{name}));
}

function editor(base:Abi3Source,mixed=false) {
  let current=base;
  function Editor() {
    const [source,set]=useState(base);
    const props:RuleProps={source,original:source,backends:[],labels:{},plate:"Everything",disabled:false,realize:next=>next,
      update:edit=>{current=edit();set(current);return true;}};
    return mixed ? <Abi3MixedStick props={props}/> : <Abi3HoldRules props={props} initial={undefined}/>;
  }
  render(<Editor/>);
  return ()=>current;
}

const frame=(source:Abi3Source,...keys:string[])=>evaluateAbi3Scenario(source,[keys])[0]!;
async function roundtrip(source:Abi3Source) {
  const built=await compileNativeAbi3(source);
  return decodeAbi3Wrapper(built.wrapper,source.preprocessing);
}

describe("Stick rule activation and output order",()=>{
  it("can preview and save a hold before all stick effects including D-pad, without changing its gate",async()=>{
    const base=assignAbi3DpadHold(ultimateStarter(1,true),"RF13");
    const result=editor(base);
    press("LF7","Up-left","Try these holds","RF13");
    expect(screen.getByText(/This rule wins/)).toBeTruthy();
    press("After all rules");
    expect(screen.getByText(/Center for D-pad wins/)).toBeTruthy();
    press("Before all rules","Add hold rule");
    expect(abi3DpadHold(result())?.button).toBe("RF13");
    expect(frame(await roundtrip(result()),"LF7","RF13").outputs.ls).toEqual([61,205]);
  });

  it("edits one activation for independent outputs, including exceptions, and removes only the pair",async()=>{
    const base=ultimateStarter(1,true);
    base.predicates=[
      {name:"Enable",all:["original:LT3"],any:[],none:[]},
      {name:"Bypass",all:["original:RF3"],any:[],none:["original:LF4"]},
    ];
    const result=editor(base);
    press("RF9","Try these holds","Use saved conditions");
    const enable=within(screen.getByRole("group",{name:"Require condition"}));
    fireEvent.click(enable.getByRole("button",{name:"Enable"}));
    const bypass=within(screen.getByRole("group",{name:"Block condition"}));
    fireEvent.click(bypass.getByRole("button",{name:"Bypass"}));
    press("Also change right stick");
    const right=within(screen.getByRole("region",{name:"Right stick output"}));
    fireEvent.click(right.getByRole("button",{name:"Down"}));
    press("Add hold rule");
    const saved=result();
    const rule=readHoldRule(saved,orderedEffects(saved,"leftStick")[0]!,true)!;
    expect(rule).toMatchObject({holds:[["RF9"]],require:["Enable"],block:["Bypass"]});
    expect(pairedHoldRule(saved,rule)?.effect.target).toBe("rightStick");
    const holds=["LT3","RF9","LF1","RT5"];
    for(const source of [saved,await roundtrip(saved)]) {
      expect(frame(source,...holds).outputs).toMatchObject({ls:[128,128],rs:[128,28]});
      expect(frame(source,...holds,"RF3").outputs).toMatchObject({ls:[195,128],rs:[128,228]});
      expect(frame(source,...holds,"RF3","LF4").outputs).toMatchObject({ls:[128,128],rs:[128,28]});
      expect(frame(source,"RF9","LF1","RT5").outputs).toMatchObject({ls:[195,128],rs:[128,228]});
    }
    const updated=writeHoldRule(saved,"leftStick",{...rule,holds:[["RF8"]]},rule,0,{position:{output:[128,228]},at:0}).source;
    expect(frame(updated,"RF8","LT3","LF1").outputs).toMatchObject({ls:[128,128],rs:[128,228]});
    const fromRight=readHoldRule(updated,orderedEffects(updated,"rightStick")[0]!,true)!;
    expect(removeHoldRule(updated,fromRight)).toEqual(base);
  });

  it("can select the center column with a cleaned direction while retaining the other coordinate",async()=>{
    const base=ultimateStarter(1,true);
    const result=editor(base);
    press("RF5","Try these holds","Use modifier coordinates",abi3ModifierName(base,"BaseLeft"),"Ignore horizontal","Check stick directions after SOCD");
    const vertical=within(screen.getByRole("group",{name:"Left stick vertical"}));
    fireEvent.click(vertical.getByRole("button",{name:"Held"}));
    press("Add hold rule");
    const source=await roundtrip(result());
    expect(frame(source,"RF5","LF1","LF2").outputs.ls).toEqual([128,205]);
    expect(frame(source,"RF5","LF1").outputs.ls).toEqual([195,128]);
    expect(frame(source,"RF5","LF1","LF2","LF5").outputs.ls).toEqual([195,128]);
    expect(readHoldRule(result(),orderedEffects(result(),"leftStick")[0]!,true)).toMatchObject({
      ignoreX:true,modifier:"BaseLeft",requireAxes:["lsVertical"]});
  });

  it("can add a secondary same-stick diagonal lookup and keeps mixed routes and their ordering",async()=>{
    const base=ultimateStarter(1,true);
    base.assets.DiagonalRS=Array.from({length:9},()=>[170,196]);
    const result=editor(base,true);
    press("Require a button","RF3","Add combination","New combination","Same stick diagonals","DiagonalRS","Add combination");
    const source=await roundtrip(result());
    expect(frame(source,"RF3","RT5","LF1").winners.rightStick.slot).toBe(9);
    expect(frame(source,"RF3","RT5","RT4","LF1").outputs.rs).toEqual([170,196]);
    expect(frame(source,"RT5").outputs.rs).toEqual([128,228]);
    press("Remove combination","Confirm removal");
    expect(orderedEffects(result(),"rightStick")).toHaveLength(1);
    expect(orderedEffects(result(),"rightStick")[0]?.when).toBe("original:RF3");
  });

  it("uses the other stick after SOCD, reuses all unchanged offsets, and never turns a sign into an eligibility test",async()=>{
    const base=ultimateStarter(1,true);
    base.axisPolicies.lsHorizontal="last";
    base.groups.push({physical:"LF8",overrides:[],base:{directions:["leftStickLeft"],digital:[],modifier:null}});
    const result=editor(base,true);
    press("Left stick only");
    const inputs=within(screen.getByRole("group",{name:"Input after SOCD"}));
    expect(inputs.getByRole("button",{name:"Up input"}).hasAttribute("disabled")).toBe(true);
    press("Down-left input","Up-right offset");
    expect(within(screen.getByRole("table",{name:"Stick results"})).getByRole("row",{name:/^Right stick/}).textContent)
      .toContain("X +100, Y +100");
    expect(result()).toBe(base);
    press("Add combination","Dismiss notification");
    expect(screen.queryByText("Combination saved to this profile")).toBeNull();
    expect(result().assets.BaseRight).toEqual(base.assets.BaseRight);
    const source=await roundtrip(result());
    const effect=orderedEffects(source,"rightStick")[0]!;
    expect(effect).toMatchObject({xSource:"lsX",ySource:"lsY",when:"true",requireAxes:["lsHorizontal","lsVertical"]});
    expect(source.assets[effect.asset]!.slice(1)).toEqual(base.assets.BaseRight!.slice(1));
    expect(frame(source,"LF8","LF5").winners.rightStick).toMatchObject({slot:1,raw:[228,228]});
    expect(frame(source,"LF3","LF5").winners.rightStick).toMatchObject({slot:1,raw:[228,228]});
    expect(frame(source,"LF3").winners.rightStick.priority).toBe(255);
    // Same physical buttons, same rule. Opposite press order picks another coordinate.
    const held=["LF1","LF3","LF5"];
    const last=(input:string)=>evaluateAbi3Scenario(source,[[input],held])[1]!.winners.rightStick;
    expect(last("LF1")).toMatchObject({slot:1,priority:effect.priority,raw:[228,228]});
    expect(last("LF3")).toMatchObject({slot:3,priority:effect.priority,raw:[228,28]});
    expect(screen.getByRole("button",{name:"Left stick only"}).getAttribute("aria-pressed")).toBe("true");
  });

  it("previews a mixed slot and refuses to save a changed direction excluded by a later axis edit",async()=>{
    const result=editor(ultimateStarter(1,true),true);
    press("Up-left input","Up-right offset");
    fireEvent.click(within(screen.getByRole("group",{name:/Left stick horizontal/})).getByRole("button",{name:"Centered"}));
    expect(screen.getByRole("button",{name:"Add combination"}).hasAttribute("disabled")).toBe(true);
    expect(screen.getByText(/axis checks exclude Up-left/)).toBeTruthy();
    press("Discard copy","Add combination");
    expect(Object.keys(result().assets)).toHaveLength(2);
  });

  it("keeps sparse priorities on both sides and leaves the other stick alone",()=>{
    const source=ultimateStarter(1,true);
    const base=source.effects.find(e=>e.target==="leftStick")!;
    for(const priority of [0,1,7,200,253,254]) source.effects.push({...base,priority});
    insertStickEffect(source,{...base,when:"original:RF6"},1);
    insertStickEffect(source,{...base,when:"original:RF7"},7);
    expect(orderedEffects(source,"leftStick").map(e=>e.priority)).toEqual([0,1,2,7,200,252,253,254]);
    expect(orderedEffects(source,"rightStick")).toHaveLength(0);
    expect(source.effects.filter(e=>e.priority===255)).toHaveLength(2);
  });

  it("only links matching imported outputs on request, preserving their named signal across edits",async()=>{
    const base=ultimateStarter(1,true);
    base.predicates=[
      {name:"Bypass",all:["original:RF3"],any:[],none:["original:LF4"]},
      {name:"NullSticks",all:["original:RF9"],any:[],none:["condition:Bypass"]},
    ];
    base.assets.Center=[[128,128]];
    for (const target of ["leftStick","rightStick"] as const) {
      base.effects.push({target,when:"condition:NullSticks",asset:"Center",priority:3,modifiers:[],xSource:"neutralX",ySource:"neutralY"});
    }
    const result=editor(base);
    const independent=readHoldRule(base,orderedEffects(base,"leftStick")[0]!,true)!;
    expect(pairedHoldRule(base,independent)).toBeUndefined();
    expect(orderedEffects(removeHoldRule(base,independent),"rightStick")).toHaveLength(1);
    expect(independent).toMatchObject({holds:[],require:["NullSticks"]});
    const simultaneous=writeHoldRule(base,"leftStick",{...independent,unless:[["RF5"]]},independent,0,
      {position:{output:[128,128]},at:0,linkExisting:true}).source;
    simultaneous.predicates.find(p=>p.name==="NullSticks")!.all=["original:RF8"];
    const movedPair=await roundtrip(simultaneous);
    expect(frame(movedPair,"LF1","RT5","RF8").outputs).toMatchObject({ls:[128,128],rs:[128,128]});
    for (const keys of [["RF9"],["RF8","RF5"],["RF8","RF3"]])
      expect(frame(movedPair,"LF1","RT5",...keys).outputs).toMatchObject({ls:[195,128],rs:[128,228]});
    press("Edit NullSticks","Link both stick outputs");
    expect(result()).toBe(base);
    press("Save rule changes");
    let updated=result();
    expect(updated.effects).toHaveLength(base.effects.length);
    expect(updated.predicates.at(-1)).toMatchObject({all:["condition:NullSticks"],any:[]});
    for (let n=0;n<4;n++) {
      const rule=readHoldRule(updated,orderedEffects(updated,"rightStick")[0]!,true)!;
      expect(pairedHoldRule(updated,rule)?.effect.target).toBe("leftStick");
      updated=writeHoldRule(updated,"rightStick",{...rule,output:[128,129+n]},rule,0,{position:{output:[128,128]},at:0}).source;
    }
    expect(updated.predicates).toHaveLength(base.predicates.length+1);
    expect(updated.predicates.slice(0,2)).toEqual(base.predicates);
    const source=await roundtrip(updated);
    expect(frame(source,"LF1","RF9","RT5").outputs).toMatchObject({ls:[128,128],rs:[128,132]});
    expect(frame(source,"LF1","RF9","RT5","RF3").outputs).toMatchObject({ls:[195,128],rs:[128,228]});
    for (const legacy of [false,true]) {
      const linked=structuredClone(updated);
      if (legacy) Object.assign(linked.predicates.at(-1)!,{all:[],any:["condition:NullSticks"]});
      const rule=readHoldRule(linked,orderedEffects(linked,"rightStick")[0]!,true)!;
      expect(rule).toMatchObject({holds:[],require:["NullSticks"]});
      const edited=writeHoldRule(linked,"rightStick",{...rule,unless:[["RF5"]]},rule,0,{position:{output:[128,128]},at:0}).source;
      edited.predicates.find(p=>p.name==="NullSticks")!.all=["original:RF8"];
      const moved=await roundtrip(edited);
      expect(frame(moved,"LF1","RT5","RF8").outputs).toMatchObject({ls:[128,128],rs:[128,132]});
      for (const keys of [["RF9"],["RF8","RF5"],["RF8","RF3"]])
        expect(frame(moved,"LF1","RT5",...keys).outputs).toMatchObject({ls:[195,128],rs:[128,228]});
    }
  });

  it("preserves the existing hold, requirements and exceptions when adding a second output",()=>{
    const base=ultimateStarter(1,true);
    base.predicates=[
      {name:"Enable",all:["original:LT3"],any:[],none:[]},
      {name:"Bypass",all:["original:RF3"],any:[],none:[]},
    ];
    const single=writeHoldRule(base,"leftStick",{holds:[["RF9"]],unless:[],require:["Enable"],block:["Bypass"],output:[128,128]}).source;
    const rule=readHoldRule(single,orderedEffects(single,"leftStick")[0]!,true)!;
    const linked=writeHoldRule(single,"leftStick",rule,rule,0,{position:{output:[128,128]},at:0}).source;
    expect(linked.predicates).toHaveLength(base.predicates.length+1);
    expect(readHoldRule(linked,orderedEffects(linked,"rightStick")[0]!,true))
      .toMatchObject({holds:[["RF9"]],require:["Enable"],block:["Bypass"]});
  });

  it("supports a named activation with no extra physical hold and keeps the editor open for an inline fixed design",async()=>{
    const base=ultimateStarter(1,true);
    base.predicates=[{name:"Special",all:["original:RF6","original:RT1"],any:[],none:["original:RF5"]}];
    const result=editor(base);
    press("Use saved conditions");
    fireEvent.click(within(screen.getByRole("group",{name:"Require condition"})).getByRole("button",{name:"Special"}));
    press("Add exception","RF9","Try these holds","Use modifier coordinates","Design a left stick modifier");
    fireEvent.change(screen.getByLabelText("Modifier name"),{target:{value:"AlwaysCenter"}});
    press("Always center","Create and use","Add hold rule");
    expect(screen.getByRole("table",{name:"Saved holds"}).textContent).toContain("AlwaysCenter");
    const saved=result();
    const rule=readHoldRule(saved,orderedEffects(saved,"leftStick")[0]!,true)!;
    expect(rule).toMatchObject({holds:[],require:["Special"],unless:[["RF9"]]});
    const source=await roundtrip(saved);
    expect(frame(source,"LF1","RF6","RT1").outputs.ls).toEqual([128,128]);
    expect(frame(source,"LF1","RF6","RT1","RF9").outputs.ls).toEqual([195,128]);
    expect(removeHoldRule(saved,rule).predicates).toEqual(base.predicates);
  });

  it("attaches saved conditions to diagonals without rewriting those conditions when removed",async()=>{
    const base=ultimateStarter(1,true);
    base.predicates=[
      {name:"Enable",all:["original:LT3"],any:[],none:[]},
      {name:"Bypass",all:["original:RF3"],any:[],none:[]},
    ];
    const result=editor(base,true);
    press("Same stick diagonals","Use saved conditions");
    fireEvent.click(within(screen.getByRole("group",{name:"Require condition"})).getByRole("button",{name:"Enable"}));
    fireEvent.click(within(screen.getByRole("group",{name:"Block condition"})).getByRole("button",{name:"Bypass"}));
    press("Design a right stick modifier");
    fireEvent.change(screen.getByLabelText("Modifier name"),{target:{value:"NewCorner"}});
    fireEvent.change(screen.getByLabelText("X offset for direction 9"),{target:{value:"42"}});
    press("Create and use","Add combination");
    const saved=await roundtrip(result());
    expect(frame(saved,"RT4","RT5","LT3").outputs.rs).toEqual([170,228]);
    expect(frame(saved,"RT4","RT5","LT3","RF3").outputs.rs).toEqual([228,228]);
    expect(frame(saved,"RT4","RT5").outputs.rs).toEqual([228,228]);
    press("Remove combination","Confirm removal");
    expect(result().predicates).toEqual(base.predicates);
  });
});
