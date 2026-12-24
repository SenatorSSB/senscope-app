import { listMovementCompoundPresets } from "../solver/movementSemanticPresets";
import {
  getMovementSourceStateSortOrder,
  type MovementSourceState
} from "../realization/movementOutcomeMemberships";
import type { ProfileReviewViewModel } from "./profileReview";
import {
  buildMovementOutcomeContextPresentations,
  buildNoSmashAssignmentExplanation,
  classifyCompoundPresetFit,
  getCompoundPresetFitStatusLabel,
  getMovementOutcomeContextStatusLabel,
  getNoSmashAssignmentStatus,
  getNoSmashAssignmentStatusLabel,
  type CompoundPresetFitStatus,
  type MovementOutcomeContextStatus,
  type NoSmashAssignmentStatus
} from "./semanticReviewPresentation";

type MovementSourceStateLabel = MovementSourceState;

export const profileSemanticReviewReportKind = "senscope.profile_semantic_review_report.v1";
export const profileSemanticReviewReportVersion = 1;
export const profileSemanticReviewReportDownloadFilename =
  "senscope-semantic-review-report.json";
export const profileSemanticReviewVisibleReportDownloadFilename =
  "senscope-semantic-review-visible-report.json";

const noSmashScopeLabel = "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK";
const movementContextScopeLabel =
  "Movement review includes promoted Standing including Teeter-qualified Standing, Walking, Crouching, Running, Dashing including Dashing / Dash and Dash-to-run source contexts, and Airborne movement source-backed memberships including Run Off First 4F only within the Airborne source-backed map; Teeter uses source_state: Standing with edge_context: TEETER as a source qualifier and does not model entering Teeter state, ledge-grab behavior, generic edge-state behavior, Dashing, or Dash-to-run; Walking, Running, Dashing / Dash, and Dash-to-run edge contexts are included only for edge-marked source maps with edge_context: AT_EDGE; Non-edge Dashing / Dash source maps remain distinct from the Dashing / Dash edge source maps promoted for at-edge contexts; Dashing edge source maps stay within the named Dashing / Dash at-edge source context and frame window only and do not model entering Dash state, generic Dash behavior across all frames, Dash-to-run transition behavior, run-entry history, ledge-grab behavior, generic edge-state behavior outside the named source context, or character-specific behavior; Dash-to-run source maps stay within the named Dashing / Dash to Run source context, frame window, tap-jump setting, and edge qualifier only, remain distinct from Dashing / Dash source maps, and do not model generic Dashing, generic Running, run-entry history, generic transition timing, C-stick behavior, Pro Controller behavior, or character-specific behavior; Run Off First 4F uses air_context: RUN_OFF_FIRST_4F as a source qualifier under Aerial movement and does not model Dashing, Dash-to-run transition timing/history, generic stateful/frame-specific movement logic outside the named source context, ledge-grab behavior, or character-specific behavior; Walking and Running source maps describe final resolved outcomes within their named source contexts only (not entering-state or state-transition logic), Walking edge maps do not model ledge mechanics, generic edge eligibility, or Teeter behavior, Running edge maps stay within Running / General (At The Edge) and do not model ledge-grab behavior, dash-to-run transition/history, or generic edge-state behavior, Walk / Walk - Teeter / Turnaround is an approved Teeter-only fused label for same-color Standing source rows, Walk / Turnaround, Crawl max speed, and Fast Fall / Don't Catch Ledge remain source outcome labels, and this is not generalized stateful/frame-specific movement logic.";
const semanticBoundaryLabel =
  "Semantic review is informational and source-backed; neutral Profile JSON export remains raw-coordinate profile data.";

export type ProfileSemanticReviewReportScope = "full_profile" | "filtered_view";

export type ProfileSemanticReviewReportBuildOptions = {
  assignmentIds?: readonly string[];
  reportScope?: ProfileSemanticReviewReportScope;
};

