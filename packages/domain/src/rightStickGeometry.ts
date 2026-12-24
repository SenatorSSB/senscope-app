import { z } from "zod";

export const rightStickGeometryDatasetId = "ssbu-13.0.1-gc-right-stick";

export const rightStickSettingSchema = z.enum([
  "C_STICK_TILT",
  "C_STICK_SMASH",
  "C_STICK_SPECIAL"
]);
export type RightStickSetting = z.infer<typeof rightStickSettingSchema>;

function directWorkbookSetting(
  conversionId: "c_stick_tilt" | "c_stick_smash_special",
  effectiveCells: string
) {
  return z.object({
    conversion_id: z.literal(conversionId),
    provenance: z.object({
      kind: z.literal("direct_workbook"),
      effective_cells: z.literal(effectiveCells)
    }).strict().readonly()
  }).strict().readonly();
}

function tableSchema(count: number, xLimit: number, yLimit: number) {
  return z.object({
    effective_pairs: z.array(z.tuple([
      z.number().int().min(-xLimit).max(xLimit),
      z.number().int().min(-yLimit).max(yLimit)
    ])).length(count),
    raw_to_pair_index: z.array(z.number().int().min(0).max(count - 1)).length(256 * 256)
  }).strict().superRefine((table, context) => {
    const ordered = table.effective_pairs.every(([x, y], i) => {
      const previous = table.effective_pairs[i - 1];
      return previous === undefined || previous[0] < x || (previous[0] === x && previous[1] < y);
    });
    if (!ordered) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["effective_pairs"],
        message: "Expected unique, lexicographically ordered effective pairs"
      });
    }
    if (new Set(table.raw_to_pair_index).size !== count) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["raw_to_pair_index"],
        message: "Every effective pair must be reachable"
      });
    }
  });
}

export const rightStickGeometryArtifactSchema = z.object({
  schema_version: z.literal(1),
  dataset_id: z.literal(rightStickGeometryDatasetId),
  scope: z.object({
    kind: z.literal("geometry_only"),
    game: z.literal("Super Smash Bros. Ultimate"),
    version: z.literal("13.0.1"),
    transport: z.literal("GameCube mode through GC adapter"),
    capture_frame: z.literal("unspecified"),
    held_or_later_frame: z.literal("unqualified")
  }).strict().readonly(),
  raw_index: z.literal("256 * raw_y + raw_x"),
  source: z.object({
    workbook_path: z.literal(
      "data/source/IO Stick Maps/IO Stick Maps/Stick-C-Stick Values/Values & Maps.xlsx"
    ),
    sha256: z.literal("3e226f091586d4d4bba8d1d8584eea7f8a7d4e06daac2c753da9518c9f835699"),
    raw_cells: z.literal("Values!A4:B65539"),
    authority: z.literal("D-093")
  }).strict().readonly(),
  settings: z.object({
    C_STICK_TILT: directWorkbookSetting("c_stick_tilt", "Values!E4:F65539"),
    C_STICK_SMASH: directWorkbookSetting("c_stick_smash_special", "Values!G4:H65539"),
    C_STICK_SPECIAL: z.object({
      conversion_id: z.literal("c_stick_smash_special"),
      provenance: z.object({
        kind: z.literal("owner_relayed_alias"),
        alias_of: z.literal("C_STICK_SMASH"),
        evidence_id: z.literal("SSBU-GC-RIGHT-STICK-OWNER-20261205")
      }).strict().readonly()
    }).strict().readonly()
  }).strict().readonly(),
  tables: z.object({
    c_stick_tilt: tableSchema(561, 75, 72),
    c_stick_smash_special: tableSchema(741, 100, 100)
  }).strict()
}).strict();

export type RightStickGeometryArtifact = z.infer<typeof rightStickGeometryArtifactSchema>;
