import { canonicalJson, type ModifierRevision } from "@senscope/modifier-assets";
import { inspectStoredGlyphProject, type Abi3GlyphProject } from "@senscope/glyph-project";
import { validateRegistrySnapshot, validateRevisionUniverse, type RegistrySnapshot, type RevisionRecord } from "../modifierAssets/records";
import { CustodyError, openBuilderDatabase } from "./storageDatabase";

export type StoreName = "revisions" | "bundles" | "projects" | "recovery";
export type StoreSnapshot = RegistrySnapshot & Readonly<{ name: StoreName }>;
export type BundleRecord = Readonly<{ record_version: 1; handle: string; project_id: string; bytes: Uint8Array }>;
export type CheckedBundle<Project = Abi3GlyphProject> = Readonly<{ record: BundleRecord; project: Project }>;
export type ProjectIndexRecord = Readonly<{ record_version: 1; project_id: string; current_handle: string }>;
export type RecoveryRecord = Readonly<{ record_version: 1; id: string; name: string; kind: string; detail: string; bytes: Uint8Array }>;
type CatalogRows<Project> = Readonly<{ current: readonly Readonly<{ index: ProjectIndexRecord; bundle: CheckedBundle<Project> }>[]; bundles: readonly CheckedBundle<Project>[] }>;
export type ProjectCatalog = CatalogRows<Abi3GlyphProject>;
export const plainRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;
export function closedRecord(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
  if (!plainRecord(value) || value.record_version !== 1 || Object.keys(value).some((key) => !keys.includes(key))) throw new CustodyError("UNSUPPORTED_RECORD", `${label}: unknown envelope retained untouched.`);
  return value;
}
export function requiredString(value: unknown, label: string): string {
  if (typeof value !== "string" || !value) throw new CustodyError("INVALID_RECORD", `${label}: nonempty identity required.`);
  return value;
}
export function snapshotStore(snapshot: readonly StoreSnapshot[], name: StoreName): StoreSnapshot {
  const store = snapshot.find((item) => item.name === name);
  if (!store || store.keys.length !== store.rows.length) throw new CustodyError("INVALID_RECORD_KEY", `${name}: incomplete custody snapshot.`);
  return store;
}
export function readStores(db: IDBDatabase, names: readonly StoreName[]): Promise<readonly StoreSnapshot[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([...names], "readonly");
    const reads = names.map((name) => ({ name, rows: tx.objectStore(name).getAll(), keys: tx.objectStore(name).getAllKeys() }));
    tx.oncomplete = () => resolve(reads.map(({ name, rows, keys }) => ({ name, rows: rows.result as unknown[], keys: keys.result })));
    tx.onabort = tx.onerror = () => reject(tx.error ?? new CustodyError("STORAGE_READ_FAILED", "Prior custody remains unchanged."));
  });
}
/** Tag every type/container so corrupt ordinary objects cannot impersonate bytes. */
function comparisonValue(value: unknown): unknown {
  if (value instanceof Uint8Array) return ["u8", [...value]];
  if (Array.isArray(value)) return ["array", value.map(comparisonValue)];
  if (plainRecord(value)) return ["object", Object.keys(value).sort().map((key) => [key, comparisonValue(value[key])])];
  if (value === null) return ["null"];
  if (value === undefined) return ["undefined"];
  if (typeof value === "string" || typeof value === "boolean" || typeof value === "number") return [typeof value, value];
  throw new CustodyError("UNSUPPORTED_RECORD", "Stored custody type changed during validation; mutation rejected.");
}
const fingerprint = (value: unknown) => canonicalJson(comparisonValue(value));
/** No crypto, parsing, promises or awaits between the transactional reread and mutations. */
export function comparedWrite(db: IDBDatabase, snapshot: readonly StoreSnapshot[], mutate: (tx: IDBTransaction) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(snapshot.map((item) => item.name), "readwrite");
    const reads = snapshot.map(({ name }) => ({ name, rows: tx.objectStore(name).getAll(), keys: tx.objectStore(name).getAllKeys() }));
    let failure: unknown;
    let compared = false;
    const compare = () => {
      if (compared || reads.some(({ rows, keys }) => rows.readyState !== "done" || keys.readyState !== "done")) return;
      compared = true;
      try {
        const current = reads.map(({ name, rows, keys }) => ({ name, rows: rows.result, keys: keys.result }));
        if (fingerprint(current) !== fingerprint(snapshot)) throw new CustodyError("CUSTODY_CHANGED", "Local custody changed during validation. Retry explicitly; prior current is unchanged.");
        mutate(tx);
      } catch (error) { failure = error; tx.abort(); }
    };
    for (const { rows, keys } of reads) rows.onsuccess = keys.onsuccess = compare;
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(failure ?? tx.error ?? new CustodyError("STORAGE_WRITE_FAILED", "Prior current is unchanged."));
    tx.onerror = () => { failure ??= tx.error; try { tx.abort(); } catch { /* already aborted */ } };
  });
}
export async function validateBundleSnapshot(snapshot: RegistrySnapshot): Promise<readonly CheckedBundle[]> {
  if (snapshot.keys.length !== snapshot.rows.length) throw new CustodyError("INVALID_RECORD_KEY", "Incomplete bundle snapshot.");
  const bundles: CheckedBundle[] = [];
  const seen = new Set<string>();
  for (const [index, row] of snapshot.rows.entries()) {
    const raw = closedRecord(row, ["record_version","handle","project_id","bytes"], "Bundle");
    const handle = requiredString(raw.handle, "Bundle handle");
    const project_id = requiredString(raw.project_id, "Bundle project");
    if (snapshot.keys[index] !== handle || seen.has(handle) || !(raw.bytes instanceof Uint8Array)) throw new CustodyError("INVALID_RECORD_KEY", "Bundle key/bytes differ from stored identity.");
    seen.add(handle);
    const bytes = new Uint8Array(raw.bytes);
    const imported = await inspectStoredGlyphProject(bytes);
    if (imported.kind === "recovery") throw new CustodyError("UNSUPPORTED_BUNDLE", imported.detail);
    if (imported.project.project_id !== project_id) {
      throw new CustodyError("UNSUPPORTED_BUNDLE", "Project identity/source pin mismatch; original bundle retained.");
    }
    const record = Object.freeze({ record_version: 1 as const, handle, project_id, bytes });
    bundles.push(Object.freeze({ record, project: imported.project }));
  }
  return Object.freeze(bundles);
}
export async function validateIdentitySnapshot(snapshot: readonly StoreSnapshot[], additional: readonly ModifierRevision[] = []): Promise<Readonly<{ records: readonly RevisionRecord[]; bundles: readonly CheckedBundle[] }>> {
  const records = await validateRegistrySnapshot(snapshotStore(snapshot, "revisions"));
  const bundles = await validateBundleSnapshot(snapshotStore(snapshot, "bundles"));
  await validateRevisionUniverse([...records.map((record) => record.revision), ...additional]);
  return { records, bundles };
}
export async function validateCatalogSnapshot(snapshot: readonly StoreSnapshot[]): Promise<ProjectCatalog> {
  const bundles = await validateBundleSnapshot(snapshotStore(snapshot, "bundles"));
  const indexes = snapshotStore(snapshot, "projects");
  const current: ProjectCatalog["current"][number][] = [];
  const seen = new Set<string>();
  for (const [index, row] of indexes.rows.entries()) {
    const raw = closedRecord(row, ["record_version","project_id","current_handle"], "Project index");
    const project_id = requiredString(raw.project_id, "Project identity"), current_handle = requiredString(raw.current_handle, "Current bundle");
    if (indexes.keys[index] !== project_id || seen.has(project_id)) throw new CustodyError("INVALID_RECORD_KEY", "Project index identity mismatch.");
    seen.add(project_id);
    const bundle = bundles.find((item) => item.record.handle === current_handle);
    const indexRecord = Object.freeze({ record_version: 1 as const, project_id, current_handle });
    if (!bundle || bundle.record.project_id !== project_id) throw new CustodyError("BROKEN_CURRENT", "Current bundle is missing or belongs to another project. No fallback was selected.");
    current.push(Object.freeze({ index: indexRecord, bundle }));
  }
  return Object.freeze({ current: Object.freeze(current), bundles });
}
export async function loadProjectCatalog(): Promise<ProjectCatalog> {
  const db = await openBuilderDatabase();
  try { return await validateCatalogSnapshot(await readStores(db, ["bundles","projects"])); }
  finally { db.close(); }
}
/** Start the consumer while the readonly transaction still excludes a concurrent current-handle publication. */
export async function withCurrentSavedBundle<T>(projectId: string, handle: string, compiledSnapshot: string, start: () => Promise<T>): Promise<T> {
  const unavailable = () => new Error("The saved profile could not be verified. Reopen the current local profile and compile it again.");
  const expected = new TextEncoder().encode(compiledSnapshot);
  const db = await openBuilderDatabase().catch(() => { throw unavailable(); });
  try {
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(["projects", "bundles"], "readonly");
      const index = tx.objectStore("projects").get(projectId);
      const bundle = tx.objectStore("bundles").get(handle);
      tx.onabort = tx.onerror = () => reject(unavailable());
      // IndexedDB executes requests in creation order. Both results are ready here.
      bundle.onsuccess = () => {
        try {
          const current = closedRecord(index.result, ["record_version","project_id","current_handle"], "Project index");
          const stored = closedRecord(bundle.result, ["record_version","handle","project_id","bytes"], "Bundle");
          const bytes = stored.bytes;
          if (current.project_id !== projectId || current.current_handle !== handle || stored.project_id !== projectId ||
              stored.handle !== handle || !(bytes instanceof Uint8Array) || bytes.length !== expected.length ||
              !expected.every((byte, i) => byte === bytes[i])) {
            reject(new Error("The saved profile changed. Reopen the current local profile and compile it again."));
            return;
          }
        } catch { reject(unavailable()); return; }
        // The device coordinator owns its independent operation after this call.
        try { resolve(start()); } catch (error) { reject(error); }
      };
    });
  } finally { db.close(); }
}
const listeners = new Set<() => void>();
export function subscribeProjectCustody(listener: () => void): () => void { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function notifyProjectCustody(): void {
  // Publication already committed. A failing view cannot reverse the transaction
  // or keep another subscriber from learning about the committed current handle.
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch (error) {
      console.warn("Project custody subscriber failed after publication.", error);
    }
  }
}
