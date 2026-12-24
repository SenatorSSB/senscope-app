import type { IndexedDataset } from "@senscope/dataset";
import type { DirectionKey, Profile, RawCoord } from "@senscope/domain";

export type ExportAdapterId = string;

export type ExportAdapterTargetKind =
  | "neutral_json"
  | "vendor_file"
  | "clipboard_text"
  | "human_readable_preview";

export type ExportAdapterCapability =
  | "preview_only"
  | "file_export"
  | "single_modifier"
  | "multi_modifier"
  | "full_9_way"
  | "neutral_output"
  | "non_center_neutral"
  | "left_right_mirroring"
  | "dataset_effective_preview";

export type ExportSeverity = "info" | "warning" | "error";

export type ExportReadiness =
  | "ready"
  | "ready_with_warnings"
  | "blocked"
  | "preview_only";

export type ExportDiagnosticCategory =
  | "profile_structure"
  | "dataset_compatibility"
  | "target_capability"
  | "target_constraint"
  | "preview_notice";

export type ExportDiagnostic = {
  severity: ExportSeverity;
  category: ExportDiagnosticCategory;
  code: string;
  message: string;
  modifierId?: string;
  directionKey?: DirectionKey;
  rawCoord?: RawCoord;
};

export type ExportCapabilityReport = {
  adapterId: ExportAdapterId;
  adapterLabel: string;
  readiness: ExportReadiness;
  supportedCapabilities: readonly ExportAdapterCapability[];
  unsupportedCapabilities: readonly ExportAdapterCapability[];
  diagnostics: readonly ExportDiagnostic[];
};

export type ExportPreviewArtifact = {
  artifactId: string;
  label: string;
  mimeType: string;
  content: string;
  filename?: string;
};

export type ExportAdapterContext = {
  profile: Profile;
  dataset: IndexedDataset;
  selectedModifierId?: string;
};

export type ExportAdapter = {
  id: ExportAdapterId;
  label: string;
  description: string;
  targetKinds: readonly ExportAdapterTargetKind[];
  assess(context: ExportAdapterContext): ExportCapabilityReport;
  preview(context: ExportAdapterContext): readonly ExportPreviewArtifact[];
  export?(context: ExportAdapterContext): readonly ExportPreviewArtifact[];
};
