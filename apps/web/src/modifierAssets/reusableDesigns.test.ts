import { afterEach, expect, it, vi } from "vitest";
import {
  archiveLocalProfileLibraryRecord,
  listLocalProfileLibraryRecords,
  saveProfileToLocalLibrary,
} from "../appState";
import { DesignerSession } from "../workspaces/designerSession";
import { availableReusableDesignRevisions, studyIdentityKey } from "./reusableDesigns";
import type { RevisionRecord, RevisionRegistry } from "./registry";

afterEach(() => vi.unstubAllGlobals());

it("hides archived designs from selection without losing their pinned revision or other copies", async () => {
  const { webcrypto } = await vi.importActual<{ webcrypto: Crypto }>("node:crypto");
  vi.stubGlobal("crypto", webcrypto);
  const records: RevisionRecord[] = [];
  const registry: RevisionRegistry = {
    load: async () => records,
    admit: async record => {
      records.push(record);
      return records;
    },
  };
  const session = new DesignerSession({ documentId: "archive-test", name: "Synthetic design" }, registry);
  session.add("My reusable map");
  const modifierId = session.getSnapshot().modifierId;
  await session.saveReusable(modifierId);

  const [study] = listLocalProfileLibraryRecords().records;
  expect(study).toBeDefined();
  const [published] = records;
  expect(published).toBeDefined();
  const copy = saveProfileToLocalLibrary(study!.payload, { createId: () => "second-study" });
  expect(copy.status).toBe("success");
  localStorage.setItem(studyIdentityKey("second-study"), JSON.stringify({
    localId: "second-study",
    revisions: { [modifierId]: published!.revision },
  }));
  const unrelated = {
    ...published!,
    revision: { ...published!.revision, lineage_id: "unrelated" },
  };

  expect(archiveLocalProfileLibraryRecord(study!.local_id).status).toBe("success");
  expect(availableReusableDesignRevisions(records)).toEqual([published]);
  expect(archiveLocalProfileLibraryRecord("second-study").status).toBe("success");
  expect(availableReusableDesignRevisions([...records, unrelated])).toEqual([unrelated]);
  expect(await registry.load()).toEqual([published]);

  await session.saveReusable(modifierId);
  expect(availableReusableDesignRevisions(records)).toEqual([published]);
  expect(records).toHaveLength(1);
  expect(listLocalProfileLibraryRecords().records).toHaveLength(1);
});
