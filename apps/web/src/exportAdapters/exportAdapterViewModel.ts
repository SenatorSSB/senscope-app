import type {
  ExportAdapter,
  ExportAdapterCapability,
  ExportAdapterTargetKind,
  ExportCapabilityReport,
  ExportDiagnostic,
  ExportDiagnosticCategory,
  ExportPreviewArtifact,
  ExportReadiness,
  ExportSeverity
} from "@senscope/export-adapters";

export type ExportAdapterPanelViewModel = {
  adapters: readonly ExportAdapterReportViewModel[];
};

export type ExportAdapterReportViewModel = {
  adapterId: string;
  adapterLabel: string;
  adapterDescription: string;
  roleLabel: string;
  roleSummary: string;
  readiness: ExportReadiness;
  readinessLabel: string;
  readinessSummary: string;
  readinessTone: "ready" | "warning" | "blocked" | "neutral";
  diagnosticCount: number;
  artifactCount: number;
  targetKindLabels: readonly string[];
  supportedCapabilityLabels: readonly string[];
  unsupportedCapabilityLabels: readonly string[];
  diagnosticGroups: readonly ExportDiagnosticGroupViewModel[];
  artifacts: readonly ExportArtifactViewModel[];
};

export type ExportDiagnosticGroupViewModel = {
  category: ExportDiagnosticCategory;
  categoryLabel: string;
  diagnostics: readonly ExportDiagnosticViewModel[];
};

export type ExportDiagnosticViewModel = {
  severity: ExportSeverity;
  severityLabel: string;
  severityTone: "info" | "warning" | "error";
  code: string;
  message: string;
  subjectLabel?: string;
};

export type ExportArtifactViewModel = {
  artifactId: string;
  label: string;
  mimeType: string;
  filename: string;
  sizeLabel: string;
  previewText?: string;
};

const previewTextLimit = 800;

const readinessLabels: Record<ExportReadiness, string> = {
  ready: "Ready",
  ready_with_warnings: "Ready with warnings",
  blocked: "Blocked",
  preview_only: "Preview only"
};

const readinessTones: Record<
  ExportReadiness,
  ExportAdapterReportViewModel["readinessTone"]
> = {
  ready: "ready",
  ready_with_warnings: "warning",
  blocked: "blocked",
  preview_only: "neutral"
};

const targetKindLabels: Record<ExportAdapterTargetKind, string> = {
  neutral_json: "Neutral JSON",
  vendor_file: "Vendor file",
  clipboard_text: "Clipboard text",
  human_readable_preview: "Human-readable preview"
};

const capabilityLabels: Record<ExportAdapterCapability, string> = {
  preview_only: "Preview only",
  file_export: "File export",
  single_modifier: "Single modifier",
  multi_modifier: "Multi-modifier",
  full_9_way: "Full 9-way",
  neutral_output: "Neutral output",
  non_center_neutral: "Non-center neutral",
  left_right_mirroring: "Left/right mirroring",
  dataset_effective_preview: "Dataset effective preview"
};

const categoryOrder: readonly ExportDiagnosticCategory[] = [
  "profile_structure",
  "dataset_compatibility",
  "target_capability",
  "target_constraint",
  "preview_notice"
];

const categoryLabels: Record<ExportDiagnosticCategory, string> = {
  profile_structure: "Profile structure",
  dataset_compatibility: "Dataset compatibility",
  target_capability: "Target capability",
  target_constraint: "Target constraint",
  preview_notice: "Preview notice"
};

const severityLabels: Record<ExportSeverity, string> = {
  info: "Info",
  warning: "Warning",
  error: "Error"
};

const severityTones: Record<
  ExportSeverity,
  ExportDiagnosticViewModel["severityTone"]
> = {
  info: "info",
  warning: "warning",
  error: "error"
};

export function buildExportAdapterPanelViewModel(
  reports: readonly {
    adapter: ExportAdapter;
    report: ExportCapabilityReport;
    artifacts: readonly ExportPreviewArtifact[];
  }[]
): ExportAdapterPanelViewModel {
  return {
    adapters: reports.map(({ adapter, artifacts, report }) =>
      buildExportAdapterReportViewModel({
        adapter,
        artifacts,
        report
      })
    )
  };
}

export function buildExportAdapterReportViewModel({
  adapter,
  artifacts,
  report
}: {
  adapter: ExportAdapter;
  report: ExportCapabilityReport;
  artifacts: readonly ExportPreviewArtifact[];
}): ExportAdapterReportViewModel {
  const role = buildAdapterRole(adapter.id);

  return {
    adapterId: adapter.id,
    adapterLabel: report.adapterLabel,
    adapterDescription: adapter.description,
    roleLabel: role.label,
    roleSummary: role.summary,
    readiness: report.readiness,
    readinessLabel: readinessLabels[report.readiness],
    readinessSummary: buildReadinessSummary(report, artifacts),
    readinessTone: readinessTones[report.readiness],
    diagnosticCount: report.diagnostics.length,
    artifactCount: artifacts.length,
    targetKindLabels: adapter.targetKinds.map(formatTargetKind),
    supportedCapabilityLabels:
      report.supportedCapabilities.map(formatCapability),
    unsupportedCapabilityLabels:
      report.unsupportedCapabilities.map(formatCapability),
    diagnosticGroups: buildDiagnosticGroups(report.diagnostics),
    artifacts: artifacts.map(formatArtifact)
  };
}

