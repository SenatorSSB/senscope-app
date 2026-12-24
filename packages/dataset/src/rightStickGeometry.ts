import {
  rawCoordSchema,
  rightStickGeometryArtifactSchema,
  rightStickSettingSchema,
  type RawCoord,
  type RightStickGeometryArtifact,
  type RightStickSetting
} from "@senscope/domain";

type ConversionId = keyof RightStickGeometryArtifact["tables"];

export type RightStickGeometryBundle = Readonly<{
  datasetId: RightStickGeometryArtifact["dataset_id"];
  scope: RightStickGeometryArtifact["scope"];
  source: RightStickGeometryArtifact["source"];
  settings: RightStickGeometryArtifact["settings"];
  reachableOutputs: (setting: RightStickSetting) => readonly {
    outputId: string;
    effective: { x: number; y: number };
    rawSourceCount: number;
  }[];
  lookup: (setting: RightStickSetting, raw: RawCoord) => {
    setting: RightStickSetting;
    conversionId: ConversionId;
    raw: RawCoord;
    effective: { x: number; y: number };
    outputId: string;
  };
}>;

export function loadRightStickGeometryBundle(value: unknown): RightStickGeometryBundle {
  const bundle = rightStickGeometryArtifactSchema.parse(value);
  return {
    datasetId: bundle.dataset_id,
    scope: bundle.scope,
    source: bundle.source,
    settings: bundle.settings,
    reachableOutputs(setting) {
      const conversionId = bundle.settings[rightStickSettingSchema.parse(setting)].conversion_id;
      const table = bundle.tables[conversionId];
      const counts = new Uint32Array(table.effective_pairs.length);
      for (const index of table.raw_to_pair_index) counts[index] = (counts[index] ?? 0) + 1;
      return table.effective_pairs.map(([x, y], index) => ({
        outputId: `${conversionId}:${x}:${y}`, effective: { x, y }, rawSourceCount: counts[index]!,
      }));
    },
    lookup(setting, raw) {
      const selectedSetting = rightStickSettingSchema.parse(setting);
      const coord = rawCoordSchema.parse(raw);
      const conversionId = bundle.settings[selectedSetting].conversion_id;
      const table = bundle.tables[conversionId];
      const index = table.raw_to_pair_index[256 * coord.raw_y + coord.raw_x];
      const pair = index === undefined ? undefined : table.effective_pairs[index];
      if (pair === undefined) {
        throw new RangeError("Missing effective output for right-stick raw coordinate");
      }
      const [x, y] = pair;
      return {
        setting: selectedSetting,
        conversionId,
        raw: coord,
        effective: { x, y },
        outputId: `${conversionId}:${x}:${y}`
      };
    }
  };
}
