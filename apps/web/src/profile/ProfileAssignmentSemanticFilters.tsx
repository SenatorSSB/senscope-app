import type { ReactElement } from "react";
import type {
  SemanticAssignmentCompoundPresetFilter,
  SemanticAssignmentMovementFilter,
  SemanticAssignmentNoSmashFilter,
  SemanticAssignmentReviewFilterOptionCounts,
  SemanticAssignmentReviewFilterState,
  SemanticAssignmentSortMode
} from "./semanticAssignmentReviewFilters";

type ProfileAssignmentSemanticFiltersProps = {
  filters: SemanticAssignmentReviewFilterState;
  filterOptionCounts: SemanticAssignmentReviewFilterOptionCounts;
  visibleCount: number;
  totalCount: number;
  reportStatus: string | undefined;
  onNoSmashChange: (value: SemanticAssignmentNoSmashFilter) => void;
  onMovementChange: (value: SemanticAssignmentMovementFilter) => void;
  onCompoundPresetChange: (value: SemanticAssignmentCompoundPresetFilter) => void;
  onSortChange: (value: SemanticAssignmentSortMode) => void;
  onCopyVisibleSemanticReviewReport: () => void;
  onDownloadVisibleSemanticReviewJson: () => void;
  onResetFilters: () => void;
};

export function ProfileAssignmentSemanticFilters({
  filters,
  filterOptionCounts,
  visibleCount,
  totalCount,
  reportStatus,
  onNoSmashChange,
  onMovementChange,
  onCompoundPresetChange,
  onSortChange,
  onCopyVisibleSemanticReviewReport,
  onDownloadVisibleSemanticReviewJson,
  onResetFilters
}: ProfileAssignmentSemanticFiltersProps): ReactElement {
  return (
    <section
      className="assignment-semantic-filter-panel"
      role="region"
      aria-labelledby="saved-assignment-semantic-filters-heading"
    >
      <h4 id="saved-assignment-semantic-filters-heading">Saved assignment semantic filters</h4>
      <div className="assignment-semantic-filter-controls">
        <label>
          No-smash status
          <select
            value={filters.noSmash}
            onChange={(event) =>
              onNoSmashChange(event.target.value as SemanticAssignmentNoSmashFilter)
            }
          >
            <option value="all">All ({filterOptionCounts.noSmash.all})</option>
            <option value="excluded">Excluded ({filterOptionCounts.noSmash.excluded})</option>
            <option value="not_excluded">
              Not excluded ({filterOptionCounts.noSmash.not_excluded})
            </option>
            <option value="unavailable_or_unresolved">
              Unavailable/unresolved ({filterOptionCounts.noSmash.unavailable_or_unresolved})
            </option>
          </select>
        </label>
        <label>
          Movement context status
          <select
            value={filters.movement}
            onChange={(event) =>
              onMovementChange(event.target.value as SemanticAssignmentMovementFilter)
            }
          >
            <option value="all">All ({filterOptionCounts.movement.all})</option>
            <option value="any_matched">
              Any matched ({filterOptionCounts.movement.any_matched})
            </option>
            <option value="none_matched">
              None matched ({filterOptionCounts.movement.none_matched})
            </option>
            <option value="unavailable_or_unresolved">
              Unavailable/unresolved ({filterOptionCounts.movement.unavailable_or_unresolved})
            </option>
          </select>
        </label>
        <label>
          Compound preset status
          <select
            value={filters.compoundPreset}
            onChange={(event) =>
              onCompoundPresetChange(
                event.target.value as SemanticAssignmentCompoundPresetFilter
              )
            }
          >
            <option value="all">All ({filterOptionCounts.compoundPreset.all})</option>
            <option value="fully_matched">
              Fully matched ({filterOptionCounts.compoundPreset.fully_matched})
            </option>
            <option value="partial">Partial ({filterOptionCounts.compoundPreset.partial})</option>
            <option value="not_matched">
              Not matched ({filterOptionCounts.compoundPreset.not_matched})
            </option>
            <option value="not_evaluable">
              Not evaluable ({filterOptionCounts.compoundPreset.not_evaluable})
            </option>
          </select>
        </label>
        <label>
          Sort
          <select
            value={filters.sort}
            onChange={(event) =>
              onSortChange(event.target.value as SemanticAssignmentSortMode)
            }
          >
            <option value="profile_order">Profile order</option>
            <option value="modifier_label">Modifier label</option>
            <option value="direction_key">Direction key</option>
            <option value="semantic_warning_count">Semantic warning count</option>
          </select>
        </label>
      </div>
      <div className="assignment-semantic-filter-summary">
        <p>
          Showing {visibleCount} of {totalCount} assignments.
        </p>
        <button
          className="quiet-button"
          type="button"
          onClick={onCopyVisibleSemanticReviewReport}
        >
          Copy visible semantic review report
        </button>
        <button
          className="quiet-button"
          type="button"
          onClick={onDownloadVisibleSemanticReviewJson}
        >
          Download visible semantic review JSON
        </button>
        <button className="quiet-button" type="button" onClick={onResetFilters}>
          Reset filters
        </button>
      </div>
      {reportStatus === undefined ? null : (
        <p
          className="review-note semantic-review-report-status"
          role="status"
          aria-live="polite"
          aria-label="Saved assignment semantic report status"
        >
          {reportStatus}
        </p>
      )}
    </section>
  );
}
