import { useMemo, useState, type ReactElement } from "react";
import type { DirectionKey } from "@senscope/domain";
import type { ProfileAssignmentViewModel, ProfileViewModel } from ".";
import type { AssignmentSemanticInspection } from "../realization/semanticAssignmentInspection";
import { ProfileAssignmentSemanticDetails } from "./ProfileAssignmentSemanticDetails";
import { ProfileAssignmentSemanticFilters } from "./ProfileAssignmentSemanticFilters";
import type { ProfileReviewViewModel } from "./profileReview";
import { downloadJsonArtifact } from "./profileReportDownload";
import { copyTextToClipboard } from "./profileReviewClipboard";
import {
  buildFilteredProfileSemanticReviewReportInput,
  buildProfileSemanticReviewJsonReport,
  buildProfileSemanticReviewTextReport,
  profileSemanticReviewVisibleReportDownloadFilename
} from "./profileSemanticReviewReport";
import {
  buildMovementOutcomeContextPresentations,
  classifyCompoundPresetFit,
  getNoSmashAssignmentStatus
} from "./semanticReviewPresentation";
import {
  buildSemanticAssignmentReviewFilterOptionCounts,
  defaultSemanticAssignmentReviewFilterState,
  filterAndSortSemanticAssignmentReviewRows,
  type SemanticAssignmentReviewFilterState,
  type SemanticAssignmentReviewRow,
  type SemanticAssignmentSortMode
} from "./semanticAssignmentReviewFilters";
import { immediateMaterialActionControls, isPendingMaterialAction, type MaterialActionControls } from "./materialAction";

type ProfileAssignmentsPanelProps = {
  viewModel: ProfileViewModel;
  review: ProfileReviewViewModel;
  onEditAssignment: (args: {
    modifierId: string;
    directionKey: DirectionKey;
  }) => void;
  onRemoveAssignment: (args: {
    modifierId: string;
    directionKey: DirectionKey;
  }) => void;
  onClearModifierAssignments: (modifierId: string) => void;
  materialActionControls?: MaterialActionControls;
};

