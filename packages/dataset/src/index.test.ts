import { describe, expect, it } from "vitest";
import {
  DatasetValidationError,
  datasetPackageName,
  indexLoadedDataset,
  loadIndexedDatasetBundle,
  loadParsedDatasetBundle,
  type ParsedDatasetBundle
} from "./index.js";

describe("dataset artifact loader", () => {
  it("exports package metadata", () => {
    expect(datasetPackageName).toBe("@senscope/dataset");
  });

  it("accepts a minimal valid parsed bundle", () => {
    const loaded = loadParsedDatasetBundle(createValidParsedBundle());

    expect(loaded.datasetId).toBe("ssbu-test-left-stick");
    expect(loaded.inputSource).toBe("LEFT_STICK");
    expect(loaded.effectiveOutputs).toHaveLength(1);
    expect(loaded.rawToEffective).toHaveLength(1);
    expect(loaded.effectiveEquivalence).toHaveLength(1);
    expect(loaded.derivedMetrics).toHaveLength(1);
    expect(loaded.fixtureResults).toHaveLength(1);
    expect(loaded.optionalArtifactAvailability.semanticArtifactAudit).toBe(false);
    expect(loaded.optionalArtifactAvailability.semanticSourceCandidates).toBe(false);
  });

  it("defaults missing semantic source candidate artifact for legacy bundles", () => {
    const loaded = loadParsedDatasetBundle(createValidParsedBundle());

    expect(loaded.semanticSourceCandidates).toEqual([]);
  });

  it("accepts a matching optional source inventory", () => {
    const bundle = createValidParsedBundle();
    bundle.sourceInventory = createMatchingSourceInventory();

    const loaded = loadParsedDatasetBundle(bundle);

    expect(loaded.sourceInventory).toEqual(bundle.sourceInventory);
    expect(loaded.optionalArtifactAvailability.sourceInventory).toBe(true);
  });

  it("rejects a source inventory root mismatch", () => {
    const bundle = createValidParsedBundle();
    bundle.sourceInventory = {
      ...createMatchingSourceInventory(),
      root: "different-root"
    };

    expect(() => loadParsedDatasetBundle(bundle)).toThrow(
      'sourceInventory.root does not match manifest.source.root: "different-root" !== "/tmp/source"'
    );
  });

  it("rejects a source inventory file_count mismatch", () => {
    const bundle = createValidParsedBundle();
    bundle.sourceInventory = {
      ...createMatchingSourceInventory(),
      file_count: 2,
      total_size_bytes: 24,
      files: [
        ...createMatchingSourceInventory()!.files,
        { path: "second.png", sha256: "1".repeat(64), size_bytes: 12 }
      ]
    };

    expect(() => loadParsedDatasetBundle(bundle)).toThrow(
      "sourceInventory.file_count does not match manifest.source.file_count: 2 !== 1"
    );
  });

  it("rejects a source inventory total_size_bytes mismatch", () => {
    const bundle = createValidParsedBundle();
    bundle.sourceInventory = {
      ...createMatchingSourceInventory(),
      total_size_bytes: 13,
      files: [{ path: "example.png", sha256: "0".repeat(64), size_bytes: 13 }]
    };

    expect(() => loadParsedDatasetBundle(bundle)).toThrow(
      "sourceInventory.total_size_bytes does not match manifest.source.total_size_bytes: 13 !== 12"
    );
  });

  it("reports the first source inventory header mismatch in contract order", () => {
    const bundle = createValidParsedBundle();
    bundle.sourceInventory = {
      root: "different-root",
      file_count: 2,
      total_size_bytes: 24,
      files: [
        ...createMatchingSourceInventory()!.files,
        { path: "second.png", sha256: "1".repeat(64), size_bytes: 12 }
      ]
    };

    expect(() => loadParsedDatasetBundle(bundle)).toThrow(
      "sourceInventory.root does not match manifest.source.root: \"different-root\" !== \"/tmp/source\""
    );
  });

  it("rejects mismatched dataset_id values", () => {
    const bundle = createValidParsedBundle();
    bundle.rawToEffective = {
      ...(bundle.rawToEffective as Record<string, unknown>),
      dataset_id: "different-dataset"
    };

    expect(() => loadParsedDatasetBundle(bundle)).toThrow(
      DatasetValidationError
    );
    expect(() => loadParsedDatasetBundle(bundle)).toThrow(/dataset_id/);
  });

  it("rejects mismatched input_source values", () => {
    const bundle = createValidParsedBundle();
    bundle.derivedMetrics = {
      ...(bundle.derivedMetrics as Record<string, unknown>),
      input_source: "C_STICK_TILT"
    };

    expect(() => loadParsedDatasetBundle(bundle)).toThrow(
      DatasetValidationError
    );
    expect(() => loadParsedDatasetBundle(bundle)).toThrow(/input_source/);
  });

  it("rejects malformed artifact envelopes", () => {
    const bundle = createValidParsedBundle();
    bundle.effectiveOutputs = {
      dataset_id: "ssbu-test-left-stick",
      input_source: "LEFT_STICK"
    };

    expect(() => loadParsedDatasetBundle(bundle)).toThrow(
      /effective_outputs/
    );
  });

  it("rejects manifest counts that disagree with artifact lengths", () => {
    const bundle = createValidParsedBundle();
    bundle.manifest = {
      ...(bundle.manifest as Record<string, unknown>),
      validation: {
        ...((bundle.manifest as { validation: Record<string, unknown> })
          .validation),
        raw_mapping_count: 2
      }
    };

    expect(() => loadParsedDatasetBundle(bundle)).toThrow(
      DatasetValidationError
    );
    expect(() => loadParsedDatasetBundle(bundle)).toThrow(
      /raw_mapping_count/
    );
  });

  it("rejects optional semantic artifacts with mismatched dataset_id", () => {
    const bundle = createValidParsedBundle();
    bundle.semanticSources = {
      dataset_id: "different-dataset",
      input_source: "LEFT_STICK",
      semantic_sources: []
    };

    expect(() => loadParsedDatasetBundle(bundle)).toThrow(
      DatasetValidationError
    );
    expect(() => loadParsedDatasetBundle(bundle)).toThrow(
      /semanticSources\.dataset_id must match manifest\.dataset_id/
    );
  });

  it("parses semantic artifact audit metadata when provided", () => {
    const bundle = createValidParsedBundle();
    bundle.semanticArtifactAudit = {
      artifact_presence: {
        map_variants: true,
        resolved_outcome_lookups: true,
        semantic_fixture_results: true,
        semantic_memberships: true,
        semantic_source_candidates: true,
        semantic_sources: true
      },
      artifact_version: "m0.semantic_artifact_audit.v1",
      candidate_count: 6,
      candidate_status_counts: {
        unreviewed: 6
      },
      dataset_id: "ssbu-test-left-stick",
      input_source: "LEFT_STICK",
      invariant_results: [
        {
          check_id: "candidate_ids_unique",
          message: "Candidate IDs are unique.",
          status: "passed"
        }
      ],
      no_smash_baseline: {
        membership_id: "no-smash-membership",
        output_id_count: 3538,
        registry_id: "no-smash-registry-id",
        source_id: "no-smash-source-id",
        validation_counts: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        }
      },
      notes: ["Audit is reporting-only."],
      promoted_membership_ids_sha256: "0".repeat(64),
      promoted_semantic_membership_count: 27,
      promoted_semantic_source_count: 5,
      promoted_source_keys: [
        {
          registry_id: "no-smash-registry-id",
          source_id: "no-smash-source-id"
        }
      ],
      promoted_source_keys_sha256: "1".repeat(64),
      promotion_status_counts: {
        currently_promoted_reference: 5,
        not_promoted: 1
      }
    };

    const loaded = loadParsedDatasetBundle(bundle);
    expect(loaded.optionalArtifactAvailability.semanticArtifactAudit).toBe(true);
    expect(loaded.semanticArtifactAudit?.promoted_semantic_source_count).toBe(5);
    expect(loaded.semanticArtifactAudit?.no_smash_baseline.output_id_count).toBe(3538);
  });

  it("accepts matching present semantic audit aggregates", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    bundle.semanticArtifactAudit = createMatchingSemanticArtifactAudit(bundle);

    expect(loadParsedDatasetBundle(bundle).semanticArtifactAudit).toEqual(
      bundle.semanticArtifactAudit
    );
  });

  it("uses sorted source keys and checks source count before source keys", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const semanticSources = bundle.semanticSources as {
      semantic_sources: Array<Record<string, unknown>>;
    };
    semanticSources.semantic_sources.push({
      ...semanticSources.semantic_sources[0],
      registry_id: "aaa-registry",
      source_id: "aaa-source"
    });
    const audit = createMatchingSemanticArtifactAudit(bundle) as Record<string, unknown>;
    audit.promoted_semantic_source_count = 2;
    audit.promoted_source_keys = [
      { registry_id: "no-smash-registry-id", source_id: "no-smash-source-id" },
      { registry_id: "aaa-registry", source_id: "aaa-source" }
    ];
    bundle.semanticArtifactAudit = audit;

    expect(() => loadParsedDatasetBundle(bundle)).toThrow(/promoted_source_keys/);

    audit.promoted_semantic_source_count = 1;
    expect(() => loadParsedDatasetBundle(bundle)).toThrow(
      /promoted_semantic_source_count/
    );
  });

  it.each([
    ["source count", (audit: Record<string, unknown>) => (audit.promoted_semantic_source_count = 2), /promoted_semantic_source_count/],
    ["source keys", (audit: Record<string, unknown>) => (audit.promoted_source_keys = []), /promoted_source_keys/],
    ["source identity", (audit: Record<string, unknown>) => ((audit.no_smash_baseline as Record<string, unknown>).source_id = "unknown-source"), /no_smash_baseline\.registry_id\/source_id/],
    ["source validation counts", (audit: Record<string, unknown>) => (((audit.no_smash_baseline as Record<string, unknown>).validation_counts as Record<string, unknown>).mismatched_output_id_count = 1), /no_smash_baseline\.validation_counts/],
    ["membership count", (audit: Record<string, unknown>) => (audit.promoted_semantic_membership_count = 2), /promoted_semantic_membership_count/],
    ["membership identity", (audit: Record<string, unknown>) => ((audit.no_smash_baseline as Record<string, unknown>).membership_id = "unknown-membership"), /no_smash_baseline\.membership_id/],
    ["membership output count", (audit: Record<string, unknown>) => ((audit.no_smash_baseline as Record<string, unknown>).output_id_count = 2), /no_smash_baseline\.membership_identity/],
    ["candidate count", (audit: Record<string, unknown>) => (audit.candidate_count = 3), /candidate_count/],
    ["candidate status counts", (audit: Record<string, unknown>) => (audit.candidate_status_counts = {}), /candidate_status_counts/],
    ["promotion status counts", (audit: Record<string, unknown>) => (audit.promotion_status_counts = {}), /promotion_status_counts/]
  ])("rejects isolated %s mismatch", (_name, mutate, expected) => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const audit = createMatchingSemanticArtifactAudit(bundle) as Record<string, unknown>;
    mutate(audit);
    bundle.semanticArtifactAudit = audit;

    expect(() => loadParsedDatasetBundle(bundle)).toThrow(expected);
  });

  it("does not compare audit aggregates for absent underlying optional artifacts", () => {
    const fullBundle = createIndexedParsedBundleWithSemanticArtifacts();
    const audit = createMatchingSemanticArtifactAudit(fullBundle) as Record<string, unknown>;

    for (const artifact of [
      "semanticSources",
      "semanticMemberships",
      "semanticSourceCandidates"
    ]) {
      const bundle = createValidParsedBundle();
      bundle.semanticArtifactAudit = audit;
      bundle[artifact as keyof ParsedDatasetBundle] = fullBundle[artifact as keyof ParsedDatasetBundle];

      expect(() => loadParsedDatasetBundle(bundle)).not.toThrow();
    }
  });

  it("keeps audit-only and partial optional bundles supported", () => {
    const auditOnly = createValidParsedBundle();
    auditOnly.semanticArtifactAudit = createMatchingSemanticArtifactAudit(
      createIndexedParsedBundleWithSemanticArtifacts()
    );

    expect(() => loadParsedDatasetBundle(auditOnly)).not.toThrow();

    const partial = createValidParsedBundle();
    partial.semanticArtifactAudit = auditOnly.semanticArtifactAudit;
    partial.semanticSources = {
      dataset_id: "ssbu-test-left-stick",
      input_source: "LEFT_STICK",
      semantic_sources: []
    };
    expect(() => loadParsedDatasetBundle(partial)).toThrow(
      /promoted_semantic_source_count/
    );
  });
});

