import { profileSchema, type Profile } from "@senscope/domain";
import { countModifierAssignments } from "../profile";
import type { StorageLike } from "./persistedState";

export const localProfileLibraryVersion = 1;
export const localProfileLibraryStorageKey = "senscope.localProfileLibrary.v1";

export type LocalProfileLibraryStateV1 = {
  version: 1;
  records: readonly LocalProfileLibraryRecordV1[];
};

export type LocalProfileLibraryRecordV1 = {
  local_id: string;
  saved_at: string;
  profile_id: string;
  profile_format_version: number;
  dataset_id: string;
  assignment_count: number;
  payload: Profile;
  archived?: true;
};

export type LocalProfileLibraryListResult =
  | {
      status: "success";
      records: readonly LocalProfileLibraryRecordV1[];
      invalidRecordCount: number;
      message?: string | undefined;
    }
  | {
      status: "storage_unavailable" | "storage_error";
      records: readonly [];
      invalidRecordCount: 0;
      message: string;
    };

export type LocalProfileLibrarySaveResult =
  | {
      status: "success";
      record: LocalProfileLibraryRecordV1;
      records: readonly LocalProfileLibraryRecordV1[];
      invalidRecordCount: number;
      message: string;
    }
  | {
      status: "storage_unavailable" | "storage_error" | "validation_error";
      records: readonly LocalProfileLibraryRecordV1[];
      invalidRecordCount: number;
      message: string;
    };

export type LocalProfileLibraryLoadResult =
  | {
      status: "success";
      record: LocalProfileLibraryRecordV1;
      records: readonly LocalProfileLibraryRecordV1[];
      invalidRecordCount: number;
      message: string;
    }
  | {
      status: "storage_unavailable" | "storage_error" | "not_found";
      records: readonly LocalProfileLibraryRecordV1[];
      invalidRecordCount: number;
      message: string;
    };

export type LocalProfileLibraryDeleteResult =
  | {
      status: "success";
      records: readonly LocalProfileLibraryRecordV1[];
      invalidRecordCount: number;
      message: string;
    }
  | {
      status: "storage_unavailable" | "storage_error" | "not_found";
      records: readonly LocalProfileLibraryRecordV1[];
      invalidRecordCount: number;
      message: string;
    };

type LocalProfileLibraryMutationOptions = {
  storage?: StorageLike | null | undefined;
};

type LocalProfileLibrarySaveOptions = LocalProfileLibraryMutationOptions & {
  createId?: (() => string) | undefined;
  now?: (() => Date) | undefined;
};

type StoredLibraryReadResult =
  | {
      status: "success";
      records: LocalProfileLibraryRecordV1[];
      invalidRecordCount: number;
    }
  | {
      status: "storage_unavailable" | "storage_error";
      records: [];
      invalidRecordCount: 0;
      message: string;
    };

export function listLocalProfileLibraryRecords(
  storage: StorageLike | null | undefined = getBrowserLocalStorage(),
  includeArchived = false,
): LocalProfileLibraryListResult {
  const result = readStoredLibrary(storage ?? undefined);

  if (result.status !== "success") {
    return result;
  }

  return {
    ...result,
    records: includeArchived ? result.records : visibleRecords(result.records),
    ...(result.invalidRecordCount === 0
      ? {}
      : {
          message: `${result.invalidRecordCount} invalid local library record${
            result.invalidRecordCount === 1 ? "" : "s"
          } ignored.`
        })
  };
}

export function saveProfileToLocalLibrary(
  profile: Profile,
  options: LocalProfileLibrarySaveOptions = {}
): LocalProfileLibrarySaveResult {
  const storage = resolveStorageOption(options);
  const parsedProfile = profileSchema.safeParse(profile);

  if (!parsedProfile.success) {
    return {
      status: "validation_error",
      records: [],
      invalidRecordCount: 0,
      message: "Local browser library save failed because the profile is invalid."
    };
  }

  const read = readStoredLibrary(storage);

  if (read.status !== "success") {
    return {
      ...read,
      message: localProfileLibrarySaveFailureMessage
    };
  }

  const record = buildLocalProfileLibraryRecord(parsedProfile.data, {
    createId: options.createId,
    now: options.now
  });
  const records = sortLocalProfileLibraryRecords([record, ...read.records]);
  const write = writeStoredLibrary(storage, records);

  if (write.status !== "success") {
    return {
      status: write.status,
      records: visibleRecords(read.records),
      invalidRecordCount: read.invalidRecordCount,
      message: localProfileLibrarySaveFailureMessage
    };
  }

  return {
    status: "success",
    record,
    records: visibleRecords(records),
    invalidRecordCount: read.invalidRecordCount,
    message: `Saved ${record.profile_id} to Local browser library.`
  };
}

