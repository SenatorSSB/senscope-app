import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { evaluateAbi3Scenario } from "@senscope/glyph-native";
import { ultimateStarter } from "../builder/ultimateStarter";
import { Abi3ScenarioInspector } from "./Abi3ScenarioInspector";
import { effectBlock } from "./abi3Trace";

const button = (name:string) => fireEvent.click(screen.getByRole("button",{name}));
const stage = (name:string) => fireEvent.click(within(screen.getByRole("group",{name:"Trace stage"})).getByRole("button",{name}));
const trace = () => screen.getByRole("region",{name:"Output explanation"});

describe("Explaining a result", () => {
  it("traces the active layer and excluded rule through to a mixed direction lookup", () => {
    const source = ultimateStarter(1,true);
    source.modifiers.push("Mode", "Tilt");
    source.predicates.push({name:"Shift",all:["original:RF1"],any:[],none:[]},
      {name:"Alt",all:["original:RF1"],any:[],none:[]});
    const empty = {digital:[], directions:[], modifier:null};
    source.groups.push({physical:"RF8",base:empty,overrides:[
      {priority:1,predicate:"Alt",bundle:empty},
      {priority:0,predicate:"Shift",bundle:{...empty, modifier:"Mode"}},
    ]},{physical:"RT1",base:{...empty,modifier:"Tilt"},overrides:[]});
    source.assets.Angled = source.assets.BaseLeft!;
    source.effects.push(
      {target:"leftStick",priority:3,when:"true",modifiers:["Mode"],excludeModifiers:["Tilt"],asset:"BaseLeft",xSource:"lsX",ySource:"lsY"},
      {target:"leftStick",priority:16,when:"original:RF1",modifiers:["Mode","Tilt"],asset:"Angled",xSource:"lsX",ySource:"rsY"},
      {target:"leftStick",priority:19,when:"original:RF8",modifiers:[],asset:"BaseLeft",xSource:"lsX",ySource:"lsY"},
    );
    render(<Abi3ScenarioInspector source={JSON.stringify(source)} plate="Everything" editAssignment={vi.fn()} />);
    const plate = within(screen.getByRole("group",{name:"Press or release a button"}));
    for (const name of ["RF1","RF8","RT1","LF1","RT5"]) fireEvent.click(plate.getByRole("button",{name}));
    button("Why this output?");
    expect(within(trace()).getByRole("button",{name:"Edit RF8 in Shift"})).toBeTruthy();
    expect(trace().textContent).toContain("lower priority · Alt");
    stage("SOCD");
    expect(trace().textContent).toContain("Right · LF1");
    stage("Modifiers");
    expect(trace().textContent).toContain("RF8 · Shift");
    stage("Stick rules");
    expect(trace().textContent).toContain("Blocked by · Tilt");
    expect(trace().textContent).toContain("Angled · Wins");
    expect(trace().textContent).toContain("Also matches, lower priority");
    stage("Coordinates");
    expect(trace().textContent).toContain("Left stick X, Right stick Y");
    expect(trace().textContent).toContain("9 · Up-right");
    expect(trace().textContent).toContain("67, 77");
  });

  it("explorer trials start together from rest and survive releases, replay and returning to the table", () => {
    const source = ultimateStarter(1,true);
    source.axisPolicies.lsHorizontal = "lastNoReactivation";
    render(<Abi3ScenarioInspector source={JSON.stringify(source)} plate="Everything" projectId="check-trace" editAssignment={vi.fn()}/>);
    const press = (name:string) => fireEvent.click(within(screen.getByRole("group",{name:"Press or release a button"})).getByRole("button",{name}));
    press("LF1");
    press("LF3");
    button("Why this output?");
    stage("SOCD");
    expect(trace().textContent).toContain("Right locked until released");
    button("Save sequence as a check");
    fireEvent.change(screen.getByLabelText("Check name"), {target:{value:"Second input wins"}});
    button("Explore combinations");
    button("Choose buttons");
    const plate = within(screen.getByRole("group",{name:"Choose buttons to compare"}));
    for (const name of ["LF1","LF3"]) fireEvent.click(plate.getByRole("button",{name}));
    button("Try LF1 + LF3");
    expect(screen.queryByLabelText("Check name")).toBeNull();
    stage("SOCD");
    expect(trace().textContent).toContain("Both started together");
    press("LF3");
    expect(screen.getByRole("row",{name:"Left stick Right 67"})).toBeTruthy();
    button("Save sequence as a check");
    fireEvent.change(screen.getByLabelText("Check name"), {target:{value:"Opposite directions together"}});
    button("Save check");
    button("Reset scenario");
    button("Replay check");
    button("Previous step");
    expect(trace().textContent).toContain("Both started together");
    button("Explore combinations");
    expect(screen.getByRole("button",{name:"Try LF1 + LF3"})).toBeTruthy();
    button("Back to Try holds");
    button("Return to previous sequence");
    expect(trace().textContent).toContain("Right locked until released");
  });

  it("compares signals and axis blockers with the native evaluator across remaps and D-pad bypass", () => {
    const source = ultimateStarter(1,true);
    // This blocker requires a centered overlap even when Left arrives later.
    source.axisPolicies.lsHorizontal = "neutral";
    source.preprocessing.remaps = [{physical:"LF1",activates:"LF8"}];
    source.gates.dpad = "original:RF1";
    source.dpad.bypassLeftStick = true;
    const effect = {...source.effects[0]!,priority:1,when:"preSocd:LF8",skipWhenDpadBypass:true,
      requireAxes:["lsHorizontal" as const], neutralAxes:["lsVertical" as const]};
    source.effects.unshift(effect);
    const frames = evaluateAbi3Scenario(source,[[],["LF1"],["LF1","LF3"],["LF1","LF2"],["LF1","RF1"]]);
    expect(frames.map(frame=>effectBlock(source,frame,effect))).toEqual(["condition",undefined,"held","center","bypass"]);
    expect(frames.map(frame=>frame.winners.leftStick.priority)).toEqual([255,1,255,255,255]);
  });
});