export type ProfileSemanticReviewReportV1 = {
  kind: typeof profileSemanticReviewReportKind;
  version: typeof profileSemanticReviewReportVersion;
  reportScope: ProfileSemanticReviewReportScope;
  metadata: ProfileSemanticReviewReportMetadataV1;
  boundaries: {
    semanticAuthority: string;
    neutralExportBoundary: string;
    noSmashScope: string;
    movementContextBoundary: string;
    standingGroundedMovementContexts: readonly string[];
  };
  summary: {
    reviewAvailable: boolean;
    assignedDirectionsInspectedCount: number;
    totalAssignedDirectionsCount: number;
    knownOutputIdCount: number;
    noSmashExcludedCount: number;
    noSmashNotExcludedCount: number;
    noSmashUnavailableCount: number;
    noSmashUnresolvedOutputIdCount: number;
    semanticDiagnosticsCount: number;
    movementContextSummaries: readonly ProfileSemanticReviewMovementContextSummaryV1[];
    compoundPresetFitSummaries: readonly ProfileSemanticReviewCompoundPresetSummaryV1[];
  };
  assignments: readonly ProfileSemanticReviewAssignmentReportV1[];
  diagnostics: readonly string[];
  note: string;
};

export type ProfileSemanticReviewReportMetadataV1 = {
  profileDatasetId: string;
  loadedDatasetId: string;
  datasetIdsMatch: boolean;
  reviewAvailable: boolean;
  reportScope: ProfileSemanticReviewReportScope;
  assignmentCountInReport: number;
  totalAssignedDirectionsCount: number;
  semanticReviewNote: string;
};

export type ProfileSemanticReviewMovementContextSummaryV1 = {
  registryId: string;
  sourceState: MovementSourceStateLabel | undefined;
  mapVariantId: string;
  mapVariantLabel: string;
  matchedCount: number;
  notMatchedCount: number;
  unresolvedOutputIdCount: number;
  noSemanticDataCount: number;
  sourceUnavailableCount: number;
};

export type ProfileSemanticReviewCompoundPresetSummaryV1 = {
  presetId: string;
  label: string;
  fullyMatchedCount: number;
  partiallyMatchedCount: number;
  notMatchedCount: number;
  notEvaluableCount: number;
};

export type ProfileSemanticReviewAssignmentReportV1 = {
  assignmentId: string;
  modifierLabel: string;
  directionKey: number;
  directionOutputKey: string;
  rawCoord: {
    rawX: number;
    rawY: number;
    label: string;
  };
  outputIdStatus: "resolved" | "unresolved_output_id";
  outputId: string | null;
  outputIdLabel: string;
  noSmash: {
    status: NoSmashAssignmentStatus;
    statusLabel: string;
    contextLabel: string;
    explanation: string;
  };
  movementContexts: readonly {
    registryId: string;
    sourceState: MovementSourceStateLabel | undefined;
    airContext?: "RUN_OFF_FIRST_4F";
    mapVariantId: string;
    mapVariantLabel: string;
    status: MovementOutcomeContextStatus;
    statusLabel: string;
    matchedOutcomeLabels: readonly string[];
    matchedOutcomeSummaryLabel: string;
    matchedMembershipIds: readonly string[];
    matchedMembershipSummaryLabel: string;
    explanation: string;
  }[];
  compoundPresetFits: readonly {
    presetId: string;
    label: string;
    status: CompoundPresetFitStatus;
    statusLabel: string;
    evaluatedRequirementCount: number;
    satisfiedRequirementCount: number;
    failedRequirementCount: number;
    diagnostics: readonly string[];
  }[];
  diagnostics: readonly string[];
};

export type ProfileSemanticReviewReportValidationResult = {
  ok: boolean;
  diagnostics: readonly string[];
};

export function buildFilteredProfileSemanticReviewReportInput(args: {
  review: ProfileReviewViewModel;
  assignmentIds: readonly string[];
}): ProfileSemanticReviewReportBuildOptions {
  const assignmentIdSet = new Set(args.assignmentIds);
  const orderedIds = args.review.semanticReview.assignments
    .map((assignment) => assignment.assignmentId)
    .filter((assignmentId) => assignmentIdSet.has(assignmentId));

  return {
    assignmentIds: Object.freeze(orderedIds),
    reportScope: "filtered_view"
  };
}

export function isProfileSemanticReviewReportV1(
  value: unknown
): value is ProfileSemanticReviewReportV1 {
  return validateProfileSemanticReviewReportV1(value).ok;
}