export function loadLocalProfileLibraryRecord(
  localId: string,
  options: LocalProfileLibraryMutationOptions = {}
): LocalProfileLibraryLoadResult {
  const read = readStoredLibrary(resolveStorageOption(options));

  if (read.status !== "success") {
    return {
      ...read,
      message:
        "Local browser library load failed. Storage may be unavailable. Use export/import to move profiles manually."
    };
  }

  const records = visibleRecords(read.records);
  const record = records.find((candidate) => candidate.local_id === localId);

  if (record === undefined) {
    return {
      status: "not_found",
      records,
      invalidRecordCount: read.invalidRecordCount,
      message:
        "Local browser library profile is unavailable or invalid. Use export/import to move profiles manually."
    };
  }

  return {
    status: "success",
    record,
    records,
    invalidRecordCount: read.invalidRecordCount,
    message: `Loaded ${record.profile_id} from Local browser library.`
  };
}

export function deleteLocalProfileLibraryRecord(
  localId: string,
  options: LocalProfileLibraryMutationOptions = {}
): LocalProfileLibraryDeleteResult {
  return removeFromLocalLibrary(localId, false, options);
}

/** Keep a design snapshot available for revision identity matching after removing it from the library. */
export function archiveLocalProfileLibraryRecord(
  localId: string,
  options: LocalProfileLibraryMutationOptions = {}
): LocalProfileLibraryDeleteResult {
  return removeFromLocalLibrary(localId, true, options);
}

function visibleRecords(records: readonly LocalProfileLibraryRecordV1[]) {
  return records.filter(record => !record.archived);
}

function removeFromLocalLibrary(
  localId: string,
  archive: boolean,
  options: LocalProfileLibraryMutationOptions,
): LocalProfileLibraryDeleteResult {
  const storage = resolveStorageOption(options);
  const read = readStoredLibrary(storage);

  if (read.status !== "success") {
    return {
      ...read,
      message:
        "Local browser library delete failed. Storage may be unavailable. Use export/import to move profiles manually."
    };
  }

  const visible = visibleRecords(read.records);
  const record = visible.find((candidate) => candidate.local_id === localId);

  if (record === undefined) {
    return {
      status: "not_found",
      records: visible,
      invalidRecordCount: read.invalidRecordCount,
      message:
        "Local browser library profile is unavailable or invalid. Use export/import to move profiles manually."
    };
  }

  const records = archive
    ? read.records.map(candidate => candidate === record ? { ...candidate, archived: true as const } : candidate)
    : read.records.filter(candidate => candidate !== record);
  const write = writeStoredLibrary(storage, records);

  if (write.status !== "success") {
    return {
      status: write.status,
      records: visible,
      invalidRecordCount: read.invalidRecordCount,
      message:
        "Local browser library delete failed. Storage may be unavailable. Use export/import to move profiles manually."
    };
  }

  return {
    status: "success",
    records: visibleRecords(records),
    invalidRecordCount: read.invalidRecordCount,
    message: `${archive ? "Removed" : "Deleted"} ${record.profile_id} from Local browser library.`
  };
}

export function buildLocalProfileLibraryRecord(
  profile: Profile,
  options: {
    createId?: (() => string) | undefined;
    now?: (() => Date) | undefined;
  } = {}
): LocalProfileLibraryRecordV1 {
  const payload = profileSchema.parse(profile);

  return {
    local_id: options.createId?.() ?? createDefaultLocalProfileLibraryId(),
    saved_at: (options.now?.() ?? new Date()).toISOString(),
    profile_id: payload.profile_id,
    profile_format_version: payload.profile_format_version,
    dataset_id: payload.dataset_id,
    assignment_count: countProfileAssignments(payload),
    payload
  };
}

const localProfileLibrarySaveFailureMessage =
  "Local browser library save failed. Storage may be unavailable or full. Use export/import to move profiles manually.";

function readStoredLibrary(storage: StorageLike | undefined): StoredLibraryReadResult {
  if (storage === undefined) {
    return {
      status: "storage_unavailable",
      records: [],
      invalidRecordCount: 0,
      message:
        "Local browser library unavailable. Use export/import to move profiles manually."
    };
  }

  const rawState = safeGetItem(storage, localProfileLibraryStorageKey);

  if (rawState.status === "error") {
    return {
      status: "storage_error",
      records: [],
      invalidRecordCount: 0,
      message:
        "Local browser library read failed. Use export/import to move profiles manually."
    };
  }

  if (rawState.value === null) {
    return {
      status: "success",
      records: [],
      invalidRecordCount: 0
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawState.value);
  } catch {
    return {
      status: "success",
      records: [],
      invalidRecordCount: 1
    };
  }

  return parseLocalProfileLibraryState(parsed);
}

