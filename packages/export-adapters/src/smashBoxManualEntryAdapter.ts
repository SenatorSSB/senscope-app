import {
  profileSchema,
  scalarMetricIds,
  type DerivedScalarMetric,
  type DirectionKey,
  type DirectionOutputKey,
  type EffectiveOutput,
  type ModifierDirectionalMap,
  type Profile,
  type RawCoord
} from "@senscope/domain";
import { createExportDiagnostic } from "./diagnostics.js";
import type {
  ExportAdapter,
  ExportAdapterCapability,
  ExportAdapterContext,
  ExportCapabilityReport,
  ExportDiagnostic,
  ExportPreviewArtifact
} from "./types.js";

type DirectionDescriptor = {
  outputKey: DirectionOutputKey;
  directionKey: DirectionKey;
  label: string;
};

type AssignmentDatasetDetails = {
  outputId: string | undefined;
  effectiveOutput: EffectiveOutput | undefined;
  scalarMetrics: readonly DerivedScalarMetric[];
  datasetLookupMissing: boolean;
};

type SmashBoxAssignment = {
  modifierId: string;
  modifierLabel: string;
  directionKey: DirectionKey;
  directionLabel: string;
  rawCoord: RawCoord;
} & AssignmentDatasetDetails;

export type SmashBoxManualEntryContext = Omit<ExportAdapterContext, "dataset"> & {
  dataset?: ExportAdapterContext["dataset"];
};

const directionDescriptors = [
  { outputKey: "1", directionKey: 1, label: "1 - Down-left" },
  { outputKey: "2", directionKey: 2, label: "2 - Down" },
  { outputKey: "3", directionKey: 3, label: "3 - Down-right" },
  { outputKey: "4", directionKey: 4, label: "4 - Left" },
  { outputKey: "5", directionKey: 5, label: "5 - Neutral" },
  { outputKey: "6", directionKey: 6, label: "6 - Right" },
  { outputKey: "7", directionKey: 7, label: "7 - Up-left" },
  { outputKey: "8", directionKey: 8, label: "8 - Up" },
  { outputKey: "9", directionKey: 9, label: "9 - Up-right" }
] as const satisfies readonly DirectionDescriptor[];

const supportedCapabilities = [
  "preview_only",
  "single_modifier",
  "multi_modifier",
  "full_9_way",
  "neutral_output",
  "non_center_neutral",
  "dataset_effective_preview"
] as const satisfies readonly ExportAdapterCapability[];

const unsupportedCapabilities = [] as const satisfies readonly ExportAdapterCapability[];

export const smashBoxManualEntryAdapter: ExportAdapter = {
  id: "smash-box-manual-entry",
  label: "Smash Box manual-entry guide",
  description:
    "Generates human-readable Smash Box Designer guidance only. Not an importable Smash Box file and does not write to a controller or firmware target.",
  targetKinds: ["human_readable_preview", "clipboard_text"],
  assess(context) {
    return assessSmashBoxManualEntry(context);
  },
  preview(context) {
    return [buildSmashBoxManualEntryArtifact(context)];
  }
};

export function assessSmashBoxManualEntry(
  context: SmashBoxManualEntryContext
): ExportCapabilityReport {
  const profile = profileSchema.parse(context.profile);
  const assignments = collectSmashBoxAssignments(profile, context);

  return {
    adapterId: smashBoxManualEntryAdapter.id,
    adapterLabel: smashBoxManualEntryAdapter.label,
    readiness: "ready_with_warnings",
    supportedCapabilities: hasMatchingDataset(profile, context)
      ? supportedCapabilities
      : supportedCapabilities.filter((capability) => capability !== "dataset_effective_preview"),
    unsupportedCapabilities: hasMatchingDataset(profile, context)
      ? unsupportedCapabilities
      : ["dataset_effective_preview"],
    diagnostics: buildSmashBoxDiagnostics(assignments, profile, context)
  };
}

export function buildSmashBoxManualEntryArtifact(
  context: SmashBoxManualEntryContext
): ExportPreviewArtifact {
  const profile = profileSchema.parse(context.profile);
  const assignments = collectSmashBoxAssignments(profile, context);
  const diagnostics = buildSmashBoxDiagnostics(assignments, profile, context);

  return {
    artifactId: "smash-box-manual-entry-guide",
    label: "Smash Box manual-entry guide",
    mimeType: "text/markdown",
    filename: smashBoxManualEntryFilename(profile),
    content: renderSmashBoxManualEntryGuide({
      assignments,
      datasetId: context.dataset?.datasetId,
      diagnostics,
      profile
    })
  };
}

