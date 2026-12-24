import { loadIndexedDatasetBundle, type IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import { createParsedDatasetBundle } from "../test/datasetFixtures";
import {
  createDefaultProfile,
  createProfileModifier,
  upsertProfileAssignment
} from ".";
import { buildModifierComparisonViewModel } from "./profileComparison";

describe("modifier comparison view model", () => {
  it("reports both unassigned directions", () => {
    const dataset = createComparisonDataset();
    const profile = twoModifierProfile(dataset.datasetId);
    const comparison = buildComparison(profile, dataset);

    expect(comparison.rows.find((row) => row.directionKey === 1)).toMatchObject({
      status: "both_unassigned"
    });
    expect(comparison.summary.bothUnassigned).toBe(9);
  });

  it("reports left-only assignments", () => {
    const dataset = createComparisonDataset();
    const profile = upsertProfileAssignment(twoModifierProfile(dataset.datasetId), {
      modifierId: "modifier-1",
      modifierLabel: "Modifier 1",
      directionKey: 6,
      rawCoord: {
        raw_x: 200,
        raw_y: 128
      }
    });
    const row = buildComparison(profile, dataset).rows.find(
      (candidate) => candidate.directionKey === 6
    );

    expect(row).toMatchObject({
      status: "left_only"
    });
  });

  it("reports right-only assignments", () => {
    const dataset = createComparisonDataset();
    const profile = upsertProfileAssignment(twoModifierProfile(dataset.datasetId), {
      modifierId: "modifier-2",
      modifierLabel: "Modifier 2",
      directionKey: 4,
      rawCoord: {
        raw_x: 40,
        raw_y: 128
      }
    });
    const row = buildComparison(profile, dataset).rows.find(
      (candidate) => candidate.directionKey === 4
    );

    expect(row).toMatchObject({
      status: "right_only"
    });
  });

  it("reports same raw assignments before effective comparison", () => {
    const dataset = createComparisonDataset();
    const profile = upsertProfileAssignment(
      upsertProfileAssignment(twoModifierProfile(dataset.datasetId), {
        modifierId: "modifier-1",
        modifierLabel: "Modifier 1",
        directionKey: 5,
        rawCoord: {
          raw_x: 128,
          raw_y: 128
        }
      }),
      {
        modifierId: "modifier-2",
        modifierLabel: "Modifier 2",
        directionKey: 5,
        rawCoord: {
          raw_x: 128,
          raw_y: 128
        }
      }
    );
    const row = buildComparison(profile, dataset).rows.find(
      (candidate) => candidate.directionKey === 5
    );

    expect(row).toMatchObject({
      status: "same_raw",
      leftOutputId: "left_stick:neutral",
      rightOutputId: "left_stick:neutral"
    });
  });

  it("reports different raw coordinates with the same dataset output id", () => {
    const dataset = createComparisonDataset();
    const profile = upsertProfileAssignment(
      upsertProfileAssignment(twoModifierProfile(dataset.datasetId), {
        modifierId: "modifier-1",
        modifierLabel: "Modifier 1",
        directionKey: 5,
        rawCoord: {
          raw_x: 128,
          raw_y: 128
        }
      }),
      {
        modifierId: "modifier-2",
        modifierLabel: "Modifier 2",
        directionKey: 5,
        rawCoord: {
          raw_x: 129,
          raw_y: 128
        }
      }
    );
    const row = buildComparison(profile, dataset).rows.find(
      (candidate) => candidate.directionKey === 5
    );

    expect(row).toMatchObject({
      status: "same_effective",
      leftOutputId: "left_stick:neutral",
      rightOutputId: "left_stick:neutral"
    });
  });

  it("reports different output ids", () => {
    const dataset = createComparisonDataset();
    const profile = upsertProfileAssignment(
      upsertProfileAssignment(twoModifierProfile(dataset.datasetId), {
        modifierId: "modifier-1",
        modifierLabel: "Modifier 1",
        directionKey: 6,
        rawCoord: {
          raw_x: 200,
          raw_y: 128
        }
      }),
      {
        modifierId: "modifier-2",
        modifierLabel: "Modifier 2",
        directionKey: 6,
        rawCoord: {
          raw_x: 40,
          raw_y: 128
        }
      }
    );
    const row = buildComparison(profile, dataset).rows.find(
      (candidate) => candidate.directionKey === 6
    );

    expect(row).toMatchObject({
      status: "different_effective",
      leftOutputId: "left_stick:right",
      rightOutputId: "left_stick:left"
    });
  });

  it("degrades effective comparison on dataset mismatch or missing raw lookup", () => {
    const dataset = createComparisonDataset();
    const mismatchProfile = upsertProfileAssignment(
      upsertProfileAssignment(twoModifierProfile("other-dataset"), {
        modifierId: "modifier-1",
        modifierLabel: "Modifier 1",
        directionKey: 6,
        rawCoord: {
          raw_x: 200,
          raw_y: 128
        }
      }),
      {
        modifierId: "modifier-2",
        modifierLabel: "Modifier 2",
        directionKey: 6,
        rawCoord: {
          raw_x: 40,
          raw_y: 128
        }
      }
    );
    const missingProfile = upsertProfileAssignment(
      upsertProfileAssignment(twoModifierProfile(dataset.datasetId), {
        modifierId: "modifier-1",
        modifierLabel: "Modifier 1",
        directionKey: 8,
        rawCoord: {
          raw_x: 200,
          raw_y: 128
        }
      }),
      {
        modifierId: "modifier-2",
        modifierLabel: "Modifier 2",
        directionKey: 8,
        rawCoord: {
          raw_x: 255,
          raw_y: 255
        }
      }
    );

    expect(
      buildComparison(mismatchProfile, dataset).rows.find(
        (candidate) => candidate.directionKey === 6
      )
    ).toMatchObject({
      status: "dataset_unavailable"
    });
    expect(
      buildComparison(missingProfile, dataset).rows.find(
        (candidate) => candidate.directionKey === 8
      )
    ).toMatchObject({
      status: "dataset_unavailable"
    });
  });
});

function buildComparison(profile: ReturnType<typeof createDefaultProfile>, dataset: IndexedDataset) {
  return buildModifierComparisonViewModel({
    profile,
    dataset,
    leftModifierId: "modifier-1",
    rightModifierId: "modifier-2"
  });
}

function twoModifierProfile(datasetId: string) {
  const created = createProfileModifier(createDefaultProfile(datasetId));

  if (created.status !== "success") {
    throw new Error("expected create success");
  }

  return created.profile;
}

function createComparisonDataset(): IndexedDataset {
  return loadIndexedDatasetBundle(
    createParsedDatasetBundle({
      manifest: {
        compiler: "test-compiler",
        compiler_version: "0.0.0",
        dataset_id: "test-left-stick",
        files: [],
        input_source: "LEFT_STICK",
        source: {
          file_count: 0,
          root: "data/source",
          total_size_bytes: 0
        },
        validation: {
          derived_metric_count: 0,
          effective_output_count: 3,
          fixture_result_count: 0,
          magnitude_mismatch_count: 0,
          raw_mapping_count: 4,
          raw_mapping_count_expected: 4
        }
      },
      effectiveOutputs: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_outputs: [
          makeOutput("left_stick:neutral", 0, 0),
          makeOutput("left_stick:right", 100, 0),
          makeOutput("left_stick:left", -100, 0)
        ]
      },
      rawToEffective: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        raw_to_effective: [
          makeMapping(128, 128, "left_stick:neutral"),
          makeMapping(129, 128, "left_stick:neutral"),
          makeMapping(200, 128, "left_stick:right"),
          makeMapping(40, 128, "left_stick:left")
        ]
      },
      effectiveEquivalence: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_equivalence: [
          makeEquivalence("left_stick:neutral", [
            {
              raw_x: 128,
              raw_y: 128
            },
            {
              raw_x: 129,
              raw_y: 128
            }
          ]),
          makeEquivalence("left_stick:right", [
            {
              raw_x: 200,
              raw_y: 128
            }
          ]),
          makeEquivalence("left_stick:left", [
            {
              raw_x: 40,
              raw_y: 128
            }
          ])
        ]
      },
      derivedMetrics: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        metrics: [],
        workbook_magnitude_verification: {
          row_count: 4,
          mismatch_count: 0,
          tolerance: 0.000001,
          mismatches: []
        }
      }
    })
  );
}

function makeOutput(outputId: string, effectiveX: number, effectiveY: number) {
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

function makeMapping(rawX: number, rawY: number, outputId: string) {
  return {
    input_source: "LEFT_STICK",
    raw_x: rawX,
    raw_y: rawY,
    output_id: outputId
  };
}

function makeEquivalence(outputId: string, rawSources: readonly { raw_x: number; raw_y: number }[]) {
  return {
    output_id: outputId,
    raw_sources: rawSources,
    raw_source_count: rawSources.length
  };
}
