import {
  neutralJsonExportAdapter,
  smashBoxManualEntryAdapter,
  type ExportAdapter
} from "@senscope/export-adapters";

export const availableExportAdapters = [
  neutralJsonExportAdapter,
  smashBoxManualEntryAdapter
] satisfies readonly ExportAdapter[];