describe("dataset indexes and lookup API", () => {
  it("indexes semantic source metadata by registry and source ids", () => {
    const bundle = createIndexedParsedBundle();
    bundle.semanticSources = {
      dataset_id: "ssbu-test-left-stick",
      input_source: "LEFT_STICK",
      semantic_sources: [
        {
          source_id:
            "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
          registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick",
          source_kind: "validated_semantic_exclusion",
          requirement_label: "No-smash validated semantic exclusion",
          input_source: "LEFT_STICK",
          scope: "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK",
          context: "standing_neutral_grounded_attack",
          authority_kind: "rule_compiled_semantic_lookup",
          validation_status: "exact_clean_fixture_match",
          source_authority: "workbook_rules_and_labels",
          source_label_authority: "workbook_labels",
          source_workbook: "Grounded Attacks / Values & Maps.xlsx",
          source_sheet: "Standing",
          source_variant: "5 - Neutral",
          map_variant_id: "grounded_movements.standing.ground.tap_jump_on",
          map_variant_label: "Standing / 5 - Neutral",
          map_variant_header: "5 - Neutral",
          validation_fixture_path:
            "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png",
          limitations: ["No second semantic source is promoted."],
          validation_counts: {
            inspected_output_id_count: 10241,
            matched_output_id_count: 10241,
            mismatched_output_id_count: 0,
            deterministic_by_output_id: true,
            raw_override_count: 1
          },
          raw_override_summary: {
            raw_center_override: {
              raw_x: 128,
              raw_y: 128,
              effective_x: 0,
              effective_y: 0,
              override_source_label: "No Attack",
              output_equivalence_majority_source_label: "Jab",
              note: "Center override."
            }
          }
        }
      ]
    };
    bundle.mapVariants = {
      dataset_id: "ssbu-test-left-stick",
      input_source: "LEFT_STICK",
      map_variants: [
        {
          map_variant_id: "grounded_movements.standing.ground.tap_jump_on",
          dataset_id: "ssbu-test-left-stick",
          label: "Grounded Movements / Standing / Ground",
          map_family_id: "grounded_movements",
          input_source: "LEFT_STICK",
          context: {
            state_group: "GROUNDED",
            input_family: "MOVEMENT",
            movement_surface: "GROUND",
            tap_jump: "ON",
            source_state: "Standing"
          },
          workbook_path: "Grounded Movements / Values & Maps.xlsx",
          sheet_name: "Standing",
          png_paths: ["Standing/4 - Ground.png"],
          source_authority: "AUTHORITATIVE_WORKBOOK"
        }
      ]
    };
    bundle.semanticMemberships = {
      dataset_id: "ssbu-test-left-stick",
      input_source: "LEFT_STICK",
      artifact_version: "m0.semantic_memberships.v1",
      semantic_memberships: [
        {
          membership_id:
            "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1",
          source_id:
            "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
          registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick",
          input_source: "LEFT_STICK",
          membership_kind: "output_id_set",
          membership_version: "v1",
          output_ids: ["left_stick:output-a"],
          output_id_count: 1,
          output_ids_sha256:
            "b3c53f2a2f9f64f1745d8f788fd4984d6cd0e5fbcbdb3d6f6a8f43c8574bbf55",
          source_artifact: {
            artifact: "semantic_sources.left_stick.json",
            source_id:
              "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
            registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick"
          },
          validation_counts: {
            inspected_output_id_count: 10241,
            matched_output_id_count: 10241,
            mismatched_output_id_count: 0,
            deterministic_by_output_id: true,
            raw_override_count: 1
          }
        }
      ]
    };

    const dataset = loadIndexedDatasetBundle(bundle);
    const semanticSource = dataset.getSemanticSourceByRegistryId(
      "no_smash_grounded_attacks_standing_neutral_left_stick"
    );

    expect(semanticSource?.map_variant_id).toBe(
      "grounded_movements.standing.ground.tap_jump_on"
    );
    expect(
      dataset.getSemanticSourceBySourceId(
        "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0"
      )?.registry_id
    ).toBe("no_smash_grounded_attacks_standing_neutral_left_stick");
    expect(
      dataset.getSemanticMembershipByRegistryId(
        "no_smash_grounded_attacks_standing_neutral_left_stick"
      )?.output_ids
    ).toEqual(["left_stick:output-a"]);
    expect(
      dataset.getSemanticMembershipBySourceId(
        "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0"
      )?.registry_id
    ).toBe("no_smash_grounded_attacks_standing_neutral_left_stick");
    expect(
      dataset.getSemanticMembershipByMembershipId(
        "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1"
      )?.registry_id
    ).toBe("no_smash_grounded_attacks_standing_neutral_left_stick");
    expect(
      dataset.getSemanticMembershipsByRegistryId(
        "no_smash_grounded_attacks_standing_neutral_left_stick"
      )
    ).toHaveLength(1);
    expect(
      dataset.getSemanticMembershipsBySourceId(
        "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0"
      )
    ).toHaveLength(1);
  });

  it("indexes semantic source candidates by candidate id and map variant id", () => {
    const dataset = loadIndexedDatasetBundle(
      createIndexedParsedBundleWithSemanticArtifacts()
    );

    expect(dataset.getSemanticSourceCandidates()).toHaveLength(2);
    expect(
      dataset.getSemanticSourceCandidate(
        "candidate.grounded_movements.standing.ground.tap_jump_on.v1"
      )?.promotion_status
    ).toBe("currently_promoted_reference");
    expect(
      dataset
        .getSemanticSourceCandidatesForMapVariant(
          "grounded_movements.standing.ground.tap_jump_on"
        )
        .map((candidate) => candidate.candidate_id)
    ).toEqual([
      "candidate.grounded_movements.standing.ground.tap_jump_on.v1",
      "candidate.grounded_movements.standing.ground.tap_jump_on.review.v1"
    ]);
  });

  it("looks up an output_id by known raw coordinate", () => {
    const dataset = loadIndexedDatasetBundle(createIndexedParsedBundle());

    expect(dataset.getOutputIdForRawCoord({ raw_x: 128, raw_y: 160 })).toBe(
      "left_stick:output-a"
    );
    expect(dataset.getOutputIdForRawCoord({ raw_x: 128, raw_y: 161 })).toBe(
      "left_stick:output-a"
    );
  });

  it("looks up an output_id by exact effective coordinate", () => {
    const dataset = loadIndexedDatasetBundle(createIndexedParsedBundle());

    expect(dataset.getOutputIdForEffectiveCoord({ effective_x: 16, effective_y: 32 })).toBe(
      "left_stick:output-a"
    );
    expect(dataset.getOutputIdForEffectiveCoord({ effective_x: 16, effective_y: 33 })).toBe(
      undefined
    );
  });

  it("returns undefined for missing or out-of-range raw coordinates", () => {
    const dataset = loadIndexedDatasetBundle(createIndexedParsedBundle());

    expect(dataset.getOutputIdForRawCoord({ raw_x: 1, raw_y: 2 })).toBe(
      undefined
    );
    expect(dataset.getOutputIdForRawCoord({ raw_x: -1, raw_y: 160 })).toBe(
      undefined
    );
    expect(dataset.getOutputIdForRawCoord({ raw_x: 128, raw_y: 256 })).toBe(
      undefined
    );
    expect(dataset.getOutputIdForRawCoord({ raw_x: 128.5, raw_y: 160 })).toBe(
      undefined
    );
  });

  it("looks up effective output data by output_id", () => {
    const dataset = loadIndexedDatasetBundle(createIndexedParsedBundle());

    expect(dataset.getEffectiveOutput("left_stick:output-a")).toMatchObject({
      effective_x: 16,
      effective_y: 32,
      output_id: "left_stick:output-a"
    });
    expect(dataset.getEffectiveOutput("missing-output")).toBe(undefined);
  });

  it("preserves all raw sources for an output equivalence class", () => {
    const dataset = loadIndexedDatasetBundle(createIndexedParsedBundle());

    expect(dataset.getRawSourcesForOutput("left_stick:output-a")).toEqual([
      { raw_x: 128, raw_y: 160 },
      { raw_x: 128, raw_y: 161 }
    ]);
    expect(dataset.getRawSourcesForOutput("missing-output")).toEqual([]);
  });

  it("looks up deterministic scalar metric values", () => {
    const dataset = loadIndexedDatasetBundle(createIndexedParsedBundle());

    expect(
      dataset.getScalarMetric(
        "left_stick:output-a",
        "horizontal_component_magnitude"
      )
    ).toMatchObject({
      metric_id: "horizontal_component_magnitude",
      output_id: "left_stick:output-a",
      value: 16
    });
  });

  it("returns undefined for missing scalar metrics", () => {
    const dataset = loadIndexedDatasetBundle(createIndexedParsedBundle());

    expect(
      dataset.getScalarMetric(
        "left_stick:output-a",
        "special_capped_l2_vector_magnitude"
      )
    ).toBe(undefined);
    expect(
      dataset.getScalarMetric(
        "missing-output",
        "horizontal_component_magnitude"
      )
    ).toBe(undefined);
  });

  it("rejects duplicate raw coordinate index entries", () => {
    const bundle = createIndexedParsedBundle();
    const rawToEffective = bundle.rawToEffective as {
      raw_to_effective: Array<Record<string, unknown>>;
    };
    rawToEffective.raw_to_effective.push({
      input_source: "LEFT_STICK",
      raw_x: 128,
      raw_y: 160,
      output_id: "left_stick:output-b"
    });

    const manifest = bundle.manifest as {
      validation: Record<string, unknown>;
    };
    manifest.validation.raw_mapping_count = 4;
    manifest.validation.raw_mapping_count_expected = 4;

    const derivedMetrics = bundle.derivedMetrics as {
      workbook_magnitude_verification: Record<string, unknown>;
    };
    derivedMetrics.workbook_magnitude_verification.row_count = 4;

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      DatasetValidationError
    );
    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /raw coordinate must be unique/
    );
  });

  it("rejects duplicate effective coordinate identities", () => {
    const bundle = createIndexedParsedBundle();
    const outputs = bundle.effectiveOutputs as {
      effective_outputs: Array<Record<string, unknown>>;
    };
    outputs.effective_outputs[1]!.effective_x = 16;
    outputs.effective_outputs[1]!.effective_y = 32;

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /effective coordinate must be unique/
    );
  });

  it("rejects effective outputs without raw/equivalence coverage", () => {
    const bundle = createIndexedParsedBundle();
    const outputs = bundle.effectiveOutputs as {
      effective_outputs: Array<Record<string, unknown>>;
    };
    outputs.effective_outputs.push({
      ...outputs.effective_outputs[1],
      output_id: "left_stick:output-orphan",
      effective_x: 48,
      effective_y: 48
    });
    const manifest = bundle.manifest as {
      validation: Record<string, unknown>;
    };
    manifest.validation.effective_output_count = 3;

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /must have raw\/equivalence coverage/
    );
  });

  it("rejects an effective-equivalence raw source with the wrong output", () => {
    const bundle = createIndexedParsedBundle();
    const equivalence = bundle.effectiveEquivalence as {
      effective_equivalence: Array<{ raw_sources: Array<Record<string, unknown>> }>;
    };
    equivalence.effective_equivalence[0]!.raw_sources[0] = {
      raw_x: 104,
      raw_y: 128
    };

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /effective_equivalence raw source output_id must match raw_to_effective/
    );
  });

  it("rejects duplicate or count-mismatched equivalence raw sources", () => {
    const loaded = loadParsedDatasetBundle(createIndexedParsedBundle());
    const loadedEquivalence = loaded.effectiveEquivalence as Array<{
      output_id: string;
      raw_source_count: number;
      raw_sources: Array<Record<string, unknown>>;
    }>;
    loadedEquivalence[0]!.raw_sources.push({
      raw_x: 128,
      raw_y: 160
    });
    loadedEquivalence[0]!.raw_source_count = 2;
    expect(() => indexLoadedDataset(loaded)).toThrow(
      /effective_equivalence raw source must be unique/
    );

    const countLoaded = loadParsedDatasetBundle(createIndexedParsedBundle());
    const countLoadedEquivalence = countLoaded.effectiveEquivalence as Array<{
      raw_source_count: number;
    }>;
    countLoadedEquivalence[0]!.raw_source_count = 0;
    expect(() => indexLoadedDataset(countLoaded)).toThrow(
      /effective_equivalence raw_source_count must match unique raw_sources.length/
    );
  });

  it("rejects missing, extra, and unrepresented equivalence raw coverage", () => {
    const missingBundle = createIndexedParsedBundle();
    const missingEquivalence = missingBundle.effectiveEquivalence as {
      effective_equivalence: Array<Record<string, unknown>>;
    };
    missingEquivalence.effective_equivalence[1]!.raw_sources = [];
    missingEquivalence.effective_equivalence[1]!.raw_source_count = 0;
    expect(() => loadIndexedDatasetBundle(missingBundle)).toThrow(
      /effective_equivalence raw coverage must match raw_to_effective length/
    );

    const extraBundle = createIndexedParsedBundle();
    const extraEquivalence = extraBundle.effectiveEquivalence as {
      effective_equivalence: Array<Record<string, unknown>>;
    };
    extraEquivalence.effective_equivalence[0]!.raw_sources = [
      { raw_x: 128, raw_y: 160 },
      { raw_x: 128, raw_y: 162 }
    ];
    extraEquivalence.effective_equivalence[0]!.raw_source_count = 2;
    expect(() => loadIndexedDatasetBundle(extraBundle)).toThrow(
      /effective_equivalence raw source references unknown raw coordinate/
    );

    const unrepresentedLoaded = loadParsedDatasetBundle(
      createIndexedParsedBundle()
    );
    const unrepresentedEquivalence = unrepresentedLoaded.effectiveEquivalence as Array<
      Record<string, unknown>
    >;
    unrepresentedEquivalence.splice(1, 1);
    expect(() => indexLoadedDataset(unrepresentedLoaded)).toThrow(
      /effective_equivalence output coverage must match raw_to_effective output coverage/
    );
  });

  it("rejects a present resolved-outcome lookup missing a reachable output", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const resolvedOutcomeLookups = bundle.resolvedOutcomeLookups as {
      resolved_outcome_lookups: Array<{
        map_variant_id: string;
        outcomes_by_output_id: Record<string, string>;
      }>;
    };
    delete resolvedOutcomeLookups.resolved_outcome_lookups[0]!
      .outcomes_by_output_id["left_stick:output-b"];

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      "resolved_outcome_lookups missing outcomes_by_output_id entry: grounded_movements.standing.ground.tap_jump_on/left_stick:output-b"
    );
  });

  it("rejects duplicate semantic source registry_id", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const semanticSources = (
      bundle.semanticSources as { semantic_sources: Array<Record<string, unknown>> }
    ).semantic_sources;
    semanticSources.push({
      ...semanticSources[0]!,
      source_id:
        "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0_duplicate"
    });

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /semantic_sources registry_id must be unique/
    );
  });

  it("rejects duplicate semantic source source_id", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const semanticSources = (
      bundle.semanticSources as { semantic_sources: Array<Record<string, unknown>> }
    ).semantic_sources;
    semanticSources.push({
      ...semanticSources[0]!,
      registry_id:
        "no_smash_grounded_attacks_standing_neutral_left_stick_duplicate"
    });

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /semantic_sources source_id must be unique/
    );
  });

  it("rejects semantic source references to unknown map_variant_id", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const semanticSources = (
      bundle.semanticSources as { semantic_sources: Array<Record<string, unknown>> }
    ).semantic_sources;
    semanticSources[0]!.map_variant_id = "unknown-map-variant";

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /semantic_sources references unknown map_variant_id: unknown-map-variant/
    );
  });

  it("rejects semantic fixture results referencing unknown map_variant_id", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const semanticFixtureResults = (
      bundle.semanticFixtureResults as {
        semantic_fixture_results: Array<Record<string, unknown>>;
      }
    ).semantic_fixture_results;
    semanticFixtureResults[0]!.map_variant_id = "unknown-map-variant";

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /semantic_fixture_results references unknown map_variant_id: unknown-map-variant/
    );
  });

  it("rejects semantic memberships referencing unknown semantic source registry_id", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const semanticMemberships = (
      bundle.semanticMemberships as {
        semantic_memberships: Array<Record<string, unknown>>;
      }
    ).semantic_memberships;
    semanticMemberships[0]!.registry_id =
      "no_smash_grounded_attacks_standing_neutral_left_stick_unknown";
    (
      semanticMemberships[0]!.source_artifact as Record<string, unknown>
    ).registry_id =
      "no_smash_grounded_attacks_standing_neutral_left_stick_unknown";

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /semantic_memberships references unknown semantic source registry_id/
    );
  });

  it("rejects semantic memberships referencing unknown semantic source source_id", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const semanticMemberships = (
      bundle.semanticMemberships as {
        semantic_memberships: Array<Record<string, unknown>>;
      }
    ).semantic_memberships;
    semanticMemberships[0]!.source_id =
      "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_unknown";
    (
      semanticMemberships[0]!.source_artifact as Record<string, unknown>
    ).source_id =
      "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_unknown";

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /semantic_memberships references unknown semantic source source_id/
    );
  });

  it("rejects crossed semantic membership registry and source ids", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const semanticSources = (
      bundle.semanticSources as { semantic_sources: Array<Record<string, unknown>> }
    ).semantic_sources;
    semanticSources.push({
      ...semanticSources[0]!,
      source_id: "ssbu_left_stick_grounded_attack_standing_forward_smash_outcomes_v0",
      registry_id: "no_smash_grounded_attacks_standing_forward_left_stick"
    });
    const membership = (
      bundle.semanticMemberships as {
        semantic_memberships: Array<Record<string, unknown>>;
      }
    ).semantic_memberships[0]!;
    membership.source_id =
      "ssbu_left_stick_grounded_attack_standing_forward_smash_outcomes_v0";
    (membership.source_artifact as Record<string, unknown>).source_id =
      "ssbu_left_stick_grounded_attack_standing_forward_smash_outcomes_v0";

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /semantic_memberships registry_id\/source_id must identify the same semantic source/
    );
  });

  it("indexes multiple semantic memberships by registry/source ids", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();

    const semanticMemberships = (
      bundle.semanticMemberships as {
        semantic_memberships: Array<Record<string, unknown>>;
      }
    ).semantic_memberships;
    semanticMemberships.push({
      ...semanticMemberships[0]!,
      membership_id:
        "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v2",
      source_artifact: {
        artifact: "semantic_sources.left_stick.json",
        source_id:
          "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
        registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick"
      },
      output_ids: ["left_stick:output-b"],
      output_id_count: 1,
      output_ids_sha256:
        "069ff0bb5e7d80a4fcd1464450232d1ecae6dc17f7fcd76a5214b74893f53c89"
    });

    const dataset = loadIndexedDatasetBundle(bundle);
    expect(
      dataset.getSemanticMembershipsByRegistryId(
        "no_smash_grounded_attacks_standing_neutral_left_stick"
      )
    ).toHaveLength(2);
    expect(
      dataset.getSemanticMembershipByRegistryId(
        "no_smash_grounded_attacks_standing_neutral_left_stick"
      )?.membership_id
    ).toBe(
      "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1"
    );
    expect(
      dataset.getSemanticMembershipsBySourceId(
        "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0"
      ).map((membership) => membership.membership_id)
    ).toEqual([
      "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1",
      "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v2"
    ]);
    expect(
      dataset.getSemanticMembershipByMembershipId(
        "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v2"
      )?.source_id
    ).toBe("ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0");
  });

  it("rejects duplicate semantic membership membership_id", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const semanticMemberships = (
      bundle.semanticMemberships as {
        semantic_memberships: Array<Record<string, unknown>>;
      }
    ).semantic_memberships;
    semanticMemberships.push({
      ...semanticMemberships[0]!
    });

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /semantic_memberships membership_id must be unique/
    );
  });

  it("rejects semantic membership output_ids that are not present in effective_outputs", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const semanticMemberships = (
      bundle.semanticMemberships as {
        semantic_memberships: Array<Record<string, unknown>>;
      }
    ).semantic_memberships;
    semanticMemberships[0]!.output_ids = ["left_stick:unknown-output-id"];
    semanticMemberships[0]!.output_id_count = 1;

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /semantic_memberships \(no_smash_grounded_attacks_standing_neutral_left_stick\.excluded_smash_output_ids\.v1\) references unknown output_id: left_stick:unknown-output-id/
    );
  });

  it("rejects semantic membership output_id_count mismatches", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const semanticMemberships = (
      bundle.semanticMemberships as {
        semantic_memberships: Array<Record<string, unknown>>;
      }
    ).semantic_memberships;
    semanticMemberships[0]!.output_id_count = 2;

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /output_id_count must match output_ids\.length/
    );
  });

  it("rejects duplicate output_ids inside semantic membership", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const semanticMemberships = (
      bundle.semanticMemberships as {
        semantic_memberships: Array<Record<string, unknown>>;
      }
    ).semantic_memberships;
    semanticMemberships[0]!.output_ids = [
      "left_stick:output-a",
      "left_stick:output-a"
    ];
    semanticMemberships[0]!.output_id_count = 2;

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(/output_ids must be unique/);
  });

  it("rejects semantic source candidates with unknown map_variant_id", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const candidates = (
      bundle.semanticSourceCandidates as {
        semantic_source_candidates: Array<Record<string, unknown>>;
      }
    ).semantic_source_candidates;
    candidates[0]!.map_variant_id = "unknown-map-variant";

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /semantic_source_candidates references unknown map_variant_id: unknown-map-variant/
    );
  });

  it("rejects semantic source candidate fixture summaries without matching semantic fixture results", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const semanticFixtureResults = (
      bundle.semanticFixtureResults as {
        semantic_fixture_results: Array<Record<string, unknown>>;
      }
    ).semantic_fixture_results;
    semanticFixtureResults.length = 0;

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /semantic_source_candidates fixture_result_summary requires matching semantic_fixture_results entry/
    );
  });

  it("rejects promoted semantic source candidate references to unknown semantic source", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const candidates = (
      bundle.semanticSourceCandidates as {
        semantic_source_candidates: Array<Record<string, unknown>>;
      }
    ).semantic_source_candidates;
    (
      candidates[0]!.promoted_source_reference as Record<string, unknown>
    ).source_id = "unknown-source-id";

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /semantic_source_candidates promoted source reference must match existing semantic source/
    );
  });

  it("rejects promoted semantic source candidate membership references to unknown semantic membership", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const candidates = (
      bundle.semanticSourceCandidates as {
        semantic_source_candidates: Array<Record<string, unknown>>;
      }
    ).semantic_source_candidates;
    (
      candidates[0]!.promoted_source_reference as Record<string, unknown>
    ).membership_id = "unknown-membership-id";

    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /semantic_source_candidates promoted source membership reference must match existing semantic membership/
    );
  });

  it("rejects candidate map family mismatches", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const candidate = getFirstSemanticCandidate(bundle);
    candidate.map_family_id = "other_family";
    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /map_family_id must match map_variants: candidate\.grounded_movements\.standing\.ground\.tap_jump_on\.v1/
    );
  });

  it("rejects candidate label mismatches", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const candidate = getFirstSemanticCandidate(bundle);
    candidate.map_variant_label = "Other label";
    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /map_variant_label must match map_variants: candidate\.grounded_movements\.standing\.ground\.tap_jump_on\.v1/
    );
  });

  it("rejects candidate context mismatches", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const candidate = getFirstSemanticCandidate(bundle);
    candidate.context = { ...candidate.context, source_state: "Walking" };
    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /context must match map_variants: candidate\.grounded_movements\.standing\.ground\.tap_jump_on\.v1/
    );
  });

  it("rejects candidate source-authority mismatches", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const candidate = getFirstSemanticCandidate(bundle);
    candidate.source_authority_observed = "MANUAL_TEST_EVIDENCE";
    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /source_authority_observed must match map_variants: candidate\.grounded_movements\.standing\.ground\.tap_jump_on\.v1/
    );
  });

  it("rejects candidate optional PNG-role mismatches", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const candidate = getFirstSemanticCandidate(bundle);
    candidate.png_role = "semantic_source";
    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /png_role must match map_variants: candidate\.grounded_movements\.standing\.ground\.tap_jump_on\.v1/
    );
  });

  it("rejects candidate optional lookup-policy mismatches", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const candidate = getFirstSemanticCandidate(bundle);
    candidate.semantic_lookup_policy = "allowed";
    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /semantic_lookup_policy must match map_variants: candidate\.grounded_movements\.standing\.ground\.tap_jump_on\.v1/
    );
  });

  it("rejects candidate lookup-presence mismatches", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const candidate = getFirstSemanticCandidate(bundle);
    candidate.resolved_lookup_available = false;
    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /resolved_lookup_available must match resolved_outcome_lookups presence: candidate\.grounded_movements\.standing\.ground\.tap_jump_on\.v1/
    );
  });

  it("rejects promoted-source map association mismatches", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const mapVariants = (
      bundle.mapVariants as { map_variants: Array<Record<string, unknown>> }
    ).map_variants;
    mapVariants.push({ ...mapVariants[0]!, map_variant_id: "other-map-variant" });
    const semanticSources = (
      bundle.semanticSources as { semantic_sources: Array<Record<string, unknown>> }
    ).semantic_sources;
    semanticSources[0]!.map_variant_id = "other-map-variant";
    expect(() => loadIndexedDatasetBundle(bundle)).toThrow(
      /promoted source map_variant_id must match candidate: candidate\.grounded_movements\.standing\.ground\.tap_jump_on\.v1/
    );
  });

  it("accepts candidate contexts with different property order", () => {
    const bundle = createIndexedParsedBundleWithSemanticArtifacts();
    const candidate = getFirstSemanticCandidate(bundle);
    candidate.context = Object.fromEntries(
      Object.entries(candidate.context).reverse()
    );
    expect(() => loadIndexedDatasetBundle(bundle)).not.toThrow();
  });
});

