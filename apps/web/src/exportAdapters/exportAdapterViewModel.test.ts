import type {
  ExportAdapter,
  ExportCapabilityReport
} from "@senscope/export-adapters";
import { describe, expect, it } from "vitest";
import {
  buildDiagnosticGroups,
  buildExportAdapterReportViewModel,
  formatArtifact,
  formatDiagnostic,
  formatDiagnosticSubject,
  formatPreviewText
} from "./exportAdapterViewModel";

const testAdapter = {
  id: "test-adapter",
  label: "Test Adapter",
  description: "Adapter used by view-model tests.",
  targetKinds: [
    "neutral_json",
    "vendor_file",
    "clipboard_text",
    "human_readable_preview"
  ],
  assess: () => {
    throw new Error("not used");
  },
  preview: () => []
} satisfies ExportAdapter;

describe("export adapter view model", () => {
  it("maps readiness labels and tones", () => {
    expect(
      buildExportAdapterReportViewModel({
        adapter: testAdapter,
        report: makeReport("ready"),
        artifacts: []
      })
    ).toMatchObject({
      readinessLabel: "Ready",
      readinessTone: "ready",
      readinessSummary:
        "Adapter can produce its artifact; 0 preview artifacts and 0 readiness reasons reported."
    });
    expect(
      buildExportAdapterReportViewModel({
        adapter: testAdapter,
        report: makeReport("ready_with_warnings"),
        artifacts: []
      })
    ).toMatchObject({
      readinessLabel: "Ready with warnings",
      readinessTone: "warning"
    });
    expect(
      buildExportAdapterReportViewModel({
        adapter: testAdapter,
        report: makeReport("blocked"),
        artifacts: []
      })
    ).toMatchObject({
      readinessLabel: "Blocked",
      readinessTone: "blocked"
    });
    expect(
      buildExportAdapterReportViewModel({
        adapter: testAdapter,
        report: makeReport("preview_only"),
        artifacts: []
      })
    ).toMatchObject({
      readinessLabel: "Preview only",
      readinessTone: "neutral"
    });
  });

  it("maps target kind labels", () => {
    const viewModel = buildExportAdapterReportViewModel({
      adapter: testAdapter,
      report: makeReport("ready"),
      artifacts: []
    });

    expect(viewModel.targetKindLabels).toEqual([
      "Neutral JSON",
      "Vendor file",
      "Clipboard text",
      "Human-readable preview"
    ]);
  });

  it("maps supported and unsupported capability labels", () => {
    const viewModel = buildExportAdapterReportViewModel({
      adapter: testAdapter,
      report: {
        ...makeReport("ready"),
        supportedCapabilities: [
          "preview_only",
          "file_export",
          "single_modifier",
          "multi_modifier",
          "full_9_way",
          "neutral_output",
          "non_center_neutral",
          "left_right_mirroring",
          "dataset_effective_preview"
        ],
        unsupportedCapabilities: ["single_modifier", "left_right_mirroring"]
      },
      artifacts: []
    });

    expect(viewModel.supportedCapabilityLabels).toEqual([
      "Preview only",
      "File export",
      "Single modifier",
      "Multi-modifier",
      "Full 9-way",
      "Neutral output",
      "Non-center neutral",
      "Left/right mirroring",
      "Dataset effective preview"
    ]);
    expect(viewModel.unsupportedCapabilityLabels).toEqual([
      "Single modifier",
      "Left/right mirroring"
    ]);
  });

  it("groups diagnostics by category and formats severity labels", () => {
    const groups = buildDiagnosticGroups([
      {
        severity: "error",
        category: "target_constraint",
        code: "target_blocked",
        message: "Target cannot represent this assignment."
      },
      {
        severity: "warning",
        category: "profile_structure",
        code: "profile_empty",
        message: "Profile is empty."
      },
      {
        severity: "info",
        category: "preview_notice",
        code: "preview_only",
        message: "Preview only."
      }
    ]);

    expect(groups.map((group) => group.categoryLabel)).toEqual([
      "Profile structure",
      "Target constraint",
      "Preview notice"
    ]);
    expect(groups.flatMap((group) => group.diagnostics)).toMatchObject([
      {
        severityLabel: "Warning",
        severityTone: "warning"
      },
      {
        severityLabel: "Error",
        severityTone: "error"
      },
      {
        severityLabel: "Info",
        severityTone: "info"
      }
    ]);
  });

  it("formats subject labels for modifier, direction, and raw coordinate", () => {
    expect(
      formatDiagnosticSubject({
        severity: "warning",
        category: "target_capability",
        code: "subject",
        message: "Subject test.",
        modifierId: "mod-main",
        directionKey: 6,
        rawCoord: {
          raw_x: 255,
          raw_y: 128
        }
      })
    ).toBe("Modifier mod-main · Direction 6 · Raw (255, 128)");
  });

  it("omits subject labels when diagnostics have no subject fields", () => {
    expect(
      formatDiagnostic({
        severity: "info",
        category: "preview_notice",
        code: "notice",
        message: "No subject."
      }).subjectLabel
    ).toBeUndefined();
  });

  it("formats artifact size labels and preview text", () => {
    const artifact = formatArtifact({
      artifactId: "test-json",
      label: "Test JSON",
      mimeType: "application/json",
      filename: "test.json",
      content: "{\"ok\":true}\n"
    });

    expect(artifact).toMatchObject({
      filename: "test.json",
      sizeLabel: "12 bytes",
      previewText: "{\"ok\":true}\n"
    });
  });

  it("truncates preview text deterministically", () => {
    const preview = formatPreviewText("x".repeat(805));

    expect(preview).toBe(`${"x".repeat(800)}...`);
  });

  it("handles no diagnostics and no unsupported capabilities", () => {
    const viewModel = buildExportAdapterReportViewModel({
      adapter: testAdapter,
      report: {
        ...makeReport("ready"),
        diagnostics: [],
        unsupportedCapabilities: []
      },
      artifacts: []
    });

    expect(viewModel.diagnosticGroups).toEqual([]);
    expect(viewModel.unsupportedCapabilityLabels).toEqual([]);
  });

  it("summarizes readiness reasons and artifacts for scan-friendly reports", () => {
    const viewModel = buildExportAdapterReportViewModel({
      adapter: testAdapter,
      report: {
        ...makeReport("ready_with_warnings"),
        diagnostics: [
          {
            severity: "warning",
            category: "profile_structure",
            code: "profile_empty",
            message: "Profile is empty."
          }
        ]
      },
      artifacts: [
        {
          artifactId: "neutral-profile-json",
          label: "Neutral Profile JSON",
          mimeType: "application/json",
          filename: "profile.json",
          content: "{}"
        }
      ]
    });

    expect(viewModel).toMatchObject({
      diagnosticCount: 1,
      artifactCount: 1,
      readinessSummary:
        "Adapter can produce its artifact; 1 preview artifact and 1 readiness reason to review."
    });
  });

  it("labels canonical export and manual guidance adapter roles", () => {
    const neutralViewModel = buildExportAdapterReportViewModel({
      adapter: {
        ...testAdapter,
        id: "neutral-json",
        label: "Neutral JSON"
      },
      report: {
        ...makeReport("ready"),
        adapterId: "neutral-json",
        adapterLabel: "Neutral JSON"
      },
      artifacts: []
    });
    const manualGuideViewModel = buildExportAdapterReportViewModel({
      adapter: {
        ...testAdapter,
        id: "smash-box-manual-entry",
        label: "Smash Box manual-entry guide"
      },
      report: {
        ...makeReport("ready_with_warnings"),
        adapterId: "smash-box-manual-entry",
        adapterLabel: "Smash Box manual-entry guide"
      },
      artifacts: []
    });

    expect(neutralViewModel).toMatchObject({
      roleLabel: "Canonical export artifact",
      roleSummary: "Matches the app-owned neutral Profile JSON export format."
    });
    expect(manualGuideViewModel).toMatchObject({
      roleLabel: "Manual guidance only",
      roleSummary:
        "Human-readable helper for manual entry and review; not an importable vendor file and does not write to a controller or firmware target."
    });
  });
});

function makeReport(
  readiness: ExportCapabilityReport["readiness"]
): ExportCapabilityReport {
  return {
    adapterId: "test-adapter",
    adapterLabel: "Test Adapter",
    readiness,
    supportedCapabilities: ["preview_only"],
    unsupportedCapabilities: [],
    diagnostics: []
  };
}