export function validateProfileSemanticReviewReportV1(
  value: unknown
): ProfileSemanticReviewReportValidationResult {
  const diagnostics: string[] = [];
  const report = toRecord(value);

  if (report === undefined) {
    return {
      ok: false,
      diagnostics: Object.freeze(["report must be an object"])
    };
  }

  if (report.kind !== profileSemanticReviewReportKind) {
    diagnostics.push(`kind must be ${profileSemanticReviewReportKind}`);
  }

  if (report.version !== profileSemanticReviewReportVersion) {
    diagnostics.push(`version must be ${profileSemanticReviewReportVersion}`);
  }

  if (!isReportScope(report.reportScope)) {
    diagnostics.push("reportScope must be full_profile or filtered_view");
  }

  validateMetadata(report.metadata, diagnostics);
  validateBoundaries(report.boundaries, diagnostics);
  validateSummary(report.summary, diagnostics);
  validateAssignments(report.assignments, diagnostics);

  if (!isStringArray(report.diagnostics)) {
    diagnostics.push("diagnostics must be a string array");
  }

  if (typeof report.note !== "string") {
    diagnostics.push("note must be a string");
  }

  return {
    ok: diagnostics.length === 0,
    diagnostics: Object.freeze(diagnostics)
  };
}

export function buildProfileSemanticReviewJsonReport(
  review: ProfileReviewViewModel,
  options: ProfileSemanticReviewReportBuildOptions = {}
): ProfileSemanticReviewReportV1 {
  const selectedAssignments = selectReviewAssignments(review, options.assignmentIds);
  const assignments = selectedAssignments.map((assignment) => {
    const noSmashStatus = getNoSmashAssignmentStatus(assignment.inspection);
    const outputIdStatus: ProfileSemanticReviewAssignmentReportV1["outputIdStatus"] =
      assignment.inspection.outputId === undefined
        ? "unresolved_output_id"
        : "resolved";
    const movementContexts = buildMovementOutcomeContextPresentations(
      assignment.inspection
    ).map((context) => ({
      registryId: context.registryId,
      sourceState: context.sourceState,
      ...(context.airContext === undefined ? {} : { airContext: context.airContext }),
      mapVariantId: context.mapVariantId,
      mapVariantLabel: normalizeDisplayLabel(
        context.mapVariantLabel,
        "Unknown movement context label (unavailable)"
      ),
      status: context.status,
      statusLabel: getMovementOutcomeContextStatusLabel(context.status),
      matchedOutcomeLabels: context.matchedOutcomeLabels,
      matchedOutcomeSummaryLabel: buildMatchSummaryLabel({
        values: context.matchedOutcomeLabels,
        status: context.status
      }),
      matchedMembershipIds: context.matchedMembershipIds,
      matchedMembershipSummaryLabel: buildMatchSummaryLabel({
        values: context.matchedMembershipIds,
        status: context.status
      }),
      explanation: context.explanation
    }));
    const compoundPresetFits = assignment.inspection.compoundMovementPresetFits.map((fit) => {
      const status = classifyCompoundPresetFit(fit);
      return {
        presetId: fit.presetId,
        label: normalizeDisplayLabel(fit.label, "Unknown compound preset (unavailable)"),
        status,
        statusLabel: getCompoundPresetFitStatusLabel(status),
        evaluatedRequirementCount: fit.evaluatedRequirementCount,
        satisfiedRequirementCount: fit.satisfiedRequirementCount,
        failedRequirementCount: fit.failedRequirementCount,
        diagnostics:
          fit.diagnostics.length === 0
            ? Object.freeze(["none"])
            : Object.freeze(
                fit.diagnostics.map(
                  (diagnostic) => `${diagnostic.code}: ${diagnostic.message}`
                )
              )
      };
    });

    return {
      assignmentId: assignment.assignmentId,
      modifierLabel: normalizeDisplayLabel(
        assignment.modifierLabel,
        "Unknown modifier label (unavailable)"
      ),
      directionKey: assignment.directionKey,
      directionOutputKey: String(assignment.directionOutputKey),
      rawCoord: {
        rawX: assignment.rawCoord.raw_x,
        rawY: assignment.rawCoord.raw_y,
        label: formatRawCoord(assignment.rawCoord.raw_x, assignment.rawCoord.raw_y)
      },
      outputIdStatus,
      outputId: assignment.inspection.outputId ?? null,
      outputIdLabel:
        assignment.inspection.outputId === undefined
          ? "unresolved_output_id (unavailable)"
          : assignment.inspection.outputId,
      noSmash: {
        status: noSmashStatus,
        statusLabel: getNoSmashAssignmentStatusLabel(noSmashStatus),
        contextLabel:
          assignment.inspection.noSmash.contextLabel ?? noSmashScopeLabel,
        explanation: buildNoSmashAssignmentExplanation(assignment.inspection)
      },
      movementContexts,
      compoundPresetFits,
      diagnostics:
        assignment.inspection.diagnostics.length === 0
          ? Object.freeze(["none"])
          : Object.freeze(
              assignment.inspection.diagnostics.map(
                (diagnostic) => `${diagnostic.code}: ${diagnostic.message}`
              )
            )
    };
  });

  const reportScope =
    options.reportScope ??
    (options.assignmentIds === undefined ? "full_profile" : "filtered_view");
  const summary = buildSummary({
    review,
    selectedAssignments,
    assignments
  });
  const diagnostics = buildReportDiagnostics(selectedAssignments);
  const metadata: ProfileSemanticReviewReportMetadataV1 = {
    profileDatasetId: review.profileDatasetId,
    loadedDatasetId: review.loadedDatasetId,
    datasetIdsMatch: review.datasetIdsMatch,
    reviewAvailable: review.semanticReview.available,
    reportScope,
    assignmentCountInReport: assignments.length,
    totalAssignedDirectionsCount: review.semanticReview.totalAssignedDirections,
    semanticReviewNote: review.semanticReview.note
  };

  return {
    kind: profileSemanticReviewReportKind,
    version: profileSemanticReviewReportVersion,
    reportScope,
    metadata,
    boundaries: {
      semanticAuthority: semanticBoundaryLabel,
      neutralExportBoundary:
        "This report is app-local review/report tooling. Neutral Profile JSON export remains separate raw-coordinate profile data.",
      noSmashScope: noSmashScopeLabel,
      movementContextBoundary: movementContextScopeLabel,
      standingGroundedMovementContexts: collectMovementContextLabels(assignments)
    },
    summary,
    assignments,
    diagnostics,
    note: review.semanticReview.note
  };
}

