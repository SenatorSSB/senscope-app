import type { DatasetArtifactUrlDescriptor } from "./loadDataset";

export const defaultLeftStickDatasetArtifactInventory = [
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
] as const satisfies ReadonlyArray<{
  role: keyof DatasetArtifactUrlDescriptor["artifacts"];
  filename: string;
}>;

type InventoryEntry = (typeof defaultLeftStickDatasetArtifactInventory)[number];
type DefaultArtifactUrls = Readonly<Record<string, string>>;

export type DefaultDatasetParityBuiltAsset = Readonly<{ path: string; bytes: Uint8Array }>;
export type DefaultDatasetParitySourceAsset = Readonly<{ filename: string; path: string; bytes: Uint8Array }>;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function matchDefaultLeftStickDatasetArtifactFilename(filename: string): string[] {
  return defaultLeftStickDatasetArtifactInventory
    .flatMap(({ filename: logicalFilename }) => {
      const stem = logicalFilename.slice(0, -".json".length);
      return filename === logicalFilename ||
        new RegExp(`^${escapeRegExp(stem)}-[A-Za-z0-9_-]+\\.json$`).test(filename)
        ? [logicalFilename]
        : [];
    });
}

export function assertDefaultLeftStickDatasetBuildParity(
  builtAssets: ReadonlyArray<DefaultDatasetParityBuiltAsset>,
  sourceAssets: ReadonlyArray<DefaultDatasetParitySourceAsset>,
  matchFilename: (filename: string) => string[] = matchDefaultLeftStickDatasetArtifactFilename
): void {
  const matched = new Map<string, DefaultDatasetParityBuiltAsset[]>();
  const ambiguous: string[] = [];
  for (const asset of builtAssets) {
    const basename = asset.path.split(/[\\/]/).pop() ?? asset.path;
    const matches = matchFilename(basename).sort();
    if (matches.length > 1) ambiguous.push(`${basename}: ${matches.join(", ")}`);
    for (const filename of matches) matched.set(filename, [...(matched.get(filename) ?? []), asset]);
  }
  const expected = defaultLeftStickDatasetArtifactInventory.map(({ filename }) => filename);
  const missing = expected.filter((filename) => !matched.has(filename)).sort();
  const duplicate = [...matched.entries()]
    .filter(([, assets]) => assets.length > 1)
    .map(([filename, assets]) => `${filename}: ${assets.map(({ path }) => path).sort().join(", ")}`)
    .sort();
  const sourceByFilename = new Map(sourceAssets.map((asset) => [asset.filename, asset]));
  const mismatch = expected.filter((filename) => matched.get(filename)?.length === 1).flatMap((filename) => {
    const built = matched.get(filename)![0]!;
    const source = sourceByFilename.get(filename);
    return !source || !bytesEqual(built.bytes, source.bytes)
      ? [`${filename}: ${built.path} != ${source?.path ?? "<missing source>"}`]
      : [];
  }).sort();
  if (missing.length || duplicate.length || ambiguous.length || mismatch.length) {
    const diagnostics = [
      ...(missing.length ? [`missing: ${missing.join(", ")}`] : []),
      ...(duplicate.length ? [`duplicate: ${duplicate.join("; ")}`] : []),
      ...(ambiguous.length ? [`ambiguous: ${ambiguous.sort().join("; ")}`] : []),
      ...(mismatch.length ? [`mismatch: ${mismatch.join("; ")}`] : [])
    ];
    throw new Error(`Default dataset source/build parity mismatch (${diagnostics.join("; ")})`);
  }
}

function bytesEqual(left: Uint8Array, right: Uint8Array): boolean {
  return left.length === right.length && left.every((byte, index) => byte === right[index]);
}

export function createDefaultLeftStickDatasetArtifacts(
  urls: DefaultArtifactUrls
): DatasetArtifactUrlDescriptor["artifacts"] {
  const expectedNames: string[] = defaultLeftStickDatasetArtifactInventory.map(
    ({ filename }) => filename
  );
  const actualNames = Object.keys(urls);
  const missing = expectedNames.filter((filename) => !(filename in urls)).sort();
  const extra = actualNames.filter((filename) => !expectedNames.includes(filename)).sort();

  if (missing.length > 0 || extra.length > 0) {
    const diagnostics = [
      ...(missing.length > 0 ? [`missing: ${missing.join(", ")}`] : []),
      ...(extra.length > 0 ? [`extra: ${extra.join(", ")}`] : [])
    ];
    throw new Error(`Default dataset artifact inventory mismatch (${diagnostics.join("; ")})`);
  }

  return Object.fromEntries(
    defaultLeftStickDatasetArtifactInventory.map(({ role, filename }) => [role, urls[filename]])
  ) as DatasetArtifactUrlDescriptor["artifacts"];
}
