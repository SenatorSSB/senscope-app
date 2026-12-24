import type {
  CompoundPresetFitStatus,
  MovementOutcomeContextStatus,
  NoSmashAssignmentStatus
} from "./semanticReviewPresentation";

export type SemanticAssignmentNoSmashFilter =
  | "all"
  | "excluded"
  | "not_excluded"
  | "unavailable_or_unresolved";

export type SemanticAssignmentMovementFilter =
  | "all"
  | "any_matched"
  | "none_matched"
  | "unavailable_or_unresolved";

export type SemanticAssignmentCompoundPresetFilter =
  | "all"
  | "fully_matched"
  | "partial"
  | "not_matched"
  | "not_evaluable";

export type SemanticAssignmentSortMode =
  | "profile_order"
  | "modifier_label"
  | "direction_key"
  | "semantic_warning_count";

export type SemanticAssignmentReviewFilterState = {
  noSmash: SemanticAssignmentNoSmashFilter;
  movement: SemanticAssignmentMovementFilter;
  compoundPreset: SemanticAssignmentCompoundPresetFilter;
  sort: SemanticAssignmentSortMode;
};

const noSmashFilterValues: readonly SemanticAssignmentNoSmashFilter[] = [
  "all",
  "excluded",
  "not_excluded",
  "unavailable_or_unresolved"
];

const movementFilterValues: readonly SemanticAssignmentMovementFilter[] = [
  "all",
  "any_matched",
  "none_matched",
  "unavailable_or_unresolved"
];

const compoundPresetFilterValues: readonly SemanticAssignmentCompoundPresetFilter[] = [
  "all",
  "fully_matched",
  "partial",
  "not_matched",
  "not_evaluable"
];

export const defaultSemanticAssignmentReviewFilterState: SemanticAssignmentReviewFilterState =
  Object.freeze({
    noSmash: "all",
    movement: "all",
    compoundPreset: "all",
    sort: "profile_order"
  });

export type SemanticAssignmentReviewRow = {
  assignmentId: string;
  modifierId: string;
  modifierLabel: string;
  directionKey: number;
  profileOrder: number;
  noSmashStatus: NoSmashAssignmentStatus;
  movementContextStatuses: readonly MovementOutcomeContextStatus[];
  compoundPresetStatuses: readonly CompoundPresetFitStatus[];
  semanticWarningCount: number;
};

export type SemanticAssignmentReviewFilterOptionCounts = {
  noSmash: Record<SemanticAssignmentNoSmashFilter, number>;
  movement: Record<SemanticAssignmentMovementFilter, number>;
  compoundPreset: Record<SemanticAssignmentCompoundPresetFilter, number>;
};

export function filterAndSortSemanticAssignmentReviewRows(args: {
  rows: readonly SemanticAssignmentReviewRow[];
  filters: SemanticAssignmentReviewFilterState;
}): readonly SemanticAssignmentReviewRow[] {
  const filtered = args.rows.filter((row) =>
    matchesNoSmashFilter(row, args.filters.noSmash) &&
    matchesMovementFilter(row, args.filters.movement) &&
    matchesCompoundPresetFilter(row, args.filters.compoundPreset)
  );

  return Object.freeze(sortRows(filtered, args.filters.sort));
}

export function buildSemanticAssignmentReviewFilterOptionCounts(
  rows: readonly SemanticAssignmentReviewRow[]
): SemanticAssignmentReviewFilterOptionCounts {
  const noSmash = Object.freeze(
    Object.fromEntries(
      noSmashFilterValues.map((filter) => [
        filter,
        rows.filter((row) => matchesNoSmashFilter(row, filter)).length
      ])
    ) as Record<SemanticAssignmentNoSmashFilter, number>
  );
  const movement = Object.freeze(
    Object.fromEntries(
      movementFilterValues.map((filter) => [
        filter,
        rows.filter((row) => matchesMovementFilter(row, filter)).length
      ])
    ) as Record<SemanticAssignmentMovementFilter, number>
  );
  const compoundPreset = Object.freeze(
    Object.fromEntries(
      compoundPresetFilterValues.map((filter) => [
        filter,
        rows.filter((row) => matchesCompoundPresetFilter(row, filter)).length
      ])
    ) as Record<SemanticAssignmentCompoundPresetFilter, number>
  );

  return Object.freeze({
    noSmash,
    movement,
    compoundPreset
  });
}

