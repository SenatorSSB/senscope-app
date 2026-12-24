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
import semanticMembershipsArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_memberships.left_stick.json";
import semanticSourcesArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_sources.left_stick.json";
import sourceInventoryArtifact from "../../../../data/compiled/ssbu-13.0.1-gc-left-stick/source_files.json";
import type {
  CompiledSemanticMembership,
  EffectiveOutput,
  MapVariant,
  ResolvedOutcomeLookup,
  SemanticFixtureResult
} from "@senscope/domain";
import { describe, expect, it } from "vitest";
import { deriveNoSmashGroundedAttackOutputIds } from "./noSmashGroundedAttackOutputIds";
import { noSmashGroundedAttackSourceModel } from "./noSmashGroundedAttackSourceModel";

describe("deriveNoSmashGroundedAttackOutputIds", () => {
  it("references B30 source id/context/map variant identity", () => {
    const summary = deriveNoSmashGroundedAttackOutputIds({
      dataset: datasetWithNeutralLookup(),
      sampleLimit: 2
    });

    expect(summary.sourceId).toBe(
      "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0"
    );
    expect(summary.inputSource).toBe("LEFT_STICK");
    expect(summary.semanticFamily).toBe("smash_attack_outcomes");
    expect(summary.context.situation).toBe("standing_neutral_grounded_attack");
    expect(summary.mapVariant).toEqual({
      mapVariantId: "grounded_attacks.standing.neutral",
      mapVariantLabel: "Standing / 5 - Neutral",
      mapVariantHeader: "5 - Neutral"
    });
  });

  it("includes the approved canonical/source label sets", () => {
    const summary = deriveNoSmashGroundedAttackOutputIds({
      dataset: datasetWithNeutralLookup(),
      sampleLimit: 3
    });

    expect(summary.includedCanonicalLabels).toEqual([
      "f_smash",
      "u_smash",
      "d_smash",
      "f_smash_up_angled",
      "f_smash_down_angled"
    ]);
    expect(summary.includedSourceLabels).toEqual([
      "F-Smash",
      "U-Smash",
      "D-Smash",
      "Upward S-Smash",
      "Downward S-Smash"
    ]);
    expect(summary.includedUserFacingLabels).toEqual([
      "F-Smash",
      "U-Smash",
      "D-Smash",
      "Up-angled F-Smash",
      "Down-angled F-Smash"
    ]);
  });

  it("blocks derivation when the neutral standalone PNG lookup is shadowed", () => {
    const summary = deriveNoSmashGroundedAttackOutputIds({
      dataset: datasetWithNeutralLookup(),
      sampleLimit: 2
    });

    expect(summary.status).toBe("blocked_shadowed_fixture_lookup");
    expect(summary.smashAttackOutcomeOutputIds).toEqual([]);
    expect(summary.outputIdCount).toBe(0);
    expect(summary.diagnostics).toEqual([
      expect.objectContaining({
        code: "shadowed_fixture_lookup_blocked"
      })
    ]);
    expect(summary.limitations.join(" ")).toContain("blocked");
  });

  it("reports missing map-variant lookup surfaces when neutral lookup is unavailable", () => {
    const summary = deriveNoSmashGroundedAttackOutputIds({
      dataset: datasetWithoutNeutralLookup(),
      sampleLimit: 3
    });

    expect(summary.status).toBe("blocked_missing_map_variant_lookup");
    expect(summary.smashAttackOutcomeOutputIds).toEqual([]);
    expect(summary.outputIdCount).toBe(0);
    expect(summary.diagnostics).toEqual([
      expect.objectContaining({
        code: "map_variant_not_found"
      })
    ]);
    expect(summary.limitations.join(" ")).toContain(
      "not derived from scalar thresholds"
    );
  });

  it("reports missing neutral resolved-outcome lookup when map variant exists", () => {
    const summary = deriveNoSmashGroundedAttackOutputIds({
      dataset: datasetWithNeutralMapVariantWithoutLookup(),
      sampleLimit: 3
    });

    expect(summary.status).toBe("blocked_missing_map_variant_lookup");
    expect(summary.diagnostics).toEqual([
      expect.objectContaining({
        code: "resolved_outcome_lookup_missing",
        message:
          "Dataset resolved outcome lookups do not include map_variant_id grounded_attacks.standing.neutral."
      })
    ]);
    expect(summary.limitations.join(" ")).toContain(
      "outcomes_by_output_id for the selected map variant"
    );
  });

  it("keeps no-smash distinct from no-strong-input in derivation limitations", () => {
    const summary = deriveNoSmashGroundedAttackOutputIds({
      dataset: datasetWithNeutralLookup(),
      sampleLimit: 1
    });

    expect(summary.limitations.join(" ")).toContain(
      "No-smash remains distinct from no-strong-input"
    );
  });

  it("does not derive from scalar-threshold-only semantics", () => {
    const summary = deriveNoSmashGroundedAttackOutputIds({
      dataset: datasetWithNeutralLookup(),
      sampleLimit: 1
    });

    expect(summary.provenance.sourceKind).toBe(
      "source_fixture_only_blocked"
    );
    expect(summary.provenance.strategy).toBe("FIXTURE_EXTRACTED");
    expect(summary.limitations.join(" ")).toContain(
      "not derived from scalar thresholds"
    );
  });

  it("marks neutral fixture-extracted lookup provenance as shadowed and blocked", () => {
    const summary = deriveNoSmashGroundedAttackOutputIds({
      dataset: datasetWithNeutralLookup(),
      sampleLimit: 2
    });

    expect(summary.provenance.semanticLabels).toEqual({
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      sheetName: "Standing",
      mapVariantHeader: "5 - Neutral",
      mapVariantLabel: "Standing / 5 - Neutral",
      mapVariantId: "grounded_attacks.standing.neutral"
    });
    expect(summary.provenance.runtimeLookup).toEqual(
      expect.objectContaining({
        strategy: "FIXTURE_EXTRACTED",
        fixturePath:
          "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png"
      })
    );
    expect(summary.provenance.deferred.ruleCompiledParamsWorkbookLookup).toContain(
      "Promoted in B57"
    );
    expect(summary.provenance.notes.join(" ")).toContain(
      "blocked as semantic truth"
    );
    expect(summary.provenance.notes.join(" ")).toContain(
      "visualization artifact"
    );
    expect(summary.provenance.lookupMetadata).toEqual(
      expect.objectContaining({
        semanticSourceAuthority: "workbook_labels",
        sourceLabelAuthority: "workbook_labels",
        lookupExtractionStrategy: "fixture_extracted",
        ruleCompiledStatus: "blocked",
        validationStatus: "blocked_shadowed_fixture_lookup",
        validationFixtureRole: "visual_artifact_shadowed",
        validationFixturePath:
          "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png",
        validationCounts: {
          inspectedOutputIdCount: "unknown",
          matchedOutputIdCount: "unknown",
          mismatchedOutputIdCount: "unknown",
          deterministicByOutputId: true,
          rawOverrideCount: 1
        },
        rawOverrideSummary: "unknown",
        sourceWorkbook: "Grounded Attacks / Values & Maps.xlsx",
        sourceSheet: "Standing",
        sourceVariant: "5 - Neutral",
        fixturePath:
          "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png",
        pngRole: "visual_artifact_shadowed",
        semanticExtractionAllowed: false,
        deterministicByOutputId: true,
        rawOverrideCount: 1
      })
    );
  });

  it("keeps derivation blocked even when lookup output IDs are present", () => {
    const summary = deriveNoSmashGroundedAttackOutputIds({
      dataset: datasetWithNeutralLookup({
        "left_stick:12345": "F-Smash"
      }),
      sampleLimit: 10
    });

    expect(summary.smashAttackOutcomeOutputIds).not.toContain("left_stick:12345");
    expect(summary.status).toBe("blocked_shadowed_fixture_lookup");
  });

  it("promotes no-smash lookup metadata to rule-compiled exact-clean validation for semantic_source lookups", () => {
    const summary = deriveNoSmashGroundedAttackOutputIds({
      dataset: datasetWithNeutralSemanticLookup(),
      sampleLimit: 2
    });

    expect(summary.status).toBe("derived_from_dataset_resolved_outcome_lookup");
    expect(summary.provenance.validationStatus).toBe("exact_clean_fixture_match");
    expect(summary.provenance.runtimeLookup.strategy).toBe("RULE_COMPILED");
    expect(summary.provenance.lookupMetadata).toEqual(
      expect.objectContaining({
        semanticSourceAuthority: "workbook_rules_and_labels",
        sourceLabelAuthority: "workbook_labels",
        lookupExtractionStrategy: "rule_compiled",
        ruleCompiledStatus: "complete",
        validationStatus: "exact_clean_fixture_match",
        validationFixtureRole: "semantic_color_source",
        validationFixturePath:
          "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png",
        validationCounts: {
          inspectedOutputIdCount: 10241,
          matchedOutputIdCount: 10241,
          mismatchedOutputIdCount: 0,
          deterministicByOutputId: true,
          rawOverrideCount: 1
        },
        rawOverrideSummary: {
          rawCenterOverride: {
            rawX: 128,
            rawY: 128,
            effectiveX: 0,
            effectiveY: 0,
            overrideSourceLabel: "No Attack",
            outputEquivalenceMajoritySourceLabel: "Jab",
            note: expect.stringContaining("Exact raw center is No Attack")
          }
        },
        pngRole: "semantic_source",
        semanticExtractionAllowed: true
      })
    );
    expect(summary.smashAttackOutcomeOutputIds).toEqual([
      "left_stick:00002",
      "left_stick:00003",
      "left_stick:00004",
      "left_stick:00005",
      "left_stick:00006"
    ]);
    expect(summary.noSmashAllowedOutputIds).toEqual(["left_stick:00001"]);
    expect(summary.diagnostics).toEqual([]);
  });

  it("falls back when dataset semantic membership output_ids are not exactly equivalent", () => {
    const summary = deriveNoSmashGroundedAttackOutputIds({
      dataset: datasetWithNeutralSemanticLookup({
        semanticMembershipOutputIds: ["left_stick:00002", "left_stick:00006"]
      }),
      sampleLimit: 2
    });

    expect(summary.diagnostics).toEqual([
      expect.objectContaining({
        code: "dataset_membership_equivalence_mismatch",
        severity: "error"
      })
    ]);
    expect(summary.smashAttackOutcomeOutputIds).toEqual([
      "left_stick:00002",
      "left_stick:00003",
      "left_stick:00004",
      "left_stick:00005",
      "left_stick:00006"
    ]);
    expect(summary.noSmashAllowedOutputIds).toEqual(["left_stick:00001"]);
  });

  it("proves committed semantic membership equals the app-local rule-compiled fallback", () => {
    const bundle = readCommittedM0Bundle();
    const datasetBacked = loadIndexedDatasetBundle(bundle);
    const legacyFallbackDataset = loadIndexedDatasetBundle({
      ...bundle,
      semanticMemberships: undefined
    });
    const fallbackSummary = deriveNoSmashGroundedAttackOutputIds({
      dataset: legacyFallbackDataset,
      sampleLimit: 5
    });
    const datasetBackedSummary = deriveNoSmashGroundedAttackOutputIds({
      dataset: datasetBacked,
      sampleLimit: 5
    });
    const membership = datasetBacked.getSemanticMembershipByRegistryId(
      "no_smash_grounded_attacks_standing_neutral_left_stick"
    );

    expect(datasetBacked.semanticSources).toHaveLength(40);
    expect(datasetBacked.semanticMemberships).toHaveLength(227);
    expect(membership?.registry_id).toBe(
      "no_smash_grounded_attacks_standing_neutral_left_stick"
    );
    expect(membership?.source_id).toBe(
      "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0"
    );
    expect(membership?.input_source).toBe("LEFT_STICK");
    expect(membership?.output_id_count).toBe(3538);
    expect(membership?.validation_counts).toEqual({
      inspected_output_id_count: 10241,
      matched_output_id_count: 10241,
      mismatched_output_id_count: 0,
      deterministic_by_output_id: true,
      raw_override_count: 1
    });
    expect(membership?.output_ids).toEqual(
      fallbackSummary.smashAttackOutcomeOutputIds
    );
    expect(datasetBackedSummary.smashAttackOutcomeOutputIds).toEqual(
      fallbackSummary.smashAttackOutcomeOutputIds
    );
    expect(datasetBackedSummary.outputIdCount).toBe(3538);
    expect(
      datasetBackedSummary.diagnostics.some(
        (diagnostic) =>
          diagnostic.code === "dataset_membership_equivalence_mismatch"
      )
    ).toBe(false);
  });
});

