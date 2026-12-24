import manifestUrl from "../../../../data/compiled/ssbu-13.0.1-gc-aerial-designer/aerial_candidate_manifest.json?url";
import variantsUrl from "../../../../data/compiled/ssbu-13.0.1-gc-aerial-designer/aerial-map_variants.json?url";
import lookupsUrl from "../../../../data/compiled/ssbu-13.0.1-gc-aerial-designer/aerial-resolved_outcome_lookups.json?url";
import sourcesUrl from "../../../../data/compiled/ssbu-13.0.1-gc-aerial-designer/aerial-semantic_sources.json?url";
import membershipsUrl from "../../../../data/compiled/ssbu-13.0.1-gc-aerial-designer/aerial-semantic_memberships.json?url";
import { z } from "zod";
import { indexLoadedDataset, type IndexedDataset } from "@senscope/dataset";
import {
  aerialAttackContextSchema, aerialAttackMapVariantSchema, resolvedOutcomeLookupSchema,
  semanticMembershipsArtifactSchema,
} from "@senscope/domain";
import type { TargetRequirementPreset } from "../solver/targetRequirementPresets";

const datasetId = "ssbu-13.0.1-gc-left-stick";
const manifestSha = "afb9c4e107919c89dada04608275b988fb7d0aeaf71ebca20d90857c76d6659a";
const aerialEnvelope = z.object({ dataset_id: z.literal(datasetId), input_source: z.literal("LEFT_STICK") });
const sourceSchema = z.object({
  registry_id: z.string().min(1), source_id: z.string().min(1), map_variant_id: z.string().min(1),
  input_source: z.literal("LEFT_STICK"), source_authority: z.literal("owner_approved_rule"),
  validation_status: z.literal("owner_approved_rule_replay"),
  context_metadata: aerialAttackContextSchema,
  rule_provenance: z.object({ owner_decision_path: z.string().min(1) }).passthrough(),
}).passthrough();

export type AerialDesignSource = z.infer<typeof sourceSchema>;
export type AerialDesignerDataset = {
  dataset: IndexedDataset;
  sources: readonly AerialDesignSource[];
  goals: readonly TargetRequirementPreset[];
};

async function fetchBytes(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Aerial dataset request failed with HTTP ${response.status}`);
  return response.arrayBuffer();
}

async function verify(bytes: ArrayBuffer, expected: string | undefined): Promise<unknown> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const actual = Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
  if (actual !== expected) throw new Error("Aerial dataset checksum differs from the approved compiler output.");
  return JSON.parse(new TextDecoder().decode(bytes));
}

async function loadAerialArtifacts(read: typeof fetchBytes) {
  const fetchVerifiedJson = async (url: string, expected: string | undefined) => verify(await read(url), expected);
  const { files_sha256: hashes } = aerialEnvelope.extend({
    artifact_version: z.literal("aerial_attack_selection.candidate.v1"),
    source_count: z.literal(2), membership_count: z.literal(9),
    files_sha256: z.record(z.string(), z.string().regex(/^[a-f0-9]{64}$/)),
  }).parse(await fetchVerifiedJson(manifestUrl, manifestSha));
  const [variants, lookups, sources, memberships] = await Promise.all([
    fetchVerifiedJson(variantsUrl, hashes["map_variants.left_stick.json"]),
    fetchVerifiedJson(lookupsUrl, hashes["resolved_outcome_lookups.left_stick.json"]),
    fetchVerifiedJson(sourcesUrl, hashes["semantic_sources.left_stick.json"]),
    fetchVerifiedJson(membershipsUrl, hashes["semantic_memberships.left_stick.json"]),
  ]);
  return {
    variants: aerialEnvelope.extend({map_variants:z.array(aerialAttackMapVariantSchema).length(2)}).parse(variants).map_variants,
    lookups: aerialEnvelope.extend({resolved_outcome_lookups:z.array(resolvedOutcomeLookupSchema).length(2)}).parse(lookups).resolved_outcome_lookups,
    sources: aerialEnvelope.extend({semantic_sources:z.array(sourceSchema).length(2)}).parse(sources).semantic_sources,
    memberships: semanticMembershipsArtifactSchema.parse(memberships).semantic_memberships,
  };
}

let approvedArtifacts: ReturnType<typeof loadAerialArtifacts> | undefined;
const augmentedDatasets = new WeakMap<IndexedDataset, AerialDesignerDataset>();
export const aerialDesignScope = "Start in established fall with the stick centered and A released. Press the stick direction and A on the same frame. Either facing is supported.";

export async function includeAerialDesignerDataset(base: IndexedDataset, read = fetchBytes): Promise<AerialDesignerDataset> {
  if (base.datasetId !== datasetId || base.rawToEffective.length !== 65_536 || base.effectiveOutputs.length !== 10_241)
    throw new Error("The approved aerial maps require the SSBU 13.0.1 GameCube-adapter left-stick dataset.");
  approvedArtifacts ??= loadAerialArtifacts(read).catch(error => { approvedArtifacts = undefined; throw error; });
  const { variants, lookups, sources, memberships } = await approvedArtifacts;
  const cached = augmentedDatasets.get(base);
  if (cached) return cached;
  const goals = memberships.map((member): TargetRequirementPreset => {
    const source = sources.find(item => item.source_id === member.source_id && item.registry_id === member.registry_id);
    const label = member.source_outcome_label;
    const lookup = lookups.find(item => item.map_variant_id === source?.map_variant_id);
    if (!source || !label || !lookup) throw new Error("Aerial membership is missing its approved outcome lookup.");
    const ids = new Set(member.output_ids);
    const matching = Object.entries(lookup.outcomes_by_output_id).filter(([, outcome]) => outcome === label);
    if (ids.size !== member.output_id_count || matching.length !== ids.size || matching.some(([id]) => !ids.has(id)))
      throw new Error("Aerial membership differs from its outcome lookup.");
    return {
      id: `target-source-backed-${member.membership_id}`, label: `${source.context_metadata.fighter} · ${label}`,
      shortLabel: `${source.context_metadata.fighter} · ${label}`, description: aerialDesignScope,
      categoryId: "source-backed-semantic", targetDirectionKey: 5,
      hardConstraints: [{kind:"resolved_outcome", constraint_id:member.membership_id, label,
        map_variant_id:source.map_variant_id, outcome_label:label, operator:"EQUALS"}],
      softObjectives: [], boundaryNotes: [], safeReason: "Requires the approved outcome for this fighter and input sequence.",
      sourceReferences: [{registryId:source.registry_id, sourceId:source.source_id, mapVariantId:source.map_variant_id,
        sourceOutcomeLabel:label, sourceLabel:label}],
    };
  });
  if (goals.length !== 9) throw new Error("The approved aerial dataset contains nine goals.");
  const result = {
    dataset: indexLoadedDataset({...base, mapVariants:[...base.mapVariants, ...variants],
      resolvedOutcomeLookups:[...base.resolvedOutcomeLookups, ...lookups]}),
    sources, goals,
  };
  augmentedDatasets.set(base, result);
  return result;
}
