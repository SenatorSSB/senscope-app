import type { TargetGeneratorDiagnostic } from "@senscope/target-generators";

export type {
  SemanticTargetCandidate,
  SemanticTargetCandidateSet,
  SemanticTargetContext,
  SemanticTargetProvenance,
  SemanticTargetRequest,
  SemanticTargetRoleCapability,
  SemanticTargetValidation,
  TargetGeneratorDiagnostic,
  TargetGeneratorDiagnosticCode
} from "@senscope/target-generators";

export type RealizationAppDiagnosticCode =
  | "candidate_set_empty"
  | "candidate_without_target"
  | "candidate_without_capabilities"
  | "realization_config_not_provided"
  | "scenario_resolver_not_found"
  | "no_role_plan_found"
  | "bridge_not_run";

export type RealizationAppDiagnostic = {
  severity: "info" | "warning" | "error";
  code: RealizationAppDiagnosticCode;
  message: string;
  candidateSetId?: string;
  candidateId?: string;
};

export type SemanticTargetRealizationDiagnostic =
  | TargetGeneratorDiagnostic
  | RealizationAppDiagnostic;
