export {
  generateScalarThresholdCandidateSet,
  scalarMetricMatchesPredicate,
  type ScalarMetricPredicate,
  type ScalarThresholdCandidateGeneratorResult,
  type ScalarThresholdCandidateRequest
} from "./scalarThresholdCandidateGenerator.js";
export {
  resolveOutputIdMembership,
  resolveSpecialOutputIdMembership,
  type OutputIdMembershipResolutionRequest,
  type OutputIdMembershipResolutionResult,
  type OutputIdMembershipSource
} from "./outputIdMembershipResolver.js";
export {
  CORE_SPECIAL_SITUATIONS,
  generateManualParamsResolverCandidateSet,
  manualParamsRulePredicateMatches,
  specialOutcomeMatchesRequest,
  type ManualParamsFunctionResolver,
  type ManualParamsFunctionRule,
  type ManualParamsResolverCandidateGeneratorResult,
  type ManualParamsResolverCandidateRequest,
  type ManualParamsRulePredicate,
  type ParamsDerivedValidation,
  type ParamsDerivedValidationStatus,
  type ParamsEvidenceRef,
  type SituationId,
  type SpecialDirection,
  type SpecialFunctionOutcome,
  type SpecialFunctionRequest,
  type SpecialStrength
} from "./manualParamsResolverCandidateGenerator.js";
export {
  fixtureEntryToManualParamsResolver,
  validateManualParamsResolverFixture,
  type ActionFamily,
  type FixtureResolverConversionResult,
  type ManualParamsResolverFixture,
  type ManualParamsResolverFixtureEntry,
  type ManualParamsResolverFixtureEvidence,
  type ManualParamsResolverFixtureValidationResult,
  type SituationBundleDefinition,
  type SituationDefinition,
  type SituationTier
} from "./manualParamsResolverFixtures.js";
export {
  explainManualParamsResolverOutputCore,
  type ManualParamsResolverExplanationCore,
  type ManualParamsResolverExplanationReasonCode,
  type ManualParamsResolverMatchedRuleSummary,
  type ManualParamsResolverPredicateTrace,
  type ManualParamsResolverRuleTrace
} from "./manualParamsResolverExplanationCore.js";
export type {
  SemanticTargetCandidate,
  SemanticTargetCandidateSet,
  SemanticTargetContext,
  SemanticTargetProvenance,
  SemanticTargetRealizationDiagnostic,
  SemanticTargetRequest,
  SemanticTargetRoleCapability,
  SemanticTargetValidation,
  TargetGeneratorDiagnostic,
  TargetGeneratorDiagnosticCode
} from "./semanticTargetCandidateSets.js";