function getFirstSemanticCandidate(bundle: ParsedDatasetBundle): Record<string, any> {
  return (
    bundle.semanticSourceCandidates as {
      semantic_source_candidates: Array<Record<string, any>>;
    }
  ).semantic_source_candidates[0]!;
}

function createValidParsedBundle(): ParsedDatasetBundle {
  const datasetId = "ssbu-test-left-stick";
  const inputSource = "LEFT_STICK";
  const outputId = "left_stick:test-output";
  const rawCoord = {
    raw_x: 128,
    raw_y: 160
  };

  return {
    manifest: {
      compiler: "senscope dataset compiler",
      compiler_version: "m0",
      dataset_id: datasetId,
      files: [
        "manifest.json",
        "effective_outputs.left_stick.json",
        "raw_to_effective.left_stick.json",
        "effective_equivalence.left_stick.json",
        "derived_metrics.left_stick.json",
        "fixture_results.json"
      ],
      input_source: inputSource,
      source: {
        file_count: 1,
        root: "/tmp/source",
        total_size_bytes: 12
      },
      validation: {
        derived_metric_count: 1,
        effective_output_count: 1,
        fixture_result_count: 1,
        magnitude_mismatch_count: 0,
        raw_mapping_count: 1,
        raw_mapping_count_expected: 1
      }
    },
    effectiveOutputs: {
      dataset_id: datasetId,
      input_source: inputSource,
      effective_outputs: [
        {
          output_id: outputId,
          input_source: inputSource,
          effective_x: 0,
          effective_y: 32,
          angle_value: 90,
          radius_value: 32,
          angle_source: "mapped",
          radius_source: "mapped",
          uniqueness: "non_unique"
        }
      ]
    },
    rawToEffective: {
      dataset_id: datasetId,
      input_source: inputSource,
      raw_to_effective: [
        {
          input_source: inputSource,
          ...rawCoord,
          output_id: outputId
        }
      ]
    },
    effectiveEquivalence: {
      dataset_id: datasetId,
      input_source: inputSource,
      effective_equivalence: [
        {
          output_id: outputId,
          raw_source_count: 1,
          raw_sources: [rawCoord]
        }
      ]
    },
    derivedMetrics: {
      dataset_id: datasetId,
      input_source: inputSource,
      metrics: [
        {
          output_id: outputId,
          metric_id: "vertical_component_magnitude",
          value: 32,
          source: "EFFECTIVE_Y",
          formula_id: "component_magnitude:v1"
        }
      ],
      workbook_magnitude_verification: {
        row_count: 1,
        mismatch_count: 0,
        tolerance: 0.0000001,
        mismatches: []
      }
    },
    fixtureResults: {
      dataset_id: datasetId,
      fixture_results: [
        {
          height: 256,
          orientation_samples: {
            bottom_left_pixel: {
              raw_x: 0,
              raw_y: 0
            },
            top_left_pixel: {
              raw_x: 0,
              raw_y: 255
            }
          },
          path: "IO Stick Maps/example.png",
          status: "passed",
          width: 256
        }
      ]
    }
  };
}

