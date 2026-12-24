import type { IndexedDataset } from "@senscope/dataset";
import type { SmashBoxParameterSet } from "@senscope/controller-targets";
import type {
  SmashBoxRestrictedSearchPolicy,
  SmashBoxRolePlanBinding,
  SmashBoxRolePlanRestrictedBridgePolicy
} from "@senscope/realization-solvers";
import {
  fixtureEntryToManualParamsResolver,
  generateManualParamsResolverCandidateSet,
  type ManualParamsResolverFixture,
  type SemanticTargetCandidateSet
} from "@senscope/target-generators";
import { manualSpecialResolverFixtureSeed } from "./manualSpecialResolverFixtureSeed";
import {
  manualSpecialResolverScenarios,
  type ManualSpecialResolverScenario
} from "./manualSpecialResolverScenarios";
import { semanticCandidateSetsToSmashBoxDesiredFunctions } from "./semanticTargetCandidateAdapter";
import {
  runSemanticTargetRealizationPipeline,
  type SemanticTargetRealizationPipelineResult
} from "./semanticTargetRealizationPipeline";
import type {
  RealizationAppDiagnosticCode,
  SemanticTargetRealizationDiagnostic
} from "./semanticTargetCandidateSets";

export type TargetGeneratorRealizationWorkflowInput = {
  dataset: IndexedDataset;
  fixture?: ManualParamsResolverFixture;
  scenarioId?: string;
  candidateSet?: SemanticTargetCandidateSet;
  realization?: {
    baseParameterSet: SmashBoxParameterSet;
    bindings: readonly SmashBoxRolePlanBinding[];
    searchPolicy: SmashBoxRestrictedSearchPolicy;
    bridgePolicy?: SmashBoxRolePlanRestrictedBridgePolicy;
  };
};

export type TargetGeneratorRealizationWorkflowResult = {
  workflowId: string;
  selectedScenarioId: string;
  selectedCandidateSet?: SemanticTargetCandidateSet;
  candidateSetSummary: {
    candidateSetId?: string;
    label?: string;
    candidateCount: number;
    sampleOutputIds: readonly string[];
  };
  adaptedTargetCount: number;
  realizationConfigProvided: boolean;
  bridgeRan: boolean;
  pipelineResult?: SemanticTargetRealizationPipelineResult;
  diagnostics: readonly SemanticTargetRealizationDiagnostic[];
  diagnosticGroups: readonly TargetGeneratorRealizationDiagnosticGroup[];
};

export type TargetGeneratorRealizationDiagnosticGroup = {
  source: "package" | "app";
  severity: SemanticTargetRealizationDiagnostic["severity"];
  code: string;
  count: number;
};

const defaultScenarioId = "standing-side-b-weak";

export function runTargetGeneratorRealizationWorkflow(
  input: TargetGeneratorRealizationWorkflowInput
): TargetGeneratorRealizationWorkflowResult {
  const diagnostics: SemanticTargetRealizationDiagnostic[] = [];
  const fixture = input.fixture ?? manualSpecialResolverFixtureSeed;
  const selectedScenarioId = input.scenarioId ?? defaultScenarioId;
  const candidateSet =
    input.candidateSet ??
    generateSelectedCandidateSet({
      dataset: input.dataset,
      fixture,
      scenarioId: selectedScenarioId,
      diagnostics
    });
  const candidateSets = candidateSet === undefined ? [] : [candidateSet];
  const adapterResult = semanticCandidateSetsToSmashBoxDesiredFunctions(candidateSets);
  diagnostics.push(...adapterResult.diagnostics);

  const pipelineResult =
    input.realization === undefined || candidateSet === undefined
      ? undefined
      : runSemanticTargetRealizationPipeline({
          candidateSets,
          rolePlanner: {
            buttonBudget: {
              kind: "minimize_count",
              maxCount: 1,
              includeModeAsButton: true
            },
            modePolicy: {
              kind: "disallow_mode"
            },
            rolePolicy: {
              allowedCapabilities: ["xy_multitilt"]
            },
            searchPolicy: {
              maxRoleCount: 1,
              maxFunctions: 4,
              maxPlans: 4,
              maxAssignmentBranches: 1000
            }
          },
          bridge: {
            baseParameterSet: input.realization.baseParameterSet,
            bindings: input.realization.bindings,
            searchPolicy: input.realization.searchPolicy,
            ...(input.realization.bridgePolicy === undefined
              ? {}
              : { bridgePolicy: input.realization.bridgePolicy })
          },
          dataset: input.dataset
        });

  if (input.realization === undefined) {
    diagnostics.push({
      severity: "info",
      code: "realization_config_not_provided",
      message:
        "No realization config was provided; target-generator realization workflow stopped after candidate-set adaptation."
    });
  } else if (candidateSet === undefined) {
    diagnostics.push({
      severity: "info",
      code: "bridge_not_run",
      message:
        "The realization pipeline was not run because no candidate set was selected."
    });
  } else if (pipelineResult !== undefined) {
    diagnostics.push(...pipelineResult.diagnostics);
  }

  return {
    workflowId: "target-generator-realization:selected-special-scenario",
    selectedScenarioId,
    ...(candidateSet === undefined ? {} : { selectedCandidateSet: candidateSet }),
    candidateSetSummary: {
      ...(candidateSet === undefined
        ? {}
        : {
            candidateSetId: candidateSet.candidateSetId,
            label: candidateSet.label
          }),
      candidateCount: candidateSet?.candidates.length ?? 0,
      sampleOutputIds:
        candidateSet?.candidates
          .flatMap((candidate) =>
            candidate.outputId === undefined ? [] : [candidate.outputId]
          )
          .slice(0, 3) ?? []
    },
    adaptedTargetCount: adapterResult.desiredFunctions.length,
    realizationConfigProvided: input.realization !== undefined,
    bridgeRan: pipelineResult?.bridgeResult !== undefined,
    ...(pipelineResult === undefined ? {} : { pipelineResult }),
    diagnostics,
    diagnosticGroups: groupDiagnostics(diagnostics)
  };
}

