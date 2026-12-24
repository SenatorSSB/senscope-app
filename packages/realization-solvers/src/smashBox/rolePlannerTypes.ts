import type { DirectionKey, RawCoord } from "@senscope/domain";

export type SmashBoxRolePlannerProblem = {
  problemId: string;
  desiredFunctions: readonly SmashBoxDesiredFunctionTarget[];
  buttonBudget: SmashBoxRolePlannerButtonBudget;
  modePolicy: SmashBoxRolePlannerModePolicy;
  rolePolicy: SmashBoxRolePolicy;
  searchPolicy?: SmashBoxRolePlannerSearchPolicy;
};

export type SmashBoxDesiredFunctionTarget = {
  functionId: string;
  label: string;
  targetKind:
    | "explicit_raw"
    | "effective_output"
    | "semantic_candidate_set";
  candidates: readonly SmashBoxFunctionCandidate[];
  required: boolean;
};

export type SmashBoxFunctionCandidate = {
  candidateId: string;
  directionKey?: DirectionKey;
  rawCoord?: RawCoord;
  outputId?: string;
  acceptableCapabilities: readonly SmashBoxAbstractRoleCapability[];
  notes?: readonly string[];
};

export type SmashBoxAbstractRoleCapability =
  | "x_axis_linear"
  | "y_axis_linear"
  | "xy_multitilt"
  | "mode_bank_switch";

export type SmashBoxAbstractRoleId = string;

export type SmashBoxAbstractRole = {
  roleId: SmashBoxAbstractRoleId;
  capability: SmashBoxAbstractRoleCapability;
  label: string;
};

export type SmashBoxRoleChord = {
  directionKey: DirectionKey;
  roleIds: readonly SmashBoxAbstractRoleId[];
};

export type SmashBoxRolePlannerButtonBudget =
  | {
      kind: "minimize_count";
      maxCount: number;
      includeModeAsButton: true;
    }
  | {
      kind: "max_count";
      maxCount: number;
      includeModeAsButton: true;
    };

export type SmashBoxRolePlannerModePolicy =
  | { kind: "disallow_mode" }
  | { kind: "allow_mode" }
  | { kind: "require_mode" };

export type SmashBoxRolePolicy = {
  allowedCapabilities: readonly SmashBoxAbstractRoleCapability[];
};

export type SmashBoxRolePlannerSearchPolicy = {
  maxRoleCount: number;
  maxFunctions: number;
  maxPlans: number;
  maxAssignmentBranches: number;
};

export type SmashBoxRolePlannerResult = {
  problemId: string;
  feasibility: SmashBoxRolePlannerFeasibility;
  plans: readonly SmashBoxRolePlan[];
  diagnostics: readonly SmashBoxRolePlannerDiagnostic[];
};

export type SmashBoxRolePlannerFeasibility =
  | "feasible"
  | "partially_feasible"
  | "infeasible"
  | "unknown_not_exhaustive";

export type SmashBoxRolePlan = {
  planId: string;
  roleCount: number;
  usesMode: boolean;
  roles: readonly SmashBoxAbstractRole[];
  assignments: readonly SmashBoxFunctionRoleAssignment[];
  unassignedFunctionIds: readonly string[];
  score: {
    requiredFunctionsSatisfied: number;
    optionalFunctionsSatisfied: number;
    roleCountPenalty: number;
    modeUtility: number;
    manualReviewPenalty: number;
    totalScore: number;
  };
  notes: readonly string[];
};

export type SmashBoxFunctionRoleAssignment = {
  functionId: string;
  candidateId: string;
  chord: SmashBoxRoleChord;
  matchKind:
    | "role_capability_candidate"
    | "mode_bank_candidate"
    | "manual_review_required";
  notes: readonly string[];
};

export type SmashBoxRolePlannerDiagnostic = {
  severity: "info" | "warning" | "error";
  code: string;
  message: string;
  functionId?: string;
  roleId?: string;
};
