import type { IndexedDataset } from "@senscope/dataset";
import type { EffectiveOutput, ScalarMetricId } from "@senscope/domain";
import {
  effectiveOutputToCanvasPoint,
  deriveEffectiveSpaceBounds,
  rawCoordToCanvasPixel
} from "./transforms";
import {
  inspectedScalarMetricIds,
  rawCanvasSize,
  type CanvasPoint,
  type EffectivePlotPoint,
  type EffectivePlotRender,
  type RawMapRender,
  type RawSemanticOverlayRender,
  type ScalarMetricSummary,
  type SelectedDetail,
  type SemanticOverlayState,
  type ViewerData,
  type ViewerSelection
} from "./types";

export const effectiveCanvasSize = 360;
export const effectiveHitRadiusPx = 8;

const missingOutputColor = [222, 217, 207, 255] as const;

export function prepareViewerData(dataset: IndexedDataset): ViewerData {
  return {
    rawMap: prepareRawMapRender(dataset),
    effectivePlot: prepareEffectivePlotRender(dataset)
  };
}

export function prepareRawMapRender(dataset: IndexedDataset, colorForOutput: (output: EffectiveOutput | undefined) => ReturnType<typeof colorForEffectiveOutput> = colorForEffectiveOutput): RawMapRender {
  const pixels = new Uint8ClampedArray(rawCanvasSize * rawCanvasSize * 4);

  for (let index = 0; index < pixels.length; index += 4) {
    pixels[index] = missingOutputColor[0];
    pixels[index + 1] = missingOutputColor[1];
    pixels[index + 2] = missingOutputColor[2];
    pixels[index + 3] = missingOutputColor[3];
  }

  for (const mapping of dataset.rawToEffective) {
    const pixel = rawCoordToCanvasPixel(mapping);
    const output = dataset.getEffectiveOutput(mapping.output_id);
    const color = colorForOutput(output);
    const pixelIndex = (pixel.canvas_y * rawCanvasSize + pixel.canvas_x) * 4;

    pixels[pixelIndex] = color[0];
    pixels[pixelIndex + 1] = color[1];
    pixels[pixelIndex + 2] = color[2];
    pixels[pixelIndex + 3] = color[3];
  }

  return {
    width: rawCanvasSize,
    height: rawCanvasSize,
    pixels
  };
}

export function prepareEffectivePlotRender(
  dataset: IndexedDataset,
  size = effectiveCanvasSize
): EffectivePlotRender {
  const bounds = deriveEffectiveSpaceBounds(dataset.effectiveOutputs);
  const points = dataset.effectiveOutputs.map((output): EffectivePlotPoint => {
    const point = effectiveOutputToCanvasPoint(output, bounds, size, size);

    return {
      outputId: output.output_id,
      effectiveX: output.effective_x,
      effectiveY: output.effective_y,
      rawSourceCount: dataset.getRawSourcesForOutput(output.output_id).length,
      canvasX: point.x,
      canvasY: point.y,
      color: colorForEffectiveOutput(output)
    };
  });

  return {
    width: size,
    height: size,
    bounds,
    points
  };
}

export function findNearestEffectivePlotPoint(
  points: readonly EffectivePlotPoint[],
  point: CanvasPoint,
  maxDistancePx = effectiveHitRadiusPx
): EffectivePlotPoint | undefined {
  let nearest: EffectivePlotPoint | undefined;
  let nearestDistanceSquared = maxDistancePx * maxDistancePx;

  for (const plotPoint of points) {
    const distanceSquared =
      (plotPoint.canvasX - point.x) ** 2 + (plotPoint.canvasY - point.y) ** 2;

    if (distanceSquared <= nearestDistanceSquared) {
      nearest = plotPoint;
      nearestDistanceSquared = distanceSquared;
    }
  }

  return nearest;
}

