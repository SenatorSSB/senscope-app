import {
  evaluateSmashBoxLeftStick,
  validateSmashBoxParameterSet,
  type SmashBoxParameterSet
} from "@senscope/controller-targets";
import type { RawCoord } from "@senscope/domain";
import type {
  SmashBoxFreeField,
  SmashBoxParameterFieldPath,
  SmashBoxRestrictedEvaluationRequirement,
  SmashBoxRestrictedMatchResult,
  SmashBoxRestrictedRealizationCandidate,
  SmashBoxRestrictedRealizationDiagnostic,
  SmashBoxRestrictedRealizationFeasibility,
  SmashBoxRestrictedRealizationProblem,
  SmashBoxRestrictedRealizationResult,
  SmashBoxRestrictedSearchPolicy,
  SmashBoxUint8Domain
} from "./restrictedFieldRealizerTypes.js";

type FieldAssignment = {
  freeField: SmashBoxFreeField;
  value: number;
};

type EnumeratedField = {
  freeField: SmashBoxFreeField;
  values: readonly number[];
};

export const smashBoxRestrictedSearchDefaultPolicy: SmashBoxRestrictedSearchPolicy =
  {
    maxFreeFields: 2,
    maxEvaluations: 16,
    maxCandidates: 50000,
    stopAfterFirstExact: false,
    maxReturnedCandidates: 25
  };

export const smashBoxParameterFieldPaths = [
  "xCenter",
  "yCenter",
  "left",
  "right",
  "up",
  "down",
  "xModifiers.x1",
  "xModifiers.x2",
  "xModifiers.x3",
  "yModifiers.y1Up",
  "yModifiers.y1Down",
  "yModifiers.y2Up",
  "yModifiers.y2Down",
  "yModifiers.y3Up",
  "yModifiers.y3Down",
  "tiltModifiers.tilt1.x",
  "tiltModifiers.tilt1.yUp",
  "tiltModifiers.tilt1.yDown",
  "tiltModifiers.tilt2.x",
  "tiltModifiers.tilt2.yUp",
  "tiltModifiers.tilt2.yDown",
  "tiltModifiers.tilt3.x",
  "tiltModifiers.tilt3.yUp",
  "tiltModifiers.tilt3.yDown"
] as const satisfies readonly SmashBoxParameterFieldPath[];

