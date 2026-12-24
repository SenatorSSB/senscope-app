export type ExperimentalDirectionId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type ExperimentalSlotId = {
  modifierId: string;
  directionId: ExperimentalDirectionId;
};

export type ExperimentalRawCoord = {
  raw_x: number;
  raw_y: number;
};

export type ExperimentalDuplicatePolicy = "allow" | "reject";

export type ExperimentalSlotRequirement = {
  slotId: ExperimentalSlotId;
  required: true;
  candidateCap?: number;
  label?: string;
};

export type ExperimentalSlotCandidate = {
  candidateId: string;
  slotId: ExperimentalSlotId;
  rawCoord: ExperimentalRawCoord;
  outputId?: string;
  score: number;
  explanation?: string;
};

export type ExperimentalLockedAssignment = {
  slotId: ExperimentalSlotId;
  candidateId: string;
  reason: "user_locked" | "prototype_fixture" | "outside_query_scope";
};

export type ExperimentalConflict = {
  conflictId: string;
  severity: "error" | "info";
  kind:
    | "missing_required_slot"
    | "locked_candidate_missing"
    | "locked_candidate_slot_mismatch"
    | "duplicate_raw_coord"
    | "duplicate_output_id"
    | "max_combinations_exceeded"
    | "candidate_cap_removed_all_candidates"
    | "invalid_query";
  scope: readonly ExperimentalSlotId[];
  candidateIds: readonly string[];
  message: string;
};

export type ExperimentalCombination = {
  combinationId: string;
  assignments: readonly {
    slotId: ExperimentalSlotId;
    candidateId: string;
    rawCoord: ExperimentalRawCoord;
    outputId?: string;
    score: number;
    locked: boolean;
    candidateOrder: number;
  }[];
  totalScore: number;
  tieBreakKey: readonly number[];
  explanation: readonly string[];
};

export type ExperimentalPrototypeTrace = {
  queryId: string;
  slotOrder: readonly ExperimentalSlotId[];
  candidateCounts: readonly {
    slotId: ExperimentalSlotId;
    supplied: number;
    afterCap: number;
    lockedCandidateId?: string;
  }[];
  theoreticalCombinationCount: number;
  inspectedCombinationCount: number;
  scoringRule: "sum_supplied_candidate_scores";
  duplicateRawPolicy: ExperimentalDuplicatePolicy;
  duplicateOutputIdPolicy: ExperimentalDuplicatePolicy;
  tieBreakRule: "stable_candidate_order_by_slot_order";
  notes: readonly string[];
};

export type ExperimentalPrototypeResult =
  | {
      status: "feasible";
      queryId: string;
      selected: ExperimentalCombination;
      combinations: readonly ExperimentalCombination[];
      conflicts: readonly ExperimentalConflict[];
      trace: ExperimentalPrototypeTrace;
      profileMutation?: never;
    }
  | {
      status: "infeasible";
      queryId: string;
      selected?: never;
      combinations: readonly [];
      conflicts: readonly ExperimentalConflict[];
      infeasibilityReasons: readonly string[];
      trace: ExperimentalPrototypeTrace;
      profileMutation?: never;
    }
  | {
      status: "guard_exceeded";
      queryId: string;
      selected?: never;
      combinations: readonly [];
      conflicts: readonly ExperimentalConflict[];
      infeasibilityReasons: readonly string[];
      trace: ExperimentalPrototypeTrace;
      profileMutation?: never;
    };

export type ExperimentalMultiSlotPrototypeQuery = {
  queryId: string;
  slots: readonly ExperimentalSlotRequirement[];
  candidates: readonly ExperimentalSlotCandidate[];
  lockedAssignments?: readonly ExperimentalLockedAssignment[];
  duplicateRawPolicy: ExperimentalDuplicatePolicy;
  duplicateOutputIdPolicy: ExperimentalDuplicatePolicy;
  maxCombinations: number;
};

type OrderedCandidate = ExperimentalSlotCandidate & {
  candidateOrder: number;
  locked: boolean;
};

type SlotCandidateSet = {
  slot: ExperimentalSlotRequirement;
  candidates: readonly OrderedCandidate[];
  lockedCandidate: OrderedCandidate | undefined;
};

