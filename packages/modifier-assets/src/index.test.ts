import { describe, expect, it } from "vitest";
import { assertCompatibleRevision, canonicalJson, captureExistingModifier, captureModifierRevision, createModifierAssetLineage, importModifierRevision, modifierRawProjectionDigest, modifierRevisionContentDigest, revisionUpdateAvailability, validateModifierRevision, validateModifierRevisionContent } from "./index.js";
import { independentDigestVectors } from "./fixtures/independentDigestVectors.js";

const fixture = { content_version: 1, label: "Synthetic", outputs_by_direction: { "5": { raw_x: 90, raw_y: 150 } }, symmetry_mode: "NONE" } as const;
describe("modifier revision identities", () => {
  it("matches the independent literal digest vectors", async () => {
    expect(canonicalJson(fixture)).toBe('{"content_version":1,"label":"Synthetic","outputs_by_direction":{"5":{"raw_x":90,"raw_y":150}},"symmetry_mode":"NONE"}');
    await expect(modifierRevisionContentDigest(fixture)).resolves.toBe("d639697e4ca2b2190a2f4ca922018c9756bf21e625b0e12158e1e5eda30af05c");
    await expect(modifierRawProjectionDigest(fixture)).resolves.toBe("2d1fba78acb7ece5d1c0446f458b33f551085e501ee3b2225fa4375cb2eac499");
  });
  it("preserves absence, non-center neutral, asymmetry, notes presence, and caller immutability", async () => {
    const source: any = { ...fixture, outputs_by_direction: { "1": { raw_x: 1, raw_y: 2 }, "5": { raw_x: 90, raw_y: 150 } }, notes: [] };
    const revision = await captureModifierRevision(source, { lineage_id: "lineage", revision_id: "revision" }); source.outputs_by_direction["5"].raw_x = 0;
    expect(revision.content.outputs_by_direction["5"]).toEqual({ raw_x: 90, raw_y: 150 }); expect(Object.isFrozen(revision.content)).toBe(true); expect("notes" in revision.content).toBe(true);
    expect(() => { (revision.content.outputs_by_direction["5"] as any).raw_x = 1; }).toThrow();
    expect(() => { (revision as any).revision_id = "mutated"; }).toThrow();
    expect(() => { (revision.content.notes as any).push("mutated"); }).toThrow();
  });
  it("rejects unsupported fields and identity conflicts", async () => {
    expect(() => validateModifierRevisionContent({ ...fixture, unknown: true })).toThrow(/unsupported/);
    const original = await captureModifierRevision(fixture, { lineage_id: "lineage", revision_id: "revision" });
    const changed = await captureModifierRevision({ ...fixture, label: "Changed" }, { lineage_id: "lineage", revision_id: "revision" });
    await expect(assertCompatibleRevision(original, changed)).rejects.toThrow(/conflicts/);
  });
  it("uses UTF-16 escape spelling without normalization", () => {
    expect(canonicalJson("é😀\n")).toBe('"\\u00e9\\ud83d\\ude00\\n"');
    expect(canonicalJson("e\u0301\ud800\u0001/\\\"\b\t\f\r")).toBe('"e\\u0301\\ud800\\u0001/\\\\\\\"\\b\\t\\f\\r"');
  });
  it("keeps missing notes distinct from an empty notes array and ignores a Profile-local locator", async () => {
    const noNotes = await captureExistingModifier({ ...fixture, modifier_id: "local-a" }, { lineage_id: "lineage", revision_id: "one" });
    const emptyNotes = await captureExistingModifier({ ...fixture, modifier_id: "local-b", notes: [] }, { lineage_id: "lineage", revision_id: "two" });
    expect(noNotes.revision.content_sha256).not.toBe(emptyNotes.revision.content_sha256);
    expect(noNotes.revision.content).not.toHaveProperty("modifier_id");
    expect(noNotes.origin).toEqual({ profile_modifier_id: "local-a" });
    expect(() => { (noNotes.origin as any).profile_modifier_id = "mutated"; }).toThrow();
  });
  it("uses independent literal vectors for escapes, UTF-16 units, and optional fields", async () => {
    for (const vector of Object.values(independentDigestVectors)) {
      await expect(modifierRevisionContentDigest(vector.content)).resolves.toBe(vector.content_sha256);
      await expect(modifierRawProjectionDigest(vector.content)).resolves.toBe(vector.raw_projection_sha256);
    }
  });
  it("keeps raw projection identity stable for label, symmetry, and notes-only edits", async () => {
    const base = await captureModifierRevision({ ...fixture, notes: [] }, { lineage_id: "lineage", revision_id: "base" });
    for (const [index, content] of [{ ...base.content, label: "Other" }, { ...base.content, symmetry_mode: "MIRROR_HORIZONTAL" as const }, { ...base.content, notes: ["note"] }].entries()) {
      const changed = await captureModifierRevision(content, { lineage_id: "lineage", revision_id: `changed-${index}` });
      expect(changed.content_sha256).not.toBe(base.content_sha256); expect(changed.raw_projection_sha256).toBe(base.raw_projection_sha256);
    }
  });
  it("creates separate lineages without merging identical content", async () => {
    const values = ["lineage-a", "lineage-b"]; let index = 0;
    const first = createModifierAssetLineage(() => values[index++]!);
    const second = createModifierAssetLineage(() => values[index++]!);
    const one = await publishFor(first.lineage_id, "one"); const two = await publishFor(second.lineage_id, "two");
    expect(one.content_sha256).toBe(two.content_sha256); expect(one.lineage_id).not.toBe(two.lineage_id);
  });
  it("keeps predecessor lineage and custody conflicts explicit", async () => {
    const parent = await captureModifierRevision(fixture, { lineage_id: "lineage-a", revision_id: "one" });
    const child = await captureModifierRevision(fixture, { lineage_id: "lineage-a", revision_id: "two", predecessor_revision_id: "one" });
    const custody = await importModifierRevision(await importModifierRevision([], parent), child);
    expect(revisionUpdateAvailability(custody, parent)).toBe("UPDATE_AVAILABLE");
    expect(revisionUpdateAvailability([child], child)).toBe("UNKNOWN");
    const otherLineageParent = await captureModifierRevision(fixture, { lineage_id: "lineage-b", revision_id: "one" });
    await expect(importModifierRevision([otherLineageParent, parent], child)).resolves.toHaveLength(3);
    await expect(importModifierRevision([parent], await captureModifierRevision(fixture, { lineage_id: "lineage-b", revision_id: "other", predecessor_revision_id: "one" }))).rejects.toThrow(/different lineage/);
  });
  async function publishFor(lineage_id: string, revision_id: string) { return captureModifierRevision(fixture, { lineage_id, revision_id }); }
  it("rejects malformed claimed digests and preserves predecessor as non-content identity", async () => {
    const original = await captureModifierRevision(fixture, { lineage_id: "lineage", revision_id: "one" });
    await expect(validateModifierRevision({ ...original, content_sha256: "0".repeat(64) })).rejects.toThrow(/claimed digest/);
    const successor = await captureModifierRevision(fixture, { lineage_id: "lineage", revision_id: "two", predecessor_revision_id: "one" });
    expect(successor.content_sha256).toBe(original.content_sha256);
    expect(successor.predecessor_revision_id).toBe("one");
  });
});
