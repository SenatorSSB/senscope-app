import {
  useEffect,
  useMemo,
  useRef,
  type ReactElement
} from "react";
import type { RawCoord } from "@senscope/domain";
import {
  effectiveOutputToCanvasPoint,
  getCanvasRelativePoint,
  rawCanvasPointToRawCoord,
  rawCoordToCanvasPixel
} from "./transforms";
import {
  effectiveHitRadiusPx,
  findNearestEffectivePlotPoint
} from "./prepare";
import type {
  EffectivePlotPoint,
  EffectivePlotRender,
  EffectiveOverlayMarker,
  RawPixelOverlayRender,
  RawSemanticOverlayRender,
  RawOverlayMarker,
  RawMapRender,
  SelectedDetail,
  ViewerOverlayData,
  ViewerSelection
} from "./types";

type RawCoordinateCanvasProps = {
  rawMap: RawMapRender;
  semanticOverlay: RawSemanticOverlayRender | undefined;
  movementOverlay: RawPixelOverlayRender | undefined;
  overlays: ViewerOverlayData | undefined;
  activeRaw: RawCoord | undefined;
  assignedRaw?: RawCoord | undefined;
  origin?: RawCoord;
  onPreview?: (selection: ViewerSelection | undefined) => void;
  onLock: (selection: ViewerSelection) => void;
};

type EffectiveOutputCanvasProps = {
  effectivePlot: EffectivePlotRender;
  solidColors?: boolean;
  overlays: ViewerOverlayData | undefined;
  activeOutputId: string | undefined;
  preciseSelection?: boolean;
  onPreview?: (selection: ViewerSelection | undefined) => void;
  onLock?: (selection: ViewerSelection) => void;
};

type CanvasPointerEvent = {
  clientX: number;
  clientY: number;
};

export function RawCoordinateCanvas({
  rawMap,
  semanticOverlay,
  movementOverlay,
  overlays,
  activeRaw,
  assignedRaw,
  origin,
  onPreview,
  onLock
}: RawCoordinateCanvasProps): ReactElement {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = getCanvasContext(canvas);

    if (canvas === null || context === null) {
      return;
    }

    const imageData = context.createImageData(rawMap.width, rawMap.height);
    imageData.data.set(rawMap.pixels);
    context.putImageData(imageData, 0, 0);
    drawRawOverlayRaster(context, semanticOverlay);
    drawRawOverlayRaster(context, movementOverlay);
    if (origin) {
      const center = rawCoordToCanvasPixel(origin);
      context.fillStyle = "#ffffff";
      context.fillRect(center.canvas_x, center.canvas_y, 1, 1);
    }
    drawRawOverlays(context, overlays?.rawMarkers ?? []);
    if (assignedRaw) {
      const {canvas_x, canvas_y} = rawCoordToCanvasPixel(assignedRaw);
      drawCoordinateReticle(context, canvas_x + .5, canvas_y + .5);
    }
    if (!assignedRaw || activeRaw?.raw_x !== assignedRaw.raw_x || activeRaw.raw_y !== assignedRaw.raw_y) {
      drawRawSelection(context, activeRaw);
    }
  }, [activeRaw, assignedRaw, movementOverlay, origin, overlays, rawMap, semanticOverlay]);

  function readPointerSelection(
    event: CanvasPointerEvent
  ): ViewerSelection | undefined {
    const canvas = canvasRef.current;

    if (canvas === null) {
      return undefined;
    }

    const point = getCanvasRelativePoint(event.clientX, event.clientY, canvas);
    const rawCoord =
      point === undefined
        ? undefined
        : rawCanvasPointToRawCoord(point, canvas.clientWidth, canvas.clientHeight);

    return rawCoord === undefined
      ? undefined
      : {
          kind: "raw",
          rawCoord
        };
  }

  return (
    <canvas
      ref={canvasRef}
      className="map-canvas raw-map-canvas"
      width={rawMap.width}
      height={rawMap.height}
      aria-label="Raw controller coordinate map"
      onPointerMove={(event) => onPreview?.(readPointerSelection(event))}
      onPointerLeave={() => onPreview?.(undefined)}
      onClick={(event) => {
        const selection = readPointerSelection(event);

        if (selection !== undefined) {
          onLock(selection);
        }
      }}
    />
  );
}