function writeStoredLibrary(
  storage: StorageLike | undefined,
  records: readonly LocalProfileLibraryRecordV1[]
):
  | {
      status: "success";
    }
  | {
      status: "storage_unavailable" | "storage_error";
    } {
  if (storage === undefined) {
    return {
      status: "storage_unavailable"
    };
  }

  try {
    if (records.length === 0) {
      storage.removeItem(localProfileLibraryStorageKey);
    } else {
      storage.setItem(
        localProfileLibraryStorageKey,
        JSON.stringify({
          version: localProfileLibraryVersion,
          records
        } satisfies LocalProfileLibraryStateV1)
      );
    }

    return {
      status: "success"
    };
  } catch {
    return {
      status: "storage_error"
    };
  }
}

function parseLocalProfileLibraryState(
  candidate: unknown
): StoredLibraryReadResult {
  if (!isRecord(candidate)) {
    return {
      status: "success",
      records: [],
      invalidRecordCount: 1
    };
  }

  if (candidate.version !== localProfileLibraryVersion) {
    return {
      status: "success",
      records: [],
      invalidRecordCount: 1
    };
  }

  if (!Array.isArray(candidate.records)) {
    return {
      status: "success",
      records: [],
      invalidRecordCount: 1
    };
  }

  const records: LocalProfileLibraryRecordV1[] = [];
  const seenLocalIds = new Set<string>();
  let invalidRecordCount = 0;

  for (const candidateRecord of candidate.records) {
    const record = parseLocalProfileLibraryRecord(candidateRecord);

    if (record === undefined || seenLocalIds.has(record.local_id)) {
      invalidRecordCount += 1;
      continue;
    }

    seenLocalIds.add(record.local_id);
    records.push(record);
  }

  return {
    status: "success",
    records: sortLocalProfileLibraryRecords(records),
    invalidRecordCount
  };
}

function parseLocalProfileLibraryRecord(
  candidate: unknown
): LocalProfileLibraryRecordV1 | undefined {
  if (!isRecord(candidate)) {
    return undefined;
  }

  if (
    typeof candidate.local_id !== "string" ||
    candidate.local_id.length === 0 ||
    typeof candidate.saved_at !== "string" ||
    Number.isNaN(Date.parse(candidate.saved_at)) ||
    typeof candidate.profile_id !== "string" ||
    typeof candidate.profile_format_version !== "number" ||
    typeof candidate.dataset_id !== "string" ||
    typeof candidate.assignment_count !== "number" ||
    (candidate.archived !== undefined && candidate.archived !== true)
  ) {
    return undefined;
  }

  const parsedPayload = profileSchema.safeParse(candidate.payload);

  if (!parsedPayload.success) {
    return undefined;
  }

  const assignmentCount = countProfileAssignments(parsedPayload.data);

  if (
    candidate.profile_id !== parsedPayload.data.profile_id ||
    candidate.profile_format_version !== parsedPayload.data.profile_format_version ||
    candidate.dataset_id !== parsedPayload.data.dataset_id ||
    candidate.assignment_count !== assignmentCount
  ) {
    return undefined;
  }

  return {
    local_id: candidate.local_id,
    saved_at: candidate.saved_at,
    profile_id: parsedPayload.data.profile_id,
    profile_format_version: parsedPayload.data.profile_format_version,
    dataset_id: parsedPayload.data.dataset_id,
    assignment_count: assignmentCount,
    payload: parsedPayload.data,
    ...(candidate.archived && { archived: true })
  };
}

function sortLocalProfileLibraryRecords(
  records: readonly LocalProfileLibraryRecordV1[]
): LocalProfileLibraryRecordV1[] {
  return [...records].sort((left, right) => {
    const savedAtDelta = Date.parse(right.saved_at) - Date.parse(left.saved_at);

    return savedAtDelta === 0
      ? left.local_id.localeCompare(right.local_id)
      : savedAtDelta;
  });
}

function countProfileAssignments(profile: Profile): number {
  return profile.modifiers.reduce(
    (count, modifier) => count + countModifierAssignments(modifier),
    0
  );
}

function getBrowserLocalStorage(): StorageLike | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

function resolveStorageOption({
  storage
}: LocalProfileLibraryMutationOptions): StorageLike | undefined {
  return storage === undefined ? getBrowserLocalStorage() : storage ?? undefined;
}

function safeGetItem(
  storage: StorageLike,
  key: string
):
  | {
      status: "success";
      value: string | null;
    }
  | {
      status: "error";
    } {
  try {
    return {
      status: "success",
      value: storage.getItem(key)
    };
  } catch {
    return {
      status: "error"
    };
  }
}

function createDefaultLocalProfileLibraryId(): string {
  const randomId = globalThis.crypto?.randomUUID?.();

  if (randomId !== undefined) {
    return randomId;
  }

  return `local-profile-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