export function buildProfileSemanticReviewTextReport(
  review: ProfileReviewViewModel,
  options: ProfileSemanticReviewReportBuildOptions = {}
): string {
  const report = buildProfileSemanticReviewJsonReport(review, options);
  const lines: string[] = [
    "Profile Semantic Review Report (v1)",
    "",
    "Boundary",
    `- ${report.boundaries.semanticAuthority}`,
    `- ${report.boundaries.neutralExportBoundary}`,
    `- No-smash scope: ${report.boundaries.noSmashScope}`,
    "- Movement context boundary:",
    ...formatMovementBoundaryLines(report.boundaries.movementContextBoundary).map(
      (line) => `  - ${line}`
    ),
    "- Movement contexts included in this report:",
    ...report.boundaries.standingGroundedMovementContexts.map(
      (label) => `  - ${label}`
    ),
    "",
    "Summary",
    `- Report scope: ${report.reportScope}`,
    `- Review available: ${report.summary.reviewAvailable ? "yes" : "no"}`,
    `- Assigned directions inspected: ${report.summary.assignedDirectionsInspectedCount}/${report.summary.totalAssignedDirectionsCount}`,
    `- Known output_id count: ${report.summary.knownOutputIdCount}`,
    `- No-smash excluded: ${report.summary.noSmashExcludedCount}`,
    `- No-smash not excluded: ${report.summary.noSmashNotExcludedCount}`,
    `- No-smash unavailable: ${report.summary.noSmashUnavailableCount}`,
    `- No-smash unresolved output_id: ${report.summary.noSmashUnresolvedOutputIdCount}`,
    `- Semantic diagnostics count: ${report.summary.semanticDiagnosticsCount}`,
    "",
    "Movement context summary",
    ...report.summary.movementContextSummaries.map(
      (summary) =>
        `- ${formatMovementContextDisplayLabel(summary)}: matched ${summary.matchedCount}, not matched ${summary.notMatchedCount}, unresolved ${summary.unresolvedOutputIdCount}, no semantic data ${summary.noSemanticDataCount}, source unavailable ${summary.sourceUnavailableCount}`
    ),
    "",
    "Compound preset fit summary",
    ...report.summary.compoundPresetFitSummaries.map(
      (summary) =>
        `- ${summary.label}: fully matched ${summary.fullyMatchedCount}, partially matched ${summary.partiallyMatchedCount}, not matched ${summary.notMatchedCount}, not evaluable ${summary.notEvaluableCount}`
    ),
    "",
    "Assignments"
  ];

  for (const assignment of report.assignments) {
    lines.push(`- ${assignment.modifierLabel} / ${assignment.directionKey}`);
    lines.push(`  - direction_output_key: ${assignment.directionOutputKey}`);
    lines.push(`  - raw coordinate: ${assignment.rawCoord.label}`);
    lines.push(`  - output_id: ${assignment.outputIdLabel}`);
    lines.push(
      `  - no-smash: ${assignment.noSmash.statusLabel} (${assignment.noSmash.explanation})`
    );
    lines.push("  - movement contexts:");
    for (const context of assignment.movementContexts) {
      lines.push(
        `    - ${formatMovementContextDisplayLabel(context)}: ${context.statusLabel}; outcomes ${context.matchedOutcomeSummaryLabel}; memberships ${context.matchedMembershipSummaryLabel}`
      );
    }
    lines.push("  - compound preset fits:");
    for (const fit of assignment.compoundPresetFits) {
      lines.push(
        `    - ${fit.label}: ${fit.statusLabel}; evaluated ${fit.evaluatedRequirementCount}, satisfied ${fit.satisfiedRequirementCount}, failed ${fit.failedRequirementCount}; diagnostics ${fit.diagnostics.join(" | ")}`
      );
    }
    lines.push(`  - diagnostics: ${assignment.diagnostics.join(" | ")}`);
  }

  lines.push("");
  lines.push("Report diagnostics");
  for (const diagnostic of report.diagnostics) {
    lines.push(`- ${diagnostic}`);
  }
  lines.push("");
  lines.push(`Note: ${report.note}`);

  return lines.join("\n");
}