export function realizeSmashBoxRestrictedFields(
  problem: SmashBoxRestrictedRealizationProblem
): SmashBoxRestrictedRealizationResult {
  const searchPolicy = {
    ...smashBoxRestrictedSearchDefaultPolicy,
    ...problem.searchPolicy
  };
  const diagnostics: SmashBoxRestrictedRealizationDiagnostic[] = [];
  diagnostics.push(...validateTargetMatcherAvailability(problem));

  if (hasRequiredUnsupportedTarget(problem, diagnostics)) {
    return unknownResult({
      problem,
      diagnostics
    });
  }

  if (problem.freeFields.length > searchPolicy.maxFreeFields) {
    return unknownResult({
      problem,
      diagnostics: [
        diagnostic(
          "warning",
          "free_field_count_exceeds_cap",
          `Free field count (${problem.freeFields.length}) exceeds maxFreeFields (${searchPolicy.maxFreeFields}).`
        )
      ]
    });
  }

  if (problem.evaluations.length > searchPolicy.maxEvaluations) {
    return unknownResult({
      problem,
      diagnostics: [
        diagnostic(
          "warning",
          "evaluation_count_exceeds_cap",
          `Evaluation count (${problem.evaluations.length}) exceeds maxEvaluations (${searchPolicy.maxEvaluations}).`
        )
      ]
    });
  }

  const baseValidation = validateSmashBoxParameterSet(problem.baseParameterSet);
  if (!baseValidation.success) {
    return invalidResult({
      problem,
      diagnostics: baseValidation.issues.map((issue) =>
        diagnostic(
          "error",
          "invalid_base_parameter_set",
          `${issue.path}: ${issue.message}`
        )
      )
    });
  }

  const enumeratedFields = enumerateFreeFields(problem.freeFields, diagnostics);
  if (diagnostics.some((item) => item.severity === "error")) {
    return invalidResult({
      problem,
      diagnostics
    });
  }

  const candidateCountTotal = enumeratedFields.reduce(
    (total, field) => total * field.values.length,
    1
  );

  if (candidateCountTotal > searchPolicy.maxCandidates) {
    return {
      problemId: problem.problemId,
      feasibility: "unknown_not_exhaustive",
      candidates: [],
      diagnostics: [
        ...diagnostics,
        diagnostic(
          "warning",
          "search_space_exceeds_cap",
          `Candidate search space (${candidateCountTotal}) exceeds maxCandidates (${searchPolicy.maxCandidates}).`
        )
      ],
      searchStats: {
        freeFieldCount: problem.freeFields.length,
        candidateCountEvaluated: 0,
        candidateCountTotal,
        stoppedEarly: false
      }
    };
  }

  const candidates: SmashBoxRestrictedRealizationCandidate[] = [];
  let candidateCountEvaluated = 0;
  let stoppedEarly = false;

  for (const assignments of enumerateAssignments(enumeratedFields)) {
    candidateCountEvaluated += 1;
    const candidateParameterSet = applyAssignments(
      problem.baseParameterSet,
      assignments
    );
    const candidate = evaluateCandidate({
      assignments,
      candidateIndex: candidateCountEvaluated,
      diagnostics,
      evaluations: problem.evaluations,
      parameterSet: candidateParameterSet,
      targetMatcher: problem.targetMatcher
    });

    candidates.push(candidate);

    if (
      searchPolicy.stopAfterFirstExact &&
      candidate.failedRequired.length === 0
    ) {
      stoppedEarly = true;
      break;
    }
  }

  const sortedCandidates = candidates
    .sort(compareRestrictedCandidates)
    .slice(0, searchPolicy.maxReturnedCandidates ?? 25);

  return {
    problemId: problem.problemId,
    feasibility: determineFeasibility(problem.evaluations, candidates, diagnostics),
    candidates: sortedCandidates,
    diagnostics,
    searchStats: {
      freeFieldCount: problem.freeFields.length,
      candidateCountEvaluated,
      candidateCountTotal,
      stoppedEarly
    }
  };
}

export function enumerateSmashBoxUint8Domain(
  domain: SmashBoxUint8Domain | undefined
): readonly number[] {
  if (domain?.values !== undefined) {
    return Array.from(new Set(domain.values)).sort((left, right) => left - right);
  }

  const min = domain?.min ?? 0;
  const max = domain?.max ?? 255;
  const values: number[] = [];

  for (let value = min; value <= max; value += 1) {
    values.push(value);
  }

  return values;
}

function enumerateFreeFields(
  freeFields: readonly SmashBoxFreeField[],
  diagnostics: SmashBoxRestrictedRealizationDiagnostic[]
): readonly EnumeratedField[] {
  return freeFields.map((freeField) => {
    if (!isSmashBoxParameterFieldPath(freeField.path)) {
      diagnostics.push(
        diagnostic(
          "error",
          "invalid_free_field_path",
          `Free field ${freeField.fieldId} uses unsupported path ${freeField.path}.`,
          freeField.fieldId
        )
      );
    }

    const values = enumerateSmashBoxUint8Domain(freeField.valueDomain);
    const domainDiagnostics = validateUint8Domain(freeField, values);
    diagnostics.push(...domainDiagnostics);

    return {
      freeField,
      values
    };
  });
}

function validateUint8Domain(
  freeField: SmashBoxFreeField,
  values: readonly number[]
): readonly SmashBoxRestrictedRealizationDiagnostic[] {
  const diagnostics: SmashBoxRestrictedRealizationDiagnostic[] = [];
  const domain = freeField.valueDomain;

  if (
    domain?.values === undefined &&
    domain?.min !== undefined &&
    domain?.max !== undefined &&
    domain.min > domain.max
  ) {
    diagnostics.push(
      diagnostic(
        "error",
        "invalid_uint8_domain_range",
        `Free field ${freeField.fieldId} has min greater than max.`,
        freeField.fieldId
      )
    );
  }

  for (const value of values) {
    if (!Number.isInteger(value) || value < 0 || value > 255) {
      diagnostics.push(
        diagnostic(
          "error",
          "invalid_uint8_domain_value",
          `Free field ${freeField.fieldId} has non-uint8 value ${value}.`,
          freeField.fieldId
        )
      );
    }
  }

  return diagnostics;
}

