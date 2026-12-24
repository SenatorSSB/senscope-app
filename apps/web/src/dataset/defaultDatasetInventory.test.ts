import { describe, expect, it } from "vitest";
import {
  assertDefaultLeftStickDatasetBuildParity,
  createDefaultLeftStickDatasetArtifacts,
  defaultLeftStickDatasetArtifactInventory,
  matchDefaultLeftStickDatasetArtifactFilename
} from "./defaultDatasetInventory";

const bytes = (value: string): Uint8Array => new TextEncoder().encode(value);

const urls = Object.fromEntries(
  defaultLeftStickDatasetArtifactInventory.map(({ filename }) => [filename, `/assets/${filename}`])
);

describe("default dataset artifact inventory", () => {
  it("contains the exact unique fifteen-entry canonical order", () => {
    expect(defaultLeftStickDatasetArtifactInventory).toEqual([
      { role: "manifest", filename: "manifest.json" },
      { role: "effectiveOutputs", filename: "effective_outputs.left_stick.json" },
      { role: "rawToEffective", filename: "raw_to_effective.left_stick.json" },
      { role: "effectiveEquivalence", filename: "effective_equivalence.left_stick.json" },
      { role: "derivedMetrics", filename: "derived_metrics.left_stick.json" },
      { role: "fixtureResults", filename: "fixture_results.json" },
      { role: "ruleLegends", filename: "rule_legends.json" },
      { role: "mapVariants", filename: "map_variants.left_stick.json" },
      { role: "resolvedOutcomeLookups", filename: "resolved_outcome_lookups.left_stick.json" },
      { role: "semanticFixtureResults", filename: "semantic_fixture_results.left_stick.json" },
      { role: "semanticSources", filename: "semantic_sources.left_stick.json" },
      { role: "semanticMemberships", filename: "semantic_memberships.left_stick.json" },
      { role: "semanticSourceCandidates", filename: "semantic_source_candidates.left_stick.json" },
      { role: "semanticArtifactAudit", filename: "semantic_artifact_audit.left_stick.json" },
      { role: "sourceInventory", filename: "source_files.json" }
    ]);
    expect(defaultLeftStickDatasetArtifactInventory).toHaveLength(15);
    expect(new Set(defaultLeftStickDatasetArtifactInventory.map(({ filename }) => filename)).size).toBe(15);
    expect(new Set(defaultLeftStickDatasetArtifactInventory.map(({ role }) => role)).size).toBe(15);
  });

  it("matches exact and one-hash Vite names but rejects malformed suffixes", () => {
    expect(matchDefaultLeftStickDatasetArtifactFilename("manifest.json")).toEqual(["manifest.json"]);
    expect(matchDefaultLeftStickDatasetArtifactFilename("manifest-AbC_123.json")).toEqual(["manifest.json"]);
    expect(matchDefaultLeftStickDatasetArtifactFilename("manifestX-abc.json")).toEqual([]);
    expect(matchDefaultLeftStickDatasetArtifactFilename("manifest-abc.def.json")).toEqual([]);
    expect(matchDefaultLeftStickDatasetArtifactFilename("manifest-.json")).toEqual([]);
    expect(matchDefaultLeftStickDatasetArtifactFilename("effective_outputsXleft_stick-abc.json")).toEqual([]);
    expect(matchDefaultLeftStickDatasetArtifactFilename("effective_outputs.left_stick-abc.def.json")).toEqual([]);
  });

  it("constructs the same ordered artifacts regardless of URL input order", () => {
    const shuffled = Object.fromEntries(Object.entries(urls).reverse());
    const artifacts = createDefaultLeftStickDatasetArtifacts(shuffled);
    expect(Object.keys(artifacts)).toEqual(
      defaultLeftStickDatasetArtifactInventory.map(({ role }) => role)
    );
    expect(artifacts).toEqual(
      Object.fromEntries(defaultLeftStickDatasetArtifactInventory.map(({ role, filename }) => [role, urls[filename]]))
    );
  });

  it.each([
    ["missing", (input: Record<string, string>) => { delete input["manifest.json"]; }],
    ["extra", (input: Record<string, string>) => { input["semantic_validation_results.left_stick.json"] = "/extra"; }],
    ["missing and extra", (input: Record<string, string>) => {
      delete input["manifest.json"];
      input["semantic_validation_results.left_stick.json"] = "/extra";
    }]
  ])("rejects %s names with deterministic diagnostics", (label, mutate) => {
    const input = { ...urls };
    mutate(input);
    expect(() => createDefaultLeftStickDatasetArtifacts(input)).toThrow(
      label === "missing and extra"
        ? "missing: manifest.json; extra: semantic_validation_results.left_stick.json"
        : label === "missing"
          ? "missing: manifest.json"
          : "extra: semantic_validation_results.left_stick.json"
    );
  });

  it("accepts exact byte parity for every canonical artifact", () => {
    const built: Array<{ path: string; bytes: Uint8Array }> = defaultLeftStickDatasetArtifactInventory.map(({ filename }) => ({
      path: `/dist/assets/${filename.replace(".json", "-hash.json")}`,
      bytes: bytes(filename)
    }));
    const source = defaultLeftStickDatasetArtifactInventory.map(({ filename }) => ({
      filename, path: `/data/compiled/${filename}`, bytes: bytes(filename)
    }));
    const windowsBuilt = built.map((asset) => ({ ...asset, path: asset.path.replaceAll("/", "\\\\") }));
    expect(() => assertDefaultLeftStickDatasetBuildParity(windowsBuilt, source)).not.toThrow();
    built.reverse();
    source.reverse();
    expect(() => assertDefaultLeftStickDatasetBuildParity(built, source)).not.toThrow();
  });

  it.each(["missing", "duplicate", "ambiguous", "mismatch"])("rejects deterministic %s parity failures", (kind) => {
    const built: Array<{ path: string; bytes: Uint8Array }> = defaultLeftStickDatasetArtifactInventory.map(({ filename }) => ({
      path: `/dist/assets/${filename.replace(".json", "-hash.json")}`,
      bytes: bytes(filename)
    }));
    const source = defaultLeftStickDatasetArtifactInventory.map(({ filename }) => ({
      filename, path: `/data/compiled/${filename}`, bytes: bytes(filename)
    }));
    if (kind === "missing") built.splice(0, 1);
    if (kind === "duplicate") built.push({ ...built[0]!, path: "/other/manifest-hash.json" });
    if (kind === "mismatch") {
      const changed = built[0]!.bytes.slice();
      changed[0]! ^= 1;
      built[0] = { ...built[0]!, bytes: changed };
    }
    const matcher = kind === "ambiguous"
      ? (filename: string) => filename === "ambiguous.json"
        ? ["fixture_results.json", "manifest.json"]
        : matchDefaultLeftStickDatasetArtifactFilename(filename)
      : undefined;
    if (kind === "ambiguous") built.push({ path: "/dist/assets/ambiguous.json", bytes: bytes("ambiguous") });
    const expected = {
      missing: "missing: manifest.json",
      duplicate: "duplicate: manifest.json: /dist/assets/manifest-hash.json, /other/manifest-hash.json",
      ambiguous: "duplicate: fixture_results.json: /dist/assets/ambiguous.json, /dist/assets/fixture_results-hash.json; manifest.json: /dist/assets/ambiguous.json, /dist/assets/manifest-hash.json; ambiguous: ambiguous.json: fixture_results.json, manifest.json",
      mismatch: "mismatch: manifest.json: /dist/assets/manifest-hash.json != /data/compiled/manifest.json"
    }[kind];
    expect(() => assertDefaultLeftStickDatasetBuildParity(built, source, matcher)).toThrowError(
      new Error(`Default dataset source/build parity mismatch (${expected})`)
    );
  });
});
