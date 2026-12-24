import {
  directionKeyToSmashBoxResolvedDirection,
  type SmashBoxModifierButton
} from "@senscope/controller-targets";
import type { DirectionKey } from "@senscope/domain";
import { realizeSmashBoxRestrictedFields } from "./restrictedFieldRealizer.js";
import type {
  SmashBoxAbstractRole,
  SmashBoxAbstractRoleCapability,
  SmashBoxAbstractRoleId,
  SmashBoxDesiredFunctionTarget,
  SmashBoxFunctionCandidate,
  SmashBoxFunctionRoleAssignment,
  SmashBoxRoleChord
} from "./rolePlannerTypes.js";
import type {
  SmashBoxFreeField,
  SmashBoxParameterFieldPath,
  SmashBoxRestrictedEvaluationRequirement,
  SmashBoxRestrictedRealizationFeasibility,
  SmashBoxRestrictedRealizationProblem,
  SmashBoxRestrictedTarget
} from "./restrictedFieldRealizerTypes.js";
import type {
  SmashBoxConcreteRole,
  SmashBoxGeneratedRestrictedProblemSummary,
  SmashBoxRolePlanBinding,
  SmashBoxRolePlanRestrictedBridgeDiagnostic,
  SmashBoxRolePlanRestrictedBridgeFeasibility,
  SmashBoxRolePlanRestrictedBridgePolicy,
  SmashBoxRolePlanRestrictedBridgeProblem,
  SmashBoxRolePlanRestrictedBridgeResult
} from "./rolePlanRestrictedBridgeTypes.js";

type BoundRole = {
  role: SmashBoxAbstractRole;
  binding: SmashBoxRolePlanBinding;
};

type GeneratedEvaluation = {
  freeFields: readonly SmashBoxFreeField[];
  requirement: SmashBoxRestrictedEvaluationRequirement;
};

export const smashBoxRolePlanRestrictedBridgeDefaultPolicy: SmashBoxRolePlanRestrictedBridgePolicy =
  {
    supportedCapabilities: ["xy_multitilt", "x_axis_linear", "y_axis_linear"],
    maxGeneratedProblems: 8,
    targetPreference: "raw_first"
  };

