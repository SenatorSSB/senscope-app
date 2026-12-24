import type { IndexedDataset } from "@senscope/dataset";
import type { ScalarMetricId } from "@senscope/domain";
import type {
  SemanticTargetCandidate,
  SemanticTargetCandidateSet,
  SemanticTargetContext,
  SemanticTargetRoleCapability,
  TargetGeneratorDiagnostic
} from "./semanticTargetCandidateSets.js";

export type SituationId = string;

export const CORE_SPECIAL_SITUATIONS = [
  "standing",
  "crouching",
  "airborne"
] as const;

export type SpecialDirection = "NEUTRAL" | "SIDE" | "UP" | "DOWN";

export type SpecialStrength = "WEAK" | "STRONG";

export type SpecialFunctionOutcome = {
  family: "SPECIAL";
  direction: SpecialDirection;
  strength?: SpecialStrength;
  availability?: "NORMAL" | "FALLBACK" | "UNKNOWN";
};

export type SpecialFunctionRequest = {
  family: "SPECIAL";
  direction: SpecialDirection;
  strength?: SpecialStrength | "ANY";
};

export type ManualParamsFunctionResolver = {
  resolverId: string;
  label: string;
  game: "SSBU";
  gameVersion?: string;
  inputSource: "LEFT_STICK";
  situation: SituationId;
  actionFamily: "SPECIAL";
  rules: readonly ManualParamsFunctionRule[];
  defaultOutcome?: SpecialFunctionOutcome | "NO_ACTION" | "UNRESOLVED";
  evidence: readonly ParamsEvidenceRef[];
  validation: ParamsDerivedValidation;
  notes: readonly string[];
};

export type ManualParamsFunctionRule = {
  ruleId: string;
  label: string;
  priority: number;
  predicate: ManualParamsRulePredicate;
  outcome: SpecialFunctionOutcome;
  represents: "eligibility" | "priority_resolution" | "final_outcome";
  evidence?: readonly ParamsEvidenceRef[];
  notes: readonly string[];
};

export type ManualParamsRulePredicate =
  | {
      kind: "output_id_set";
      outputIds: readonly string[];
    }
  | {
      kind: "effective_metric_range";
      metricId: string;
      min?: number;
      max?: number;
      includeMin?: boolean;
      includeMax?: boolean;
    }
  | {
      kind: "compound";
      op: "AND" | "OR";
      predicates: readonly ManualParamsRulePredicate[];
    };

export type ParamsEvidenceRef =
  | {
      kind: "workbook_cell_region";
      workbookPath: string;
      sheetName: string;
      cellRange?: string;
      label?: string;
      notes?: readonly string[];
    }
  | {
      kind: "manual_in_game_test";
      testId: string;
      observedOutcome: string;
      outputId?: string;
      context: SemanticTargetContext;
      notes?: readonly string[];
    }
  | {
      kind: "derived_formula";
      formulaId: string;
      description: string;
      notes?: readonly string[];
    }
  | {
      kind: "compiled_fixture";
      fixtureId: string;
      notes?: readonly string[];
    };

export type ParamsDerivedValidationStatus =
  | "params_derived_unvalidated"
  | "authoritative_params_interpretation"
  | "validated_against_workbook_map"
  | "validated_against_lookup"
  | "validated_by_manual_test"
  | "validated_by_fixture"
  | "hybrid_validated"
  | "manual_evidence"
  | "experimental";

export type ParamsDerivedValidation = {
  status: ParamsDerivedValidationStatus;
  represents:
    | "eligibility"
    | "priority_resolution"
    | "final_outcome"
    | "candidate_seed";
  scope: "single_output_id" | "output_id_set" | "full_resolver" | "unknown";
  notes: readonly string[];
};

export type ManualParamsResolverCandidateRequest = {
  requestId: string;
  label: string;
  resolver: ManualParamsFunctionResolver;
  outcomeRequest: SpecialFunctionRequest;
  acceptableCapabilities: readonly SemanticTargetRoleCapability[];
  candidateSetId?: string;
  tags?: readonly string[];
  notes?: readonly string[];
};

export type ManualParamsResolverCandidateGeneratorResult = {
  candidateSet?: SemanticTargetCandidateSet;
  diagnostics: readonly TargetGeneratorDiagnostic[];
  stats: {
    inspectedOutputs: number;
    matchedRuleOutputs: number;
    matchedOutcomeOutputs: number;
    skippedWithoutLookup: number;
    skippedWithoutMetric: number;
  };
};

type PredicateEvaluationStats = {
  skippedWithoutMetric: number;
};