export function buildReadinessSummary(
  report: ExportCapabilityReport,
  artifacts: readonly ExportPreviewArtifact[]
): string {
  const artifactSummary =
    artifacts.length === 1
      ? "1 preview artifact"
      : `${artifacts.length} preview artifacts`;
  const diagnosticSummary =
    report.diagnostics.length === 1
      ? "1 readiness reason"
      : `${report.diagnostics.length} readiness reasons`;

  switch (report.readiness) {
    case "ready":
      return `Adapter can produce its artifact; ${artifactSummary} and ${diagnosticSummary} reported.`;
    case "ready_with_warnings":
      return `Adapter can produce its artifact; ${artifactSummary} and ${diagnosticSummary} to review.`;
    case "blocked":
      return `Adapter cannot produce its target artifact yet; ${artifactSummary} and ${diagnosticSummary} block this adapter.`;
    case "preview_only":
      return `Adapter reports preview-only output; ${artifactSummary} and ${diagnosticSummary} reported.`;
  }
}

function buildAdapterRole(adapterId: string): {
  label: string;
  summary: string;
} {
  if (adapterId === "neutral-json") {
    return {
      label: "Canonical export artifact",
      summary: "Matches the app-owned neutral Profile JSON export format."
    };
  }

  if (adapterId === "smash-box-manual-entry") {
    return {
      label: "Manual guidance only",
      summary:
        "Human-readable helper for manual entry and review; not an importable vendor file and does not write to a controller or firmware target."
    };
  }

  return {
    label: "Capability report",
    summary: "Adapter-specific readiness and preview diagnostics."
  };
}

export function formatTargetKind(targetKind: ExportAdapterTargetKind): string {
  return targetKindLabels[targetKind];
}

export function formatCapability(
  capability: ExportAdapterCapability
): string {
  return capabilityLabels[capability];
}

export function buildDiagnosticGroups(
  diagnostics: readonly ExportDiagnostic[]
): readonly ExportDiagnosticGroupViewModel[] {
  return categoryOrder
    .map((category) => {
      const categoryDiagnostics = diagnostics.filter(
        (diagnostic) => diagnostic.category === category
      );

      return {
        category,
        categoryLabel: categoryLabels[category],
        diagnostics: categoryDiagnostics.map(formatDiagnostic)
      };
    })
    .filter((group) => group.diagnostics.length > 0);
}

export function formatDiagnostic(
  diagnostic: ExportDiagnostic
): ExportDiagnosticViewModel {
  const subjectLabel = formatDiagnosticSubject(diagnostic);

  return {
    severity: diagnostic.severity,
    severityLabel: severityLabels[diagnostic.severity],
    severityTone: severityTones[diagnostic.severity],
    code: diagnostic.code,
    message: diagnostic.message,
    ...(subjectLabel === undefined ? {} : { subjectLabel })
  };
}

export function formatDiagnosticSubject(
  diagnostic: ExportDiagnostic
): string | undefined {
  const parts = [
    diagnostic.modifierId === undefined
      ? undefined
      : `Modifier ${diagnostic.modifierId}`,
    diagnostic.directionKey === undefined
      ? undefined
      : `Direction ${diagnostic.directionKey}`,
    diagnostic.rawCoord === undefined
      ? undefined
      : `Raw (${diagnostic.rawCoord.raw_x}, ${diagnostic.rawCoord.raw_y})`
  ].filter((part): part is string => part !== undefined);

  return parts.length === 0 ? undefined : parts.join(" · ");
}

export function formatArtifact(
  artifact: ExportPreviewArtifact
): ExportArtifactViewModel {
  const previewText = formatPreviewText(artifact.content);

  return {
    artifactId: artifact.artifactId,
    label: artifact.label,
    mimeType: artifact.mimeType,
    filename: artifact.filename ?? `${artifact.artifactId}.txt`,
    sizeLabel: formatByteSize(artifact.content),
    ...(previewText === undefined ? {} : { previewText })
  };
}

export function formatByteSize(content: string): string {
  const byteLength = new TextEncoder().encode(content).length;

  return `${byteLength.toLocaleString()} bytes`;
}

export function formatPreviewText(content: string): string | undefined {
  if (content.length === 0) {
    return undefined;
  }

  if (content.length <= previewTextLimit) {
    return content;
  }

  return `${content.slice(0, previewTextLimit)}...`;
}