export function realizeSmashBoxRolePlanRestrictedBridge(
  problem: SmashBoxRolePlanRestrictedBridgeProblem
): SmashBoxRolePlanRestrictedBridgeResult {
  const policy = {
    ...smashBoxRolePlanRestrictedBridgeDefaultPolicy,
    ...problem.bridgePolicy
  };
  const diagnostics: SmashBoxRolePlanRestrictedBridgeDiagnostic[] = [];
  const rolesById = new Map(
    problem.rolePlan.roles.map((role) => [role.roleId, role])
  );
  const bindingsByRoleId = new Map(
    problem.bindings.map((binding) => [binding.abstractRoleId, binding])
  );
  const desiredCandidatesById = buildDesiredCandidateIndex(
    problem.desiredFunctions
  );

  diagnostics.push(
    ...validateBindings({
      bindingsByRoleId,
      policy,
      problem,
      rolesById
    })
  );

  if (diagnostics.some((item) => item.severity === "error")) {
    return {
      problemId: problem.problemId,
      feasibility: "unsupported",
      generatedProblems: [],
      realizationResults: [],
      diagnostics
    };
  }

  const generatedEvaluations: GeneratedEvaluation[] = [];

  for (const assignment of problem.rolePlan.assignments) {
    const candidate = desiredCandidatesById.get(
      candidateIndexKey(assignment.functionId, assignment.candidateId)
    );

    if (candidate === undefined) {
      diagnostics.push(
        diagnostic(
          "error",
          "candidate_not_found",
          `Candidate ${assignment.candidateId} for function ${assignment.functionId} was not found in desiredFunctions.`,
          {
            functionId: assignment.functionId,
            candidateId: assignment.candidateId
          }
        )
      );
      continue;
    }

    const target = targetForCandidate(candidate, policy);
    if (target === undefined) {
      const code =
        candidate.rawCoord === undefined && candidate.outputId === undefined
          ? "unsupported_candidate_without_match_target"
          : "unsupported_candidate_without_rawCoord";
      diagnostics.push(
        diagnostic(
          "warning",
          code,
          `Candidate ${candidate.candidateId} for function ${assignment.functionId} does not include a supported target for bridge realization.`,
          {
            functionId: assignment.functionId,
            candidateId: candidate.candidateId
          }
        )
      );
      continue;
    }

    const generated = generateEvaluationForAssignment({
      assignment,
      candidate,
      bindingsByRoleId,
      policy,
      problem,
      rolesById,
      target
    });
    diagnostics.push(...generated.diagnostics);

    if (generated.evaluation !== undefined) {
      generatedEvaluations.push(generated.evaluation);
    }
  }

  const freeFields = dedupeFreeFields(
    generatedEvaluations.flatMap((item) => item.freeFields)
  );
  const evaluations = generatedEvaluations.map((item) => item.requirement);

  if (evaluations.length === 0 || freeFields.length === 0) {
    return {
      problemId: problem.problemId,
      feasibility: "unsupported",
      generatedProblems: [],
      realizationResults: [],
      diagnostics
    };
  }

  if (policy.maxGeneratedProblems < 1) {
    return {
      problemId: problem.problemId,
      feasibility: "unknown_not_exhaustive",
      generatedProblems: [],
      realizationResults: [],
      diagnostics: [
        ...diagnostics,
        diagnostic(
          "warning",
          "generated_problem_count_exceeds_cap",
          "Bridge policy maxGeneratedProblems is below the one restricted problem this bridge would generate."
        )
      ]
    };
  }

  const restrictedProblem: SmashBoxRestrictedRealizationProblem = {
    problemId: `${problem.problemId}:restricted`,
    baseParameterSet: problem.baseParameterSet,
    freeFields,
    evaluations,
    searchPolicy: problem.searchPolicy,
    ...(problem.targetMatcher === undefined
      ? {}
      : { targetMatcher: problem.targetMatcher })
  };
  const realizationResult = realizeSmashBoxRestrictedFields(restrictedProblem);
  const generatedProblem: SmashBoxGeneratedRestrictedProblemSummary = {
    problemId: restrictedProblem.problemId,
    freeFields,
    requirementIds: evaluations.map((evaluation) => evaluation.requirementId),
    evaluations
  };

  return {
    problemId: problem.problemId,
    feasibility: bridgeFeasibility([realizationResult.feasibility]),
    generatedProblems: [generatedProblem],
    realizationResults: [realizationResult],
    diagnostics
  };
}

function validateBindings({
  bindingsByRoleId,
  policy,
  problem,
  rolesById
}: {
  problem: SmashBoxRolePlanRestrictedBridgeProblem;
  rolesById: ReadonlyMap<SmashBoxAbstractRoleId, SmashBoxAbstractRole>;
  bindingsByRoleId: ReadonlyMap<SmashBoxAbstractRoleId, SmashBoxRolePlanBinding>;
  policy: SmashBoxRolePlanRestrictedBridgePolicy;
}): readonly SmashBoxRolePlanRestrictedBridgeDiagnostic[] {
  const diagnostics: SmashBoxRolePlanRestrictedBridgeDiagnostic[] = [];
  const usedRoleIds = new Set(
    problem.rolePlan.assignments.flatMap((assignment) => assignment.chord.roleIds)
  );

  for (const roleId of usedRoleIds) {
    const role = rolesById.get(roleId);
    const binding = bindingsByRoleId.get(roleId);

    if (role === undefined) {
      diagnostics.push(
        diagnostic(
          "error",
          "role_not_found",
          `Role ${roleId} is used by the role plan but is not declared in rolePlan.roles.`,
          { roleId }
        )
      );
      continue;
    }

    if (binding === undefined) {
      diagnostics.push(
        diagnostic(
          "error",
          "missing_role_binding",
          `Role ${roleId} is used by the role plan but has no concrete Smash Box binding.`,
          { roleId }
        )
      );
      continue;
    }

    if (!isCompatibleBinding(role.capability, binding.concreteRole)) {
      diagnostics.push(
        diagnostic(
          "error",
          "incompatible_role_binding",
          `Role ${roleId} with capability ${role.capability} cannot bind to concrete role ${binding.concreteRole}.`,
          { roleId }
        )
      );
      continue;
    }

    if (!policy.supportedCapabilities.includes(role.capability)) {
      diagnostics.push(
        diagnostic(
          "warning",
          "unsupported_role_capability",
          `Role ${roleId} uses capability ${role.capability}, which is not supported by this bridge policy.`,
          { roleId }
        )
      );
    }
  }

  return diagnostics;
}