function selectReviewAssignments(
  review: ProfileReviewViewModel,
  assignmentIds: readonly string[] | undefined
): ProfileReviewViewModel["semanticReview"]["assignments"] {
  if (assignmentIds === undefined) {
    return review.semanticReview.assignments;
  }

  const selectedIds = new Set(assignmentIds);
  return review.semanticReview.assignments.filter((assignment) =>
    selectedIds.has(assignment.assignmentId)
  );
}

function formatMovementContextDisplayLabel(value: {
  sourceState: MovementSourceStateLabel | undefined;
  mapVariantLabel: string;
}): string {
  if (value.sourceState === undefined) {
    return value.mapVariantLabel;
  }

  const statePrefix = `${value.sourceState} / `;
  return value.mapVariantLabel.startsWith(statePrefix)
    ? value.mapVariantLabel
    : `${statePrefix}${value.mapVariantLabel}`;
}

function formatMovementBoundaryLines(boundary: string): readonly string[] {
  return Object.freeze(
    boundary
      .split(";")
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
  );
}

function collectMovementContextLabels(
  assignments: readonly ProfileSemanticReviewAssignmentReportV1[]
): readonly string[] {
  return Object.freeze(
    Array.from(
      new Set(
        assignments.flatMap((assignment) =>
          assignment.movementContexts.map(
            (context) =>
              `${formatMovementContextDisplayLabel(context)} (${context.registryId})`
          )
        )
      )
    ).sort((left, right) => left.localeCompare(right))
  );
}

