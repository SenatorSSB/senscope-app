import { inspectStoredGlyphProject } from "@senscope/glyph-project";
import { closedRecord, comparedWrite, loadProjectCatalog, notifyProjectCustody, readStores, requiredString, snapshotStore, validateCatalogSnapshot, validateIdentitySnapshot, type BundleRecord, type RecoveryRecord } from "./custody";
import { CustodyError, openBuilderDatabase } from "./storageDatabase";

export type Abi3OriginalFile = Pick<RecoveryRecord, "kind" | "name" | "detail" | "bytes">;
export function abi3OriginalKey(handle:string, kind:string) { return "abi3-original/" + handle + "/" + kind; }
export interface ScopedProjectStorage {
  readonly committedHandle: string | undefined;
  commit(bundle: Uint8Array): Promise<string>;
  publishCurrent(handle: string): Promise<void>;
  current(): Promise<Uint8Array | undefined>;
  recoverBundle(handle: string): Promise<Uint8Array | undefined>;
}

/** Remove the current library entry while retaining immutable recovery bundles. */
export async function removeCurrentLocalProject(projectId: string, expectedCurrent: string): Promise<void> {
  requiredString(projectId, "Project identity");
  requiredString(expectedCurrent, "Current bundle");
  const db = await openBuilderDatabase();
  try {
    const snapshot = await readStores(db, ["bundles", "projects"]);
    const catalog = await validateCatalogSnapshot(snapshot);
    const current = catalog.current.find(row => row.index.project_id === projectId);
    if (current?.index.current_handle !== expectedCurrent) {
      throw new CustodyError("STALE_CURRENT", "This local copy changed. Refresh My Profiles before removing it.");
    }
    await comparedWrite(db, snapshot, tx => tx.objectStore("projects").delete(projectId));
    notifyProjectCustody();
  } finally { db.close(); }
}

/** One save operation has an explicit project identity and expected previous current handle. */
export function createBrowserProjectStorage(projectId: string, expectedCurrent: string | undefined, originals: readonly Abi3OriginalFile[] = []): ScopedProjectStorage {
  requiredString(projectId, "Scoped project");
  let committedHandle: string | undefined;
  return {
    get committedHandle() { return committedHandle; },
    async commit(input) {
      const bytes = new Uint8Array(input);
      const imported = await inspectStoredGlyphProject(bytes);
      if (imported.kind === "recovery") throw new CustodyError("UNSUPPORTED_BUNDLE", imported.detail);
      if (imported.project.project_id !== projectId) throw new CustodyError("PROJECT_SCOPE_MISMATCH", "The bundle does not belong to this accepted project/source pin.");
      const handle = crypto.randomUUID();
      const recovery = originals.map(file => validateRecoveryRecord({...file, bytes:file.bytes.slice(),
        record_version:1, id:abi3OriginalKey(handle,file.kind)}));
      const record: BundleRecord = Object.freeze({ record_version: 1, handle, project_id: projectId, bytes });
      const db = await openBuilderDatabase();
      try {
        const snapshot = await readStores(db, recovery.length ? ["revisions","bundles","recovery"] : ["revisions","bundles"]);
        await validateIdentitySnapshot(snapshot);
        await comparedWrite(db, snapshot, (tx) => {
          tx.objectStore("bundles").add(record);
          for (const original of recovery) tx.objectStore("recovery").add(original);
        });
        committedHandle = handle;
        return handle;
      } finally { db.close(); }
    },
    async publishCurrent(handle) {
      const db = await openBuilderDatabase();
      try {
        const snapshot = await readStores(db, ["bundles","projects"]);
        const catalog = await validateCatalogSnapshot(snapshot);
        const bundle = catalog.bundles.find((item) => item.record.handle === handle);
        if (!bundle || bundle.record.project_id !== projectId) throw new CustodyError("PROJECT_SCOPE_MISMATCH", "Committed bundle is missing or belongs to another project; current is unchanged.");
        const previous = catalog.current.find((item) => item.index.project_id === projectId);
        if (previous?.index.current_handle !== expectedCurrent) throw new CustodyError("STALE_CURRENT", "Another save changed this project's current handle. The complete staged bundle remains recoverable.");
        // The exact validated stored row, its owning identity and the expected
        // current/index are reread under the same publication transaction locks.
        await comparedWrite(db, snapshot, (tx) => tx.objectStore("projects").put({ record_version: 1, project_id: projectId, current_handle: handle }));
        notifyProjectCustody();
      } finally { db.close(); }
    },
    async current() {
      const catalog = await loadProjectCatalog();
      const current = catalog.current.find((item) => item.index.project_id === projectId);
      return current ? new Uint8Array(current.bundle.record.bytes) : undefined;
    },
    async recoverBundle(handle) {
      const catalog = await loadProjectCatalog();
      const bundle = catalog.bundles.find((item) => item.record.handle === handle);
      if (!bundle) return undefined;
      if (bundle.record.project_id !== projectId) throw new CustodyError("PROJECT_SCOPE_MISMATCH", "Requested recovery bundle belongs to another project.");
      return new Uint8Array(bundle.record.bytes);
    }
  };
}

