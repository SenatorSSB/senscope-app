import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  buildLocalProfileLibraryRecord,
  listLocalProfileLibraryRecords,
  localProfileLibraryStorageKey,
  localProfileLibraryVersion,
  type LocalProfileLibraryStateV1,
  type StorageLike
} from "../appState";
import { createIndexedDataset } from "../test/datasetFixtures";
import {
  createDefaultProfile,
  exportProfileJson,
  upsertProfileAssignment
} from ".";
import { LocalProfileLibraryPanel } from "./LocalProfileLibraryPanel";

describe("LocalProfileLibraryPanel", () => {
  it("shows compact local-only copy without share URL or network controls", () => {
    const fetchMock = vi.fn();
    const restoreFetch = replaceFetch(fetchMock);
    const storage = new MemoryStorage();

    try {
      render(
        <LocalProfileLibraryPanel
          dataset={createIndexedDataset()}
          profile={createAssignedProfile()}
          storage={storage}
          onExportMessage={vi.fn()}
          onImportProfile={vi.fn()}
        />
      );

      expect(screen.getByText("Local browser library")).toBeTruthy();
      expect(screen.getByText(/Stored only in this browser\/device/)).toBeTruthy();
      expect(screen.getByText(/Not cloud sync/)).toBeTruthy();
      expect(screen.getByText(/Not public sharing/)).toBeTruthy();
      expect(screen.getByText(/Not vendor\/controller file/)).toBeTruthy();
      expect(
        screen.getByText(/Use export\/import to move profiles manually/)
      ).toBeTruthy();
      expect(screen.queryByText(/share URL/i)).toBeNull();
      expect(screen.queryByRole("link", { name: /share|public|cloud|account/i }))
        .toBeNull();
      expect(
        screen.queryByRole("button", {
          name: /share|publish|cloud|sync|account|sign in/i
        })
      ).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "Save current profile" }));
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      restoreFetch();
    }
  });

  it("keeps save, load, copy, download, and delete actions local-only", async () => {
    const fetchMock = vi.fn();
    const restoreFetch = replaceFetch(fetchMock);
    const originalClipboard = navigator.clipboard;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const writeText = vi.fn().mockResolvedValue(undefined);
    const createObjectURL = vi.fn((blob: Blob | MediaSource) => {
      void blob;
      return "blob:local-only";
    });
    const revokeObjectURL = vi.fn();
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const storage = new MemoryStorage();
    const onImportProfile = vi.fn();

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText
      }
    });
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL
    });

    try {
      render(
        <LocalProfileLibraryPanel
          dataset={createIndexedDataset()}
          profile={createAssignedProfile("test-left-stick", "local-only-profile")}
          storage={storage}
          onExportMessage={vi.fn()}
          onImportProfile={onImportProfile}
        />
      );

      fireEvent.click(screen.getByRole("button", { name: "Save current profile" }));
      fireEvent.click(
        screen.getByRole("button", {
          name: "Load local-only-profile from Local browser library"
        })
      );
      fireEvent.click(
        screen.getByRole("button", {
          name: "Copy neutral JSON for local-only-profile"
        })
      );
      fireEvent.click(
        screen.getByRole("button", {
          name: "Download neutral JSON for local-only-profile"
        })
      );
      fireEvent.click(
        screen.getByRole("button", {
          name: "Delete local-only-profile from Local browser library"
        })
      );

      await waitFor(() => {
        expect(writeText).toHaveBeenCalledTimes(1);
      });
      expect(onImportProfile).toHaveBeenCalledTimes(1);
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:local-only");
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
      Object.defineProperty(URL, "createObjectURL", {
        configurable: true,
        value: originalCreateObjectURL
      });
      Object.defineProperty(URL, "revokeObjectURL", {
        configurable: true,
        value: originalRevokeObjectURL
      });
      anchorClick.mockRestore();
      restoreFetch();
    }
  });

  it("saves, lists, loads, and deletes a local profile", () => {
    const storage = new MemoryStorage();
    const onImportProfile = vi.fn();
    const onExportMessage = vi.fn();
    const profile = createAssignedProfile("test-left-stick", "current-profile");

    render(
      <LocalProfileLibraryPanel
        dataset={createIndexedDataset()}
        profile={profile}
        storage={storage}
        onExportMessage={onExportMessage}
        onImportProfile={onImportProfile}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Save current profile" }));

    const saved = listLocalProfileLibraryRecords(storage);
    expect(saved.status).toBe("success");
    expect(saved.records).toHaveLength(1);
    expect(screen.getByText("current-profile")).toBeTruthy();
    expect(screen.getByText("test-left-stick")).toBeTruthy();
    expect(screen.getByText("1 profile saved locally")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Load current-profile from Local browser library"
      })
    );

    expect(onImportProfile).toHaveBeenCalledWith(
      profile,
      "Local browser library loaded: current-profile; profile dataset test-left-stick; app-owned neutral format v1; dataset matches; 1 modifier; 1 assignment."
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Delete current-profile from Local browser library"
      })
    );

    expect(screen.getByText("No local profiles saved yet.")).toBeTruthy();
    expect(listLocalProfileLibraryRecords(storage).records).toEqual([]);
    expect(onExportMessage).toHaveBeenLastCalledWith(
      "Deleted current-profile from Local browser library."
    );
  });

  it("preserves dataset mismatch behavior when loading from the local library", () => {
    const storage = new MemoryStorage();
    const onImportProfile = vi.fn();
    const profile = createAssignedProfile("other-dataset", "mismatch-profile");
    const record = buildLocalProfileLibraryRecord(profile, {
      createId: () => "local-mismatch",
      now: () => new Date("2026-06-30T10:00:00.000Z")
    });
    seedStorage(storage, [record]);

    render(
      <LocalProfileLibraryPanel
        dataset={createIndexedDataset()}
        profile={createAssignedProfile()}
        storage={storage}
        onExportMessage={vi.fn()}
        onImportProfile={onImportProfile}
      />
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Load mismatch-profile from Local browser library"
      })
    );

    expect(onImportProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        profile_id: "mismatch-profile",
        dataset_id: "other-dataset"
      }),
      "Local browser library loaded: mismatch-profile; profile dataset other-dataset; app-owned neutral format v1; dataset mismatch: loaded test-left-stick; 1 modifier; 1 assignment."
    );
  });

  it("copies and downloads only the neutral Profile JSON payload for a record", async () => {
    const originalClipboard = navigator.clipboard;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const writeText = vi.fn().mockResolvedValue(undefined);
    const createObjectURL = vi.fn((blob: Blob | MediaSource) => {
      void blob;
      return "blob:local-profile";
    });
    const revokeObjectURL = vi.fn();
    let downloadedFilename = "";
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function onClick(this: HTMLAnchorElement) {
        downloadedFilename = this.download;
      });
    const storage = new MemoryStorage();
    const profile = createAssignedProfile("test-left-stick", "copy-profile");
    const record = buildLocalProfileLibraryRecord(profile, {
      createId: () => "local-copy",
      now: () => new Date("2026-06-30T10:00:00.000Z")
    });
    seedStorage(storage, [record]);

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText
      }
    });
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL
    });

    try {
      render(
        <LocalProfileLibraryPanel
          dataset={createIndexedDataset()}
          profile={createAssignedProfile()}
          storage={storage}
          onExportMessage={vi.fn()}
          onImportProfile={vi.fn()}
        />
      );

      fireEvent.click(
        screen.getByRole("button", {
          name: "Copy neutral JSON for copy-profile"
        })
      );

      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith(exportProfileJson(profile));
      });
      expect(writeText.mock.calls[0]?.[0]).not.toContain("local_id");
      expect(writeText.mock.calls[0]?.[0]).not.toContain("saved_at");

      fireEvent.click(
        screen.getByRole("button", {
          name: "Download neutral JSON for copy-profile"
        })
      );

      expect(downloadedFilename).toBe("copy-profile.json");
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      const blob = createObjectURL.mock.calls[0]?.[0];
      expect(blob).toBeInstanceOf(Blob);
      if (!(blob instanceof Blob)) {
        throw new Error("expected Blob");
      }
      expect(blob.type).toBe("application/json");
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:local-profile");
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
      Object.defineProperty(URL, "createObjectURL", {
        configurable: true,
        value: originalCreateObjectURL
      });
      Object.defineProperty(URL, "revokeObjectURL", {
        configurable: true,
        value: originalRevokeObjectURL
      });
      anchorClick.mockRestore();
    }
  });

  it("preserves a completed Delete when an earlier Copy resolves", async () => {
    const originalClipboard = navigator.clipboard;
    let resolveCopy: (() => void) | undefined;
    const writeText = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveCopy = resolve;
        })
    );
    const storage = new MemoryStorage();
    const profile = createAssignedProfile("test-left-stick", "async-copy-profile");
    seedStorage(storage, [
      buildLocalProfileLibraryRecord(profile, {
        createId: () => "local-async-copy",
        now: () => new Date("2026-06-30T10:00:00.000Z")
      })
    ]);

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText }
    });

    try {
      render(
        <LocalProfileLibraryPanel
          dataset={createIndexedDataset()}
          profile={createAssignedProfile()}
          storage={storage}
          onExportMessage={vi.fn()}
          onImportProfile={vi.fn()}
        />
      );

      fireEvent.click(
        screen.getByRole("button", {
          name: "Copy neutral JSON for async-copy-profile"
        })
      );
      fireEvent.click(
        screen.getByRole("button", {
          name: "Delete async-copy-profile from Local browser library"
        })
      );

      expect(screen.getByText("No local profiles saved yet.")).toBeTruthy();
      resolveCopy?.();

      await waitFor(() => {
        expect(
          screen.getByText(
            "Copied neutral Profile JSON for async-copy-profile from Local browser library."
          )
        ).toBeTruthy();
      });
      expect(screen.getByText("No local profiles saved yet.")).toBeTruthy();
      expect(listLocalProfileLibraryRecords(storage).records).toEqual([]);
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
    }
  });

  it("preserves a completed Refresh when an earlier Copy rejects", async () => {
    const originalClipboard = navigator.clipboard;
    let rejectCopy: (() => void) | undefined;
    const writeText = vi.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectCopy = () => reject(new Error("clipboard failed"));
        })
    );
    const storage = new MemoryStorage();
    const initialProfile = createAssignedProfile("test-left-stick", "initial-profile");
    const refreshedProfile = createAssignedProfile("test-left-stick", "refreshed-profile");
    seedStorage(storage, [
      buildLocalProfileLibraryRecord(initialProfile, {
        createId: () => "local-initial",
        now: () => new Date("2026-06-30T10:00:00.000Z")
      })
    ]);

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText }
    });

    try {
      render(
        <LocalProfileLibraryPanel
          dataset={createIndexedDataset()}
          profile={createAssignedProfile()}
          storage={storage}
          onExportMessage={vi.fn()}
          onImportProfile={vi.fn()}
        />
      );

      fireEvent.click(
        screen.getByRole("button", {
          name: "Copy neutral JSON for initial-profile"
        })
      );
      storage.setItem(
        localProfileLibraryStorageKey,
        JSON.stringify({
          version: localProfileLibraryVersion,
          records: [
            buildLocalProfileLibraryRecord(refreshedProfile, {
              createId: () => "local-refreshed",
              now: () => new Date("2026-06-30T11:00:00.000Z")
            }),
            {
              local_id: "bad-refreshed-record",
              saved_at: "2026-06-30T11:00:00.000Z",
              profile_id: "bad-refreshed-profile",
              profile_format_version: 1,
              dataset_id: "test-left-stick",
              assignment_count: 0,
              payload: { profile_id: "missing-fields" }
            }
          ]
        })
      );
      fireEvent.click(screen.getByRole("button", { name: "Refresh list" }));

      expect(screen.getByText("refreshed-profile")).toBeTruthy();
      expect(screen.getByRole("status").textContent).toContain(
        "1 invalid local library record ignored."
      );
      rejectCopy?.();

      await waitFor(() => {
        expect(screen.getByRole("status").textContent).toContain(
          "Local browser library copy failed. Use export/import to move profiles manually."
        );
      });
      expect(screen.getByText("refreshed-profile")).toBeTruthy();
      expect(screen.getByRole("status").textContent).toContain(
        "1 invalid local library record ignored."
      );
      expect(screen.queryByText("initial-profile")).toBeNull();
      expect(listLocalProfileLibraryRecords(storage).records[0]?.profile_id).toBe(
        "refreshed-profile"
      );
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
    }
  });

  it("lists valid records while surfacing invalid stored records", () => {
    const storage = new MemoryStorage();
    const validRecord = buildLocalProfileLibraryRecord(
      createAssignedProfile("test-left-stick", "valid-profile"),
      {
        createId: () => "local-valid",
        now: () => new Date("2026-06-30T10:00:00.000Z")
      }
    );

    storage.setItem(
      localProfileLibraryStorageKey,
      JSON.stringify({
        version: localProfileLibraryVersion,
        records: [
          validRecord,
          {
            local_id: "bad-record",
            saved_at: "2026-06-30T10:00:00.000Z",
            profile_id: "bad-profile",
            profile_format_version: 1,
            dataset_id: "test-left-stick",
            assignment_count: 0,
            payload: {
              profile_id: "missing-fields"
            }
          }
        ]
      })
    );

    render(
      <LocalProfileLibraryPanel
        dataset={createIndexedDataset()}
        profile={createAssignedProfile()}
        storage={storage}
        onExportMessage={vi.fn()}
        onImportProfile={vi.fn()}
      />
    );

    expect(screen.getByText("valid-profile")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain(
      "1 invalid local library record ignored."
    );
  });

  it("surfaces storage unavailable and quota failures in the panel", () => {
    const onUnavailableMessage = vi.fn();
    const unavailable = render(
      <LocalProfileLibraryPanel
        dataset={createIndexedDataset()}
        profile={createAssignedProfile()}
        storage={null}
        onExportMessage={onUnavailableMessage}
        onImportProfile={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Save current profile" }));
    expect(onUnavailableMessage).toHaveBeenCalledWith(
      "Local browser library save failed. Storage may be unavailable or full. Use export/import to move profiles manually."
    );

    unavailable.unmount();

    const onQuotaMessage = vi.fn();
    render(
      <LocalProfileLibraryPanel
        dataset={createIndexedDataset()}
        profile={createAssignedProfile()}
        storage={new ThrowingStorage()}
        onExportMessage={onQuotaMessage}
        onImportProfile={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Save current profile" }));
    expect(onQuotaMessage).toHaveBeenCalledWith(
      "Local browser library save failed. Storage may be unavailable or full. Use export/import to move profiles manually."
    );
  });

  it("surfaces local storage read and load failures without hiding the local-only boundary", () => {
    const onReadFailureMessage = vi.fn();
    render(
      <LocalProfileLibraryPanel
        dataset={createIndexedDataset()}
        profile={createAssignedProfile()}
        storage={new ThrowingReadStorage()}
        onExportMessage={onReadFailureMessage}
        onImportProfile={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Refresh list" }));
    expect(onReadFailureMessage).toHaveBeenCalledWith(
      "Local browser library read failed. Use export/import to move profiles manually."
    );
    expect(screen.getByText("Local browser library")).toBeTruthy();
    expect(screen.getByText(/Stored only in this browser\/device/)).toBeTruthy();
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
  override setItem(): void {
    throw new Error("quota exceeded");
  }
}

class ThrowingReadStorage extends MemoryStorage {
  override getItem(): string | null {
    throw new Error("read failed");
  }
}

function createAssignedProfile(
  datasetId = "test-left-stick",
  profileId = `senscope-profile-${datasetId}`
) {
  return {
    ...upsertProfileAssignment(createDefaultProfile(datasetId), {
      directionKey: 5,
      rawCoord: {
        raw_x: 0,
        raw_y: 11
      }
    }),
    profile_id: profileId
  };
}

function seedStorage(
  storage: MemoryStorage,
  records: LocalProfileLibraryStateV1["records"]
): void {
  storage.setItem(
    localProfileLibraryStorageKey,
    JSON.stringify({
      version: localProfileLibraryVersion,
      records
    } satisfies LocalProfileLibraryStateV1)
  );
}

function replaceFetch(fetchMock: typeof fetch): () => void {
  const originalFetch = globalThis.fetch;

  Object.defineProperty(globalThis, "fetch", {
    configurable: true,
    value: fetchMock
  });

  return () => {
    Object.defineProperty(globalThis, "fetch", {
      configurable: true,
      value: originalFetch
    });
  };
}
