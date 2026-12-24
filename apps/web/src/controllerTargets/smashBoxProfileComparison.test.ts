import {
  loadIndexedDatasetBundle,
  type IndexedDataset,
  type ParsedDatasetBundle
} from "@senscope/dataset";
import type {
  DirectionKey,
  EffectiveOutput,
  Profile,
  RawCoord,
  RawToEffectiveMap
} from "@senscope/domain";
import { describe, expect, it } from "vitest";
import {
  buildSmashBoxProfileComparison,
  type SmashBoxEvaluationReportRow
} from ".";

describe("buildSmashBoxProfileComparison", () => {
  it("detects an exact raw match", () => {
    const result = buildSmashBoxProfileComparison({
      dataset: createDataset(),
      profile: createProfile([
        {
          directionKey: 6,
          rawCoord: {
            raw_x: 187,
            raw_y: 128
          }
        }
      ]),
      evaluationRows: [
        makeRow({
          combinationId: "tilt1",
          combinationLabel: "Tilt1",
          directionKey: 4,
          rawCoord: {
            raw_x: 187,
            raw_y: 128
          },
          outputId: "left_stick:flipper-left"
        })
      ]
    });

    expect(result.assignments[0]).toMatchObject({
      status: "exact_raw_match",
      statusLabel: "Exact raw match"
    });
    expect(result.summary.exactRawMatches).toBe(1);
    expect(result.summary.matchedEvaluatedRows).toBe(1);
  });

  it("detects the same effective output with a different raw coordinate", () => {
    const result = buildSmashBoxProfileComparison({
      dataset: createDataset(),
      profile: createProfile([
        {
          directionKey: 6,
          rawCoord: {
            raw_x: 10,
            raw_y: 10
          }
        }
      ]),
      evaluationRows: [
        makeRow({
          rawCoord: {
            raw_x: 11,
            raw_y: 10
          },
          outputId: "left_stick:same-effective"
        })
      ]
    });

    expect(result.assignments[0]).toMatchObject({
      status: "same_effective_output",
      statusLabel: "Same effective output"
    });
    expect(result.assignments[0]?.matchedRows[0]).toMatchObject({
      matchKind: "same_effective_output"
    });
    expect(result.summary.sameEffectiveMatches).toBe(1);
  });

  it("detects a missing profile assignment", () => {
    const result = buildSmashBoxProfileComparison({
      dataset: createDataset(),
      profile: createProfile([
        {
          directionKey: 6,
          rawCoord: {
            raw_x: 10,
            raw_y: 10
          }
        }
      ]),
      evaluationRows: [
        makeRow({
          rawCoord: {
            raw_x: 187,
            raw_y: 128
          },
          outputId: "left_stick:flipper-left"
        })
      ]
    });

    expect(result.assignments[0]).toMatchObject({
      status: "missing",
      statusLabel: "Missing from evaluated outputs"
    });
    expect(result.summary.missingAssignments).toBe(1);
  });

  it("marks dataset unavailable when the desired profile output has no lookup", () => {
    const result = buildSmashBoxProfileComparison({
      dataset: createDataset(),
      profile: createProfile([
        {
          directionKey: 6,
          rawCoord: {
            raw_x: 250,
            raw_y: 250
          }
        }
      ]),
      evaluationRows: [
        makeRow({
          rawCoord: {
            raw_x: 187,
            raw_y: 128
          },
          outputId: "left_stick:flipper-left"
        })
      ]
    });

    expect(result.assignments[0]).toMatchObject({
      status: "dataset_unavailable",
      statusLabel: "Manual review"
    });
    expect(result.summary.datasetUnavailableAssignments).toBe(1);
  });

  it("detects extra evaluated rows", () => {
    const result = buildSmashBoxProfileComparison({
      dataset: createDataset(),
      profile: createProfile([
        {
          directionKey: 6,
          rawCoord: {
            raw_x: 187,
            raw_y: 128
          }
        }
      ]),
      evaluationRows: [
        makeRow({
          combinationId: "tilt1",
          rawCoord: {
            raw_x: 187,
            raw_y: 128
          },
          outputId: "left_stick:flipper-left"
        }),
        makeRow({
          combinationId: "x1",
          combinationLabel: "X1",
          rawCoord: {
            raw_x: 69,
            raw_y: 128
          },
          outputId: "left_stick:flipper-right"
        })
      ]
    });

    expect(result.extras).toHaveLength(1);
    expect(result.extras[0]).toMatchObject({
      combinationLabel: "X1",
      status: "extra_evaluated_output"
    });
    expect(result.summary.extraEvaluatedRows).toBe(1);
  });

  it("detects duplicate evaluated raw-coordinate groups", () => {
    const result = buildSmashBoxProfileComparison({
      dataset: createDataset(),
      profile: createProfile([]),
      evaluationRows: [
        makeRow({
          combinationId: "tilt1",
          rawCoord: {
            raw_x: 187,
            raw_y: 128
          },
          outputId: "left_stick:flipper-left"
        }),
        makeRow({
          combinationId: "tilt2",
          combinationLabel: "Tilt2",
          rawCoord: {
            raw_x: 187,
            raw_y: 128
          },
          outputId: "left_stick:flipper-left"
        })
      ]
    });

    expect(result.duplicateRawGroups).toHaveLength(1);
    expect(result.summary.duplicateRawGroups).toBe(1);
    expect(result.extras.map((row) => row.status)).toContain(
      "duplicate_evaluated_raw"
    );
  });

  it("detects duplicate evaluated effective-output groups", () => {
    const result = buildSmashBoxProfileComparison({
      dataset: createDataset(),
      profile: createProfile([]),
      evaluationRows: [
        makeRow({
          combinationId: "x1",
          rawCoord: {
            raw_x: 10,
            raw_y: 10
          },
          outputId: "left_stick:same-effective"
        }),
        makeRow({
          combinationId: "x2",
          combinationLabel: "X2",
          rawCoord: {
            raw_x: 11,
            raw_y: 10
          },
          outputId: "left_stick:same-effective"
        })
      ]
    });

    expect(result.duplicateEffectiveGroups).toHaveLength(1);
    expect(result.summary.duplicateEffectiveGroups).toBe(1);
    expect(result.extras.map((row) => row.status)).toContain(
      "duplicate_evaluated_effective_output"
    );
  });

  it("does not mutate profile or evaluation rows", () => {
    const profile = createProfile([
      {
        directionKey: 6,
        rawCoord: {
          raw_x: 10,
          raw_y: 10
        }
      }
    ]);
    const evaluationRows = [
      makeRow({
        rawCoord: {
          raw_x: 11,
          raw_y: 10
        },
        outputId: "left_stick:same-effective"
      })
    ];
    const profileBefore = structuredClone(profile);
    const rowsBefore = structuredClone(evaluationRows);

    buildSmashBoxProfileComparison({
      dataset: createDataset(),
      profile,
      evaluationRows
    });

    expect(profile).toEqual(profileBefore);
    expect(evaluationRows).toEqual(rowsBefore);
  });
});

