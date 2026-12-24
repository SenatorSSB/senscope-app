import type {
  SmashBoxEvaluationInput,
  SmashBoxModifierButton,
  SmashBoxParameterSet
} from "@senscope/controller-targets";
import type {
  SmashBoxAbstractRoleCapability,
  SmashBoxAbstractRoleId,
  SmashBoxDesiredFunctionTarget,
  SmashBoxRolePlan
} from "./rolePlannerTypes.js";
import type {
  SmashBoxFreeField,
  SmashBoxRestrictedEvaluationRequirement,
  SmashBoxRestrictedRealizationResult,
  SmashBoxRestrictedSearchPolicy,
  SmashBoxRestrictedTargetMatcher
} from "./restrictedFieldRealizerTypes.js";

export type SmashBoxConcreteRole =
  | "x1"
  | "x2"
  | "x3"
  | "y1"
  | "y2"
  | "y3"
  | "tilt1"
  | "tilt2"
  | "tilt3"
  | "mode";

export type SmashBoxRolePlanBinding = {
  abstractRoleId: SmashBoxAbstractRoleId;
  concreteRole: SmashBoxConcreteRole;
};

export type SmashBoxRolePlanRestrictedBridgeProblem = {
  problemId: string;
  baseParameterSet: SmashBoxParameterSet;
  desiredFunctions: readonly SmashBoxDesiredFunctionTarget[];
  rolePlan: SmashBoxRolePlan;
  bindings: readonly SmashBoxRolePlanBinding[];
  searchPolicy: SmashBoxRestrictedSearchPolicy;
  targetMatcher?: SmashBoxRestrictedTargetMatcher;
  bridgePolicy?: SmashBoxRolePlanRestrictedBridgePolicy;
};

export type SmashBoxRolePlanRestrictedBridgePolicy = {
  supportedCapabilities: readonly SmashBoxAbstractRoleCapability[];
  maxGeneratedProblems: number;
  targetPreference: "raw_first" | "output_id_first";
  /** @deprecated Use targetPreference instead. */
  requireExplicitRawCandidates?: boolean;
};

export type SmashBoxRolePlanRestrictedBridgeResult = {
  problemId: string;
  feasibility: SmashBoxRolePlanRestrictedBridgeFeasibility;
  generatedProblems: readonly SmashBoxGeneratedRestrictedProblemSummary[];
  realizationResults: readonly SmashBoxRestrictedRealizationResult[];
  diagnostics: readonly SmashBoxRolePlanRestrictedBridgeDiagnostic[];
};

export type SmashBoxRolePlanRestrictedBridgeFeasibility =
  | "realized"
  | "partially_realized"
  | "not_realized"
  | "unsupported"
  | "unknown_not_exhaustive";

export type SmashBoxGeneratedRestrictedProblemSummary = {
  problemId: string;
  freeFields: readonly SmashBoxFreeField[];
  requirementIds: readonly string[];
  evaluations: readonly SmashBoxRestrictedEvaluationRequirement[];
};

export type SmashBoxRolePlanRestrictedBridgeDiagnostic = {
  severity: "info" | "warning" | "error";
  code: string;
  message: string;
  roleId?: string;
  functionId?: string;
  candidateId?: string;
  fieldId?: string;
};

export type SmashBoxRolePlanRestrictedBridgeEvaluationInputSummary = {
  input: SmashBoxEvaluationInput;
  modifiers: readonly SmashBoxModifierButton[];
};