function buildSummary(args: {
  review: ProfileReviewViewModel;
  selectedAssignments: ProfileReviewViewModel["semanticReview"]["assignments"];
  assignments: readonly ProfileSemanticReviewAssignmentReportV1[];
}): ProfileSemanticReviewReportV1["summary"] {
  const movementSummaryByRegistryId = new Map<
    string,
    ProfileSemanticReviewMovementContextSummaryV1
  >();
  const compoundPresetSummaryByPresetId = new Map<
    string,
    {
      presetId: string;
      label: string;
      fullyMatchedCount: number;
      partiallyMatchedCount: number;
      notMatchedCount: number;
      notEvaluableCount: number;
    }
  >(
    listMovementCompoundPresets().map((preset) => [
      preset.presetId,
      {
        presetId: preset.presetId,
        label: preset.label,
        fullyMatchedCount: 0,
        partiallyMatchedCount: 0,
        notMatchedCount: 0,
        notEvaluableCount: 0
      }
    ])
  );

  for (const assignment of args.assignments) {
    for (const context of assignment.movementContexts) {
      const summary =
        movementSummaryByRegistryId.get(context.registryId) ??
        createMovementContextSummary(context);
      movementSummaryByRegistryId.set(context.registryId, summary);

      summary.sourceState = context.sourceState;
      summary.mapVariantId = context.mapVariantId;
      summary.mapVariantLabel = context.mapVariantLabel;
      switch (context.status) {
        case "matched":
          summary.matchedCount += 1;
          break;
        case "not_matched":
          summary.notMatchedCount += 1;
          break;
        case "unresolved_output_id":
          summary.unresolvedOutputIdCount += 1;
          break;
        case "no_semantic_data":
          summary.noSemanticDataCount += 1;
          break;
        case "source_unavailable":
          summary.sourceUnavailableCount += 1;
          break;
      }
    }

    for (const fit of assignment.compoundPresetFits) {
      const summary = compoundPresetSummaryByPresetId.get(fit.presetId);
      if (summary === undefined) {
        continue;
      }

      summary.label = fit.label;
      switch (fit.status) {
        case "fully_matched":
          summary.fullyMatchedCount += 1;
          break;
        case "partially_matched":
          summary.partiallyMatchedCount += 1;
          break;
        case "not_matched":
          summary.notMatchedCount += 1;
          break;
        case "not_evaluable":
          summary.notEvaluableCount += 1;
          break;
      }
    }
  }

  const noSmashExcludedCount = args.assignments.filter(
    (assignment) => assignment.noSmash.status === "excluded"
  ).length;
  const noSmashNotExcludedCount = args.assignments.filter(
    (assignment) => assignment.noSmash.status === "not_excluded"
  ).length;
  const noSmashUnavailableCount = args.assignments.filter(
    (assignment) => assignment.noSmash.status === "unavailable"
  ).length;
  const noSmashUnresolvedOutputIdCount = args.assignments.filter(
    (assignment) => assignment.noSmash.status === "unresolved_output_id"
  ).length;
  const knownOutputIdCount = args.assignments.filter(
    (assignment) => assignment.outputIdStatus === "resolved"
  ).length;
  const semanticDiagnosticsCount = args.selectedAssignments.reduce(
    (count, assignment) => count + assignment.inspection.diagnostics.length,
    0
  );

  return {
    reviewAvailable: args.review.semanticReview.available,
    assignedDirectionsInspectedCount: args.assignments.length,
    totalAssignedDirectionsCount: args.review.semanticReview.totalAssignedDirections,
    knownOutputIdCount,
    noSmashExcludedCount,
    noSmashNotExcludedCount,
    noSmashUnavailableCount,
    noSmashUnresolvedOutputIdCount,
    semanticDiagnosticsCount,
    movementContextSummaries: [...movementSummaryByRegistryId.values()]
      .sort((left, right) => {
        const stateOrdering =
          getMovementSourceStateSortOrder(left.sourceState) -
          getMovementSourceStateSortOrder(right.sourceState);
        if (stateOrdering !== 0) {
          return stateOrdering;
        }

        const labelOrdering = left.mapVariantLabel.localeCompare(right.mapVariantLabel);
        return labelOrdering !== 0
          ? labelOrdering
          : left.registryId.localeCompare(right.registryId);
      })
      .map((summary) => {
      return {
        registryId: summary.registryId,
        sourceState: summary.sourceState,
        mapVariantId: summary.mapVariantId,
        mapVariantLabel: normalizeDisplayLabel(
          summary.mapVariantLabel,
          "Unknown movement context label (unavailable)"
        ),
        matchedCount: summary.matchedCount,
        notMatchedCount: summary.notMatchedCount,
        unresolvedOutputIdCount: summary.unresolvedOutputIdCount,
        noSemanticDataCount: summary.noSemanticDataCount,
        sourceUnavailableCount: summary.sourceUnavailableCount
      };
    }),
    compoundPresetFitSummaries: listMovementCompoundPresets().map((preset) => {
      const summary = compoundPresetSummaryByPresetId.get(preset.presetId);
      return {
        presetId: preset.presetId,
        label: normalizeDisplayLabel(preset.label, "Unknown compound preset (unavailable)"),
        fullyMatchedCount: summary?.fullyMatchedCount ?? 0,
        partiallyMatchedCount: summary?.partiallyMatchedCount ?? 0,
        notMatchedCount: summary?.notMatchedCount ?? 0,
        notEvaluableCount: summary?.notEvaluableCount ?? 0
      };
    })
  };
}

function createMovementContextSummary(
  context: ProfileSemanticReviewAssignmentReportV1["movementContexts"][number]
): ProfileSemanticReviewMovementContextSummaryV1 {
  return {
    registryId: context.registryId,
    sourceState: context.sourceState,
    mapVariantId: context.mapVariantId,
    mapVariantLabel: context.mapVariantLabel,
    matchedCount: 0,
    notMatchedCount: 0,
    unresolvedOutputIdCount: 0,
    noSemanticDataCount: 0,
    sourceUnavailableCount: 0
  };
}

