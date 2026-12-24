import type { DirectionKey } from "@senscope/domain";
import type {
  SmashBoxAbstractRole,
  SmashBoxAbstractRoleCapability,
  SmashBoxAbstractRoleId,
  SmashBoxDesiredFunctionTarget,
  SmashBoxFunctionCandidate,
  SmashBoxFunctionRoleAssignment,
  SmashBoxRoleChord,
  SmashBoxRolePlan,
  SmashBoxRolePlannerDiagnostic,
  SmashBoxRolePlannerFeasibility,
  SmashBoxRolePlannerProblem,
  SmashBoxRolePlannerResult,
  SmashBoxRolePlannerSearchPolicy
} from "./rolePlannerTypes.js";

type RoleCapabilityMultiset = readonly SmashBoxAbstractRoleCapability[];

type AssignmentOption =
  | {
      kind: "assigned";
      assignment: SmashBoxFunctionRoleAssignment;
      preferenceScore: number;
    }
  | {
      kind: "unassigned";
      functionId: string;
    };

type PlanSearchResult = {
  plan: SmashBoxRolePlan;
  branchCount: number;
};

const directionKeys = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export const smashBoxAbstractRoleCapabilities = [
  "x_axis_linear",
  "y_axis_linear",
  "xy_multitilt",
  "mode_bank_switch"
] as const satisfies readonly SmashBoxAbstractRoleCapability[];

const ordinaryCapabilityOrder = [
  "x_axis_linear",
  "y_axis_linear",
  "xy_multitilt"
] as const satisfies readonly SmashBoxAbstractRoleCapability[];

export const smashBoxRolePlannerDefaultSearchPolicy: SmashBoxRolePlannerSearchPolicy =
  {
    maxRoleCount: 3,
    maxFunctions: 8,
    maxPlans: 50,
    maxAssignmentBranches: 10000
  };

export function planSmashBoxRoles(
  problem: SmashBoxRolePlannerProblem
): SmashBoxRolePlannerResult {
  const searchPolicy = {
    ...smashBoxRolePlannerDefaultSearchPolicy,
    ...problem.searchPolicy
  };
  const diagnostics: SmashBoxRolePlannerDiagnostic[] = [];
  let unknownNotExhaustive = false;

  if (problem.desiredFunctions.length > searchPolicy.maxFunctions) {
    return {
      problemId: problem.problemId,
      feasibility: "unknown_not_exhaustive",
      plans: [],
      diagnostics: [
        diagnostic(
          "warning",
          "function_count_exceeds_cap",
          `Desired function count (${problem.desiredFunctions.length}) exceeds maxFunctions (${searchPolicy.maxFunctions}).`
        )
      ]
    };
  }

  if (problem.buttonBudget.maxCount > searchPolicy.maxRoleCount) {
    return {
      problemId: problem.problemId,
      feasibility: "unknown_not_exhaustive",
      plans: [],
      diagnostics: [
        diagnostic(
          "warning",
          "button_budget_exceeds_role_cap",
          `Button budget maxCount (${problem.buttonBudget.maxCount}) exceeds maxRoleCount (${searchPolicy.maxRoleCount}).`
        )
      ]
    };
  }

  const allowedCapabilities = canonicalizeAllowedCapabilities(
    problem.rolePolicy.allowedCapabilities
  );

  if (allowedCapabilities.length === 0) {
    return {
      problemId: problem.problemId,
      feasibility: "infeasible",
      plans: [],
      diagnostics: [
        diagnostic(
          "error",
          "allowed_capabilities_empty",
          "Role policy must allow at least one abstract capability."
        )
      ]
    };
  }

  diagnostics.push(...validateCandidates(problem, allowedCapabilities));

  if (
    problem.modePolicy.kind === "require_mode" &&
    !allowedCapabilities.includes("mode_bank_switch")
  ) {
    return {
      problemId: problem.problemId,
      feasibility: "infeasible",
      plans: [],
      diagnostics: [
        ...diagnostics,
        diagnostic(
          "error",
          "mode_required_but_not_allowed",
          "Mode is required by modePolicy but mode_bank_switch is not allowed by rolePolicy."
        )
      ]
    };
  }

  const roleMultisets = generateSmashBoxAbstractRoleCapabilityMultisets({
    allowedCapabilities,
    maxCount: problem.buttonBudget.maxCount,
    modePolicy: problem.modePolicy
  });
  const planResults: PlanSearchResult[] = [];

  for (const multiset of roleMultisets) {
    const roles = instantiateSmashBoxAbstractRoles(multiset);
    const chords = generateSmashBoxRoleChords(roles);
    const assignmentOptions = problem.desiredFunctions.map((desiredFunction) =>
      buildAssignmentOptions(desiredFunction, roles, chords, allowedCapabilities)
    );
    const branchCount = assignmentOptions.reduce(
      (total, options) => total * Math.max(options.length, 1),
      1
    );

    if (branchCount > searchPolicy.maxAssignmentBranches) {
      unknownNotExhaustive = true;
      diagnostics.push(
        diagnostic(
          "warning",
          "assignment_branches_exceed_cap",
          `Assignment branch count (${branchCount}) exceeds maxAssignmentBranches (${searchPolicy.maxAssignmentBranches}); used deterministic fallback.`
        )
      );
      planResults.push({
        plan: buildPlan({
          problem,
          roles,
          options: selectGreedyAssignmentOptions(assignmentOptions)
        }),
        branchCount
      });
      continue;
    }

    planResults.push({
      plan: findBestPlanForRoleSet({
        problem,
        roles,
        assignmentOptions
      }),
      branchCount
    });
  }

  const sortedPlans = planResults
    .map((result) => result.plan)
    .sort(compareRolePlans);

  if (sortedPlans.length > searchPolicy.maxPlans) {
    unknownNotExhaustive = true;
    diagnostics.push(
      diagnostic(
        "warning",
        "plan_count_exceeds_cap",
        `Plan count (${sortedPlans.length}) exceeds maxPlans (${searchPolicy.maxPlans}); returned top-ranked plans only.`
      )
    );
  }

  const plans = sortedPlans.slice(0, searchPolicy.maxPlans);

  return {
    problemId: problem.problemId,
    feasibility: unknownNotExhaustive
      ? "unknown_not_exhaustive"
      : determineFeasibility(problem, plans),
    plans,
    diagnostics
  };
}

