import type { EffectiveOutput, RawCoord } from "@senscope/domain";
import {
  rawCanvasSize,
  type CanvasPixel,
  type CanvasPoint,
  type EffectiveSpaceBounds
} from "./types";

const minimumEffectiveAxisExtent = 1;

export function rawCoordToCanvasPixel(rawCoord: RawCoord): CanvasPixel {
  return {
    canvas_x: rawCoord.raw_x,
    canvas_y: rawCanvasSize - 1 - rawCoord.raw_y
  };
}

export function rawCanvasPointToRawCoord(
  point: CanvasPoint,
  canvasWidth: number,
  canvasHeight: number
): RawCoord | undefined {
  if (!isPositiveFinite(canvasWidth) || !isPositiveFinite(canvasHeight)) {
    return undefined;
  }

  const raw_x = Math.floor((point.x / canvasWidth) * rawCanvasSize);
  const invertedY = rawCanvasSize - 1 - Math.floor((point.y / canvasHeight) * rawCanvasSize);

  if (!isRawByte(raw_x) || !isRawByte(invertedY)) {
    return undefined;
  }

  return {
    raw_x,
    raw_y: invertedY
  };
}

export function deriveEffectiveSpaceBounds(
  effectiveOutputs: readonly Pick<EffectiveOutput, "effective_x" | "effective_y">[]
): EffectiveSpaceBounds {
  const maxAbsCoordinate = effectiveOutputs.reduce((maxAbs, output) => {
    return Math.max(maxAbs, Math.abs(output.effective_x), Math.abs(output.effective_y));
  }, minimumEffectiveAxisExtent);
  const axisExtent = Math.ceil(maxAbsCoordinate);

  return {
    min_x: -axisExtent,
    max_x: axisExtent,
    min_y: -axisExtent,
    max_y: axisExtent,
    axis_extent: axisExtent
  };
}

export function effectiveOutputToCanvasPoint(
  effectiveOutput: Pick<EffectiveOutput, "effective_x" | "effective_y">,
  bounds: EffectiveSpaceBounds,
  canvasWidth: number,
  canvasHeight: number
): CanvasPoint {
  const xRange = bounds.max_x - bounds.min_x;
  const yRange = bounds.max_y - bounds.min_y;

  return {
    x: ((effectiveOutput.effective_x - bounds.min_x) / xRange) * (canvasWidth - 1),
    y: ((bounds.max_y - effectiveOutput.effective_y) / yRange) * (canvasHeight - 1)
  };
}

export function canvasPointToEffectiveSpace(
  point: CanvasPoint,
  bounds: EffectiveSpaceBounds,
  canvasWidth: number,
  canvasHeight: number
): {
  effective_x: number;
  effective_y: number;
} | undefined {
  if (!isPositiveFinite(canvasWidth) || !isPositiveFinite(canvasHeight)) {
    return undefined;
  }

  const xRange = bounds.max_x - bounds.min_x;
  const yRange = bounds.max_y - bounds.min_y;

  return {
    effective_x: bounds.min_x + (point.x / canvasWidth) * xRange,
    effective_y: bounds.max_y - (point.y / canvasHeight) * yRange
  };
}

export function getCanvasRelativePoint(
  clientX: number,
  clientY: number,
  canvas: HTMLCanvasElement
): CanvasPoint | undefined {
  const rect = canvas.getBoundingClientRect();

  if (!isPositiveFinite(rect.width) || !isPositiveFinite(rect.height)) {
    return undefined;
  }

  return {
    x: clientX - rect.left,
    y: clientY - rect.top
  };
}

function isRawByte(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value < rawCanvasSize;
}

function isPositiveFinite(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}