export function ProfileAssignmentsPanel({
  onClearModifierAssignments,
  onEditAssignment,
  onRemoveAssignment,
  review,
  viewModel
  , materialActionControls: providedMaterialActionControls
}: ProfileAssignmentsPanelProps): ReactElement {
  const materialActionControls = providedMaterialActionControls ?? immediateMaterialActionControls;
  const inspectionByAssignmentId = useMemo(
    () =>
      new Map(
        review.semanticReview.assignments.map((assignment) => [
          assignment.assignmentId,
          assignment.inspection
        ])
      ),
    [review.semanticReview.assignments]
  );
  const [filters, setFilters] = useState<SemanticAssignmentReviewFilterState>(
    defaultSemanticAssignmentReviewFilterState
  );
  const [reportStatus, setReportStatus] = useState<string | undefined>(undefined);
  const [actionStatus, setActionStatus] = useState<string | undefined>(undefined);
  const rows = useMemo(
    () =>
      buildSemanticAssignmentReviewRows({
        viewModel,
        inspectionByAssignmentId
      }),
    [viewModel, inspectionByAssignmentId]
  );
  const visibleRows = useMemo(
    () =>
      filterAndSortSemanticAssignmentReviewRows({
        rows,
        filters
      }),
    [filters, rows]
  );
  const filterOptionCounts = useMemo(
    () => buildSemanticAssignmentReviewFilterOptionCounts(rows),
    [rows]
  );
  const visibleAssignmentIds = useMemo(
    () => visibleRows.map((row) => row.assignmentId),
    [visibleRows]
  );
  const groupedAssignments = useMemo(
    () =>
      buildVisibleAssignmentGroups({
        visibleRows,
        viewModel,
        sortMode: filters.sort
      }),
    [filters.sort, viewModel, visibleRows]
  );
  const hasAssignments = viewModel.assignments.length > 0;

  if (!hasAssignments) {
    return (
      <div id="assignments-section" className="state-block profile-empty">
        No assignments saved yet.
      </div>
    );
  }

  async function copyVisibleSemanticReviewReport(): Promise<void> {
    const text = buildProfileSemanticReviewTextReport(review, {
      ...buildFilteredProfileSemanticReviewReportInput({
        review,
        assignmentIds: visibleAssignmentIds
      })
    });
    const result = await copyTextToClipboard(text);
    switch (result) {
      case "copied":
        setReportStatus("Visible semantic review report copied.");
        return;
      case "unavailable":
        setReportStatus("Visible semantic review copy unavailable in this browser.");
        return;
      case "failed":
        setReportStatus("Visible semantic review copy failed.");
        return;
    }
  }

  function resetFilters(): void {
    setFilters({
      ...defaultSemanticAssignmentReviewFilterState
    });
  }

  function downloadVisibleSemanticReviewJson(): void {
    const report = buildProfileSemanticReviewJsonReport(
      review,
      buildFilteredProfileSemanticReviewReportInput({
        review,
        assignmentIds: visibleAssignmentIds
      })
    );
    const result = downloadJsonArtifact({
      filename: profileSemanticReviewVisibleReportDownloadFilename,
      value: report
    });
    switch (result) {
      case "downloaded":
        setReportStatus("Visible semantic review JSON downloaded.");
        return;
      case "unavailable":
        setReportStatus("Visible semantic review JSON download unavailable in this browser.");
        return;
      case "failed":
        setReportStatus("Visible semantic review JSON download failed.");
        return;
    }
  }

  return (
    <div
      id="assignments-section"
      className="assignment-groups"
      aria-label="Saved profile assignments"
    >
      <ProfileAssignmentSemanticFilters
        filters={filters}
        filterOptionCounts={filterOptionCounts}
        visibleCount={visibleRows.length}
        totalCount={rows.length}
        reportStatus={reportStatus}
        onNoSmashChange={(noSmash) =>
          setFilters((current) => ({
            ...current,
            noSmash
          }))
        }
        onMovementChange={(movement) =>
          setFilters((current) => ({
            ...current,
            movement
          }))
        }
        onCompoundPresetChange={(compoundPreset) =>
          setFilters((current) => ({
            ...current,
            compoundPreset
          }))
        }
        onSortChange={(sort) =>
          setFilters((current) => ({
            ...current,
            sort
          }))
        }
        onCopyVisibleSemanticReviewReport={() => {
          void copyVisibleSemanticReviewReport();
        }}
        onDownloadVisibleSemanticReviewJson={downloadVisibleSemanticReviewJson}
        onResetFilters={resetFilters}
      />
      {actionStatus === undefined ? null : (
        <p
          className="review-note semantic-review-report-status"
          role="status"
          aria-live="polite"
          aria-label="Saved assignment edit status"
        >
          {actionStatus}
        </p>
      )}
      {groupedAssignments.map((modifier) => (
        <section className="assignment-group" key={modifier.modifierId}>
          <div className="assignment-group-heading">
            <div>
              <strong>{modifier.label}</strong>
              <span>{modifier.modifierId}</span>
            </div>
            <div className="assignment-group-controls">
              <span>{modifier.assignmentSummary}</span>
              <span>
                {modifier.neutralAssigned ? "Neutral assigned" : "Neutral unassigned"}
              </span>
              <button
                id={`clear-modifier-assignments-${modifier.modifierId}`}
                className="quiet-button"
                type="button"
                disabled={modifier.totalAssignmentCount === 0}
                aria-label={`Clear assignments for ${modifier.label}`}
                onClick={() => {
                  onClearModifierAssignments(modifier.modifierId);
                  if (providedMaterialActionControls === undefined) {
                    setActionStatus(`Cleared all assignments for ${modifier.label}.`);
                  }
                }}
              >
                Clear modifier assignments
              </button>
              {isPendingMaterialAction(
                materialActionControls.pendingAction,
                "clear-modifier-assignments",
                modifier.modifierId
              ) ? (
                <span className="material-action-confirmation" role="group" aria-label={`Confirm clearing ${modifier.label}`}>
                  <span>Clear all for {modifier.label}?</span>
                  <button id="material-action-confirm" type="button" className="danger-button" onClick={materialActionControls.confirmAction}>Confirm</button>
                  <button type="button" className="quiet-button" onClick={materialActionControls.cancelAction}>Cancel</button>
                </span>
              ) : null}
            </div>
          </div>
          {modifier.assignments.length === 0 ? (
            <div className="state-block profile-empty">
              {modifier.totalAssignmentCount === 0
                ? "No assignments saved for this modifier."
                : "No assignments match the current semantic filters for this modifier."}
            </div>
          ) : (
            <div className="assignment-table">
              <div className="assignment-row assignment-row-heading">
                <span>Direction</span>
                <span>Raw</span>
                <span>Output</span>
                <span>Effective</span>
                <span>Angle</span>
                <span>Radius</span>
                <span>Actions</span>
              </div>
              {modifier.assignments.map((assignment) => {
                const inspection = inspectionByAssignmentId.get(assignment.id);
                const directionKey = Number(assignment.directionKey) as DirectionKey;

                return (
                  <div className="assignment-row-block" key={assignment.id}>
                    <div className="assignment-row">
                      <span>{assignment.directionKey}</span>
                      <span>{formatRawCoord(assignment.rawCoord)}</span>
                      <span>{assignment.outputId}</span>
                      <span>{assignment.effectiveXY}</span>
                      <span>{assignment.angle}</span>
                      <span>{assignment.radius}</span>
                      <span className="assignment-row-actions">
                        <button
                          className="quiet-button"
                          type="button"
                          aria-label={`Edit ${modifier.label} / ${assignment.directionKey} assignment`}
                          onClick={() => {
                            onEditAssignment({
                              modifierId: modifier.modifierId,
                              directionKey
                            });
                            setActionStatus(
                              `Editing ${modifier.label} / ${assignment.directionKey}. Use modifier editor actions to replace this assignment.`
                            );
                          }}
                        >
                          Edit assignment
                        </button>
                        <button
                          className="quiet-button danger-button"
                          type="button"
                          aria-label={`Remove ${modifier.label} / ${assignment.directionKey} assignment`}
                          onClick={() => {
                            onRemoveAssignment({
                              modifierId: modifier.modifierId,
                              directionKey
                            });
                            setActionStatus(
                              `Removed ${modifier.label} / ${assignment.directionKey} assignment.`
                            );
                          }}
                        >
                          Remove assignment
                        </button>
                      </span>
                    </div>
                    {assignment.note === undefined ? null : (
                      <div className="assignment-note">{assignment.note}</div>
                    )}
                    <details className="assignment-semantic-details">
                      <summary>Semantic review</summary>
                      <ProfileAssignmentSemanticDetails
                        assignment={assignment}
                        inspection={inspection}
                        semanticReviewAvailable={review.semanticReview.available}
                      />
                    </details>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

function buildSemanticAssignmentReviewRows(args: {
  viewModel: ProfileViewModel;
  inspectionByAssignmentId: ReadonlyMap<string, AssignmentSemanticInspection>;
}): readonly SemanticAssignmentReviewRow[] {
  return Object.freeze(
    args.viewModel.assignments.map((assignment, profileOrder) => {
      const inspection = args.inspectionByAssignmentId.get(assignment.id);
      const noSmashStatus =
        inspection === undefined
          ? "unavailable"
          : getNoSmashAssignmentStatus(inspection);
      const movementContextStatuses =
        inspection === undefined
          ? (["source_unavailable"] as const)
          : buildMovementOutcomeContextPresentations(inspection).map(
              (context) => context.status
            );
      const compoundPresetStatuses =
        inspection === undefined
          ? (["not_evaluable"] as const)
          : inspection.compoundMovementPresetFits.map((fit) =>
              classifyCompoundPresetFit(fit)
            );
      const semanticWarningCount = calculateSemanticWarningCount({
        inspection,
        noSmashStatus,
        movementContextStatuses,
        compoundPresetStatuses
      });

      return {
        assignmentId: assignment.id,
        modifierId: assignment.id.split(":")[0] ?? "unknown-modifier",
        modifierLabel: assignment.modifierLabel,
        directionKey: Number(assignment.directionKey),
        profileOrder,
        noSmashStatus,
        movementContextStatuses,
        compoundPresetStatuses,
        semanticWarningCount
      };
    })
  );
}

function calculateSemanticWarningCount(args: {
  inspection: AssignmentSemanticInspection | undefined;
  noSmashStatus: ReturnType<typeof getNoSmashAssignmentStatus> | "unavailable";
  movementContextStatuses: readonly ReturnType<
    typeof buildMovementOutcomeContextPresentations
  >[number]["status"][];
  compoundPresetStatuses: readonly ReturnType<typeof classifyCompoundPresetFit>[];
}): number {
  let warnings = args.inspection?.diagnostics.length ?? 1;

  if (args.noSmashStatus === "unavailable" || args.noSmashStatus === "unresolved_output_id") {
    warnings += 1;
  }

  warnings += args.movementContextStatuses.filter(
    (status) =>
      status === "unresolved_output_id" ||
      status === "no_semantic_data" ||
      status === "source_unavailable"
  ).length;
  warnings += args.compoundPresetStatuses.filter(
    (status) => status === "not_evaluable"
  ).length;

  return warnings;
}

function buildVisibleAssignmentGroups(args: {
  visibleRows: readonly SemanticAssignmentReviewRow[];
  viewModel: ProfileViewModel;
  sortMode: SemanticAssignmentSortMode;
}): readonly {
  modifierId: string;
  label: string;
  assignmentSummary: string;
  neutralAssigned: boolean;
  totalAssignmentCount: number;
  assignments: readonly ProfileAssignmentViewModel[];
}[] {
  const assignmentsByModifierId = new Map<string, ProfileAssignmentViewModel[]>();

  for (const row of args.visibleRows) {
    const assignment = args.viewModel.assignments.find(
      (candidate) => candidate.id === row.assignmentId
    );
    if (assignment === undefined) {
      continue;
    }

    const group = assignmentsByModifierId.get(row.modifierId) ?? [];
    group.push(assignment);
    assignmentsByModifierId.set(row.modifierId, group);
  }

  const orderedModifiers =
    args.sortMode === "modifier_label"
      ? [...args.viewModel.modifiers].sort((left, right) =>
          left.label.localeCompare(right.label, undefined, { sensitivity: "base" })
        )
      : [...args.viewModel.modifiers];
  const orderedGroups = orderedModifiers.map((modifier) => {
    const assignments = assignmentsByModifierId.get(modifier.modifierId) ?? [];
    const totalAssignmentsForModifier = modifier.assignments.length;
    const baseSummary = modifier.assignmentSummary;
    const visibilitySuffix =
      assignments.length === totalAssignmentsForModifier
        ? ""
        : ` (${assignments.length}/${totalAssignmentsForModifier} visible)`;

    return {
      modifierId: modifier.modifierId,
      label: modifier.label,
      assignmentSummary: `${baseSummary}${visibilitySuffix}`,
      neutralAssigned: modifier.assignments.some(
        (assignment) => assignment.directionKey === "5"
      ),
      totalAssignmentCount: totalAssignmentsForModifier,
      assignments: Object.freeze([...assignments])
    };
  });

  return Object.freeze(orderedGroups);
}

function formatRawCoord(rawCoord: { raw_x: number; raw_y: number }): string {
  return `(${rawCoord.raw_x}, ${rawCoord.raw_y})`;
}