export function generateSmashBoxAbstractRoleCapabilityMultisets({
  allowedCapabilities,
  maxCount,
  modePolicy
}: {
  allowedCapabilities: readonly SmashBoxAbstractRoleCapability[];
  maxCount: number;
  modePolicy: SmashBoxRolePlannerProblem["modePolicy"];
}): readonly RoleCapabilityMultiset[] {
  const allowed = canonicalizeAllowedCapabilities(allowedCapabilities);
  const ordinaryCapabilities = ordinaryCapabilityOrder.filter((capability) =>
    allowed.includes(capability)
  );
  const modeAllowed =
    allowed.includes("mode_bank_switch") && modePolicy.kind !== "disallow_mode";
  const modeRequired = modePolicy.kind === "require_mode";
  const multisets: SmashBoxAbstractRoleCapability[][] = [];

  for (let roleCount = 0; roleCount <= maxCount; roleCount += 1) {
    const modeCounts = modeRequired
      ? [1]
      : modeAllowed
        ? [0, 1]
        : [0];

    for (const modeCount of modeCounts) {
      if (modeCount > roleCount) {
        continue;
      }

      const ordinaryCount = roleCount - modeCount;
      for (const ordinaryMultiset of generateOrdinaryMultisets(
        ordinaryCapabilities,
        ordinaryCount
      )) {
        multisets.push([
          ...ordinaryMultiset,
          ...(modeCount === 1 ? ["mode_bank_switch" as const] : [])
        ]);
      }
    }
  }

  return dedupeMultisets(multisets);
}

export function instantiateSmashBoxAbstractRoles(
  capabilities: readonly SmashBoxAbstractRoleCapability[]
): readonly SmashBoxAbstractRole[] {
  const ordinaryRoles = capabilities
    .filter((capability) => capability !== "mode_bank_switch")
    .map((capability, index) => ({
      roleId: `role-${index + 1}`,
      capability,
      label: `${formatCapabilityLabel(capability)} ${index + 1}`
    }));

  return capabilities.includes("mode_bank_switch")
    ? [
        ...ordinaryRoles,
        {
          roleId: "role-mode",
          capability: "mode_bank_switch",
          label: "Mode bank switch"
        }
      ]
    : ordinaryRoles;
}

