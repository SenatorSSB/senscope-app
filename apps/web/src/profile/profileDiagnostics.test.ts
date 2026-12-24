import { loadIndexedDatasetBundle, type IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import { createParsedDatasetBundle } from "../test/datasetFixtures";
import {
  createDefaultProfile,
  createProfileModifier,
  upsertProfileAssignment
} from ".";
import { buildProfileDiagnostics } from "./profileDiagnostics";

describe("profile diagnostics", () => {
  it("reports empty modifiers and unassigned neutral directions", () => {
    const dataset = createDuplicateFriendlyDataset();
    const profile = createDefaultProfile(dataset.datasetId);
    const summary = buildProfileDiagnostics(profile, dataset);

    expect(summary.coverage).toEqual([
      {
        modifierId: "modifier-1",
        modifierLabel: "Modifier 1",
        assignedCount: 0,
        totalDirectionCount: 9,
        neutralAssigned: false
      }
    ]);
    expect(summary.diagnostics.map((diagnostic) => diagnostic.kind)).toEqual([
      "empty_modifier",
      "unassigned_neutral"
    ]);
  });

  it("detects duplicate raw coordinate assignments", () => {
    const dataset = createDuplicateFriendlyDataset();
    const first = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      directionKey: 6,
      rawCoord: {
        raw_x: 200,
        raw_y: 128
      }
    });
    const created = createProfileModifier(first);
    if (created.status !== "success") {
      throw new Error("expected create success");
    }
    const profile = upsertProfileAssignment(created.profile, {
      modifierId: "modifier-2",
      modifierLabel: "Modifier 2",
      directionKey: 4,
      rawCoord: {
        raw_x: 200,
        raw_y: 128
      }
    });

    const duplicate = buildProfileDiagnostics(profile, dataset).diagnostics.find(
      (diagnostic) => diagnostic.kind === "duplicate_raw_coord"
    );

    expect(duplicate).toMatchObject({
      severity: "warning",
      rawCoord: {
        raw_x: 200,
        raw_y: 128
      }
    });
    expect(
      duplicate !== undefined && "assignments" in duplicate
        ? duplicate.assignments.map((assignment) => assignment.modifierId)
        : []
    ).toEqual(["modifier-1", "modifier-2"]);
  });

  it("detects duplicate effective outputs through the dataset", () => {
    const dataset = createDuplicateFriendlyDataset();
    const profile = upsertProfileAssignment(
      upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
        directionKey: 6,
        rawCoord: {
          raw_x: 200,
          raw_y: 128
        }
      }),
      {
        directionKey: 4,
        rawCoord: {
          raw_x: 201,
          raw_y: 128
        }
      }
    );

    const duplicate = buildProfileDiagnostics(profile, dataset).diagnostics.find(
      (diagnostic) => diagnostic.kind === "duplicate_effective_output"
    );

    expect(duplicate).toMatchObject({
      severity: "info",
      outputId: "left_stick:right"
    });
  });

  it("suppresses effective diagnostics on dataset mismatch", () => {
    const dataset = createDuplicateFriendlyDataset();
    const profile = upsertProfileAssignment(createDefaultProfile("other-dataset"), {
      directionKey: 6,
      rawCoord: {
        raw_x: 200,
        raw_y: 128
      }
    });
    const diagnostics = buildProfileDiagnostics(profile, dataset).diagnostics;

    expect(diagnostics.some((diagnostic) => diagnostic.kind === "dataset_mismatch")).toBe(
      true
    );
    expect(
      diagnostics.some((diagnostic) => diagnostic.kind === "duplicate_effective_output")
    ).toBe(false);
  });

  it("does not warn for a single intentional assignment", () => {
    const dataset = createDuplicateFriendlyDataset();
    const profile = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      directionKey: 5,
      rawCoord: {
        raw_x: 128,
        raw_y: 128
      }
    });
    const diagnostics = buildProfileDiagnostics(profile, dataset).diagnostics;

    expect(diagnostics.some((diagnostic) => diagnostic.kind.includes("duplicate"))).toBe(
      false
    );
    expect(diagnostics.some((diagnostic) => diagnostic.kind === "unassigned_neutral")).toBe(
      false
    );
  });
});

function createDuplicateFriendlyDataset(): IndexedDataset {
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
          effective_output_count: 2,
          fixture_result_count: 0,
          magnitude_mismatch_count: 0,
          raw_mapping_count: 3,
          raw_mapping_count_expected: 3
        }
      },
      effectiveOutputs: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_outputs: [
          makeOutput("left_stick:right", 100, 0),
          makeOutput("left_stick:neutral", 0, 0)
        ]
      },
      rawToEffective: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        raw_to_effective: [
          makeMapping(200, 128, "left_stick:right"),
          makeMapping(201, 128, "left_stick:right"),
          makeMapping(128, 128, "left_stick:neutral")
        ]
      },
      effectiveEquivalence: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_equivalence: [
          {
            output_id: "left_stick:right",
            raw_sources: [
              {
                raw_x: 200,
                raw_y: 128
              },
              {
                raw_x: 201,
                raw_y: 128
              }
            ],
            raw_source_count: 2
          },
          {
            output_id: "left_stick:neutral",
            raw_sources: [
              {
                raw_x: 128,
                raw_y: 128
              }
            ],
            raw_source_count: 1
          }
        ]
      },
      derivedMetrics: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        metrics: [],
        workbook_magnitude_verification: {
          row_count: 3,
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
