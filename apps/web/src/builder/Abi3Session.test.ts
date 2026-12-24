import { describe, expect, it } from "vitest";
import { exportAbi3GlyphProject } from "@senscope/glyph-project";
import { Abi3Session } from "./Abi3Session";
import type { ProjectCatalog } from "./custody";

async function open(catalog: ProjectCatalog = {current:[],bundles:[]}) {
  const handles: Array<string | undefined> = [];
  const session = new Abi3Session({
    catalog: async () => catalog,
    originals: async () => [],
    storage: (_id, expected) => {
      handles.push(expected);
      const handle = "revision-" + handles.length;
      return {
        committedHandle: handle,
        commit: async () => handle, publishCurrent: async () => undefined,
        current: async () => undefined, recoverBundle: async () => undefined,
      };
    },
  });
  expect(await session.inspectNewAbi3Profile({plate:1,settings:{name:"First",rank:0,backends:[1]}})).toBe(true);
  expect(session.applyAbi3Candidate()).toBe(true);
  const initial = session.getSnapshot().abi3Working!;
  const bytes = await exportAbi3GlyphProject(initial.project);
  const inspect = () => session.inspectBackup("backup.json", async () => bytes.slice().buffer);
  const edit = () => session.editAbi3Project(initial.generation,{
    package_settings:{...initial.project.package_settings,name:"Edited"},
  });
  return {session, initial, inspect, edit, handles};
}

describe("ABI3 profile session", () => {
  it("does not keep a valid candidate after a rejected file or an unavailable local ID", async () => {
    const {session,initial,inspect} = await open();
    await inspect();
    const wrong = {...initial.project, native_format_version: 99};
    await session.inspectBackup("unsupported.json", async () => new TextEncoder().encode(JSON.stringify(wrong)).buffer);
    expect(session.applyAbi3Candidate()).toBe(false);
    expect(session.getSnapshot().diagnostic?.code).toBe("INVALID_ABI3_PROJECT");
    await inspect();
    await session.inspectLocal("absent", "current-project");
    expect(session.applyAbi3Candidate()).toBe(false);
    expect(session.getSnapshot().diagnostic?.code).toBe("PROFILE_UNAVAILABLE");
    expect(session.getSnapshot().abi3Working).toBe(initial);
  });

  it("rejects a stale inspection after a new edit and ignores a cancelled file read", async () => {
    const {session,inspect,edit,initial} = await open();
    await inspect();
    expect(await edit()).toBe(true);
    expect(session.applyAbi3Candidate()).toBe(false);
    const pending = session.inspectBackup("slow.json", async () => (await exportAbi3GlyphProject(initial.project)).slice().buffer);
    session.cancelOpenCandidate();
    await pending;
    expect(session.applyAbi3Candidate()).toBe(false);
    expect(session.getSnapshot().abi3Working?.project.package_settings.name).toBe("Edited");
  });

  it("tracks the current save when switching to an external revision of the same project", async () => {
    const {session,inspect,edit,handles} = await open();
    expect(await session.saveAbi3Working()).toBe(true);
    expect(await edit()).toBe(true);
    await inspect();
    expect(await session.saveAbi3Working()).toBe(true);
    expect(session.applyAbi3Candidate()).toBe(true);
    expect(session.getSnapshot().abi3Working?.project.package_settings.name).toBe("First");
    expect(await session.saveAbi3Working()).toBe(true);
    expect(handles).toEqual([undefined, "revision-1", "revision-2"]);
  });
});
