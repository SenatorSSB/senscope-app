import derivedMetricsUrl from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/derived_metrics.left_stick.json?url";
import effectiveEquivalenceUrl from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/effective_equivalence.left_stick.json?url";
import effectiveOutputsUrl from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/effective_outputs.left_stick.json?url";
import fixtureResultsUrl from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/fixture_results.json?url";
import manifestUrl from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/manifest.json?url";
import mapVariantsUrl from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/map_variants.left_stick.json?url";
import rawToEffectiveUrl from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/raw_to_effective.left_stick.json?url";
import resolvedOutcomeLookupsUrl from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/resolved_outcome_lookups.left_stick.json?url";
import ruleLegendsUrl from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/rule_legends.json?url";
import semanticFixtureResultsUrl from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_fixture_results.left_stick.json?url";
import semanticSourceCandidatesUrl from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_source_candidates.left_stick.json?url";
import semanticArtifactAuditUrl from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_artifact_audit.left_stick.json?url";
import semanticMembershipsUrl from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_memberships.left_stick.json?url";
import semanticSourcesUrl from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_sources.left_stick.json?url";
import sourceInventoryUrl from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/source_files.json?url";
import type { DatasetArtifactUrlDescriptor } from "./loadDataset";
import { createDefaultLeftStickDatasetArtifacts } from "./defaultDatasetInventory";

const defaultLeftStickDatasetUrls = {
  "manifest.json": manifestUrl,
  "effective_outputs.left_stick.json": effectiveOutputsUrl,
  "raw_to_effective.left_stick.json": rawToEffectiveUrl,
  "effective_equivalence.left_stick.json": effectiveEquivalenceUrl,
  "derived_metrics.left_stick.json": derivedMetricsUrl,
  "fixture_results.json": fixtureResultsUrl,
  "rule_legends.json": ruleLegendsUrl,
  "map_variants.left_stick.json": mapVariantsUrl,
  "resolved_outcome_lookups.left_stick.json": resolvedOutcomeLookupsUrl,
  "semantic_fixture_results.left_stick.json": semanticFixtureResultsUrl,
  "semantic_sources.left_stick.json": semanticSourcesUrl,
  "semantic_memberships.left_stick.json": semanticMembershipsUrl,
  "semantic_source_candidates.left_stick.json": semanticSourceCandidatesUrl,
  "semantic_artifact_audit.left_stick.json": semanticArtifactAuditUrl,
  "source_files.json": sourceInventoryUrl
};

export const defaultLeftStickDataset: DatasetArtifactUrlDescriptor = {
  datasetId: "ssbu-13.0.1-gc-left-stick",
  label: "SSBU 13.0.1 GC Left Stick",
  artifacts: createDefaultLeftStickDatasetArtifacts(defaultLeftStickDatasetUrls)
};
