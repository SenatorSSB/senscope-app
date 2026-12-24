import type { IndexedDataset } from "@senscope/dataset";
import type { EffectivePlotRender, RawMapRender } from "../viewer/types";
import { describe, expect, it } from "vitest";
import { buildGoalZones, mixedOutputColor, projectDesignColors } from "./designMapColors";

const mappings: IndexedDataset["rawToEffective"] = [
  { raw_x: 10, raw_y: 128, input_source: "LEFT_STICK", output_id: "mixed" },
  { raw_x: 11, raw_y: 128, input_source: "LEFT_STICK", output_id: "mixed" },
  { raw_x: 12, raw_y: 128, input_source: "LEFT_STICK", output_id: "crawl" },
  { raw_x: 13, raw_y: 128, input_source: "LEFT_STICK", output_id: "overlap" },
  { raw_x: 14, raw_y: 128, input_source: "LEFT_STICK", output_id: "all" },
];
const dataset = { rawToEffective: mappings };
const base: RawMapRender = { width: 256, height: 256, pixels: new Uint8ClampedArray(256 * 256 * 4) };
const plot: EffectivePlotRender = {
  width: 20,
  height: 20,
  bounds: { min_x: -10, max_x: 10, min_y: -10, max_y: 10, axis_extent: 10 },
  points: ["mixed", "crawl", "overlap", "all"].map((outputId, index) => ({
    outputId, effectiveX: index, effectiveY: 0, canvasX: index, canvasY: 10,
    rawSourceCount: outputId === "mixed" ? 2 : 1, color: [0, 0, 0, 255],
  })),
};

describe("Design map colors", () => {
  it("retains the exact combination of matching goals and flags mixed output equivalents", () => {
    const goals = [
      { label: "D-Tilt", matches: ({ raw_x }: { raw_x: number }) => [11, 13, 14].includes(raw_x) },
      { label: "Crawl", matches: ({ raw_x }: { raw_x: number }) => [12, 13, 14].includes(raw_x) },
      { label: "Strong down", matches: ({ raw_x }: { raw_x: number }) => raw_x === 14 },
    ];
    const zones = buildGoalZones(dataset, base, goals);
    expect(zones.legend.map(zone => zone.label)).toEqual([
      "D-Tilt only", "Crawl only", "D-Tilt + Crawl only",
      "All displayed goals match", "Outside the displayed zones",
    ]);
    expect(new Set(zones.legend.map(zone => zone.color.join(","))).size).toBe(5);

    const effective = projectDesignColors(dataset, plot, zones.rawMap, undefined, (_, cell) => zones.keys[cell]);
    expect(effective.hasMixed).toBe(true);
    expect(effective.plot.points[0]?.color).toEqual(mixedOutputColor);
    expect(effective.plot.points[1]?.color).toEqual(zones.legend[1]?.color);
    expect(effective.plot.points[2]?.color).toEqual(zones.legend[2]?.color);
  });

  it("checks outcome identity even when two raw outcomes share a color", () => {
    const display = projectDesignColors(dataset, plot, base, undefined, ({ raw_x }) => raw_x === 10 ? "No attack" : "Jab");
    expect(display.hasMixed).toBe(true);
    expect(display.plot.points[0]?.color).toEqual(mixedOutputColor);
  });
});
