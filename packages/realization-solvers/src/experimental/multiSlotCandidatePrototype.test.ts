// @ts-nocheck
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  runExperimentalMultiSlotCandidatePrototype,
  type ExperimentalDuplicatePolicy,
  type ExperimentalLockedAssignment,
  type ExperimentalMultiSlotPrototypeQuery,
  type ExperimentalPrototypeResult,
  type ExperimentalRawCoord,
  type ExperimentalSlotCandidate,
  type ExperimentalSlotId,
  type ExperimentalSlotRequirement
} from "../index.js";

const slotLeft: ExperimentalSlotId = {
  modifierId: "modifier-1",
  directionId: 4
};
const slotNeutral: ExperimentalSlotId = {
  modifierId: "modifier-1",
  directionId: 5
};
const slotRight: ExperimentalSlotId = {
  modifierId: "modifier-1",
  directionId: 6
};

describe("runExperimentalMultiSlotCandidatePrototype", () => {
  it("returns a deterministic one-slot result from supplied candidate scores", () => {
    const result = expectFeasible(
      runExperimentalMultiSlotCandidatePrototype(
        query({
          slots: [slotRight],
          candidates: [
            candidate({
              candidateId: "right-low",
              slotId: slotRight,
              rawCoord: raw(130, 128),
              score: 1
            }),
            candidate({
              candidateId: "right-high",
              slotId: slotRight,
              rawCoord: raw(140, 128),
              score: 3
            })
          ]
        })
      )
    );

    expect(result.selected.totalScore).toBe(3);
    expect(result.selected.assignments).toMatchObject([
      {
        candidateId: "right-high",
        score: 3,
        candidateOrder: 1,
        locked: false
      }
    ]);
    expect(result.trace.scoringRule).toBe("sum_supplied_candidate_scores");
  });

  it("combines two slots into a feasible highest-score composition", () => {
    const result = expectFeasible(
      runExperimentalMultiSlotCandidatePrototype(
        query({
          slots: [slotLeft, slotRight],
          candidates: [
            candidate({
              candidateId: "left-low",
              slotId: slotLeft,
              rawCoord: raw(90, 128),
              score: 1
            }),
            candidate({
              candidateId: "left-high",
              slotId: slotLeft,
              rawCoord: raw(80, 128),
              score: 5
            }),
            candidate({
              candidateId: "right-only",
              slotId: slotRight,
              rawCoord: raw(176, 128),
              score: 7
            })
          ]
        })
      )
    );

    expect(result.selected.totalScore).toBe(12);
    expect(result.selected.assignments.map((assignment) => assignment.candidateId)).toEqual([
      "left-high",
      "right-only"
    ]);
    expect(result.trace.theoreticalCombinationCount).toBe(2);
    expect(result.trace.inspectedCombinationCount).toBe(2);
  });

  it("honors a locked assignment before free candidate composition", () => {
    const result = expectFeasible(
      runExperimentalMultiSlotCandidatePrototype(
        query({
          slots: [slotRight],
          candidates: [
            candidate({
              candidateId: "right-higher-score",
              slotId: slotRight,
              rawCoord: raw(180, 128),
              score: 10
            }),
            candidate({
              candidateId: "right-locked",
              slotId: slotRight,
              rawCoord: raw(170, 128),
              score: 1
            })
          ],
          lockedAssignments: [
            {
              slotId: slotRight,
              candidateId: "right-locked",
              reason: "prototype_fixture"
            }
          ]
        })
      )
    );

    expect(result.selected.totalScore).toBe(1);
    expect(result.selected.assignments).toMatchObject([
      {
        candidateId: "right-locked",
        locked: true,
        candidateOrder: 1
      }
    ]);
    expect(result.trace.candidateCounts).toMatchObject([
      {
        lockedCandidateId: "right-locked"
      }
    ]);
  });

  it("reports infeasible when a locked assignment references a missing candidate", () => {
    const result = expectInfeasible(
      runExperimentalMultiSlotCandidatePrototype(
        query({
          slots: [slotRight],
          candidates: [
            candidate({
              candidateId: "right-present",
              slotId: slotRight,
              rawCoord: raw(170, 128),
              score: 1
            })
          ],
          lockedAssignments: [
            {
              slotId: slotRight,
              candidateId: "right-missing",
              reason: "user_locked"
            }
          ]
        })
      )
    );

    expect(result.conflicts.map((conflict) => conflict.kind)).toContain(
      "locked_candidate_missing"
    );
    expect(result.trace.inspectedCombinationCount).toBe(0);
  });

  it("rejects duplicate raw coordinates when the raw duplicate policy rejects them", () => {
    const result = expectInfeasible(
      runExperimentalMultiSlotCandidatePrototype(
        query({
          slots: [slotLeft, slotRight],
          duplicateRawPolicy: "reject",
          candidates: [
            candidate({
              candidateId: "left-shared-raw",
              slotId: slotLeft,
              rawCoord: raw(120, 128),
              score: 1
            }),
            candidate({
              candidateId: "right-shared-raw",
              slotId: slotRight,
              rawCoord: raw(120, 128),
              score: 1
            })
          ]
        })
      )
    );

    expect(result.conflicts.map((conflict) => conflict.kind)).toContain(
      "duplicate_raw_coord"
    );
    expect(result.trace.inspectedCombinationCount).toBe(1);
  });

  it("allows duplicate raw coordinates when the raw duplicate policy allows them", () => {
    const result = expectFeasible(
      runExperimentalMultiSlotCandidatePrototype(
        query({
          slots: [slotLeft, slotRight],
          duplicateRawPolicy: "allow",
          candidates: [
            candidate({
              candidateId: "left-shared-raw",
              slotId: slotLeft,
              rawCoord: raw(120, 128),
              score: 1
            }),
            candidate({
              candidateId: "right-shared-raw",
              slotId: slotRight,
              rawCoord: raw(120, 128),
              score: 1
            })
          ]
        })
      )
    );

    expect(result.selected.assignments.map((assignment) => assignment.rawCoord)).toEqual([
      raw(120, 128),
      raw(120, 128)
    ]);
    expect(result.conflicts).toEqual([]);
  });

  it("rejects duplicate output_id values when the output duplicate policy rejects them", () => {
    const result = expectInfeasible(
      runExperimentalMultiSlotCandidatePrototype(
        query({
          slots: [slotLeft, slotRight],
          duplicateOutputIdPolicy: "reject",
          candidates: [
            candidate({
              candidateId: "left-shared-output",
              slotId: slotLeft,
              rawCoord: raw(110, 128),
              outputId: "output-shared",
              score: 1
            }),
            candidate({
              candidateId: "right-shared-output",
              slotId: slotRight,
              rawCoord: raw(146, 128),
              outputId: "output-shared",
              score: 1
            })
          ]
        })
      )
    );

    expect(result.conflicts.map((conflict) => conflict.kind)).toContain(
      "duplicate_output_id"
    );
  });

  it("allows duplicate output_id values when the output duplicate policy allows them", () => {
    const result = expectFeasible(
      runExperimentalMultiSlotCandidatePrototype(
        query({
          slots: [slotLeft, slotRight],
          duplicateOutputIdPolicy: "allow",
          candidates: [
            candidate({
              candidateId: "left-shared-output",
              slotId: slotLeft,
              rawCoord: raw(110, 128),
              outputId: "output-shared",
              score: 1
            }),
            candidate({
              candidateId: "right-shared-output",
              slotId: slotRight,
              rawCoord: raw(146, 128),
              outputId: "output-shared",
              score: 1
            })
          ]
        })
      )
    );

    expect(result.selected.assignments.map((assignment) => assignment.outputId)).toEqual([
      "output-shared",
      "output-shared"
    ]);
    expect(result.conflicts).toEqual([]);
  });

  it("returns guard_exceeded when the post-cap theoretical count exceeds maxCombinations", () => {
    const result = expectGuardExceeded(
      runExperimentalMultiSlotCandidatePrototype(
        query({
          slots: [slotLeft, slotRight],
          maxCombinations: 3,
          candidates: [
            candidate({
              candidateId: "left-a",
              slotId: slotLeft,
              rawCoord: raw(90, 128),
              score: 1
            }),
            candidate({
              candidateId: "left-b",
              slotId: slotLeft,
              rawCoord: raw(91, 128),
              score: 1
            }),
            candidate({
              candidateId: "right-a",
              slotId: slotRight,
              rawCoord: raw(165, 128),
              score: 1
            }),
            candidate({
              candidateId: "right-b",
              slotId: slotRight,
              rawCoord: raw(166, 128),
              score: 1
            })
          ]
        })
      )
    );

    expect(result.trace.theoreticalCombinationCount).toBe(4);
    expect(result.trace.inspectedCombinationCount).toBe(0);
    expect(result.conflicts.map((conflict) => conflict.kind)).toContain(
      "max_combinations_exceeded"
    );
  });

  it("breaks score ties by stable candidate order tuple", () => {
    const result = expectFeasible(
      runExperimentalMultiSlotCandidatePrototype(
        query({
          slots: [slotLeft, slotRight],
          candidates: [
            candidate({
              candidateId: "left-early",
              slotId: slotLeft,
              rawCoord: raw(90, 128),
              score: 1
            }),
            candidate({
              candidateId: "left-late",
              slotId: slotLeft,
              rawCoord: raw(91, 128),
              score: 1
            }),
            candidate({
              candidateId: "right-early",
              slotId: slotRight,
              rawCoord: raw(165, 128),
              score: 1
            }),
            candidate({
              candidateId: "right-late",
              slotId: slotRight,
              rawCoord: raw(166, 128),
              score: 1
            })
          ]
        })
      )
    );

    expect(
      result.combinations.map((combination) =>
        combination.assignments.map((assignment) => assignment.candidateId)
      )
    ).toEqual([
      ["left-early", "right-early"],
      ["left-early", "right-late"],
      ["left-late", "right-early"],
      ["left-late", "right-late"]
    ]);
    expect(result.selected.tieBreakKey).toEqual([0, 0]);
  });

  it("reports an empty required slot as infeasible", () => {
    const result = expectInfeasible(
      runExperimentalMultiSlotCandidatePrototype(
        query({
          slots: [slotNeutral],
          candidates: []
        })
      )
    );

    expect(result.conflicts.map((conflict) => conflict.kind)).toContain(
      "missing_required_slot"
    );
    expect(result.trace.theoreticalCombinationCount).toBe(0);
  });

  it("does not import production app or UI modules", () => {
    const sourceText = readFileSync(
      fileURLToPath(new URL("./multiSlotCandidatePrototype.ts", import.meta.url)),
      "utf8"
    );
    const importLines = sourceText
      .split("\n")
      .filter((line) => line.trim().startsWith("import "));
    const forbiddenSnippets = [
      ["@senscope", "solver"].join("/"),
      ["apps", "web"].join("/"),
      "SingleSlotSolverPanel",
      "ProfileExportActions",
      "ProfilePanel",
      "localStorage",
      "fetch("
    ];

    expect(importLines).toEqual([]);
    for (const forbiddenSnippet of forbiddenSnippets) {
      expect(sourceText).not.toContain(forbiddenSnippet);
    }
  });
});