export function classifyCompoundPresetAssignmentStatus(
  statuses: readonly CompoundPresetFitStatus[]
): SemanticAssignmentCompoundPresetFilter {
  if (statuses.length === 0) {
    return "not_evaluable";
  }

  if (statuses.some((status) => status === "not_evaluable")) {
    return "not_evaluable";
  }

  if (statuses.every((status) => status === "fully_matched")) {
    return "fully_matched";
  }

  if (statuses.every((status) => status === "not_matched")) {
    return "not_matched";
  }

  return "partial";
}

function matchesNoSmashFilter(
  row: SemanticAssignmentReviewRow,
  filter: SemanticAssignmentNoSmashFilter
): boolean {
  if (filter === "all") {
    return true;
  }

  if (filter === "unavailable_or_unresolved") {
    return row.noSmashStatus === "unavailable" || row.noSmashStatus === "unresolved_output_id";
  }

  return row.noSmashStatus === filter;
}

function matchesMovementFilter(
  row: SemanticAssignmentReviewRow,
  filter: SemanticAssignmentMovementFilter
): boolean {
  if (filter === "all") {
    return true;
  }

  const hasAnyMatched = row.movementContextStatuses.some((status) => status === "matched");
  const hasUnavailableOrUnresolved = row.movementContextStatuses.some(
    (status) =>
      status === "unresolved_output_id" ||
      status === "no_semantic_data" ||
      status === "source_unavailable"
  );
  const hasEvaluableContext = row.movementContextStatuses.some(
    (status) => status === "matched" || status === "not_matched"
  );

  if (filter === "any_matched") {
    return hasAnyMatched;
  }

  if (filter === "none_matched") {
    return !hasAnyMatched && hasEvaluableContext && !hasUnavailableOrUnresolved;
  }

  return hasUnavailableOrUnresolved;
}

function matchesCompoundPresetFilter(
  row: SemanticAssignmentReviewRow,
  filter: SemanticAssignmentCompoundPresetFilter
): boolean {
  if (filter === "all") {
    return true;
  }

  return classifyCompoundPresetAssignmentStatus(row.compoundPresetStatuses) === filter;
}

function sortRows(
  rows: readonly SemanticAssignmentReviewRow[],
  sort: SemanticAssignmentSortMode
): SemanticAssignmentReviewRow[] {
  const sorted = [...rows];

  sorted.sort((left, right) => {
    if (sort === "profile_order") {
      return compareByProfileOrder(left, right);
    }

    if (sort === "modifier_label") {
      const labelCompare = left.modifierLabel.localeCompare(right.modifierLabel, undefined, {
        sensitivity: "base"
      });
      if (labelCompare !== 0) {
        return labelCompare;
      }

      const directionCompare = left.directionKey - right.directionKey;
      if (directionCompare !== 0) {
        return directionCompare;
      }

      return compareByProfileOrder(left, right);
    }

    if (sort === "direction_key") {
      const directionCompare = left.directionKey - right.directionKey;
      if (directionCompare !== 0) {
        return directionCompare;
      }

      const labelCompare = left.modifierLabel.localeCompare(right.modifierLabel, undefined, {
        sensitivity: "base"
      });
      if (labelCompare !== 0) {
        return labelCompare;
      }

      return compareByProfileOrder(left, right);
    }

    const warningCompare = right.semanticWarningCount - left.semanticWarningCount;
    if (warningCompare !== 0) {
      return warningCompare;
    }

    return compareByProfileOrder(left, right);
  });

  return sorted;
}

function compareByProfileOrder(
  left: SemanticAssignmentReviewRow,
  right: SemanticAssignmentReviewRow
): number {
  const orderCompare = left.profileOrder - right.profileOrder;
  if (orderCompare !== 0) {
    return orderCompare;
  }

  return left.assignmentId.localeCompare(right.assignmentId);
}
