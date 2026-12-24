/**
 * Controller-neutral, immutable reusable modifier revisions.  This package
 * deliberately has no knowledge of Glyph, datasets, profiles, or transport.
 */
export type DirectionKey = "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";
export type RawOutput = Readonly<{ raw_x: number; raw_y: number }>;
export type ModifierRevisionContent = Readonly<{
  content_version: 1;
  label: string;
  outputs_by_direction: Readonly<Partial<Record<DirectionKey, RawOutput>>>;
  symmetry_mode: "NONE" | "MIRROR_HORIZONTAL";
  notes?: readonly string[];
}>;
export type ModifierRawProjection = Readonly<{
  projection_version: 1;
  outputs_by_direction: Readonly<Partial<Record<DirectionKey, RawOutput>>>;
}>;
export type ModifierRevision = Readonly<{
  lineage_id: string;
  revision_id: string;
  predecessor_revision_id?: string;
  content: ModifierRevisionContent;
  content_sha256: string;
  raw_projection_sha256: string;
}>;
export type IdSource = () => string;
export type ModifierAssetLineage = Readonly<{ lineage_id: string }>;
export type ModifierOriginLocator = Readonly<{ profile_modifier_id: string }>;
export type CapturedExistingModifier = Readonly<{ revision: ModifierRevision; origin: ModifierOriginLocator }>;
export type RevisionUpdateAvailability = "UPDATE_AVAILABLE" | "UP_TO_DATE" | "UNKNOWN";
export type ExistingModifierInput = Readonly<{
  modifier_id: string;
  label: string;
  outputs_by_direction: Partial<Record<DirectionKey, RawOutput>>;
  symmetry_mode: "NONE" | "MIRROR_HORIZONTAL";
  notes?: readonly string[];
}>;

const directions = new Set<DirectionKey>(["1", "2", "3", "4", "5", "6", "7", "8", "9"]);
const plainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
const fail = (message: string): never => { throw new TypeError(`Invalid modifier revision: ${message}`); };