function generateEvaluationForAssignment({
  assignment,
  candidate,
  bindingsByRoleId,
  policy,
  problem,
  rolesById,
  target
}: {
  problem: SmashBoxRolePlanRestrictedBridgeProblem;
  assignment: SmashBoxFunctionRoleAssignment;
  candidate: SmashBoxFunctionCandidate;
  rolesById: ReadonlyMap<SmashBoxAbstractRoleId, SmashBoxAbstractRole>;
  bindingsByRoleId: ReadonlyMap<SmashBoxAbstractRoleId, SmashBoxRolePlanBinding>;
  policy: SmashBoxRolePlanRestrictedBridgePolicy;
  target: SmashBoxRestrictedTarget;
}): {
  evaluation?: GeneratedEvaluation;
  diagnostics: readonly SmashBoxRolePlanRestrictedBridgeDiagnostic[];
} {
  const diagnostics: SmashBoxRolePlanRestrictedBridgeDiagnostic[] = [];
  const boundRoles = assignment.chord.roleIds.flatMap((roleId): BoundRole[] => {
    const role = rolesById.get(roleId);
    const binding = bindingsByRoleId.get(roleId);

    return role === undefined || binding === undefined
      ? []
      : [
          {
            role,
            binding
          }
        ];
  });
  const supportedBoundRoles = boundRoles.filter((boundRole) =>
    policy.supportedCapabilities.includes(boundRole.role.capability)
  );
  const modifierButtons = boundRoles.map(
    (boundRole) => boundRole.binding.concreteRole as SmashBoxModifierButton
  );
  const freeFields = supportedBoundRoles.flatMap((boundRole) =>
    freeFieldsForBoundRole({
      boundRole,
      chord: assignment.chord,
      diagnostics,
      functionId: assignment.functionId,
      candidateId: assignment.candidateId
    })
  );
  const nonModeFreeFields = freeFields.filter(
    (field) => !field.path.startsWith("xCenter") && !field.path.startsWith("yCenter")
  );
  const hasOrdinaryRole = boundRoles.some(
    (boundRole) => boundRole.binding.concreteRole !== "mode"
  );
  const hasModeRole = boundRoles.some(
    (boundRole) => boundRole.binding.concreteRole === "mode"
  );

  if (hasModeRole && !hasOrdinaryRole) {
    diagnostics.push(
      diagnostic(
        "warning",
        "unsupported_mode_field_generation",
        `Assignment ${assignment.functionId}/${assignment.candidateId} uses Mode without a numeric role; A11 does not generate Mode center/cardinal fields.`,
        {
          functionId: assignment.functionId,
          candidateId: assignment.candidateId
        }
      )
    );
    return { diagnostics };
  }

  if (nonModeFreeFields.length === 0) {
    return { diagnostics };
  }

  return {
    evaluation: {
      freeFields: nonModeFreeFields,
      requirement: {
        requirementId: requirementIdForAssignment(assignment),
        label: `${assignment.functionId} / ${candidate.candidateId}`,
        input: {
          direction: directionKeyToSmashBoxResolvedDirection(
            assignment.chord.directionKey
          ),
          modifiers: canonicalizeModifierButtons(modifierButtons)
        },
        target,
        required:
          problem.desiredFunctions.find(
            (desiredFunction) => desiredFunction.functionId === assignment.functionId
          )?.required ?? true
      }
    },
    diagnostics
  };
}

