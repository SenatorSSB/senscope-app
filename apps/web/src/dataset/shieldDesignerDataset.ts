import type { IndexedDataset } from "@senscope/dataset";
import shieldUrl from "../../../../data/compiled/ssbu-13.0.1-gc-shield/shield.left.v1.json?url";
import { digestBytes, loadDatasetFromUrls, type DatasetArtifactUrlDescriptor, type GeometryHashes } from "./loadDataset";

// D-096. Pin the complete v1 artifact (including all intervals, set digests,
// labels, counts and geometry hashes). A newer version needs a new review.
const shieldSha = "f70325a2421ac3dbae322ce45f4280ba373bd7917e86834b77295fc2e3e55cb4";
export const shieldContext = "shield.left.v1";
const geometryByDataset = new WeakMap<IndexedDataset, GeometryHashes>();

export async function loadDesignDataset(descriptor: DatasetArtifactUrlDescriptor) {
  const hashes: GeometryHashes = {};
  const data = await loadDatasetFromUrls(descriptor, hashes);
  geometryByDataset.set(data, hashes);
  return data;
}

type Interval = { metric: "absX" | "y"; min: number; max: number };
type Membership = {
  label: string;
  kind: "numerical_filter" | "region";
  all_of: Interval[];
  output_ids: string[];
  output_id_count: number;
  raw_count: number;
};
type ShieldArtifact = {
  geometry: { dataset_id: string; sha256: Record<string, string> };
  regions_by_mask: string[];
  memberships: Record<string, Membership>;
};

export async function indexShieldDataset(dataset: IndexedDataset, hashes: GeometryHashes, bytes: ArrayBuffer) {
  if (await digestBytes(bytes) !== shieldSha) throw new Error("Unrecognized shield data.");
  const data: ShieldArtifact = JSON.parse(new TextDecoder().decode(bytes));
  const expected = data.geometry.sha256;
  if (dataset.datasetId !== data.geometry.dataset_id ||
      hashes.effectiveOutputs !== expected["effective_outputs.left_stick.json"] ||
      hashes.rawToEffective !== expected["raw_to_effective.left_stick.json"] ||
      hashes.effectiveEquivalence !== expected["effective_equivalence.left_stick.json"] ||
      dataset.effectiveOutputs.length !== 10241 || dataset.rawToEffective.length !== 65536) {
    throw new Error("The current left stick data does not match the shield data.");
  }

  const filters = Object.entries(data.memberships).map(([id, member]) => ({
    id, label: member.label, kind: member.kind, intervals: member.all_of, ids: new Set(member.output_ids),
    outputCount: member.output_id_count, rawCount: member.raw_count,
  }));
  const regions = data.regions_by_mask.map(id => filters.find(filter => filter.id === id)!);
  const byOutput = new Map<string, number>();
  // Check that the ranges used by the single-slot solver reproduce every
  // published output ID, including all equivalent raw positions.
  for (const filter of filters) {
    let count = 0;
    for (const {output_id, effective_x, effective_y} of dataset.effectiveOutputs) {
      const expectedMatch = filter.intervals.every(({metric, min, max}) => {
        const value = metric === "y" ? effective_y : dataset.getScalarMetric(output_id, "horizontal_component_magnitude")?.value;
        return value != null && (metric !== "absX" || value === Math.abs(effective_x)) && value >= min && value <= max;
      });
      if (expectedMatch !== filter.ids.has(output_id)) throw new Error("Shield goal and geometry disagree.");
      if (!expectedMatch) continue;
      count += dataset.getRawSourcesForOutput(output_id).length;
      if (filter.kind === "region") {
        if (byOutput.has(output_id)) throw new Error("Overlapping shield regions.");
        byOutput.set(output_id, regions.indexOf(filter));
      }
    }
    if (filter.ids.size !== filter.outputCount || count !== filter.rawCount) throw new Error("Incomplete shield filter.");
  }
  if (byOutput.size !== 10241) throw new Error("Incomplete shield regions.");
  return { filters, regions, regionIndex(outputId: string) {
    const index = byOutput.get(outputId);
    if (index === undefined) throw new Error("Unknown left stick output.");
    return index;
  }};
}

export type ShieldData = Awaited<ReturnType<typeof indexShieldDataset>>;

const loaded = new WeakMap<IndexedDataset, Promise<ShieldData>>();
export function loadShieldDataset(base: IndexedDataset) {
  const cached = loaded.get(base);
  if (cached) return cached;
  const task = fetch(shieldUrl).then(async response => {
    if (!response.ok) throw new Error("Could not load shield data.");
    return indexShieldDataset(base, geometryByDataset.get(base) ?? {}, await response.arrayBuffer());
  }).catch(error => {
    loaded.delete(base);
    throw error;
  });
  loaded.set(base, task);
  return task;
}