export function smashBoxManualEntryFilename(profile: Profile): string {
  return `${safeFilenameComponent(profileSchema.parse(profile).profile_id)}.smash-box-manual-entry.md`;
}

function collectSmashBoxAssignments(
  profile: Profile,
  context: SmashBoxManualEntryContext
): readonly SmashBoxAssignment[] {
  const dataset = hasMatchingDataset(profile, context) ? context.dataset : undefined;
  return profile.modifiers.flatMap((modifier) =>
    collectModifierAssignments(modifier, dataset)
  );
}

function hasMatchingDataset(profile: Profile, context: SmashBoxManualEntryContext): boolean {
  return profile.dataset_id === context.dataset?.datasetId;
}

function collectModifierAssignments(
  modifier: ModifierDirectionalMap,
  dataset: ExportAdapterContext["dataset"] | undefined
): SmashBoxAssignment[] {
  return directionDescriptors.flatMap((direction): SmashBoxAssignment[] => {
    const rawCoord = modifier.outputs_by_direction[direction.outputKey];
    if (rawCoord === undefined) {
      return [];
    }

    return [
      {
        modifierId: modifier.modifier_id,
        modifierLabel: modifier.label,
        directionKey: direction.directionKey,
        directionLabel: direction.label,
        rawCoord,
        ...lookupAssignmentDetails(rawCoord, dataset)
      }
    ];
  });
}

function lookupAssignmentDetails(
  rawCoord: RawCoord,
  dataset: ExportAdapterContext["dataset"] | undefined
): AssignmentDatasetDetails {
  if (dataset === undefined) {
    return {
      outputId: undefined,
      effectiveOutput: undefined,
      scalarMetrics: [],
      datasetLookupMissing: false
    };
  }

  const outputId = dataset.getOutputIdForRawCoord(rawCoord);

  if (outputId === undefined) {
    return {
      outputId: undefined,
      effectiveOutput: undefined,
      scalarMetrics: [],
      datasetLookupMissing: true
    };
  }

  const effectiveOutput = dataset.getEffectiveOutput(outputId);

  return {
    outputId,
    effectiveOutput,
    scalarMetrics: scalarMetricIds.flatMap((metricId) => {
      const metric = dataset.getScalarMetric(outputId, metricId);
      return metric === undefined ? [] : [metric];
    }),
    datasetLookupMissing: effectiveOutput === undefined
  };
}

function buildSmashBoxDiagnostics(
  assignments: readonly SmashBoxAssignment[],
  profile: Profile,
  context: SmashBoxManualEntryContext
): readonly ExportDiagnostic[] {
  const diagnostics: ExportDiagnostic[] = [
    createExportDiagnostic({
      severity: "warning",
      category: "target_capability",
      code: "smash_box_file_export_out_of_scope",
      message:
        "Smash Box Designer is closed source and its export files are encrypted; Senscope does not generate Smash Box Designer import files."
    }),
    createExportDiagnostic({
      severity: "info",
      category: "preview_notice",
      code: "manual_entry_required",
      message:
        "This artifact is for manual entry and target-side validation in Smash Box Designer."
    }),
    createExportDiagnostic({
      severity: "warning",
      category: "target_constraint",
      code: "target_realization_not_attempted",
      message:
        "P3-A4 does not solve Smash Box Designer X/Y/Tilt/Mode fields from desired Senscope outputs."
    })
  ];

  if (!hasMatchingDataset(profile, context)) {
    diagnostics.push(
      createExportDiagnostic({
        severity: "warning",
        category: "dataset_compatibility",
        code: context.dataset === undefined ? "dataset_missing" : "dataset_mismatch",
        message: context.dataset === undefined
          ? `No dataset is loaded for Profile dataset ${profile.dataset_id}. Raw coordinates are preserved; effective/game output details are unavailable.`
          : `Profile dataset ${profile.dataset_id} does not match loaded dataset ${context.dataset.datasetId}. Raw coordinates are preserved; effective/game output details are unavailable.`
      })
    );
  }

  if (assignments.length === 0) {
    diagnostics.push(
      createExportDiagnostic({
        severity: "warning",
        category: "profile_structure",
        code: "profile_empty",
        message:
          "Profile has no assigned directions. The manual-entry guide can still be generated, but no desired output rows were found."
      })
    );
  }

  for (const assignment of assignments) {
    if (assignment.datasetLookupMissing) {
      diagnostics.push(
        createExportDiagnostic({
          severity: "warning",
          category: "dataset_compatibility",
          code: "dataset_lookup_missing",
          message: `Dataset lookup missing for desired raw (${assignment.rawCoord.raw_x}, ${assignment.rawCoord.raw_y}). Raw output is listed, but effective output details are unavailable.`,
          modifierId: assignment.modifierId,
          directionKey: assignment.directionKey,
          rawCoord: assignment.rawCoord
        })
      );
    }

    if (assignment.directionKey === 5 && !isCenterRawCoord(assignment.rawCoord)) {
      diagnostics.push(
        createExportDiagnostic({
          severity: "warning",
          category: "target_constraint",
          code: "non_center_neutral_requires_manual_validation",
          message:
            "Non-center neutral may require Mode center shift or other target-specific manual setup in Smash Box Designer.",
          modifierId: assignment.modifierId,
          directionKey: 5,
          rawCoord: assignment.rawCoord
        })
      );
    }
  }

  return diagnostics;
}

