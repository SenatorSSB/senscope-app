import { loadIndexedDatasetBundle, type ParsedDatasetBundle } from "@senscope/dataset";
import type { EffectiveOutput, RawCoord, RawToEffectiveMap } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import {
  buildSmashBoxEvaluationReport,
  defaultSmashBoxEvaluationCombinations,
  defaultSmashBoxEvaluationDirectionKeys,
  parseSmashBoxParameterSetDocumentJson,
  smashBoxExampleParameterSetDocument,
  smashBoxExampleParameterSetJson
} from ".";

describe("Smash Box parameter-set document parsing", () => {
  it("parses the valid example document", () => {
    const result = parseSmashBoxParameterSetDocumentJson(
      smashBoxExampleParameterSetJson
    );

    expect(result.status).toBe("success");
    expect(result.status === "success" ? result.document : undefined).toMatchObject({
      schemaVersion: "senscope.smash-box-parameter-set.v0",
      label: "Example Smash Box parameters"
    });
  });

  it("rejects invalid JSON with a readable error", () => {
    const result = parseSmashBoxParameterSetDocumentJson("{");

    expect(result).toMatchObject({
      status: "error"
    });
    expect(result.status === "error" ? result.message : "").toContain(
      "Invalid JSON"
    );
  });

  it("rejects invalid schema values through controller-target validation", () => {
    const invalidDocument = structuredClone(smashBoxExampleParameterSetDocument);
    invalidDocument.parameterSet.normal.xCenter = 256;

    const result = parseSmashBoxParameterSetDocumentJson(
      JSON.stringify(invalidDocument)
    );

    expect(result).toMatchObject({
      status: "error"
    });
    expect(result.status === "error" ? result.message : "").toContain(
      "normal.xCenter"
    );
  });
});

describe("buildSmashBoxEvaluationReport", () => {
  it("evaluates the bounded direction and modifier set", () => {
    const report = buildSmashBoxEvaluationReport({
      dataset: createDataset(),
      parameterSet: smashBoxExampleParameterSetDocument.parameterSet
    });

    expect(report.rowCount).toBe(
      defaultSmashBoxEvaluationDirectionKeys.length *
        defaultSmashBoxEvaluationCombinations.length
    );
    expect(report.rows).toHaveLength(180);
  });

  it("includes flipper example raw values", () => {
    const report = buildSmashBoxEvaluationReport({
      dataset: createDataset(),
      parameterSet: smashBoxExampleParameterSetDocument.parameterSet
    });
    const row = report.rows.find(
      (item) => item.directionKey === 6 && item.combinationId === "tilt1"
    );

    expect(row?.rawCoord).toEqual({
      raw_x: 69,
      raw_y: 128
    });
  });

  it("includes mode rows", () => {
    const report = buildSmashBoxEvaluationReport({
      dataset: createDataset(),
      parameterSet: smashBoxExampleParameterSetDocument.parameterSet
    });
    const row = report.rows.find(
      (item) => item.directionKey === 5 && item.combinationId === "mode"
    );

    expect(row).toMatchObject({
      activeBank: "mode",
      rawCoord: {
        raw_x: 128,
        raw_y: 200
      }
    });
  });

  it("includes dataset-derived fields when lookup exists", () => {
    const report = buildSmashBoxEvaluationReport({
      dataset: createDataset(),
      parameterSet: smashBoxExampleParameterSetDocument.parameterSet
    });
    const row = report.rows.find(
      (item) => item.directionKey === 6 && item.combinationId === "tilt1"
    );

    expect(row).toMatchObject({
      outputId: "left_stick:flipper-right",
      effectiveX: -59,
      effectiveY: 0,
      angleDeg: 180,
      radius: 59,
      notes: []
    });
    expect(row?.scalarMetrics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          metricId: "capped_l2_output_magnitude",
          value: 59
        })
      ])
    );
  });

  it("handles missing dataset lookup without crashing", () => {
    const report = buildSmashBoxEvaluationReport({
      dataset: createDataset(),
      parameterSet: smashBoxExampleParameterSetDocument.parameterSet
    });
    const row = report.rows.find(
      (item) => item.directionKey === 6 && item.combinationId === "no-modifier"
    );

    expect(row?.rawCoord).toEqual({
      raw_x: 195,
      raw_y: 128
    });
    expect(row?.outputId).toBeUndefined();
    expect(row?.notes).toEqual(["No dataset lookup available"]);
  });

  it("does not mutate the input parameter set", () => {
    const parameterSet = structuredClone(
      smashBoxExampleParameterSetDocument.parameterSet
    );
    const before = structuredClone(parameterSet);

    buildSmashBoxEvaluationReport({
      dataset: createDataset(),
      parameterSet
    });

    expect(parameterSet).toEqual(before);
  });
});

