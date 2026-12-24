import { profileSchema, type Profile, type RawCoord } from "@senscope/domain";
import { pinnedCapabilityData } from "./pinnedCapability.js";

/** Stable JSON content identity input. Object key order is immaterial; array order is retained. */
export function canonicalGlyphJson(value: unknown): string {
  const ancestors = new Set<object>();
  function visit(item: unknown): string {
    if (item === null || typeof item === "string" || typeof item === "boolean") return JSON.stringify(item);
    if (typeof item === "number" && Number.isFinite(item)) return JSON.stringify(item);
    if (typeof item !== "object" || item === null) throw new Error("Expected finite JSON data");
    if (ancestors.has(item)) throw new Error("Cyclic JSON data");
    ancestors.add(item);
    let result: string;
    if (Array.isArray(item)) {
      result = `[${Array.from(item, visit).join(",")}]`;
    } else {
      if (Object.getPrototypeOf(item) !== Object.prototype && Object.getPrototypeOf(item) !== null) throw new Error("Expected plain JSON object");
      result = `{${Object.keys(item).sort().map((key) => `${JSON.stringify(key)}:${visit((item as Record<string, unknown>)[key])}`).join(",")}}`;
    }
    ancestors.delete(item);
    return result;
  }
  return visit(value);
}

// Keep the trusted snapshot private and detached from anything returned to a caller.
const pinned = /* @__PURE__ */ structuredClone(pinnedCapabilityData);
const pinnedIdentity = /* @__PURE__ */ canonicalGlyphJson(pinned);
export function createGlyphCapability(): typeof pinnedCapabilityData {
  return structuredClone(pinned);
}

export type GlyphRoutingIntent = {
  kind: "physical" | "synthetic" | "unsupported";
  reference: string;
  control: string;
  layer: string;
  precedence: string;
  side_effects: readonly string[];
};
export type GlyphBindingIntent = {
  schema_version: 1;
  profile_id: string;
  capability_id: string;
  source_revision: string;
  baseline_digest: string;
  ownership: "overlay_preserve" | "full";
  bindings: readonly {
    modifier_id: string;
    table_symbol: string;
    routing?: GlyphRoutingIntent;
  }[];
};
export type GlyphAssessmentDiagnostic = {
  code: string;
  message: string;
  modifier_id?: string;
  table_symbol?: string;
};
export type GlyphAssessmentTable = {
  table_symbol: string;
  disposition: "preserved" | "bound_raw_preview" | "unresolved";
  modifier_id?: string;
  points?: readonly RawCoord[];
};

function object(value: unknown, keys: readonly string[], optional: readonly string[] = []): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("Expected object");
  const record = value as Record<string, unknown>;
  if (keys.some((key) => !Object.hasOwn(record, key)) || Object.keys(record).some((key) => !keys.includes(key) && !optional.includes(key))) throw new Error("Unexpected or missing binding fields");
  return record;
}
function text(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0) throw new Error("Expected nonempty binding identity or intent");
  return value;
}
function parseBindingIntent(value: unknown): GlyphBindingIntent {
  const intent = object(value, ["schema_version", "profile_id", "capability_id", "source_revision", "baseline_digest", "ownership", "bindings"]);
  if (intent.schema_version !== 1 || !["overlay_preserve", "full"].includes(String(intent.ownership)) || !Array.isArray(intent.bindings)) throw new Error("Invalid binding schema or ownership mode");
  return {
    schema_version: 1,
    profile_id: text(intent.profile_id), capability_id: text(intent.capability_id),
    source_revision: text(intent.source_revision), baseline_digest: text(intent.baseline_digest),
    ownership: intent.ownership as GlyphBindingIntent["ownership"],
    bindings: intent.bindings.map((value) => {
      const binding = object(value, ["modifier_id", "table_symbol"], ["routing"]);
      let routing: GlyphRoutingIntent | undefined;
      if (binding.routing !== undefined) {
        const route = object(binding.routing, ["kind", "reference", "control", "layer", "precedence", "side_effects"]);
        if (!["physical", "synthetic", "unsupported"].includes(String(route.kind)) || !Array.isArray(route.side_effects)) throw new Error("Invalid routing intent");
        routing = { kind: route.kind as GlyphRoutingIntent["kind"], reference: text(route.reference), control: text(route.control), layer: text(route.layer), precedence: text(route.precedence), side_effects: route.side_effects.map(text) };
      }
      return { modifier_id: text(binding.modifier_id), table_symbol: text(binding.table_symbol), ...(routing === undefined ? {} : { routing }) };
    })
  };
}