function renderSmashBoxManualEntryGuide({
  assignments,
  datasetId,
  diagnostics,
  profile
}: {
  profile: Profile;
  datasetId: string | undefined;
  assignments: readonly SmashBoxAssignment[];
  diagnostics: readonly ExportDiagnostic[];
}): string {
  const lines = [
    "# Smash Box Manual-Entry Guide",
    "",
    `Profile: ${profile.profile_id}`,
    ...(profile.dataset_id === datasetId
      ? [`Dataset: ${datasetId}`]
      : [
          `Profile dataset: ${profile.dataset_id}`,
          `Loaded dataset: ${datasetId ?? "Unavailable"}`,
          `Effective/game output: Unavailable (${datasetId === undefined ? "dataset missing" : "dataset mismatch"}).`
        ]),
    "",
    "## Scope",
    "",
    "This guide does not generate a Smash Box Designer import file.",
    "Smash Box Designer is closed source and its export files are encrypted.",
    "Use this guide for manual entry and validation only.",
    "",
    "## Smash Box Designer model notes",
    "",
    "- Default/cardinal values are absolute raw coordinates in [0,255].",
    "- Modifier values are uint8 offset magnitudes in [0,255].",
    "- Modifier arithmetic is center-relative, not cardinal-relative.",
    "- Overflow/underflow wraps as uint8.",
    "- SOCD resolves direction buttons before Designer field arithmetic.",
    "- Mode replaces default/cardinal direction values, center values, linear modifier values, multitilt modifier values, and C-stick values.",
    "- Mode can produce non-center neutral through Mode X/Y Center.",
    "- C-stick/right-stick neutral is fixed at (128,128); active directions add or subtract configured axis amounts from neutral.",
    "- Automatic realization of Designer fields is not implemented in P3-A4.",
    "",
    "Core formulas:",
    "",
    "```text",
    "Left + X modifier:  x = uint8(XCenter - ModX)",
    "Right + X modifier: x = uint8(XCenter + ModX)",
    "Up + Y modifier:    y = uint8(YCenter + ModYUp)",
    "Down + Y modifier:  y = uint8(YCenter - ModYDown)",
    "```",
    "",
    "Flipper example:",
    "",
    "```text",
    "XCenter = 128",
    "TiltX = 197",
    "Right + TiltX => uint8(128 + 197) = 69",
    "Left + TiltX  => uint8(128 - 197) = 187",
    "```",
    "",
    "These outputs are both 59 pixels from center. This adapter records the arithmetic context only; it does not validate skid-turnaround or no-backdash behavior.",
    "",
    "## Desired output table",
    "",
    ...renderDesiredOutputTable(assignments),
    "",
    "## Modifier details",
    "",
    ...renderModifierDetails(profile, assignments),
    "",
    "## Target diagnostics",
    "",
    ...renderDiagnostics(diagnostics),
    "",
    "## Next manual step",
    "",
    "Use the desired raw outputs and model notes to manually derive or enter equivalent Smash Box Designer fields. Senscope has not solved the Smash Box X/Y/Tilt/Mode parameterization for this profile.",
    "",
    "Manual realization required. Realization solver not implemented.",
    ""
  ];

  return `${lines.join("\n")}`;
}

