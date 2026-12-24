import type { IndexedDataset } from "@senscope/dataset";
import type { MapVariant, ResolvedOutcomeLookup } from "@senscope/domain";
import type {
  NoSmashLookupMetadata,
  NoSmashGroundedAttackRuntimeLookupSummary,
  NoSmashGroundedAttackSemanticSource,
  SemanticLookupExtractionStrategy,
  SemanticLookupRuleCompiledStatus,
  SemanticLookupSourceAuthority
} from "./noSmashGroundedAttackTypes";
import {
  NO_SMASH_B56_EXACT_CLEAN_VALIDATION_COUNTS,
  NO_SMASH_B56_RAW_CENTER_OVERRIDE_SUMMARY,
  NO_SMASH_NEUTRAL_FIXTURE_IO_PATH,
  NO_SMASH_NEUTRAL_FIXTURE_PATH,
  NO_SMASH_NEUTRAL_SOURCE_SHEET,
  NO_SMASH_NEUTRAL_SOURCE_VARIANT,
  NO_SMASH_NEUTRAL_SOURCE_WORKBOOK
} from "./noSmashGroundedAttackMetadata";
import { getNoSmashRequirementSemanticSource } from "./requirementSemanticSourceRegistry";
import { isRequirementSemanticSourcePromotionEvidenceSatisfied } from "./requirementSemanticSourcePromotionPolicy";
import {
  classifySemanticPngRole,
  isShadowedStandalonePngRole
} from "./semanticPngRoles";

export function resolveNoSmashGroundedAttackSemanticSource(args: {
  dataset: IndexedDataset;
}): NoSmashGroundedAttackSemanticSource {
  const mapVariant = findNeutralGroundedAttackMapVariant(args.dataset);
  const lookup =
    mapVariant === undefined
      ? undefined
      : findResolvedOutcomeLookup(args.dataset, mapVariant.map_variant_id);
  const lookupMetadata = buildNoSmashLookupMetadata({
    dataset: args.dataset,
    mapVariant,
    lookup
  });
  const runtimeLookup = buildRuntimeLookupSummary({
    lookup,
    lookupMetadata
  });

  return {
    mapVariant,
    lookup,
    lookupMetadata,
    runtimeLookup
  };
}

function findNeutralGroundedAttackMapVariant(
  dataset: IndexedDataset
): MapVariant | undefined {
  const noSmashSource = getNoSmashRequirementSemanticSource({ dataset });
  const selectedId = noSmashSource.mapVariantId;
  return (
    dataset.getMapVariant(selectedId) ??
    dataset.getMapVariants().find(
      (variant) =>
        variant.map_family_id === "grounded_attacks" &&
        variant.label === noSmashSource.mapVariantLabel
    )
  );
}

function findResolvedOutcomeLookup(
  dataset: IndexedDataset,
  mapVariantId: string
): ResolvedOutcomeLookup | undefined {
  return dataset.resolvedOutcomeLookups.find(
    (lookup) => lookup.map_variant_id === mapVariantId
  );
}

function buildNoSmashLookupMetadata(args: {
  dataset: IndexedDataset;
  mapVariant: MapVariant | undefined;
  lookup: ResolvedOutcomeLookup | undefined;
}): NoSmashLookupMetadata {
  const noSmashSource = getNoSmashRequirementSemanticSource({
    dataset: args.dataset
  });
  const fixtureResult = args.dataset.semanticFixtureResults?.find(
    (result) => result.map_variant_id === noSmashSource.mapVariantId
  );
  const semanticSourceAuthority = normalizeSemanticSourceAuthority(
    args.mapVariant?.source_authority,
    args.lookup?.strategy
  );
  const lookupExtractionStrategy = normalizeLookupExtractionStrategy(
    args.lookup?.strategy
  );
  const pngRole = classifySemanticPngRole({
    ...(args.mapVariant === undefined ? {} : { mapVariant: args.mapVariant }),
    ...(fixtureResult === undefined
      ? {}
      : { semanticFixtureResult: fixtureResult }),
    fallbackPaths: [NO_SMASH_NEUTRAL_FIXTURE_IO_PATH, NO_SMASH_NEUTRAL_FIXTURE_PATH]
  });
  const semanticExtractionAllowed = !isShadowedStandalonePngRole(pngRole);
  const promotionEligible = isRequirementSemanticSourcePromotionEvidenceSatisfied({
    policy: noSmashSource.promotionPolicy,
    evidence: {
      semanticExtractionAllowed,
      pngRole,
      fixturePaths: [
        ...(args.mapVariant?.png_paths ?? []),
        ...(fixtureResult?.png_path === undefined ? [] : [fixtureResult.png_path])
      ],
      mapVariantId: args.mapVariant?.map_variant_id,
      lookupStrategy: args.lookup?.strategy,
      fixtureResult
    }
  });
  const validationCounts = promotionEligible
    ? NO_SMASH_B56_EXACT_CLEAN_VALIDATION_COUNTS
    : {
        inspectedOutputIdCount: "unknown" as const,
        matchedOutputIdCount: "unknown" as const,
        mismatchedOutputIdCount: "unknown" as const,
        deterministicByOutputId:
          fixtureResult?.deterministic_by_output_id === undefined
            ? ("unknown" as const)
            : fixtureResult.deterministic_by_output_id,
        rawOverrideCount:
          fixtureResult?.raw_override_count !== undefined
            ? fixtureResult.raw_override_count
            : args.lookup?.raw_overrides?.length !== undefined
              ? args.lookup.raw_overrides.length
              : ("unknown" as const)
      };

  return {
    semanticSourceAuthority: promotionEligible
      ? "workbook_rules_and_labels"
      : semanticSourceAuthority,
    sourceLabelAuthority: promotionEligible ? "workbook_labels" : semanticSourceAuthority,
    lookupExtractionStrategy: promotionEligible ? "rule_compiled" : lookupExtractionStrategy,
    ruleCompiledStatus: promotionEligible
      ? "complete"
      : semanticExtractionAllowed
        ? normalizeRuleCompiledStatus(args.lookup?.strategy)
        : "blocked",
    validationStatus: promotionEligible
      ? "exact_clean_fixture_match"
      : semanticExtractionAllowed
        ? "deferred_pending_clean_validation"
        : "blocked_shadowed_fixture_lookup",
    validationFixtureRole: promotionEligible ? "semantic_color_source" : pngRole,
    validationFixturePath: NO_SMASH_NEUTRAL_FIXTURE_PATH,
    validationCounts,
    rawOverrideSummary: promotionEligible
      ? NO_SMASH_B56_RAW_CENTER_OVERRIDE_SUMMARY
      : "unknown",
    sourceWorkbook: NO_SMASH_NEUTRAL_SOURCE_WORKBOOK,
    sourceSheet: NO_SMASH_NEUTRAL_SOURCE_SHEET,
    sourceVariant: NO_SMASH_NEUTRAL_SOURCE_VARIANT,
    fixturePath: NO_SMASH_NEUTRAL_FIXTURE_PATH,
    pngRole,
    semanticExtractionAllowed,
    deterministicByOutputId: validationCounts.deterministicByOutputId,
    rawOverrideCount: validationCounts.rawOverrideCount
  };
}

