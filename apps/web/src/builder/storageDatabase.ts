/** Separate application custody; these stores never hold neutral Profile restore/library data. */
export const builderDatabaseName = "senscope-glyph-builder";
export const builderStoreKeys = Object.freeze({
  revisions: ["revision.lineage_id", "revision.revision_id"],
  bundles: "handle",
  projects: "project_id",
  recovery: "id"
});

export class CustodyError extends Error {
  constructor(readonly code: string, detail: string) {
    super(`${code}: ${detail}`);
    this.name = "CustodyError";
  }
}

export function openBuilderDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (error: unknown) => { if (!settled) { settled = true; reject(error); } };
    let request: IDBOpenDBRequest;
    try {
      if (!globalThis.indexedDB) throw new CustodyError("STORAGE_UNAVAILABLE", "IndexedDB is unavailable.");
      request = indexedDB.open(builderDatabaseName, 1);
    } catch (error) { fail(error); return; }
    request.onblocked = () => fail(new CustodyError("STORAGE_BLOCKED", "Another browser tab is blocking local custody."));
    request.onerror = () => fail(request.error ?? new CustodyError("STORAGE_UNAVAILABLE", "Local custody could not open."));
    request.onupgradeneeded = (event) => {
      if (settled || event.oldVersion !== 0) { request.transaction?.abort(); return; }
      for (const [name, keyPath] of Object.entries(builderStoreKeys)) request.result.createObjectStore(name, { keyPath });
    };
    request.onsuccess = () => {
      const db = request.result;
      if (settled) { db.close(); return; }
      try {
        const names = Object.keys(builderStoreKeys).sort();
        if (db.version !== 1 || JSON.stringify([...db.objectStoreNames].sort()) !== JSON.stringify(names)) throw new CustodyError("UNSUPPORTED_STORAGE", "Unknown database schema; stored data was retained.");
        const transaction = db.transaction(names, "readonly");
        for (const [name, keyPath] of Object.entries(builderStoreKeys)) {
          if (JSON.stringify(transaction.objectStore(name).keyPath) !== JSON.stringify(keyPath)) throw new CustodyError("UNSUPPORTED_STORAGE", "Unknown store identity schema; stored data was retained.");
        }
        db.onversionchange = () => db.close();
        settled = true;
        resolve(db);
      } catch (error) { db.close(); fail(error); }
    };
  });
}
