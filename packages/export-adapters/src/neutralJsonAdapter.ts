import { profileSchema, type Profile } from "@senscope/domain";
import {
  createDatasetMismatchDiagnostic,
  createProfileEmptyDiagnostic
} from "./diagnostics.js";
import type {
  ExportAdapter,
  ExportAdapterCapability,
  ExportAdapterContext,
  ExportCapabilityReport,
  ExportDiagnostic,
  ExportPreviewArtifact
} from "./types.js";

const supportedCapabilities = [
  "preview_only",
  "file_export",
  "multi_modifier",
  "full_9_way",
  "neutral_output",
  "non_center_neutral",
  "dataset_effective_preview"
] as const satisfies readonly ExportAdapterCapability[];

const unsupportedCapabilities = [
  "single_modifier",
  "left_right_mirroring"
] as const satisfies readonly ExportAdapterCapability[];

export const neutralJsonExportAdapter: ExportAdapter = {
  id: "neutral-json",
  label: "Neutral JSON",
  description:
    "App-owned neutral Profile JSON. This adapter previews the canonical Senscope profile artifact without vendor-specific projection.",
  targetKinds: ["neutral_json", "human_readable_preview"],
  assess(context) {
    return assessNeutralJsonExport(context);
  },
  preview(context) {
    return [buildNeutralJsonArtifact(context.profile)];
  },
  export(context) {
    return [buildNeutralJsonArtifact(context.profile)];
  }
};

export function assessNeutralJsonExport(
  context: ExportAdapterContext
): ExportCapabilityReport {
  const profile = profileSchema.parse(context.profile);
  const diagnostics: ExportDiagnostic[] = [];

  if (countAssignments(profile) === 0) {
    diagnostics.push(createProfileEmptyDiagnostic());
  }

  if (profile.dataset_id !== context.dataset.datasetId) {
    diagnostics.push(
      createDatasetMismatchDiagnostic({
        datasetId: context.dataset.datasetId,
        profileDatasetId: profile.dataset_id
      })
    );
  }

  return {
    adapterId: neutralJsonExportAdapter.id,
    adapterLabel: neutralJsonExportAdapter.label,
    readiness: diagnostics.length === 0 ? "ready" : "ready_with_warnings",
    supportedCapabilities,
    unsupportedCapabilities,
    diagnostics
  };
}

export function buildNeutralJsonArtifact(profile: Profile): ExportPreviewArtifact {
  const parsedProfile = profileSchema.parse(profile);

  return {
    artifactId: "neutral-profile-json",
    label: "Neutral Profile JSON",
    mimeType: "application/json",
    filename: neutralJsonProfileFilename(parsedProfile),
    content: serializeNeutralProfile(parsedProfile)
  };
}

export function serializeNeutralProfile(profile: Profile): string {
  return `${JSON.stringify(profileSchema.parse(profile), null, 2)}\n`;
}

export function neutralJsonProfileFilename(profile: Profile): string {
  return `${profile.profile_id.replace(/[^a-zA-Z0-9._-]+/g, "-")}.json`;
}

function countAssignments(profile: Profile): number {
  return profile.modifiers.reduce(
    (count, modifier) =>
      count +
      Object.values(modifier.outputs_by_direction).filter(
        (rawCoord) => rawCoord !== undefined
      ).length,
    0
  );
}