export function EffectiveOutputCanvas({
  effectivePlot,
  solidColors = false,
  overlays,
  activeOutputId,
  preciseSelection = false,
  onPreview,
  onLock
}: EffectiveOutputCanvasProps): ReactElement {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = getCanvasContext(canvas);

    if (canvas === null || context === null) {
      return;
    }

    drawEffectivePlot(context, effectivePlot, activeOutputId, overlays?.effectiveMarkers ?? [], solidColors, preciseSelection);
  }, [activeOutputId, effectivePlot, overlays, preciseSelection, solidColors]);

  function readPointerSelection(
    event: CanvasPointerEvent
  ): ViewerSelection | undefined {
    const canvas = canvasRef.current;

    if (canvas === null) {
      return undefined;
    }

    const point = getCanvasRelativePoint(event.clientX, event.clientY, canvas);

    if (point === undefined) {
      return undefined;
    }

    const internalPoint = {
      x: (point.x / canvas.clientWidth) * canvas.width,
      y: (point.y / canvas.clientHeight) * canvas.height
    };
    const nearest = findNearestEffectivePlotPoint(
      effectivePlot.points,
      internalPoint,
      effectiveHitRadiusPx
    );

    return nearest === undefined
      ? undefined
      : {
          kind: "effective",
          outputId: nearest.outputId
        };
  }

  return (
    <canvas
      ref={canvasRef}
      className="map-canvas effective-map-canvas"
      width={effectivePlot.width}
      height={effectivePlot.height}
      aria-label="Effective output space map"
      onPointerMove={(event) => onPreview?.(readPointerSelection(event))}
      onPointerLeave={() => onPreview?.(undefined)}
      onClick={onLock && ((event) => {
        const selection = readPointerSelection(event);

        if (selection !== undefined) {
          onLock(selection);
        }
      })}
    />
  );
}

