import type { IndexedDataset } from "@senscope/dataset";
import type { SingleSlotHardConstraint } from "@senscope/domain";
import {
  evaluateMovementOutcomeMembershipForOutputId,
  getMovementSourceSpecifier,
  type MovementOutcomeMembershipEvaluationStatus
} from "./movementOutcomeMemberships";

export type MovementOutcomeRequirement = {
  kind: "standing_grounded_movement_outcome_membership";
  requirement_id: string;
  label: string;
  registry_id: string;
  source_outcome_label: string;
  operator: "IN" | "NOT_IN";
};

export type MovementOutcomeRequirementDiagnostic = {
  severity: "error";
  code:
    | "output_id_missing"
    | "output_unknown"
    | "source_missing"
    | "membership_missing"
    | "in_requirement_not_satisfied"
    | "not_in_requirement_not_satisfied";
  message: string;
};

export type MovementOutcomeRequirementEvaluation = {
  satisfied: boolean;
  status: MovementOutcomeMembershipEvaluationStatus | "output_id_missing";
  diagnostics: readonly MovementOutcomeRequirementDiagnostic[];
};

export function evaluateMovementOutcomeRequirement(args: {
  dataset: IndexedDataset;
  requirement: MovementOutcomeRequirement;
  outputId: string | undefined;
}): MovementOutcomeRequirementEvaluation {
  if (args.outputId === undefined) {
    return {
      satisfied: false,
      status: "output_id_missing",
      diagnostics: [
        {
          severity: "error",
          code: "output_id_missing",
          message:
            `Movement requirement ${args.requirement.requirement_id} requires a candidate output_id before membership evaluation.`
        }
      ]
    };
  }

  const membershipEvaluation = evaluateMovementOutcomeMembershipForOutputId({
    dataset: args.dataset,
    registryId: args.requirement.registry_id,
    sourceOutcomeLabel: args.requirement.source_outcome_label,
    outputId: args.outputId
  });

  if (membershipEvaluation.status === "source_missing") {
    return {
      satisfied: false,
      status: membershipEvaluation.status,
      diagnostics: [
        {
          severity: "error",
          code: "source_missing",
          message:
            `Movement requirement ${args.requirement.requirement_id} references missing source registry_id ${args.requirement.registry_id}.`
        }
      ]
    };
  }

  if (membershipEvaluation.status === "membership_missing") {
    return {
      satisfied: false,
      status: membershipEvaluation.status,
      diagnostics: [
        {
          severity: "error",
          code: "membership_missing",
          message:
            `Movement requirement ${args.requirement.requirement_id} references missing source_outcome_label ${args.requirement.source_outcome_label} for registry_id ${args.requirement.registry_id}.`
        }
      ]
    };
  }

  if (membershipEvaluation.status === "output_unknown") {
    return {
      satisfied: false,
      status: membershipEvaluation.status,
      diagnostics: [
        {
          severity: "error",
          code: "output_unknown",
          message:
            `Movement requirement ${args.requirement.requirement_id} references unknown output_id ${args.outputId}.`
        }
      ]
    };
  }

  if (args.requirement.operator === "IN") {
    return membershipEvaluation.status === "matched"
      ? { satisfied: true, status: "matched", diagnostics: [] }
      : {
          satisfied: false,
          status: "not_matched",
          diagnostics: [
            {
              severity: "error",
              code: "in_requirement_not_satisfied",
              message:
                `Movement requirement ${args.requirement.requirement_id} expected output_id ${args.outputId} to be in ${args.requirement.registry_id} / ${args.requirement.source_outcome_label}.`
            }
          ]
        };
  }

  return membershipEvaluation.status === "not_matched"
    ? { satisfied: true, status: "not_matched", diagnostics: [] }
    : {
        satisfied: false,
        status: "matched",
        diagnostics: [
          {
            severity: "error",
            code: "not_in_requirement_not_satisfied",
            message:
              `Movement requirement ${args.requirement.requirement_id} expected output_id ${args.outputId} to be outside ${args.requirement.registry_id} / ${args.requirement.source_outcome_label}.`
          }
        ]
      };
}

export function movementRequirementToSingleSlotResolvedOutcomeConstraint(
  dataset: IndexedDataset,
  requirement: MovementOutcomeRequirement
): SingleSlotHardConstraint {
  const sourceSpecifier = getMovementSourceSpecifier(dataset, requirement.registry_id);
  if (sourceSpecifier === undefined) {
    throw new Error(
      `Missing movement source specifier for registry_id ${requirement.registry_id}.`
    );
  }

  return {
    kind: "resolved_outcome",
    constraint_id: requirement.requirement_id,
    label: requirement.label,
    map_variant_id: sourceSpecifier.mapVariantId,
    outcome_label: requirement.source_outcome_label,
    operator: requirement.operator === "IN" ? "EQUALS" : "NOT_EQUALS"
  };
}

export function isMovementOutcomeRequirement(
  value: unknown
): value is MovementOutcomeRequirement {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Partial<MovementOutcomeRequirement>;
  return (
    candidate.kind === "standing_grounded_movement_outcome_membership" &&
    typeof candidate.requirement_id === "string" &&
    candidate.requirement_id.length > 0 &&
    typeof candidate.label === "string" &&
    candidate.label.length > 0 &&
    typeof candidate.registry_id === "string" &&
    candidate.registry_id.length > 0 &&
    typeof candidate.source_outcome_label === "string" &&
    candidate.source_outcome_label.length > 0 &&
    (candidate.operator === "IN" || candidate.operator === "NOT_IN")
  );
}