export function deriveSelectedDetail(
  dataset: IndexedDataset,
  selection: ViewerSelection | undefined,
  semanticMapVariantId?: string
): SelectedDetail | undefined {
  if (selection === undefined) {
    return undefined;
  }

  if (selection.kind === "raw") {
    const outputId = dataset.getOutputIdForRawCoord(selection.rawCoord);
    return buildSelectedDetail(
      dataset,
      selection,
      outputId,
      selection.rawCoord,
      semanticMapVariantId
    );
  }

  return buildSelectedDetail(
    dataset,
    selection,
    selection.outputId,
    undefined,
    semanticMapVariantId
  );
}

export function prepareRawSemanticOverlayRender(
  dataset: IndexedDataset,
  state: SemanticOverlayState,
  displayColors?: ReadonlyMap<string, string>
): RawSemanticOverlayRender | undefined {
  const { mapVariantId } = state;
  if (!state.visible || mapVariantId === undefined) {
    return undefined;
  }

  const mapVariant = dataset.getMapVariant(mapVariantId);
  if (mapVariant === undefined) {
    return undefined;
  }

  const includedOutcomeLabels =
    state.includedOutcomeLabels.length === 0
      ? dataset.getOutcomeLabels(mapVariantId)
      : state.includedOutcomeLabels;
  const colors = new Map(includedOutcomeLabels.map(label => {
    const color = displayColors?.get(label) ??
      dataset.getOutcomeColor(mapVariantId, label) ?? fallbackOutcomeColor(label);
    return [label, { color, rgb: parseRgbColor(color) }];
  }));
  const alpha = Math.round(Math.max(0, Math.min(1, state.opacity)) * 255);
  const pixels = new Uint8ClampedArray(rawCanvasSize * rawCanvasSize * 4);
  const rawCellCountByOutcome = new Map<string, number>();
  const outputIdsByOutcome = new Map<string, Set<string>>();

  for (const mapping of dataset.rawToEffective) {
    const outcome = dataset.getResolvedOutcome(mapVariantId, mapping);
    if (outcome === undefined) continue;
    const color = colors.get(outcome);
    if (!color) {
      continue;
    }

    const pixel = rawCoordToCanvasPixel(mapping);
    const pixelIndex = (pixel.canvas_y * rawCanvasSize + pixel.canvas_x) * 4;

    pixels[pixelIndex] = color.rgb[0];
    pixels[pixelIndex + 1] = color.rgb[1];
    pixels[pixelIndex + 2] = color.rgb[2];
    pixels[pixelIndex + 3] = alpha;
    rawCellCountByOutcome.set(outcome, (rawCellCountByOutcome.get(outcome) ?? 0) + 1);

    let outputIds = outputIdsByOutcome.get(outcome);
    if (outputIds === undefined) {
      outputIds = new Set<string>();
      outputIdsByOutcome.set(outcome, outputIds);
    }
    outputIds.add(mapping.output_id);
  }

  return {
    width: rawCanvasSize,
    height: rawCanvasSize,
    pixels,
    legendItems: includedOutcomeLabels.map((outcomeLabel) => ({
      outcomeLabel,
      color: colors.get(outcomeLabel)!.color,
      rawCellCount: rawCellCountByOutcome.get(outcomeLabel) ?? 0,
      effectiveOutputCount: outputIdsByOutcome.get(outcomeLabel)?.size ?? 0
    }))
  };
}

export function buildEmptyScalarMetricSummaries(): readonly ScalarMetricSummary[] {
  return inspectedScalarMetricIds.map((metricId) => ({
    metricId,
    value: undefined,
    source: undefined,
    formulaId: undefined
  }));
}

export function colorForEffectiveOutput(
  output: Pick<EffectiveOutput, "effective_x" | "effective_y"> | undefined
): readonly [number, number, number, number] {
  if (output === undefined) {
    return missingOutputColor;
  }

  const angle = Math.atan2(output.effective_y, output.effective_x);
  const hue = ((angle * 180) / Math.PI + 360) % 360;
  const magnitude = Math.min(1, Math.hypot(output.effective_x, output.effective_y) / 120);
  const lightness = 42 + (1 - magnitude) * 22;

  return [...hslToRgb(hue, 0.72, lightness / 100), 255] as const;
}