function freeFieldsForBoundRole({
  boundRole,
  candidateId,
  chord,
  diagnostics,
  functionId
}: {
  boundRole: BoundRole;
  chord: SmashBoxRoleChord;
  diagnostics: SmashBoxRolePlanRestrictedBridgeDiagnostic[];
  functionId: string;
  candidateId: string;
}): readonly SmashBoxFreeField[] {
  const direction = directionComponents(chord.directionKey);
  const concreteRole = boundRole.binding.concreteRole;

  switch (boundRole.role.capability) {
    case "xy_multitilt":
      return tiltFieldsForDirection(concreteRole, chord.directionKey);
    case "x_axis_linear":
      if (!direction.hasX) {
        diagnostics.push(
          diagnostic(
            "warning",
            "role_axis_inactive_for_direction",
            `Role ${boundRole.role.roleId} is bound to ${concreteRole}, but direction ${chord.directionKey} has no active X axis.`,
            {
              roleId: boundRole.role.roleId,
              functionId,
              candidateId
            }
          )
        );
        return [];
      }

      return [
        freeField({
          concreteRole,
          path: `xModifiers.${concreteRole}` as SmashBoxParameterFieldPath
        })
      ];
    case "y_axis_linear":
      if (!direction.hasY) {
        diagnostics.push(
          diagnostic(
            "warning",
            "role_axis_inactive_for_direction",
            `Role ${boundRole.role.roleId} is bound to ${concreteRole}, but direction ${chord.directionKey} has no active Y axis.`,
            {
              roleId: boundRole.role.roleId,
              functionId,
              candidateId
            }
          )
        );
        return [];
      }

      return [
        freeField({
          concreteRole,
          path: `yModifiers.${concreteRole}${direction.hasUp ? "Up" : "Down"}` as SmashBoxParameterFieldPath
        })
      ];
    case "mode_bank_switch":
      return [];
  }
}

function tiltFieldsForDirection(
  concreteRole: SmashBoxConcreteRole,
  directionKey: DirectionKey
): readonly SmashBoxFreeField[] {
  const direction = directionComponents(directionKey);
  const fields: SmashBoxFreeField[] = [];

  if (direction.hasX) {
    fields.push(
      freeField({
        concreteRole,
        path: `tiltModifiers.${concreteRole}.x` as SmashBoxParameterFieldPath
      })
    );
  }

  if (direction.hasUp) {
    fields.push(
      freeField({
        concreteRole,
        path: `tiltModifiers.${concreteRole}.yUp` as SmashBoxParameterFieldPath
      })
    );
  }

  if (direction.hasDown) {
    fields.push(
      freeField({
        concreteRole,
        path: `tiltModifiers.${concreteRole}.yDown` as SmashBoxParameterFieldPath
      })
    );
  }

  return fields;
}

function directionComponents(directionKey: DirectionKey): {
  hasX: boolean;
  hasY: boolean;
  hasUp: boolean;
  hasDown: boolean;
} {
  return {
    hasX: directionKey === 1 || directionKey === 3 || directionKey === 4 || directionKey === 6 || directionKey === 7 || directionKey === 9,
    hasY: directionKey === 1 || directionKey === 2 || directionKey === 3 || directionKey === 7 || directionKey === 8 || directionKey === 9,
    hasUp: directionKey === 7 || directionKey === 8 || directionKey === 9,
    hasDown: directionKey === 1 || directionKey === 2 || directionKey === 3
  };
}

function freeField({
  concreteRole,
  path
}: {
  concreteRole: SmashBoxConcreteRole;
  path: SmashBoxParameterFieldPath;
}): SmashBoxFreeField {
  return {
    fieldId: `normal.${path}`,
    bank: "normal",
    path,
    valueDomain: {
      min: 0,
      max: 255
    }
  };
}

function dedupeFreeFields(
  freeFields: readonly SmashBoxFreeField[]
): readonly SmashBoxFreeField[] {
  const fieldsByKey = new Map<string, SmashBoxFreeField>();

  for (const freeField of freeFields) {
    const key = `${freeField.bank}:${freeField.path}`;
    if (!fieldsByKey.has(key)) {
      fieldsByKey.set(key, freeField);
    }
  }

  return Array.from(fieldsByKey.values()).sort((left, right) =>
    left.fieldId.localeCompare(right.fieldId)
  );
}

