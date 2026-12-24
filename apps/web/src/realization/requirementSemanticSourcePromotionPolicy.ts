import type { IndexedDataset } from "@senscope/dataset";
import type { ResolvedOutcomeLookup } from "@senscope/domain";
import type { NoSmashLookupMetadata } from "./noSmashGroundedAttackTypes";
import type { RequirementSemanticSourcePromotionPolicy } from "./requirementSemanticSourceRegistry";
import type { SemanticPngRole } from "./semanticPngRoles";

export type RequirementSemanticSourcePromotionEvidence = {
  semanticExtractionAllowed: boolean;
  pngRole: SemanticPngRole;
  fixturePaths: readonly string[];
  mapVariantId: string | undefined;
  lookupStrategy: ResolvedOutcomeLookup["strategy"] | undefined;
  fixtureResult:
    | NonNullable<IndexedDataset["semanticFixtureResults"]>[number]
    | undefined;
};

export type RequirementSemanticSourcePromotionMetadataEvidence = {
  lookupMetadata: NoSmashLookupMetadata;
};

export function isRequirementSemanticSourcePromotionEvidenceSatisfied(args: {
  policy: RequirementSemanticSourcePromotionPolicy;
  evidence: RequirementSemanticSourcePromotionEvidence;
}): boolean {
  const requiredPath = normalizeFixturePath(args.policy.requiredValidationFixturePath);
  const hasCleanFixturePathEvidence = args.evidence.fixturePaths.some((path) =>
    normalizeFixturePath(path).includes(requiredPath)
  );
  const canPromoteFixtureLookup =
    args.evidence.lookupStrategy === "FIXTURE_EXTRACTED" ||
    args.evidence.lookupStrategy === "RULE_COMPILED";

  return (
    args.evidence.semanticExtractionAllowed &&
    args.evidence.pngRole === "semantic_source" &&
    hasCleanFixturePathEvidence &&
    args.evidence.mapVariantId === args.policy.requiredMapVariantId &&
    canPromoteFixtureLookup &&
    args.evidence.fixtureResult !== undefined &&
    args.evidence.fixtureResult.semantic_extraction_allowed !== false &&
    args.evidence.fixtureResult.mismatched_pixels ===
      args.policy.requiredMismatchedOutputIdCount &&
    args.evidence.fixtureResult.deterministic_by_output_id ===
      args.policy.acceptedValidationCounts.deterministicByOutputId &&
    args.evidence.fixtureResult.raw_override_count ===
      args.policy.acceptedValidationCounts.rawOverrideCount
  );
}

export function isRequirementSemanticSourcePromotionMetadataSatisfied(args: {
  policy: RequirementSemanticSourcePromotionPolicy;
  evidence: RequirementSemanticSourcePromotionMetadataEvidence;
}): boolean {
  const { lookupMetadata } = args.evidence;

  return (
    lookupMetadata.lookupExtractionStrategy ===
      args.policy.requiredLookupExtractionStrategy &&
    lookupMetadata.ruleCompiledStatus === args.policy.requiredRuleCompiledStatus &&
    lookupMetadata.validationStatus === args.policy.requiredValidationStatus &&
    lookupMetadata.validationFixtureRole ===
      args.policy.requiredValidationFixtureRole &&
    lookupMetadata.validationFixturePath ===
      args.policy.requiredValidationFixturePath &&
    lookupMetadata.validationCounts.inspectedOutputIdCount ===
      args.policy.acceptedValidationCounts.inspectedOutputIdCount &&
    lookupMetadata.validationCounts.matchedOutputIdCount ===
      args.policy.acceptedValidationCounts.matchedOutputIdCount &&
    lookupMetadata.validationCounts.mismatchedOutputIdCount ===
      args.policy.requiredMismatchedOutputIdCount &&
    lookupMetadata.validationCounts.deterministicByOutputId ===
      args.policy.acceptedValidationCounts.deterministicByOutputId &&
    lookupMetadata.validationCounts.rawOverrideCount ===
      args.policy.acceptedValidationCounts.rawOverrideCount &&
    lookupMetadata.rawOverrideSummary === args.policy.acceptedRawOverrideSummary
  );
}

function normalizeFixturePath(path: string): string {
  return path.replaceAll("\\", "/").replace(/\s*\/\s*/g, "/");
}