function buildReportDiagnostics(
  selectedAssignments: ProfileReviewViewModel["semanticReview"]["assignments"]
): readonly string[] {
  const diagnostics = selectedAssignments.flatMap((assignment) =>
    assignment.inspection.diagnostics.map(
      (diagnostic) =>
        `${assignment.modifierLabel} / ${assignment.directionKey}: ${diagnostic.message}`
    )
  );

  return diagnostics.length === 0 ? Object.freeze(["none"]) : Object.freeze(diagnostics);
}

function buildMatchSummaryLabel(args: {
  values: readonly string[];
  status: MovementOutcomeContextStatus;
}): string {
  if (args.values.length > 0) {
    return args.values.join(", ");
  }

  if (args.status === "not_matched" || args.status === "matched") {
    return "none";
  }

  if (args.status === "unresolved_output_id") {
    return "unknown/unavailable";
  }

  return "unavailable";
}

function formatRawCoord(rawX: number, rawY: number): string {
  return `(${rawX}, ${rawY})`;
}

function normalizeDisplayLabel(value: unknown, fallback: string): string {
  if (typeof value !== "string") {
    return fallback;
  }

  const normalized = value.trim();
  return normalized.length === 0 ? fallback : normalized;
}

function validateMetadata(value: unknown, diagnostics: string[]): void {
  const metadata = toRecord(value);
  if (metadata === undefined) {
    diagnostics.push("metadata must be an object");
    return;
  }

  if (typeof metadata.profileDatasetId !== "string") {
    diagnostics.push("metadata.profileDatasetId must be a string");
  }
  if (typeof metadata.loadedDatasetId !== "string") {
    diagnostics.push("metadata.loadedDatasetId must be a string");
  }
  if (typeof metadata.datasetIdsMatch !== "boolean") {
    diagnostics.push("metadata.datasetIdsMatch must be a boolean");
  }
  if (typeof metadata.reviewAvailable !== "boolean") {
    diagnostics.push("metadata.reviewAvailable must be a boolean");
  }
  if (!isReportScope(metadata.reportScope)) {
    diagnostics.push("metadata.reportScope must be full_profile or filtered_view");
  }
  if (typeof metadata.assignmentCountInReport !== "number") {
    diagnostics.push("metadata.assignmentCountInReport must be a number");
  }
  if (typeof metadata.totalAssignedDirectionsCount !== "number") {
    diagnostics.push("metadata.totalAssignedDirectionsCount must be a number");
  }
  if (typeof metadata.semanticReviewNote !== "string") {
    diagnostics.push("metadata.semanticReviewNote must be a string");
  }
}

function validateBoundaries(value: unknown, diagnostics: string[]): void {
  const boundaries = toRecord(value);
  if (boundaries === undefined) {
    diagnostics.push("boundaries must be an object");
    return;
  }

  if (typeof boundaries.semanticAuthority !== "string") {
    diagnostics.push("boundaries.semanticAuthority must be a string");
  }
  if (typeof boundaries.neutralExportBoundary !== "string") {
    diagnostics.push("boundaries.neutralExportBoundary must be a string");
  }
  if (typeof boundaries.noSmashScope !== "string") {
    diagnostics.push("boundaries.noSmashScope must be a string");
  }
  if (typeof boundaries.movementContextBoundary !== "string") {
    diagnostics.push("boundaries.movementContextBoundary must be a string");
  }
  if (!isStringArray(boundaries.standingGroundedMovementContexts)) {
    diagnostics.push("boundaries.standingGroundedMovementContexts must be a string array");
  }
}

function validateSummary(value: unknown, diagnostics: string[]): void {
  const summary = toRecord(value);
  if (summary === undefined) {
    diagnostics.push("summary must be an object");
    return;
  }

  if (typeof summary.reviewAvailable !== "boolean") {
    diagnostics.push("summary.reviewAvailable must be a boolean");
  }
  validateNumberField(summary, "assignedDirectionsInspectedCount", diagnostics, "summary");
  validateNumberField(summary, "totalAssignedDirectionsCount", diagnostics, "summary");
  validateNumberField(summary, "knownOutputIdCount", diagnostics, "summary");
  validateNumberField(summary, "noSmashExcludedCount", diagnostics, "summary");
  validateNumberField(summary, "noSmashNotExcludedCount", diagnostics, "summary");
  validateNumberField(summary, "noSmashUnavailableCount", diagnostics, "summary");
  validateNumberField(summary, "noSmashUnresolvedOutputIdCount", diagnostics, "summary");
  validateNumberField(summary, "semanticDiagnosticsCount", diagnostics, "summary");

  const movementContextSummaries = summary.movementContextSummaries;
  if (!Array.isArray(movementContextSummaries)) {
    diagnostics.push("summary.movementContextSummaries must be an array");
  } else if (
    movementContextSummaries.some((item) => !isMovementContextSummaryRecord(item))
  ) {
    diagnostics.push("summary.movementContextSummaries contains malformed entries");
  }

  const compoundPresetFitSummaries = summary.compoundPresetFitSummaries;
  if (!Array.isArray(compoundPresetFitSummaries)) {
    diagnostics.push("summary.compoundPresetFitSummaries must be an array");
  } else if (
    compoundPresetFitSummaries.some((item) => !isCompoundPresetSummaryRecord(item))
  ) {
    diagnostics.push("summary.compoundPresetFitSummaries contains malformed entries");
  }
}