function* enumerateAssignments(
  fields: readonly EnumeratedField[],
  fieldIndex = 0,
  currentAssignments: FieldAssignment[] = []
): Generator<readonly FieldAssignment[]> {
  if (fieldIndex >= fields.length) {
    yield currentAssignments.map((assignment) => ({ ...assignment }));
    return;
  }

  const field = fields[fieldIndex];
  if (field === undefined) {
    return;
  }

  for (const value of field.values) {
    currentAssignments.push({
      freeField: field.freeField,
      value
    });
    yield* enumerateAssignments(fields, fieldIndex + 1, currentAssignments);
    currentAssignments.pop();
  }
}

function applyAssignments(
  baseParameterSet: SmashBoxParameterSet,
  assignments: readonly FieldAssignment[]
): SmashBoxParameterSet {
  const parameterSet = cloneParameterSet(baseParameterSet);

  for (const assignment of assignments) {
    writeParameterField(
      parameterSet,
      assignment.freeField.bank,
      assignment.freeField.path,
      assignment.value
    );
  }

  return parameterSet;
}

function evaluateCandidate({
  assignments,
  candidateIndex,
  diagnostics,
  evaluations,
  parameterSet,
  targetMatcher
}: {
  assignments: readonly FieldAssignment[];
  candidateIndex: number;
  diagnostics: SmashBoxRestrictedRealizationDiagnostic[];
  evaluations: readonly SmashBoxRestrictedEvaluationRequirement[];
  parameterSet: SmashBoxParameterSet;
  targetMatcher: SmashBoxRestrictedRealizationProblem["targetMatcher"];
}): SmashBoxRestrictedRealizationCandidate {
  const evaluated = evaluations.map((requirement) => {
    const result = evaluateSmashBoxLeftStick(parameterSet, requirement.input);
    const matchResult = matchRequirementTarget({
      diagnostics,
      rawCoord: result.rawCoord,
      requirement,
      targetMatcher
    });

    return {
      requirementId: requirement.requirementId,
      rawCoord: result.rawCoord,
      matched: matchResult.matched,
      matchKind: matchResult.matchKind,
      ...(matchResult.outputId === undefined
        ? {}
        : { outputId: matchResult.outputId }),
      notes: matchResult.notes
    };
  });
  const satisfiedRequired = evaluations.filter(
    (requirement) =>
      requirement.required &&
      evaluated.some(
        (item) => item.requirementId === requirement.requirementId && item.matched
      )
  ).length;
  const satisfiedOptional = evaluations.filter(
    (requirement) =>
      !requirement.required &&
      evaluated.some(
        (item) => item.requirementId === requirement.requirementId && item.matched
      )
  ).length;
  const failedRequired = evaluations
    .filter(
      (requirement) =>
        requirement.required &&
        !evaluated.some(
          (item) => item.requirementId === requirement.requirementId && item.matched
        )
    )
    .map((requirement) => requirement.requirementId);

  return {
    candidateId: `candidate-${candidateIndex}`,
    assignedValues: assignments.map((assignment) => ({
      fieldId: assignment.freeField.fieldId,
      value: assignment.value
    })),
    satisfiedRequired,
    satisfiedOptional,
    failedRequired,
    evaluated,
    score:
      satisfiedRequired * 1000 +
      satisfiedOptional * 100 -
      failedRequired.length * 10000
  };
}