function renderDesiredOutputTable(
  assignments: readonly SmashBoxAssignment[]
): readonly string[] {
  if (assignments.length === 0) {
    return ["No assigned directions were found in this profile."];
  }

  return [
    "| Modifier | Direction | Raw X | Raw Y | Output ID | Effective X | Effective Y | Angle | Magnitude | Manual realization note |",
    "| --- | --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | --- |",
    ...assignments.map((assignment) =>
      [
        assignment.modifierLabel,
        assignment.directionLabel,
        String(assignment.rawCoord.raw_x),
        String(assignment.rawCoord.raw_y),
        assignment.outputId ?? "Unavailable",
        formatNumber(assignment.effectiveOutput?.effective_x),
        formatNumber(assignment.effectiveOutput?.effective_y),
        formatNumber(assignment.effectiveOutput?.angle_value),
        formatNumber(assignment.effectiveOutput?.radius_value),
        manualRealizationNote(assignment)
      ]
        .map(escapeMarkdownTableCell)
        .join(" | ")
    ).map((row) => `| ${row} |`)
  ];
}

function renderModifierDetails(
  profile: Profile,
  assignments: readonly SmashBoxAssignment[]
): readonly string[] {
  return profile.modifiers.flatMap((modifier): string[] => {
    const modifierAssignments = assignments.filter(
      (assignment) => assignment.modifierId === modifier.modifier_id
    );

    return [
      `### ${modifier.label} (${modifier.modifier_id})`,
      "",
      ...(modifierAssignments.length === 0
        ? ["- No assigned directions."]
        : modifierAssignments.map(renderAssignmentDetail)),
      ""
    ];
  });
}

function renderAssignmentDetail(assignment: SmashBoxAssignment): string {
  const effectiveParts = [
    `effective (${formatNumber(assignment.effectiveOutput?.effective_x)}, ${formatNumber(
      assignment.effectiveOutput?.effective_y
    )})`,
    `angle ${formatNumber(assignment.effectiveOutput?.angle_value)}`,
    `magnitude ${formatNumber(assignment.effectiveOutput?.radius_value)}`
  ];
  const metricText =
    assignment.scalarMetrics.length === 0
      ? "scalar metrics unavailable"
      : `scalar metrics ${assignment.scalarMetrics
          .map((metric) => `${metric.metric_id}=${formatNumber(metric.value)}`)
          .join(", ")}`;

  return `- ${assignment.directionLabel}: raw (${assignment.rawCoord.raw_x}, ${assignment.rawCoord.raw_y}); output ${assignment.outputId ?? "Unavailable"}; ${effectiveParts.join("; ")}; ${metricText}; ${manualRealizationNote(assignment)}`;
}

function renderDiagnostics(
  diagnostics: readonly ExportDiagnostic[]
): readonly string[] {
  if (diagnostics.length === 0) {
    return ["- No target diagnostics."];
  }

  return diagnostics.map((diagnostic) => {
    const subject = formatDiagnosticSubject(diagnostic);
    return `- ${diagnostic.severity.toUpperCase()} ${diagnostic.code}: ${diagnostic.message}${subject === undefined ? "" : ` (${subject})`}`;
  });
}

function manualRealizationNote(assignment: SmashBoxAssignment): string {
  if (assignment.datasetLookupMissing) {
    return "Dataset lookup missing; raw desired output listed only.";
  }

  if (assignment.directionKey === 5 && !isCenterRawCoord(assignment.rawCoord)) {
    return "Manual validation required; may require Mode center shift or other target-specific setup.";
  }

  return "Desired output only; manually derive Designer fields.";
}

function formatDiagnosticSubject(
  diagnostic: ExportDiagnostic
): string | undefined {
  const parts = [
    diagnostic.modifierId === undefined
      ? undefined
      : `modifier ${diagnostic.modifierId}`,
    diagnostic.directionKey === undefined
      ? undefined
      : `direction ${diagnostic.directionKey}`,
    diagnostic.rawCoord === undefined
      ? undefined
      : `raw (${diagnostic.rawCoord.raw_x}, ${diagnostic.rawCoord.raw_y})`
  ].filter((part): part is string => part !== undefined);

  return parts.length === 0 ? undefined : parts.join(", ");
}

function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) {
    return "Unavailable";
  }

  return Number.isInteger(value) ? String(value) : String(value);
}

function escapeMarkdownTableCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
}

function isCenterRawCoord(rawCoord: RawCoord): boolean {
  return rawCoord.raw_x === 128 && rawCoord.raw_y === 128;
}

function safeFilenameComponent(value: string): string {
  const safeValue = value
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return safeValue.length === 0 ? "senscope-profile" : safeValue;
}
