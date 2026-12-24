import {
  loadIndexedDatasetBundle,
  type IndexedDataset,
  type ParsedDatasetBundle
} from "@senscope/dataset";
import derivedMetricsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/derived_metrics.left_stick.json";
import effectiveEquivalenceArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/effective_equivalence.left_stick.json";
import effectiveOutputsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/effective_outputs.left_stick.json";
import fixtureResultsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/fixture_results.json";
import manifestArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/manifest.json";
import mapVariantsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/map_variants.left_stick.json";
import rawToEffectiveArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/raw_to_effective.left_stick.json";
import resolvedOutcomeLookupsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/resolved_outcome_lookups.left_stick.json";
import ruleLegendsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/rule_legends.json";
import semanticFixtureResultsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_fixture_results.left_stick.json";
import semanticArtifactAuditArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_artifact_audit.left_stick.json";
import semanticSourceCandidatesArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_source_candidates.left_stick.json";
import semanticMembershipsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_memberships.left_stick.json";
import semanticSourcesArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_sources.left_stick.json";
import sourceInventoryArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/source_files.json";
import type { DatasetArtifactUrlDescriptor } from "../dataset/loadDataset";

export const testDatasetDescriptor: DatasetArtifactUrlDescriptor = {
  datasetId: "test-left-stick",
  label: "Test Left Stick",
  artifacts: {
    manifest: "/dataset/manifest.json",
    effectiveOutputs: "/dataset/effective_outputs.left_stick.json",
    rawToEffective: "/dataset/raw_to_effective.left_stick.json",
    effectiveEquivalence: "/dataset/effective_equivalence.left_stick.json",
    derivedMetrics: "/dataset/derived_metrics.left_stick.json",
    fixtureResults: "/dataset/fixture_results.json",
    sourceInventory: "/dataset/source_files.json"
  }
};

export function createParsedDatasetBundle(
  overrides: Partial<ParsedDatasetBundle> = {}
): ParsedDatasetBundle {
  return {
    manifest: {
      compiler: "test-compiler",
      compiler_version: "0.0.0",
      dataset_id: "test-left-stick",
      files: [],
      input_source: "LEFT_STICK",
      source: {
        file_count: 0,
        root: "data/source",
        total_size_bytes: 0
      },
      validation: {
        derived_metric_count: 1,
        effective_output_count: 1,
        fixture_result_count: 0,
        magnitude_mismatch_count: 0,
        raw_mapping_count: 1,
        raw_mapping_count_expected: 1
      }
    },
    effectiveOutputs: {
      dataset_id: "test-left-stick",
      input_source: "LEFT_STICK",
      effective_outputs: [
        {
          output_id: "left_stick:test",
          input_source: "LEFT_STICK",
          effective_x: -91,
          effective_y: -91,
          angle_value: -135,
          radius_value: 120,
          angle_source: "mapped",
          radius_source: "mapped",
          uniqueness: "non_unique"
        }
      ]
    },
    rawToEffective: {
      dataset_id: "test-left-stick",
      input_source: "LEFT_STICK",
      raw_to_effective: [
        {
          input_source: "LEFT_STICK",
          raw_x: 0,
          raw_y: 0,
          output_id: "left_stick:test"
        }
      ]
    },
    effectiveEquivalence: {
      dataset_id: "test-left-stick",
      input_source: "LEFT_STICK",
      effective_equivalence: [
        {
          output_id: "left_stick:test",
          raw_sources: [
            {
              raw_x: 0,
              raw_y: 0
            }
          ],
          raw_source_count: 1
        }
      ]
    },
    derivedMetrics: {
      dataset_id: "test-left-stick",
      input_source: "LEFT_STICK",
      metrics: [
        {
          output_id: "left_stick:test",
          metric_id: "capped_l2_output_magnitude",
          value: 120,
          source: "EFFECTIVE_COMPONENTS",
          formula_id: "test-capped-l2"
        }
      ],
      workbook_magnitude_verification: {
        row_count: 1,
        mismatch_count: 0,
        tolerance: 0.000001,
        mismatches: []
      }
    },
    fixtureResults: {
      dataset_id: "test-left-stick",
      fixture_results: []
    },
    sourceInventory: {
      file_count: 0,
      files: [],
      root: "data/source",
      total_size_bytes: 0
    },
    ...overrides
  };
}

export function createIndexedDataset(): IndexedDataset {
  return loadIndexedDatasetBundle(createParsedDatasetBundle());
}

export function createArtifactResponseMap(
  bundle: ParsedDatasetBundle = createParsedDatasetBundle()
): Map<string, unknown> {
  return new Map<string, unknown>([
    [testDatasetDescriptor.artifacts.manifest, bundle.manifest],
    [testDatasetDescriptor.artifacts.effectiveOutputs, bundle.effectiveOutputs],
    [testDatasetDescriptor.artifacts.rawToEffective, bundle.rawToEffective],
    [
      testDatasetDescriptor.artifacts.effectiveEquivalence,
      bundle.effectiveEquivalence
    ],
    [testDatasetDescriptor.artifacts.derivedMetrics, bundle.derivedMetrics],
    [testDatasetDescriptor.artifacts.fixtureResults, bundle.fixtureResults],
    [testDatasetDescriptor.artifacts.sourceInventory ?? "", bundle.sourceInventory]
  ]);
}

export function createCommittedSemanticParsedDatasetBundle(): ParsedDatasetBundle {
  return {
    manifest: manifestArtifact,
    effectiveOutputs: effectiveOutputsArtifact,
    rawToEffective: rawToEffectiveArtifact,
    effectiveEquivalence: effectiveEquivalenceArtifact,
    derivedMetrics: derivedMetricsArtifact,
    fixtureResults: fixtureResultsArtifact,
    ruleLegends: ruleLegendsArtifact,
    mapVariants: mapVariantsArtifact,
    resolvedOutcomeLookups: resolvedOutcomeLookupsArtifact,
    semanticFixtureResults: semanticFixtureResultsArtifact,
    semanticSources: semanticSourcesArtifact,
    semanticMemberships: semanticMembershipsArtifact,
    semanticSourceCandidates: semanticSourceCandidatesArtifact,
    semanticArtifactAudit: semanticArtifactAuditArtifact,
    sourceInventory: sourceInventoryArtifact
  };
}

export function createCommittedSemanticIndexedDataset(): IndexedDataset {
  return loadIndexedDatasetBundle(createCommittedSemanticParsedDatasetBundle());
}
