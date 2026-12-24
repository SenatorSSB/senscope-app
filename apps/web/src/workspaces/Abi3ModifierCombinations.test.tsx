import { useState } from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { createAbi3ScenarioEvaluator, type Abi3Source, type Abi3Point } from "@senscope/glyph-native";
import { blankAbi3Source } from "@senscope/glyph-project";
import { Abi3ModifierCombinations } from "./Abi3ModifierCombinations";
import { Abi3StickEffects } from "./Abi3StickEffects";
import { inspectAbi3InputRules } from "./abi3InputRules";
import { orderedEffects } from "./abi3HoldRules";
import { inspectCheck, readChecks, writeCheck } from "./abi3ScenarioChecks";

function setup(priorities=false,realize=(source:Abi3Source)=>source) {
  let snapshot=blankAbi3Source();
  snapshot.modifiers=["Tilt","Shift","Alt"];
  snapshot.predicates=[{name:"Jump",all:["original:LT1"],any:[],none:[]}];
  snapshot.modifiers.forEach((role,i)=>{
    snapshot.assets[role]=Array.from({length:9},(_,slot):Abi3Point=>[128+slot,128+i]);
    snapshot.groups.push({physical:"RF"+(i+1),base:{digital:[],directions:[],modifier:role},overrides:[]});
    snapshot.effects.push({priority:i,asset:role,when:"true",target:"leftStick",xSource:"lsX",ySource:"lsY",modifiers:[role]});
  });
  function TestEditor() {
    const [source,setSource]=useState(snapshot);
    const {explainCondition}=inspectAbi3InputRules(source);
    function update(edit:()=>Abi3Source) {
      snapshot=edit();
      setSource(snapshot);
      return true;
    }
    const noop=()=>{};
    return priorities ? <Abi3StickEffects source={source} update={update} explainCondition={explainCondition}
      editInput={noop} editRule={noop} disabled={false} onInputs={noop} onDesign={noop} onAdvanced={noop}/> :
      <Abi3ModifierCombinations source={source} update={update} plate="Everything" stick="leftStick" disabled={false} explain={explainCondition}
        previewProps={{projectId:"rule-test",realize,labels:{}}}/>;
  }
  render(<TestEditor/>);
  return ()=>snapshot;
}

function click(name:string,group?:string) {
  const panel=group ? within(screen.getByRole("group",{name:group})) : screen;
  fireEvent.click(panel.getByRole("button",{name}));
}

describe("visual modifier rules",()=>{
  it("edits exclusions on the individual rule and explains the fallback with both buttons held",()=>{
    const source=setup();
    click("Edit modifier rule Tilt for Tilt");
    click("Shift · RF2","Modifiers that must be released");
    click("RF2","Combination preview buttons");
    expect(screen.getByRole("status").textContent).toContain("Another rule wins · Shift");
    expect(screen.getByText("Blocked by · Shift · RF2")).toBeTruthy();
    click("Apply modifier rule");
    expect(source().effects[2]?.excludeModifiers).toEqual(["Shift"]);
    expect(screen.queryByRole("alert")).toBeNull();
    click("Edit modifier rule Shift for Shift");
    click("Tilt · RF1","Modifiers that must be released");
    click("Apply modifier rule");
    expect(createAbi3ScenarioEvaluator(source()).step(["RF1","RF2"]).winners.leftStick.asset).toBe("Center");
  });
  it("adds a gated modifier variation and restores the original behavior on removal",()=>{
    const source=setup();
    click("Add modifier rule");
    click("Tilt · RF1","Required modifier");
    click("Alt","Output modifier");
    click("Use saved conditions");
    click("Jump","Require condition");
    click("Ignore horizontal","Horizontal input");
    expect(screen.getByRole("status").textContent).toContain("This modifier rule wins · Alt");
    click("Apply modifier rule");
    const e=orderedEffects(source(),"leftStick");
    expect(e[0]).toMatchObject({asset:"Alt",modifiers:["Tilt"],when:"condition:Jump",xSource:"neutralX",ySource:"lsY"});
    click("Remove modifier rule");
    click("Confirm removal");
    expect(createAbi3ScenarioEvaluator(source()).step(["RF1","LT1"]).winners.leftStick.asset).toBe("Tilt");
  });
  it("moves an entire block in one edit",()=>{
    const source=setup(true);
    fireEvent.click(screen.getByRole("checkbox",{name:"Select rule 2 · Shift"}));
    fireEvent.click(screen.getByRole("checkbox",{name:"Select rule 3 · Alt"}));
    click("Move to top");
    expect(orderedEffects(source(),"leftStick").map(e=>e.asset)).toEqual(["Shift","Alt","Tilt"]);
  });
  it("designs a named output from a copy while retaining the combination, routing and condition",()=>{
    const source=setup();
    const before=source();
    click("Add combination");
    click("Tilt · RF1","Hold together");
    click("Shift · RF2","Hold together");
    click("Alt · RF3","Modifiers that must be released");
    click("Use saved conditions");
    click("Jump","Require condition");
    click("Alt","Output modifier");
    click("Ignore horizontal","Horizontal input");
    click("New output modifier");
    click("Customize output");
    expect(screen.getByRole("button",{name:"Apply combination"})).toHaveProperty("disabled",true);
    expect(screen.getByLabelText("X offset for direction 5")).toHaveProperty("value","4");
    fireEvent.change(screen.getByLabelText("Modifier name"),{target:{value:"MX1"}});
    fireEvent.change(screen.getByLabelText("X offset for direction 5"),{target:{value:"52"}});
    click("Use this output");
    expect(source()).toBe(before);
    expect(screen.getByRole("status").textContent).toContain("This combination wins · MX1 · X 52, Y 2");
    click("Customize output");
    expect(screen.getByLabelText("Modifier name")).toHaveProperty("value","MX1");
    expect(screen.getByLabelText("X offset for direction 5")).toHaveProperty("value","52");
    click("Cancel");
    click("Apply combination");
    const [rule]=orderedEffects(source(),"leftStick");
    expect(rule).toMatchObject({when:"condition:Jump",modifiers:["Tilt","Shift"],excludeModifiers:["Alt"],xSource:"neutralX"});
    expect(source().assets[rule!.asset]?.[4]).toEqual([180,130]);
    expect(source().assets.Alt).toEqual(before.assets.Alt);
    expect(Object.keys(source().assets)).toHaveLength(Object.keys(before.assets).length+1);
  });
  it("saves the full press order with the realized profile without changing the editable profile",()=>{
    function realize(source:Abi3Source) {
      const realized=structuredClone(source);
      realized.groups.find(group=>group.physical==="RF2")!.base.digital.push("buttonX");
      return realized;
    }
    const source=setup(false,realize);
    click("Edit modifier rule Shift for Shift");
    click("RF1","Combination preview buttons");
    click("RF2","Combination preview buttons");
    click("Save preview as a check");
    click("Save check");
    const [check]=readChecks("rule-test").checks;
    expect(check?.steps.map(step=>step.held)).toEqual([[],["RF2"],["RF1","RF2"],["RF1"]]);
    expect(inspectCheck(source(),check!)).toMatchObject({index:1,channel:"digital"});
    expect(inspectCheck(realize(source()),check!)).toBeNull();
    writeCheck("rule-test",check!,true);
  });
});
