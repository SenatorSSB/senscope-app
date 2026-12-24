import { canonicalJson, importModifierRevision, validateModifierRevision, assertCompatibleRevision, type ModifierRevision } from "@senscope/modifier-assets";
import { CustodyError } from "../builder/storageDatabase";

export type RevisionRecord = Readonly<{
  record_version: 1;
  revision: ModifierRevision;
  origin?: Readonly<{ profile_modifier_id: string }>;
}>;
export type RegistrySnapshot = Readonly<{ keys: readonly IDBValidKey[]; rows: readonly unknown[] }>;
const plain = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;
function exact(value: Record<string, unknown>, allowed: readonly string[]): void {
  if (Object.keys(value).some((key) => !allowed.includes(key))) throw new CustodyError("UNSUPPORTED_RECORD", "Unknown record fields were retained untouched.");
}
export async function validateRevisionRecord(value: unknown): Promise<RevisionRecord> {
  if (!plain(value) || value.record_version !== 1 || !plain(value.revision)) throw new CustodyError("UNSUPPORTED_RECORD", "Unknown revision record/version was retained untouched.");
  exact(value, ["record_version", "revision", "origin"]);
  exact(value.revision, ["lineage_id", "revision_id", "predecessor_revision_id", "content", "content_sha256", "raw_projection_sha256"]);
  const revision = await validateModifierRevision(value.revision as ModifierRevision);
  if (canonicalJson(value.revision) !== canonicalJson(revision)) throw new CustodyError("UNSUPPORTED_RECORD", "Revision normalization would lose stored intent.");
  let origin: RevisionRecord["origin"];
  if (Object.hasOwn(value, "origin")) {
    if (!plain(value.origin) || typeof value.origin.profile_modifier_id !== "string" || !value.origin.profile_modifier_id) throw new CustodyError("UNSUPPORTED_RECORD", "Unknown origin record was retained untouched.");
    exact(value.origin, ["profile_modifier_id"]);
    origin = Object.freeze({ profile_modifier_id: value.origin.profile_modifier_id });
  }
  return Object.freeze({ record_version: 1, revision, ...(origin === undefined ? {} : { origin }) });
}
const sameIdentity = (left: ModifierRevision, right: ModifierRevision) => left.lineage_id === right.lineage_id && left.revision_id === right.revision_id;

/** Validation and hashing finish outside the write transaction. Keys are part of custody. */
export async function validateRegistrySnapshot(snapshot: RegistrySnapshot): Promise<readonly RevisionRecord[]> {
  if (snapshot.keys.length !== snapshot.rows.length) throw new CustodyError("INVALID_RECORD_KEY", "Incomplete registry snapshot.");
  const records = await Promise.all(snapshot.rows.map(validateRevisionRecord));
  const seen = new Set<string>();
  for (const [index, record] of records.entries()) {
    const key = canonicalJson([record.revision.lineage_id, record.revision.revision_id]);
    if (canonicalJson(snapshot.keys[index]) !== key || seen.has(key)) throw new CustodyError("INVALID_RECORD_KEY", "Stored primary key differs from immutable revision identity.");
    seen.add(key);
    await importModifierRevision(records.filter((other) => !sameIdentity(other.revision, record.revision)).map((other) => other.revision), record.revision);
  }
  return Object.freeze(records);
}

/** Joint immutable universe, including dependencies whose registry origin disappeared. */
export async function validateRevisionUniverse(values: readonly ModifierRevision[]): Promise<void> {
  const unique = new Map<string, ModifierRevision>();
  for (const value of values) {
    const revision = await validateModifierRevision(value);
    const key = canonicalJson([revision.lineage_id, revision.revision_id]);
    const prior = unique.get(key);
    if (prior) await assertCompatibleRevision(prior, revision);
    else unique.set(key, revision);
  }
  const revisions = [...unique.values()];
  for (const revision of revisions) await importModifierRevision(revisions.filter((other) => other !== revision), revision);
}