function generateSelectedCandidateSet(args: {
  dataset: IndexedDataset;
  fixture: ManualParamsResolverFixture;
  scenarioId: string;
  diagnostics: SemanticTargetRealizationDiagnostic[];
}): SemanticTargetCandidateSet | undefined {
  const scenario = scenarioById(args.scenarioId);
  if (scenario === undefined) {
    args.diagnostics.push({
      severity: "error",
      code: "scenario_resolver_not_found",
      message: `Target-generator realization workflow references missing scenario ${args.scenarioId}.`
    });
    return undefined;
  }

  const entry = args.fixture.resolvers.find(
    (resolver) => resolver.situation === scenario.situation
  );
  if (entry === undefined) {
    args.diagnostics.push({
      severity: "error",
      code: "scenario_resolver_not_found",
      message: `Scenario ${scenario.scenarioId} references missing situation ${scenario.situation}.`
    });
    return undefined;
  }

  const conversion = fixtureEntryToManualParamsResolver({
    fixture: args.fixture,
    entry
  });
  args.diagnostics.push(...conversion.diagnostics);

  if (conversion.resolver === undefined) {
    return undefined;
  }

  const generation = generateManualParamsResolverCandidateSet(args.dataset, {
    requestId: scenario.scenarioId,
    label: scenario.label,
    resolver: conversion.resolver,
    outcomeRequest: scenario.request,
    acceptableCapabilities: ["xy_multitilt"],
    candidateSetId: `target-generator-realization:${scenario.scenarioId}`,
    tags: ["target-generator-realization"],
    notes: [...scenario.notes]
  });
  args.diagnostics.push(...generation.diagnostics);

  return generation.candidateSet;
}

function scenarioById(
  scenarioId: string
): ManualSpecialResolverScenario | undefined {
  return manualSpecialResolverScenarios.find(
    (scenario) => scenario.scenarioId === scenarioId
  );
}

function groupDiagnostics(
  diagnostics: readonly SemanticTargetRealizationDiagnostic[]
): readonly TargetGeneratorRealizationDiagnosticGroup[] {
  const groups = new Map<string, TargetGeneratorRealizationDiagnosticGroup>();

  for (const diagnostic of diagnostics) {
    const source = appDiagnosticCodes.has(
      diagnostic.code as RealizationAppDiagnosticCode
    )
      ? "app"
      : "package";
    const key = `${source}:${diagnostic.severity}:${diagnostic.code}`;
    const existing = groups.get(key);

    if (existing === undefined) {
      groups.set(key, {
        source,
        severity: diagnostic.severity,
        code: diagnostic.code,
        count: 1
      });
    } else {
      groups.set(key, {
        ...existing,
        count: existing.count + 1
      });
    }
  }

  return Array.from(groups.values()).sort((left, right) => {
    if (left.source !== right.source) {
      return left.source.localeCompare(right.source);
    }
    if (left.severity !== right.severity) {
      return severityRank(left.severity) - severityRank(right.severity);
    }
    return left.code.localeCompare(right.code);
  });
}

const appDiagnosticCodes = new Set<RealizationAppDiagnosticCode>([
  "candidate_set_empty",
  "candidate_without_target",
  "candidate_without_capabilities",
  "realization_config_not_provided",
  "scenario_resolver_not_found",
  "no_role_plan_found",
  "bridge_not_run"
]);

function severityRank(
  severity: SemanticTargetRealizationDiagnostic["severity"]
): number {
  switch (severity) {
    case "error":
      return 0;
    case "warning":
      return 1;
    case "info":
      return 2;
  }
}
