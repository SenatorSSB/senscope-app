import type { ManualParamsResolverPredicateTrace } from "@senscope/target-generators";
import { explainManualParamsResolverOutputCore } from "@senscope/target-generators";
import type { IndexedDataset } from "@senscope/dataset";
import type {
  ManualParamsFunctionResolver,
  ManualParamsRulePredicate,
  ParamsDerivedValidation,
  SpecialFunctionOutcome
} from "./manualParamsResolverCandidateGenerator";

export type ParamsResolverExplanation = {
  outputId: string;
  situation: string;
  resolvedOutcome?: SpecialFunctionOutcome;
  matchedRule?: {
    ruleId: string;
    label: string;
    priority: number;
    predicateSummary: string;
    represents: string;
  };
  evidenceRefs: readonly string[];
  validation: ParamsDerivedValidation;
  notes: readonly string[];
};

export function explainManualParamsResolverOutput(args: {
  resolver: ManualParamsFunctionResolver;
  outputId: string;
  dataset?: IndexedDataset;
}): ParamsResolverExplanation {
  const core = explainManualParamsResolverOutputCore(args);
  const matchedRule =
    core.matchedRule === undefined
      ? undefined
      : args.resolver.rules.find((rule) => rule.ruleId === core.matchedRule?.ruleId);
  const evaluationNotes = core.ruleTraces.flatMap((ruleTrace) =>
    traceNotes(ruleTrace.predicateTrace, args.outputId)
  );

  if (core.matchedRule === undefined || matchedRule === undefined) {
    return {
      outputId: core.outputId,
      situation: core.situation,
      evidenceRefs: core.evidenceRefs,
      validation: core.validation,
      notes: [
        `No manual params resolver rule matched ${core.outputId}.`,
        ...evaluationNotes,
        ...args.resolver.notes
      ]
    };
  }

  return {
    outputId: core.outputId,
    situation: core.situation,
    resolvedOutcome: core.resolvedOutcome!,
    matchedRule: {
      ruleId: core.matchedRule.ruleId,
      label: core.matchedRule.label,
      priority: core.matchedRule.priority,
      predicateSummary: summarizeManualParamsRulePredicate(matchedRule.predicate),
      represents: core.matchedRule.represents
    },
    evidenceRefs: core.evidenceRefs,
    validation: core.validation,
    notes: [...matchedRule.notes, ...evaluationNotes, ...args.resolver.notes]
  };
}

export function summarizeManualParamsRulePredicate(
  predicate: ManualParamsRulePredicate
): string {
  switch (predicate.kind) {
    case "output_id_set":
      if (predicate.outputIds.length === 1) {
        return `output_id in [${predicate.outputIds[0]}]`;
      }
      return `output_id in set of ${predicate.outputIds.length} values`;
    case "effective_metric_range":
      return summarizeMetricRange(predicate);
    case "compound":
      return `${predicate.op}(${predicate.predicates
        .map(summarizeManualParamsRulePredicate)
        .join(", ")})`;
  }
}

function traceNotes(
  trace: ManualParamsResolverPredicateTrace,
  outputId: string
): readonly string[] {
  switch (trace.kind) {
    case "output_id_set":
      return [];
    case "effective_metric_range":
      if (trace.reasonCode === "dataset_not_provided") {
        return [
          `Metric predicate ${trace.metricId} was not evaluated because no dataset was provided.`
        ];
      }
      if (trace.reasonCode === "metric_value_missing") {
        return [
          `Metric predicate ${trace.metricId} could not find a finite dataset value for ${outputId}.`
        ];
      }
      return [];
    case "compound":
      return trace.childTraces.flatMap((childTrace) => traceNotes(childTrace, outputId));
  }
}

function summarizeMetricRange(
  predicate: Extract<ManualParamsRulePredicate, { kind: "effective_metric_range" }>
): string {
  const lower =
    predicate.min === undefined
      ? "(-inf"
      : `${predicate.includeMin === false ? "(" : "["}${predicate.min}`;
  const upper =
    predicate.max === undefined
      ? "inf)"
      : `${predicate.max}${predicate.includeMax === false ? ")" : "]"}`;
  return `${predicate.metricId} in range ${lower}, ${upper}`;
}
