import { describe, expect, it } from "vitest";
import {
  buildSemanticAssignmentReviewFilterOptionCounts,
  classifyCompoundPresetAssignmentStatus,
  defaultSemanticAssignmentReviewFilterState,
  filterAndSortSemanticAssignmentReviewRows,
  type SemanticAssignmentReviewRow
} from "./semanticAssignmentReviewFilters";

describe("semanticAssignmentReviewFilters", () => {
  it("preserves profile order by default", () => {
    const rows = createRows();

    const filtered = filterAndSortSemanticAssignmentReviewRows({
      rows,
      filters: defaultSemanticAssignmentReviewFilterState
    });

    expect(filtered.map((row) => row.assignmentId)).toEqual([
      "modifier-1:5",
      "modifier-1:6",
      "modifier-2:5",
      "modifier-2:6"
    ]);
  });

  it("filters no-smash status including unresolved/unavailable bucket", () => {
    const rows = createRows();

    const excluded = filterAndSortSemanticAssignmentReviewRows({
      rows,
      filters: {
        ...defaultSemanticAssignmentReviewFilterState,
        noSmash: "excluded"
      }
    });
    expect(excluded.map((row) => row.assignmentId)).toEqual(["modifier-1:5"]);

    const unresolvedOrUnavailable = filterAndSortSemanticAssignmentReviewRows({
      rows,
      filters: {
        ...defaultSemanticAssignmentReviewFilterState,
        noSmash: "unavailable_or_unresolved"
      }
    });
    expect(unresolvedOrUnavailable.map((row) => row.assignmentId)).toEqual([
      "modifier-1:6"
    ]);
  });

  it("matches movement any-matched without collapsing contexts", () => {
    const rows = createRows();

    const anyMatched = filterAndSortSemanticAssignmentReviewRows({
      rows,
      filters: {
        ...defaultSemanticAssignmentReviewFilterState,
        movement: "any_matched"
      }
    });

    expect(anyMatched.map((row) => row.assignmentId)).toEqual([
      "modifier-1:5",
      "modifier-2:6"
    ]);
  });

  it("routes movement unavailable/unresolved rows including missing output_id", () => {
    const rows = createRows();

    const unavailable = filterAndSortSemanticAssignmentReviewRows({
      rows,
      filters: {
        ...defaultSemanticAssignmentReviewFilterState,
        movement: "unavailable_or_unresolved"
      }
    });

    expect(unavailable.map((row) => row.assignmentId)).toEqual([
      "modifier-1:6",
      "modifier-2:6"
    ]);
    expect(unavailable.some((row) => row.assignmentId === "modifier-1:6")).toBe(true);
  });

  it("distinguishes compound preset full/partial/not matched/not evaluable", () => {
    expect(classifyCompoundPresetAssignmentStatus(["fully_matched"]))
      .toBe("fully_matched");
    expect(
      classifyCompoundPresetAssignmentStatus(["fully_matched", "not_matched"])
    ).toBe("partial");
    expect(classifyCompoundPresetAssignmentStatus(["not_matched", "not_matched"]))
      .toBe("not_matched");
    expect(classifyCompoundPresetAssignmentStatus(["not_evaluable"]))
      .toBe("not_evaluable");
  });

  it("sorts by direction key deterministically", () => {
    const rows = createRows();

    const sorted = filterAndSortSemanticAssignmentReviewRows({
      rows,
      filters: {
        ...defaultSemanticAssignmentReviewFilterState,
        sort: "direction_key"
      }
    });

    expect(sorted.map((row) => `${row.directionKey}:${row.assignmentId}`)).toEqual([
      "5:modifier-1:5",
      "5:modifier-2:5",
      "6:modifier-1:6",
      "6:modifier-2:6"
    ]);
  });

  it("builds deterministic no-smash/movement/compound filter counts", () => {
    const rows = createRows();

    const first = buildSemanticAssignmentReviewFilterOptionCounts(rows);
    const second = buildSemanticAssignmentReviewFilterOptionCounts(rows);

    expect(first).toEqual(second);
    expect(first.noSmash).toEqual({
      all: 4,
      excluded: 1,
      not_excluded: 2,
      unavailable_or_unresolved: 1
    });
    expect(first.movement).toEqual({
      all: 4,
      any_matched: 2,
      none_matched: 1,
      unavailable_or_unresolved: 2
    });
    expect(first.compoundPreset).toEqual({
      all: 4,
      fully_matched: 1,
      partial: 1,
      not_matched: 1,
      not_evaluable: 1
    });
  });

  it("returns zero-valued filter option counts for empty row input", () => {
    const counts = buildSemanticAssignmentReviewFilterOptionCounts([]);

    expect(counts.noSmash).toEqual({
      all: 0,
      excluded: 0,
      not_excluded: 0,
      unavailable_or_unresolved: 0
    });
    expect(counts.movement).toEqual({
      all: 0,
      any_matched: 0,
      none_matched: 0,
      unavailable_or_unresolved: 0
    });
    expect(counts.compoundPreset).toEqual({
      all: 0,
      fully_matched: 0,
      partial: 0,
      not_matched: 0,
      not_evaluable: 0
    });
  });

  it("handles rows with no movement statuses deterministically", () => {
    const row: SemanticAssignmentReviewRow = {
      assignmentId: "modifier-1:5",
      modifierId: "modifier-1",
      modifierLabel: "Modifier 1",
      directionKey: 5,
      profileOrder: 0,
      noSmashStatus: "not_excluded",
      movementContextStatuses: [],
      compoundPresetStatuses: ["fully_matched"],
      semanticWarningCount: 0
    };

    expect(
      filterAndSortSemanticAssignmentReviewRows({
        rows: [row],
        filters: {
          ...defaultSemanticAssignmentReviewFilterState,
          movement: "all"
        }
      }).map((item) => item.assignmentId)
    ).toEqual(["modifier-1:5"]);
    expect(
      filterAndSortSemanticAssignmentReviewRows({
        rows: [row],
        filters: {
          ...defaultSemanticAssignmentReviewFilterState,
          movement: "none_matched"
        }
      })
    ).toEqual([]);
    expect(
      filterAndSortSemanticAssignmentReviewRows({
        rows: [row],
        filters: {
          ...defaultSemanticAssignmentReviewFilterState,
          movement: "unavailable_or_unresolved"
        }
      })
    ).toEqual([]);
  });

  it("classifies rows with no compound preset statuses as not evaluable", () => {
    expect(classifyCompoundPresetAssignmentStatus([])).toBe("not_evaluable");
  });

  it("uses profile order as tie-breaker for semantic warning count sort", () => {
    const rows: readonly SemanticAssignmentReviewRow[] = [
      {
        assignmentId: "modifier-1:6",
        modifierId: "modifier-1",
        modifierLabel: "Modifier 1",
        directionKey: 6,
        profileOrder: 2,
        noSmashStatus: "not_excluded",
        movementContextStatuses: ["not_matched"],
        compoundPresetStatuses: ["partially_matched"],
        semanticWarningCount: 5
      },
      {
        assignmentId: "modifier-1:5",
        modifierId: "modifier-1",
        modifierLabel: "Modifier 1",
        directionKey: 5,
        profileOrder: 1,
        noSmashStatus: "not_excluded",
        movementContextStatuses: ["not_matched"],
        compoundPresetStatuses: ["partially_matched"],
        semanticWarningCount: 5
      }
    ];

    const sorted = filterAndSortSemanticAssignmentReviewRows({
      rows,
      filters: {
        ...defaultSemanticAssignmentReviewFilterState,
        sort: "semantic_warning_count"
      }
    });

    expect(sorted.map((row) => row.assignmentId)).toEqual(["modifier-1:5", "modifier-1:6"]);
  });

  it("sorts modifier label case-insensitively and stays stable by direction/profile order", () => {
    const rows: readonly SemanticAssignmentReviewRow[] = [
      {
        assignmentId: "modifier-z:6",
        modifierId: "modifier-z",
        modifierLabel: "alpha",
        directionKey: 6,
        profileOrder: 2,
        noSmashStatus: "not_excluded",
        movementContextStatuses: ["not_matched"],
        compoundPresetStatuses: ["not_matched"],
        semanticWarningCount: 1
      },
      {
        assignmentId: "modifier-a:5",
        modifierId: "modifier-a",
        modifierLabel: "Alpha",
        directionKey: 5,
        profileOrder: 0,
        noSmashStatus: "not_excluded",
        movementContextStatuses: ["not_matched"],
        compoundPresetStatuses: ["not_matched"],
        semanticWarningCount: 1
      },
      {
        assignmentId: "modifier-b:5",
        modifierId: "modifier-b",
        modifierLabel: "beta",
        directionKey: 5,
        profileOrder: 1,
        noSmashStatus: "not_excluded",
        movementContextStatuses: ["not_matched"],
        compoundPresetStatuses: ["not_matched"],
        semanticWarningCount: 1
      }
    ];

    const sorted = filterAndSortSemanticAssignmentReviewRows({
      rows,
      filters: {
        ...defaultSemanticAssignmentReviewFilterState,
        sort: "modifier_label"
      }
    });

    expect(sorted.map((row) => row.assignmentId)).toEqual([
      "modifier-a:5",
      "modifier-z:6",
      "modifier-b:5"
    ]);
  });
});

