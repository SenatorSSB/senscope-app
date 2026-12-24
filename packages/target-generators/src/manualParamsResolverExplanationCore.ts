import type { IndexedDataset } from "@senscope/dataset";
import type { ScalarMetricId } from "@senscope/domain";
import type {
  ManualParamsFunctionResolver,
  ManualParamsFunctionRule,
  ManualParamsRulePredicate,
  ParamsDerivedValidation,
  ParamsEvidenceRef,
  SpecialFunctionOutcome
} from "./manualParamsResolverCandidateGenerator.js";

export type ManualParamsResolverExplanationReasonCode =
  | "rule_matched"
  | "rule_not_matched"
  | "no_rule_matched"
  | "output_id_matched"
  | "output_id_not_matched"
  | "dataset_not_provided"
  | "metric_value_missing"
  | "metric_value_matched"
  | "metric_value_out_of_range"
  | "compound_matched"
  | "compound_not_matched";

export type ManualParamsResolverPredicateTrace =
  | {
      kind: "output_id_set";
      matched: boolean;
      reasonCode: "output_id_matched" | "output_id_not_matched";
      outputIdCount: number;
    }
  | {
      kind: "effective_metric_range";
      matched: boolean;
      reasonCode:
        | "dataset_not_provided"
        | "metric_value_missing"
        | "metric_value_matched"
        | "metric_value_out_of_range";
      metricId: string;
      value?: number;
    }
  | {
      kind: "compound";
      matched: boolean;
      reasonCode: "compound_matched" | "compound_not_matched";
      op: "AND" | "OR";
      childTraces: readonly ManualParamsResolverPredicateTrace[];
    };

export type ManualParamsResolverRuleTrace = {
  ruleId: string;
  label: string;
  priority: number;
  represents: ManualParamsFunctionRule["represents"];
  matched: boolean;
  reasonCode: "rule_matched" | "rule_not_matched";
  predicateTrace: ManualParamsResolverPredicateTrace;
};

export type ManualParamsResolverMatchedRuleSummary = {
  ruleId: string;
  label: string;
  priority: number;
  represents: ManualParamsFunctionRule["represents"];
  outcome: SpecialFunctionOutcome;
};

export type ManualParamsResolverExplanationCore = {
  outputId: string;
  situation: string;
  resolvedOutcome?: SpecialFunctionOutcome;
  matchedRule?: ManualParamsResolverMatchedRuleSummary;
  ruleTraces: readonly ManualParamsResolverRuleTrace[];
  evidenceRefs: readonly string[];
  validation: ParamsDerivedValidation;
  reasonCode: "rule_matched" | "no_rule_matched";
};

export function explainManualParamsResolverOutputCore(args: {
  resolver: ManualParamsFunctionResolver;
  outputId: string;
  dataset?: IndexedDataset;
}): ManualParamsResolverExplanationCore {
  const ruleTraces: ManualParamsResolverRuleTrace[] = [];
  let matchedRule: ManualParamsFunctionRule | undefined;

  for (const rule of sortRules(args.resolver.rules)) {
    const predicateTrace = evaluatePredicate({
      predicate: rule.predicate,
      outputId: args.outputId,
      dataset: args.dataset
    });
    const ruleTrace: ManualParamsResolverRuleTrace = {
      ruleId: rule.ruleId,
      label: rule.label,
      priority: rule.priority,
      represents: rule.represents,
      matched: predicateTrace.matched,
      reasonCode: predicateTrace.matched ? "rule_matched" : "rule_not_matched",
      predicateTrace
    };
    ruleTraces.push(ruleTrace);

    if (predicateTrace.matched) {
      matchedRule = rule;
      break;
    }
  }

  const evidenceRefs = collectEvidenceRefs(
    matchedRule?.evidence ?? args.resolver.evidence
  );

  if (matchedRule === undefined) {
    return {
      outputId: args.outputId,
      situation: args.resolver.situation,
      ruleTraces,
      evidenceRefs,
      validation: cloneValidation(args.resolver.validation),
      reasonCode: "no_rule_matched"
    };
  }

  return {
    outputId: args.outputId,
    situation: args.resolver.situation,
    resolvedOutcome: { ...matchedRule.outcome },
    matchedRule: {
      ruleId: matchedRule.ruleId,
      label: matchedRule.label,
      priority: matchedRule.priority,
      represents: matchedRule.represents,
      outcome: { ...matchedRule.outcome }
    },
    ruleTraces,
    evidenceRefs,
    validation: cloneValidation(args.resolver.validation),
    reasonCode: "rule_matched"
  };
}

