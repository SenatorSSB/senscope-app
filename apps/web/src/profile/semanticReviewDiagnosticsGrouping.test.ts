import { describe, expect, it } from "vitest";
import type { AssignmentSemanticInspection } from "../realization/semanticAssignmentInspection";
import type { DirectionKey, DirectionOutputKey } from "@senscope/domain";
import { groupProfileSemanticDiagnostics } from "./semanticReviewDiagnosticsGrouping";
import type { ProfileSemanticReview } from "./profileSemanticReview";

describe("semanticReviewDiagnosticsGrouping", () => {
  it("returns an empty grouping when no semantic diagnostics are present", () => {
    const grouped = groupProfileSemanticDiagnostics({
      semanticReview: createSemanticReview([])
    });

    expect(grouped.totalCount).toBe(0);
    expect(grouped.shownCount).toBe(0);
    expect(grouped.hiddenCount).toBe(0);
    expect(grouped.groups).toEqual([]);
  });

  it("groups diagnostics deterministically by bucket", () => {
    const grouped = groupProfileSemanticDiagnostics({
      semanticReview: createSemanticReview([
        createAssignment("modifier-1:5", "Modifier 1", 5, [
          createDiagnostic("assignment_output_id_missing", "missing output")
        ]),
        createAssignment("modifier-1:6", "Modifier 1", 6, [
          createDiagnostic("no_smash_membership_unavailable", "no-smash missing")
        ]),
        createAssignment("modifier-2:5", "Modifier 2", 5, [
          createDiagnostic("movement_membership_unavailable", "movement missing")
        ]),
        createAssignment("modifier-2:6", "Modifier 2", 6, [
          createDiagnostic("assignment_effective_output_missing", "effective output missing")
        ])
      ])
    });

    expect(grouped.groups.map((group) => group.key)).toEqual([
      "unresolved_output_id",
      "no_smash_unavailable",
      "movement_unavailable",
      "other"
    ]);
  });

  it("places unresolved output_id diagnostics in the unresolved bucket", () => {
    const grouped = groupProfileSemanticDiagnostics({
      semanticReview: createSemanticReview([
        createAssignment("modifier-1:6", "Modifier 1", 6, [
          createDiagnostic(
            "assignment_output_id_missing",
            "Saved raw coordinate could not be resolved to a dataset output_id."
          )
        ])
      ])
    });

    expect(grouped.summary.unresolvedOutputIdCount).toBe(1);
    expect(grouped.groups[0]?.diagnostics[0]).toContain("could not be resolved");
  });

  it("routes unknown diagnostics to the other bucket", () => {
    const grouped = groupProfileSemanticDiagnostics({
      semanticReview: createSemanticReview([
        createAssignment("modifier-1:6", "Modifier 1", 6, [
          createDiagnostic("assignment_effective_output_missing", "effective output missing")
        ])
      ])
    });

    expect(grouped.summary.otherCount).toBe(1);
    expect(grouped.groups.find((group) => group.key === "other")?.totalCount).toBe(1);
  });

  it("preserves the original diagnostic text in grouped items", () => {
    const grouped = groupProfileSemanticDiagnostics({
      semanticReview: createSemanticReview([
        createAssignment("modifier-1:6", "Modifier 1", 6, [
          createDiagnostic(
            "movement_membership_unavailable",
            "movement source membership is unavailable [raw text]"
          )
        ])
      ])
    });

    expect(grouped.groups[0]?.diagnostics[0]).toBe(
      "Modifier 1 / 6: movement source membership is unavailable [raw text]"
    );
  });

  it("reports hidden diagnostics count when capped", () => {
    const grouped = groupProfileSemanticDiagnostics({
      semanticReview: createSemanticReview([
        createAssignment("modifier-1:5", "Modifier 1", 5, [
          createDiagnostic("assignment_output_id_missing", "missing output")
        ]),
        createAssignment("modifier-1:6", "Modifier 1", 6, [
          createDiagnostic("assignment_output_id_missing", "missing output 2")
        ]),
        createAssignment("modifier-2:5", "Modifier 2", 5, [
          createDiagnostic("assignment_output_id_missing", "missing output 3")
        ])
      ]),
      cap: 2
    });

    expect(grouped.totalCount).toBe(3);
    expect(grouped.shownCount).toBe(2);
    expect(grouped.hiddenCount).toBe(1);
  });

  it("clamps diagnostic cap to at least one item", () => {
    const grouped = groupProfileSemanticDiagnostics({
      semanticReview: createSemanticReview([
        createAssignment("modifier-1:5", "Modifier 1", 5, [
          createDiagnostic("assignment_output_id_missing", "missing output")
        ]),
        createAssignment("modifier-1:6", "Modifier 1", 6, [
          createDiagnostic("assignment_output_id_missing", "missing output 2")
        ])
      ]),
      cap: 0
    });

    expect(grouped.cap).toBe(1);
    expect(grouped.shownCount).toBe(1);
    expect(grouped.hiddenCount).toBe(1);
  });

  it("prefers structured assignment diagnostics over fallback semantic review strings", () => {
    const semanticReview = createSemanticReview([
      createAssignment("modifier-1:5", "Modifier 1", 5, [
        createDiagnostic("assignment_output_id_missing", "structured missing output")
      ])
    ]);
    const grouped = groupProfileSemanticDiagnostics({
      semanticReview: {
        ...semanticReview,
        diagnostics: ["fallback unresolved output_id message"]
      }
    });

    expect(grouped.groups[0]?.diagnostics[0]).toContain("structured missing output");
    expect(grouped.groups[0]?.diagnostics[0]).not.toContain("fallback unresolved");
  });

  it("uses fallback string diagnostics only when structured assignment diagnostics are absent", () => {
    const grouped = groupProfileSemanticDiagnostics({
      semanticReview: createSemanticReview([])
    });

    const fallback = groupProfileSemanticDiagnostics({
      semanticReview: {
        ...createSemanticReview([]),
        diagnostics: [
          "Modifier 1 / 5: unresolved output_id missing",
          "Modifier 1 / 6: standing grounded movement source unavailable"
        ]
      }
    });

    expect(grouped.totalCount).toBe(0);
    expect(fallback.totalCount).toBe(2);
    expect(fallback.groups.map((group) => group.key)).toEqual([
      "unresolved_output_id",
      "movement_unavailable"
    ]);
  });

  it("groups both movement source and movement membership unavailable diagnostics together", () => {
    const grouped = groupProfileSemanticDiagnostics({
      semanticReview: createSemanticReview([
        createAssignment("modifier-1:5", "Modifier 1", 5, [
          createDiagnostic("movement_source_unavailable", "source unavailable")
        ]),
        createAssignment("modifier-1:6", "Modifier 1", 6, [
          createDiagnostic("movement_membership_unavailable", "membership unavailable")
        ])
      ])
    });

    const movementGroup = grouped.groups.find(
      (group) => group.key === "movement_unavailable"
    );
    expect(movementGroup?.totalCount).toBe(2);
    expect(grouped.summary.movementUnavailableCount).toBe(2);
  });

  it("keeps hidden diagnostic counts globally capped and transparent across groups", () => {
    const grouped = groupProfileSemanticDiagnostics({
      semanticReview: createSemanticReview([
        createAssignment("modifier-1:5", "Modifier 1", 5, [
          createDiagnostic("assignment_output_id_missing", "output missing")
        ]),
        createAssignment("modifier-1:6", "Modifier 1", 6, [
          createDiagnostic("no_smash_membership_unavailable", "no-smash missing")
        ]),
        createAssignment("modifier-2:5", "Modifier 2", 5, [
          createDiagnostic("movement_source_unavailable", "source missing")
        ]),
        createAssignment("modifier-2:6", "Modifier 2", 6, [
          createDiagnostic("assignment_effective_output_missing", "other warning")
        ])
      ]),
      cap: 3
    });

    expect(grouped.totalCount).toBe(4);
    expect(grouped.shownCount).toBe(3);
    expect(grouped.hiddenCount).toBe(1);
    expect(grouped.groups.reduce((count, group) => count + group.diagnostics.length, 0)).toBe(3);
  });
});