export function generateSmashBoxRoleChords(
  roles: readonly SmashBoxAbstractRole[]
): readonly SmashBoxRoleChord[] {
  const ordinaryRoles = roles.filter(
    (role) => role.capability !== "mode_bank_switch"
  );
  const modeRole = roles.find((role) => role.capability === "mode_bank_switch");
  const chords: SmashBoxRoleChord[] = [];

  for (const directionKey of directionKeys) {
    chords.push({
      directionKey,
      roleIds: []
    });

    for (const role of ordinaryRoles) {
      chords.push({
        directionKey,
        roleIds: [role.roleId]
      });
    }

    if (modeRole !== undefined) {
      chords.push({
        directionKey,
        roleIds: [modeRole.roleId]
      });

      for (const role of ordinaryRoles) {
        chords.push({
          directionKey,
          roleIds: [modeRole.roleId, role.roleId]
        });
      }
    }
  }

  return dedupeChords(chords);
}

function buildAssignmentOptions(
  desiredFunction: SmashBoxDesiredFunctionTarget,
  roles: readonly SmashBoxAbstractRole[],
  chords: readonly SmashBoxRoleChord[],
  allowedCapabilities: readonly SmashBoxAbstractRoleCapability[]
): readonly AssignmentOption[] {
  const options = desiredFunction.candidates.flatMap((candidate) =>
    chords.flatMap((chord): AssignmentOption[] => {
      const assignment = buildAssignmentIfCompatible({
        candidate,
        chord,
        desiredFunction,
        roles,
        allowedCapabilities
      });

      return assignment === undefined
        ? []
        : [
            {
              kind: "assigned",
              assignment,
              preferenceScore: scoreAssignmentPreference(candidate, chord, roles)
            }
          ];
    })
  );

  return [
    ...options.sort(compareAssignmentOptions),
    {
      kind: "unassigned",
      functionId: desiredFunction.functionId
    }
  ];
}

function buildAssignmentIfCompatible({
  candidate,
  chord,
  desiredFunction,
  roles,
  allowedCapabilities
}: {
  desiredFunction: SmashBoxDesiredFunctionTarget;
  candidate: SmashBoxFunctionCandidate;
  chord: SmashBoxRoleChord;
  roles: readonly SmashBoxAbstractRole[];
  allowedCapabilities: readonly SmashBoxAbstractRoleCapability[];
}): SmashBoxFunctionRoleAssignment | undefined {
  if (
    candidate.directionKey !== undefined &&
    candidate.directionKey !== chord.directionKey
  ) {
    return undefined;
  }

  const candidateCapabilities = candidate.acceptableCapabilities.filter((capability) =>
    allowedCapabilities.includes(capability)
  );

  if (candidateCapabilities.length === 0) {
    return undefined;
  }

  const chordCapabilities = getChordCapabilities(chord, roles);
  const hasMode =
    chordCapabilities.includes("mode_bank_switch") &&
    candidateCapabilities.includes("mode_bank_switch");
  const sharedOrdinaryCapabilities = candidateCapabilities.filter(
    (capability) =>
      capability !== "mode_bank_switch" && chordCapabilities.includes(capability)
  );

  if (!hasMode && sharedOrdinaryCapabilities.length === 0) {
    return undefined;
  }

  const matchKind = hasMode
    ? "mode_bank_candidate"
    : "role_capability_candidate";
  const matchedCapabilities = [
    ...sharedOrdinaryCapabilities,
    ...(hasMode ? ["mode_bank_switch" as const] : [])
  ];

  return {
    functionId: desiredFunction.functionId,
    candidateId: candidate.candidateId,
    chord,
    matchKind,
    notes: [
      `Matched candidate ${candidate.candidateId} through ${matchedCapabilities.join(", ")}.`,
      ...candidate.notes ?? []
    ]
  };
}

function findBestPlanForRoleSet({
  assignmentOptions,
  problem,
  roles
}: {
  problem: SmashBoxRolePlannerProblem;
  roles: readonly SmashBoxAbstractRole[];
  assignmentOptions: readonly (readonly AssignmentOption[])[];
}): SmashBoxRolePlan {
  let bestPlan: SmashBoxRolePlan | undefined;
  const currentOptions: AssignmentOption[] = [];

  function visit(functionIndex: number): void {
    if (functionIndex >= assignmentOptions.length) {
      const plan = buildPlan({
        problem,
        roles,
        options: currentOptions
      });

      if (bestPlan === undefined || compareRolePlans(plan, bestPlan) < 0) {
        bestPlan = plan;
      }
      return;
    }

    for (const option of assignmentOptions[functionIndex] ?? []) {
      currentOptions.push(option);
      visit(functionIndex + 1);
      currentOptions.pop();
    }
  }

  visit(0);

  return bestPlan ?? buildPlan({ problem, roles, options: [] });
}