export function specialOutcomeMatchesRequest(
  outcome: SpecialFunctionOutcome,
  request: SpecialFunctionRequest
): boolean {
  if (outcome.family !== "SPECIAL" || request.family !== "SPECIAL") {
    return false;
  }

  if (outcome.direction !== request.direction) {
    return false;
  }

  if (request.strength === undefined || request.strength === "ANY") {
    return true;
  }

  return outcome.strength === request.strength;
}

export function manualParamsRulePredicateMatches(
  dataset: IndexedDataset,
  outputId: string,
  predicate: ManualParamsRulePredicate,
  stats: PredicateEvaluationStats = { skippedWithoutMetric: 0 }
): boolean {
  switch (predicate.kind) {
    case "output_id_set":
      return predicate.outputIds.includes(outputId);
    case "effective_metric_range": {
      const metric = dataset.getScalarMetric(
        outputId,
        predicate.metricId as ScalarMetricId
      );
      const value = metric?.value;
      if (typeof value !== "number" || !Number.isFinite(value)) {
        stats.skippedWithoutMetric += 1;
        return false;
      }
      return metricValueMatchesRange(value, predicate);
    }
    case "compound":
      if (predicate.op === "AND") {
        return predicate.predicates.every((childPredicate) =>
          manualParamsRulePredicateMatches(dataset, outputId, childPredicate, stats)
        );
      }

      return predicate.predicates.some((childPredicate) =>
        manualParamsRulePredicateMatches(dataset, outputId, childPredicate, stats)
      );
  }
}

export function generateManualParamsResolverCandidateSet(
  dataset: IndexedDataset,
  request: ManualParamsResolverCandidateRequest
): ManualParamsResolverCandidateGeneratorResult {
  const diagnostics: TargetGeneratorDiagnostic[] = [];
  const stats = {
    inspectedOutputs: 0,
    matchedRuleOutputs: 0,
    matchedOutcomeOutputs: 0,
    skippedWithoutLookup: 0,
    skippedWithoutMetric: 0
  };

  validateRequest(request, diagnostics);

  if (diagnostics.some((diagnostic) => diagnostic.severity === "error")) {
    return { diagnostics, stats };
  }

  const outputIds = getDatasetOutputIds(dataset);
  if (outputIds === undefined) {
    diagnostics.push({
      severity: "error",
      code: "dataset_output_iteration_unavailable",
      message:
        "The dataset does not expose iterable effective outputs for manual params resolver generation."
    });
    return { diagnostics, stats };
  }

  const uniqueOutputIds = Array.from(new Set(outputIds));
  const uniqueOutputIdSet = new Set(uniqueOutputIds);
  stats.skippedWithoutLookup = countMissingReferencedOutputIds(
    request.resolver.rules,
    uniqueOutputIdSet
  );

  const sortedRules = sortRules(request.resolver.rules);
  const candidates: SemanticTargetCandidate[] = [];

  for (const outputId of uniqueOutputIds) {
    stats.inspectedOutputs += 1;
    const predicateStats = { skippedWithoutMetric: 0 };
    const matchedRule = sortedRules.find((rule) =>
      manualParamsRulePredicateMatches(
        dataset,
        outputId,
        rule.predicate,
        predicateStats
      )
    );
    stats.skippedWithoutMetric += predicateStats.skippedWithoutMetric;

    if (matchedRule !== undefined) {
      stats.matchedRuleOutputs += 1;
    }

    const outcome = matchedRule?.outcome ?? request.resolver.defaultOutcome;
    if (
      outcome === undefined ||
      outcome === "NO_ACTION" ||
      outcome === "UNRESOLVED" ||
      !specialOutcomeMatchesRequest(outcome, request.outcomeRequest)
    ) {
      continue;
    }

    stats.matchedOutcomeOutputs += 1;
    candidates.push(
      createCandidate(outputId, request, outcome, matchedRule?.ruleId)
    );
  }

  if (stats.skippedWithoutMetric > 0) {
    diagnostics.push({
      severity: "info",
      code: "output_without_metric",
      message: `${stats.skippedWithoutMetric} predicate evaluation(s) did not expose a required dataset metric.`
    });
  }

  if (candidates.length === 0) {
    diagnostics.push({
      severity: "warning",
      code: "no_params_resolver_candidates",
      message: `No manual params resolver candidates matched ${formatSpecialFunctionRequest(request.outcomeRequest)}.`
    });
    return { diagnostics, stats };
  }

  const candidateSet = createCandidateSet(request, dataset, candidates);
  return { candidateSet, diagnostics, stats };
}