function buildRuntimeLookupSummary(args: {
  lookup: ResolvedOutcomeLookup | undefined;
  lookupMetadata: NoSmashLookupMetadata;
}): NoSmashGroundedAttackRuntimeLookupSummary {
  const strategy = args.lookup?.strategy ?? "MISSING_LOOKUP";
  if (isShadowedStandalonePngRole(args.lookupMetadata.pngRole)) {
    return {
      strategy,
      fixturePath: NO_SMASH_NEUTRAL_FIXTURE_IO_PATH,
      note:
        "Standalone PNG is classified as visual_artifact_shadowed; it is a visualization artifact and blocked as semantic truth for lookup derivation and validation."
    };
  }
  if (strategy === "FIXTURE_EXTRACTED") {
    if (args.lookupMetadata.lookupExtractionStrategy === "rule_compiled") {
      return {
        strategy: "RULE_COMPILED",
        fixturePath: NO_SMASH_NEUTRAL_FIXTURE_IO_PATH,
        note:
          "No-smash derivation now uses rule-compiled grounded attack neutral labels, validated exactly against the clean Without Restrictor Gate semantic fixture and retained with raw-override provenance."
      };
    }
    return {
      strategy,
      fixturePath: NO_SMASH_NEUTRAL_FIXTURE_IO_PATH,
      note:
        "Runtime lookup currently uses fixture extraction from a rendered final-winner PNG; this is an MVP shortcut and not the long-term semantic source of truth."
    };
  }
  return {
    strategy:
      args.lookupMetadata.lookupExtractionStrategy === "rule_compiled"
        ? "RULE_COMPILED"
        : strategy,
    fixturePath: NO_SMASH_NEUTRAL_FIXTURE_IO_PATH,
    note:
      "Runtime lookup strategy is not fixture_extracted; confirm workbook/params semantic authority for promotion."
  };
}

function normalizeSemanticSourceAuthority(
  sourceAuthority: MapVariant["source_authority"] | undefined,
  strategy: ResolvedOutcomeLookup["strategy"] | undefined
): SemanticLookupSourceAuthority {
  if (sourceAuthority === "MANUAL_TEST_EVIDENCE") {
    return "manual_evidence";
  }
  if (sourceAuthority === "AUTHORITATIVE_WORKBOOK") {
    return strategy === "RULE_COMPILED" ? "workbook_rules" : "workbook_labels";
  }
  return "unknown";
}

function normalizeLookupExtractionStrategy(
  strategy: ResolvedOutcomeLookup["strategy"] | undefined
): SemanticLookupExtractionStrategy {
  switch (strategy) {
    case "RULE_COMPILED":
      return "rule_compiled";
    case "FIXTURE_EXTRACTED":
      return "fixture_extracted";
    case "FIXTURE_BLOCKED_SHADOWED_PNG":
      return "fixture_blocked_shadowed_png";
    default:
      return "unknown";
  }
}

function normalizeRuleCompiledStatus(
  strategy: ResolvedOutcomeLookup["strategy"] | undefined
): SemanticLookupRuleCompiledStatus {
  switch (strategy) {
    case "RULE_COMPILED":
      return "complete";
    case "FIXTURE_BLOCKED_SHADOWED_PNG":
      return "blocked";
    case "FIXTURE_EXTRACTED":
      return "deferred";
    case undefined:
      return "unavailable";
    default:
      return "unknown";
  }
}