function createRows(): readonly SemanticAssignmentReviewRow[] {
  return [
    {
      assignmentId: "modifier-1:5",
      modifierId: "modifier-1",
      modifierLabel: "Modifier 1",
      directionKey: 5,
      profileOrder: 0,
      noSmashStatus: "excluded",
      movementContextStatuses: ["matched", "not_matched", "not_matched", "not_matched"],
      compoundPresetStatuses: ["fully_matched"],
      semanticWarningCount: 0
    },
    {
      assignmentId: "modifier-1:6",
      modifierId: "modifier-1",
      modifierLabel: "Modifier 1",
      directionKey: 6,
      profileOrder: 1,
      noSmashStatus: "unresolved_output_id",
      movementContextStatuses: [
        "unresolved_output_id",
        "unresolved_output_id",
        "unresolved_output_id",
        "unresolved_output_id"
      ],
      compoundPresetStatuses: ["not_evaluable"],
      semanticWarningCount: 3
    },
    {
      assignmentId: "modifier-2:5",
      modifierId: "modifier-2",
      modifierLabel: "Modifier 2",
      directionKey: 5,
      profileOrder: 2,
      noSmashStatus: "not_excluded",
      movementContextStatuses: ["not_matched", "not_matched", "not_matched", "not_matched"],
      compoundPresetStatuses: ["not_matched", "not_matched"],
      semanticWarningCount: 1
    },
    {
      assignmentId: "modifier-2:6",
      modifierId: "modifier-2",
      modifierLabel: "Modifier 2",
      directionKey: 6,
      profileOrder: 3,
      noSmashStatus: "not_excluded",
      movementContextStatuses: ["matched", "source_unavailable", "not_matched", "not_matched"],
      compoundPresetStatuses: ["fully_matched", "partially_matched"],
      semanticWarningCount: 2
    }
  ];
}