function validateAssignments(value: unknown, diagnostics: string[]): void {
  if (!Array.isArray(value)) {
    diagnostics.push("assignments must be an array");
    return;
  }

  if (value.some((assignment) => !isAssignmentReportRecord(assignment))) {
    diagnostics.push("assignments contains malformed entries");
  }
}

function isMovementContextSummaryRecord(value: unknown): boolean {
  const summary = toRecord(value);
  if (summary === undefined) {
    return false;
  }

  return (
    typeof summary.registryId === "string" &&
    (summary.sourceState === undefined ||
      summary.sourceState === "Standing" ||
      summary.sourceState === "Walking" ||
      summary.sourceState === "Crouching" ||
      summary.sourceState === "Running" ||
      summary.sourceState === "Dashing" ||
      summary.sourceState === "Airborne") &&
    typeof summary.mapVariantId === "string" &&
    typeof summary.mapVariantLabel === "string" &&
    typeof summary.matchedCount === "number" &&
    typeof summary.notMatchedCount === "number" &&
    typeof summary.unresolvedOutputIdCount === "number" &&
    typeof summary.noSemanticDataCount === "number" &&
    typeof summary.sourceUnavailableCount === "number"
  );
}

function isCompoundPresetSummaryRecord(value: unknown): boolean {
  const summary = toRecord(value);
  if (summary === undefined) {
    return false;
  }

  return (
    typeof summary.presetId === "string" &&
    typeof summary.label === "string" &&
    typeof summary.fullyMatchedCount === "number" &&
    typeof summary.partiallyMatchedCount === "number" &&
    typeof summary.notMatchedCount === "number" &&
    typeof summary.notEvaluableCount === "number"
  );
}

function isAssignmentReportRecord(value: unknown): boolean {
  const assignment = toRecord(value);
  if (assignment === undefined) {
    return false;
  }

  const rawCoord = toRecord(assignment.rawCoord);
  const noSmash = toRecord(assignment.noSmash);
  return (
    typeof assignment.assignmentId === "string" &&
    typeof assignment.modifierLabel === "string" &&
    typeof assignment.directionKey === "number" &&
    typeof assignment.directionOutputKey === "string" &&
    rawCoord !== undefined &&
    typeof rawCoord.rawX === "number" &&
    typeof rawCoord.rawY === "number" &&
    typeof rawCoord.label === "string" &&
    (assignment.outputIdStatus === "resolved" ||
      assignment.outputIdStatus === "unresolved_output_id") &&
    (assignment.outputId === null || typeof assignment.outputId === "string") &&
    typeof assignment.outputIdLabel === "string" &&
    noSmash !== undefined &&
    typeof noSmash.status === "string" &&
    typeof noSmash.statusLabel === "string" &&
    typeof noSmash.contextLabel === "string" &&
    typeof noSmash.explanation === "string" &&
    Array.isArray(assignment.movementContexts) &&
    Array.isArray(assignment.compoundPresetFits) &&
    isStringArray(assignment.diagnostics)
  );
}

function validateNumberField(
  value: Record<string, unknown>,
  key: string,
  diagnostics: string[],
  scope: string
): void {
  if (typeof value[key] !== "number") {
    diagnostics.push(`${scope}.${key} must be a number`);
  }
}

function toRecord(value: unknown): Record<string, unknown> | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return undefined;
  }

  return value as Record<string, unknown>;
}

function isStringArray(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isReportScope(value: unknown): value is ProfileSemanticReviewReportScope {
  return value === "full_profile" || value === "filtered_view";
}