function createProfile(
  assignments: readonly {
    directionKey: DirectionKey;
    rawCoord: RawCoord;
  }[]
): Profile {
  return {
    profile_id: "test-profile",
    profile_format_version: 1,
    controller_family: "rectangle",
    dataset_id: "test-left-stick",
    modifiers: [
      {
        modifier_id: "modifier-1",
        label: "Modifier 1",
        outputs_by_direction: Object.fromEntries(
          assignments.map((assignment) => [
            String(assignment.directionKey),
            assignment.rawCoord
          ])
        ),
        symmetry_mode: "NONE"
      }
    ]
  };
}

function makeRow(
  overrides: Partial<SmashBoxEvaluationReportRow> = {}
): SmashBoxEvaluationReportRow {
  const directionKey = overrides.directionKey ?? 6;

  return {
    combinationId: "tilt1",
    combinationLabel: "Tilt1",
    directionKey,
    directionLabel: `${directionKey} - Test direction`,
    rawCoord: {
      raw_x: 187,
      raw_y: 128
    },
    activeBank: "normal",
    xSource: "test",
    ySource: "test",
    scalarMetrics: [],
    notes: [],
    ...overrides
  };
}

function createDataset(): IndexedDataset {
  const outputs = [
    makeOutput("left_stick:flipper-left", -1),
    makeOutput("left_stick:flipper-right", 1),
    makeOutput("left_stick:same-effective", 0)
  ];
  const mappings = [
    makeMapping({ raw_x: 187, raw_y: 128 }, "left_stick:flipper-left"),
    makeMapping({ raw_x: 69, raw_y: 128 }, "left_stick:flipper-right"),
    makeMapping({ raw_x: 10, raw_y: 10 }, "left_stick:same-effective"),
    makeMapping({ raw_x: 11, raw_y: 10 }, "left_stick:same-effective")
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
        derived_metric_count: 0,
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
      effective_equivalence: outputs.map((output) => {
        const rawSources = mappings
          .filter((mapping) => mapping.output_id === output.output_id)
          .map((mapping) => ({
            raw_x: mapping.raw_x,
            raw_y: mapping.raw_y
          }));

        return {
          output_id: output.output_id,
          raw_sources: rawSources,
          raw_source_count: rawSources.length
        };
      })
    },
    derivedMetrics: {
      dataset_id: "test-left-stick",
      input_source: "LEFT_STICK",
      metrics: [],
      workbook_magnitude_verification: {
        row_count: mappings.length,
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

function makeOutput(outputId: string, effectiveX: number): EffectiveOutput {
  return {
    output_id: outputId,
    input_source: "LEFT_STICK",
    effective_x: effectiveX,
    effective_y: 0,
    angle_value: 0,
    radius_value: 0,
    angle_source: "mapped",
    radius_source: "mapped",
    uniqueness: "non_unique"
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
