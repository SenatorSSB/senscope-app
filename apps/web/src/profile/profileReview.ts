import type { IndexedDataset } from "@senscope/dataset";
import { profileSchema, type Profile } from "@senscope/domain";
import { exportProfileJson } from ".";
import {
  buildProfileSemanticReview,
  type ProfileSemanticReview
} from "./profileSemanticReview";
import type {
  ModifierCoverageDiagnostic,
  ProfileDiagnosticsSummary
} from "./profileDiagnostics";

export type ProfileReviewStatus = "ready" | "review_recommended";

export type ProfileReviewChecklistItem = {
  id: string;
  label: string;
  status: "pass" | "review";
  message: string;
};

export type ProfileReviewViewModel = {
  profileDatasetId: string;
  loadedDatasetId: string;
  datasetIdsMatch: boolean;
  status: ProfileReviewStatus;
  statusLabel: string;
  statusMessage: string;
  modifierCoverage: readonly ModifierCoverageDiagnostic[];
  semanticReview: ProfileSemanticReview;
  checklist: readonly ProfileReviewChecklistItem[];
  duplicateRawCount: number;
  duplicateEffectiveCount: number;
  warningCount: number;
  infoCount: number;
};

export function buildProfileReviewViewModel({
  dataset,
  diagnostics,
  profile
}: {
  profile: Profile;
  dataset: IndexedDataset;
  diagnostics: ProfileDiagnosticsSummary;
}): ProfileReviewViewModel {
  const assignmentCount = diagnostics.coverage.reduce(
    (count, coverage) => count + coverage.assignedCount,
    0
  );
  const emptyModifierCount = diagnostics.coverage.filter(
    (coverage) => coverage.assignedCount === 0
  ).length;
  const unassignedNeutralCount = diagnostics.coverage.filter(
    (coverage) => !coverage.neutralAssigned
  ).length;
  const duplicateRawCount = diagnostics.diagnostics.filter(
    (diagnostic) => diagnostic.kind === "duplicate_raw_coord"
  ).length;
  const duplicateEffectiveCount = diagnostics.diagnostics.filter(
    (diagnostic) => diagnostic.kind === "duplicate_effective_output"
  ).length;
  const warningCount = diagnostics.diagnostics.filter(
    (diagnostic) => diagnostic.severity === "warning"
  ).length;
  const infoCount = diagnostics.diagnostics.filter(
    (diagnostic) => diagnostic.severity === "info"
  ).length;
  const semanticReview = buildProfileSemanticReview({
    dataset,
    profile
  });
  const unresolvedSemanticAssignmentCount =
    semanticReview.totalAssignedDirections - semanticReview.assignmentsWithKnownOutputId;
  const datasetMatches = profile.dataset_id === dataset.datasetId;
  const exportPure = canRoundtripNeutralProfileExport(profile);
  const checklist: ProfileReviewChecklistItem[] = [
    {
      id: "dataset-match",
      label: "Dataset match",
      status: datasetMatches ? "pass" : "review",
      message: datasetMatches
        ? "Profile dataset matches the loaded dataset."
        : "Dataset mismatch; raw assignments remain preserved, but dataset-derived review details are limited."
    },
    {
      id: "has-assignment",
      label: "At least one assignment",
      status: assignmentCount > 0 ? "pass" : "review",
      message:
        assignmentCount > 0
          ? `${assignmentCount} assignment${assignmentCount === 1 ? "" : "s"} saved as raw profile coordinates.`
          : "No assignments saved yet; add raw coordinates before relying on review details or exporting the neutral Profile JSON."
    },
    {
      id: "modifier-coverage",
      label: "Modifier coverage",
      status: emptyModifierCount === 0 ? "pass" : "review",
      message:
        emptyModifierCount === 0
          ? "Every modifier has at least one assignment."
          : `${emptyModifierCount} modifier${
              emptyModifierCount === 1 ? " has" : "s have"
            } no assignments.`
    },
    {
      id: "neutral-status",
      label: "Neutral visibility/status",
      status: unassignedNeutralCount === 0 ? "pass" : "review",
      message:
        unassignedNeutralCount === 0
          ? "Neutral 5 is assigned for every modifier."
          : `${unassignedNeutralCount} modifier${
              unassignedNeutralCount === 1 ? " has" : "s have"
            } Neutral 5 unassigned. This is a visibility review item only; neutral Profile JSON still preserves raw assignments.`
    },
    {
      id: "duplicate-raw",
      label: "Duplicate raw coordinates",
      status: duplicateRawCount === 0 ? "pass" : "review",
      message:
        duplicateRawCount === 0
          ? "No duplicate raw coordinate issues found."
          : `${duplicateRawCount} duplicate raw coordinate issue${
              duplicateRawCount === 1 ? "" : "s"
            } found.`
    },
    {
      id: "duplicate-effective",
      label: "Duplicate effective outputs",
      status: duplicateEffectiveCount === 0 ? "pass" : "review",
      message:
        duplicateEffectiveCount === 0
          ? "No same effective output duplicates found."
          : `${duplicateEffectiveCount} same effective output duplicate${
              duplicateEffectiveCount === 1 ? "" : "s"
            } found.`
    },
    {
      id: "import-report",
      label: "Import/report state",
      status: "pass",
      message:
        "Import reports and restored app-local workspace state are separate from the neutral Profile JSON artifact."
    },
    {
      id: "semantic-assignment-review",
      label: "Semantic assignment review",
      status: semanticReview.available ? "pass" : "review",
      message: semanticReview.available
        ? `${semanticReview.assignmentsWithKnownOutputId}/${semanticReview.totalAssignedDirections} assigned direction${
            semanticReview.totalAssignedDirections === 1 ? "" : "s"
          } resolved to output_id for source-backed semantic review${
            unresolvedSemanticAssignmentCount === 0
              ? "."
              : `; ${unresolvedSemanticAssignmentCount} raw coordinate${
                  unresolvedSemanticAssignmentCount === 1 ? "" : "s"
                } had no dataset output_id match and ${
                  unresolvedSemanticAssignmentCount === 1 ? "remains" : "remain"
                } saved profile data.`
          }`
        : "Semantic assignment review is unavailable until profile and dataset ids match."
    },
    {
      id: "export-format",
      label: "Export format",
      status: exportPure ? "pass" : "review",
      message: exportPure
        ? "Download and copy use the app-owned neutral Profile JSON payload."
        : "Neutral Profile JSON export could not be validated."
    }
  ];
  const status: ProfileReviewStatus = checklist.some(
    (item) => item.status === "review"
  )
    ? "review_recommended"
    : "ready";

  return {
    profileDatasetId: profile.dataset_id,
    loadedDatasetId: dataset.datasetId,
    datasetIdsMatch: datasetMatches,
    status,
    statusLabel: status === "ready" ? "Ready" : "Review recommended",
    statusMessage:
      status === "ready"
        ? "Ready to export app-owned neutral Profile JSON."
        : "Review recommended before export. Download and copy remain available unless the export-format check is blocked.",
    modifierCoverage: diagnostics.coverage,
    semanticReview,
    checklist,
    duplicateRawCount,
    duplicateEffectiveCount,
    warningCount,
    infoCount
  };
}

function canRoundtripNeutralProfileExport(profile: Profile): boolean {
  try {
    profileSchema.parse(JSON.parse(exportProfileJson(profile)));
    return true;
  } catch {
    return false;
  }
}