function query(input: {
  slots: readonly ExperimentalSlotId[];
  candidates: readonly ExperimentalSlotCandidate[];
  lockedAssignments?: readonly ExperimentalLockedAssignment[];
  duplicateRawPolicy?: ExperimentalDuplicatePolicy;
  duplicateOutputIdPolicy?: ExperimentalDuplicatePolicy;
  maxCombinations?: number;
}): ExperimentalMultiSlotPrototypeQuery {
  const baseQuery = {
    queryId: "experimental-query",
    slots: input.slots.map((slotId) => requirement(slotId)),
    candidates: input.candidates,
    duplicateRawPolicy: input.duplicateRawPolicy ?? "allow",
    duplicateOutputIdPolicy: input.duplicateOutputIdPolicy ?? "allow",
    maxCombinations: input.maxCombinations ?? 100
  };

  if (input.lockedAssignments === undefined) {
    return baseQuery;
  }

  return {
    ...baseQuery,
    lockedAssignments: input.lockedAssignments
  };
}

function requirement(slotId: ExperimentalSlotId): ExperimentalSlotRequirement {
  return {
    slotId,
    required: true
  };
}

function candidate(input: {
  candidateId: string;
  slotId: ExperimentalSlotId;
  rawCoord: ExperimentalRawCoord;
  outputId?: string;
  score: number;
}): ExperimentalSlotCandidate {
  const baseCandidate = {
    candidateId: input.candidateId,
    slotId: input.slotId,
    rawCoord: input.rawCoord,
    score: input.score
  };

  if (input.outputId === undefined) {
    return baseCandidate;
  }

  return {
    ...baseCandidate,
    outputId: input.outputId
  };
}

function raw(raw_x: number, raw_y: number): ExperimentalRawCoord {
  return {
    raw_x,
    raw_y
  };
}

function expectFeasible(
  result: ExperimentalPrototypeResult
): Extract<ExperimentalPrototypeResult, { status: "feasible" }> {
  expect(result.status).toBe("feasible");
  if (result.status !== "feasible") {
    throw new Error(`Expected feasible result, received ${result.status}.`);
  }
  return result;
}

function expectInfeasible(
  result: ExperimentalPrototypeResult
): Extract<ExperimentalPrototypeResult, { status: "infeasible" }> {
  expect(result.status).toBe("infeasible");
  if (result.status !== "infeasible") {
    throw new Error(`Expected infeasible result, received ${result.status}.`);
  }
  return result;
}

function expectGuardExceeded(
  result: ExperimentalPrototypeResult
): Extract<ExperimentalPrototypeResult, { status: "guard_exceeded" }> {
  expect(result.status).toBe("guard_exceeded");
  if (result.status !== "guard_exceeded") {
    throw new Error(`Expected guard_exceeded result, received ${result.status}.`);
  }
  return result;
}