function datasetWithNeutralLookup(
  extraOutcomesByOutputId: Record<string, string> = {}
): IndexedDataset {
  const mapVariants: MapVariant[] = [
    {
      map_variant_id: noSmashGroundedAttackSourceModel.context.selectedMapVariantId,
      dataset_id: "mock-left-stick",
      label: noSmashGroundedAttackSourceModel.context.selectedMapVariantLabel,
      map_family_id: "grounded_attacks",
      input_source: "LEFT_STICK",
      context: {
        state_group: "GROUNDED",
        input_family: "ATTACK",
        source_state: "Standing"
      },
      workbook_path: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      sheet_name: "Standing",
      png_paths: [
        "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png"
      ],
      png_role: "visual_artifact_shadowed",
      semantic_lookup_policy: "blocked_shadowed_png",
      source_authority: "AUTHORITATIVE_WORKBOOK"
    }
  ];
  const resolvedOutcomeLookups: ResolvedOutcomeLookup[] = [
    {
      map_variant_id: noSmashGroundedAttackSourceModel.context.selectedMapVariantId,
      input_source: "LEFT_STICK",
      strategy: "FIXTURE_EXTRACTED",
      outcomes_by_output_id: {
        "left_stick:00006": "Downward S-Smash",
        "left_stick:00002": "F-Smash",
        "left_stick:00001": "Jab",
        "left_stick:00005": "Upward S-Smash",
        "left_stick:00003": "U-Smash",
        "left_stick:00004": "D-Smash",
        ...extraOutcomesByOutputId
      }
    }
  ];
  const semanticFixtureResults: SemanticFixtureResult[] = [
    {
      map_variant_id: noSmashGroundedAttackSourceModel.context.selectedMapVariantId,
      png_path:
        "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png",
      strategy: "FIXTURE_EXTRACTED",
      compared_pixels: 65_536,
      mismatched_pixels: 0,
      deterministic_by_output_id: true,
      raw_override_count: 1,
      png_role: "visual_artifact_shadowed",
      semantic_extraction_allowed: false,
      notes: ["Deterministic by output_id after explicit raw overrides."]
    }
  ];
  return createDataset({ mapVariants, resolvedOutcomeLookups, semanticFixtureResults });
}

