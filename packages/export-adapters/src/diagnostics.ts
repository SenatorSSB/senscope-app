import type {
  ExportDiagnostic,
  ExportDiagnosticCategory,
  ExportSeverity
} from "./types.js";

export type ExportDiagnosticInput = {
  severity: ExportSeverity;
  category: ExportDiagnosticCategory;
  code: string;
  message: string;
  modifierId?: ExportDiagnostic["modifierId"];
  directionKey?: ExportDiagnostic["directionKey"];
  rawCoord?: ExportDiagnostic["rawCoord"];
};

export function createExportDiagnostic(
  input: ExportDiagnosticInput
): ExportDiagnostic {
  return {
    severity: input.severity,
    category: input.category,
    code: input.code,
    message: input.message,
    ...(input.modifierId === undefined ? {} : { modifierId: input.modifierId }),
    ...(input.directionKey === undefined
      ? {}
      : { directionKey: input.directionKey }),
    ...(input.rawCoord === undefined ? {} : { rawCoord: input.rawCoord })
  };
}

export function createProfileEmptyDiagnostic(): ExportDiagnostic {
  return createExportDiagnostic({
    severity: "warning",
    category: "profile_structure",
    code: "profile_empty",
    message:
      "Profile has no assigned directions. Neutral JSON can still be previewed and exported."
  });
}

export function createDatasetMismatchDiagnostic({
  datasetId,
  profileDatasetId
}: {
  datasetId: string;
  profileDatasetId: string;
}): ExportDiagnostic {
  return createExportDiagnostic({
    severity: "warning",
    category: "dataset_compatibility",
    code: "dataset_mismatch",
    message: `Profile dataset ${profileDatasetId} does not match loaded dataset ${datasetId}. The neutral JSON artifact is unchanged.`
  });
}
