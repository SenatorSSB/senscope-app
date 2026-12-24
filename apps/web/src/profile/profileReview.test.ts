import { loadIndexedDatasetBundle, type IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import { createParsedDatasetBundle } from "../test/datasetFixtures";
import {
  createDefaultProfile,
  createProfileModifier,
  upsertProfileAssignment
} from ".";
import { buildProfileDiagnostics } from "./profileDiagnostics";
import { buildProfileReviewViewModel } from "./profileReview";

describe("profile review view model", () => {
  it("marks an empty default profile as review recommended", () => {
    const dataset = createReviewDataset();
    const profile = createDefaultProfile(dataset.datasetId);
    const review = buildReview(profile, dataset);

    expect(review.status).toBe("review_recommended");
    expect(review.statusMessage).toBe(
      "Review recommended before export. Download and copy remain available unless the export-format check is blocked."
    );
    expect(review.checklist.find((item) => item.id === "has-assignment")).toMatchObject({
      status: "review"
    });
  });

  it("marks a clean neutral assignment as ready", () => {
    const dataset = createReviewDataset();
    const profile = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      directionKey: 5,
      rawCoord: {
        raw_x: 128,
        raw_y: 128
      }
    });
    const review = buildReview(profile, dataset);

    expect(review.status).toBe("ready");
    expect(review.statusMessage).toBe(
      "Ready to export app-owned neutral Profile JSON."
    );
    expect(review.checklist.every((item) => item.status === "pass")).toBe(true);
  });

  it("keeps a clean non-neutral assignment under review until neutral is visible", () => {
    const dataset = createReviewDataset();
    const profile = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      directionKey: 6,
      rawCoord: {
        raw_x: 200,
        raw_y: 128
      }
    });
    const review = buildReview(profile, dataset);

    expect(review.status).toBe("review_recommended");
    expect(review.checklist.find((item) => item.id === "neutral-status")).toMatchObject({
      status: "review",
      message:
        "1 modifier has Neutral 5 unassigned. This is a visibility review item only; neutral Profile JSON still preserves raw assignments."
    });
  });

  it("keeps unresolved raw coordinates as saved profile data in semantic review copy", () => {
    const dataset = createReviewDataset();
    const profile = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      directionKey: 5,
      rawCoord: {
        raw_x: 255,
        raw_y: 255
      }
    });
    const review = buildReview(profile, dataset);

    expect(
      review.checklist.find((item) => item.id === "semantic-assignment-review")
    ).toMatchObject({
      status: "pass",
      message:
        "0/1 assigned direction resolved to output_id for source-backed semantic review; 1 raw coordinate had no dataset output_id match and remains saved profile data."
    });
  });

  it("marks dataset mismatches as review recommended", () => {
    const dataset = createReviewDataset();
    const profile = createDefaultProfile("other-dataset");
    const review = buildReview(profile, dataset);

    expect(review.status).toBe("review_recommended");
    expect(review.checklist.find((item) => item.id === "dataset-match")).toMatchObject({
      status: "review"
    });
  });

  it("marks duplicate raw coordinates as review recommended", () => {
    const dataset = createReviewDataset();
    const first = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      directionKey: 5,
      rawCoord: {
        raw_x: 128,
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
      directionKey: 5,
      rawCoord: {
        raw_x: 128,
        raw_y: 128
      }
    });
    const review = buildReview(profile, dataset);

    expect(review.status).toBe("review_recommended");
    expect(review.duplicateRawCount).toBe(1);
    expect(review.checklist.find((item) => item.id === "duplicate-raw")).toMatchObject({
      status: "review"
    });
  });

  it("marks same effective output duplicates as review recommended", () => {
    const dataset = createReviewDataset();
    const profile = upsertProfileAssignment(
      upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
        directionKey: 5,
        rawCoord: {
          raw_x: 128,
          raw_y: 128
        }
      }),
      {
        directionKey: 6,
        rawCoord: {
          raw_x: 129,
          raw_y: 128
        }
      }
    );
    const review = buildReview(profile, dataset);

    expect(review.status).toBe("review_recommended");
    expect(review.duplicateEffectiveCount).toBe(1);
    expect(
      review.checklist.find((item) => item.id === "duplicate-effective")
    ).toMatchObject({
      status: "review"
    });
  });
});

function buildReview(profile: ReturnType<typeof createDefaultProfile>, dataset: IndexedDataset) {
  return buildProfileReviewViewModel({
    profile,
    dataset,
    diagnostics: buildProfileDiagnostics(profile, dataset)
  });
}

function createReviewDataset(): IndexedDataset {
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
          makeOutput("left_stick:neutral", 0, 0),
          makeOutput("left_stick:right", 100, 0)
        ]
      },
      rawToEffective: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        raw_to_effective: [
          makeMapping(128, 128, "left_stick:neutral"),
          makeMapping(129, 128, "left_stick:neutral"),
          makeMapping(200, 128, "left_stick:right")
        ]
      },
      effectiveEquivalence: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_equivalence: [
          {
            output_id: "left_stick:neutral",
            raw_sources: [
              {
                raw_x: 128,
                raw_y: 128
              },
              {
                raw_x: 129,
                raw_y: 128
              }
            ],
            raw_source_count: 2
          },
          {
            output_id: "left_stick:right",
            raw_sources: [
              {
                raw_x: 200,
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
