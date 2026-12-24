import type { RawCoord } from "@senscope/domain";
import type {
  SmashBoxBankId,
  SmashBoxEvaluationInput,
  SmashBoxParameterSet
} from "@senscope/controller-targets";

export type SmashBoxRestrictedRealizationProblem = {
  problemId: string;
  baseParameterSet: SmashBoxParameterSet;
  freeFields: readonly SmashBoxFreeField[];
  evaluations: readonly SmashBoxRestrictedEvaluationRequirement[];
  searchPolicy: SmashBoxRestrictedSearchPolicy;
  targetMatcher?: SmashBoxRestrictedTargetMatcher;
};

export type { SmashBoxBankId };

export type SmashBoxFreeField = {
  fieldId: string;
  bank: SmashBoxBankId;
  path: SmashBoxParameterFieldPath;
  valueDomain?: SmashBoxUint8Domain;
};

export type SmashBoxParameterFieldPath =
  | "xCenter"
  | "yCenter"
  | "left"
  | "right"
  | "up"
  | "down"
  | "xModifiers.x1"
  | "xModifiers.x2"
  | "xModifiers.x3"
  | "yModifiers.y1Up"
  | "yModifiers.y1Down"
  | "yModifiers.y2Up"
  | "yModifiers.y2Down"
  | "yModifiers.y3Up"
  | "yModifiers.y3Down"
  | "tiltModifiers.tilt1.x"
  | "tiltModifiers.tilt1.yUp"
  | "tiltModifiers.tilt1.yDown"
  | "tiltModifiers.tilt2.x"
  | "tiltModifiers.tilt2.yUp"
  | "tiltModifiers.tilt2.yDown"
  | "tiltModifiers.tilt3.x"
  | "tiltModifiers.tilt3.yUp"
  | "tiltModifiers.tilt3.yDown";

export type SmashBoxUint8Domain = {
  min?: number;
  max?: number;
  values?: readonly number[];
};

export type SmashBoxRestrictedEvaluationRequirement = {
  requirementId: string;
  label: string;
  input: SmashBoxEvaluationInput;
  target: SmashBoxRestrictedTarget;
  required: boolean;
};

export type SmashBoxRestrictedTarget =
  | {
      kind: "raw";
      rawCoord: RawCoord;
    }
  | {
      kind: "output_id";
      outputId: string;
    }
  | {
      kind: "custom";
      matcherId: string;
    };

export type SmashBoxRestrictedMatchContext = {
  requirementId: string;
  target: SmashBoxRestrictedTarget;
  rawCoord: RawCoord;
};

export type SmashBoxRestrictedMatchKind =
  | "exact_raw"
  | "same_output_id"
  | "custom_match"
  | "custom_miss"
  | "lookup_unavailable"
  | "unsupported_target";

export type SmashBoxRestrictedMatchResult = {
  matched: boolean;
  matchKind: SmashBoxRestrictedMatchKind;
  notes: readonly string[];
  outputId?: string;
};

export type SmashBoxRestrictedTargetMatcher = (
  context: SmashBoxRestrictedMatchContext
) => SmashBoxRestrictedMatchResult;

export type SmashBoxRestrictedRequirementEvaluation = {
  requirementId: string;
  rawCoord: RawCoord;
  matched: boolean;
  matchKind: SmashBoxRestrictedMatchKind;
  outputId?: string;
  notes: readonly string[];
};

export type SmashBoxRestrictedSearchPolicy = {
  maxFreeFields: number;
  maxEvaluations: number;
  maxCandidates: number;
  stopAfterFirstExact: boolean;
  maxReturnedCandidates?: number;
};

export type SmashBoxRestrictedRealizationResult = {
  problemId: string;
  feasibility: SmashBoxRestrictedRealizationFeasibility;
  candidates: readonly SmashBoxRestrictedRealizationCandidate[];
  diagnostics: readonly SmashBoxRestrictedRealizationDiagnostic[];
  searchStats: SmashBoxRestrictedSearchStats;
};

export type SmashBoxRestrictedRealizationFeasibility =
  | "exact"
  | "partial"
  | "infeasible"
  | "unknown_not_exhaustive";

export type SmashBoxRestrictedRealizationCandidate = {
  candidateId: string;
  assignedValues: readonly {
    fieldId: string;
    value: number;
  }[];
  satisfiedRequired: number;
  satisfiedOptional: number;
  failedRequired: readonly string[];
  evaluated: readonly SmashBoxRestrictedRequirementEvaluation[];
  score: number;
};

export type SmashBoxRestrictedSearchStats = {
  freeFieldCount: number;
  candidateCountEvaluated: number;
  candidateCountTotal?: number;
  stoppedEarly: boolean;
};

export type SmashBoxRestrictedRealizationDiagnostic = {
  severity: "info" | "warning" | "error";
  code: string;
  message: string;
  fieldId?: string;
  requirementId?: string;
};