export function runExperimentalMultiSlotCandidatePrototype(
  query: ExperimentalMultiSlotPrototypeQuery
): ExperimentalPrototypeResult {
  const conflicts: ExperimentalConflict[] = [];
  const notes = [
    "Experimental prototype only; not production optimizer behavior.",
    "Scores are supplied by the caller and summed without hidden heuristics.",
    "Raw coordinates and output_id values remain separate caller-supplied facts."
  ];
  const lockedAssignments = query.lockedAssignments ?? [];
  const lockedBySlot = new Map(
    lockedAssignments.map((assignment) => [
      slotKey(assignment.slotId),
      assignment
    ])
  );

  if (query.maxCombinations < 1 || !Number.isInteger(query.maxCombinations)) {
    conflicts.push(
      conflict({
        conflictId: "invalid-query:max-combinations",
        kind: "invalid_query",
        message: "maxCombinations must be a positive integer."
      })
    );
  }

  const orderedCandidates = query.candidates.map((candidate, index) => ({
    ...candidate,
    candidateOrder: index,
    locked: false
  }));
  const candidatesBySlot = groupCandidatesBySlot(orderedCandidates);
  const slotSets = query.slots.map((slot): SlotCandidateSet => {
    const suppliedCandidates = candidatesBySlot.get(slotKey(slot.slotId)) ?? [];
    const cappedCandidates =
      slot.candidateCap === undefined
        ? suppliedCandidates
        : suppliedCandidates.slice(0, Math.max(0, slot.candidateCap));
    const slotOrderedCandidates = cappedCandidates.map((candidate, index) => ({
      ...candidate,
      candidateOrder: index
    }));
    const lockedAssignment = lockedBySlot.get(slotKey(slot.slotId));
    const lockedCandidate =
      lockedAssignment === undefined
        ? undefined
        : slotOrderedCandidates.find(
            (candidate) => candidate.candidateId === lockedAssignment.candidateId
          );
    const slotCandidates =
      lockedCandidate === undefined
        ? slotOrderedCandidates
        : slotOrderedCandidates.map((candidate) =>
            candidate.candidateId === lockedCandidate.candidateId
              ? { ...candidate, locked: true }
              : candidate
          );

    if (slot.candidateCap !== undefined && slot.candidateCap < 1) {
      conflicts.push(
        conflict({
          conflictId: `candidate-cap-removed-all:${slotKey(slot.slotId)}`,
          kind: "candidate_cap_removed_all_candidates",
          message: "Candidate cap removed every candidate for a required slot.",
          scope: [slot.slotId]
        })
      );
    }

    if (suppliedCandidates.length === 0 || slotOrderedCandidates.length === 0) {
      conflicts.push(
        conflict({
          conflictId: `missing-required-slot:${slotKey(slot.slotId)}`,
          kind: "missing_required_slot",
          message: "Required slot has no available candidates.",
          scope: [slot.slotId]
        })
      );
    }

    if (lockedAssignment !== undefined && lockedCandidate === undefined) {
      const sameCandidateDifferentSlot = orderedCandidates.find(
        (candidate) => candidate.candidateId === lockedAssignment.candidateId
      );
      conflicts.push(
        conflict({
          conflictId: `locked-candidate-missing:${slotKey(slot.slotId)}`,
          kind:
            sameCandidateDifferentSlot === undefined
              ? "locked_candidate_missing"
              : "locked_candidate_slot_mismatch",
          message:
            sameCandidateDifferentSlot === undefined
              ? "Locked assignment references a missing candidate."
              : "Locked assignment references a candidate assigned to a different slot.",
          scope: [slot.slotId],
          candidateIds: [lockedAssignment.candidateId]
        })
      );
    }

    return {
      slot,
      candidates: slotCandidates,
      lockedCandidate:
        lockedCandidate === undefined ? undefined : { ...lockedCandidate, locked: true }
    };
  });

  for (const lockedAssignment of lockedAssignments) {
    if (!query.slots.some((slot) => slotsEqual(slot.slotId, lockedAssignment.slotId))) {
      conflicts.push(
        conflict({
          conflictId: `locked-candidate-outside-query:${slotKey(
            lockedAssignment.slotId
          )}`,
          kind: "locked_candidate_missing",
          message: "Locked assignment references a slot outside the query.",
          scope: [lockedAssignment.slotId],
          candidateIds: [lockedAssignment.candidateId]
        })
      );
    }
  }

  const theoreticalCombinationCount = slotSets.reduce((count, slotSet) => {
    const candidateCount =
      slotSet.lockedCandidate === undefined ? slotSet.candidates.length : 1;
    return count * candidateCount;
  }, 1);
  const traceBase = (): ExperimentalPrototypeTrace => ({
    queryId: query.queryId,
    slotOrder: query.slots.map((slot) => slot.slotId),
    candidateCounts: slotSets.map((slotSet) => ({
      slotId: slotSet.slot.slotId,
      supplied: candidatesBySlot.get(slotKey(slotSet.slot.slotId))?.length ?? 0,
      afterCap: slotSet.candidates.length,
      ...(slotSet.lockedCandidate === undefined
        ? {}
        : { lockedCandidateId: slotSet.lockedCandidate.candidateId })
    })),
    theoreticalCombinationCount,
    inspectedCombinationCount: 0,
    scoringRule: "sum_supplied_candidate_scores",
    duplicateRawPolicy: query.duplicateRawPolicy,
    duplicateOutputIdPolicy: query.duplicateOutputIdPolicy,
    tieBreakRule: "stable_candidate_order_by_slot_order",
    notes
  });

  if (conflicts.some((item) => item.severity === "error")) {
    return {
      status: "infeasible",
      queryId: query.queryId,
      combinations: [],
      conflicts,
      infeasibilityReasons: conflicts.map((item) => item.message),
      trace: traceBase()
    };
  }

  if (theoreticalCombinationCount > query.maxCombinations) {
    const guardConflict = conflict({
      conflictId: "max-combinations-exceeded",
      kind: "max_combinations_exceeded",
      message: `Theoretical combination count (${theoreticalCombinationCount}) exceeds maxCombinations (${query.maxCombinations}).`
    });

    return {
      status: "guard_exceeded",
      queryId: query.queryId,
      combinations: [],
      conflicts: [guardConflict],
      infeasibilityReasons: [guardConflict.message],
      trace: traceBase()
    };
  }

  const combinations: ExperimentalCombination[] = [];
  let inspectedCombinationCount = 0;

  for (const assignmentSet of enumerateAssignmentSets(slotSets)) {
    inspectedCombinationCount += 1;
    const duplicateConflicts = findDuplicateConflicts(query, assignmentSet);

    if (duplicateConflicts.length > 0) {
      conflicts.push(...duplicateConflicts);
      continue;
    }

    combinations.push(buildCombination(combinations.length, assignmentSet));
  }

  const sortedCombinations = combinations.sort(compareCombinations);
  const trace = {
    ...traceBase(),
    inspectedCombinationCount
  };

  if (sortedCombinations.length === 0) {
    return {
      status: "infeasible",
      queryId: query.queryId,
      combinations: [],
      conflicts,
      infeasibilityReasons:
        conflicts.length === 0
          ? ["No feasible combinations were produced."]
          : conflicts.map((item) => item.message),
      trace
    };
  }

  return {
    status: "feasible",
    queryId: query.queryId,
    selected: sortedCombinations[0]!,
    combinations: sortedCombinations,
    conflicts,
    trace
  };
}