function buildSelectedDetail(
  dataset: IndexedDataset,
  selection: ViewerSelection,
  outputId: string | undefined,
  rawCoord: SelectedDetail["rawCoord"],
  semanticMapVariantId: string | undefined
): SelectedDetail {
  const effectiveOutput =
    outputId === undefined ? undefined : dataset.getEffectiveOutput(outputId);
  const rawSources =
    outputId === undefined ? [] : dataset.getRawSourcesForOutput(outputId);

  return {
    sourceKind: selection.kind,
    rawCoord,
    outputId,
    effectiveOutput,
    scalarMetrics:
      outputId === undefined
        ? buildEmptyScalarMetricSummaries()
        : buildScalarMetricSummaries(dataset, outputId),
    rawSourceCount: outputId === undefined ? undefined : rawSources.length,
    representativeRawSources: rawSources.slice(0, 6),
    semanticOutcome: buildSemanticOutcomeDetail(
      dataset,
      selection,
      rawSources,
      semanticMapVariantId
    )
  };
}

function buildSemanticOutcomeDetail(
  dataset: IndexedDataset,
  selection: ViewerSelection,
  rawSources: readonly { raw_x: number; raw_y: number }[],
  mapVariantId: string | undefined
): SelectedDetail["semanticOutcome"] {
  if (mapVariantId === undefined) {
    return undefined;
  }

  const mapVariant = dataset.getMapVariant(mapVariantId);
  if (mapVariant === undefined) {
    return undefined;
  }

  if (selection.kind === "raw") {
    const outcome = dataset.getResolvedOutcome(mapVariantId, selection.rawCoord);
    return outcome === undefined
      ? undefined
      : {
          status: "resolved",
          mapLabel: mapVariant.label,
          outcomeLabel: outcome
        };
  }

  const outcomes = Array.from(
    new Set(
      rawSources.flatMap((rawSource) => {
        const outcome = dataset.getResolvedOutcome(mapVariantId, rawSource);
        return outcome === undefined ? [] : [outcome];
      })
    )
  ).sort((left, right) => left.localeCompare(right));

  if (outcomes.length === 1) {
    return {
      status: "resolved",
      mapLabel: mapVariant.label,
      outcomeLabel: outcomes[0]!
    };
  }

  return outcomes.length === 0
    ? undefined
    : {
        status: "mixed",
        mapLabel: mapVariant.label,
        outcomeLabels: outcomes
      };
}

function buildScalarMetricSummaries(
  dataset: IndexedDataset,
  outputId: string
): readonly ScalarMetricSummary[] {
  return inspectedScalarMetricIds.map((metricId) => {
    const metric = dataset.getScalarMetric(outputId, metricId as ScalarMetricId);

    return {
      metricId,
      value: metric?.value,
      source: metric?.source,
      formulaId: metric?.formula_id
    };
  });
}

function hslToRgb(
  hue: number,
  saturation: number,
  lightness: number
): readonly [number, number, number] {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const huePrime = hue / 60;
  const x = chroma * (1 - Math.abs((huePrime % 2) - 1));
  const match = lightness - chroma / 2;
  const [red, green, blue] =
    huePrime < 1
      ? [chroma, x, 0]
      : huePrime < 2
        ? [x, chroma, 0]
        : huePrime < 3
          ? [0, chroma, x]
          : huePrime < 4
            ? [0, x, chroma]
            : huePrime < 5
              ? [x, 0, chroma]
              : [chroma, 0, x];

  return [
    Math.round((red + match) * 255),
    Math.round((green + match) * 255),
    Math.round((blue + match) * 255)
  ];
}

function parseRgbColor(color: string): readonly [number, number, number] {
  return [
    Number.parseInt(color.slice(1, 3), 16),
    Number.parseInt(color.slice(3, 5), 16),
    Number.parseInt(color.slice(5, 7), 16)
  ];
}

function fallbackOutcomeColor(outcomeLabel: string): string {
  let hash = 0;
  for (const character of outcomeLabel) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  const hue = hash % 360;
  const [red, green, blue] = hslToRgb(hue, 0.62, 0.52);
  return `#${toHex(red)}${toHex(green)}${toHex(blue)}`;
}

function toHex(value: number): string {
  return value.toString(16).toUpperCase().padStart(2, "0");
}
