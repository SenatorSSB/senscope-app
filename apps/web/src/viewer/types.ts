import type { DerivedScalarMetric, EffectiveOutput, RawCoord, ScalarMetricId } from "@senscope/domain";

export const rawCanvasSize = 256;

export const inspectedScalarMetricIds = [
  "horizontal_component_magnitude",
  "vertical_component_magnitude",
  "angle_from_horizontal_deg",
  "capped_l2_output_magnitude",
  "special_angle_from_horizontal_deg",
  "special_capped_l2_vector_magnitude"
] as const satisfies readonly ScalarMetricId[];

export type InspectedScalarMetricId = (typeof inspectedScalarMetricIds)[number];

export type CanvasPoint = {
  x: number;
  y: number;
};

export type CanvasPixel = {
  canvas_x: number;
  canvas_y: number;
};

export type EffectiveSpaceBounds = {
  min_x: number;
  max_x: number;
  min_y: number;
  max_y: number;
  axis_extent: number;
};

export type RawMapRender = {
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
};

export type RawPixelOverlayRender = {
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
};

export type SemanticOverlayState = {
  visible: boolean;
  mapVariantId: string | undefined;
  includedOutcomeLabels: readonly string[];
  opacity: number;
};

export type SemanticOutcomeLegendItem = {
  outcomeLabel: string;
  color: string;
  rawCellCount: number;
  effectiveOutputCount: number;
};

export type RawSemanticOverlayRender = RawPixelOverlayRender & {
  legendItems: readonly SemanticOutcomeLegendItem[];
};

export type EffectivePlotPoint = {
  outputId: string;
  effectiveX: number;
  effectiveY: number;
  rawSourceCount: number;
  canvasX: number;
  canvasY: number;
  color: readonly [number, number, number, number];
};

export type EffectivePlotRender = {
  width: number;
  height: number;
  bounds: EffectiveSpaceBounds;
  points: readonly EffectivePlotPoint[];
};

export type ViewerOverlayLayerState = {
  profileAssignments: boolean;
  selectedDirection: boolean;
  activeCandidate: boolean;
  feasibleCandidates: boolean;
};

export type ViewerOverlayLayer =
  | "profileAssignment"
  | "selectedDirection"
  | "activeCandidate"
  | "feasibleCandidate";

export type ViewerOverlayTone =
  | "profile"
  | "profileActive"
  | "selected"
  | "activeCandidate"
  | "candidate";

export type ViewerOverlayMarkerBase = {
  id: string;
  label: string;
  description: string;
  modifierId?: string | undefined;
  modifierLabel?: string | undefined;
  rawCoord: RawCoord;
  outputId: string | undefined;
  layer: ViewerOverlayLayer;
  tone: ViewerOverlayTone;
  priority: number;
};

export type RawOverlayMarker = ViewerOverlayMarkerBase & {
  canvasX: number;
  canvasY: number;
};

export type EffectiveOverlayMarker = ViewerOverlayMarkerBase & {
  canvasX: number;
  canvasY: number;
};

export type ViewerOverlayData = {
  rawMarkers: readonly RawOverlayMarker[];
  effectiveMarkers: readonly EffectiveOverlayMarker[];
};

export type ViewerSelection =
  | {
      kind: "raw";
      rawCoord: RawCoord;
    }
  | {
      kind: "effective";
      outputId: string;
    };

export type ScalarMetricSummary = {
  metricId: InspectedScalarMetricId;
  value: number | null | undefined;
  source: string | undefined;
  formulaId: string | undefined;
};

export type SelectedDetail = {
  sourceKind: ViewerSelection["kind"];
  rawCoord: RawCoord | undefined;
  outputId: string | undefined;
  effectiveOutput: EffectiveOutput | undefined;
  scalarMetrics: readonly ScalarMetricSummary[];
  rawSourceCount: number | undefined;
  representativeRawSources: readonly RawCoord[];
  semanticOutcome:
    | {
        status: "resolved";
        mapLabel: string;
        outcomeLabel: string;
      }
    | {
        status: "mixed";
        mapLabel: string;
        outcomeLabels: readonly string[];
      }
    | undefined;
};

export type ViewerData = {
  rawMap: RawMapRender;
  effectivePlot: EffectivePlotRender;
};