function createMatchingSourceInventory() {
  return {
    root: "/tmp/source",
    file_count: 1,
    total_size_bytes: 12,
    files: [
      {
        path: "example.png",
        sha256: "0".repeat(64),
        size_bytes: 12
      }
    ]
  };
}

function createMatchingSemanticArtifactAudit(bundle: ParsedDatasetBundle) {
  const sources = (
    bundle.semanticSources as {
      semantic_sources: Array<Record<string, unknown>>;
    }
  ).semantic_sources;
  const memberships = (
    bundle.semanticMemberships as {
      semantic_memberships: Array<Record<string, unknown>>;
    }
  ).semantic_memberships;
  const candidates = (
    bundle.semanticSourceCandidates as {
      semantic_source_candidates: Array<Record<string, unknown>>;
    }
  ).semantic_source_candidates;
  const baselineSource = sources[0]!;
  const baselineMembership = memberships[0]!;
  const candidateStatusCounts = Object.fromEntries(
    Object.entries(
      candidates.reduce<Record<string, number>>((counts, candidate) => {
        const key = candidate.candidate_status as string;
        counts[key] = (counts[key] ?? 0) + 1;
        return counts;
      }, {})
    ).sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
  );
  const promotionStatusCounts = Object.fromEntries(
    Object.entries(
      candidates.reduce<Record<string, number>>((counts, candidate) => {
        const key = candidate.promotion_status as string;
        counts[key] = (counts[key] ?? 0) + 1;
        return counts;
      }, {})
    ).sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
  );

  return {
    artifact_presence: {
      map_variants: true,
      resolved_outcome_lookups: true,
      semantic_fixture_results: true,
      semantic_memberships: true,
      semantic_source_candidates: true,
      semantic_sources: true
    },
    artifact_version: "m0.semantic_artifact_audit.v1",
    candidate_count: candidates.length,
    candidate_status_counts: candidateStatusCounts,
    dataset_id: "ssbu-test-left-stick",
    input_source: "LEFT_STICK",
    invariant_results: [],
    no_smash_baseline: {
      membership_id: baselineMembership.membership_id,
      output_id_count: baselineMembership.output_id_count,
      registry_id: baselineSource.registry_id,
      source_id: baselineSource.source_id,
      validation_counts: {
        ...(baselineSource.validation_counts as Record<string, unknown>)
      }
    },
    notes: ["Audit is reporting-only."],
    promoted_membership_ids_sha256: "0".repeat(64),
    promoted_semantic_membership_count: memberships.length,
    promoted_semantic_source_count: sources.length,
    promoted_source_keys: sources
      .map(({ registry_id, source_id }) => ({ registry_id, source_id }))
      .sort((left, right) => {
        const leftKey = `${left.registry_id}\u0000${left.source_id}`;
        const rightKey = `${right.registry_id}\u0000${right.source_id}`;
        return leftKey < rightKey ? -1 : leftKey > rightKey ? 1 : 0;
      }),
    promoted_source_keys_sha256: "1".repeat(64),
    promotion_status_counts: promotionStatusCounts
  };
}

