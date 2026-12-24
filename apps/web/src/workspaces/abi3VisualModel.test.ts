import { describe, expect, it } from "vitest";
import { compileNativeAbi3, decodeAbi3Wrapper, evaluateAbi3Scenario } from "@senscope/glyph-native";
import { blankAbi3Source } from "@senscope/glyph-project";
import { abi3DesignProfile, mergeAbi3Design } from "./abi3Designer";
import { inspectAbi3InputRules } from "./abi3InputRules";
import {
  abi3BundleAt, abi3LayerHold, abi3LayerName, assignAbi3CoordinateRole, createAbi3Layer,
  abi3DpadHold, abi3UnblockedDpadHold, assignAbi3DpadHold, editAbi3LayerHold, emptyAbi3Bundle, moveAbi3Override, removeAbi3Layer, renameAbi3Layer, setAbi3VisualBundle,
  abi3AssignedStickMap, abi3ConditionUses, abi3MapRemoval, createAbi3Condition, editAbi3Condition, renameAbi3Condition, setAbi3EffectAxis,
} from "./abi3VisualModel";

describe("ABI3 visual authoring", () => {
  it("finds positive button behavior through nested remaps and keeps exclusions and routing out of button summaries", async () => {
    const source = blankAbi3Source();
    source.preprocessing.remaps = [
      {physical: "RF6", activates: "RF7"}, {physical: "RF6", activates: "RF8"}, {physical: "RF7", activates: "none"},
    ];
    source.predicates = [
      {name: "Stance", all: ["preSocd:RF7"], any: [], none: []},
      {name: "Variant", all: ["condition:Stance", "original:RT1"], any: [], none: ["original:RF8"]},
      {name: "Routing", all: ["original:RF6"], any: [], none: ["original:RF8"]},
    ];
    source.gates.dpad = "condition:Routing";
    source.dpad.routeToDpad = true;
    source.modifiers = ["SuppressStance"];
    source.groups.push({physical: "RT2", base: {...emptyAbi3Bundle(), modifier: "SuppressStance"}, overrides: []});
    source.assets.Fixed = [[128, 205]];
    source.effects.push({target: "leftStick", priority: 8, when: "condition:Variant", modifiers: [], excludeModifiers: ["SuppressStance"],
      asset: "Fixed", xSource: "neutralX", ySource: "neutralY"});
    const compiled = await compileNativeAbi3(source);
    const imported = await decodeAbi3Wrapper(compiled.wrapper, source.preprocessing);
    const { byInput, explainCondition, dpadInputs } = inspectAbi3InputRules(imported);
    expect([...dpadInputs]).toEqual(["RF6"]);
    expect(abi3DpadHold(imported)).toBeUndefined();
    expect(abi3UnblockedDpadHold(imported)).toBeUndefined();
    expect(() => assignAbi3DpadHold(imported,"RF13")).toThrow(/custom D-pad rule/);
    for (const input of ["RF6", "RT1"]) {
      expect(byInput.get(input)).toMatchObject([{kind: "stick", when: "condition:p2", effect: {excludeModifiers: ["m1"]}}]);
    }
    for (const input of ["RF7", "RF8", "RT2"]) expect(byInput.has(input)).toBe(false);
    expect(explainCondition("condition:p2")).toEqual({
      text: "p1 active and RT1 held and none of (RF8 held)", definitions: [{id: "p1", name: "p1", text: "RF6 held after remapping"}],
    });
    const [active, excluded, forbidden] = evaluateAbi3Scenario(imported, [["RF6", "RT1"], ["RF6", "RT1", "RF8"], ["RF6", "RT1", "RT2"]]);
    expect([active?.outputs.ls, excluded?.outputs.ls, forbidden?.outputs.ls]).toEqual([[128, 205], [128, 128], [128, 128]]);
    expect((await compileNativeAbi3(imported)).wrapper).toEqual(compiled.wrapper);
  });

  it("routes cleaned left-stick directions while held and preserves other outputs and rule order", async () => {
    const source = blankAbi3Source();
    source.axisPolicies.lsHorizontal = "neutral";
    source.gates.leftStickDigital = "true";
    source.assets.Held = [[203,128]];
    source.assets.Other = [[66,128]];
    source.effects.push(
      {target:"leftStick",asset:"Held",priority:0,when:"original:LF1",modifiers:[],xSource:"neutralX",ySource:"neutralY"},
      {target:"leftStick",asset:"Other",priority:2,when:"original:LF1",modifiers:[],xSource:"neutralX",ySource:"neutralY"},
    );
    const right = setAbi3VisualBundle(source,"LF1","",{...emptyAbi3Bundle(),directions:["leftStickRight"],digital:["buttonA"]});
    const both = setAbi3VisualBundle(right,"LF3","",{...emptyAbi3Bundle(),directions:["leftStickLeft"]});
    const routed = assignAbi3DpadHold(both,"RF13");
    expect(abi3DpadHold(routed)?.button).toBe("RF13");
    expect(routed.modifiers).toEqual(both.modifiers);
    const samples = [["LF1"], ["LF1","RF13"], ["LF1","LF3","RF13"]];
    const [regular, held, opposed] = evaluateAbi3Scenario(routed, samples);
    expect(regular?.outputs).toMatchObject({ls:[203,128],dpad:0,digitalCardinals:2});
    expect(held?.outputs).toMatchObject({ls:[128,128],dpad:2,digitalCardinals:0,digital:regular?.outputs.digital});
    expect(opposed?.outputs).toMatchObject({ls:[128,128],dpad:0});
    const compiled = await compileNativeAbi3(routed);
    const reopened = await decodeAbi3Wrapper(compiled.wrapper,source.preprocessing);
    expect(abi3DpadHold(reopened)?.button).toBe("RF13");
    const moved = assignAbi3DpadHold(reopened,"RF14");
    expect(evaluateAbi3Scenario(moved,[["LF1","RF13"],["LF1","RF14"]]).map(frame => frame.outputs.dpad)).toEqual([0,2]);
    const removed = assignAbi3DpadHold(moved,"RF14");
    expect([...inspectAbi3InputRules(removed).dpadInputs]).toEqual([]);
    expect(evaluateAbi3Scenario(removed,samples).map(frame => frame.outputs)).toEqual(evaluateAbi3Scenario(both,samples).map(frame => frame.outputs));
  });

  it("edits a direct D-pad hold without changing other outputs on its button or earlier stick priorities", async () => {
    const source = setAbi3VisualBundle(blankAbi3Source(), "LF1", "", {...emptyAbi3Bundle(), directions:["leftStickRight"]});
    source.dpad = {routeToDpad:true, bypassLeftStick:true, suppressLeftStickDigital:true};
    source.gates.dpad = "original:RF13";
    source.gates.rightStickDigital = "original:RF13";
    source.assets.Higher = [[200,135]];
    source.assets.Center = [[128,128]];
    source.effects.push(
      {target:"leftStick", priority:2, when:"original:LT4", asset:"Higher", xSource:"neutralX", ySource:"neutralY", modifiers:[]},
      {target:"leftStick", priority:7, when:"original:RF13", asset:"Center", xSource:"neutralX", ySource:"neutralY", modifiers:[]},
      {target:"rightStick", priority:4, when:"original:RF13", asset:"Higher", xSource:"neutralX", ySource:"neutralY", modifiers:[]},
    );
    const compiled = await compileNativeAbi3(source);
    const imported = await decodeAbi3Wrapper(compiled.wrapper,source.preprocessing);
    expect(abi3DpadHold(imported)).toMatchObject({button:"RF13", centersBeforeOtherEffects:false, effect:{priority:7}});
    expect((await compileNativeAbi3(imported)).wrapper).toEqual(compiled.wrapper);
    const moved = assignAbi3DpadHold(imported,"RF14");
    expect(moved.dpad).toEqual(imported.dpad);
    expect(moved.gates.rightStickDigital).toBe("original:RF13");
    expect(moved.effects.map(row => row.priority)).toEqual(imported.effects.map(row => row.priority));
    expect((await compileNativeAbi3(assignAbi3DpadHold(moved,"RF13"))).wrapper).toEqual(compiled.wrapper);
    const [old, routed, priority] = evaluateAbi3Scenario(moved,[
      ["LF1","RF13"], ["LF1","RF14"], ["LF1","RF14","LT4"],
    ]);
    expect(old?.outputs).toMatchObject({dpad:0,rs:[200,135]});
    expect(routed?.outputs).toMatchObject({dpad:2,ls:[128,128]});
    expect(priority?.outputs).toMatchObject({dpad:2,ls:[200,135]});
    const removed = assignAbi3DpadHold(imported,"RF13");
    expect(removed.effects).toEqual(imported.effects.filter(row => row !== abi3DpadHold(imported)?.effect));
    expect(removed.gates.rightStickDigital).toBe("original:RF13");
    expect(evaluateAbi3Scenario(removed,[["LF1","RF13"]])[0]?.outputs).toMatchObject({dpad:0,rs:[200,135]});

    const occupied = structuredClone(imported);
    occupied.effects.push({...abi3DpadHold(imported)!.effect, when:"original:RF14", priority:12});
    const ontoOccupied = assignAbi3DpadHold(occupied,"RF14");
    expect(abi3DpadHold(ontoOccupied)?.button).toBe("RF14");
    expect(assignAbi3DpadHold(ontoOccupied,"RF14").effects).toContainEqual(occupied.effects.at(-1));
  });

  it("removes a routing exception without changing the RF6–8 assignments, centering priority or shared condition", async () => {
    const source = setAbi3VisualBundle(blankAbi3Source(), "LF1", "", {...emptyAbi3Bundle(),directions:["leftStickRight"]});
    source.dpad = {routeToDpad:true,bypassLeftStick:true,suppressLeftStickDigital:true};
    source.predicates = [
      {name:"Stance",all:[],any:["original:RF6","original:RF7","original:RF8"],none:[]},
      {name:"Routing",all:["original:RF13"],any:[],none:["condition:Stance"]},
    ];
    source.gates.dpad = "condition:Routing";
    source.gates.rightStickDigital = "condition:Routing";
    source.assets.Center = [[128,128]];
    source.assets.Command = [[173,80]];
    source.effects.push(
      {target:"leftStick",priority:1,asset:"Command",when:"condition:Stance",modifiers:[],xSource:"neutralX",ySource:"neutralY"},
      {target:"leftStick",priority:18,asset:"Center",when:"original:RF13",modifiers:[],xSource:"neutralX",ySource:"neutralY"},
    );
    const repair = abi3UnblockedDpadHold(source)!;
    expect(repair.button).toBe("RF13");
    expect(repair.source).toEqual({...source,gates:{...source.gates,dpad:"original:RF13"}});
    expect(abi3DpadHold(repair.source)).toMatchObject({button:"RF13",effect:{priority:18}});
    const reopen = await decodeAbi3Wrapper((await compileNativeAbi3(repair.source)).wrapper, source.preprocessing);
    for (const command of ["RF6","RF7","RF8"]) {
      const inputs = [["LF1",command],["LF1",command,"RF13"],["LF1","RF13"]];
      const before = evaluateAbi3Scenario(source,inputs);
      const after = evaluateAbi3Scenario(reopen,inputs);
      expect(after.map(frame => frame.outputs.dpad)).toEqual([0,2,2]);
      expect(before.map(frame => frame.outputs.dpad)).toEqual([0,0,2]);
      expect(after.map(frame => frame.outputs.ls)).toEqual(before.map(frame => frame.outputs.ls));
    }
    source.predicates[1]!.all.push("original:RF14");
    expect(abi3UnblockedDpadHold(source)).toBeUndefined();
  });

  it("uses explicit nested holds and independent priority on each button, before SOCD", async () => {
    const original = blankAbi3Source();
    original.axisPolicies.lsHorizontal = "neutral";
    const base = setAbi3VisualBundle(original, "LF1", "", {directions:["leftStickLeft"],digital:["buttonA"],modifier:null});
    const right = createAbi3Layer(base, "Movement", "");
    const first = editAbi3LayerHold(right.source,right.layer,{parent:"",buttons:["LT3"]});
    const firstEdit = setAbi3VisualBundle(first,"RF1",right.layer,{directions:["leftStickRight"],digital:["buttonB"],modifier:null});
    const child = createAbi3Layer(firstEdit,"Nested",right.layer);
    const childHold = editAbi3LayerHold(child.source,child.layer,{parent:right.layer,buttons:["RF3","RF4"]});
    const childEdit = setAbi3VisualBundle(childHold,"RF1",child.layer,{directions:["leftStickRight","rightStickUp"],digital:["buttonY"],modifier:null});
    const other = createAbi3Layer(childEdit,"Independent","");
    const otherHold = editAbi3LayerHold(other.source,other.layer,{parent:"",buttons:["RT3"]});
    const final = setAbi3VisualBundle(otherHold,"LF1",other.layer,{directions:["leftStickLeft"],digital:["buttonX"],modifier:null});
    const text = JSON.stringify(final);
    await expect(compileNativeAbi3(text)).resolves.toBeTruthy();
    const [withoutParent, parent, both] = evaluateAbi3Scenario(text, [
      ["RF1","RF3","RF4"], ["RF1","LT3"], ["LF1","RF1","LT3","RF3","RF4","RT3"],
    ]);
    expect(withoutParent?.buttons).toEqual([]);
    expect(parent?.buttons).toEqual(["buttonB"]);
    expect(both?.buttons).toEqual(["buttonX","buttonY"]);
    expect(both?.axes.find(axis => axis.axis === "lsHorizontal")?.cleaned).toEqual([]);
    expect(both?.axes.find(axis => axis.axis === "rsVertical")?.cleaned).toEqual(["rightStickUp"]);
    const reordered = moveAbi3Override(final,"RF1",child.layer,1);
    expect(abi3BundleAt(reordered,"RF1",child.layer).digital).toEqual(["buttonY"]);
    expect(evaluateAbi3Scenario(JSON.stringify(reordered),[["LT3","RF1","RF3","RF4"]])[0]?.buttons).toEqual(["buttonB"]);
    expect(abi3BundleAt(reordered,"LF1",other.layer).digital).toEqual(["buttonX"]);
    expect(() => removeAbi3Layer(final,right.layer)).toThrow(/used by another rule/);
    const renamed = renameAbi3Layer(final,right.layer,"Traversal and movement");
    expect(abi3LayerName(renamed.layer)).toBe("Traversal and movement");
    expect(abi3LayerHold(renamed.source,child.layer)?.parent).toBe(renamed.layer);
    expect(evaluateAbi3Scenario(JSON.stringify(renamed.source),[both!.held])[0]?.buttons).toEqual(both?.buttons);
  });

  it("preserves blockers on a nested hold through rename and native compilation", async () => {
    const parent = createAbi3Layer(blankAbi3Source(), "Parent", "");
    const parentHold = editAbi3LayerHold(parent.source, parent.layer, {parent:"", buttons:["LT3"]});
    const child = createAbi3Layer(parentHold, "Alternate", parent.layer);
    const setup = {parent:parent.layer, buttons:["RF8","RF5"], blockedBy:["RF6","RF7"]};
    const childHold = editAbi3LayerHold(child.source, child.layer, setup);
    expect(abi3LayerHold(childHold, child.layer)).toEqual(setup);
    expect(() => editAbi3LayerHold(childHold, child.layer, {...setup, blockedBy:["RF8"]})).toThrow(/both required and blocked/);
    const assigned = setAbi3VisualBundle(childHold, "RF1", child.layer, {...emptyAbi3Bundle(), digital:["buttonX"]});
    const renamed = renameAbi3Layer(assigned, child.layer, "Shield alternate");
    expect(abi3LayerHold(renamed.source, renamed.layer)).toEqual(setup);
    const compiled = await compileNativeAbi3(renamed.source);
    const imported = await decodeAbi3Wrapper(compiled.wrapper, renamed.source.preprocessing);
    const held = ["RF1","RF8","RF5","LT3"];
    expect(evaluateAbi3Scenario(imported, [held, [...held, "RF6"], [...held, "RF7"], held, held.slice(0, -1)])
      .map(frame => frame.buttons)).toEqual([["buttonX"], [], [], ["buttonX"], []]);
  });

  it("reuses conditions in earlier rules, blocks cycles, and gates map eligibility after SOCD", async () => {
    const source = blankAbi3Source();
    source.axisPolicies.lsHorizontal = "neutral";
    source.assets.Held = [[203,128]];
    const layer = createAbi3Layer(source, "Alternate", "");
    const partner = createAbi3Condition(layer.source, "Partner");
    const populated = editAbi3Condition(partner.source, {name:partner.name, all:[], any:["original:RF5","original:RF15"], none:[]});
    const linked = editAbi3Condition(populated, {name:layer.layer, all:["original:RF8","condition:" + partner.name], any:[], none:["original:RF6"]});
    expect(linked.predicates.map(row => row.name)).toEqual([partner.name, layer.layer]);
    expect(() => editAbi3Condition(linked, {name:partner.name, all:["condition:" + layer.layer], any:[], none:[]})).toThrow(/depend on itself/);
    const renamed = renameAbi3Condition(linked, partner.name, "Either partner");
    const map = assignAbi3CoordinateRole(renamed.source, "Held", "rightStick");
    const assigned = setAbi3VisualBundle(map.source, "RF8", layer.layer, {...emptyAbi3Bundle(), modifier:map.role});
    const left = setAbi3VisualBundle(assigned, "LF3", "", {...emptyAbi3Bundle(), directions:["leftStickLeft"]});
    const right = setAbi3VisualBundle(left, "LF1", "", {...emptyAbi3Bundle(), directions:["leftStickRight"]});
    const effect = abi3AssignedStickMap(right, map.role)!;
    effect.when = "condition:" + renamed.layer;
    const gated = setAbi3EffectAxis(right, effect, "lsHorizontal", "active");
    expect(abi3AssignedStickMap(gated, map.role)?.requireAxes).toEqual(["lsHorizontal"]);
    expect(assignAbi3CoordinateRole(gated, "Held", "rightStick").role).toBe(map.role);
    expect(assignAbi3CoordinateRole(gated, "Held", "rightStick", null, true).role).not.toBe(map.role);
    await expect(compileNativeAbi3(gated)).resolves.toBeTruthy();
    expect(evaluateAbi3Scenario(gated, [
      ["RF8","LF1","RF5"], ["RF8","LF1","RF15"], ["RF8","LF1"],
      ["RF8","LF1","RF15","LF3"], ["RF8","LF1","RF15","RF6"],
    ]).map(frame => frame.outputs.rs)).toEqual([[203,128],[203,128],[128,128],[128,128],[128,128]]);
  });

  it("keeps a condition-only layer out of hold editing and inherits its required parent", () => {
    const root = createAbi3Layer(blankAbi3Source(), "Parent", "");
    const setup = editAbi3LayerHold(root.source, root.layer, {parent:"", buttons:["LT3"]});
    const child = createAbi3Layer(setup, "Child", root.layer);
    const reusable = createAbi3Condition(child.source, "Partner");
    const available = editAbi3Condition(reusable.source, {name:reusable.name, all:[], any:["original:RF5","original:RF15"], none:[]});
    const onlyCondition = editAbi3Condition(available, {name:child.layer, all:["condition:" + reusable.name], any:[], none:[]});
    expect(abi3LayerHold(onlyCondition, child.layer)).toBeUndefined();
    expect(() => editAbi3LayerHold(onlyCondition, child.layer, {parent:"", buttons:[], blockedBy:["RF6"]})).toThrow(/Rules & conditions/);
    const nested = editAbi3Condition(onlyCondition, {
      name:child.layer, all:["condition:" + root.layer], any:["original:RF5","original:RF15"], none:[],
    });
    const assigned = setAbi3VisualBundle(nested, "RF1", root.layer, {...emptyAbi3Bundle(), digital:["buttonA"]});
    expect(abi3BundleAt(assigned, "RF1", child.layer).digital).toEqual(["buttonA"]);
    const replaced = setAbi3VisualBundle(assigned, "RF1", child.layer, {...emptyAbi3Bundle(), digital:["buttonB"]});
    expect(evaluateAbi3Scenario(replaced, [["LT3","RF1"],["LT3","RF1","RF15"]]).map(frame => frame.buttons))
      .toEqual([["buttonA"],["buttonB"]]);
  });

  it("does not reuse a shared imported role for a guided single-stick assignment", () => {
    const source = blankAbi3Source();
    source.assets.Imported = Array.from({length:9},() => [150,151]);
    source.modifiers.push("Shared");
    source.effects.push(
      {target:"leftStick",priority:0,when:"true",modifiers:["Shared"],asset:"Imported",xSource:"lsX",ySource:"lsY"},
      {target:"rightStick",priority:0,when:"true",modifiers:["Shared"],asset:"Imported",xSource:"rsX",ySource:"rsY"},
    );
    const edited = assignAbi3CoordinateRole(source,"Imported","leftStick");
    expect(edited.role).not.toBe("Shared");
    const mapped = setAbi3VisualBundle(edited.source,"RF1","",{...emptyAbi3Bundle(),modifier:edited.role});
    const frame = evaluateAbi3Scenario(JSON.stringify(mapped),[["RF1"]])[0];
    expect(frame?.winners.leftStick.asset).toBe("Imported");
    expect(frame?.winners.rightStick.asset).toBe("Center");
  });

  it("reuses a native single-map assignment at the role limit and preserves its compiled bytes", async () => {
    const source = blankAbi3Source();
    source.modifiers = Array.from({length:16}, (_,index) => "Named" + index);
    source.assets.Held = [[128,51]];
    const role = source.modifiers[15]!;
    source.effects.push({target:"leftStick",priority:16,when:"true",modifiers:[role],asset:"Held",xSource:"neutralX",ySource:"neutralY"});
    source.groups.push({physical:"RF7",base:{...emptyAbi3Bundle(),modifier:role},overrides:[]});
    const {wrapper} = await compileNativeAbi3(source);
    const imported = await decodeAbi3Wrapper(wrapper,source.preprocessing);
    const held = imported.effects.find(row => row.priority === 16)!;
    const reused = assignAbi3CoordinateRole(imported,held.asset,"leftStick");
    expect(reused.role).toBe("m16");
    expect(reused.source).toBe(imported);
    expect((await compileNativeAbi3(reused.source)).wrapper).toEqual(wrapper);

    imported.effects.push({...held,priority:17,modifiers:["m15"]});
    expect(assignAbi3CoordinateRole(imported,held.asset,"leftStick","m16").role).toBe("m16");
    expect(assignAbi3CoordinateRole(imported,held.asset,"leftStick","m15").role).toBe("m15");
    expect(() => assignAbi3CoordinateRole(imported,held.asset,"leftStick")).toThrow(/multiple assignments/);
  });

  it("updates native table references, preserves all nine points and preserves unrelated imported edits", async () => {
    const original = blankAbi3Source();
    original.assets.Table = Array.from({length:9},(_,index) => [120+index,130-index]);
    const applied = assignAbi3CoordinateRole(original,"Table","leftStick");
    const mapped = setAbi3VisualBundle(applied.source,"LF3","",{...emptyAbi3Bundle(),modifier:applied.role});
    const baseline = abi3DesignProfile(mapped,"Profile");
    const design = structuredClone(baseline);
    const table = design.modifiers.find(row => row.modifier_id === "Table")!;
    table.label = "Low tilt";
    table.outputs_by_direction[5] = {raw_x:161,raw_y:99};
    const imported = structuredClone(mapped);
    imported.preprocessing.remaps = [{physical:"LF1",activates:"LF2"}];
    const merged = mergeAbi3Design(imported,baseline,design);
    const renamed = merged.ids.get("Table")!;
    expect(merged.source.preprocessing).toEqual(imported.preprocessing);
    expect(merged.source.groups).toEqual(mapped.groups);
    expect(merged.source.effects.find(effect => effect.modifiers.includes(applied.role))?.asset).toBe(renamed);
    expect(merged.source.assets[renamed]).toHaveLength(9);
    expect(merged.source.assets[renamed]?.[4]).toEqual([161,99]);
    await expect(compileNativeAbi3(JSON.stringify(merged.source))).resolves.toBeTruthy();
    const deleted = mergeAbi3Design(imported,baseline,{...design,modifiers:design.modifiers.filter(row => row !== table)}).source;
    expect(deleted.preprocessing).toEqual(imported.preprocessing);
    expect(abi3BundleAt(deleted,"LF3","").modifier).toBeNull();
    expect(deleted.assets.Table).toBeUndefined();
    imported.assets.Table![4] = [130,130];
    expect(() => mergeAbi3Design(imported,baseline,design)).toThrow(/changed in Controller/);
  });

  it("edits one fixed base fallback without changing the other stick or unrelated slots", async () => {
    const source = blankAbi3Source();
    for (const [physical,direction] of [["LF1","leftStickRight"],["RF1","rightStickRight"]] as const) {
      source.groups.push({physical, base:{...emptyAbi3Bundle(),directions:[direction]}, overrides:[]});
    }
    const baseline = abi3DesignProfile(source,"Profile");
    expect(baseline.modifiers.map(row => row.label)).toEqual(["Base left stick","Base right stick"]);
    expect(mergeAbi3Design(source,baseline,baseline).source).toEqual(source);
    const draft = structuredClone(baseline);
    draft.modifiers[0]!.outputs_by_direction[6] = {raw_x:218,raw_y:128};
    const next = mergeAbi3Design(source,baseline,draft).source;
    expect(next.effects[1]).toEqual(source.effects[1]);
    expect(next.assets.Center).toEqual([[128,128]]);
    const frame = evaluateAbi3Scenario(JSON.stringify(next),[["LF1","RF1"]])[0];
    expect(frame?.winners.leftStick.raw).toEqual([218,128]);
    expect(frame?.winners.rightStick.raw).toEqual([128,128]);
    expect(evaluateAbi3Scenario(JSON.stringify(next),[[]])[0]?.winners.leftStick.raw).toEqual([128,128]);
    await expect(compileNativeAbi3(JSON.stringify(next))).resolves.toBeTruthy();
  });

  it("preserves imported fallback axis routing when a shared nine-slot table is edited", () => {
    const source = blankAbi3Source();
    source.assets.Imported = Array.from({length:9},(_,i) => [120+i,127-i]);
    Object.assign(source.effects[0]!,{asset:"Imported",xSource:"rsX",ySource:"lsY"});
    Object.assign(source.effects[1]!,{asset:"Imported",xSource:"rsX",ySource:"rsY"});
    const baseline = abi3DesignProfile(source,"Profile");
    expect(baseline.modifiers.map(row => row.label)).toEqual(["Base left stick","Base right stick","Center"]);
    const draft = structuredClone(baseline);
    draft.modifiers[1]!.outputs_by_direction[5] = {raw_x:159,raw_y:163};
    const next = mergeAbi3Design(source,baseline,draft).source;
    expect(next.effects[0]).toEqual(source.effects[0]);
    expect(next.effects[1]).toMatchObject({priority:255,xSource:"rsX",ySource:"rsY"});
    expect(next.assets[next.effects[1]!.asset]?.[4]).toEqual([159,163]);
    expect(next.assets.Imported).toEqual(source.assets.Imported);
    source.assets.Imported[4] = [1,2];
    expect(() => mergeAbi3Design(source,baseline,draft)).toThrow(/Base right stick changed in Controller/);
  });

  it("keeps base values when a modifier that shares its table is edited", () => {
    const source = blankAbi3Source();
    source.assets.Shared = Array.from({length:9},() => [128,128]);
    Object.assign(source.effects[0]!,{asset:"Shared",xSource:"lsX",ySource:"lsY"});
    const assigned = assignAbi3CoordinateRole(source,"Shared","rightStick").source;
    const baseline = abi3DesignProfile(assigned,"Profile");
    const draft = structuredClone(baseline);
    draft.modifiers.find(row => row.modifier_id === "Shared")!.outputs_by_direction[5] = {raw_x:179,raw_y:101};
    const merged = mergeAbi3Design(assigned,baseline,draft).source;
    expect(merged.assets[merged.effects[0]!.asset]).toEqual(assigned.assets.Shared);
    expect(merged.assets.Shared?.[4]).toEqual([179,101]);
    expect(merged.effects[2]).toEqual(assigned.effects[2]);
  });

  it("deletes a guided map and its roles without clearing game buttons, directions, or layer replacements", async () => {
    const source = blankAbi3Source();
    source.assets.Held = Array.from({length: 9}, () => [128, 200]);
    Object.assign(source.effects[0]!, {asset: "Held", xSource: "lsX", ySource: "lsY"});
    const left = assignAbi3CoordinateRole(source, "Held", "leftStick");
    const right = assignAbi3CoordinateRole(left.source, "Held", "rightStick");
    const {source: layered, layer} = createAbi3Layer(right.source, "Alternate", "");
    const bound = setAbi3VisualBundle(layered, "RF1", "", {...emptyAbi3Bundle(), digital: ["buttonA"], modifier: left.role});
    const replacement = {...emptyAbi3Bundle(), directions: ["rightStickUp" as const]};
    const ready = setAbi3VisualBundle(bound, "RF1", layer, {...replacement, modifier: right.role});
    expect(abi3MapRemoval(ready, "Held").bindings).toEqual([{input: "RF1", layer: ""}, {input: "RF1", layer}]);

    const before = abi3DesignProfile(ready, "Profile");
    const after = {...before, modifiers: before.modifiers.filter(row => row.modifier_id !== "Held")};
    const merged = mergeAbi3Design(ready, before, after).source;
    expect(merged.assets.Held).toBeUndefined();
    expect(merged.modifiers).toEqual([]);
    expect(merged.effects).toHaveLength(2);
    expect(merged.assets[merged.effects[0]!.asset]).toEqual(ready.assets.Held);
    expect(abi3BundleAt(merged, "RF1", "")).toEqual({...emptyAbi3Bundle(), digital: ["buttonA"]});
    expect(abi3BundleAt(merged, "RF1", layer)).toEqual(replacement);
    expect(merged.groups[0]!.overrides).toHaveLength(1);
    await compileNativeAbi3(merged);

    const custom = structuredClone(ready);
    custom.effects[2]!.modifiers = [...custom.effects[2]!.modifiers, right.role];
    expect(abi3MapRemoval(custom, "Held").blockers.length).toBeGreaterThan(0);
    expect(() => mergeAbi3Design(custom, before, after)).toThrow(/used by a stick effect/);
    expect(custom.assets.Held).toBeDefined();
  });

  it("names the dependent sublayer when its hold reaches a parent through a helper", () => {
    const parent = createAbi3Layer(blankAbi3Source(), "Parent", "");
    const child = createAbi3Layer(parent.source, "Child", parent.layer);
    const source = editAbi3LayerHold(child.source, child.layer, {parent: parent.layer, buttons: ["RF1", "RF2", "RF3"]});
    const uses = abi3ConditionUses(source, parent.layer);
    expect(uses.conditions).toEqual([]);
    expect(uses.advanced).toEqual([expect.stringContaining("Child · Nested hold")]);
    expect(() => removeAbi3Layer(source, parent.layer)).toThrow(/used by another rule/);
  });
});
