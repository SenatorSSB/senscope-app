import { describe, expect, it } from "vitest";
import { planProfileWrites, glyphRenameProblem, glyphSlotProblem, mergeGuardedOrder, planGlyphDraft, planGuardedOrder, projectGlyphDraft, type GlyphDraftAction } from "./glyphManagementDraft";

const row = (id: number, rank: number, name: string) => Object.freeze({ identity: { id }, rank, name });
const ids = (rows: readonly { identity: { id: number } }[]) => rows.map((item) => item.identity.id);

describe("Glyph management draft", () => {
  const capacity = {configRows:29, configLimit:30, records:63, recordLimit:64, rgbSlots:1, rgbLimit:1};
  const lighting = new Set([1]);
  const install = {settings:{}};
  const lit = {settings:{rgb:[1]}};
  it("counts UTF-8 bytes and rejects names that cannot round-trip", () => {
    expect(glyphRenameProblem("é".repeat(8)+"A")).toBeUndefined();
    expect(glyphRenameProblem("é".repeat(9))).toContain("18 bytes");
    for (const name of ["", "A\0B", "\ud800"]) expect(glyphRenameProblem(name)).toBeTruthy();
  });

  it("checks both config and record capacity without charging updates for new slots", () => {
    expect(glyphSlotProblem(capacity, [install, {...lit,target:{id:1}}], lighting)).toBeUndefined();
    for (const free of [{configRows:1}, {records:1}]) {
      expect(glyphSlotProblem({...capacity,...free}, [install,install], lighting)).toContain("profile slots");
    }
  });

  it("checks the peak lighting use in device write order", () => {
    const removeLights = {...install,target:{id:1}};
    const addLights = {...lit,target:{id:2}};
    expect(glyphSlotProblem(capacity, [removeLights,lit], lighting)).toContain("lighting slots");
    expect(glyphSlotProblem(capacity, [addLights,removeLights], lighting)).toContain("lighting slots");
    expect(glyphSlotProblem(capacity, [removeLights,addLights], lighting)).toBeUndefined();
  });

  it("projects local changes and restores the previous draft on undo", () => {
    const saved = [row(3, 10, "Third"), row(1, 0, "First"), row(2, 5, "Second")];
    const actions = [
      { kind: "move", id: 2, direction: -1 },
      { kind: "rename", id: 1, name: "Renamed" },
      { kind: "delete", id: 3 },
    ] as const;
    expect(projectGlyphDraft(saved, actions).map((entry) => entry.name)).toEqual(["Second", "Renamed"]);
    expect(projectGlyphDraft(saved, actions.slice(0, -1)).map((entry) => entry.name)).toEqual(["Second", "Renamed", "Third"]);
    expect(projectGlyphDraft(saved, []).map((entry) => entry.name)).toEqual(["First", "Second", "Third"]);
    expect(saved.map((entry) => entry.name)).toEqual(["Third", "First", "Second"]);
  });

  it("keeps independent renames and reorders before the final delete", () => {
    const saved = [row(1, 3, "First"), row(2, 9, "Second"), row(3, 11, "Third")];
    expect(planGlyphDraft(saved, [
      { kind: "move", id: 2, direction: -1 },
      { kind: "rename", id: 1, name: "Renamed" },
      { kind: "rename", id: 3, name: "Unneeded rename" },
      { kind: "delete", id: 3 },
    ])).toEqual([
      { kind: "rename", id: 1, name: "Renamed" },
      { kind: "reorder", id: 2, rank: 2 },
      { kind: "delete", id: 3 },
    ]);
  });

  it("coalesces actions that return to the saved names and order", () => {
    const saved = [row(1, 1, "First"), row(2, 1, "Second")];
    expect(planGlyphDraft(saved, [
      { kind: "move", id: 2, direction: -1 },
      { kind: "rename", id: 1, name: "Other" },
      { kind: "rename", id: 1, name: "First" },
      { kind: "move", id: 2, direction: 1 },
    ])).toEqual([]);
  });

  it("plans a rename and reorder against the ranks and names written by staged replacements", () => {
    const saved = [row(1, 0, "First"), row(2, 1, "Second")];
    expect(planGlyphDraft(saved, [
      { kind: "move", id: 2, direction: -1 },
      { kind: "rename", id: 2, name: "Second" },
    ], new Map([[2, {name:"From replacement", rank:100}]]))).toEqual([
      { kind: "rename", id: 2, name: "Second" },
      { kind: "reorder", id: 1, rank: 101 },
    ]);
  });

  it("uses the same replacement ranks in the preview and an older controller’s position change", () => {
    const saved = [row(1, 10, "First"), row(2, 20, "Second")];
    const settings = new Map([[2, {name:"Second", rank:0}]]);
    const actions = [{kind:"position", id:2, position:1}] as const;
    expect(planGlyphDraft(saved, actions, settings)).toEqual([{kind:"reorder", id:2, rank:11}]);
  });

  it("replays moves against the preview when a replacement is subsequently removed", () => {
    const saved = [row(1,0,"A"), row(2,1,"B"), row(3,2,"C")];
    const actions = [{kind:"position", id:2, position:1}, {kind:"delete", id:1}] as const;
    const profile = {target:{id:1}, local:{profile:{projectId:"local"}}, settings:{name:"Updated A",rank:3}};
    const {writes,replacements,retainedProjects} = planProfileWrites([profile], new Set([1]));
    expect(writes).toEqual([]);
    expect(retainedProjects.has("local")).toBe(true);
    const preview = projectGlyphDraft([row(1,3,"Updated A"),saved[1]!,saved[2]!], actions);
    expect(ids(preview)).toEqual([3,2]);
    const changes = planGlyphDraft(saved,actions,replacements);
    expect(changes).toEqual([{kind:"reorder",id:2,rank:3},{kind:"delete",id:1}]);
    expect(planProfileWrites([profile],new Set()).writes).toEqual([profile]);
  });

  it("plans one guarded order and includes new managed profiles in their current slots", () => {
    const saved = [row(1, 0, "First"), row(2, 1, "Second"), row(3, 10, "Third")];
    const actions = [{kind:"move", id:3, direction:-1}, {kind:"delete", id:1}] as const;
    expect(planGlyphDraft(saved, actions, undefined, true)).toEqual([{kind:"delete", id:1}]);
    expect(planGuardedOrder(saved, actions)).toEqual({kind:"order", ids:[3,2]});
    expect(mergeGuardedOrder([saved[1]!, row(4,5,"New"), saved[2]!], [3,2])).toEqual([3,4,2]);
    expect(() => mergeGuardedOrder([saved[2]!], [3,2])).toThrow("membership changed");
  });

  it.each([
    [0, 0, 1, 2, 0xffffffff],
    [0, 1, 0xfffffffd, 0xfffffffe, 0xffffffff],
    [0xffffffff, 0xffffffff, 0xffffffff, 0xffffffff, 0xffffffff],
  ])("produces the requested order with tied or exhausted ranks %j", (...ranks) => {
    const saved = ranks.map((rank, index) => row(index + 1, rank, `Profile ${index + 1}`));
    const actions: GlyphDraftAction[] = [
      { kind: "move", id: 5, direction: -1 },
      { kind: "move", id: 5, direction: -1 },
      { kind: "move", id: 1, direction: 1 },
      { kind: "move", id: 1, direction: 1 },
      { kind: "move", id: 4, direction: -1 },
    ];
    const updated = new Map<number, number>();
    for (const edit of planGlyphDraft(saved, actions)) {
      if (edit.kind === "reorder") updated.set(edit.id, edit.rank);
    }
    const final = saved.map((item) => ({ ...item, rank: updated.get(item.identity.id) ?? item.rank }));
    expect(final.every((item) => item.rank >= 0 && item.rank <= 0xffffffff)).toBe(true);
    expect(new Set(final.map((entry) => entry.rank)).size).toBe(saved.length);
    expect(ids(projectGlyphDraft(final, []))).toEqual(ids(projectGlyphDraft(saved, actions)));
  });
});
