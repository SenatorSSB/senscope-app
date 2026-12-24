import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { constructPublication, preparePublication, type ModifierCaptureSource } from "./publication";
import { validateRegistrySnapshot, validateRevisionRecord, type RevisionRecord } from "./registry";

beforeEach(async () => {
  const { webcrypto } = await vi.importActual<{ webcrypto: Crypto }>("node:crypto");
  vi.stubGlobal("crypto", webcrypto);
});
afterEach(() => vi.unstubAllGlobals());
const source = (): ModifierCaptureSource => ({ modifier_id: "reused-profile-id", label: "Synthetic asymmetric intent", symmetry_mode: "MIRROR_HORIZONTAL", outputs_by_direction: Object.fromEntries(Array.from({ length: 9 }, (_, index) => [String(index + 1), { raw_x: 13 + index * 19, raw_y: 31 + index * 11 }])), notes: [] });
const ids = () => { let n = 0; return () => `synthetic-id-${++n}`; };

describe("Designer publication boundary", () => {
  it("freezes explicit asymmetric source fields and fresh identities before asynchronous construction", async () => {
    const original = source();
    const input = preparePublication(original, undefined, ids());
    (original.outputs_by_direction as Record<string, { raw_x: number }>)["5"]!.raw_x = 250;
    const captured = await constructPublication(input);
    expect(captured.revision.content.outputs_by_direction["5"]).toEqual({ raw_x: 89, raw_y: 75 });
    expect(Object.keys(captured.revision.content.outputs_by_direction)).toHaveLength(9);
    expect(captured.revision.content.symmetry_mode).toBe("MIRROR_HORIZONTAL");
    expect(captured.revision.content.notes).toEqual([]);
    expect(captured.origin).toEqual({ profile_modifier_id: "reused-profile-id" });
    expect(captured.revision.lineage_id).not.toBe("reused-profile-id");
    expect(captured.revision.revision_id).not.toBe(captured.revision.lineage_id);
    expect(await constructPublication(input)).toEqual(captured);
  });
  it("preserves missing directions, absent notes, non-center5, and explicit predecessor identity", async () => {
    const input = preparePublication({ modifier_id: "profile-local", label: "Partial", symmetry_mode: "NONE", outputs_by_direction: { "5": { raw_x: 137, raw_y: 119 } } }, { lineage_id: "selected-lineage", predecessor_revision_id: "selected-predecessor" }, () => "new-revision");
    const record = await constructPublication(input);
    expect(record.revision).toMatchObject({ lineage_id: "selected-lineage", predecessor_revision_id: "selected-predecessor", revision_id: "new-revision" });
    expect(record.revision.content.outputs_by_direction).toEqual({ "5": { raw_x: 137, raw_y: 119 } });
    expect(record.revision.content).not.toHaveProperty("notes");
    expect(() => preparePublication(undefined)).toThrow("explicitly selected modifier");
    expect(() => preparePublication(source(), { lineage_id: "", predecessor_revision_id: "" })).toThrow("explicitly");
  });
  it("distinguishes label-only content from raw changes and reused Profile IDs from lineages", async () => {
    const generate = ids();
    const first = await constructPublication(preparePublication(source(), undefined, generate));
    const renamed = await constructPublication(preparePublication({ ...source(), label: "Renamed" }, { lineage_id: first.revision.lineage_id, predecessor_revision_id: first.revision.revision_id }, generate));
    expect(renamed.revision.content_sha256).not.toBe(first.revision.content_sha256);
    expect(renamed.revision.raw_projection_sha256).toBe(first.revision.raw_projection_sha256);
    const independent = await constructPublication(preparePublication(source(), undefined, generate));
    expect(independent.origin).toEqual(first.origin);
    expect(independent.revision.lineage_id).not.toBe(first.revision.lineage_id);
    expect(first.revision.content.label).toBe("Synthetic asymmetric intent");
  });
});

describe("immutable registry admission", () => {
  let record: RevisionRecord;
  beforeEach(async () => { record = await constructPublication(preparePublication(source(), undefined, ids())); });
  it("validates compound key custody and rejects digest/unknown-envelope/root loss", async () => {
    const key = [record.revision.lineage_id, record.revision.revision_id];
    expect(await validateRegistrySnapshot({ keys: [key], rows: [record] })).toEqual([record]);
    await expect(validateRegistrySnapshot({ keys: [["wrong", "key"]], rows: [record] })).rejects.toThrow("INVALID_RECORD_KEY");
    await expect(validateRevisionRecord({ ...record, future: true })).rejects.toThrow("Unknown record fields");
    await expect(validateRevisionRecord({ ...record, record_version: 2 })).rejects.toThrow("Unknown revision record/version");
    await expect(validateRevisionRecord({ ...record, revision: { ...record.revision, future: true } })).rejects.toThrow("Unknown record fields");
    await expect(validateRevisionRecord({ ...record, revision: { ...record.revision, content_sha256: "0".repeat(64) } })).rejects.toThrow("digest");
    expect(record.revision.content.notes).toEqual([]);
  });
  it("checks predecessor conflicts across the entire snapshot independent of key order", async () => {
    const other = await constructPublication(preparePublication(source(), { lineage_id: "z-lineage", predecessor_revision_id: record.revision.revision_id }, () => "other-revision"));
    await expect(validateRegistrySnapshot({ keys: [[other.revision.lineage_id, other.revision.revision_id], [record.revision.lineage_id, record.revision.revision_id]], rows: [other, record] })).rejects.toThrow("different lineage");
  });
});