/** Read-only raw table assessment. No caller-supplied route can grant source or hardware authority. */
export function assessGlyphRealization(input: { profile: unknown; capability: unknown; bindingIntent: unknown }) {
  const profile: Profile = profileSchema.parse(input.profile);
  const intent = parseBindingIntent(input.bindingIntent);
  const diagnostics: GlyphAssessmentDiagnostic[] = [];
  const tables: GlyphAssessmentTable[] = [];
  const add = (code: string, message: string, modifier_id?: string, table_symbol?: string): void => {
    diagnostics.push({ code, message, ...(modifier_id === undefined ? {} : { modifier_id }), ...(table_symbol === undefined ? {} : { table_symbol }) });
  };
  const pinnedMatch = canonicalGlyphJson(input.capability) === pinnedIdentity;
  if (!pinnedMatch) add("capability_mismatch", "Capability must exactly match the pinned Glyph source snapshot, table order and baseline.");
  if (intent.profile_id !== profile.profile_id) add("profile_identity_mismatch", "Binding intent belongs to a different Profile.");
  if (intent.capability_id !== pinned.capability_id || intent.source_revision !== pinned.source_revision || intent.baseline_digest !== pinned.baseline_digest) add("binding_capability_mismatch", "Binding intent does not name the exact pinned capability, source revision and baseline.");
  const identitiesMatch = diagnostics.length === 0;
  if (profile.modifiers.length > pinned.table_count) add("logical_capacity_exceeded", "Logical modifier demand exceeds the target's distinct table count; no mappings are collapsed.");
  const modifierCounts = new Map<string, number>();
  for (const modifier of profile.modifiers) modifierCounts.set(modifier.modifier_id, (modifierCounts.get(modifier.modifier_id) ?? 0) + 1);
  for (const [id, count] of modifierCounts) if (count > 1) add("duplicate_modifier_identity", "Profile modifier identity is ambiguous.", id);
  for (const binding of intent.bindings) {
    if (!modifierCounts.has(binding.modifier_id)) add("unknown_modifier", "Binding names no Profile modifier.", binding.modifier_id, binding.table_symbol);
    if (!pinned.baseline_tables.some((table) => table.symbol === binding.table_symbol)) add("unknown_table", "Binding names no pinned target table.", binding.modifier_id, binding.table_symbol);
    if (intent.bindings.filter((other) => other.modifier_id === binding.modifier_id).length > 1) add("duplicate_modifier_binding", "A modifier has multiple binding entries; no one is selected.", binding.modifier_id, binding.table_symbol);
    if (binding.routing === undefined) add("routing_missing", "Physical routing, layer, precedence and side effects have no supplied intent or authority.", binding.modifier_id, binding.table_symbol);
    else add(binding.routing.kind === "unsupported" ? "routing_unsupported" : binding.routing.kind === "synthetic" ? "synthetic_routing_only" : "routing_unverified", "Supplied routing intent is retained for assessment only; it grants no accepted real correspondence.", binding.modifier_id, binding.table_symbol);
  }
  for (const modifier of profile.modifiers) if (!intent.bindings.some((binding) => binding.modifier_id === modifier.modifier_id)) add("unbound_modifier", "No target is selected for this modifier.", modifier.modifier_id);
  if (identitiesMatch) for (const baseline of pinned.baseline_tables) {
    const matches = intent.bindings.filter((binding) => binding.table_symbol === baseline.symbol);
    if (matches.length === 0) {
      if (intent.ownership === "overlay_preserve") tables.push({ table_symbol: baseline.symbol, disposition: "preserved", points: baseline.points.map(([raw_x, raw_y]) => ({ raw_x, raw_y })) });
      else { add("full_ownership_incomplete", "Full ownership requires an explicit binding for every target table.", undefined, baseline.symbol); tables.push({ table_symbol: baseline.symbol, disposition: "unresolved" }); }
      continue;
    }
    if (matches.length > 1) { add("duplicate_table_binding", "Multiple bindings name this table; no one is selected.", undefined, baseline.symbol); tables.push({ table_symbol: baseline.symbol, disposition: "unresolved" }); continue; }
    const binding = matches[0]!;
    const modifier = profile.modifiers.find((candidate) => candidate.modifier_id === binding.modifier_id);
    if (modifier === undefined || modifierCounts.get(binding.modifier_id) !== 1 || intent.bindings.filter((candidate) => candidate.modifier_id === binding.modifier_id).length !== 1) { tables.push({ table_symbol: baseline.symbol, disposition: "unresolved" }); continue; }
    const points = pinned.direction_order.map((direction) => modifier.outputs_by_direction[String(direction) as keyof typeof modifier.outputs_by_direction]);
    const missing = pinned.direction_order.filter((_, index) => points[index] === undefined);
    if (missing.length > 0) { add("missing_directions", `Owned table requires explicit directions ${missing.join(", ")}; no center, mirror or default filling is performed.`, modifier.modifier_id, baseline.symbol); tables.push({ table_symbol: baseline.symbol, disposition: "unresolved", modifier_id: modifier.modifier_id }); }
    else tables.push({ table_symbol: baseline.symbol, disposition: "bound_raw_preview", modifier_id: modifier.modifier_id, points: points.map((point) => ({ ...point! })) });
  }
  const representationIssues = diagnostics.filter((diagnostic) => !["routing_missing", "routing_unverified", "routing_unsupported", "synthetic_routing_only"].includes(diagnostic.code));
  return {
    schema_version: 1, artifact_kind: "glyph_realization_assessment", status: "preview_only",
    hardware_acceptance: "not_tested", routing_authority: "unverified",
    capabilities: { firmware_export: false, device_write: false, source_generation: false },
    profile: { profile_id: profile.profile_id, profile_format_version: profile.profile_format_version, dataset_id: profile.dataset_id },
    profile_intent: profile,
    capability: { capability_id: pinned.capability_id, source_revision: pinned.source_revision, baseline_digest: pinned.baseline_digest, matched: pinnedMatch },
    binding_intent: intent,
    raw_representation: representationIssues.length === 0 ? "complete" : "incomplete",
    direction_order: [...pinned.direction_order], direction_rows: structuredClone(pinned.direction_rows), tables, diagnostics
  } as const;
}
