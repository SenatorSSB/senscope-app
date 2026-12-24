import {
  loadIndexedDatasetBundle,
  type IndexedDataset,
  type ParsedDatasetBundle
} from "@senscope/dataset";
import type {
  CompiledSemanticMembership,
  CompiledSemanticSource
} from "@senscope/domain";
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
import semanticMembershipsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_memberships.left_stick.json";
import semanticSourcesArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_sources.left_stick.json";
import sourceInventoryArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/source_files.json";
import { describe, expect, it } from "vitest";
import {
  buildStandingGroundedMovementOutcomeOverlay,
  buildStandingGroundedMovementOutcomeOverlayRender
} from "./standingGroundedMovementOutcomeOverlays";

describe("standingGroundedMovementOutcomeOverlays", () => {
  it("builds an overlay summary with matched raw coordinates for a promoted movement outcome", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    const overlay = buildStandingGroundedMovementOutcomeOverlay({
      dataset,
      registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
      sourceOutcomeLabel: "Walk"
    });

    expect(overlay.membershipId).toBe(
      "standing_grounded_movement_ground_tap_jump_off_left_stick.walk_output_ids.v1"
    );
    expect(overlay.membershipOutputIdCount).toBeGreaterThan(0);
    expect(overlay.matchedRawCoordCount).toBeGreaterThan(0);
    expect(overlay.sampleMatchedRawCoords.length).toBeGreaterThan(0);
    expect(overlay.totalRawCoordCount).toBe(dataset.rawToEffective.length);
    expect(overlay.mappingBasisNote).toBe(
      "raw -> output_id -> membership output_ids"
    );
    expect(overlay.diagnostics).toEqual([]);
  });

  it("returns a source_missing diagnostic when the requested registry_id is unavailable", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    const overlay = buildStandingGroundedMovementOutcomeOverlay({
      dataset,
      registryId: "standing_grounded_movement_missing_source",
      sourceOutcomeLabel: "Walk"
    });

    expect(overlay.matchedRawCoordCount).toBe(0);
    expect(overlay.diagnostics).toContainEqual(
      expect.objectContaining({ code: "source_missing" })
    );
  });

  it("returns a membership_missing diagnostic when the source outcome label is unavailable", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());

    const overlay = buildStandingGroundedMovementOutcomeOverlay({
      dataset,
      registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
      sourceOutcomeLabel: "Teeter"
    });

    expect(overlay.membershipOutputIdCount).toBe(0);
    expect(overlay.matchedRawCoordCount).toBe(0);
    expect(overlay.diagnostics).toContainEqual(
      expect.objectContaining({ code: "membership_missing" })
    );
  });

  it("returns a raw_mapping_unavailable diagnostic and keeps source/outcome metadata for legacy datasets", () => {
    const dataset = datasetWithoutRawMappings();

    const overlay = buildStandingGroundedMovementOutcomeOverlay({
      dataset,
      registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
      sourceOutcomeLabel: "Walk"
    });

    expect(overlay.membershipId).toBe(
      "standing_grounded_movement_ground_tap_jump_off_left_stick.walk_output_ids.v1"
    );
    expect(overlay.membershipOutputIdCount).toBe(1);
    expect(overlay.totalRawCoordCount).toBe(0);
    expect(overlay.matchedRawCoordCount).toBe(0);
    expect(overlay.diagnostics).toContainEqual(
      expect.objectContaining({ code: "raw_mapping_unavailable" })
    );
  });

  it("matches raw coordinates by output_id membership rather than raw coordinate labels", () => {
    const dataset = datasetWithTwoRawCoordsForOneOutput();

    const overlay = buildStandingGroundedMovementOutcomeOverlay({
      dataset,
      registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
      sourceOutcomeLabel: "Walk"
    });

    expect(overlay.matchedRawCoordCount).toBe(2);
    expect(overlay.sampleMatchedRawCoords).toEqual([
      { raw_x: 10, raw_y: 10 },
      { raw_x: 11, raw_y: 11 }
    ]);
  });

  it("returns an output_unknown diagnostic when raw mappings reference missing effective outputs", () => {
    const dataset = datasetWithUnknownMappedOutputId();

    const overlay = buildStandingGroundedMovementOutcomeOverlay({
      dataset,
      registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
      sourceOutcomeLabel: "Walk"
    });

    expect(overlay.matchedRawCoordCount).toBe(1);
    expect(overlay.diagnostics).toContainEqual(
      expect.objectContaining({ code: "output_unknown" })
    );
  });

  it("ensures sampled matched raw coords resolve to output_ids contained in the membership set", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const overlay = buildStandingGroundedMovementOutcomeOverlay({
      dataset,
      registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
      sourceOutcomeLabel: "Walk",
      sampleLimit: 8
    });

    const matchedOutputIds = new Set(overlay.membershipOutputIds);
    for (const rawCoord of overlay.sampleMatchedRawCoords) {
      const outputId = dataset.getOutputIdForRawCoord(rawCoord);
      expect(outputId).toBeDefined();
      expect(matchedOutputIds.has(outputId!)).toBe(true);
    }
  });

  it("renders a raw overlay raster for matched movement membership cells", () => {
    const dataset = loadIndexedDatasetBundle(readCommittedM0Bundle());
    const summary = buildStandingGroundedMovementOutcomeOverlay({
      dataset,
      registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
      sourceOutcomeLabel: "Walk"
    });

    const render = buildStandingGroundedMovementOutcomeOverlayRender({
      dataset,
      summary
    });

    expect(render).toBeDefined();
    expect(render?.width).toBe(256);
    expect(render?.height).toBe(256);
    expect(render?.pixels.length).toBe(256 * 256 * 4);
  });
});

