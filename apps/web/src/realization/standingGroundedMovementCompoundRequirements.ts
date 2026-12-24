import type { IndexedDataset } from "@senscope/dataset";
import {
  evaluateStandingGroundedMovementOutcomeRequirement,
  isStandingGroundedMovementRequirement,
  type StandingGroundedMovementOutcomeRequirement,
  type StandingGroundedMovementOutcomeRequirementDiagnostic,
  type StandingGroundedMovementOutcomeRequirementEvaluation
} from "./standingGroundedMovementOutcomeRequirements";

export type StandingGroundedMovementCompoundRequirement = {
  kind: "standing_grounded_movement_compound_outcome_membership";
  requirement_id: string;
  label: string;
  description: string;
  operator: "ALL";
  requirements: readonly StandingGroundedMovementOutcomeRequirement[];
};

export type StandingGroundedMovementCompoundRequirementDiagnostic = {
  severity: "error";
  code:
    | "compound_requirement_empty"
    | StandingGroundedMovementOutcomeRequirementDiagnostic["code"];
  message: string;
};

export type StandingGroundedMovementCompoundChildEvaluation = {
  requirement: StandingGroundedMovementOutcomeRequirement;
  evaluation: StandingGroundedMovementOutcomeRequirementEvaluation;
};

export type StandingGroundedMovementCompoundRequirementEvaluation = {
  satisfied: boolean;
  evaluatedRequirementCount: number;
  satisfiedRequirementCount: number;
  failedRequirementCount: number;
  diagnostics: readonly StandingGroundedMovementCompoundRequirementDiagnostic[];
  childEvaluations: readonly StandingGroundedMovementCompoundChildEvaluation[];
};

export function evaluateStandingGroundedMovementCompoundRequirement(args: {
  dataset: IndexedDataset;
  requirement: StandingGroundedMovementCompoundRequirement;
  outputId: string | undefined;
}): StandingGroundedMovementCompoundRequirementEvaluation {
  if (args.requirement.requirements.length === 0) {
    return {
      satisfied: false,
      evaluatedRequirementCount: 0,
      satisfiedRequirementCount: 0,
      failedRequirementCount: 1,
      diagnostics: [
        {
          severity: "error",
          code: "compound_requirement_empty",
          message:
            `Compound movement requirement ${args.requirement.requirement_id} must define at least one child movement requirement.`
        }
      ],
      childEvaluations: []
    };
  }

  const childEvaluations: StandingGroundedMovementCompoundChildEvaluation[] = [];
  const diagnostics: StandingGroundedMovementCompoundRequirementDiagnostic[] = [];
  let satisfiedRequirementCount = 0;

  for (const childRequirement of args.requirement.requirements) {
    const evaluation = evaluateStandingGroundedMovementOutcomeRequirement({
      dataset: args.dataset,
      requirement: childRequirement,
      outputId: args.outputId
    });
    childEvaluations.push({
      requirement: childRequirement,
      evaluation
    });

    if (evaluation.satisfied) {
      satisfiedRequirementCount += 1;
      continue;
    }

    diagnostics.push(
      ...evaluation.diagnostics.map((diagnostic) => ({
        severity: diagnostic.severity,
        code: diagnostic.code,
        message: diagnostic.message
      }))
    );
  }

  const evaluatedRequirementCount = childEvaluations.length;
  const failedRequirementCount = evaluatedRequirementCount - satisfiedRequirementCount;

  return {
    satisfied: failedRequirementCount === 0,
    evaluatedRequirementCount,
    satisfiedRequirementCount,
    failedRequirementCount,
    diagnostics,
    childEvaluations
  };
}

export function isStandingGroundedMovementCompoundRequirement(
  value: unknown
): value is StandingGroundedMovementCompoundRequirement {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Partial<StandingGroundedMovementCompoundRequirement>;
  return (
    candidate.kind === "standing_grounded_movement_compound_outcome_membership" &&
    typeof candidate.requirement_id === "string" &&
    candidate.requirement_id.length > 0 &&
    typeof candidate.label === "string" &&
    candidate.label.length > 0 &&
    typeof candidate.description === "string" &&
    candidate.description.length > 0 &&
    candidate.operator === "ALL" &&
    Array.isArray(candidate.requirements) &&
    candidate.requirements.every((requirement) =>
      isStandingGroundedMovementRequirement(requirement)
    )
  );
}