function createIndexedParsedBundle(): ParsedDatasetBundle {
  const datasetId = "ssbu-test-left-stick";
  const inputSource = "LEFT_STICK";
  const outputA = "left_stick:output-a";
  const outputB = "left_stick:output-b";

  return {
    manifest: {
      compiler: "senscope dataset compiler",
      compiler_version: "m0",
      dataset_id: datasetId,
      files: [
        "manifest.json",
        "effective_outputs.left_stick.json",
        "raw_to_effective.left_stick.json",
        "effective_equivalence.left_stick.json",
        "derived_metrics.left_stick.json",
        "fixture_results.json"
      ],
      input_source: inputSource,
      source: {
        file_count: 1,
        root: "/tmp/source",
        total_size_bytes: 12
      },
      validation: {
        derived_metric_count: 3,
        effective_output_count: 2,
        fixture_result_count: 1,
        magnitude_mismatch_count: 0,
        raw_mapping_count: 3,
        raw_mapping_count_expected: 3
      }
    },
    effectiveOutputs: {
      dataset_id: datasetId,
      input_source: inputSource,
      effective_outputs: [
        {
          output_id: outputA,
          input_source: inputSource,
          effective_x: 16,
          effective_y: 32,
          angle_value: 63.4349488229,
          radius_value: 35.77708764,
          angle_source: "mapped",
          radius_source: "mapped",
          uniqueness: "non_unique"
        },
        {
          output_id: outputB,
          input_source: inputSource,
          effective_x: -24,
          effective_y: 0,
          angle_value: 180,
          radius_value: 24,
          angle_source: "mapped",
          radius_source: "mapped",
          uniqueness: "unique"
        }
      ]
    },
    rawToEffective: {
      dataset_id: datasetId,
      input_source: inputSource,
      raw_to_effective: [
        {
          input_source: inputSource,
          raw_x: 128,
          raw_y: 160,
          output_id: outputA
        },
        {
          input_source: inputSource,
          raw_x: 128,
          raw_y: 161,
          output_id: outputA
        },
        {
          input_source: inputSource,
          raw_x: 104,
          raw_y: 128,
          output_id: outputB
        }
      ]
    },
    effectiveEquivalence: {
      dataset_id: datasetId,
      input_source: inputSource,
      effective_equivalence: [
        {
          output_id: outputA,
          raw_source_count: 2,
          raw_sources: [
            { raw_x: 128, raw_y: 160 },
            { raw_x: 128, raw_y: 161 }
          ]
        },
        {
          output_id: outputB,
          raw_source_count: 1,
          raw_sources: [{ raw_x: 104, raw_y: 128 }]
        }
      ]
    },
    derivedMetrics: {
      dataset_id: datasetId,
      input_source: inputSource,
      metrics: [
        {
          output_id: outputA,
          metric_id: "horizontal_component_magnitude",
          value: 16,
          source: "EFFECTIVE_X",
          formula_id: "component_magnitude:v1"
        },
        {
          output_id: outputA,
          metric_id: "vertical_component_magnitude",
          value: 32,
          source: "EFFECTIVE_Y",
          formula_id: "component_magnitude:v1"
        },
        {
          output_id: outputB,
          metric_id: "horizontal_component_magnitude",
          value: 24,
          source: "EFFECTIVE_X",
          formula_id: "component_magnitude:v1"
        }
      ],
      workbook_magnitude_verification: {
        row_count: 3,
        mismatch_count: 0,
        tolerance: 0.0000001,
        mismatches: []
      }
    },
    fixtureResults: {
      dataset_id: datasetId,
      fixture_results: [
        {
          height: 256,
          orientation_samples: {
            bottom_left_pixel: {
              raw_x: 0,
              raw_y: 0
            },
            top_left_pixel: {
              raw_x: 0,
              raw_y: 255
            }
          },
          path: "IO Stick Maps/example.png",
          status: "passed",
          width: 256
        }
      ]
    }
  };
}

