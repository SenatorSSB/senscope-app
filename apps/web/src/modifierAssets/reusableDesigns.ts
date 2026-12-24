import { listLocalProfileLibraryRecords, localProfileLibraryStorageKey, type LocalProfileLibraryRecordV1 } from "../appState";
import type { RevisionRecord } from "./records";

type RevisionIdentity = Pick<RevisionRecord["revision"], "lineage_id" | "revision_id">;
const identityPrefix = "senscope.design-workspace.v1.record.";

export function studyIdentityKey(id: string) {
  return identityPrefix + id;
}

export function subscribeReusableDesignLibrary(refresh: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === null || event.key === localProfileLibraryStorageKey || event.key.startsWith(identityPrefix)) refresh();
  }
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

export function reusableRevisionKey({ lineage_id, revision_id }: RevisionIdentity) {
  return JSON.stringify([lineage_id, revision_id]);
}

function linkedRevisionKeys(study: LocalProfileLibraryRecordV1): string[] {
  const raw = localStorage.getItem(studyIdentityKey(study.local_id));
  if (!raw) return [];
  try {
    const link = JSON.parse(raw);
    if (link?.localId !== study.local_id) return [];
    return study.payload.modifiers.flatMap(({ modifier_id }) => {
      const identity = link.revisions?.[modifier_id];
      return typeof identity?.lineage_id === "string" && typeof identity.revision_id === "string"
        ? [reusableRevisionKey(identity)]
        : [];
    });
  } catch {
    // Older library records may have no readable Designer identity metadata.
    return [];
  }
}

export function hasReusableDesign(identity: RevisionIdentity): boolean {
  const listed = listLocalProfileLibraryRecords();
  if (listed.status !== "success") throw Error(listed.message);
  const key = reusableRevisionKey(identity);
  return listed.records.some(study => linkedRevisionKeys(study).includes(key));
}

/** Project pins and publication history still resolve through the complete immutable registry. */
export function availableReusableDesignRevisions<T extends {revision: RevisionIdentity}>(records: readonly T[]): readonly T[] {
  const listed = listLocalProfileLibraryRecords(undefined, true);
  if (listed.status !== "success") throw Error(listed.message);
  const archived = new Set<string>();
  const visible = new Set<string>();
  for (const study of listed.records) {
    const identities = study.archived ? archived : visible;
    for (const key of linkedRevisionKeys(study)) identities.add(key);
  }
  return records.filter(({ revision }) => {
    const key = reusableRevisionKey(revision);
    return !archived.has(key) || visible.has(key);
  });
}