function determineFeasibility(
  evaluations: readonly SmashBoxRestrictedEvaluationRequirement[],
  candidates: readonly SmashBoxRestrictedRealizationCandidate[],
  diagnostics: readonly SmashBoxRestrictedRealizationDiagnostic[]
): SmashBoxRestrictedRealizationFeasibility {
  const requiredCount = evaluations.filter((evaluation) => evaluation.required).length;

  if (hasRequiredUnsupportedTargetEvaluation(evaluations, diagnostics)) {
    return "unknown_not_exhaustive";
  }

  if (
    diagnostics.some(
      (diagnostic) =>
        diagnostic.code === "target_matcher_error" &&
        diagnostic.requirementId !== undefined &&
        evaluations.some(
          (evaluation) =>
            evaluation.required &&
            evaluation.requirementId === diagnostic.requirementId
        )
    )
  ) {
    return "unknown_not_exhaustive";
  }

  if (candidates.some((candidate) => candidate.failedRequired.length === 0)) {
    return "exact";
  }

  if (
    candidates.some(
      (candidate) =>
        candidate.satisfiedRequired > 0 || candidate.satisfiedOptional > 0
    )
  ) {
    return "partial";
  }

  return "infeasible";
}

function matchRequirementTarget({
  diagnostics,
  rawCoord,
  requirement,
  targetMatcher
}: {
  requirement: SmashBoxRestrictedEvaluationRequirement;
  rawCoord: RawCoord;
  targetMatcher: SmashBoxRestrictedRealizationProblem["targetMatcher"];
  diagnostics: SmashBoxRestrictedRealizationDiagnostic[];
}): SmashBoxRestrictedMatchResult {
  if (requirement.target.kind === "raw") {
    return {
      matched: rawCoordsEqual(rawCoord, requirement.target.rawCoord),
      matchKind: "exact_raw",
      notes: []
    };
  }

  if (targetMatcher === undefined) {
    return {
      matched: false,
      matchKind:
        requirement.target.kind === "output_id"
          ? "lookup_unavailable"
          : "unsupported_target",
      notes: ["Target matcher was not provided."]
    };
  }

  try {
    return targetMatcher({
      requirementId: requirement.requirementId,
      target: requirement.target,
      rawCoord
    });
  } catch (error) {
    diagnostics.push(
      diagnostic(
        "error",
        "target_matcher_error",
        `Target matcher failed for requirement ${requirement.requirementId}: ${error instanceof Error ? error.message : String(error)}`,
        undefined,
        requirement.requirementId
      )
    );

    return {
      matched: false,
      matchKind: "lookup_unavailable",
      notes: ["Target matcher threw an error."]
    };
  }
}

function validateTargetMatcherAvailability(
  problem: SmashBoxRestrictedRealizationProblem
): readonly SmashBoxRestrictedRealizationDiagnostic[] {
  if (problem.targetMatcher !== undefined) {
    return [];
  }

  return problem.evaluations.flatMap((requirement) => {
    if (requirement.target.kind === "raw") {
      return [];
    }

    const code =
      requirement.target.kind === "output_id"
        ? "output_id_target_requires_matcher"
        : "custom_target_requires_matcher";

    return [
      diagnostic(
        requirement.required ? "warning" : "info",
        code,
        `Requirement ${requirement.requirementId} uses ${requirement.target.kind} target matching but no targetMatcher was provided.`,
        undefined,
        requirement.requirementId
      ),
      diagnostic(
        requirement.required ? "warning" : "info",
        "target_matcher_required",
        `Requirement ${requirement.requirementId} requires an injected target matcher.`,
        undefined,
        requirement.requirementId
      )
    ];
  });
}

function hasRequiredUnsupportedTarget(
  problem: SmashBoxRestrictedRealizationProblem,
  diagnostics: readonly SmashBoxRestrictedRealizationDiagnostic[]
): boolean {
  return hasRequiredUnsupportedTargetEvaluation(problem.evaluations, diagnostics);
}

function hasRequiredUnsupportedTargetEvaluation(
  evaluations: readonly SmashBoxRestrictedEvaluationRequirement[],
  diagnostics: readonly SmashBoxRestrictedRealizationDiagnostic[]
): boolean {
  return diagnostics.some(
    (diagnostic) =>
      (diagnostic.code === "target_matcher_required" ||
        diagnostic.code === "output_id_target_requires_matcher" ||
        diagnostic.code === "custom_target_requires_matcher") &&
      diagnostic.requirementId !== undefined &&
      evaluations.some(
        (evaluation) =>
          evaluation.required && evaluation.requirementId === diagnostic.requirementId
      )
  );
}