function selectGreedyAssignmentOptions(
  assignmentOptions: readonly (readonly AssignmentOption[])[]
): readonly AssignmentOption[] {
  return assignmentOptions.map(
    (options) =>
      options.find((option) => option.kind === "assigned") ?? options[0] ?? {
        kind: "unassigned",
        functionId: "unknown"
      }
  );
}

function buildPlan({
  options,
  problem,
  roles
}: {
  problem: SmashBoxRolePlannerProblem;
  roles: readonly SmashBoxAbstractRole[];
  options: readonly AssignmentOption[];
}): SmashBoxRolePlan {
  const assignments = options.flatMap((option): SmashBoxFunctionRoleAssignment[] =>
    option.kind === "assigned" ? [option.assignment] : []
  );
  const assignedFunctionIds = new Set(
    assignments.map((assignment) => assignment.functionId)
  );
  const unassignedFunctionIds = problem.desiredFunctions
    .filter((desiredFunction) => !assignedFunctionIds.has(desiredFunction.functionId))
    .map((desiredFunction) => desiredFunction.functionId);
  const requiredFunctionsSatisfied = problem.desiredFunctions.filter(
    (desiredFunction) =>
      desiredFunction.required &&
      assignedFunctionIds.has(desiredFunction.functionId)
  ).length;
  const optionalFunctionsSatisfied = problem.desiredFunctions.filter(
    (desiredFunction) =>
      !desiredFunction.required &&
      assignedFunctionIds.has(desiredFunction.functionId)
  ).length;
  const roleCountPenalty = roles.length;
  const manualReviewPenalty = assignments.filter(
    (assignment) => assignment.matchKind === "manual_review_required"
  ).length;
  const modeUtility = computeModeUtility(assignments, roles);
  const totalScore =
    requiredFunctionsSatisfied * 10000 +
    optionalFunctionsSatisfied * 100 -
    roleCountPenalty * 1000 +
    modeUtility * 25 -
    manualReviewPenalty * 100;

  return {
    planId: buildPlanId(roles),
    roleCount: roles.length,
    usesMode: roles.some((role) => role.capability === "mode_bank_switch"),
    roles,
    assignments: assignments.sort(compareAssignments),
    unassignedFunctionIds,
    score: {
      requiredFunctionsSatisfied,
      optionalFunctionsSatisfied,
      roleCountPenalty,
      modeUtility,
      manualReviewPenalty,
      totalScore
    },
    notes: buildPlanNotes(roles, assignments, unassignedFunctionIds)
  };
}

function computeModeUtility(
  assignments: readonly SmashBoxFunctionRoleAssignment[],
  roles: readonly SmashBoxAbstractRole[]
): number {
  const roleById = new Map(roles.map((role) => [role.roleId, role]));

  return assignments.reduce((utility, assignment) => {
    if (assignment.matchKind !== "mode_bank_candidate") {
      return utility;
    }

    if (!assignment.chord.roleIds.includes("role-mode")) {
      return utility;
    }

    const usesModeWithMatchedOrdinary =
      (assignment.notes[0] ?? "").includes(", mode_bank_switch") &&
      assignment.chord.roleIds.some(
        (roleId) => roleById.get(roleId)?.capability !== "mode_bank_switch"
      );

    return utility + (usesModeWithMatchedOrdinary ? 2 : 1);
  }, 0);
}

function determineFeasibility(
  problem: SmashBoxRolePlannerProblem,
  plans: readonly SmashBoxRolePlan[]
): SmashBoxRolePlannerFeasibility {
  const requiredCount = problem.desiredFunctions.filter(
    (desiredFunction) => desiredFunction.required
  ).length;

  if (
    plans.some(
      (plan) => plan.score.requiredFunctionsSatisfied === requiredCount
    )
  ) {
    return "feasible";
  }

  if (
    plans.some(
      (plan) => plan.score.requiredFunctionsSatisfied > 0
    )
  ) {
    return "partially_feasible";
  }

  return "infeasible";
}

