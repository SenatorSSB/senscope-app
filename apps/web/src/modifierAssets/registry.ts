import { canonicalJson } from "@senscope/modifier-assets";
import { CustodyError, openBuilderDatabase } from "../builder/storageDatabase";
import { comparedWrite, readStores, validateIdentitySnapshot } from "../builder/custody";
import { validateRevisionRecord, type RevisionRecord } from "./records";
export { validateRevisionRecord, validateRegistrySnapshot, type RevisionRecord, type RegistrySnapshot } from "./records";
export interface RevisionRegistry {
  load(): Promise<readonly RevisionRecord[]>;
  admit(record: RevisionRecord): Promise<readonly RevisionRecord[]>;
}
const identity = (record: RevisionRecord) => canonicalJson([record.revision.lineage_id, record.revision.revision_id]);
/** Designer and project admission lock the same joint immutable identity universe. */
export const browserRevisionRegistry: RevisionRegistry = Object.freeze({
  async load() {
    const db = await openBuilderDatabase();
    try { return (await validateIdentitySnapshot(await readStores(db, ["revisions","bundles"]))).records; }
    finally { db.close(); }
  },
  async admit(input: RevisionRecord) {
    const candidate = await validateRevisionRecord(input);
    const db = await openBuilderDatabase();
    try {
      const snapshot = await readStores(db, ["revisions","bundles"]);
      const { records } = await validateIdentitySnapshot(snapshot, [candidate.revision]);
      const existing = records.find((record) => identity(record) === identity(candidate));
      const result = existing ? records : Object.freeze([...records, candidate]);
      await comparedWrite(db, snapshot, (tx) => { if (!existing) tx.objectStore("revisions").add(candidate); });
      return result;
    } catch (error) {
      // Preserve the established A2 retry code for a joint custody race.
      if (error instanceof CustodyError && error.code === "CUSTODY_CHANGED") throw new CustodyError("REGISTRY_CHANGED", "Local revisions/bundles changed in another tab. Retry the same revision explicitly.");
      throw error;
    } finally { db.close(); }
  }
});
