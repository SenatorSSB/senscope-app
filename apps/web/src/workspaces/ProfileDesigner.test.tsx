import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { captureModifierRevision } from "@senscope/modifier-assets";
import { listLocalProfileLibraryRecords } from "../appState";
import {
  type RevisionRecord,
  type RevisionRegistry,
} from "../modifierAssets/registry";
import {
  createIndexedDataset,
  testDatasetDescriptor,
} from "../test/datasetFixtures";
import { DesignerSession } from "./designerSession";
import { ProfileDesigner } from "./ProfileDesigner";
import { Abi3ScenarioInspector } from "./Abi3ScenarioInspector";
import { abi3BaseDesignStick, abi3DesignProfile, mergeAbi3Design } from "./abi3Designer";
import { assignAbi3CoordinateRole } from "./abi3VisualModel";
import { blankAbi3Source } from "@senscope/glyph-project";

function memoryRegistry(): RevisionRegistry & { records: RevisionRecord[] } {
  const records: RevisionRecord[] = [];
  return {
    records,
    load: async () => records,
    admit: async (record) => {
      records.push(record);
      return records;
    },
  };
}
const options = {
  documentId: "project-id",
  name: "Fox",
  datasetId: testDatasetDescriptor.datasetId,
};
beforeEach(async () => {
  const { webcrypto } = await vi.importActual<{ webcrypto: Crypto }>(
    "node:crypto",
  );
  vi.stubGlobal("crypto", webcrypto);
});
afterEach(() => vi.unstubAllGlobals());