function createDiagnostic(code: AssignmentSemanticInspection["diagnostics"][number]["code"], message: string) {
  return {
    severity: "warning" as const,
    code,
    message
  };
}

function createAssignment(
  assignmentId: string,
  modifierLabel: string,
  directionKey: DirectionKey,
  diagnostics: AssignmentSemanticInspection["diagnostics"]
) {
  return {
    assignmentId,
    modifierId: assignmentId.split(":")[0] ?? "modifier-1",
    modifierLabel,
    directionOutputKey: String(directionKey) as DirectionOutputKey,
    directionKey,
    rawCoord: {
      raw_x: 128,
      raw_y: 128
    },
    inspection: {
      rawCoord: {
        raw_x: 128,
        raw_y: 128
      },
      noSmash: {
        available: false,
        excludedByNoSmash: false,
        registryId: "no_smash_grounded_attacks_standing_neutral_left_stick"
      },
      movementOutcomes: [],
      compoundMovementPresetFits: [],
      diagnostics,
      limitations: []
    }
  };
}

function createSemanticReview(
  assignments: ProfileSemanticReview["assignments"]
): ProfileSemanticReview {
  return {
    available: true,
    totalAssignedDirections: assignments.length,
    inspectedAssignmentCount: assignments.length,
    assignmentsWithKnownOutputId: 0,
    assignmentsExcludedByNoSmash: 0,
    compoundPresetSummaries: [],
    groupedSummary: {
      noSmash: {
        excludedCount: 0,
        notExcludedCount: 0,
        unavailableCount: 0,
        unresolvedOutputIdCount: 0
      },
      movementSources: [],
      compoundPresetFits: [],
      warnings: {
        assignmentDiagnosticCount: assignments.reduce(
          (count, assignment) => count + assignment.inspection.diagnostics.length,
          0
        ),
        unresolvedOutputIdCount: 0,
        noSmashUnavailableCount: 0
      }
    },
    assignments,
    diagnostics: assignments.flatMap((assignment) =>
      assignment.inspection.diagnostics.map(
        (diagnostic) => `${assignment.modifierLabel} / ${assignment.directionKey}: ${diagnostic.message}`
      )
    ),
    note: "test"
  };
}
