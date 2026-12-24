import { describe, expect, it } from "vitest";
import type { Profile } from "@senscope/domain";
import { assessGlyphRealization, canonicalGlyphJson, createGlyphCapability, type GlyphBindingIntent } from "./index.js";

const raw = [[13,24],[127,35],[218,46],[57,129],[90,150],[199,132],[71,203],[130,219],[239,241]] as const;
function input() {
  const capability = createGlyphCapability();
  const profile: Profile = {
    profile_id: "synthetic-nine-way", profile_format_version: 1, controller_family: "untrusted-label", dataset_id: "synthetic-only",
    modifiers: [{ modifier_id: "logical-a", label: "Not a routing authority", symmetry_mode: "NONE", outputs_by_direction: Object.fromEntries(raw.map(([raw_x,raw_y], i) => [String(i + 1), { raw_x,raw_y }])) }]
  };
  const bindingIntent: GlyphBindingIntent = { schema_version: 1, profile_id: profile.profile_id, capability_id: capability.capability_id, source_revision: capability.source_revision, baseline_digest: capability.baseline_digest, ownership: "overlay_preserve", bindings: [{modifier_id: "logical-a", table_symbol: "kX1Table"}] };
  return {profile, capability, bindingIntent};
}
function codes(result: ReturnType<typeof assessGlyphRealization>) { return result.diagnostics.map((d) => d.code); }
function reordered(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reordered);
  if (value !== null && typeof value === "object") return Object.fromEntries(Object.entries(value).reverse().map(([key, item]) => [key, reordered(item)]));
  return value;
}