describe("Profile IDE modifier design", () => {
  it("shows which applied offsets will replace each direction before ignoring vertical input", async () => {
    const source = blankAbi3Source();
    const initial = abi3DesignProfile(source, "Fox", options.datasetId);
    const session = new DesignerSession({...options, documentId:"copy-three", profileAdapter:{
      initial, baseStick:abi3BaseDesignStick,
      stage:(_, profile, selected) => ({profile,selected,ids:new Map()}),
    }}, memoryRegistry());
    session.add("Asymmetric");
    const id = session.getSnapshot().modifierId;
    for (const key of [1,2,3,4,5,6,7,8,9] as const)
      session.apply(id, key, {raw_x:128+key, raw_y:128-key}, false);
    session.select(id, 7);
    render(<ProfileDesigner session={session} datasetDescriptor={testDatasetDescriptor}
      loadDataset={async () => createIndexedDataset()} />);
    fireEvent.click(await screen.findByRole("button", {name:/^Direction tools/}));
    const choices = within(screen.getByRole("group", {name:"Copy applied offsets from"}));
    expect(choices.getByRole("button",{name:"Up"}).getAttribute("aria-pressed")).toBe("true");
    const before = session.getSnapshot().profile;
    const table = within(screen.getByRole("table", {name:"Outputs after ignoring vertical input"}));
    for (const [label, start] of [["Up",7],["Down",1],["No vertical input",4]] as const) {
      fireEvent.click(choices.getByRole("button",{name:label}));
      for (const n of [start,start+1,start+2]) expect(table.getByText("X +"+n+", Y -"+n)).toBeTruthy();
    }
    expect(session.getSnapshot().profile).toBe(before);
    fireEvent.click(screen.getByRole("button",{name:"Use these three offsets for all 9 inputs"}));
    const outputs = session.getSnapshot().profile.modifiers.find(m=>m.modifier_id===id)!.outputs_by_direction;
    expect(Object.values(outputs)).toEqual([4,5,6,4,5,6,4,5,6].map(n=>({raw_x:128+n,raw_y:128-n})));
    expect(screen.queryByText("Files and sources")).toBeNull();
    expect(screen.queryByText("Download study")).toBeNull();
  });

  it("copies the selected base stick exactly or starts centered and lets users select the assignment stick", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
    const source = blankAbi3Source();
    source.assets.Right = [
      [0,91],[128,91],[231,91],[29,128],[128,128],[245,128],[29,211],[128,211],[245,211],
    ];
    source.effects[1] = {target:"rightStick",priority:255,when:"true",modifiers:[],asset:"Right",xSource:"rsX",ySource:"rsY"};
    const initial = abi3DesignProfile(source,"Fox",options.datasetId);
    const session = new DesignerSession({
      ...options, documentId:"copy-base-stick",
      profileAdapter:{initial,baseStick:abi3BaseDesignStick,stage:(before, after, selected) => {
        const merged = mergeAbi3Design(source, before, after);
        return {profile:abi3DesignProfile(merged.source,"Fox",options.datasetId),selected:merged.ids.get(selected)!,ids:merged.ids};
      }},
    }, memoryRegistry());
    const assign = vi.fn();
    render(<ProfileDesigner session={session} datasetDescriptor={testDatasetDescriptor}
      loadDataset={async () => createIndexedDataset()} onAssignModifier={assign} />);
    fireEvent.change(await screen.findByLabelText("Modifier name"), {target:{value:"Right map"}});
    fireEvent.click(within(screen.getByRole("group",{name:"Starting stick"})).getByRole("button",{name:"Right stick"}));
    fireEvent.click(screen.getByRole("button", {name:/^Add$/}));
    const created = session.getSnapshot().profile.modifiers.at(-1)!;
    expect(created.outputs_by_direction).toEqual(initial.modifiers[1]?.outputs_by_direction);
    expect(created.symmetry_mode).toBe("NONE");
    const allOutputs = screen.getByRole("region", {name: "All directions while held"});
    expect(within(allOutputs).getByText("X -128, Y -37")).toBeTruthy();
    act(() => { expect(session.applyProfileEdits()).toBe(true); });
    expect(within(screen.getByRole("group",{name:"Assign to stick"})).getByRole("button",{name:"Right stick"}).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(screen.getByRole("group",{name:"Preview stick"})).getByRole("button",{name:"Left stick"}));
    fireEvent.click(screen.getByRole("button", {name:"Assign to a button"}));
    expect(assign).toHaveBeenLastCalledWith(session.getSnapshot().modifierId,"rightStick");

    fireEvent.click(screen.getByRole("button", {name:"Add modifier"}));
    fireEvent.change(screen.getByLabelText("Modifier name"), {target:{value:"Centered map"}});
    fireEvent.click(screen.getByRole("radio", {name:"Start centered"}));
    fireEvent.click(screen.getByRole("button", {name:/^Add$/}));
    const centered = session.getSnapshot().profile.modifiers.at(-1)!;
    expect(Object.values(centered.outputs_by_direction)).toEqual(Array.from({length:9},() => ({raw_x:128,raw_y:128})));
  });

  it("labels Review buttons with the assignments currently selected by the active layer", () => {
    const source = blankAbi3Source();
    source.predicates.push({name:"Shift",all:["original:RF2"],any:[],none:[]});
    source.groups.push({
      physical:"RF1",
      base:{digital:["buttonA"],directions:[],modifier:null},
      overrides:[{priority:0,predicate:"Shift",bundle:{digital:["buttonX"],directions:["leftStickUp"],modifier:null}}],
    });
    render(<Abi3ScenarioInspector source={JSON.stringify(source)} plate="Everything" />);
    const layout = within(screen.getByRole("group", {name:"Press or release a button"}));
    const button = layout.getByRole("button", {name:/^RF1$/});
    expect(button.getAttribute("aria-description")).toBe("Assignment A");
    fireEvent.click(layout.getByRole("button", {name:/^RF2$/}));
    expect(button.getAttribute("aria-description")).toBe("Assignment X · L↑ · Layer Shift");
    expect(screen.getByRole("row", {name:"Active sublayers Shift"})).toBeTruthy();
    fireEvent.click(button);
    expect(screen.getByRole("row", {name:"Game buttons Digital X"})).toBeTruthy();
    fireEvent.click(layout.getByRole("button", {name:/^RF2$/}));
    expect(button.getAttribute("aria-description")).toBe("Assignment A");
  });

  it("keeps raw right-stick designs usable when the left-stick dataset fails to load", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
    const source = blankAbi3Source();
    source.assets.Tilt = Array.from({length:9}, () => [128,128]);
    const nativeSource = assignAbi3CoordinateRole(source,"Tilt","rightStick").source;
    const initial = abi3DesignProfile(nativeSource,"Fox",options.datasetId);
    const session = new DesignerSession({
      ...options, documentId:"raw-right-stick",
      profileAdapter:{initial,baseStick:abi3BaseDesignStick,stage:() => ({profile:initial,selected:"Tilt",ids:new Map()})},
    }, memoryRegistry());
    render(<ProfileDesigner session={session} nativeSource={nativeSource} datasetDescriptor={testDatasetDescriptor}
      loadDataset={async () => { throw new Error("Dataset missing"); }} />);

    expect(await screen.findByText("Dataset missing")).toBeTruthy();
    const list = within(screen.getByRole("group",{name:"Select modifier"}));
    fireEvent.click(list.getByRole("button",{name:"Base right stick"}));
    expect(screen.getByLabelText("Raw controller coordinate map")).toBeTruthy();
    expect(await screen.findByText(/Right-stick geometry could not be loaded/)).toBeTruthy();
    expect(screen.queryByRole("region",{name:"Smash goals"})).toBeNull();
    fireEvent.click(list.getByRole("button",{name:"Tilt"}));
    expect(screen.getByLabelText("Raw controller coordinate map")).toBeTruthy();
    expect(screen.queryByText("Dataset missing")).toBeNull();
    expect(screen.queryByRole("region",{name:"Smash goals"})).toBeNull();
    expect(await screen.findByText(/Right-stick geometry could not be loaded/)).toBeTruthy();
    const previewStick = within(screen.getByRole("group",{name:"Preview stick"}));
    fireEvent.click(previewStick.getByRole("button",{name:"Left stick"}));
    expect(await screen.findByText("Dataset missing")).toBeTruthy();
    fireEvent.click(within(screen.getByRole("group",{name:"Preview stick"})).getByRole("button",{name:"Right stick"}));
    expect(screen.getByLabelText("Raw controller coordinate map")).toBeTruthy();
    expect(await screen.findByText(/Right-stick geometry could not be loaded/)).toBeTruthy();
  });

  it("persists an explicit ABI3 center only after the profile save completes", () => {
    const source = blankAbi3Source();
    source.assets.Tilt = Array.from({length: 9}, () => [128, 128]);
    const initial = abi3DesignProfile(source, "Fox", options.datasetId);
    const abi3Options = {
      ...options,
      documentId: "center-marker",
      profileAdapter: {
        initial,
        stage: () => ({profile: initial, selected: "Tilt", ids: new Map()}),
      },
    };
    const session = new DesignerSession(abi3Options, memoryRegistry());
    const tilt = initial.modifiers.find(row => row.modifier_id === "Tilt")!;
    expect(session.isDirectionAssigned(tilt, 5)).toBe(true);
    expect(session.isDirectionAssigned(tilt, 8)).toBe(false);
    session.apply("Tilt", 8, {raw_x: 128, raw_y: 128}, true);
    expect(session.applyProfileEdits()).toBe(true);
    expect(session.getSnapshot().centerAssignmentsPending).toBe(true);
    expect(new DesignerSession(abi3Options, memoryRegistry()).isDirectionAssigned(tilt, 8)).toBe(false);
    session.confirmProfileSaved();
    expect(session.getSnapshot().centerAssignmentsPending).toBe(false);
    expect(new DesignerSession(abi3Options, memoryRegistry()).isDirectionAssigned(tilt, 8)).toBe(true);
  });

  it("keeps manual preview, exact target, local save and explicit version adoption separate", async () => {
    const registry = memoryRegistry();
    const session = new DesignerSession(options, registry);
    session.add("Modifier 1");
    render(
      <ProfileDesigner
        session={session}
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={async () => createIndexedDataset()}
      />,
    );
    const apply = await screen.findByRole("button", {
      name: "Apply to Modifier 1 · 5",
    });
    expect(apply.hasAttribute("disabled")).toBe(true);
    fireEvent.change(screen.getByLabelText("X offset"), {
      target: { value: "-129" },
    });
    fireEvent.change(screen.getByLabelText("Y offset"), {
      target: { value: "5" },
    });
    expect(apply.hasAttribute("disabled")).toBe(true);
    fireEvent.change(screen.getByLabelText("X offset"), {
      target: { value: "3" },
    });
    expect(screen.getByText(/Offset ready to apply/)).toBeTruthy();
    expect(
      session.getSnapshot().profile.modifiers[0]?.outputs_by_direction,
    ).toEqual({ "5": { raw_x: 128, raw_y: 128 } });
    fireEvent.click(apply);
    expect(
      session.getSnapshot().profile.modifiers[0]?.outputs_by_direction,
    ).toEqual({ "5": { raw_x: 131, raw_y: 133 } });
    expect(listLocalProfileLibraryRecords().records).toHaveLength(0);
    await act(async () => {
      expect(await session.save()).toBe(true);
    });
    expect(session.getSnapshot().saveState).toBe("Saved locally");
    expect(listLocalProfileLibraryRecords().records).toHaveLength(1);
    expect(registry.records).toHaveLength(1);
    const restored = new DesignerSession(options, registry);
    expect(restored.getSnapshot().profile).toEqual(
      session.getSnapshot().profile,
    );
    const unrelated = new DesignerSession(
      { ...options, documentId: "different-project-id" },
      registry,
    );
    expect(unrelated.getSnapshot().profile.modifiers).toHaveLength(0);
  });

  it("reopens an immutable study with its exact original predecessor, even after another save", async () => {
    const registry = memoryRegistry();
    const session = new DesignerSession(options, registry);
    session.add("Modifier 1");
    session.apply("modifier-1", 6, { raw_x: 145, raw_y: 118 });
    expect(await session.save()).toBe(true);
    const study = session.getSnapshot().lastSavedStudy!;
    const original = registry.records[0]!.revision;
    for (const x of [147, 149]) {
      const open = new DesignerSession(
        { ...options, documentId: study.local_id, study },
        registry,
      );
      open.apply("modifier-1", 6, { raw_x: x, raw_y: 118 });
      expect(await open.save()).toBe(true);
      const successor = registry.records.at(-1)!.revision;
      expect(successor.lineage_id).toBe(original.lineage_id);
      expect(successor.predecessor_revision_id).toBe(original.revision_id);
    }
  });

  it("previews a compatible zone on both maps while keeping both goals and the assigned offset", async () => {
    const session = new DesignerSession(options, memoryRegistry());
    session.add("Modifier 1");
    session.apply("modifier-1", 5, { raw_x: 130, raw_y: 131 });
    expect(await session.save()).toBe(true);
    const original = session.getSnapshot().profile;
    render(<ProfileDesigner session={session} datasetDescriptor={testDatasetDescriptor}
      loadDataset={async () => createIndexedDataset()} />);
    async function numericTarget(label: string) {
      fireEvent.click(within(await screen.findByRole("group",{name:label + " category"})).getByRole("button",{name:"Numeric targets"}));
      return within(screen.getByRole("region", {name:label + " numeric target"}));
    }
    async function range(label: string, min: string, max: string) {
      const target = await numericTarget(label);
      fireEvent.click(target.getByRole("button",{name:"Within a range"}));
      fireEvent.change(target.getByLabelText("Lower bound"), {target:{value:min}});
      fireEvent.change(target.getByLabelText("Upper bound"), {target:{value:max}});
    }
    await range("Goal", "-120", "-80");
    fireEvent.click(screen.getByRole("button",{name:"Add goal"}));
    await range("Goal 2", "80", "120");
    fireEvent.click(screen.getByRole("button",{name:"Add goal"}));
    fireEvent.click((await numericTarget("Goal 3")).getByRole("button",{name:"Magnitude"}));
    fireEvent.click(screen.getByRole("button",{name:"Find coordinates"}));
    const overlap = within(await screen.findByRole("region",{name:"Goal overlap"}));
    expect(overlap.getByText("At most 1 of 2 requirements match at one offset.")).toBeTruthy();
    expect(overlap.getByText("Ranking preferences only order the matches.")).toBeTruthy();
    fireEvent.click(overlap.getByRole("button",{name:"Preview without Effective X 80 to 120 · 1 offset"}));
    fireEvent.click(screen.getByRole("button",{name:"Show effective output"}));
    expect(screen.getByRole("group",{name:"Reachable effective output"})).toBeTruthy();
    expect(within(screen.getByLabelText("Map legend")).getByText("Effective X -120 to -80")).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Return to previous map"}));
    expect(screen.queryByText(/^Previewing Effective X/)).toBeNull();
    expect(within(screen.getByRole("region",{name:"Goal 2 numeric target"})).getByLabelText("Lower bound")).toHaveProperty("value","80");
    expect(session.getSnapshot().profile).toEqual(original);
    expect(session.getSnapshot().dirty).toBe(false);
    const third = within(screen.getByRole("group",{name:"Goal 3 category"}));
    expect(third.queryByRole("button",{name:"Attacks"})).toBeNull();
    fireEvent.click(third.getByRole("button",{name:"Other gameplay"}));
    fireEvent.click(within(screen.getByRole("group",{name:"Goal 3 context"})).getByRole("button",{name:"Crouching movement"}));
    fireEvent.click(within(screen.getByRole("group",{name:"Goal 3"})).getAllByRole("button",{name:"Crawl"})[0]!);
    expect(screen.getByText("The required gameplay source is unavailable in this dataset.")).toBeTruthy();
    expect(screen.getByRole("button",{name:"Find coordinates"}).hasAttribute("disabled")).toBe(true);
    expect(screen.queryByRole("region",{name:"Goal overlap"})).toBeNull();
    expect(screen.getByText("Source unavailable")).toBeTruthy();
    expect(screen.queryByText("No offset matches all displayed goals.")).toBeNull();
  });

  it("uses the real solver, clears a previous recommendation on a changed query, and never retargets manual text", async () => {
    const session = new DesignerSession(options, memoryRegistry());
    session.add("Modifier 1");
    expect(await session.save()).toBe(true);
    render(
      <ProfileDesigner
        session={session}
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={async () => createIndexedDataset()}
      />,
    );
    const category = await screen.findByRole("group", { name: "Goal category" });
    fireEvent.click(within(category).getByRole("button", { name: "Numeric targets" }));
    const goal = within(screen.getByRole("region", { name: "Goal numeric target" }));
    fireEvent.click(goal.getByRole("button", { name: "Minimize" }));
    fireEvent.click(screen.getByRole("button", { name: "Find coordinates" }));
    await screen.findByText(/^Selected offset X/);
    const apply = screen.getByRole("button", {
      name: "Apply to Modifier 1 · 5",
    });
    expect(apply.hasAttribute("disabled")).toBe(false);
    fireEvent.click(goal.getByRole("button", { name: "Maximize" }));
    expect(apply.hasAttribute("disabled")).toBe(true);
    expect(screen.queryByText(/^Selected offset X/)).toBeNull();
    fireEvent.change(screen.getByLabelText("X offset"), {
      target: { value: "-16" },
    });
    fireEvent.change(screen.getByLabelText("Y offset"), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^6.*Right$/ }));
    expect(
      screen
        .getByRole("button", { name: "Apply to Modifier 1 · 6" })
        .hasAttribute("disabled"),
    ).toBe(true);
    expect(session.getSnapshot().dirty).toBe(false);
  });

  it("starts from the exact pinned content and saves a successor without changing that pin", async () => {
    const revision = await captureModifierRevision(
      {
        content_version: 1,
        label: "Tilt",
        outputs_by_direction: { "6": { raw_x: 187, raw_y: 128 } },
        symmetry_mode: "NONE",
      },
      { lineage_id: "l", revision_id: "old" },
    );
    const registry = memoryRegistry();
    const session = new DesignerSession({ ...options, revision }, registry);
    session.apply("l", 5, { raw_x: 131, raw_y: 133 });
    expect(await session.save()).toBe(true);
    expect(registry.records[0]?.revision.predecessor_revision_id).toBe("old");
    expect(
      registry.records[0]?.revision.content.outputs_by_direction["5"],
    ).toEqual({ raw_x: 131, raw_y: 133 });
    const pinnedAgain = new DesignerSession({ ...options, revision }, registry);
    expect(
      pinnedAgain.getSnapshot().profile.modifiers[0]?.outputs_by_direction["5"],
    ).toBeUndefined();
  });

  it("mirrors the three left/right pairs independently of neutral and edits just the chosen pair in an asymmetric import", async () => {
    const source = blankAbi3Source();
    source.assets.Tilt = [[96,82],[128,82],[160,82],[96,169],[128,169],[160,169],[96,174],[128,174],[160,174]];
    const design = () => abi3DesignProfile(source, "Mirror", options.datasetId);
    expect(design().modifiers.find(row => row.modifier_id === "Tilt")?.symmetry_mode).toBe("MIRROR_HORIZONTAL");
    source.assets.Tilt[0] = [95,81];
    source.assets.Tilt[3] = [75,102];
    const initial = design();
    const before = initial.modifiers.find(row => row.modifier_id === "Tilt")!;
    expect(before.symmetry_mode).toBe("NONE");
    const session = new DesignerSession({...options, profileAdapter: {initial, baseStick:abi3BaseDesignStick, stage:vi.fn()}}, memoryRegistry());
    session.select("Tilt",4);
    render(<ProfileDesigner session={session} datasetDescriptor={testDatasetDescriptor} loadDataset={async () => createIndexedDataset()} />);
    const mode = await screen.findByRole("checkbox", {name:"Edit all nine independently"});
    expect(mode).toHaveProperty("checked",true);
    fireEvent.click(mode);
    expect(mode).toHaveProperty("checked",false);
    expect(session.getSnapshot().direction).toBe(6);
    expect(session.getSnapshot().dirty).toBe(false);
    fireEvent.change(screen.getByLabelText("X offset"), {target:{value:"42"}});
    fireEvent.click(screen.getByRole("button",{name:"Apply to Tilt · 6"}));
    expect(session.getSnapshot().profile.modifiers.find(row => row.modifier_id === "Tilt")?.outputs_by_direction).toEqual({
      ...before.outputs_by_direction, 4:{raw_x:86,raw_y:169}, 6:{raw_x:170,raw_y:169},
    });
    fireEvent.click(screen.getByRole("checkbox",{name:"Edit all nine independently"}));
    fireEvent.click(screen.getByRole("button",{name:"4 - Left"}));
    fireEvent.click(screen.getByRole("button",{name:"Base left stick"}));
    expect(session.getSnapshot().direction).toBe(6);
    expect(screen.getByRole("checkbox",{name:"Edit all nine independently"})).toHaveProperty("checked",false);
  });

  it("preserves explicit independent editing after reopening numerically symmetric points", async () => {
    const registry = memoryRegistry();
    const session = new DesignerSession(options, registry);
    session.add("Modifier 1");
    session.apply("modifier-1", 6, {raw_x:168, raw_y:173}, true);
    session.apply("modifier-1", 4, {raw_x:88, raw_y:173});
    expect(await session.save()).toBe(true);
    const reopened = new DesignerSession(options, registry);
    const initial = reopened.getSnapshot().profile.modifiers[0]!;
    expect(initial.symmetry_mode).toBe("NONE");
    expect(initial.outputs_by_direction["4"]).toEqual({raw_x:88,raw_y:173});
    reopened.apply("modifier-1", 6, {raw_x:144, raw_y:173});
    const updated = reopened.getSnapshot().profile.modifiers[0]!;
    expect(updated.outputs_by_direction["4"]).toEqual(initial.outputs_by_direction["4"]);
    expect(updated.outputs_by_direction["5"]).toEqual({raw_x:128,raw_y:128});
  });

  it("keeps an empty design after save and gives a newly created modifier a separate lineage", async () => {
    const registry = memoryRegistry();
    const session = new DesignerSession(options, registry);
    expect(session.getSnapshot().profile.modifiers).toHaveLength(0);
    session.add("Tilt");
    const original = session.getSnapshot().modifierId;
    expect(await session.save()).toBe(true);
    session.remove(original);
    expect(await session.save()).toBe(true);

    const reopened = new DesignerSession(options, registry);
    expect(reopened.getSnapshot().profile.modifiers).toHaveLength(0);
    reopened.add("Tilt");
    expect(reopened.getSnapshot().modifierId).not.toBe(original);
    expect(await reopened.save()).toBe(true);
    expect(registry.records[1]?.revision.lineage_id).not.toBe(registry.records[0]?.revision.lineage_id);
  });

  it("preserves drafts when storage fails and leaves intervening edits dirty during an async save", async () => {
    let release!: () => void;
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    const registry = memoryRegistry();
    registry.admit = async () => {
      await hold;
      return [];
    };
    const session = new DesignerSession(options, registry);
    session.add("Modifier 1");
    session.apply("modifier-1", 6, { raw_x: 155, raw_y: 121 });
    const save = session.save();
    expect(session.getSnapshot().saveState).toBe("Saving…");
    session.apply("modifier-1", 6, { raw_x: 156, raw_y: 121 });
    release();
    expect(await save).toBe(false);
    expect(session.getSnapshot().dirty).toBe(true);
    vi.mocked(window.localStorage.setItem).mockImplementationOnce(() => {
      throw new Error("quota");
    });
    expect(await session.save()).toBe(false);
    expect(session.getSnapshot().saveState).toBe("Could not save");
    expect(
      session.getSnapshot().profile.modifiers[0]?.outputs_by_direction["6"]
        ?.raw_x,
    ).toBe(156);
    session.discard();
    expect(
      session.getSnapshot().profile.modifiers[0]?.outputs_by_direction["6"]
        ?.raw_x,
    ).toBe(155);
  });
});