function readCommittedM0Bundle(): ParsedDatasetBundle {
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
    sourceInventory: sourceInventoryArtifact
  };
}

function datasetWithTwoRawCoordsForOneOutput(): IndexedDataset {
  const semanticSource: CompiledSemanticSource = {
    source_id: "test_movement_source",
    registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
    source_kind: "validated_resolved_outcome_membership",
    requirement_label: "Test movement source",
    input_source: "LEFT_STICK",
    scope: "Grounded Movements / Standing / Ground (Tap Jump Off) / LEFT_STICK",
    context: "standing_grounded_movement_ground_tap_jump_off",
    authority_kind: "rule_compiled_semantic_lookup",
    validation_status: "exact_clean_fixture_match",
    source_authority: "workbook_rules_and_labels",
    source_label_authority: "workbook_labels",
    source_workbook: "test.xlsx",
    source_sheet: "Standing",
    source_variant: "1 - Ground (Tap Jump Off)",
    map_variant_id: "grounded_movements.standing.ground.tap_jump_off",
    map_variant_label: "Standing / 1 - Ground (Tap Jump Off)",
    map_variant_header: "1 - Ground (Tap Jump Off)",
    validation_fixture_path: "fixtures/test.png",
    limitations: [],
    validation_counts: {
      inspected_output_id_count: 2,
      matched_output_id_count: 2,
      mismatched_output_id_count: 0,
      deterministic_by_output_id: true,
      raw_override_count: 0
    },
    raw_override_summary: {
      raw_center_override: {
        raw_x: 128,
        raw_y: 128,
        effective_x: 0,
        effective_y: 0,
        override_source_label: "No Action",
        output_equivalence_majority_source_label: "Deadzone",
        note: "Center override."
      }
    }
  };
  const semanticMembership: CompiledSemanticMembership = {
    membership_id:
      "standing_grounded_movement_ground_tap_jump_off_left_stick.walk_output_ids.v1",
    source_id: semanticSource.source_id,
    registry_id: semanticSource.registry_id,
    input_source: "LEFT_STICK",
    membership_kind: "output_id_set",
    membership_version: "v1",
    source_outcome_label: "Walk",
    output_ids: ["left_stick:test"],
    output_id_count: 1,
    output_ids_sha256:
      "b2374f8df04cfb9c79cbc456f34f3f4abca7fd43f2e5718ef8ac295f4f4dece0",
    source_artifact: {
      artifact: "semantic_sources.left_stick.json",
      source_id: semanticSource.source_id,
      registry_id: semanticSource.registry_id
    },
    validation_counts: semanticSource.validation_counts
  };

  return {
    datasetId: "test-left-stick",
    inputSource: "LEFT_STICK",
    rawToEffective: [
      {
        raw_x: 10,
        raw_y: 10,
        output_id: "left_stick:test",
        input_source: "LEFT_STICK"
      },
      {
        raw_x: 11,
        raw_y: 11,
        output_id: "left_stick:test",
        input_source: "LEFT_STICK"
      }
    ],
    getEffectiveOutput(outputId: string) {
      return outputId === "left_stick:test"
        ? {
            output_id: "left_stick:test",
            input_source: "LEFT_STICK",
            effective_x: 0,
            effective_y: 0,
            angle_value: 0,
            radius_value: 0,
            angle_source: "mapped",
            radius_source: "mapped",
            uniqueness: "non_unique"
          }
        : undefined;
    },
    getSemanticSourceByRegistryId(registryId: string) {
      return registryId === semanticSource.registry_id ? semanticSource : undefined;
    },
    getSemanticMembershipsByRegistryId(registryId: string) {
      return registryId === semanticMembership.registry_id ? [semanticMembership] : [];
    },
    getOutputIdForRawCoord(rawCoord: { raw_x: number; raw_y: number }) {
      return rawCoord.raw_x === 10 || rawCoord.raw_x === 11
        ? "left_stick:test"
        : undefined;
    }
  } as unknown as IndexedDataset;
}