function canonicalizeModifierButtons(
  modifiers: readonly SmashBoxModifierButton[]
): readonly SmashBoxModifierButton[] {
  const order: readonly SmashBoxModifierButton[] = [
    "mode",
    "x1",
    "x2",
    "x3",
    "y1",
    "y2",
    "y3",
    "tilt1",
    "tilt2",
    "tilt3"
  ];
  const modifierSet = new Set(modifiers);

  return order.filter((modifier) => modifierSet.has(modifier));
}

function targetForCandidate(
  candidate: SmashBoxFunctionCandidate,
  policy: SmashBoxRolePlanRestrictedBridgePolicy
): SmashBoxRestrictedTarget | undefined {
  const targetPreference =
    policy.requireExplicitRawCandidates === true
      ? "raw_first"
      : policy.targetPreference;

  if (targetPreference === "output_id_first") {
    if (candidate.outputId !== undefined) {
      return {
        kind: "output_id",
        outputId: candidate.outputId
      };
    }

    if (candidate.rawCoord !== undefined) {
      return {
        kind: "raw",
        rawCoord: candidate.rawCoord
      };
    }

    return undefined;
  }

  if (candidate.rawCoord !== undefined) {
    return {
      kind: "raw",
      rawCoord: candidate.rawCoord
    };
  }

  if (policy.requireExplicitRawCandidates === true) {
    return undefined;
  }

  if (candidate.outputId !== undefined) {
    return {
      kind: "output_id",
      outputId: candidate.outputId
    };
  }

  return undefined;
}

function buildDesiredCandidateIndex(
  desiredFunctions: readonly SmashBoxDesiredFunctionTarget[]
): ReadonlyMap<string, SmashBoxFunctionCandidate> {
  return new Map(
    desiredFunctions.flatMap((desiredFunction) =>
      desiredFunction.candidates.map((candidate) => [
        candidateIndexKey(desiredFunction.functionId, candidate.candidateId),
        candidate
      ])
    )
  );
}

function candidateIndexKey(functionId: string, candidateId: string): string {
  return `${functionId}\u0000${candidateId}`;
}

function requirementIdForAssignment(
  assignment: SmashBoxFunctionRoleAssignment
): string {
  return `${assignment.functionId}:${assignment.candidateId}`;
}

function isCompatibleBinding(
  capability: SmashBoxAbstractRoleCapability,
  concreteRole: SmashBoxConcreteRole
): boolean {
  switch (capability) {
    case "xy_multitilt":
      return (
        concreteRole === "tilt1" ||
        concreteRole === "tilt2" ||
        concreteRole === "tilt3"
      );
    case "x_axis_linear":
      return concreteRole === "x1" || concreteRole === "x2" || concreteRole === "x3";
    case "y_axis_linear":
      return concreteRole === "y1" || concreteRole === "y2" || concreteRole === "y3";
    case "mode_bank_switch":
      return concreteRole === "mode";
  }
}

function bridgeFeasibility(
  feasibilities: readonly SmashBoxRestrictedRealizationFeasibility[]
): SmashBoxRolePlanRestrictedBridgeFeasibility {
  if (feasibilities.some((feasibility) => feasibility === "exact")) {
    return "realized";
  }

  if (feasibilities.some((feasibility) => feasibility === "partial")) {
    return "partially_realized";
  }

  if (feasibilities.some((feasibility) => feasibility === "unknown_not_exhaustive")) {
    return "unknown_not_exhaustive";
  }

  return "not_realized";
}

function diagnostic(
  severity: SmashBoxRolePlanRestrictedBridgeDiagnostic["severity"],
  code: string,
  message: string,
  details: Omit<
    SmashBoxRolePlanRestrictedBridgeDiagnostic,
    "severity" | "code" | "message"
  > = {}
): SmashBoxRolePlanRestrictedBridgeDiagnostic {
  return {
    severity,
    code,
    message,
    ...details
  };
}