function createIndexedParsedBundleWithSemanticArtifacts(): ParsedDatasetBundle {
  const bundle = createIndexedParsedBundle();
  bundle.mapVariants = {
    dataset_id: "ssbu-test-left-stick",
    input_source: "LEFT_STICK",
    map_variants: [
      {
        map_variant_id: "grounded_movements.standing.ground.tap_jump_on",
        dataset_id: "ssbu-test-left-stick",
        label: "Grounded Movements / Standing / Ground",
        map_family_id: "grounded_movements",
        input_source: "LEFT_STICK",
        context: {
          state_group: "GROUNDED",
          input_family: "MOVEMENT",
          movement_surface: "GROUND",
          tap_jump: "ON",
          source_state: "Standing"
        },
        workbook_path: "Grounded Movements / Values & Maps.xlsx",
        sheet_name: "Standing",
        png_paths: ["Standing/4 - Ground.png"],
        source_authority: "AUTHORITATIVE_WORKBOOK"
      }
    ]
  };
  bundle.resolvedOutcomeLookups = {
    dataset_id: "ssbu-test-left-stick",
    input_source: "LEFT_STICK",
    resolved_outcome_lookups: [
      {
        map_variant_id: "grounded_movements.standing.ground.tap_jump_on",
        input_source: "LEFT_STICK",
        strategy: "FIXTURE_EXTRACTED",
        outcomes_by_output_id: {
          "left_stick:output-a": "Walk",
          "left_stick:output-b": "Crouch"
        },
        raw_overrides: []
      }
    ]
  };
  bundle.semanticFixtureResults = {
    dataset_id: "ssbu-test-left-stick",
    semantic_fixture_results: [
      {
        map_variant_id: "grounded_movements.standing.ground.tap_jump_on",
        png_path: "Standing/4 - Ground.png",
        strategy: "FIXTURE_EXTRACTED",
        compared_pixels: 65_536,
        mismatched_pixels: 0,
        deterministic_by_output_id: true,
        raw_override_count: 0,
        png_role: "semantic_source",
        semantic_extraction_allowed: true
      }
    ]
  };
  bundle.semanticSources = {
    dataset_id: "ssbu-test-left-stick",
    input_source: "LEFT_STICK",
    semantic_sources: [
      {
        source_id:
          "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
        registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick",
        source_kind: "validated_semantic_exclusion",
        requirement_label: "No-smash validated semantic exclusion",
        input_source: "LEFT_STICK",
        scope: "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK",
        context: "standing_neutral_grounded_attack",
        authority_kind: "rule_compiled_semantic_lookup",
        validation_status: "exact_clean_fixture_match",
        source_authority: "workbook_rules_and_labels",
        source_label_authority: "workbook_labels",
        source_workbook: "Grounded Attacks / Values & Maps.xlsx",
        source_sheet: "Standing",
        source_variant: "5 - Neutral",
        map_variant_id: "grounded_movements.standing.ground.tap_jump_on",
        map_variant_label: "Standing / 5 - Neutral",
        map_variant_header: "5 - Neutral",
        validation_fixture_path:
          "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png",
        limitations: ["No second semantic source is promoted."],
        validation_counts: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        },
        raw_override_summary: {
          raw_center_override: {
            raw_x: 128,
            raw_y: 128,
            effective_x: 0,
            effective_y: 0,
            override_source_label: "No Attack",
            output_equivalence_majority_source_label: "Jab",
            note: "Center override."
          }
        }
      }
    ]
  };
  bundle.semanticMemberships = {
    dataset_id: "ssbu-test-left-stick",
    input_source: "LEFT_STICK",
    artifact_version: "m0.semantic_memberships.v1",
    semantic_memberships: [
      {
        membership_id:
          "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1",
        source_id:
          "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
        registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick",
        input_source: "LEFT_STICK",
        membership_kind: "output_id_set",
        membership_version: "v1",
        output_ids: ["left_stick:output-a"],
        output_id_count: 1,
        output_ids_sha256:
          "b3c53f2a2f9f64f1745d8f788fd4984d6cd0e5fbcbdb3d6f6a8f43c8574bbf55",
        source_artifact: {
          artifact: "semantic_sources.left_stick.json",
          source_id:
            "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
          registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick"
        },
        validation_counts: {
          inspected_output_id_count: 10241,
          matched_output_id_count: 10241,
          mismatched_output_id_count: 0,
          deterministic_by_output_id: true,
          raw_override_count: 1
        }
      }
    ]
  };
  bundle.semanticSourceCandidates = {
    dataset_id: "ssbu-test-left-stick",
    input_source: "LEFT_STICK",
    artifact_version: "m0.semantic_source_candidates.v1",
    semantic_source_candidates: [
      {
        candidate_id: "candidate.grounded_movements.standing.ground.tap_jump_on.v1",
        candidate_status: "unreviewed",
        promotion_status: "currently_promoted_reference",
        map_variant_id: "grounded_movements.standing.ground.tap_jump_on",
        map_family_id: "grounded_movements",
        map_variant_label: "Grounded Movements / Standing / Ground",
        input_source: "LEFT_STICK",
        context: {
          state_group: "GROUNDED",
          input_family: "MOVEMENT",
          movement_surface: "GROUND",
          tap_jump: "ON",
          source_state: "Standing"
        },
        source_authority_observed: "AUTHORITATIVE_WORKBOOK",
        resolved_lookup_available: true,
        fixture_result_summary: {
          compared_pixels: 65_536,
          mismatched_pixels: 0,
          deterministic_by_output_id: true,
          raw_override_count: 0,
          semantic_extraction_allowed: true,
          strategy: "FIXTURE_EXTRACTED"
        },
        notes: ["Promoted reference baseline."],
        promoted_source_reference: {
          source_id:
            "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
          registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick",
          membership_id:
            "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1"
        }
      },
      {
        candidate_id:
          "candidate.grounded_movements.standing.ground.tap_jump_on.review.v1",
        candidate_status: "unreviewed",
        promotion_status: "not_promoted",
        map_variant_id: "grounded_movements.standing.ground.tap_jump_on",
        map_family_id: "grounded_movements",
        map_variant_label: "Grounded Movements / Standing / Ground",
        input_source: "LEFT_STICK",
        context: {
          state_group: "GROUNDED",
          input_family: "MOVEMENT",
          movement_surface: "GROUND",
          tap_jump: "ON",
          source_state: "Standing"
        },
        source_authority_observed: "AUTHORITATIVE_WORKBOOK",
        resolved_lookup_available: true,
        fixture_result_summary: {
          compared_pixels: 65_536,
          mismatched_pixels: 0,
          deterministic_by_output_id: true,
          raw_override_count: 0,
          semantic_extraction_allowed: true,
          strategy: "FIXTURE_EXTRACTED"
        },
        notes: ["Non-promoting inventory candidate."]
      }
    ]
  };

  return bundle;
}