function validateRequest(
  request: ManualParamsResolverCandidateRequest,
  diagnostics: TargetGeneratorDiagnostic[]
): void {
  const inputSource = request.resolver.inputSource as string;
  if (inputSource !== "LEFT_STICK") {
    diagnostics.push({
      severity: "error",
      code: "unsupported_input_source",
      message: `Manual params resolver ${request.resolver.resolverId} uses unsupported inputSource ${inputSource}.`
    });
  }

  const actionFamily = request.resolver.actionFamily as string;
  if (actionFamily !== "SPECIAL" || request.outcomeRequest.family !== "SPECIAL") {
    diagnostics.push({
      severity: "error",
      code: "unsupported_action_family",
      message: `Manual params resolver ${request.resolver.resolverId} only supports SPECIAL requests.`
    });
  }

  if (request.acceptableCapabilities.length === 0) {
    diagnostics.push({
      severity: "error",
      code: "missing_acceptable_capabilities",
      message: `Manual params resolver request ${request.requestId} must include at least one acceptable capability.`
    });
  }

  if (request.resolver.rules.length === 0) {
    diagnostics.push({
      severity: "error",
      code: "resolver_without_rules",
      message: `Manual params resolver ${request.resolver.resolverId} must include at least one rule.`
    });
  }

  const ruleIds = new Set<string>();
  for (const rule of request.resolver.rules) {
    if (ruleIds.has(rule.ruleId)) {
      diagnostics.push({
        severity: "error",
        code: "invalid_rule_order",
        message: `Manual params resolver ${request.resolver.resolverId} has duplicate ruleId ${rule.ruleId}.`
      });
    }
    ruleIds.add(rule.ruleId);
    if (!predicateIsSupported(rule.predicate)) {
      diagnostics.push({
        severity: "error",
        code: "unsupported_predicate",
        message: `Manual params resolver ${request.resolver.resolverId} rule ${rule.ruleId} has an unsupported predicate.`
      });
    }
  }

  if (!rulesAreSorted(request.resolver.rules)) {
    diagnostics.push({
      severity: "warning",
      code: "invalid_rule_order",
      message: `Manual params resolver ${request.resolver.resolverId} rules will be evaluated by priority, then ruleId.`
    });
  }

  const duplicatePriorities = findDuplicatePriorities(request.resolver.rules);
  for (const priority of duplicatePriorities) {
    diagnostics.push({
      severity: "warning",
      code: "duplicate_priority",
      message: `Manual params resolver ${request.resolver.resolverId} has duplicate priority ${priority}; ruleId is used as deterministic tie-break.`
    });
  }
}

function createCandidate(
  outputId: string,
  request: ManualParamsResolverCandidateRequest,
  outcome: SpecialFunctionOutcome,
  ruleId: string | undefined
): SemanticTargetCandidate {
  return {
    candidateId: `${request.requestId}::${outputId}`,
    outputId,
    acceptableCapabilities: [...request.acceptableCapabilities],
    tags: [
      "params-derived",
      "manual-resolver",
      `situation:${request.resolver.situation}`,
      "family:SPECIAL",
      ...(request.tags ?? [])
    ],
    notes: [
      `resolverId: ${request.resolver.resolverId}`,
      ...(ruleId === undefined ? [] : [`ruleId: ${ruleId}`]),
      `outcome: ${formatSpecialFunctionOutcome(outcome)}`,
      `validation: ${request.resolver.validation.status}`,
      `represents: ${request.resolver.validation.represents}`,
      ...evidenceSummaryNotes(request.resolver.evidence),
      ...(request.notes ?? [])
    ]
  };
}

function createCandidateSet(
  request: ManualParamsResolverCandidateRequest,
  dataset: IndexedDataset,
  candidates: readonly SemanticTargetCandidate[]
): SemanticTargetCandidateSet {
  return {
    candidateSetId: request.candidateSetId ?? request.requestId,
    label: request.label,
    inputSource: "LEFT_STICK",
    context: {
      game: "SSBU",
      inputSource: "LEFT_STICK",
      situation: request.resolver.situation,
      actionFamily: "SPECIAL"
    },
    request: {
      requestId: request.requestId,
      label: request.label,
      kind: "params_derived_function"
    },
    candidates,
    provenance: {
      sourceKind: "params_derived_mapping",
      sourceIds: [
        request.resolver.resolverId,
        ...request.resolver.evidence.map(evidenceId)
      ],
      ...(dataset.datasetId === undefined
        ? {}
        : { generatedFromDatasetId: dataset.datasetId }),
      description: `Generated from manual params-derived resolver ${request.resolver.resolverId}.`
    },
    validation: {
      status: request.resolver.validation.status,
      represents: request.resolver.validation.represents
    },
    notes: [
      ...request.resolver.notes,
      ...request.resolver.validation.notes.map(
        (note) => `validationNote: ${note}`
      ),
      ...(request.notes ?? [])
    ]
  };
}

