export {
  createDatasetBackedRestrictedTargetMatcher,
  realizeSmashBoxRestrictedFieldsWithDatasetMatcher,
  realizeSmashBoxRolePlanRestrictedBridgeWithDatasetMatcher,
  type DatasetBackedRestrictedMatcherOptions
} from "./datasetBackedRestrictedMatcher";
export {
  semanticCandidateSetsToSmashBoxDesiredFunctions,
  type SemanticCandidateSetAdapterOptions,
  type SemanticCandidateSetAdapterResult
} from "./semanticTargetCandidateAdapter";
export {
  runSemanticTargetRealizationPipeline,
  type SemanticTargetRealizationPipelineInput,
  type SemanticTargetRealizationPipelineResult
} from "./semanticTargetRealizationPipeline";
export {
  runTargetGeneratorRealizationWorkflow,
  type TargetGeneratorRealizationDiagnosticGroup,
  type TargetGeneratorRealizationWorkflowInput,
  type TargetGeneratorRealizationWorkflowResult
} from "./targetGeneratorRealizationWorkflow";
export {
  runManualSpecialResolverFixtureSmoke,
  type ManualSpecialResolverFixtureSmokeInput,
  type ManualSpecialResolverFixtureSmokeResult
} from "./manualSpecialResolverPipelineSmoke";
export {
  buildManualSpecialResolverReport,
  type ManualSpecialResolverReport,
  type ManualSpecialResolverReportStatus
} from "./manualSpecialResolverReport";
export { ManualSpecialResolverReportPanel } from "./ManualSpecialResolverReportPanel";
export {
  buildTargetGeneratorDevReport,
  defaultScalarDerivedPresetId,
  type TargetGeneratorCandidateSetSummary,
  type TargetGeneratorDevReport,
  type TargetGeneratorDevReportStatus,
  type TargetGeneratorDiagnosticGroup,
  type TargetGeneratorMovementCompoundPresetSummary,
  type TargetGeneratorScenarioPreset
} from "./targetGeneratorReport";
export { TargetGeneratorReportPanel } from "./TargetGeneratorReportPanel";
export {
  createAssignmentSemanticInspector,
  inspectAssignmentSemantics,
  type AssignmentSemanticInspection,
  type AssignmentSemanticInspectionDiagnostic,
  type AssignmentSemanticInspectionRequest,
  type CompoundMovementPresetFitInspection,
  type CompoundMovementPresetFitInspectionDiagnostic,
  type MovementOutcomeAssignmentInspection,
  type NoSmashAssignmentInspection
} from "./semanticAssignmentInspection";
export {
  deriveMovementSourceState,
  evaluateMovementOutcomeMembershipForOutputId as evaluatePromotedMovementOutcomeMembershipForOutputId,
  getMovementSourceStateSortOrder,
  getMovementOutcomeMembership,
  getMovementOutcomeMemberships,
  getMovementSourceSpecifier,
  getPromotedMovementSource,
  listPromotedMovementSources,
  listPromotedMovementSourcesByState,
  movementSourceStateOrder,
  type MovementOutcomeMembership,
  type MovementOutcomeMembershipEvaluation as PromotedMovementOutcomeMembershipEvaluation,
  type MovementOutcomeMembershipEvaluationStatus as PromotedMovementOutcomeMembershipEvaluationStatus,
  type MovementPromotedSource,
  type MovementSourceState
} from "./movementOutcomeMemberships";
export {
  buildMovementOutcomeOverlay,
  buildMovementOutcomeOverlayRender,
  type MovementOutcomeOverlayCell,
  type MovementOutcomeOverlayDiagnostic,
  type MovementOutcomeOverlayRender,
  type MovementOutcomeOverlayRequest,
  type MovementOutcomeOverlaySummary
} from "./movementOutcomeOverlays";
export {
  evaluateMovementOutcomeRequirement,
  isMovementOutcomeRequirement,
  movementRequirementToSingleSlotResolvedOutcomeConstraint,
  type MovementOutcomeRequirement,
  type MovementOutcomeRequirementDiagnostic,
  type MovementOutcomeRequirementEvaluation
} from "./movementOutcomeRequirements";
export {
  differenceMovementOutcomeMemberships as differencePromotedMovementOutcomeMemberships,
  intersectMovementOutcomeMemberships as intersectPromotedMovementOutcomeMemberships,
  summarizeMovementRequirementOverlap as summarizePromotedMovementRequirementOverlap,
  unionMovementOutcomeMemberships as unionPromotedMovementOutcomeMemberships,
  type MovementMembershipSetOperationDiagnostic,
  type MovementMembershipSetSummary,
  type MovementRequirementOutputIdCount as PromotedMovementRequirementOutputIdCount,
  type MovementRequirementOverlapSummary
} from "./movementMembershipSetOperations";
export {
  evaluateMovementCompoundRequirement,
  isMovementCompoundRequirement,
  type MovementCompoundChildEvaluation,
  type MovementCompoundRequirement,
  type MovementCompoundRequirementDiagnostic,
  type MovementCompoundRequirementEvaluation
} from "./movementCompoundRequirements";
export {
  evaluateMovementOutcomeMembershipForOutputId,
  getStandingGroundedMovementOutcomeMembership,
  getStandingGroundedMovementOutcomeMemberships,
  getStandingGroundedMovementRegistryIds,
  getStandingGroundedMovementSourceSpecifier,
  isStandingGroundedMovementRegistryId,
  listPromotedStandingGroundedMovementSources,
  type MovementOutcomeMembershipEvaluation,
  type MovementOutcomeMembershipEvaluationStatus,
  type StandingGroundedMovementOutcomeMembership,
  type StandingGroundedMovementPromotedSource,
  type StandingGroundedMovementRegistryId,
  type StandingGroundedMovementSourceSpecifier
} from "./standingGroundedMovementOutcomeMemberships";
export {
  evaluateStandingGroundedMovementOutcomeRequirement,
  isStandingGroundedMovementRequirement,
  requirementToSingleSlotResolvedOutcomeConstraint,
  type StandingGroundedMovementOutcomeRequirement,
  type StandingGroundedMovementOutcomeRequirementDiagnostic,
  type StandingGroundedMovementOutcomeRequirementEvaluation
} from "./standingGroundedMovementOutcomeRequirements";
export {
  evaluateStandingGroundedMovementCompoundRequirement,
  isStandingGroundedMovementCompoundRequirement,
  type StandingGroundedMovementCompoundChildEvaluation,
  type StandingGroundedMovementCompoundRequirement,
  type StandingGroundedMovementCompoundRequirementDiagnostic,
  type StandingGroundedMovementCompoundRequirementEvaluation
} from "./standingGroundedMovementCompoundRequirements";
export {
  differenceMovementOutcomeMemberships,
  intersectMovementOutcomeMemberships,
  summarizeMovementRequirementOverlap,
  unionMovementOutcomeMemberships,
  type MovementRequirementOutputIdCount,
  type StandingGroundedMovementMembershipSetOperationDiagnostic,
  type StandingGroundedMovementMembershipSetSummary,
  type StandingGroundedMovementRequirementOverlapSummary
} from "./standingGroundedMovementMembershipSetOperations";
export {
  buildStandingGroundedMovementOutcomeOverlay,
  buildStandingGroundedMovementOutcomeOverlayRender,
  type StandingGroundedMovementOutcomeOverlayCell,
  type StandingGroundedMovementOutcomeOverlayDiagnostic,
  type StandingGroundedMovementOutcomeOverlayRender,
  type StandingGroundedMovementOutcomeOverlayRequest,
  type StandingGroundedMovementOutcomeOverlaySummary
} from "./standingGroundedMovementOutcomeOverlays";
export {
  resolveOutputIdMembership,
  resolveSpecialOutputIdMembership,
  type OutputIdMembershipResolutionRequest,
  type OutputIdMembershipResolutionResult,
  type OutputIdMembershipSource
} from "./specialOutputIdMembershipResolver";
export {
  getManualSpecialResolverExpansionOutputIds,
  manualSpecialResolverExpansionCanPromote,
  manualSpecialResolverExpansionStatus,
  type ManualSpecialResolverExpansionStatus
} from "./manualSpecialResolverExpansionStatus";
export {
  manualSpecialResolverScenarios,
  runManualSpecialResolverScenario,
  type ManualSpecialResolverScenario,
  type ManualSpecialResolverScenarioResult
} from "./manualSpecialResolverScenarios";
export {
  groundedAttackStandingNeutralThresholdCatalog,
  type GroundedAttackStandingNeutralCatalogLabelLayer,
  type GroundedAttackStandingNeutralPriorityOrder,
  type GroundedAttackStandingNeutralThresholdFact
} from "./groundedAttackStandingNeutralThresholdCatalog";
export {
  groundedAttackStandingNeutralFlatPriorityInterpretationStatus,
  groundedAttackStandingNeutralResolverListingRows,
  type GroundedAttackStandingNeutralCanonicalLabel,
  type GroundedAttackStandingNeutralPredicateKey,
  type GroundedAttackStandingNeutralResolverDecisionLayer,
  type GroundedAttackStandingNeutralRowSemanticRole,
  type GroundedAttackStandingNeutralResolverListingRow
} from "./groundedAttackStandingNeutralRowSequence";
export {
  refineForwardSmashAngle,
  refineForwardTiltAngle,
  resolveGroundedAttackStandingNeutral,
  resolveStandingGroundedAttackBase,
  type GroundedAttackStandingNeutralBoundaryMode,
  type GroundedAttackStandingNeutralResolvedOutcome
} from "./groundedAttackStandingNeutralResolver";
export {
  buildGroundedAttackStandingNeutralCleanRuleCompiledSourceCandidate,
  buildGroundedAttackStandingNeutralRuleCompiledLookup,
  validateGroundedAttackStandingNeutralRuleCompiledLookup,
  type GroundedAttackStandingNeutralCleanRuleCompiledSourceCandidate,
  type GroundedAttackStandingNeutralRuleCompiledLookup,
  type GroundedAttackStandingNeutralRuleCompiledValidation
} from "./groundedAttackStandingNeutralRuleCompiledLookup";
export {
  buildGroundedAttackStandingNeutralExpectedLookupFromRawOutcomes,
  compareGroundedAttackStandingNeutralAgainstCleanExpectedSource,
  type GroundedAttackStandingNeutralCleanExpectedSource,
  type GroundedAttackStandingNeutralCleanSourceComparison,
  type GroundedAttackStandingNeutralCleanSourceRole,
  type GroundedAttackStandingNeutralExpectedLookup,
  type GroundedAttackStandingNeutralExpectedRawOutcome
} from "./groundedAttackStandingNeutralCleanSourceComparison";
export {
  buildGroundedAttackStandingNeutralAngleRefinementDiagnostics,
  type GroundedAttackStandingNeutralAngleRefinementCandidateMode,
  type GroundedAttackStandingNeutralAngleRefinementDiagnostics,
  type GroundedAttackStandingNeutralCandidateModeComparison
} from "./groundedAttackStandingNeutralAngleRefinementDiagnostics";
export {
  buildGroundedAttackStandingNeutralBoundaryMismatchDiagnostics,
  type GroundedAttackStandingNeutralBoundaryCandidateComparison,
  type GroundedAttackStandingNeutralBoundaryCandidateMode,
  type GroundedAttackStandingNeutralBoundaryMismatchDiagnostics,
  type GroundedAttackStandingNeutralBoundaryMismatchDiagnosis
} from "./groundedAttackStandingNeutralBoundaryMismatchDiagnostics";
export {
  explainManualParamsResolverOutput,
  summarizeManualParamsRulePredicate,
  type ParamsResolverExplanation
} from "./manualParamsResolverExplainability";
export {
  generateScalarThresholdCandidateSet,
  scalarMetricMatchesPredicate,
  type ScalarMetricPredicate,
  type ScalarThresholdCandidateGeneratorResult,
  type ScalarThresholdCandidateRequest
} from "./scalarThresholdCandidateGenerator";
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
} from "./manualParamsResolverCandidateGenerator";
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
} from "./manualParamsResolverFixtures";
export {
  knownSpecialRegionOutputIds,
  manualSpecialResolverFixtureSeed
} from "./manualSpecialResolverFixtureSeed";
export type {
  RealizationAppDiagnostic,
  RealizationAppDiagnosticCode,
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
} from "./semanticTargetCandidateSets";