function datasetWithNeutralSemanticLookup(options?: {
  semanticMembershipOutputIds?: readonly string[];
}): IndexedDataset {
  const effectiveOutputs: EffectiveOutput[] = [
    effectiveOutput("left_stick:00001", 0, 0),
    effectiveOutput("left_stick:00002", 102, 0),
    effectiveOutput("left_stick:00003", 0, 87),
    effectiveOutput("left_stick:00004", 0, -87),
    effectiveOutput("left_stick:00005", 102, 40),
    effectiveOutput("left_stick:00006", 102, -40)
  ];
  const mapVariants: MapVariant[] = [
    {
      map_variant_id: noSmashGroundedAttackSourceModel.context.selectedMapVariantId,
      dataset_id: "mock-left-stick",
      label: noSmashGroundedAttackSourceModel.context.selectedMapVariantLabel,
      map_family_id: "grounded_attacks",
      input_source: "LEFT_STICK",
      context: {
        state_group: "GROUNDED",
        input_family: "ATTACK",
        source_state: "Standing"
      },
      workbook_path: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      sheet_name: "Standing",
      png_paths: [
        "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png"
      ],
      png_role: "semantic_source",
      semantic_lookup_policy: "allowed",
      source_authority: "AUTHORITATIVE_WORKBOOK"
    }
  ];
  const resolvedOutcomeLookups: ResolvedOutcomeLookup[] = [
    {
      map_variant_id: noSmashGroundedAttackSourceModel.context.selectedMapVariantId,
      input_source: "LEFT_STICK",
      strategy: "FIXTURE_EXTRACTED",
      outcomes_by_output_id: {
        "left_stick:00002": "F-Smash",
        "left_stick:00003": "U-Smash",
        "left_stick:00004": "D-Smash",
        "left_stick:00005": "Upward S-Smash",
        "left_stick:00006": "Downward S-Smash"
      }
    }
  ];
  const semanticFixtureResults: SemanticFixtureResult[] = [
    {
      map_variant_id: noSmashGroundedAttackSourceModel.context.selectedMapVariantId,
      png_path:
        "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png",
      strategy: "FIXTURE_EXTRACTED",
      compared_pixels: 65_536,
      mismatched_pixels: 0,
      deterministic_by_output_id: true,
      raw_override_count: 1,
      png_role: "semantic_source",
      semantic_extraction_allowed: true
    }
  ];
  const semanticMemberships: CompiledSemanticMembership[] = [
    {
      membership_id:
        "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1",
      source_id: "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
      registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick",
      input_source: "LEFT_STICK",
      membership_kind: "output_id_set",
      membership_version: "v1",
      output_ids: [
        ...(options?.semanticMembershipOutputIds ?? [
          "left_stick:00002",
          "left_stick:00003",
          "left_stick:00004",
          "left_stick:00005",
          "left_stick:00006"
        ])
      ],
      output_id_count: (
        options?.semanticMembershipOutputIds ?? [
          "left_stick:00002",
          "left_stick:00003",
          "left_stick:00004",
          "left_stick:00005",
          "left_stick:00006"
        ]
      ).length,
      output_ids_sha256:
        "33752ce286fe6ee22f43c7fac496db75e8ff4cb2818d6777fba7439fe8f0afc7",
      source_artifact: {
        artifact: "semantic_sources.left_stick.json",
        source_id: "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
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
  ];
  return createDataset({
    effectiveOutputs,
    mapVariants,
    resolvedOutcomeLookups,
    semanticFixtureResults,
    semanticMemberships
  });
}

function datasetWithoutNeutralLookup(): IndexedDataset {
  const mapVariants: MapVariant[] = [
    {
      map_variant_id: "grounded_attacks.standing.forward",
      dataset_id: "mock-left-stick",
      label: "Grounded Attacks / Standing / Forward",
      map_family_id: "grounded_attacks",
      input_source: "LEFT_STICK",
      context: {
        state_group: "GROUNDED",
        input_family: "ATTACK",
        source_state: "Standing",
        facing: "RIGHT"
      },
      workbook_path: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      sheet_name: "Standing",
      png_paths: [
        "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/6 - Forward.png"
      ],
      png_role: "visual_artifact_shadowed",
      semantic_lookup_policy: "blocked_shadowed_png",
      source_authority: "AUTHORITATIVE_WORKBOOK"
    }
  ];
  const resolvedOutcomeLookups: ResolvedOutcomeLookup[] = [
    {
      map_variant_id: "grounded_attacks.standing.forward",
      input_source: "LEFT_STICK",
      strategy: "FIXTURE_EXTRACTED",
      outcomes_by_output_id: {
        "left_stick:00001": "F-Tilt"
      }
    }
  ];
  return createDataset({ mapVariants, resolvedOutcomeLookups });
}

function datasetWithNeutralMapVariantWithoutLookup(): IndexedDataset {
  const mapVariants: MapVariant[] = [
    {
      map_variant_id: noSmashGroundedAttackSourceModel.context.selectedMapVariantId,
      dataset_id: "mock-left-stick",
      label: noSmashGroundedAttackSourceModel.context.selectedMapVariantLabel,
      map_family_id: "grounded_attacks",
      input_source: "LEFT_STICK",
      context: {
        state_group: "GROUNDED",
        input_family: "ATTACK",
        source_state: "Standing"
      },
      workbook_path: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      sheet_name: "Standing",
      png_paths: [
        "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png"
      ],
      png_role: "visual_artifact_shadowed",
      semantic_lookup_policy: "blocked_shadowed_png",
      source_authority: "AUTHORITATIVE_WORKBOOK"
    }
  ];

  return createDataset({ mapVariants, resolvedOutcomeLookups: [] });
}

function createDataset(args: {
  effectiveOutputs?: readonly EffectiveOutput[];
  mapVariants: readonly MapVariant[];
  resolvedOutcomeLookups: readonly ResolvedOutcomeLookup[];
  semanticFixtureResults?: readonly SemanticFixtureResult[];
  semanticMemberships?: readonly CompiledSemanticMembership[];
}): IndexedDataset {
  const mapVariantById = new Map(
    args.mapVariants.map((variant) => [variant.map_variant_id, variant])
  );
  const semanticMembershipByRegistryId = new Map(
    (args.semanticMemberships ?? []).map((membership) => [
      membership.registry_id,
      membership
    ])
  );
  const semanticMembershipBySourceId = new Map(
    (args.semanticMemberships ?? []).map((membership) => [
      membership.source_id,
      membership
    ])
  );
  return {
    datasetId: "mock-left-stick",
    inputSource: "LEFT_STICK",
    mapVariants: [...args.mapVariants],
    resolvedOutcomeLookups: [...args.resolvedOutcomeLookups],
    semanticFixtureResults: [...(args.semanticFixtureResults ?? [])],
    effectiveOutputs: [...(args.effectiveOutputs ?? [])] as EffectiveOutput[],
    getMapVariants() {
      return [...args.mapVariants];
    },
    getMapVariant(mapVariantId: string) {
      return mapVariantById.get(mapVariantId);
    },
    getSemanticMembershipByRegistryId(registryId: string) {
      return semanticMembershipByRegistryId.get(registryId);
    },
    getSemanticMembershipBySourceId(sourceId: string) {
      return semanticMembershipBySourceId.get(sourceId);
    }
  } as unknown as IndexedDataset;
}

function effectiveOutput(
  output_id: string,
  effective_x: number,
  effective_y: number
): EffectiveOutput {
  return {
    output_id,
    input_source: "LEFT_STICK",
    effective_x,
    effective_y
  } as unknown as EffectiveOutput;
}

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