function createDataset(): ReturnType<typeof loadIndexedDatasetBundle> {
  const outputs = [
    makeOutput("left_stick:flipper-right", -59, 0, 180, 59),
    makeOutput("left_stick:mode-neutral", 0, 72, 90, 72)
  ];
  const mappings = [
    makeMapping({ raw_x: 69, raw_y: 128 }, "left_stick:flipper-right"),
    makeMapping({ raw_x: 128, raw_y: 200 }, "left_stick:mode-neutral")
  ];

  return loadIndexedDatasetBundle(createBundle(outputs, mappings));
}

function createBundle(
  outputs: readonly EffectiveOutput[],
  mappings: readonly RawToEffectiveMap[]
): ParsedDatasetBundle {
  return {
    manifest: {
      compiler: "test-compiler",
      compiler_version: "0.0.0",
      dataset_id: "test-left-stick",
      files: [],
      input_source: "LEFT_STICK",
      source: {
        file_count: 0,
        root: "test-fixtures",
        total_size_bytes: 0
      },
      validation: {
        derived_metric_count: outputs.length,
        effective_output_count: outputs.length,
        fixture_result_count: 0,
        magnitude_mismatch_count: 0,
        raw_mapping_count: mappings.length,
        raw_mapping_count_expected: mappings.length
      }
    },
    effectiveOutputs: {
      dataset_id: "test-left-stick",
      input_source: "LEFT_STICK",
      effective_outputs: outputs
    },
    rawToEffective: {
      dataset_id: "test-left-stick",
      input_source: "LEFT_STICK",
      raw_to_effective: mappings
    },
    effectiveEquivalence: {
      dataset_id: "test-left-stick",
      input_source: "LEFT_STICK",
      effective_equivalence: mappings.map((mapping) => ({
        output_id: mapping.output_id,
        raw_sources: [
          {
            raw_x: mapping.raw_x,
            raw_y: mapping.raw_y
          }
        ],
        raw_source_count: 1
      }))
    },
    derivedMetrics: {
      dataset_id: "test-left-stick",
      input_source: "LEFT_STICK",
      metrics: outputs.map((output) => ({
        output_id: output.output_id,
        metric_id: "capped_l2_output_magnitude",
        value: output.radius_value,
        source: "EFFECTIVE_COMPONENTS",
        formula_id: "test-capped-l2"
      })),
      workbook_magnitude_verification: {
        row_count: outputs.length,
        mismatch_count: 0,
        tolerance: 0.000001,
        mismatches: []
      }
    },
    fixtureResults: {
      dataset_id: "test-left-stick",
      fixture_results: []
    }
  };
}

function makeOutput(
  outputId: string,
  effectiveX: number,
  effectiveY: number,
  angleValue: number,
  radiusValue: number
): EffectiveOutput {
  return {
    output_id: outputId,
    input_source: "LEFT_STICK",
    effective_x: effectiveX,
    effective_y: effectiveY,
    angle_value: angleValue,
    radius_value: radiusValue,
    angle_source: "mapped",
    radius_source: "mapped",
    uniqueness: "unique"
  };
}

function makeMapping(rawCoord: RawCoord, outputId: string): RawToEffectiveMap {
  return {
    input_source: "LEFT_STICK",
    raw_x: rawCoord.raw_x,
    raw_y: rawCoord.raw_y,
    output_id: outputId
  };
}
