import type { IndexedDataset } from "@senscope/dataset";
import type { SmashBoxParameterSet } from "@senscope/controller-targets";
import {
  planSmashBoxRoles,
  type SmashBoxDesiredFunctionTarget,
  type SmashBoxRestrictedSearchPolicy,
  type SmashBoxRolePlan,
  type SmashBoxRolePlanBinding,
  type SmashBoxRolePlanRestrictedBridgePolicy,
  type SmashBoxRolePlanRestrictedBridgeResult,
  type SmashBoxRolePlannerButtonBudget,
  type SmashBoxRolePlannerModePolicy,
  type SmashBoxRolePlannerResult,
  type SmashBoxRolePlannerSearchPolicy,
  type SmashBoxRolePolicy
} from "@senscope/realization-solvers";
import {
  semanticCandidateSetsToSmashBoxDesiredFunctions
} from "./semanticTargetCandidateAdapter";
import type {
  SemanticTargetCandidateSet,
  SemanticTargetRealizationDiagnostic
} from "./semanticTargetCandidateSets";
import {
  realizeSmashBoxRolePlanRestrictedBridgeWithDatasetMatcher
} from "./datasetBackedRestrictedMatcher";

export type SemanticTargetRealizationPipelineInput = {
  candidateSets: readonly SemanticTargetCandidateSet[];
  rolePlanner: {
    buttonBudget: SmashBoxRolePlannerButtonBudget;
    modePolicy: SmashBoxRolePlannerModePolicy;
    rolePolicy: SmashBoxRolePolicy;
    searchPolicy?: SmashBoxRolePlannerSearchPolicy;
  };
  bridge: {
    baseParameterSet: SmashBoxParameterSet;
    bindings: readonly SmashBoxRolePlanBinding[];
    searchPolicy: SmashBoxRestrictedSearchPolicy;
    bridgePolicy?: SmashBoxRolePlanRestrictedBridgePolicy;
  };
  dataset: IndexedDataset;
};

export type SemanticTargetRealizationPipelineResult = {
  desiredFunctions: readonly SmashBoxDesiredFunctionTarget[];
  rolePlannerResult?: SmashBoxRolePlannerResult;
  selectedPlan?: SmashBoxRolePlan;
  bridgeResult?: SmashBoxRolePlanRestrictedBridgeResult;
  diagnostics: readonly SemanticTargetRealizationDiagnostic[];
};

export function runSemanticTargetRealizationPipeline(
  input: SemanticTargetRealizationPipelineInput
): SemanticTargetRealizationPipelineResult {
  const adapterResult = semanticCandidateSetsToSmashBoxDesiredFunctions(
    input.candidateSets
  );
  const diagnostics: SemanticTargetRealizationDiagnostic[] = [
    ...adapterResult.diagnostics
  ];

  if (adapterResult.desiredFunctions.length === 0) {
    return {
      desiredFunctions: adapterResult.desiredFunctions,
      diagnostics
    };
  }

  const rolePlannerResult = planSmashBoxRoles({
    problemId: "semantic-target-realization",
    desiredFunctions: adapterResult.desiredFunctions,
    buttonBudget: input.rolePlanner.buttonBudget,
    modePolicy: input.rolePlanner.modePolicy,
    rolePolicy: input.rolePlanner.rolePolicy,
    ...(input.rolePlanner.searchPolicy === undefined
      ? {}
      : { searchPolicy: input.rolePlanner.searchPolicy })
  });
  const selectedPlan = rolePlannerResult.plans[0];

  if (selectedPlan === undefined) {
    diagnostics.push(
      {
        severity: "warning",
        code: "no_role_plan_found",
        message: "No Smash Box role plan was found for the candidate sets."
      },
      {
        severity: "info",
        code: "bridge_not_run",
        message: "The role-plan restricted bridge was not run because no role plan was selected."
      }
    );

    return {
      desiredFunctions: adapterResult.desiredFunctions,
      rolePlannerResult,
      diagnostics
    };
  }

  const bridgeResult = realizeSmashBoxRolePlanRestrictedBridgeWithDatasetMatcher({
    dataset: input.dataset,
    problem: {
      problemId: "semantic-target-realization-bridge",
      baseParameterSet: input.bridge.baseParameterSet,
      desiredFunctions: adapterResult.desiredFunctions,
      rolePlan: selectedPlan,
      bindings: input.bridge.bindings,
      searchPolicy: input.bridge.searchPolicy,
      ...(input.bridge.bridgePolicy === undefined
        ? {}
        : { bridgePolicy: input.bridge.bridgePolicy })
    }
  });

  return {
    desiredFunctions: adapterResult.desiredFunctions,
    rolePlannerResult,
    selectedPlan,
    bridgeResult,
    diagnostics
  };
}