function groupCandidatesBySlot(
  candidates: readonly OrderedCandidate[]
): Map<string, OrderedCandidate[]> {
  const grouped = new Map<string, OrderedCandidate[]>();

  for (const candidate of candidates) {
    const key = slotKey(candidate.slotId);
    const slotCandidates = grouped.get(key) ?? [];
    slotCandidates.push(candidate);
    grouped.set(key, slotCandidates);
  }

  return grouped;
}

function* enumerateAssignmentSets(
  slotSets: readonly SlotCandidateSet[],
  selected: readonly OrderedCandidate[] = []
): Generator<readonly OrderedCandidate[]> {
  if (selected.length === slotSets.length) {
    yield selected;
    return;
  }

  const slotSet = slotSets[selected.length]!;
  const candidates =
    slotSet.lockedCandidate === undefined
      ? slotSet.candidates
      : [slotSet.lockedCandidate];

  for (const candidate of candidates) {
    yield* enumerateAssignmentSets(slotSets, [...selected, candidate]);
  }
}

function findDuplicateConflicts(
  query: ExperimentalMultiSlotPrototypeQuery,
  assignments: readonly OrderedCandidate[]
): ExperimentalConflict[] {
  const conflicts: ExperimentalConflict[] = [];

  if (query.duplicateRawPolicy === "reject") {
    conflicts.push(
      ...findDuplicateGroups(assignments, (candidate) => rawCoordKey(candidate.rawCoord)).map(
        (candidates, index) =>
          conflict({
            conflictId: `duplicate-raw:${index}`,
            kind: "duplicate_raw_coord",
            message: "Duplicate raw coordinate selected while duplicateRawPolicy is reject.",
            scope: candidates.map((candidate) => candidate.slotId),
            candidateIds: candidates.map((candidate) => candidate.candidateId)
          })
      )
    );
  }

  if (query.duplicateOutputIdPolicy === "reject") {
    conflicts.push(
      ...findDuplicateGroups(assignments, (candidate) => candidate.outputId).map(
        (candidates, index) =>
          conflict({
            conflictId: `duplicate-output-id:${index}`,
            kind: "duplicate_output_id",
            message: "Duplicate output_id selected while duplicateOutputIdPolicy is reject.",
            scope: candidates.map((candidate) => candidate.slotId),
            candidateIds: candidates.map((candidate) => candidate.candidateId)
          })
      )
    );
  }

  return conflicts;
}

