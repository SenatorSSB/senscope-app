import type { RawCoord, DirectionKey } from "@senscope/domain";

export type SemanticTargetRoleCapability = string;

export type SemanticTargetCandidateSet = {
  candidateSetId: string;
  label: string;
  inputSource: "LEFT_STICK";
  context: SemanticTargetContext;
  request: SemanticTargetRequest;
  candidates: readonly SemanticTargetCandidate[];
  provenance: SemanticTargetProvenance;
  validation: SemanticTargetValidation;
  notes: readonly string[];
};

export type SemanticTargetContext = {
  game: "SSBU";
  inputSource: "LEFT_STICK";
  situation: string;
  characterId?: string;
  actionFamily?: string;
};

export type SemanticTargetRequest = {
  requestId: string;
  label: string;
  kind:
    | "params_derived_function"
    | "scalar_threshold"
    | "manual_output_id_set"
    | "manual_raw_set"
    | "manual_hybrid_set";
};

export type SemanticTargetCandidate = {
  candidateId: string;
  directionKey?: DirectionKey;
  outputId?: string;
  rawCoord?: RawCoord;
  acceptableCapabilities: readonly SemanticTargetRoleCapability[];
  tags: readonly string[];
  notes: readonly string[];
};

export type SemanticTargetProvenance = {
  sourceKind:
    | "manual_evidence"
    | "resolved_lookup_map"
    | "params_derived_mapping"
    | "scalar_threshold"
    | "hybrid";
  sourceIds: readonly string[];
  generatedFromDatasetId?: string;
  description: string;
};

export type SemanticTargetValidation = {
  status:
    | "authoritative_generated"
    | "authoritative_params_interpretation"
    | "validated_against_workbook_map"
    | "validated_against_lookup"
    | "validated_by_manual_test"
    | "validated_by_fixture"
    | "hybrid_validated"
    | "params_derived_unvalidated"
    | "manual_evidence"
    | "experimental";
  represents:
    | "eligibility"
    | "priority_resolution"
    | "final_outcome"
    | "candidate_seed";
};

export type TargetGeneratorDiagnosticCode =
  | "unsupported_input_source"
  | "missing_acceptable_capabilities"
  | "invalid_scalar_predicate"
  | "metric_not_found"
  | "output_without_metric"
  | "no_scalar_candidates"
  | "dataset_output_iteration_unavailable"
  | "unsupported_action_family"
  | "resolver_without_rules"
  | "invalid_rule_order"
  | "duplicate_priority"
  | "unsupported_predicate"
  | "no_params_resolver_candidates"
  | "fixture_id_missing"
  | "fixture_version_invalid"
  | "duplicate_situation_id"
  | "duplicate_bundle_id"
  | "bundle_missing_situation"
  | "duplicate_resolver_id"
  | "resolver_missing_situation"
  | "duplicate_rule_id"
  | "duplicate_rule_priority"
  | "duplicate_evidence_id"
  | "missing_evidence_ref"
  | "missing_validation"
  | "stored_outcome_any_not_allowed"
  | "empty_output_id_set"
  | "invalid_raw_coord"
  | "invalid_raw_rect"
  | "raw_rect_too_large"
  | "missing_raw_lookup"
  | "unsupported_source_kind"
  | "no_output_id_membership";

export type TargetGeneratorDiagnostic = {
  severity: "info" | "warning" | "error";
  code: TargetGeneratorDiagnosticCode;
  message: string;
  candidateSetId?: string;
  candidateId?: string;
};

export type SemanticTargetRealizationDiagnostic = TargetGeneratorDiagnostic;