function compareRestrictedCandidates(
  left: SmashBoxRestrictedRealizationCandidate,
  right: SmashBoxRestrictedRealizationCandidate
): number {
  return (
    Number(right.failedRequired.length === 0) -
      Number(left.failedRequired.length === 0) ||
    right.satisfiedRequired - left.satisfiedRequired ||
    right.satisfiedOptional - left.satisfiedOptional ||
    right.score - left.score ||
    compareAssignedValues(left.assignedValues, right.assignedValues) ||
    left.candidateId.localeCompare(right.candidateId)
  );
}

function compareAssignedValues(
  left: SmashBoxRestrictedRealizationCandidate["assignedValues"],
  right: SmashBoxRestrictedRealizationCandidate["assignedValues"]
): number {
  const length = Math.min(left.length, right.length);

  for (let index = 0; index < length; index += 1) {
    const leftValue = left[index];
    const rightValue = right[index];

    if (leftValue === undefined || rightValue === undefined) {
      continue;
    }

    const fieldComparison = leftValue.fieldId.localeCompare(rightValue.fieldId);
    if (fieldComparison !== 0) {
      return fieldComparison;
    }

    if (leftValue.value !== rightValue.value) {
      return leftValue.value - rightValue.value;
    }
  }

  return left.length - right.length;
}

function writeParameterField(
  parameterSet: SmashBoxParameterSet,
  bank: keyof SmashBoxParameterSet,
  path: SmashBoxParameterFieldPath,
  value: number
): void {
  const segments = path.split(".");
  let current: Record<string, unknown> = parameterSet[bank] as unknown as Record<
    string,
    unknown
  >;

  for (const segment of segments.slice(0, -1)) {
    current = current[segment] as Record<string, unknown>;
  }

  const finalSegment = segments[segments.length - 1];
  if (finalSegment !== undefined) {
    current[finalSegment] = value;
  }
}

function cloneParameterSet(
  parameterSet: SmashBoxParameterSet
): SmashBoxParameterSet {
  return JSON.parse(JSON.stringify(parameterSet)) as SmashBoxParameterSet;
}

function rawCoordsEqual(left: RawCoord, right: RawCoord): boolean {
  return left.raw_x === right.raw_x && left.raw_y === right.raw_y;
}

function isSmashBoxParameterFieldPath(
  path: string
): path is SmashBoxParameterFieldPath {
  return smashBoxParameterFieldPaths.includes(
    path as SmashBoxParameterFieldPath
  );
}

function invalidResult({
  diagnostics,
  problem
}: {
  problem: SmashBoxRestrictedRealizationProblem;
  diagnostics: readonly SmashBoxRestrictedRealizationDiagnostic[];
}): SmashBoxRestrictedRealizationResult {
  return {
    problemId: problem.problemId,
    feasibility: "infeasible",
    candidates: [],
    diagnostics,
    searchStats: {
      freeFieldCount: problem.freeFields.length,
      candidateCountEvaluated: 0,
      stoppedEarly: false
    }
  };
}

function unknownResult({
  diagnostics,
  problem
}: {
  problem: SmashBoxRestrictedRealizationProblem;
  diagnostics: readonly SmashBoxRestrictedRealizationDiagnostic[];
}): SmashBoxRestrictedRealizationResult {
  return {
    problemId: problem.problemId,
    feasibility: "unknown_not_exhaustive",
    candidates: [],
    diagnostics,
    searchStats: {
      freeFieldCount: problem.freeFields.length,
      candidateCountEvaluated: 0,
      stoppedEarly: false
    }
  };
}

function diagnostic(
  severity: SmashBoxRestrictedRealizationDiagnostic["severity"],
  code: string,
  message: string,
  fieldId?: string,
  requirementId?: string
): SmashBoxRestrictedRealizationDiagnostic {
  return {
    severity,
    code,
    message,
    ...(fieldId === undefined ? {} : { fieldId }),
    ...(requirementId === undefined ? {} : { requirementId })
  };
}