function compareRolePlans(
  left: SmashBoxRolePlan,
  right: SmashBoxRolePlan
): number {
  return (
    right.score.requiredFunctionsSatisfied -
      left.score.requiredFunctionsSatisfied ||
    left.roleCount - right.roleCount ||
    right.score.optionalFunctionsSatisfied -
      left.score.optionalFunctionsSatisfied ||
    right.score.modeUtility - left.score.modeUtility ||
    left.score.manualReviewPenalty - right.score.manualReviewPenalty ||
    right.score.totalScore - left.score.totalScore ||
    left.planId.localeCompare(right.planId)
  );
}

function compareAssignments(
  left: SmashBoxFunctionRoleAssignment,
  right: SmashBoxFunctionRoleAssignment
): number {
  return (
    left.functionId.localeCompare(right.functionId) ||
    left.candidateId.localeCompare(right.candidateId) ||
    left.chord.directionKey - right.chord.directionKey ||
    chordKey(left.chord).localeCompare(chordKey(right.chord))
  );
}

function compareAssignmentOptions(
  left: AssignmentOption,
  right: AssignmentOption
): number {
  if (left.kind !== right.kind) {
    return left.kind === "assigned" ? -1 : 1;
  }

  if (left.kind === "unassigned" || right.kind === "unassigned") {
    return 0;
  }

  return (
    right.preferenceScore - left.preferenceScore ||
    compareAssignments(left.assignment, right.assignment)
  );
}

function scoreAssignmentPreference(
  candidate: SmashBoxFunctionCandidate,
  chord: SmashBoxRoleChord,
  roles: readonly SmashBoxAbstractRole[]
): number {
  const chordCapabilities = getChordCapabilities(chord, roles);
  const candidateAcceptsMode =
    candidate.acceptableCapabilities.includes("mode_bank_switch");
  const chordHasMode = chordCapabilities.includes("mode_bank_switch");
  const chordHasMatchedOrdinary = chordCapabilities.some(
    (capability) =>
      capability !== "mode_bank_switch" &&
      candidate.acceptableCapabilities.includes(capability)
  );
  const chordOrdinaryCount = chordCapabilities.filter(
    (capability) => capability !== "mode_bank_switch"
  ).length;
  const modeContribution =
    chordHasMode && candidateAcceptsMode
      ? chordHasMatchedOrdinary
        ? 200
        : chordOrdinaryCount > 0
          ? 100
          : 150
      : chordHasMode
        ? -100
        : 0;

  return (
    modeContribution +
    (chordOrdinaryCount > 0 ? 50 : 0) -
    chord.roleIds.length * 5 -
    chord.directionKey
  );
}

function validateCandidates(
  problem: SmashBoxRolePlannerProblem,
  allowedCapabilities: readonly SmashBoxAbstractRoleCapability[]
): readonly SmashBoxRolePlannerDiagnostic[] {
  const diagnostics: SmashBoxRolePlannerDiagnostic[] = [];

  for (const desiredFunction of problem.desiredFunctions) {
    if (desiredFunction.candidates.length === 0) {
      diagnostics.push(
        diagnostic(
          desiredFunction.required ? "error" : "warning",
          "function_has_no_candidates",
          `Function ${desiredFunction.functionId} has no candidates.`,
          desiredFunction.functionId
        )
      );
    }

    for (const candidate of desiredFunction.candidates) {
      const unknownCapabilities = candidate.acceptableCapabilities.filter(
        (capability) =>
          !smashBoxAbstractRoleCapabilities.includes(
            capability as SmashBoxAbstractRoleCapability
          )
      );
      const disallowedCapabilities = candidate.acceptableCapabilities.filter(
        (capability) =>
          smashBoxAbstractRoleCapabilities.includes(
            capability as SmashBoxAbstractRoleCapability
          ) && !allowedCapabilities.includes(capability)
      );

      for (const capability of unknownCapabilities) {
        diagnostics.push(
          diagnostic(
            "error",
            "unknown_candidate_capability",
            `Candidate ${candidate.candidateId} references unknown capability ${capability}.`,
            desiredFunction.functionId
          )
        );
      }

      for (const capability of disallowedCapabilities) {
        diagnostics.push(
          diagnostic(
            "warning",
            "candidate_capability_not_allowed",
            `Candidate ${candidate.candidateId} references disallowed capability ${capability}.`,
            desiredFunction.functionId
          )
        );
      }
    }
  }

  return diagnostics;
}

