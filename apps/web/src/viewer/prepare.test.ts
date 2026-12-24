import { loadIndexedDatasetBundle, type IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import type { Profile, SingleSlotCandidate } from "@senscope/domain";
import {
  buildViewerOverlayData,
  defaultOverlayLayerState,
  deriveEffectiveSpaceBounds,
  deriveSelectedDetail,
  effectiveOutputToCanvasPoint,
  findNearestEffectivePlotPoint,
  prepareEffectivePlotRender,
  prepareRawMapRender,
  rawCanvasPointToRawCoord,
  rawCoordToCanvasPixel
} from ".";

describe("viewer coordinate transforms", () => {
  it("maps raw bottom-left and top-right coordinates into canvas pixels", () => {
    expect(rawCoordToCanvasPixel({ raw_x: 0, raw_y: 0 })).toEqual({
      canvas_x: 0,
      canvas_y: 255
    });
    expect(rawCoordToCanvasPixel({ raw_x: 255, raw_y: 255 })).toEqual({
      canvas_x: 255,
      canvas_y: 0
    });
  });

  it("maps canvas pointer positions back into canonical raw coordinates", () => {
    expect(rawCanvasPointToRawCoord({ x: 0, y: 255 }, 256, 256)).toEqual({
      raw_x: 0,
      raw_y: 0
    });
    expect(rawCanvasPointToRawCoord({ x: 255, y: 0 }, 256, 256)).toEqual({
      raw_x: 255,
      raw_y: 255
    });
  });

  it("derives centered effective-space bounds and plots center/extrema", () => {
    const dataset = createViewerDataset();
    const bounds = deriveEffectiveSpaceBounds(dataset.effectiveOutputs);
    const center = effectiveOutputToCanvasPoint(
      {
        effective_x: 0,
        effective_y: 0
      },
      bounds,
      101,
      101
    );
    const topRight = effectiveOutputToCanvasPoint(
      {
        effective_x: 120,
        effective_y: 120
      },
      bounds,
      101,
      101
    );

    expect(bounds).toEqual({
      min_x: -120,
      max_x: 120,
      min_y: -120,
      max_y: 120,
      axis_extent: 120
    });
    expect(center).toEqual({
      x: 50,
      y: 50
    });
    expect(topRight).toEqual({
      x: 100,
      y: 0
    });
  });
});

describe("viewer render preparation", () => {
  it("prepares raw pixels from raw coordinates without collapsing domains", () => {
    const dataset = createViewerDataset();
    const rawMap = prepareRawMapRender(dataset);
    const bottomLeftIndex = (255 * 256 + 0) * 4;
    const topRightIndex = (0 * 256 + 255) * 4;

    expect(rawMap.width).toBe(256);
    expect(rawMap.height).toBe(256);
    expect(rawMap.pixels[bottomLeftIndex + 3]).toBe(255);
    expect(rawMap.pixels[topRightIndex + 3]).toBe(255);
    expect(Array.from(rawMap.pixels.slice(bottomLeftIndex, bottomLeftIndex + 3))).not.toEqual(
      Array.from(rawMap.pixels.slice(topRightIndex, topRightIndex + 3))
    );
  });

  it("prepares unique effective plot points and nearest-point selection", () => {
    const dataset = createViewerDataset();
    const effectivePlot = prepareEffectivePlotRender(dataset, 101);
    const rightPoint = effectivePlot.points.find(
      (point) => point.outputId === "left_stick:right"
    );

    expect(effectivePlot.points).toHaveLength(3);
    expect(rightPoint?.rawSourceCount).toBe(2);
    expect(
      findNearestEffectivePlotPoint(effectivePlot.points, {
        x: rightPoint?.canvasX ?? 0,
        y: rightPoint?.canvasY ?? 0
      })?.outputId
    ).toBe("left_stick:right");
  });
});

describe("viewer selected details", () => {
  it("resolves raw selection through raw coordinate to output_id to effective output", () => {
    const detail = deriveSelectedDetail(createViewerDataset(), {
      kind: "raw",
      rawCoord: {
        raw_x: 255,
        raw_y: 255
      }
    });

    expect(detail?.rawCoord).toEqual({
      raw_x: 255,
      raw_y: 255
    });
    expect(detail?.outputId).toBe("left_stick:top_right");
    expect(detail?.effectiveOutput?.effective_x).toBe(120);
    expect(detail?.effectiveOutput?.effective_y).toBe(120);
    expect(detail?.rawSourceCount).toBe(1);
  });

  it("resolves effective selection without inventing a canonical raw coordinate", () => {
    const detail = deriveSelectedDetail(createViewerDataset(), {
      kind: "effective",
      outputId: "left_stick:right"
    });

    expect(detail?.rawCoord).toBeUndefined();
    expect(detail?.outputId).toBe("left_stick:right");
    expect(detail?.rawSourceCount).toBe(2);
    expect(detail?.representativeRawSources).toEqual([
      {
        raw_x: 200,
        raw_y: 128
      },
      {
        raw_x: 201,
        raw_y: 128
      }
    ]);
  });

  it("keeps missing lookup data explicit", () => {
    const detail = deriveSelectedDetail(createViewerDataset(), {
      kind: "raw",
      rawCoord: {
        raw_x: 42,
        raw_y: 42
      }
    });

    expect(detail?.rawCoord).toEqual({
      raw_x: 42,
      raw_y: 42
    });
    expect(detail?.outputId).toBeUndefined();
    expect(detail?.effectiveOutput).toBeUndefined();
    expect(detail?.rawSourceCount).toBeUndefined();
    expect(detail?.scalarMetrics.every((metric) => metric.value === undefined)).toBe(true);
  });
});

describe("viewer overlays", () => {
  it("builds deterministic raw and effective markers for profile assignments", () => {
    const dataset = createViewerDataset();
    const effectivePlot = prepareEffectivePlotRender(dataset, 101);
    const overlays = buildViewerOverlayData({
      dataset,
      effectivePlot,
      profile: createOverlayProfile(dataset.datasetId),
      activeModifierId: "modifier-1",
      selectedDirectionKey: 5,
      activeCandidate: undefined,
      feasibleCandidates: [],
      layers: defaultOverlayLayerState
    });

    expect(overlays.rawMarkers.map((marker) => marker.id)).toEqual([
      "profile:modifier-1:5",
      "profile:modifier-1:6",
      "selected:modifier-1:5"
    ]);
    expect(overlays.rawMarkers.find((marker) => marker.id === "selected:modifier-1:5")).toMatchObject({
      canvasX: 200,
      canvasY: 127,
      label: "M1:5",
      layer: "selectedDirection",
      tone: "selected"
    });
    expect(overlays.effectiveMarkers.map((marker) => marker.outputId)).toEqual([
      "left_stick:right",
      "left_stick:right",
      "left_stick:right"
    ]);
  });

  it("keeps raw profile markers but hides derived effective markers on dataset mismatch", () => {
    const dataset = createViewerDataset();
    const overlays = buildViewerOverlayData({
      dataset,
      effectivePlot: prepareEffectivePlotRender(dataset, 101),
      profile: createOverlayProfile("other-dataset"),
      activeModifierId: "modifier-1",
      selectedDirectionKey: 5,
      activeCandidate: undefined,
      feasibleCandidates: [],
      layers: defaultOverlayLayerState
    });

    expect(overlays.rawMarkers).toHaveLength(3);
    expect(overlays.rawMarkers.every((marker) => marker.outputId === undefined)).toBe(true);
    expect(overlays.effectiveMarkers).toHaveLength(0);
  });

  it("distinguishes duplicate assignments across active and inactive modifiers", () => {
    const dataset = createViewerDataset();
    const overlays = buildViewerOverlayData({
      dataset,
      effectivePlot: prepareEffectivePlotRender(dataset, 101),
      profile: createMultiModifierOverlayProfile(dataset.datasetId),
      activeModifierId: "modifier-2",
      selectedDirectionKey: 5,
      activeCandidate: undefined,
      feasibleCandidates: [],
      layers: defaultOverlayLayerState
    });

    expect(overlays.rawMarkers.map((marker) => marker.id)).toEqual([
      "profile:modifier-1:5",
      "profile:modifier-2:5",
      "profile:modifier-2:6",
      "selected:modifier-2:5"
    ]);
    expect(overlays.rawMarkers.map((marker) => marker.label)).toEqual([
      "M1:5",
      "M2:5",
      "M2:6",
      "M2:5"
    ]);
    expect(overlays.rawMarkers.map((marker) => marker.tone)).toEqual([
      "profile",
      "profileActive",
      "profileActive",
      "selected"
    ]);
    expect(
      overlays.rawMarkers.filter((marker) => marker.rawCoord.raw_x === 200)
    ).toHaveLength(3);
  });

  it("adds active and capped feasible candidate markers when enabled", () => {
    const dataset = createViewerDataset();
    const overlays = buildViewerOverlayData({
      dataset,
      effectivePlot: prepareEffectivePlotRender(dataset, 101),
      profile: createOverlayProfile(dataset.datasetId),
      activeModifierId: "modifier-1",
      selectedDirectionKey: 9,
      activeCandidate: makeCandidate(255, 255, "left_stick:top_right"),
      feasibleCandidates: Array.from({ length: 10 }, (_, index) =>
        makeCandidate(200 + (index % 2), 128, "left_stick:right")
      ),
      layers: {
        ...defaultOverlayLayerState,
        feasibleCandidates: true
      }
    });

    expect(
      overlays.rawMarkers.filter((marker) => marker.layer === "feasibleCandidate")
    ).toHaveLength(8);
    expect(overlays.rawMarkers.at(-1)).toMatchObject({
      id: "active-candidate:255,255",
      label: "A",
      layer: "activeCandidate"
    });
  });

  it("omits disabled overlay layers", () => {
    const dataset = createViewerDataset();
    const overlays = buildViewerOverlayData({
      dataset,
      effectivePlot: prepareEffectivePlotRender(dataset, 101),
      profile: createOverlayProfile(dataset.datasetId),
      activeModifierId: "modifier-1",
      selectedDirectionKey: 5,
      activeCandidate: makeCandidate(255, 255, "left_stick:top_right"),
      feasibleCandidates: [makeCandidate(200, 128, "left_stick:right")],
      layers: {
        profileAssignments: false,
        selectedDirection: false,
        activeCandidate: false,
        feasibleCandidates: false
      }
    });

    expect(overlays.rawMarkers).toHaveLength(0);
    expect(overlays.effectiveMarkers).toHaveLength(0);
  });
});

function createViewerDataset(): IndexedDataset {
  return loadIndexedDatasetBundle({
    manifest: {
      compiler: "test-compiler",
      compiler_version: "0.0.0",
      dataset_id: "viewer-test",
      files: [],
      input_source: "LEFT_STICK",
      source: {
        file_count: 0,
        root: "data/source",
        total_size_bytes: 0
      },
      validation: {
        derived_metric_count: 18,
        effective_output_count: 3,
        fixture_result_count: 0,
        magnitude_mismatch_count: 0,
        raw_mapping_count: 4,
        raw_mapping_count_expected: 4
      }
    },
    effectiveOutputs: {
      dataset_id: "viewer-test",
      input_source: "LEFT_STICK",
      effective_outputs: [
        makeEffectiveOutput("left_stick:bottom_left", -91, -91),
        makeEffectiveOutput("left_stick:top_right", 120, 120),
        makeEffectiveOutput("left_stick:right", 100, 0)
      ]
    },
    rawToEffective: {
      dataset_id: "viewer-test",
      input_source: "LEFT_STICK",
      raw_to_effective: [
        makeRawMapping(0, 0, "left_stick:bottom_left"),
        makeRawMapping(255, 255, "left_stick:top_right"),
        makeRawMapping(200, 128, "left_stick:right"),
        makeRawMapping(201, 128, "left_stick:right")
      ]
    },
    effectiveEquivalence: {
      dataset_id: "viewer-test",
      input_source: "LEFT_STICK",
      effective_equivalence: [
        makeEquivalence("left_stick:bottom_left", [{ raw_x: 0, raw_y: 0 }]),
        makeEquivalence("left_stick:top_right", [{ raw_x: 255, raw_y: 255 }]),
        makeEquivalence("left_stick:right", [
          { raw_x: 200, raw_y: 128 },
          { raw_x: 201, raw_y: 128 }
        ])
      ]
    },
    derivedMetrics: {
      dataset_id: "viewer-test",
      input_source: "LEFT_STICK",
      metrics: [
        ...makeMetrics("left_stick:bottom_left", 91),
        ...makeMetrics("left_stick:top_right", 120),
        ...makeMetrics("left_stick:right", 100)
      ],
      workbook_magnitude_verification: {
        row_count: 4,
        mismatch_count: 0,
        tolerance: 0.000001,
        mismatches: []
      }
    },
    fixtureResults: {
      dataset_id: "viewer-test",
      fixture_results: []
    }
  });
}

function createOverlayProfile(datasetId: string): Profile {
  return {
    profile_id: "overlay-test-profile",
    profile_format_version: 1,
    controller_family: "rectangle",
    dataset_id: datasetId,
    modifiers: [
      {
        modifier_id: "modifier-1",
        label: "Modifier 1",
        outputs_by_direction: {
          "5": {
            raw_x: 200,
            raw_y: 128
          },
          "6": {
            raw_x: 201,
            raw_y: 128
          }
        },
        symmetry_mode: "NONE"
      }
    ]
  };
}

function createMultiModifierOverlayProfile(datasetId: string): Profile {
  return {
    profile_id: "overlay-test-profile",
    profile_format_version: 1,
    controller_family: "rectangle",
    dataset_id: datasetId,
    modifiers: [
      {
        modifier_id: "modifier-1",
        label: "Modifier 1",
        outputs_by_direction: {
          "5": {
            raw_x: 200,
            raw_y: 128
          }
        },
        symmetry_mode: "NONE"
      },
      {
        modifier_id: "modifier-2",
        label: "Modifier 2",
        outputs_by_direction: {
          "5": {
            raw_x: 200,
            raw_y: 128
          },
          "6": {
            raw_x: 201,
            raw_y: 128
          }
        },
        symmetry_mode: "NONE"
      }
    ]
  };
}

function makeCandidate(
  rawX: number,
  rawY: number,
  outputId: string
): SingleSlotCandidate {
  return {
    raw_coord: {
      raw_x: rawX,
      raw_y: rawY
    },
    output_id: outputId,
    feasible: true,
    hard_constraint_results: [],
    objective_results: [],
    total_score: 0,
    notes: []
  };
}

function makeEffectiveOutput(outputId: string, effectiveX: number, effectiveY: number) {
  return {
    output_id: outputId,
    input_source: "LEFT_STICK",
    effective_x: effectiveX,
    effective_y: effectiveY,
    angle_value: null,
    radius_value: null,
    angle_source: "mapped",
    radius_source: "mapped",
    uniqueness: "non_unique"
  };
}

function makeRawMapping(rawX: number, rawY: number, outputId: string) {
  return {
    input_source: "LEFT_STICK",
    raw_x: rawX,
    raw_y: rawY,
    output_id: outputId
  };
}

function makeEquivalence(outputId: string, rawSources: Array<{ raw_x: number; raw_y: number }>) {
  return {
    output_id: outputId,
    raw_sources: rawSources,
    raw_source_count: rawSources.length
  };
}

function makeMetrics(outputId: string, magnitude: number) {
  return [
    makeMetric(outputId, "horizontal_component_magnitude", magnitude),
    makeMetric(outputId, "vertical_component_magnitude", magnitude),
    makeMetric(outputId, "angle_from_horizontal_deg", null),
    makeMetric(outputId, "capped_l2_output_magnitude", magnitude),
    makeMetric(outputId, "special_angle_from_horizontal_deg", null),
    makeMetric(outputId, "special_capped_l2_vector_magnitude", magnitude)
  ];
}

function makeMetric(outputId: string, metricId: string, value: number | null) {
  return {
    output_id: outputId,
    metric_id: metricId,
    value,
    source: "TEST",
    formula_id: "test"
  };
}
