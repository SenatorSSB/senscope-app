import {describe, expect, it, vi} from "vitest";
import {compileNativeAbi3, decodeAbi3Wrapper, evaluateAbi3Scenario, type Abi3Effect, type Abi3Point} from "@senscope/glyph-native";
import {blankAbi3Source} from "@senscope/glyph-project";
import type { Abi3Session } from "../builder/Abi3Session";
import {abi3DesignProfile, abi3MapUses, forkAbi3MapUse, isFixedDesign, mergeAbi3Design, saveAbi3Design} from "./abi3Designer";
import {abi3DpadHold, abi3RoleName, assignAbi3CoordinateRole, assignAbi3DpadHold, emptyAbi3Bundle, setAbi3VisualBundle} from "./abi3VisualModel";
import {writeModifierCombination} from "./abi3CombinationRules";

function sharedSource(points:Abi3Point[]) {
  const source = blankAbi3Source();
  source.assets.Shared = points;
  source.modifiers = Array.from({length:16}, (_,index) => "m" + (index+1));
  source.effects.push(...["RF6","RF7"].map((button,index):Abi3Effect => ({
    asset:"Shared",target:"leftStick",priority:index,when:"original:" + button,
    modifiers:[],xSource:points.length === 1 ? "neutralX" : "lsX",ySource:points.length === 1 ? "neutralY" : "lsY",
  })));
  return source;
}