export function InspectorPanel({
  detail,
  lockedSelection,
  onClearLockedSelection
}: {
  detail: SelectedDetail | undefined;
  lockedSelection: ViewerSelection | undefined;
  onClearLockedSelection: () => void;
}): ReactElement {
  const representativeSources = useMemo(() => {
    if (detail === undefined || detail.representativeRawSources.length === 0) {
      return "None";
    }

    return detail.representativeRawSources
      .map((source) => `(${source.raw_x}, ${source.raw_y})`)
      .join(", ");
  }, [detail]);

  return (
    <section className="panel inspector-panel" aria-labelledby="inspector-title">
      <div className="panel-heading compact-heading">
        <div>
          <p className="section-label">Inspector</p>
          <h2 id="inspector-title">
            {lockedSelection === undefined ? "Hover preview" : "Locked selection"}
          </h2>
        </div>
        {lockedSelection === undefined ? null : (
          <button
            className="quiet-button"
            type="button"
            onClick={onClearLockedSelection}
          >
            Clear
          </button>
        )}
      </div>

      {detail === undefined ? (
        <div className="state-block inspector-empty">No coordinate selected</div>
      ) : (
        <div className="inspector-detail">
          <InspectorRow
            label="Selection"
            value={detail.sourceKind === "raw" ? "Raw coordinate" : "Effective output"}
          />
          <InspectorRow label="Raw coordinate" value={formatRawCoord(detail)} />
          <InspectorRow label="Output ID" value={detail.outputId ?? "Missing"} />
          <InspectorRow
            label="Effective x/y"
            value={
              detail.effectiveOutput === undefined
                ? "Missing"
                : `(${formatNumber(detail.effectiveOutput.effective_x)}, ${formatNumber(
                    detail.effectiveOutput.effective_y
                  )})`
            }
          />
          <InspectorRow
            label="Raw-source count"
            value={
              detail.rawSourceCount === undefined
                ? "Missing"
                : formatInteger(detail.rawSourceCount)
            }
          />
          <InspectorRow label="Representative raw sources" value={representativeSources} />
          {detail.semanticOutcome === undefined ? null : (
            <InspectorRow
              label="Semantic outcome"
              value={
                detail.semanticOutcome.status === "resolved"
                  ? `${detail.semanticOutcome.outcomeLabel} (${detail.semanticOutcome.mapLabel})`
                  : `Mixed: ${detail.semanticOutcome.outcomeLabels.join(", ")} (${detail.semanticOutcome.mapLabel})`
              }
            />
          )}

          <div className="scalar-list" aria-label="Scalar metrics">
            {detail.scalarMetrics.map((metric) => (
              <InspectorRow
                key={metric.metricId}
                label={formatMetricLabel(metric.metricId)}
                value={
                  metric.value === undefined
                    ? "Missing"
                    : metric.value === null
                      ? "Unknown"
                      : formatNumber(metric.value)
                }
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function InspectorRow({
  label,
  value
}: {
  label: string;
  value: string;
}): ReactElement {
  return (
    <div className="inspector-row">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

// Four arms frame the coordinate while leaving the actual map pixel visible.
function drawCoordinateReticle(context: CanvasRenderingContext2D, x: number, y: number) {
  context.save();
  context.beginPath();
  context.moveTo(x - 7, y);
  context.lineTo(x - 2, y);
  context.moveTo(x + 2, y);
  context.lineTo(x + 7, y);
  context.moveTo(x, y - 7);
  context.lineTo(x, y - 2);
  context.moveTo(x, y + 2);
  context.lineTo(x, y + 7);
  context.strokeStyle = "#101716";
  context.lineWidth = 3;
  context.stroke();
  context.strokeStyle = "#ffffff";
  context.lineWidth = 1;
  context.stroke();
  context.restore();
}

function drawRawSelection(
  context: CanvasRenderingContext2D,
  rawCoord: RawCoord | undefined
): void {
  if (rawCoord === undefined) {
    return;
  }

  const pixel = rawCoordToCanvasPixel(rawCoord);
  context.save();
  context.strokeStyle = "#101716";
  context.lineWidth = 1;
  context.strokeRect(pixel.canvas_x - 2.5, pixel.canvas_y - 2.5, 6, 6);
  context.strokeStyle = "#ffffff";
  context.strokeRect(pixel.canvas_x - 1.5, pixel.canvas_y - 1.5, 4, 4);
  context.restore();
}

function drawRawOverlays(
  context: CanvasRenderingContext2D,
  markers: readonly RawOverlayMarker[]
): void {
  for (const marker of markers) {
    drawOverlayMarker(context, marker);
  }
}

function drawRawOverlayRaster(
  context: CanvasRenderingContext2D,
  overlay: RawPixelOverlayRender | undefined
): void {
  if (overlay === undefined) {
    return;
  }

  const imageData = context.createImageData(
    overlay.width,
    overlay.height
  );
  imageData.data.set(overlay.pixels);
  context.putImageData(imageData, 0, 0);
}

function drawEffectivePlot(
  context: CanvasRenderingContext2D,
  effectivePlot: EffectivePlotRender,
  activeOutputId: string | undefined,
  markers: readonly EffectiveOverlayMarker[],
  solidColors: boolean,
  preciseSelection: boolean
): void {
  context.clearRect(0, 0, effectivePlot.width, effectivePlot.height);
  context.fillStyle = "#505d68";
  context.fillRect(0, 0, effectivePlot.width, effectivePlot.height);

  if (!solidColors) drawEffectiveAxes(context, effectivePlot);

  let selected: EffectivePlotPoint | undefined;
  for (const point of effectivePlot.points) {
    if (point.outputId === activeOutputId) selected = point;
    else drawEffectivePoint(context, point, false, solidColors);
  }
  if (selected) drawEffectivePoint(context, selected, !preciseSelection, solidColors);

  for (const marker of markers) {
    if (preciseSelection && marker.layer === "selectedDirection") {
      drawCoordinateReticle(context, marker.canvasX, marker.canvasY);
    } else {
      drawOverlayMarker(context, marker);
    }
  }
  if (selected && preciseSelection && !markers.some(marker => marker.layer === "selectedDirection" && marker.outputId === activeOutputId)) {
    drawCoordinateReticle(context, selected.canvasX, selected.canvasY);
  }
}

function drawEffectiveAxes(
  context: CanvasRenderingContext2D,
  effectivePlot: EffectivePlotRender
): void {
  const center = effectiveOutputToCanvasPoint(
    {
      effective_x: 0,
      effective_y: 0
    },
    effectivePlot.bounds,
    effectivePlot.width,
    effectivePlot.height
  );

  context.save();
  context.strokeStyle = "#89969f";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(0, center.y);
  context.lineTo(effectivePlot.width, center.y);
  context.moveTo(center.x, 0);
  context.lineTo(center.x, effectivePlot.height);
  context.stroke();
  context.restore();
}

function drawEffectivePoint(
  context: CanvasRenderingContext2D,
  point: EffectivePlotPoint,
  isActive: boolean,
  solidColors: boolean
): void {
  if (solidColors && !isActive) {
    context.fillStyle = rgba(point.color, 1);
    context.fillRect(Math.floor(point.canvasX) - 1, Math.floor(point.canvasY) - 1, 2, 2);
    return;
  }
  const radius = isActive ? 4 : Math.min(2.4, 0.8 + Math.log10(point.rawSourceCount + 1));

  context.save();
  context.fillStyle = rgba(point.color, isActive || solidColors ? 1 : 0.64);
  context.beginPath();
  context.arc(point.canvasX, point.canvasY, radius, 0, Math.PI * 2);
  context.fill();

  if (isActive) {
    context.strokeStyle = "#101716";
    context.lineWidth = 3;
    context.stroke();
    context.strokeStyle = "#ffffff";
    context.lineWidth = 1;
    context.stroke();
  }

  context.restore();
}

function drawOverlayMarker(
  context: CanvasRenderingContext2D,
  marker: RawOverlayMarker | EffectiveOverlayMarker
): void {
  const style = overlayStyle(marker.tone);
  const radius =
    marker.layer === "activeCandidate"
      ? 7
      : marker.layer === "selectedDirection"
        ? 6
        : marker.layer === "feasibleCandidate"
          ? 3.5
          : 5;

  context.save();
  context.globalAlpha = marker.layer === "feasibleCandidate" ? 0.72 : 0.95;
  context.fillStyle = style.fill;
  context.strokeStyle = style.stroke;
  context.lineWidth = marker.layer === "selectedDirection" ? 2.5 : 1.5;
  context.beginPath();
  context.arc(marker.canvasX, marker.canvasY, radius, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  if (marker.layer !== "feasibleCandidate" && canDrawText(context)) {
    context.globalAlpha = 1;
    context.fillStyle = style.text;
    context.font = "700 7px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(marker.label, marker.canvasX, marker.canvasY + 0.25);
  }

  context.restore();
}

function overlayStyle(tone: RawOverlayMarker["tone"]): {
  fill: string;
  stroke: string;
  text: string;
} {
  switch (tone) {
    case "selected":
      return {
        fill: "#f8d84e",
        stroke: "#382f00",
        text: "#191500"
      };
    case "activeCandidate":
      return {
        fill: "#ff7b54",
        stroke: "#4d1608",
        text: "#190500"
      };
    case "candidate":
      return {
        fill: "#2f6fd6",
        stroke: "#09224e",
        text: "#ffffff"
      };
    case "profile":
      return {
        fill: "#45b985",
        stroke: "#0b3a27",
        text: "#04150d"
      };
    case "profileActive":
      return {
        fill: "#18a66d",
        stroke: "#052d1c",
        text: "#ffffff"
      };
  }
}

function canDrawText(
  context: CanvasRenderingContext2D
): context is CanvasRenderingContext2D & {
  fillText: CanvasRenderingContext2D["fillText"];
} {
  return typeof context.fillText === "function";
}

function getCanvasContext(
  canvas: HTMLCanvasElement | null
): CanvasRenderingContext2D | null {
  if (canvas === null) {
    return null;
  }

  try {
    return canvas.getContext("2d");
  } catch {
    return null;
  }
}

function rgba(
  color: readonly [number, number, number, number],
  alphaMultiplier: number
): string {
  return `rgb(${color[0]} ${color[1]} ${color[2]} / ${(color[3] / 255) * alphaMultiplier})`;
}

function formatRawCoord(detail: SelectedDetail): string {
  if (detail.rawCoord !== undefined) {
    return `(${detail.rawCoord.raw_x}, ${detail.rawCoord.raw_y})`;
  }

  return detail.sourceKind === "effective" ? "Multiple raw sources" : "Missing";
}

function formatMetricLabel(metricId: string): string {
  return metricId
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 3
  }).format(value);
}

function formatInteger(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0
  }).format(value);
}