function evaluatePredicate(args: {
  predicate: ManualParamsRulePredicate;
  outputId: string;
  dataset: IndexedDataset | undefined;
}): ManualParamsResolverPredicateTrace {
  switch (args.predicate.kind) {
    case "output_id_set": {
      const matched = args.predicate.outputIds.includes(args.outputId);
      return {
        kind: "output_id_set",
        matched,
        reasonCode: matched ? "output_id_matched" : "output_id_not_matched",
        outputIdCount: args.predicate.outputIds.length
      };
    }
    case "effective_metric_range": {
      if (args.dataset === undefined) {
        return {
          kind: "effective_metric_range",
          matched: false,
          reasonCode: "dataset_not_provided",
          metricId: args.predicate.metricId
        };
      }

      const metric = args.dataset.getScalarMetric(
        args.outputId,
        args.predicate.metricId as ScalarMetricId
      );
      const value = metric?.value;
      if (typeof value !== "number" || !Number.isFinite(value)) {
        return {
          kind: "effective_metric_range",
          matched: false,
          reasonCode: "metric_value_missing",
          metricId: args.predicate.metricId
        };
      }

      const matched = metricValueMatchesRange(value, args.predicate);
      return {
        kind: "effective_metric_range",
        matched,
        reasonCode: matched ? "metric_value_matched" : "metric_value_out_of_range",
        metricId: args.predicate.metricId,
        value
      };
    }
    case "compound": {
      const childTraces: ManualParamsResolverPredicateTrace[] = [];
      if (args.predicate.op === "AND") {
        for (const predicate of args.predicate.predicates) {
          const childTrace = evaluatePredicate({ ...args, predicate });
          childTraces.push(childTrace);
          if (!childTrace.matched) {
            return {
              kind: "compound",
              matched: false,
              reasonCode: "compound_not_matched",
              op: args.predicate.op,
              childTraces
            };
          }
        }

        return {
          kind: "compound",
          matched: true,
          reasonCode: "compound_matched",
          op: args.predicate.op,
          childTraces
        };
      }

      for (const predicate of args.predicate.predicates) {
        const childTrace = evaluatePredicate({ ...args, predicate });
        childTraces.push(childTrace);
        if (childTrace.matched) {
          return {
            kind: "compound",
            matched: true,
            reasonCode: "compound_matched",
            op: args.predicate.op,
            childTraces
          };
        }
      }

      return {
        kind: "compound",
        matched: false,
        reasonCode: "compound_not_matched",
        op: args.predicate.op,
        childTraces
      };
    }
  }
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

function metricValueMatchesRange(
  value: number,
  predicate: Extract<ManualParamsRulePredicate, { kind: "effective_metric_range" }>
): boolean {
  if (predicate.min !== undefined) {
    if (predicate.includeMin === false ? value <= predicate.min : value < predicate.min) {
      return false;
    }
  }

  if (predicate.max !== undefined) {
    if (predicate.includeMax === false ? value >= predicate.max : value > predicate.max) {
      return false;
    }
  }

  return true;
}

function collectEvidenceRefs(evidence: readonly ParamsEvidenceRef[]): readonly string[] {
  return evidence.map(evidenceRefId);
}

function evidenceRefId(evidence: ParamsEvidenceRef): string {
  switch (evidence.kind) {
    case "manual_in_game_test":
      return evidence.testId;
    case "workbook_cell_region":
      return evidence.label ?? `${evidence.workbookPath}:${evidence.sheetName}`;
    case "derived_formula":
      return evidence.formulaId;
    case "compiled_fixture":
      return evidence.fixtureId;
  }
}

function cloneValidation(
  validation: ParamsDerivedValidation
): ParamsDerivedValidation {
  return {
    ...validation,
    notes: [...validation.notes]
  };
}
