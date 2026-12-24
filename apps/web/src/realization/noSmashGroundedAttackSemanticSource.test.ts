import type { IndexedDataset } from "@senscope/dataset";
import type {
  EffectiveOutput,
  MapVariant,
  ResolvedOutcomeLookup,
  SemanticFixtureResult
} from "@senscope/domain";
import { describe, expect, it } from "vitest";
import { resolveNoSmashGroundedAttackSemanticSource } from "./noSmashGroundedAttackSemanticSource";
import { noSmashGroundedAttackSourceModel } from "./noSmashGroundedAttackSourceModel";

describe("resolveNoSmashGroundedAttackSemanticSource", () => {
  it("preserves promoted no-smash semantic-source metadata for the clean semantic lookup path", () => {
    const resolved = resolveNoSmashGroundedAttackSemanticSource({
      dataset: datasetWithNeutralSemanticLookup()
    });

    expect(resolved.mapVariant?.map_variant_id).toBe(
      "grounded_attacks.standing.neutral"
    );
    expect(resolved.lookup?.strategy).toBe("FIXTURE_EXTRACTED");
    expect(resolved.lookupMetadata).toEqual(
      expect.objectContaining({
        semanticSourceAuthority: "workbook_rules_and_labels",
        sourceLabelAuthority: "workbook_labels",
        lookupExtractionStrategy: "rule_compiled",
        ruleCompiledStatus: "complete",
        validationStatus: "exact_clean_fixture_match",
        validationFixtureRole: "semantic_color_source",
        validationCounts: {
          inspectedOutputIdCount: 10241,
          matchedOutputIdCount: 10241,
          mismatchedOutputIdCount: 0,
          deterministicByOutputId: true,
          rawOverrideCount: 1
        }
      })
    );
    expect(resolved.runtimeLookup).toEqual(
      expect.objectContaining({
        strategy: "RULE_COMPILED"
      })
    );
  });

  it("keeps shadowed fixture-extracted lookup blocked as semantic truth", () => {
    const resolved = resolveNoSmashGroundedAttackSemanticSource({
      dataset: datasetWithShadowedNeutralLookup()
    });

    expect(resolved.lookupMetadata).toEqual(
      expect.objectContaining({
        semanticSourceAuthority: "workbook_labels",
        sourceLabelAuthority: "workbook_labels",
        lookupExtractionStrategy: "fixture_extracted",
        ruleCompiledStatus: "blocked",
        validationStatus: "blocked_shadowed_fixture_lookup",
        validationFixtureRole: "visual_artifact_shadowed",
        semanticExtractionAllowed: false
      })
    );
    expect(resolved.runtimeLookup).toEqual(
      expect.objectContaining({
        strategy: "FIXTURE_EXTRACTED"
      })
    );
    expect(resolved.runtimeLookup.note).toContain("blocked as semantic truth");
  });

  it("blocks promotion when the clean fixture path evidence does not match policy", () => {
    const resolved = resolveNoSmashGroundedAttackSemanticSource({
      dataset: datasetWithNeutralSemanticLookup({
        pngPath:
          "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/With Restrictor Gate/Standing/5 - Neutral.png"
      })
    });

    expect(resolved.lookupMetadata).toEqual(
      expect.objectContaining({
        lookupExtractionStrategy: "fixture_extracted",
        ruleCompiledStatus: "deferred",
        validationStatus: "deferred_pending_clean_validation"
      })
    );
  });

  it("blocks promotion when validation reports mismatches", () => {
    const resolved = resolveNoSmashGroundedAttackSemanticSource({
      dataset: datasetWithNeutralSemanticLookup({
        mismatchedPixels: 1
      })
    });

    expect(resolved.lookupMetadata).toEqual(
      expect.objectContaining({
        lookupExtractionStrategy: "fixture_extracted",
        ruleCompiledStatus: "deferred",
        validationStatus: "deferred_pending_clean_validation"
      })
    );
  });

  it("blocks promotion when lookup strategy is not accepted by policy", () => {
    const resolved = resolveNoSmashGroundedAttackSemanticSource({
      dataset: datasetWithNeutralSemanticLookup({
        lookupStrategy: "FIXTURE_BLOCKED_SHADOWED_PNG"
      })
    });

    expect(resolved.lookupMetadata).toEqual(
      expect.objectContaining({
        lookupExtractionStrategy: "fixture_blocked_shadowed_png",
        ruleCompiledStatus: "blocked",
        validationStatus: "deferred_pending_clean_validation"
      })
    );
  });

  it("keeps a shadowed PNG blocked even when path and counts otherwise match", () => {
    const resolved = resolveNoSmashGroundedAttackSemanticSource({
      dataset: datasetWithShadowedNeutralLookup()
    });

    expect(resolved.lookupMetadata.semanticExtractionAllowed).toBe(false);
    expect(resolved.lookupMetadata.validationStatus).toBe(
      "blocked_shadowed_fixture_lookup"
    );
  });
});