function datasetWithoutRawMappings(): IndexedDataset {
  const source = buildTestMovementSource();
  const membership = buildTestMovementMembership(source);

  return {
    datasetId: "legacy-without-raw-mapping",
    inputSource: "LEFT_STICK",
    getSemanticSourceByRegistryId(registryId: string) {
      return registryId === source.registry_id ? source : undefined;
    },
    getSemanticMembershipsByRegistryId(registryId: string) {
      return registryId === membership.registry_id ? [membership] : [];
    },
    getEffectiveOutput(outputId: string) {
      return outputId === "left_stick:test"
        ? {
            output_id: "left_stick:test",
            input_source: "LEFT_STICK",
            effective_x: 0,
            effective_y: 0,
            angle_value: 0,
            radius_value: 0,
            angle_source: "mapped",
            radius_source: "mapped",
            uniqueness: "non_unique"
          }
        : undefined;
    }
  } as unknown as IndexedDataset;
}

function datasetWithUnknownMappedOutputId(): IndexedDataset {
  const source = buildTestMovementSource();
  const membership = buildTestMovementMembership(source, {
    outputIds: ["left_stick:missing_output"]
  });

  return {
    datasetId: "unknown-output-id-in-raw-mapping",
    inputSource: "LEFT_STICK",
    rawToEffective: [
      {
        raw_x: 20,
        raw_y: 20,
        output_id: "left_stick:missing_output",
        input_source: "LEFT_STICK"
      }
    ],
    getSemanticSourceByRegistryId(registryId: string) {
      return registryId === source.registry_id ? source : undefined;
    },
    getSemanticMembershipsByRegistryId(registryId: string) {
      return registryId === membership.registry_id ? [membership] : [];
    },
    getEffectiveOutput(outputId: string) {
      return outputId === "left_stick:test"
        ? {
            output_id: "left_stick:test",
            input_source: "LEFT_STICK",
            effective_x: 0,
            effective_y: 0,
            angle_value: 0,
            radius_value: 0,
            angle_source: "mapped",
            radius_source: "mapped",
            uniqueness: "non_unique"
          }
        : undefined;
    }
  } as unknown as IndexedDataset;
}

function buildTestMovementSource(): CompiledSemanticSource {
  return {
    source_id: "test_movement_source",
    registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
    source_kind: "validated_resolved_outcome_membership",
    requirement_label: "Test movement source",
    input_source: "LEFT_STICK",
    scope: "Grounded Movements / Standing / Ground (Tap Jump Off) / LEFT_STICK",
    context: "standing_grounded_movement_ground_tap_jump_off",
    authority_kind: "rule_compiled_semantic_lookup",
    validation_status: "exact_clean_fixture_match",
    source_authority: "workbook_rules_and_labels",
    source_label_authority: "workbook_labels",
    source_workbook: "test.xlsx",
    source_sheet: "Standing",
    source_variant: "1 - Ground (Tap Jump Off)",
    map_variant_id: "grounded_movements.standing.ground.tap_jump_off",
    map_variant_label: "Standing / 1 - Ground (Tap Jump Off)",
    map_variant_header: "1 - Ground (Tap Jump Off)",
    validation_fixture_path: "fixtures/test.png",
    limitations: [],
    validation_counts: {
      inspected_output_id_count: 2,
      matched_output_id_count: 2,
      mismatched_output_id_count: 0,
      deterministic_by_output_id: true,
      raw_override_count: 0
    },
    raw_override_summary: {
      raw_center_override: {
        raw_x: 128,
        raw_y: 128,
        effective_x: 0,
        effective_y: 0,
        override_source_label: "No Action",
        output_equivalence_majority_source_label: "Deadzone",
        note: "Center override."
      }
    }
  };
}

function buildTestMovementMembership(
  source: CompiledSemanticSource,
  overrides?: {
    outputIds?: readonly string[];
    sourceOutcomeLabel?: string;
  }
): CompiledSemanticMembership {
  const outputIds = [...(overrides?.outputIds ?? ["left_stick:test"])];
  const sourceOutcomeLabel = overrides?.sourceOutcomeLabel ?? "Walk";
  const membershipIdLabel = sourceOutcomeLabel.toLowerCase().replace(/\s+/g, "_");

  return {
    membership_id: `${source.registry_id}.${membershipIdLabel}_output_ids.v1`,
    source_id: source.source_id,
    registry_id: source.registry_id,
    input_source: "LEFT_STICK",
    membership_kind: "output_id_set",
    membership_version: "v1",
    source_outcome_label: sourceOutcomeLabel,
    output_ids: outputIds,
    output_id_count: outputIds.length,
    output_ids_sha256:
      "b2374f8df04cfb9c79cbc456f34f3f4abca7fd43f2e5718ef8ac295f4f4dece0",
    source_artifact: {
      artifact: "semantic_sources.left_stick.json",
      source_id: source.source_id,
      registry_id: source.registry_id
    },
    validation_counts: source.validation_counts
  };
}
