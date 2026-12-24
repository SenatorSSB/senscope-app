import type { RawCoord } from "@senscope/domain";
import type { EffectivePlotRender, RawMapRender, RawSemanticOverlayRender } from "../viewer/types";
import { rawCoordToCanvasPixel } from "../viewer/transforms";

type Color = EffectivePlotRender["points"][number]["color"];
type GoalLayer = { label: string; matches: (raw: RawCoord) => boolean };
type Zone = { id: number; key: string; label: string; color: Color; count: number };

const allGoalsColor: Color = [72, 39, 142, 255];
const noGoalsColor: Color = [223, 228, 235, 255];
export const mixedOutputColor: Color = [78, 88, 103, 255];
const individualColors: readonly Color[] = [
  [64, 116, 198, 255], [220, 154, 48, 255], [0, 136, 109, 255], [188, 83, 128, 255],
  [151, 113, 53, 255], [76, 158, 191, 255],
];
const overlapColors: readonly Color[] = [
  [136, 96, 192, 255], [194, 91, 56, 255], [100, 125, 42, 255],
  [188, 107, 173, 255], [44, 147, 147, 255], [173, 134, 185, 255],
];

function paletteColor(palette: readonly Color[], index: number): Color {
  const color = palette[index % palette.length]!;
  const cycle = Math.floor(index / palette.length);
  if (!cycle) return color;
  // Keep the built-in palette distinct for common cases and vary further shades.
  const amount = Math.min(0.8, 0.08 + ((cycle * 13) % 43) / 100);
  const target = cycle % 2 === 0 ? 15 : 246;
  const shade = (channel: number) => Math.round(channel * (1 - amount) + target * amount);
  return [shade(color[0]), shade(color[1]), shade(color[2]), 255];
}

function rawCell(raw: RawCoord, width: number): number {
  const { canvas_x, canvas_y } = rawCoordToCanvasPixel(raw);
  return canvas_y * width + canvas_x;
}

export function buildGoalZones(
  dataset: { rawToEffective: readonly RawCoord[] },
  base: RawMapRender,
  goals: readonly GoalLayer[],
) {
  const pixels = base.pixels.slice();
  const keys = new Uint32Array(base.width * base.height);
  const zones = new Map<string, Zone>();
  let overlaps = 0;
  for (const raw of dataset.rawToEffective) {
    const matches: number[] = [];
    for (const [index, goal] of goals.entries()) {
      if (goal.matches(raw)) matches.push(index);
    }
    const signature = matches.join(",");
    let zone = zones.get(signature);
    if (!zone) {
      const count = matches.length;
      const label = count === 0 ? "Outside the displayed zones"
        : count === goals.length && count > 1 ? "All displayed goals match"
        : matches.map(index => goals[index]!.label).join(" + ") + (goals.length > 1 ? " only" : "");
      const color = count === 0 ? noGoalsColor
        : count === goals.length && count > 1 ? allGoalsColor
        : count === 1 ? paletteColor(individualColors, matches[0]!)
        : paletteColor(overlapColors, overlaps++);
      zone = { id: zones.size + 1, key: signature, label, color, count };
      zones.set(signature, zone);
    }
    const cell = rawCell(raw, base.width);
    keys[cell] = zone.id;
    pixels.set(zone.color, cell * 4);
  }
  const legend = [...zones.values()].sort((a, b) =>
    Number(a.count === 0) - Number(b.count === 0)
    || a.count - b.count || a.key.localeCompare(b.key, undefined, { numeric: true }));
  return { rawMap: { ...base, pixels }, keys, legend };
}

export function projectDesignColors(
  dataset: { rawToEffective: readonly (RawCoord & { output_id: string })[] },
  plot: EffectivePlotRender,
  rawMap: RawMapRender,
  overlay: RawSemanticOverlayRender | undefined,
  keyForRaw: (raw: RawCoord, cell: number) => string | number | undefined,
) {
  const byOutput = new Map<string, { key: ReturnType<typeof keyForRaw>; pixel: number; mixed: boolean }>();
  for (const raw of dataset.rawToEffective) {
    const cell = rawCell(raw, rawMap.width);
    const key = keyForRaw(raw, cell);
    const previous = byOutput.get(raw.output_id);
    if (!previous) {
      byOutput.set(raw.output_id, { key, pixel: cell * 4, mixed: false });
    } else if (previous.key !== key) {
      previous.mixed = true;
    }
  }
  let hasMixed = false;
  const points = plot.points.map(point => {
    const entry = byOutput.get(point.outputId);
    if (!entry) return point;
    if (entry.mixed) {
      hasMixed = true;
      return { ...point, color: mixedOutputColor };
    }
    const index = entry.pixel;
    const pixels = overlay?.pixels[index + 3] ? overlay.pixels : rawMap.pixels;
    const color: Color = [pixels[index]!, pixels[index + 1]!, pixels[index + 2]!, 255];
    return { ...point, color };
  });
  return { plot: { ...plot, points }, hasMixed };
}

export function designColorCss(color: Color): string {
  return `rgb(${color[0]} ${color[1]} ${color[2]})`;
}