function datasetWithNeutralSemanticLookup(
  options: {
    pngPath?: string;
    mismatchedPixels?: number;
    lookupStrategy?: ResolvedOutcomeLookup["strategy"];
  } = {}
): IndexedDataset {
  const pngPath =
    options.pngPath ??
    "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png";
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
      png_paths: [pngPath],
      png_role: "semantic_source",
      semantic_lookup_policy: "allowed",
      source_authority: "AUTHORITATIVE_WORKBOOK"
    }
  ];
  const resolvedOutcomeLookups: ResolvedOutcomeLookup[] = [
    {
      map_variant_id: noSmashGroundedAttackSourceModel.context.selectedMapVariantId,
      input_source: "LEFT_STICK",
      strategy: options.lookupStrategy ?? "FIXTURE_EXTRACTED",
      outcomes_by_output_id: {
        "left_stick:00002": "F-Smash",
        "left_stick:00003": "U-Smash",
        "left_stick:00004": "D-Smash",
        "left_stick:00005": "Upward S-Smash",
        "left_stick:00006": "Downward S-Smash",
        "left_stick:00001": "Jab"
      }
    }
  ];
  const semanticFixtureResults: SemanticFixtureResult[] = [
    {
      map_variant_id: noSmashGroundedAttackSourceModel.context.selectedMapVariantId,
      png_path: pngPath,
      strategy: "FIXTURE_EXTRACTED",
      compared_pixels: 65536,
      mismatched_pixels: options.mismatchedPixels ?? 0,
      deterministic_by_output_id: true,
      raw_override_count: 1,
      png_role: "semantic_source",
      semantic_extraction_allowed: true,
      notes: ["Deterministic by output_id after explicit raw overrides."]
    }
  ];

  return createDataset({
    effectiveOutputs,
    mapVariants,
    resolvedOutcomeLookups,
    semanticFixtureResults
  });
}

function datasetWithShadowedNeutralLookup(): IndexedDataset {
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
        "left_stick:00002": "F-Smash"
      }
    }
  ];
  const semanticFixtureResults: SemanticFixtureResult[] = [
    {
      map_variant_id: noSmashGroundedAttackSourceModel.context.selectedMapVariantId,
      png_path:
        "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png",
      strategy: "FIXTURE_EXTRACTED",
      compared_pixels: 65536,
      mismatched_pixels: 0,
      deterministic_by_output_id: true,
      raw_override_count: 1,
      png_role: "visual_artifact_shadowed",
      semantic_extraction_allowed: false,
      notes: ["Shadowed standalone PNG is blocked as semantic truth."]
    }
  ];

  return createDataset({
    mapVariants,
    resolvedOutcomeLookups,
    semanticFixtureResults
  });
}

function effectiveOutput(
  outputId: string,
  effectiveX: number,
  effectiveY: number
): EffectiveOutput {
  return {
    output_id: outputId,
    input_source: "LEFT_STICK",
    effective_x: effectiveX,
    effective_y: effectiveY
  } as unknown as EffectiveOutput;
}

function createDataset(args: {
  effectiveOutputs?: readonly EffectiveOutput[];
  mapVariants?: readonly MapVariant[];
  resolvedOutcomeLookups?: readonly ResolvedOutcomeLookup[];
  semanticFixtureResults?: readonly SemanticFixtureResult[];
}): IndexedDataset {
  const effectiveOutputs = [...(args.effectiveOutputs ?? [])] as EffectiveOutput[];
  const mapVariants = [...(args.mapVariants ?? [])];
  const resolvedOutcomeLookups = [...(args.resolvedOutcomeLookups ?? [])];
  const semanticFixtureResults = [...(args.semanticFixtureResults ?? [])];
  const mapVariantById = new Map(
    mapVariants.map((variant) => [variant.map_variant_id, variant])
  );

  return {
    datasetId: "mock-left-stick",
    inputSource: "LEFT_STICK",
    mapVariants,
    resolvedOutcomeLookups,
    semanticFixtureResults,
    effectiveOutputs,
    getMapVariants() {
      return mapVariants;
    },
    getMapVariant(mapVariantId: string) {
      return mapVariantById.get(mapVariantId);
    }
  } as unknown as IndexedDataset;
}