function canonicalizeAllowedCapabilities(
  capabilities: readonly SmashBoxAbstractRoleCapability[]
): readonly SmashBoxAbstractRoleCapability[] {
  const capabilitySet = new Set(capabilities);

  return smashBoxAbstractRoleCapabilities.filter((capability) =>
    capabilitySet.has(capability)
  );
}

function generateOrdinaryMultisets(
  capabilities: readonly SmashBoxAbstractRoleCapability[],
  count: number,
  startIndex = 0
): readonly RoleCapabilityMultiset[] {
  if (count === 0) {
    return [[]];
  }

  const multisets: SmashBoxAbstractRoleCapability[][] = [];

  for (let index = startIndex; index < capabilities.length; index += 1) {
    const capability = capabilities[index];

    if (capability === undefined) {
      continue;
    }

    for (const suffix of generateOrdinaryMultisets(
      capabilities,
      count - 1,
      index
    )) {
      multisets.push([capability, ...suffix]);
    }
  }

  return multisets;
}

function dedupeMultisets(
  multisets: readonly (readonly SmashBoxAbstractRoleCapability[])[]
): readonly RoleCapabilityMultiset[] {
  const seen = new Set<string>();
  const deduped: RoleCapabilityMultiset[] = [];

  for (const multiset of multisets) {
    const key = multiset.join("|");
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(multiset);
    }
  }

  return deduped;
}

function dedupeChords(
  chords: readonly SmashBoxRoleChord[]
): readonly SmashBoxRoleChord[] {
  const seen = new Set<string>();
  const deduped: SmashBoxRoleChord[] = [];

  for (const chord of chords) {
    const key = chordKey(chord);
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(chord);
    }
  }

  return deduped;
}

function getChordCapabilities(
  chord: SmashBoxRoleChord,
  roles: readonly SmashBoxAbstractRole[]
): readonly SmashBoxAbstractRoleCapability[] {
  const roleById = new Map(roles.map((role) => [role.roleId, role]));

  return chord.roleIds.flatMap((roleId) => {
    const role = roleById.get(roleId);

    return role === undefined ? [] : [role.capability];
  });
}

function buildPlanId(roles: readonly SmashBoxAbstractRole[]): string {
  return roles.length === 0
    ? "plan-direction-only"
    : `plan-${roles.map((role) => role.capability).join("-")}`;
}

function buildPlanNotes(
  roles: readonly SmashBoxAbstractRole[],
  assignments: readonly SmashBoxFunctionRoleAssignment[],
  unassignedFunctionIds: readonly string[]
): readonly string[] {
  const notes = [
    roles.length === 0
      ? "Direction-only plan; no abstract physical modifier roles."
      : `Uses ${roles.length} abstract physical modifier role(s).`
  ];

  if (
    assignments.some((assignment) =>
      assignment.chord.roleIds.includes("role-mode")
    )
  ) {
    notes.push("Mode is used as a physical role in at least one assignment.");
  }

  if (unassignedFunctionIds.length > 0) {
    notes.push(
      `Unassigned functions require later review: ${unassignedFunctionIds.join(", ")}.`
    );
  }

  return notes;
}

function chordKey(chord: SmashBoxRoleChord): string {
  return `${chord.directionKey}:${chord.roleIds.join("+")}`;
}

function formatCapabilityLabel(capability: SmashBoxAbstractRoleCapability): string {
  switch (capability) {
    case "x_axis_linear":
      return "X-axis linear";
    case "y_axis_linear":
      return "Y-axis linear";
    case "xy_multitilt":
      return "XY multitilt";
    case "mode_bank_switch":
      return "Mode";
  }
}

function diagnostic(
  severity: SmashBoxRolePlannerDiagnostic["severity"],
  code: string,
  message: string,
  functionId?: string,
  roleId?: SmashBoxAbstractRoleId
): SmashBoxRolePlannerDiagnostic {
  return {
    severity,
    code,
    message,
    ...(functionId === undefined ? {} : { functionId }),
    ...(roleId === undefined ? {} : { roleId })
  };
}
