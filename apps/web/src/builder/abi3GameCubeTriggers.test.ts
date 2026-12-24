import { describe, expect, it } from "vitest";
import { compileNativeAbi3, decodeAbi3Wrapper, evaluateAbi3Scenario, type Abi3DigitalOutput } from "@senscope/glyph-native";
import { blankAbi3Source } from "@senscope/glyph-project";
import { abi3GuidedTriggerEditor, abi3TriggerAuthoringSource, withAbi3GameCubeTriggers } from "./abi3GameCubeTriggers";

const bundle = (...digital: Abi3DigitalOutput[]) => ({ digital, directions: [], modifier: null });

describe("automatic GameCube trigger presses", () => {
  it("matches each selected whole bundle, including shadowed layers, aliases and release", async () => {
    const source = blankAbi3Source();
    source.predicates = [
      {name: "Suppress", all: ["original:RT1"], any: [], none: []},
      {name: "SwitchToRight", all: ["original:RT2"], any: [], none: []},
    ];
    source.preprocessing.remaps = [{physical: "LF1", activates: "none"}];
    source.groups = [
      {physical: "LF1", base: bundle("triggerLDigital"), overrides: [
        {predicate: "SwitchToRight", priority: 80, bundle: bundle("triggerRDigital")},
        {predicate: "Suppress", priority: 20, bundle: bundle("buttonA")},
      ]},
      ...["LF6", "LF5", "LF4", "LF3", "LF2", "RF1"].map(physical => ({physical, base: bundle("triggerLDigital"), overrides: []})),
    ];
    const derived = withAbi3GameCubeTriggers(source);
    const compiled = await compileNativeAbi3(derived);
    const imported = await decodeAbi3Wrapper(compiled.wrapper, source.preprocessing);
    const inputs = ["LF1", "LF2", "LF3", "LF4", "LF5", "LF6", "RF1", "RT1", "RT2"];
    const holds = Array.from({length: 1 << inputs.length}, (_, mask) => inputs.filter((_, bit) => mask & (1 << bit)));
    for (const frame of evaluateAbi3Scenario(imported, holds)) {
      expect(frame.outputs.triggers).toEqual([
        frame.buttons.includes("triggerLDigital") ? 254 : 0,
        frame.buttons.includes("triggerRDigital") ? 254 : 0,
      ]);
    }
    const editable = abi3TriggerAuthoringSource(imported);
    expect(editable.triggers).toEqual([]);
    expect(editable.predicates).toHaveLength(2);
    expect((await compileNativeAbi3(withAbi3GameCubeTriggers(editable))).wrapper).toEqual(compiled.wrapper);
    editable.groups = editable.groups.filter(group => group.physical !== "LF1");
    expect(evaluateAbi3Scenario(withAbi3GameCubeTriggers(editable), [["LF1", "RT2"]])[0]?.outputs.triggers).toEqual([0, 0]);
  });

  it("keeps explicit analog behavior and supplies only the ordinary side without a rule", () => {
    const source = blankAbi3Source();
    source.groups = [{physical: "LF1", base: bundle("triggerLDigital", "triggerRDigital"), overrides: []}];
    source.triggers = [{target: "triggerL", priority: 0, when: "original:LF1", value: 140}];
    const derived = withAbi3GameCubeTriggers(source);
    expect(derived.triggers[0]).toBe(source.triggers[0]);
    expect(evaluateAbi3Scenario(derived, [["LF1"], []]).map(frame => frame.outputs.triggers)).toEqual([[140, 254], [0, 0]]);
    expect(abi3TriggerAuthoringSource(derived).triggers).toEqual(source.triggers);
  });

  it("moves a reconstructed layered shield at its imported strength, across saving and reopening", async () => {
    const source = blankAbi3Source();
    source.groups = [
      {physical: "LT1", base: bundle("triggerLDigital"), overrides: []},
      {physical: "RF14", base: bundle("triggerRDigital"), overrides: []},
      {physical: "LT2", base: bundle(), overrides: [
        {predicate: "Shield", priority: 12, bundle: bundle("triggerLDigital", "triggerRDigital")},
      ]},
    ];
    source.predicates = [
      {name: "Shield", all: ["original:LT2"], any: [], none: ["original:RF3"]},
      {name: "RightPress", all: [], any: ["original:RF14", "condition:Shield"], none: []},
      {name: "LeftPress", all: [], any: ["original:LT1", "condition:Shield"], none: []},
    ];
    source.triggers = [
      {target: "triggerL", priority: 8, when: "condition:LeftPress", value: 140},
      {target: "triggerR", priority: 2, when: "condition:RightPress", value: 140},
    ];
    const {wrapper} = await compileNativeAbi3(source);
    const imported = await decodeAbi3Wrapper(wrapper, source.preprocessing);
    const editor = abi3GuidedTriggerEditor(imported);
    expect(editor.source.triggers).toEqual([]);
    expect(editor.source.predicates).toHaveLength(1);
    expect(editor.apply(structuredClone(editor.source))).toEqual(imported);
    expect((await compileNativeAbi3(editor.apply(editor.source))).wrapper).toEqual(wrapper);

    const cleared = structuredClone(editor.source);
    cleared.groups.find(row => row.physical === "RF14")!.base = bundle();
    const moved = abi3GuidedTriggerEditor(editor.apply(cleared));
    const edited = structuredClone(moved.source);
    edited.groups.push({physical: "LF1", base: bundle("triggerRDigital"), overrides: []});
    const saved = await compileNativeAbi3(moved.apply(edited));
    const reopened = await decodeAbi3Wrapper(saved.wrapper, source.preprocessing);
    const holds = [["RF14"], ["LT1"], ["LF1"], ["LT2"], ["RF3", "LT2"], []];
    expect(evaluateAbi3Scenario(reopened, holds).map(frame => frame.outputs.triggers))
      .toEqual([[0, 0], [140, 0], [0, 140], [140, 140], [0, 0], [0, 0]]);
    const layerEditor = abi3GuidedTriggerEditor(reopened);
    const layerEdit = structuredClone(layerEditor.source);
    layerEdit.predicates[0]!.all = ["original:RT3"];
    layerEdit.groups.find(row => row.physical === "LT2")!.overrides[0]!.bundle = bundle("triggerRDigital");
    const changedLayer = layerEditor.apply(layerEdit);
    expect(evaluateAbi3Scenario(changedLayer, [["RT3"], ["LT2"], ["RT3", "LT2"], ["LT1"]])
      .map(frame => frame.outputs.triggers)).toEqual([[0, 0], [0, 0], [0, 140], [140, 0]]);
  });

  it("only updates existing linked presses while GameCube is disabled", () => {
    const source = blankAbi3Source();
    source.groups = [{physical: "LT1", base: bundle("triggerLDigital"), overrides: []}];
    source.triggers = [{target: "triggerL", priority: 7, when: "original:LT1", value: 140}];
    const moved = [{physical: "LT4", base: bundle("triggerLDigital", "triggerRDigital"), overrides: []}];
    const options = {gameCubeEnabled: false};
    const editor = abi3GuidedTriggerEditor(source, options);
    expect(editor.apply({...editor.source, groups: moved}).triggers)
      .toEqual([{target: "triggerL", priority: 7, when: "original:LT4", value: 140}]);

    source.triggers[0]!.when = "original:RF1";
    const independent = abi3GuidedTriggerEditor(source, options);
    expect(independent.apply({...independent.source, groups: moved}).triggers).toEqual(source.triggers);
  });

  it("keeps an imported full-strength priority during separate clear and reassign edits", async () => {
    const source = blankAbi3Source();
    source.groups = [{physical:"LT1", base:bundle("triggerLDigital"), overrides:[]}];
    source.triggers = [{target:"triggerL", priority:7, when:"original:LT1", value:254}];
    const options = {gameCubeEnabled:false};
    const editor = abi3GuidedTriggerEditor(abi3TriggerAuthoringSource(source), options);
    const cleared = editor.apply({...editor.source, groups:[]});
    const snapshot = await compileNativeAbi3(cleared);
    const reopened = await decodeAbi3Wrapper(snapshot.wrapper, source.preprocessing);
    const next = abi3GuidedTriggerEditor(reopened, options);
    const moved = next.apply({...next.source, groups:[{physical:"LT4", base:bundle("triggerLDigital"), overrides:[]}]});
    expect(moved.triggers).toEqual([{target:"triggerL", priority:7, when:"original:LT4", value:254}]);
    expect(withAbi3GameCubeTriggers(moved).triggers).toEqual(moved.triggers);
    expect(evaluateAbi3Scenario(moved, [["LT1"], ["LT4"]]).map(frame => frame.outputs.triggers))
      .toEqual([[0, 0], [254, 0]]);
  });

  it("retains a custom press strength after the last assignment is cleared and reopened", async () => {
    const source = blankAbi3Source();
    source.groups = [{physical: "RF14", base: bundle("triggerRDigital"), overrides: []}];
    source.triggers = [{target: "triggerR", priority: 7, when: "original:RF14", value: 140}];
    const editor = abi3GuidedTriggerEditor(source);
    const cleared = editor.apply({...editor.source, groups: []});
    const snapshot = await compileNativeAbi3(cleared);
    const reopened = await decodeAbi3Wrapper(snapshot.wrapper, source.preprocessing);
    const moved = abi3GuidedTriggerEditor(reopened);
    expect(moved.source.triggers).toEqual([]);
    expect(evaluateAbi3Scenario(reopened, [["RF14"]])[0]?.outputs.triggers).toEqual([0, 0]);
    const result = moved.apply({...moved.source, groups: [{physical: "LF1", base: bundle("triggerRDigital"), overrides: []}]});
    expect(result.triggers).toEqual([{target: "triggerR", priority: 7, when: "original:LF1", value: 140}]);
    expect(evaluateAbi3Scenario(result, [["LF1"], ["RF14"]]).map(frame => frame.outputs.triggers)).toEqual([[0, 140], [0, 0]]);
  });

  it("exposes independent modes and keeps shared trigger predicates available to their other users", () => {
    const source = blankAbi3Source();
    source.groups = ["LF1", "RF14"].map(physical => ({physical, base: bundle("triggerRDigital"), overrides: []}));
    source.predicates = [{name: "Shared", all: [], any: ["original:LF1", "original:RF14"], none: []}];
    source.gates.dpad = "condition:Shared";
    source.triggers = [
      {target: "triggerL", priority: 1, when: "false", value: 70},
      {target: "triggerR", priority: 5, when: "condition:Shared", value: 140},
      {target: "triggerL", priority: 2, when: "original:RT1", value: 20},
    ];
    const editor = abi3GuidedTriggerEditor(source);
    expect(editor.source.predicates).toEqual(source.predicates);
    expect(editor.source.triggers).toEqual([source.triggers[0], source.triggers[2]]);
    expect(editor.apply(structuredClone(editor.source))).toEqual(source);
    const edited = editor.apply({...editor.source, groups: []});
    expect(edited.gates).toEqual(source.gates);
    expect(edited.predicates).toContainEqual(source.predicates[0]);
    expect(evaluateAbi3Scenario(edited, [["RT1"], ["RF14"]]).map(frame => frame.outputs.triggers)).toEqual([[20, 0], [0, 0]]);
    const disabled = {...source, groups: [], triggers: [source.triggers[0]!]};
    expect(abi3GuidedTriggerEditor(disabled).source.triggers).toEqual(disabled.triggers);
  });
});