export async function saveRecoveryInput(input: Omit<RecoveryRecord, "record_version" | "id">): Promise<RecoveryRecord> {
  const record = validateRecoveryRecord({ ...input, bytes: new Uint8Array(input.bytes), record_version: 1, id: crypto.randomUUID() });
  const db = await openBuilderDatabase();
  try {
    const snapshot = await readStores(db, ["recovery"]);
    validateRecoverySnapshot(snapshotStore(snapshot, "recovery"));
    await comparedWrite(db, snapshot, (tx) => tx.objectStore("recovery").add(record));
    return record;
  } finally { db.close(); }
}
function validateRecoveryRecord(value: unknown): RecoveryRecord {
  const raw = closedRecord(value, ["record_version","id","name","kind","detail","bytes"], "Original recovery");
  if (!(raw.bytes instanceof Uint8Array)) throw new CustodyError("UNSUPPORTED_RECORD", "Unknown recovery bytes were retained untouched.");
  return Object.freeze({ record_version: 1, id: requiredString(raw.id,"Recovery identity"), name: requiredString(raw.name,"Recovery name"), kind: requiredString(raw.kind,"Recovery kind"), detail: requiredString(raw.detail,"Recovery detail"), bytes: new Uint8Array(raw.bytes) });
}
function validateRecoverySnapshot(snapshot: Readonly<{keys: readonly IDBValidKey[]; rows: readonly unknown[]}>): readonly RecoveryRecord[] {
  if (snapshot.keys.length !== snapshot.rows.length) throw new CustodyError("INVALID_RECORD_KEY", "Incomplete recovery snapshot.");
  const records = snapshot.rows.map(validateRecoveryRecord);
  const seen = new Set<string>();
  for (const [index, record] of records.entries()) {
    if (snapshot.keys[index] !== record.id || seen.has(record.id)) throw new CustodyError("INVALID_RECORD_KEY", "Recovery key differs from its envelope.");
    seen.add(record.id);
  }
  return Object.freeze(records);
}
export async function loadRecoveryInputs(): Promise<readonly RecoveryRecord[]> {
  const db = await openBuilderDatabase();
  try { return validateRecoverySnapshot(snapshotStore(await readStores(db, ["recovery"]), "recovery")); }
  finally { db.close(); }
}

// Set imports are independent copies. Publish every new project and its immutable
// snapshot in a single transaction, with no overwrite of an existing local ID.
export async function saveSetCopies(rows: readonly {handle:string; projectId:string; snapshot:string}[]) {
  if (!rows.length) return;
  const bundles = await Promise.all(rows.map(async ({handle,projectId,snapshot})=>{
    const bytes = new TextEncoder().encode(snapshot);
    const opened = await inspectStoredGlyphProject(bytes);
    if (opened.kind !== 'abi3' || opened.project.project_id !== projectId) throw Error('Invalid set snapshot.');
    return {record_version:1,handle,project_id:projectId,bytes};
  }));
  const db = await openBuilderDatabase();
  try {
    const snapshot = await readStores(db,['bundles','projects']);
    const catalog = await validateCatalogSnapshot(snapshot);
    const known = new Set(catalog.bundles.map(b=>b.record.project_id));
    if (bundles.some(b=>known.has(b.project_id))) throw Error('This project ID is already in use.');
    await comparedWrite(db,snapshot,tx=>{
      for (const bundle of bundles) {
        tx.objectStore('bundles').add(bundle);
        tx.objectStore('projects').add({record_version:1,project_id:bundle.project_id,current_handle:bundle.handle});
      }
    });
    notifyProjectCustody();
  } finally { db.close(); }
}