function assertString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) fail(`${label} must be a nonempty string`);
  return value as string;
}
function assertIntegerByte(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 255) fail(`${label} must be an integer from 0 to 255`);
  return value as number;
}
function assertOnlyKeys(value: Record<string, unknown>, allowed: readonly string[], label: string): void {
  for (const key of Object.keys(value)) if (!allowed.includes(key)) fail(`${label}.${key} is unsupported`);
}
function freeze<T>(value: T): T {
  if (value && typeof value === "object") {
    for (const child of Object.values(value as Record<string, unknown>)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

/** Strictly validates and copies the closed v1 content object. */
export function validateModifierRevisionContent(value: unknown): ModifierRevisionContent {
  if (!plainObject(value)) fail("content must be a plain object");
  const record = value as Record<string, unknown>;
  assertOnlyKeys(record, ["content_version", "label", "outputs_by_direction", "symmetry_mode", "notes"], "content");
  if (record.content_version !== 1) fail("content_version must be 1");
  const label = assertString(record.label, "label");
  if (!plainObject(record.outputs_by_direction)) fail("outputs_by_direction must be a plain object");
  const outputs: Partial<Record<DirectionKey, RawOutput>> = {};
  for (const [direction, output] of Object.entries(record.outputs_by_direction as Record<string, unknown>)) {
    if (!directions.has(direction as DirectionKey)) fail(`outputs_by_direction.${direction} is unsupported`);
    if (!plainObject(output)) fail(`outputs_by_direction.${direction} must be an object`);
    const outputRecord = output as Record<string, unknown>;
    assertOnlyKeys(outputRecord, ["raw_x", "raw_y"], `outputs_by_direction.${direction}`);
    outputs[direction as DirectionKey] = freeze({
      raw_x: assertIntegerByte(outputRecord.raw_x, `outputs_by_direction.${direction}.raw_x`),
      raw_y: assertIntegerByte(outputRecord.raw_y, `outputs_by_direction.${direction}.raw_y`)
    });
  }
  if (record.symmetry_mode !== "NONE" && record.symmetry_mode !== "MIRROR_HORIZONTAL") fail("symmetry_mode is unsupported");
  const result: { content_version: 1; label: string; outputs_by_direction: Partial<Record<DirectionKey, RawOutput>>; symmetry_mode: "NONE" | "MIRROR_HORIZONTAL"; notes?: string[] } = { content_version: 1, label, outputs_by_direction: outputs, symmetry_mode: record.symmetry_mode as "NONE" | "MIRROR_HORIZONTAL" };
  if (Object.prototype.hasOwnProperty.call(record, "notes")) {
    if (!Array.isArray(record.notes) || record.notes.some((note: unknown) => typeof note !== "string" || note.length === 0)) fail("notes must be an array of nonempty strings");
    result.notes = [...(record.notes as string[])];
  }
  return freeze(result);
}

export function rawProjectionFor(content: ModifierRevisionContent): ModifierRawProjection {
  const valid = validateModifierRevisionContent(content);
  return freeze({ projection_version: 1, outputs_by_direction: Object.fromEntries(Object.entries(valid.outputs_by_direction).map(([key, output]) => [key, { ...output! }])) as Partial<Record<DirectionKey, RawOutput>> });
}

/** Frozen JSON spelling: sorted ASCII keys, no whitespace, UTF-16 code-unit escapes for non-ASCII. */
export function canonicalJson(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    if (!Number.isInteger(value)) fail("canonical numeric values must be integers");
    return String(value);
  }
  if (typeof value === "string") return `"${escapeString(value)}"`;
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (!plainObject(value)) fail("canonical value must be a plain object");
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) => `${canonicalJson(key)}:${canonicalJson(record[key])}`).join(",")}}`;
}
function escapeString(value: string): string {
  let output = "";
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code === 0x22) output += "\\\"";
    else if (code === 0x5c) output += "\\\\";
    else if (code === 0x08) output += "\\b";
    else if (code === 0x09) output += "\\t";
    else if (code === 0x0a) output += "\\n";
    else if (code === 0x0c) output += "\\f";
    else if (code === 0x0d) output += "\\r";
    else if (code < 0x20 || code > 0x7e) output += `\\u${code.toString(16).padStart(4, "0")}`;
    else output += String.fromCharCode(code);
  }
  return output;
}

async function digestAscii(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
export function modifierRevisionContentDigest(content: ModifierRevisionContent): Promise<string> { return digestAscii(`Senscope.ModifierRevision.v1\0${canonicalJson(validateModifierRevisionContent(content))}`); }
export function modifierRawProjectionDigest(content: ModifierRevisionContent): Promise<string> { return digestAscii(`Senscope.ModifierRawProjection.v1\0${canonicalJson(rawProjectionFor(content))}`); }

export async function captureModifierRevision(content: unknown, ids: { lineage_id: string; revision_id: string; predecessor_revision_id?: string }): Promise<ModifierRevision> {
  const validated = validateModifierRevisionContent(content); const lineage_id = assertString(ids.lineage_id, "lineage_id"); const revision_id = assertString(ids.revision_id, "revision_id");
  const predecessor_revision_id = ids.predecessor_revision_id === undefined ? undefined : assertString(ids.predecessor_revision_id, "predecessor_revision_id");
  if (predecessor_revision_id === revision_id) fail("revision cannot be its own predecessor");
  return freeze({ lineage_id, revision_id, ...(predecessor_revision_id === undefined ? {} : { predecessor_revision_id }), content: validated, content_sha256: await modifierRevisionContentDigest(validated), raw_projection_sha256: await modifierRawProjectionDigest(validated) });
}
export function publishModifierRevision(content: unknown, lineage_id: string, ids: IdSource, predecessor_revision_id?: string): Promise<ModifierRevision> { return captureModifierRevision(content, { lineage_id, revision_id: assertString(ids(), "generated revision_id"), ...(predecessor_revision_id === undefined ? {} : { predecessor_revision_id }) }); }
/** Creates a durable application lineage; it is deliberately distinct from revision content. */
export function createModifierAssetLineage(ids: IdSource): ModifierAssetLineage { return freeze({ lineage_id: assertString(ids(), "generated lineage_id") }); }
/** Copies only reusable neutral fields; the Profile-local modifier_id is never revision content. */
export async function captureExistingModifier(input: ExistingModifierInput, ids: { lineage_id: string; revision_id: string; predecessor_revision_id?: string }): Promise<CapturedExistingModifier> {
  const profile_modifier_id = assertString(input.modifier_id, "modifier_id");
  const revision = await captureModifierRevision({ content_version: 1, label: input.label, outputs_by_direction: input.outputs_by_direction, symmetry_mode: input.symmetry_mode, ...(input.notes === undefined ? {} : { notes: input.notes }) }, ids);
  return freeze({ revision, origin: freeze({ profile_modifier_id }) });
}
/** Recomputes both digest domains and rejects a claimed digest that does not describe its content. */
export async function validateModifierRevision(value: ModifierRevision): Promise<ModifierRevision> {
  const recomputed = await captureModifierRevision(value.content, value);
  if (value.content_sha256 !== recomputed.content_sha256 || value.raw_projection_sha256 !== recomputed.raw_projection_sha256) fail("claimed digest does not match immutable content");
  return recomputed;
}
/** Fails closed when a durable lineage/revision identity is claimed with different immutable bytes. */
export async function assertCompatibleRevision(existing: ModifierRevision, imported: ModifierRevision): Promise<void> {
  const left = await validateModifierRevision(existing); const right = await validateModifierRevision(imported);
  if (left.lineage_id !== right.lineage_id || left.revision_id !== right.revision_id) return;
  if (canonicalJson(left.content) !== canonicalJson(right.content) || left.predecessor_revision_id !== right.predecessor_revision_id) fail("same lineage/revision identity conflicts with immutable content or predecessor");
}
/**
 * Adds a validated immutable revision to caller-owned custody without merging
 * visible lineages. A known predecessor must belong to the same lineage;
 * absent predecessor custody remains valid and deliberately unknown.
 */
export async function importModifierRevision(custody: readonly ModifierRevision[], imported: ModifierRevision): Promise<readonly ModifierRevision[]> {
  const candidate = await validateModifierRevision(imported);
  const sameIdentity = custody.find((item) => item.lineage_id === candidate.lineage_id && item.revision_id === candidate.revision_id);
  if (sameIdentity) { await assertCompatibleRevision(sameIdentity, candidate); return freeze([...custody]); }
  if (candidate.predecessor_revision_id !== undefined) {
    const knownPredecessor = custody.find((item) => item.lineage_id === candidate.lineage_id && item.revision_id === candidate.predecessor_revision_id);
    const collidingPredecessor = custody.find((item) => item.lineage_id !== candidate.lineage_id && item.revision_id === candidate.predecessor_revision_id);
    if (!knownPredecessor && collidingPredecessor) fail("predecessor belongs to a different lineage");
  }
  return freeze([...custody, candidate]);
}
export function revisionUpdateAvailability(custody: readonly ModifierRevision[], revision: ModifierRevision): RevisionUpdateAvailability {
  if (!custody.some((item) => item.lineage_id === revision.lineage_id && item.revision_id === revision.revision_id)) return "UNKNOWN";
  if (revision.predecessor_revision_id !== undefined && !custody.some((item) => item.lineage_id === revision.lineage_id && item.revision_id === revision.predecessor_revision_id)) return "UNKNOWN";
  if (custody.some((item) => item.lineage_id === revision.lineage_id && item.predecessor_revision_id === revision.revision_id)) return "UPDATE_AVAILABLE";
  return "UP_TO_DATE";
}