describe("Glyph read-only raw realization assessment", () => {
  it("preserves nine independent raw points, asymmetric opposites and non-center 5 in explicit row order", () => {
    const value = input(); const before = canonicalGlyphJson(value);
    const result = assessGlyphRealization(value);
    expect(result.tables.find((t) => t.table_symbol === "kX1Table")?.points).toEqual(raw.map(([raw_x,raw_y]) => ({raw_x,raw_y})));
    expect(result.direction_rows).toEqual(Array.from({length: 9}, (_, i) => ({direction: i + 1, row_index: i})));
    expect(result).toMatchObject({status: "preview_only", raw_representation: "complete", routing_authority: "unverified", hardware_acceptance: "not_tested", capabilities: {firmware_export: false, device_write: false, source_generation: false}});
    expect(codes(result)).toEqual(["routing_missing"]);
    expect(canonicalGlyphJson(value)).toBe(before);
    result.profile_intent.modifiers[0]!.outputs_by_direction["5"]!.raw_x = 0;
    expect(canonicalGlyphJson(value)).toBe(before);
  });

  it("preserves all 27 unowned baseline tables exactly without inferring from labels or controller family", () => {
    const value = input(); const result = assessGlyphRealization(value);
    const preserved = result.tables.filter((t) => t.disposition === "preserved");
    expect(preserved).toHaveLength(27);
    for (const table of preserved) expect(table.points).toEqual(value.capability.baseline_tables.find((b) => b.symbol === table.table_symbol)!.points.map(([raw_x,raw_y]) => ({raw_x,raw_y})));
    value.bindingIntent.bindings = [];
    expect(codes(assessGlyphRealization(value))).toContain("unbound_modifier");
  });

  it("retains incomplete raw intent and reports missing directions without center or mirror filling", () => {
    const value = input(); delete value.profile.modifiers[0]!.outputs_by_direction["7"];
    value.profile.modifiers[0]!.symmetry_mode = "MIRROR_HORIZONTAL";
    const result = assessGlyphRealization(value);
    expect(codes(result)).toContain("missing_directions");
    expect(result.tables.find((t) => t.table_symbol === "kX1Table")).toEqual({table_symbol: "kX1Table", modifier_id: "logical-a", disposition: "unresolved"});
    expect(result.profile_intent.modifiers[0]!.outputs_by_direction).toEqual(value.profile.modifiers[0]!.outputs_by_direction);
  });

  it.each(["physical", "synthetic", "unsupported"] as const)("never promotes %s routing claims into authority", (kind) => {
    const value = input();
    value.bindingIntent.bindings = [{modifier_id: "logical-a", table_symbol: "kX1Table", routing: {kind, reference: value.capability.source_revision, control: "claimed-control", layer: "claimed-layer", precedence: "claimed-priority", side_effects: []}}];
    const result = assessGlyphRealization(value);
    expect(result.routing_authority).toBe("unverified"); expect(result.status).toBe("preview_only");
    expect(codes(result)).toContain(kind === "physical" ? "routing_unverified" : kind === "synthetic" ? "synthetic_routing_only" : "routing_unsupported");
  });

  it("requires all 28 targets for full ownership and accepts only explicit complete synthetic coverage", () => {
    const value = input(); value.bindingIntent.ownership = "full";
    expect(codes(assessGlyphRealization(value)).filter((code) => code === "full_ownership_incomplete")).toHaveLength(27);
    value.profile.modifiers = value.capability.baseline_tables.map((_, i) => ({...structuredClone(value.profile.modifiers[0]!), modifier_id: `logical-${i}`}));
    value.bindingIntent.bindings = value.capability.baseline_tables.map((table,i) => ({modifier_id: `logical-${i}`, table_symbol: table.symbol, routing: {kind: "synthetic", reference: "fixture", control: `control-${i}`, layer: "fixture", precedence: "fixture", side_effects: []}}));
    const result = assessGlyphRealization(value);
    expect(result.raw_representation).toBe("complete"); expect(result.tables).toHaveLength(28);
    expect(result.tables.every((t) => t.disposition === "bound_raw_preview")).toBe(true);
    expect(result.routing_authority).toBe("unverified");
  });

  it("rejects ambiguous, unknown and duplicate targets without collapsing mappings", () => {
    const value = input(); value.profile.modifiers.push({...structuredClone(value.profile.modifiers[0]!), modifier_id: "second"});
    value.bindingIntent.bindings = [{modifier_id: "logical-a", table_symbol: "kX1Table"}, {modifier_id: "second", table_symbol: "kX1Table"}, {modifier_id: "missing", table_symbol: "invented"}];
    const result = assessGlyphRealization(value);
    expect(codes(result)).toEqual(expect.arrayContaining(["duplicate_table_binding", "unknown_modifier", "unknown_table"]));
    expect(result.tables.find((t) => t.table_symbol === "kX1Table")?.points).toBeUndefined();
    value.bindingIntent.bindings = [{modifier_id: "logical-a", table_symbol: "kX1Table"}, {modifier_id: "logical-a", table_symbol: "kY2Table"}];
    expect(codes(assessGlyphRealization(value))).toContain("duplicate_modifier_binding");
    expect(assessGlyphRealization(value).tables.filter((t) => t.disposition === "bound_raw_preview")).toHaveLength(0);
  });

  it("diagnoses more logical modifiers than unique targets and retains every raw assignment", () => {
    const value = input(); value.profile.modifiers = Array.from({length: 29}, (_,i) => ({...structuredClone(value.profile.modifiers[0]!), modifier_id: `m${i}`}));
    value.bindingIntent.bindings = [];
    const result = assessGlyphRealization(value);
    expect(codes(result)).toContain("logical_capacity_exceeded");
    expect(result.profile_intent.modifiers).toHaveLength(29);
    expect(codes(result).filter((code) => code === "unbound_modifier")).toHaveLength(29);
  });

  it("rejects wrong source, hash, baseline, order and direction mapping while accepting harmless object-key ordering", () => {
    const value = input();
    for (const mutate of [
      (c: any) => { c.source_revision = "wrong"; },
      (c: any) => { c.source_files[Object.keys(c.source_files)[0]!] = "0".repeat(64); },
      (c: any) => { c.baseline_digest = "0".repeat(64); },
      (c: any) => { c.baseline_tables.reverse(); },
      (c: any) => { c.baseline_tables[0].points[0][0]++; },
      (c: any) => { c.direction_rows[0].row_index = 8; }
    ]) {
      const capability = structuredClone(value.capability); mutate(capability);
      const result = assessGlyphRealization({...value, capability});
      expect(codes(result)).toContain("capability_mismatch"); expect(result.tables).toHaveLength(0);
    }
    expect(assessGlyphRealization({...value, capability: reordered(value.capability)})).toEqual(assessGlyphRealization(value));
    expect(createGlyphCapability()).toEqual(value.capability);
  });

  it("rejects mismatched Profile and binding source identities without assessment tables", () => {
    const value = input(); value.bindingIntent.profile_id = "different"; value.bindingIntent.baseline_digest = "different";
    const result = assessGlyphRealization(value);
    expect(codes(result)).toEqual(expect.arrayContaining(["profile_identity_mismatch", "binding_capability_mismatch"])); expect(result.tables).toEqual([]);
  });

  it("validates Profile and explicit sidecar shape without changing neutral Profile schema", () => {
    const value = input();
    expect(() => assessGlyphRealization({...value, bindingIntent: {...value.bindingIntent, firmware_write: true}})).toThrow();
    value.profile.modifiers[0]!.outputs_by_direction["5"]!.raw_x = 256;
    expect(() => assessGlyphRealization(value)).toThrow();
  });

  it("canonicalizes JSON keys, preserves array order and rejects non-JSON data", () => {
    expect(canonicalGlyphJson({b: 2,a: [1,3]})).toBe(canonicalGlyphJson({a: [1,3],b: 2}));
    expect(canonicalGlyphJson([1,3])).not.toBe(canonicalGlyphJson([3,1]));
    const cyclic: unknown[] = []; cyclic.push(cyclic);
    for (const invalid of [NaN,undefined,cyclic,new Date(),[undefined]]) expect(() => canonicalGlyphJson(invalid)).toThrow();
  });
});