function findDuplicateGroups(
  assignments: readonly OrderedCandidate[],
  keyForCandidate: (candidate: OrderedCandidate) => string | undefined
): OrderedCandidate[][] {
  const grouped = new Map<string, OrderedCandidate[]>();

  for (const assignment of assignments) {
    const key = keyForCandidate(assignment);

    if (key === undefined) {
      continue;
    }

    const group = grouped.get(key) ?? [];
    group.push(assignment);
    grouped.set(key, group);
  }

  return [...grouped.values()].filter((group) => group.length > 1);
}

function buildCombination(
  combinationIndex: number,
  assignments: readonly OrderedCandidate[]
): ExperimentalCombination {
  const combinationAssignments = assignments.map((candidate) => ({
    slotId: candidate.slotId,
    candidateId: candidate.candidateId,
    rawCoord: candidate.rawCoord,
    ...(candidate.outputId === undefined ? {} : { outputId: candidate.outputId }),
    score: candidate.score,
    locked: candidate.locked,
    candidateOrder: candidate.candidateOrder
  }));
  const totalScore = combinationAssignments.reduce(
    (score, assignment) => score + assignment.score,
    0
  );
  const tieBreakKey = combinationAssignments.map(
    (assignment) => assignment.candidateOrder
  );

  return {
    combinationId: `experimental-combination-${combinationIndex + 1}`,
    assignments: combinationAssignments,
    totalScore,
    tieBreakKey,
    explanation: combinationAssignments.map(
      (assignment) =>
        `${slotKey(assignment.slotId)} selected ${assignment.candidateId} with supplied score ${assignment.score}.`
    )
  };
}

function compareCombinations(
  left: ExperimentalCombination,
  right: ExperimentalCombination
): number {
  const scoreDifference = right.totalScore - left.totalScore;

  if (scoreDifference !== 0) {
    return scoreDifference;
  }

  for (let index = 0; index < left.tieBreakKey.length; index += 1) {
    const leftOrder = left.tieBreakKey[index] ?? 0;
    const rightOrder = right.tieBreakKey[index] ?? 0;

    if (leftOrder !== rightOrder) {
      return leftOrder - rightOrder;
    }
  }

  return left.combinationId.localeCompare(right.combinationId);
}

function conflict({
  conflictId,
  kind,
  message,
  scope = [],
  candidateIds = []
}: {
  conflictId: string;
  kind: ExperimentalConflict["kind"];
  message: string;
  scope?: readonly ExperimentalSlotId[];
  candidateIds?: readonly string[];
}): ExperimentalConflict {
  return {
    conflictId,
    severity: "error",
    kind,
    scope,
    candidateIds,
    message
  };
}

function slotsEqual(
  left: ExperimentalSlotId,
  right: ExperimentalSlotId
): boolean {
  return (
    left.modifierId === right.modifierId &&
    left.directionId === right.directionId
  );
}

function slotKey(slotId: ExperimentalSlotId): string {
  return `${slotId.modifierId}:${slotId.directionId}`;
}

function rawCoordKey(rawCoord: ExperimentalRawCoord): string {
  return `${rawCoord.raw_x},${rawCoord.raw_y}`;
}