describe("ABI3 Designer map uses", () => {
  it("uses a renamed modifier's Design label on the same hold after adding a combination", () => {
    const seed = blankAbi3Source();
    seed.assets.First = [[128,169]];
    seed.assets.X1 = [[178,128]];
    seed.assets.MX1 = [[178,169]];
    const first = assignAbi3CoordinateRole(seed, "First", "leftStick");
    const x1 = assignAbi3CoordinateRole(first.source, "X1", "leftStick");
    const rf8 = setAbi3VisualBundle(x1.source, "RF8", "", {...emptyAbi3Bundle(), modifier:first.role});
    const bound = setAbi3VisualBundle(rf8, "LT5", "", {...emptyAbi3Bundle(), modifier:x1.role});
    const {source} = writeModifierCombination(bound, "leftStick", {required:[first.role,x1.role], excluded:[], asset:"MX1"});
    const before = abi3DesignProfile(source, "Example");
    const after = structuredClone(before);
    after.modifiers.find(row => row.modifier_id === "First")!.label = "Mode";
    const renamed = mergeAbi3Design(source, before, after);
    const asset = renamed.ids.get("First")!;

    expect(abi3RoleName(renamed.source, first.role)).toBe("Mode");
    expect(assignAbi3CoordinateRole(renamed.source, asset, "leftStick")).toEqual({source:renamed.source, role:first.role});
    const frames = evaluateAbi3Scenario(renamed.source, [["RF8"], ["RF8","LT5"]]);
    expect(frames.map(frame => frame.winners.leftStick.asset)).toEqual([asset, "MX1"]);
  });

  it.each([1,9])("separates a shared %i-point asset at the role limit and preserves its shape and behavior after reopening", async size => {
    const source = sharedSource(Array.from({length:size}, (_,i) => [160+i,130]));
    const wrapper = (await compileNativeAbi3(source)).wrapper;
    const decoded = await decodeAbi3Wrapper(wrapper,source.preprocessing);
    const effect = decoded.effects.find(row=>row.priority === 0)!;
    const design = abi3DesignProfile(decoded,"Example");
    const initial = design.modifiers.find(row=>row.modifier_id === effect.asset)!;
    expect(isFixedDesign(initial)).toBe(size === 1);
    expect(abi3MapUses(decoded,effect.asset).editable.map(row=>row.when)).toEqual(["original:RF6","original:RF7"]);
    expect((await compileNativeAbi3(mergeAbi3Design(decoded,design,design).source)).wrapper).toEqual(wrapper);

    const branch = forkAbi3MapUse(decoded,effect);
    expect(branch.source.modifiers).toEqual(decoded.modifiers);
    expect((await compileNativeAbi3(branch.source)).wrapper).toEqual(wrapper);
    const separateDesign = abi3DesignProfile(branch.source,"Example");
    const draft = structuredClone(separateDesign);
    const separate = draft.modifiers.find(row=>row.modifier_id === branch.selected)!;
    separate.outputs_by_direction[5] = {raw_x:200,raw_y:171};
    const result = mergeAbi3Design(branch.source,separateDesign,draft).source;
    expect(result.assets[branch.selected]).toHaveLength(size);
    expect(result.assets[effect.asset]).toEqual(decoded.assets[effect.asset]);
    const reopened = await decodeAbi3Wrapper((await compileNativeAbi3(result)).wrapper,source.preprocessing);
    const [separateFrame,otherFrame] = evaluateAbi3Scenario(reopened,[["RF6"],["RF7"]]);
    expect(separateFrame?.outputs.ls).toEqual([200,171]);
    expect(otherFrame?.outputs.ls).toEqual(size === 1 ? [160,130] : [164,130]);
    expect(abi3MapUses(reopened,separateFrame!.winners.leftStick.asset).editable).toHaveLength(1);
    expect(abi3MapUses(reopened,otherFrame!.winners.leftStick.asset).editable).toHaveLength(1);
  });

  it("updates every selector of the same modifier without changing a combination's own output", async () => {
    const source = blankAbi3Source();
    source.modifiers = ["Mode", "X1"];
    source.groups = [
      {physical:"RF8",base:{...emptyAbi3Bundle(),modifier:"Mode"},overrides:[]},
      {physical:"LT5",base:{...emptyAbi3Bundle(),modifier:"X1"},overrides:[]},
      {physical:"LF1",base:{...emptyAbi3Bundle(),directions:["leftStickRight"]},overrides:[]},
    ];
    source.assets.ModeDefault = Array.from({length:9}, (_,i) => [128+i,169]);
    source.assets.MX1 = [[178,169]];
    const normal = {target:"leftStick",asset:"ModeDefault",modifiers:["Mode"],xSource:"lsX",ySource:"lsY",when:"true"} satisfies Omit<Abi3Effect,"priority">;
    source.effects.push(
      {...normal,priority:0,asset:"MX1",modifiers:["Mode","X1"],xSource:"neutralX",ySource:"neutralY"},
      {...normal,priority:1,when:"original:RF5",xSource:"neutralX"},
      {...normal,priority:2},
    );
    const before = abi3DesignProfile(source,"Example");
    const after = structuredClone(before);
    after.modifiers.find(m=>m.modifier_id==="ModeDefault")!.outputs_by_direction[5]={raw_x:128,raw_y:183};
    const edited = mergeAbi3Design(source,before,after).source;
    expect(edited.effects).toEqual(source.effects);
    const reopened = await decodeAbi3Wrapper((await compileNativeAbi3(edited)).wrapper,source.preprocessing);
    const frames = evaluateAbi3Scenario(reopened,[["RF8"],["RF8","LF1","RF5"],["RF8","LF1"],["RF8","LT5"]]);
    expect(frames.map(frame=>frame.winners.leftStick.slot)).toEqual([5,5,6,null]);
    expect(frames.map(frame=>frame.outputs.ls)).toEqual([[128,183],[128,183],[133,169],[178,169]]);
  });

  it("preserves shared edits and prevents splitting a stale rule", () => {
    const source = sharedSource([[128,128]]);
    const design = abi3DesignProfile(source,"Example");
    const draft = structuredClone(design);
    draft.modifiers.find(row=>row.modifier_id === "Shared")!.outputs_by_direction[5] = {raw_x:211,raw_y:101};
    const edited = mergeAbi3Design(source,design,draft).source;
    expect(evaluateAbi3Scenario(edited,[["RF6"],["RF7"]]).map(frame=>frame.outputs.ls)).toEqual([[211,101],[211,101]]);
    expect(edited.assets.Shared).toEqual([[211,101]]);
    const rule = source.effects.find(row=>row.when === "original:RF7")!;
    expect(()=>forkAbi3MapUse(source,{...rule,when:"original:RF8"})).toThrow("This stick rule changed");
  });

  it("reports native capacity before accepting a new distinct point and keeps the previous profile draft", () => {
    const source = sharedSource([[1,1]]);
    for (let index = 0; index < 126; index++) source.assets["Point" + index] = [[index,2]];
    const branch = forkAbi3MapUse(source,source.effects.find(row => row.when === "original:RF6")!);
    const project = {project_id:"example",native_source_text:JSON.stringify(branch.source)};
    const setDraft = vi.fn();
    const session = {getSnapshot:() => ({abi3Working:{project}}),setAbi3SourceDraft:setDraft} as unknown as Abi3Session;
    const before = abi3DesignProfile(branch.source,project.project_id);
    const after = structuredClone(before);
    after.modifiers.find(row => row.modifier_id === branch.selected)!.outputs_by_direction[5] = {raw_x:244,raw_y:248};
    expect(() => saveAbi3Design(session,project.project_id,before,after,branch.selected)).toThrow("fixed-point asset count 129 exceeds 128");
    expect(setDraft).not.toHaveBeenCalled();
  });

  it("keeps the D-pad tile and center independent of edits to either a shared fixed coordinate or the base stick", async () => {
    const source = assignAbi3DpadHold(setAbi3VisualBundle(blankAbi3Source(),"LF1","",
      {...emptyAbi3Bundle(),directions:["leftStickRight"]}),"RF13");
    const ordinary = {...abi3DpadHold(source)!.effect,when:"original:RF7",priority:1};
    source.effects.push(ordinary);
    const design = abi3DesignProfile(source,"Example");
    const asset = ordinary.asset;
    expect(design.modifiers.some(row => row.modifier_id === asset)).toBe(true);
    expect(abi3MapUses(source,asset).editable).toEqual([ordinary]);
    expect(() => forkAbi3MapUse(source,abi3DpadHold(source)!.effect)).toThrow();
    const adjusted = structuredClone(design);
    adjusted.modifiers.find(row => row.modifier_id === "@abi3/base-left-stick")!.outputs_by_direction[6] = {raw_x:190,raw_y:128};
    adjusted.modifiers.find(row => row.modifier_id === asset)!.outputs_by_direction[5] = {raw_x:150,raw_y:160};
    const edited = mergeAbi3Design(source,design,adjusted).source;
    const reopened = await decodeAbi3Wrapper((await compileNativeAbi3(edited)).wrapper,source.preprocessing);
    for (const result of [edited,reopened]) {
      const hold = abi3DpadHold(result)!;
      expect(hold.button).toBe("RF13");
      expect(abi3MapUses(result,hold.effect.asset).editable).toEqual([]);
      expect(abi3DesignProfile(result,"Example").modifiers.some(row => row.modifier_id === hold.effect.asset)).toBe(false);
      const frames = evaluateAbi3Scenario(result,[["LF1"],["LF1","RF13"],["RF7"]]);
      expect(frames.map(frame => [frame.outputs.ls,frame.outputs.dpad])).toEqual([[[190,128],0],[[128,128],2],[[150,160],0]]);
      expect(assignAbi3DpadHold(result,"RF13").gates.dpad).toBe("false");
    }
    // A genuinely custom D-pad route and an unused fixed point remain inspectable.
    const custom = structuredClone(edited);
    custom.dpad.suppressLeftStickDigital = false;
    custom.assets.Orphan = [[128,128]];
    const customIds = abi3DesignProfile(custom,"Example").modifiers.map(row => row.modifier_id);
    expect(customIds).toContain(abi3DpadHold(edited)!.effect.asset);
    expect(customIds).toContain("Orphan");
  });
});
