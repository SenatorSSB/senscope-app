import { profileSchema } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import {
  createDefaultProfile,
  ensureProfileHasModifier,
  exportProfileJson,
  importProfileJson,
  upsertProfileAssignment
} from "../profile";
import {
  archiveLocalProfileLibraryRecord,
  buildLocalProfileLibraryRecord,
  deleteLocalProfileLibraryRecord,
  listLocalProfileLibraryRecords,
  loadLocalProfileLibraryRecord,
  localProfileLibraryStorageKey,
  localProfileLibraryVersion,
  saveProfileToLocalLibrary,
  type LocalProfileLibraryStateV1,
  type StorageLike
} from ".";

describe("local profile library", () => {
  it("saves the current neutral Profile JSON snapshot with wrapper metadata", () => {
    const storage = new MemoryStorage();
    const profile = createAssignedProfile();

    const saved = saveProfileToLocalLibrary(profile, {
      storage,
      createId: () => "local-1",
      now: () => new Date("2026-06-30T10:00:00.000Z")
    });

    expect(saved.status).toBe("success");
    if (saved.status !== "success") {
      throw new Error("expected save success");
    }

    expect(saved.record).toEqual({
      local_id: "local-1",
      saved_at: "2026-06-30T10:00:00.000Z",
      profile_id: "senscope-profile-test-left-stick",
      profile_format_version: 1,
      dataset_id: "test-left-stick",
      assignment_count: 1,
      payload: profile
    });

    const stored = JSON.parse(storage.getItem(localProfileLibraryStorageKey) ?? "");
    expect(stored).toMatchObject({
      version: localProfileLibraryVersion,
      records: [saved.record]
    });
  });

  it("lists saved local records newest first", () => {
    const storage = new MemoryStorage();
    const oldProfile = createAssignedProfile("old-profile");
    const newProfile = createAssignedProfile("new-profile");

    saveProfileToLocalLibrary(oldProfile, {
      storage,
      createId: () => "local-old",
      now: () => new Date("2026-06-30T10:00:00.000Z")
    });
    saveProfileToLocalLibrary(newProfile, {
      storage,
      createId: () => "local-new",
      now: () => new Date("2026-06-30T11:00:00.000Z")
    });

    const result = listLocalProfileLibraryRecords(storage);

    expect(result.status).toBe("success");
    expect(result.records.map((record) => record.local_id)).toEqual([
      "local-new",
      "local-old"
    ]);
  });

  it("loads a saved profile that can pass the existing import and repair path", () => {
    const storage = new MemoryStorage();
    const zeroModifierProfile = {
      ...createDefaultProfile("other-dataset"),
      profile_id: "zero-modifier-profile",
      modifiers: []
    };
    const saved = saveProfileToLocalLibrary(zeroModifierProfile, {
      storage,
      createId: () => "local-zero",
      now: () => new Date("2026-06-30T10:00:00.000Z")
    });

    expect(saved.status).toBe("success");

    const loaded = loadLocalProfileLibraryRecord("local-zero", { storage });

    expect(loaded.status).toBe("success");
    if (loaded.status !== "success") {
      throw new Error("expected load success");
    }

    const imported = importProfileJson(exportProfileJson(loaded.record.payload));

    expect(imported.status).toBe("success");
    if (imported.status !== "success") {
      throw new Error("expected import success");
    }
    expect(imported.profile.dataset_id).toBe("other-dataset");
    expect(ensureProfileHasModifier(imported.profile).modifiers).toHaveLength(1);
  });

  it("deletes a saved local profile", () => {
    const storage = new MemoryStorage();
    const profile = createAssignedProfile();

    saveProfileToLocalLibrary(profile, {
      storage,
      createId: () => "local-1",
      now: () => new Date("2026-06-30T10:00:00.000Z")
    });

    const deleted = deleteLocalProfileLibraryRecord("local-1", { storage });

    expect(deleted.status).toBe("success");
    expect(deleted.records).toEqual([]);
    expect(storage.getItem(localProfileLibraryStorageKey)).toBeNull();
  });

  it("archives a reusable design without an identity link and preserves it when other designs are saved or removed", () => {
    const storage = new MemoryStorage();
    const profile = createAssignedProfile();
    saveProfileToLocalLibrary(profile, { storage, createId: () => "archived" });

    expect(archiveLocalProfileLibraryRecord("archived", { storage })).toMatchObject({ status: "success", records: [] });
    expect(loadLocalProfileLibraryRecord("archived", { storage }).status).toBe("not_found");

    saveProfileToLocalLibrary(profile, { storage, createId: () => "other" });
    expect(listLocalProfileLibraryRecords(storage).records.map(record => record.local_id)).toEqual(["other"]);
    deleteLocalProfileLibraryRecord("other", { storage });

    expect(listLocalProfileLibraryRecords(storage, true).records).toMatchObject([
      { local_id: "archived", payload: profile, archived: true },
    ]);
  });

  it("ignores invalid stored records without hiding valid records", () => {
    const storage = new MemoryStorage();
    const validRecord = buildLocalProfileLibraryRecord(createAssignedProfile(), {
      createId: () => "local-valid",
      now: () => new Date("2026-06-30T10:00:00.000Z")
    });
    const duplicateRecord = buildLocalProfileLibraryRecord(createAssignedProfile(), {
      createId: () => "local-valid",
      now: () => new Date("2026-06-30T11:00:00.000Z")
    });
    const mismatchedMetadata = {
      ...buildLocalProfileLibraryRecord(createAssignedProfile(), {
        createId: () => "local-mismatch",
        now: () => new Date("2026-06-30T12:00:00.000Z")
      }),
      assignment_count: 99
    };
    const invalidPayload = {
      local_id: "local-invalid-payload",
      saved_at: "2026-06-30T13:00:00.000Z",
      profile_id: "broken",
      profile_format_version: 1,
      dataset_id: "test-left-stick",
      assignment_count: 0,
      payload: {
        profile_id: "missing-fields"
      }
    };

    storage.setItem(
      localProfileLibraryStorageKey,
      JSON.stringify({
        version: localProfileLibraryVersion,
        records: [
          validRecord,
          duplicateRecord,
          mismatchedMetadata,
          invalidPayload
        ]
      })
    );

    const result = listLocalProfileLibraryRecords(storage);

    expect(result.status).toBe("success");
    expect(result.invalidRecordCount).toBe(3);
    expect(result.records).toEqual([validRecord]);
    expect(result.message).toBe("3 invalid local library records ignored.");
  });

  it("handles malformed and unsupported wrappers defensively", () => {
    const storage = new MemoryStorage();

    storage.setItem(localProfileLibraryStorageKey, "{not json");
    expect(listLocalProfileLibraryRecords(storage)).toMatchObject({
      status: "success",
      records: [],
      invalidRecordCount: 1
    });

    storage.setItem(
      localProfileLibraryStorageKey,
      JSON.stringify({
        version: 2,
        records: []
      })
    );
    expect(listLocalProfileLibraryRecords(storage)).toMatchObject({
      status: "success",
      records: [],
      invalidRecordCount: 1
    });

    storage.setItem(
      localProfileLibraryStorageKey,
      JSON.stringify({
        version: localProfileLibraryVersion,
        records: "not-an-array"
      })
    );
    expect(listLocalProfileLibraryRecords(storage)).toMatchObject({
      status: "success",
      records: [],
      invalidRecordCount: 1
    });
  });

  it("surfaces storage unavailable, read, write, quota, and remove failures", () => {
    expect(listLocalProfileLibraryRecords(null)).toMatchObject({
      status: "storage_unavailable",
      message:
        "Local browser library unavailable. Use export/import to move profiles manually."
    });
    expect(saveProfileToLocalLibrary(createAssignedProfile(), { storage: null }))
      .toMatchObject({
        status: "storage_unavailable",
        message:
          "Local browser library save failed. Storage may be unavailable or full. Use export/import to move profiles manually."
      });
    expect(
      listLocalProfileLibraryRecords(new ThrowingStorage({ getItem: true }))
    ).toMatchObject({
      status: "storage_error",
      message:
        "Local browser library read failed. Use export/import to move profiles manually."
    });
    expect(
      saveProfileToLocalLibrary(createAssignedProfile(), {
        storage: new ThrowingStorage({ setItem: true })
      })
    ).toMatchObject({
      status: "storage_error",
      message:
        "Local browser library save failed. Storage may be unavailable or full. Use export/import to move profiles manually."
    });

    const quotaStorage = new ThrowingStorage({ setItem: true });
    expect(
      saveProfileToLocalLibrary(createAssignedProfile(), {
        storage: quotaStorage
      })
    ).toMatchObject({
      status: "storage_error"
    });

    const removeStorage = new ThrowingStorage({ removeItem: true });
    const record = buildLocalProfileLibraryRecord(createAssignedProfile(), {
      createId: () => "local-1",
      now: () => new Date("2026-06-30T10:00:00.000Z")
    });
    removeStorage.values.set(
      localProfileLibraryStorageKey,
      JSON.stringify({
        version: localProfileLibraryVersion,
        records: [record]
      } satisfies LocalProfileLibraryStateV1)
    );
    expect(deleteLocalProfileLibraryRecord("local-1", { storage: removeStorage }))
      .toMatchObject({
        status: "storage_error",
        message:
          "Local browser library delete failed. Storage may be unavailable. Use export/import to move profiles manually."
      });
  });

  it("keeps library metadata out of neutral Profile JSON export and import", () => {
    const storage = new MemoryStorage();
    const profile = createAssignedProfile();
    const saved = saveProfileToLocalLibrary(profile, {
      storage,
      createId: () => "local-1",
      now: () => new Date("2026-06-30T10:00:00.000Z")
    });

    expect(saved.status).toBe("success");
    if (saved.status !== "success") {
      throw new Error("expected save success");
    }

    const exported = exportProfileJson(saved.record.payload);
    const parsed = JSON.parse(exported);

    expect(profileSchema.parse(parsed)).toEqual(profile);
    expect(exported).not.toContain("local_id");
    expect(exported).not.toContain("saved_at");
    expect(exported).not.toContain("assignment_count");

    const wrapperImport = importProfileJson(
      JSON.stringify({
        version: localProfileLibraryVersion,
        records: [saved.record]
      })
    );

    expect(wrapperImport.status).toBe("error");
  });

  it("stores only validated neutral Profile JSON payload fields", () => {
    const storage = new MemoryStorage();
    const profile = {
      ...createAssignedProfile(),
      local_id: "should-not-persist",
      saved_at: "2026-06-30T10:00:00.000Z",
      assignment_count: 99,
      output_id: "left_stick:test-output",
      effective_x: 5,
      effective_y: 8,
      semantic_review: {
        summary: "dataset/runtime facts only"
      },
      semantic_review_report: {
        kind: "senscope.profile_semantic_review_report.v1"
      }
    };

    const saved = saveProfileToLocalLibrary(
      profile as Parameters<typeof saveProfileToLocalLibrary>[0],
      {
        storage,
        createId: () => "local-1",
        now: () => new Date("2026-06-30T10:00:00.000Z")
      }
    );

    expect(saved.status).toBe("success");
    if (saved.status !== "success") {
      throw new Error("expected save success");
    }

    expect(saved.record.payload).toEqual(createAssignedProfile());
    expect(saved.record.payload).not.toHaveProperty("semantic_review");
    expect(saved.record.payload).not.toHaveProperty("semantic_review_report");
    expect(saved.record.payload).not.toHaveProperty("output_id");
    expect(saved.record.payload).not.toHaveProperty("local_id");

    const exported = exportProfileJson(saved.record.payload);
    expect(exported).not.toContain("semantic_review");
    expect(exported).not.toContain("semantic_review_report");
    expect(exported).not.toContain("output_id");
    expect(exported).not.toContain("local_id");
    expect(exported).not.toContain("saved_at");
    expect(exported).not.toContain("assignment_count");
  });

  it("surfaces load not-found and storage read failures safely", () => {
    const storage = new MemoryStorage();
    const profile = createAssignedProfile();

    saveProfileToLocalLibrary(profile, {
      storage,
      createId: () => "local-1",
      now: () => new Date("2026-06-30T10:00:00.000Z")
    });

    expect(loadLocalProfileLibraryRecord("missing-record", { storage })).toMatchObject({
      status: "not_found",
      message:
        "Local browser library profile is unavailable or invalid. Use export/import to move profiles manually."
    });

    expect(
      loadLocalProfileLibraryRecord("local-1", {
        storage: new ThrowingStorage({ getItem: true })
      })
    ).toMatchObject({
      status: "storage_error",
      message:
        "Local browser library load failed. Storage may be unavailable. Use export/import to move profiles manually."
    });
  });

  it("rejects schema-invalid payloads before saving", () => {
    const result = saveProfileToLocalLibrary(
      {
        ...createAssignedProfile(),
        profile_id: ""
      },
      {
        storage: new MemoryStorage()
      }
    );

    expect(result).toMatchObject({
      status: "validation_error",
      message: "Local browser library save failed because the profile is invalid."
    });
  });
});

class MemoryStorage implements StorageLike {
  readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

class ThrowingStorage extends MemoryStorage {
  constructor(
    private readonly failures: Partial<
      Record<"getItem" | "setItem" | "removeItem", boolean>
    >
  ) {
    super();
  }

  override getItem(key: string): string | null {
    if (this.failures.getItem) {
      throw new Error("read failed");
    }

    return super.getItem(key);
  }

  override setItem(key: string, value: string): void {
    if (this.failures.setItem) {
      throw new Error("write failed");
    }

    super.setItem(key, value);
  }

  override removeItem(key: string): void {
    if (this.failures.removeItem) {
      throw new Error("remove failed");
    }

    super.removeItem(key);
  }
}

function createAssignedProfile(profileId?: string) {
  return {
    ...upsertProfileAssignment(createDefaultProfile("test-left-stick"), {
      directionKey: 5,
      rawCoord: {
        raw_x: 0,
        raw_y: 11
      }
    }),
    ...(profileId === undefined
      ? {}
      : {
          profile_id: profileId
        })
  };
}