function getDatasetOutputIds(dataset: IndexedDataset): readonly string[] | undefined {
  if (Array.isArray(dataset.effectiveOutputs)) {
    return dataset.effectiveOutputs.map((output) => output.output_id);
  }

  const effectiveOutputById = dataset.indexes?.effectiveOutputById;
  if (effectiveOutputById instanceof Map) {
    return Array.from(effectiveOutputById.keys());
  }

  return undefined;
}

function sortRules(
  rules: readonly ManualParamsFunctionRule[]
): readonly ManualParamsFunctionRule[] {
  return [...rules].sort((left, right) => {
    if (left.priority !== right.priority) {
      return left.priority - right.priority;
    }
    return left.ruleId.localeCompare(right.ruleId);
  });
}

function rulesAreSorted(rules: readonly ManualParamsFunctionRule[]): boolean {
  const sorted = sortRules(rules);
  return rules.every((rule, index) => rule === sorted[index]);
}

function findDuplicatePriorities(
  rules: readonly ManualParamsFunctionRule[]
): readonly number[] {
  const counts = new Map<number, number>();
  for (const rule of rules) {
    counts.set(rule.priority, (counts.get(rule.priority) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .filter(([, count]) => count > 1)
    .map(([priority]) => priority)
    .sort((left, right) => left - right);
}

function predicateIsSupported(predicate: ManualParamsRulePredicate): boolean {
  switch (predicate.kind) {
    case "output_id_set":
      return true;
    case "effective_metric_range":
      return predicate.min !== undefined || predicate.max !== undefined;
    case "compound":
      return (
        predicate.predicates.length > 0 &&
        predicate.predicates.every(predicateIsSupported)
      );
  }
}

function metricValueMatchesRange(
  value: number,
  predicate: Extract<
    ManualParamsRulePredicate,
    { kind: "effective_metric_range" }
  >
): boolean {
  if (predicate.min !== undefined) {
    const minMatches = predicate.includeMin
      ? value >= predicate.min
      : value > predicate.min;
    if (!minMatches) {
      return false;
    }
  }

  if (predicate.max !== undefined) {
    const maxMatches = predicate.includeMax
      ? value <= predicate.max
      : value < predicate.max;
    if (!maxMatches) {
      return false;
    }
  }

  return true;
}

function countMissingReferencedOutputIds(
  rules: readonly ManualParamsFunctionRule[],
  datasetOutputIds: ReadonlySet<string>
): number {
  const referencedOutputIds = new Set<string>();
  for (const rule of rules) {
    collectOutputIds(rule.predicate, referencedOutputIds);
  }

  return Array.from(referencedOutputIds).filter(
    (outputId) => !datasetOutputIds.has(outputId)
  ).length;
}

function collectOutputIds(
  predicate: ManualParamsRulePredicate,
  outputIds: Set<string>
): void {
  switch (predicate.kind) {
    case "output_id_set":
      for (const outputId of predicate.outputIds) {
        outputIds.add(outputId);
      }
      return;
    case "effective_metric_range":
      return;
    case "compound":
      for (const childPredicate of predicate.predicates) {
        collectOutputIds(childPredicate, outputIds);
      }
      return;
  }
}

function evidenceSummaryNotes(evidence: readonly ParamsEvidenceRef[]): readonly string[] {
  if (evidence.length === 0) {
    return ["evidence: none"];
  }

  return [`evidence: ${evidence.map(evidenceId).join(", ")}`];
}

function evidenceId(evidence: ParamsEvidenceRef): string {
  switch (evidence.kind) {
    case "workbook_cell_region":
      return [
        "workbook",
        evidence.workbookPath,
        evidence.sheetName,
        evidence.cellRange
      ]
        .filter((part) => part !== undefined && part.length > 0)
        .join(":");
    case "manual_in_game_test":
      return `manual_test:${evidence.testId}`;
    case "derived_formula":
      return `formula:${evidence.formulaId}`;
    case "compiled_fixture":
      return `fixture:${evidence.fixtureId}`;
  }
}

function formatSpecialFunctionOutcome(outcome: SpecialFunctionOutcome): string {
  return [
    outcome.family,
    outcome.direction,
    outcome.strength,
    outcome.availability
  ]
    .filter((part) => part !== undefined)
    .join("/");
}

function formatSpecialFunctionRequest(request: SpecialFunctionRequest): string {
  return [request.family, request.direction, request.strength]
    .filter((part) => part !== undefined)
    .join("/");
}
