import { describe, expect, it } from "vitest";
import { loadIndexedDatasetBundle, type IndexedDataset } from "@senscope/dataset";
import { profileSchema } from "@senscope/domain";
import { createIndexedDataset, createParsedDatasetBundle } from "../test/datasetFixtures";
import {
  buildDirectionPairViewModel,
  buildModifierListViewModel,
  buildModifierEditorViewModel,
  buildProfileViewModel,
  clearProfileAssignment,
  clearProfileModifierAssignments,
  copyProfileAssignmentToPairedDirection,
  createDefaultProfile,
  createProfileModifier,
  deleteProfileModifier,
  directionGridRows,
  duplicateProfileModifier,
  ensureActiveModifierId,
  exportProfileJson,
  getEditableModifier,
  getModifierRawCoord,
  getHorizontalMirrorPair,
  hasProfileAssignment,
  importProfileJson,
  mirrorProfileAssignmentToPairedDirection,
  parseManualRawAssignment,
  profileDownloadFilename,
  removeProfileAssignment,
  replaceProfileAssignment,
  renameProfileModifier,
  swapPairedProfileAssignments,
  upsertProfileAssignment
} from ".";

describe("profile state helpers", () => {
  it("creates a default neutral profile for the loaded dataset", () => {
    expect(createDefaultProfile("test-left-stick")).toMatchObject({
      profile_id: "senscope-profile-test-left-stick",
      profile_format_version: 1,
      controller_family: "rectangle",
      dataset_id: "test-left-stick",
      modifiers: [
        {
          modifier_id: "modifier-1",
          label: "Modifier 1",
          outputs_by_direction: {},
          symmetry_mode: "NONE"
        }
      ]
    });
  });

  it("creates deterministic unique modifiers with parseable profiles", () => {
    const profile = createDefaultProfile("test-left-stick");
    const first = createProfileModifier(profile);

    expect(first).toMatchObject({
      status: "success",
      activeModifierId: "modifier-2"
    });

    if (first.status !== "success") {
      throw new Error("expected create success");
    }

    const second = createProfileModifier(first.profile, {
      label: "Modifier 2"
    });

    expect(second).toMatchObject({
      status: "success",
      activeModifierId: "modifier-3"
    });

    if (second.status !== "success") {
      throw new Error("expected second create success");
    }

    expect(second.profile.modifiers.map((modifier) => modifier.modifier_id)).toEqual([
      "modifier-1",
      "modifier-2",
      "modifier-3"
    ]);
    expect(second.profile.modifiers.map((modifier) => modifier.label)).toEqual([
      "Modifier 1",
      "Modifier 2",
      "Modifier 2 2"
    ]);
    expect(profileSchema.parse(second.profile)).toEqual(second.profile);
  });

  it("renames modifiers without changing ids or assignments and rejects empty labels", () => {
    const profile = upsertProfileAssignment(createDefaultProfile("test-left-stick"), {
      directionKey: 6,
      rawCoord: {
        raw_x: 1,
        raw_y: 2
      }
    });
    const renamed = renameProfileModifier(profile, "modifier-1", "  Tilt Mod  ");
    const rejected = renameProfileModifier(profile, "modifier-1", "   ");

    expect(rejected).toEqual({
      status: "unavailable",
      message: "Modifier name cannot be empty."
    });

    if (renamed.status !== "success") {
      throw new Error("expected rename success");
    }

    expect(renamed.profile.modifiers[0]).toMatchObject({
      modifier_id: "modifier-1",
      label: "Tilt Mod",
      outputs_by_direction: {
        "6": {
          raw_x: 1,
          raw_y: 2
        }
      }
    });
    expect(profileSchema.parse(renamed.profile)).toEqual(renamed.profile);
  });

  it("duplicates modifiers with assignments, symmetry mode, notes, unique id, and label", () => {
    const profile = {
      ...upsertProfileAssignment(createDefaultProfile("test-left-stick"), {
        directionKey: 4,
        rawCoord: {
          raw_x: 10,
          raw_y: 20
        }
      }),
      modifiers: [
        {
          modifier_id: "modifier-1",
          label: "Angles",
          outputs_by_direction: {
            "4": {
              raw_x: 10,
              raw_y: 20
            }
          },
          symmetry_mode: "MIRROR_HORIZONTAL" as const,
          notes: ["source note"]
        }
      ]
    };
    const duplicated = duplicateProfileModifier(profile, "modifier-1");

    expect(duplicated).toMatchObject({
      status: "success",
      activeModifierId: "modifier-2"
    });

    if (duplicated.status !== "success") {
      throw new Error("expected duplicate success");
    }

    expect(duplicated.profile.modifiers[1]).toEqual({
      modifier_id: "modifier-2",
      label: "Angles copy",
      outputs_by_direction: {
        "4": {
          raw_x: 10,
          raw_y: 20
        }
      },
      symmetry_mode: "MIRROR_HORIZONTAL",
      notes: ["source note"]
    });
    expect(profileSchema.parse(duplicated.profile)).toEqual(duplicated.profile);
  });

  it("deletes selected modifiers safely and keeps deterministic active fallback", () => {
    const profile = createDefaultProfile("test-left-stick");
    const second = createProfileModifier(profile);

    if (second.status !== "success") {
      throw new Error("expected create success");
    }

    const third = createProfileModifier(second.profile);

    if (third.status !== "success") {
      throw new Error("expected create success");
    }

    const deletedMiddle = deleteProfileModifier(third.profile, "modifier-2");

    expect(deletedMiddle).toMatchObject({
      status: "success",
      activeModifierId: "modifier-3"
    });

    if (deletedMiddle.status !== "success") {
      throw new Error("expected delete success");
    }

    expect(deletedMiddle.profile.modifiers.map((modifier) => modifier.modifier_id)).toEqual([
      "modifier-1",
      "modifier-3"
    ]);
    expect(deleteProfileModifier(profile, "modifier-1")).toEqual({
      status: "unavailable",
      message: "The last modifier cannot be deleted."
    });
    expect(profileSchema.parse(deletedMiddle.profile)).toEqual(
      deletedMiddle.profile
    );
  });

  it("builds imported multi-modifier list view and assignment lookups", () => {
    const dataset = createIndexedDataset();
    const profile = {
      ...createDefaultProfile(dataset.datasetId),
      modifiers: [
        {
          modifier_id: "modifier-1",
          label: "Modifier 1",
          outputs_by_direction: {
            "6": {
              raw_x: 0,
              raw_y: 0
            }
          },
          symmetry_mode: "NONE" as const
        },
        {
          modifier_id: "modifier-2",
          label: "Modifier 2",
          outputs_by_direction: {
            "8": {
              raw_x: 0,
              raw_y: 0
            }
          },
          symmetry_mode: "NONE" as const
        }
      ]
    };
    const viewModel = buildModifierListViewModel(profile, dataset, "modifier-2");

    expect(viewModel.modifiers).toEqual([
      {
        modifierId: "modifier-1",
        label: "Modifier 1",
        active: false,
        assignmentCount: 1,
        assignmentSummary: "1/9 assigned",
        detail: "modifier-1"
      },
      {
        modifierId: "modifier-2",
        label: "Modifier 2",
        active: true,
        assignmentCount: 1,
        assignmentSummary: "1/9 assigned",
        detail: "modifier-2"
      }
    ]);
    expect(ensureActiveModifierId(profile, "missing")).toBe("modifier-1");
    expect(getEditableModifier(profile, "modifier-2").label).toBe("Modifier 2");
    expect(getModifierRawCoord(profile, "modifier-2", 8)).toEqual({
      raw_x: 0,
      raw_y: 0
    });
    expect(hasProfileAssignment(profile, "modifier-1", 8)).toBe(false);
    expect(profileSchema.parse(profile)).toEqual(profile);
  });

  it("upserts an assignment by modifier and direction", () => {
    const profile = createDefaultProfile("test-left-stick");
    const first = upsertProfileAssignment(profile, {
      directionKey: 6,
      rawCoord: {
        raw_x: 0,
        raw_y: 0
      }
    });
    const second = upsertProfileAssignment(first, {
      directionKey: 6,
      rawCoord: {
        raw_x: 1,
        raw_y: 2
      }
    });

    expect(second.modifiers[0]?.outputs_by_direction).toEqual({
      "6": {
        raw_x: 1,
        raw_y: 2
      }
    });
  });

  it("clears an assignment without removing other directions", () => {
    const profile = upsertProfileAssignment(
      upsertProfileAssignment(createDefaultProfile("test-left-stick"), {
        directionKey: 5,
        rawCoord: {
          raw_x: 128,
          raw_y: 128
        }
      }),
      {
        directionKey: 6,
        rawCoord: {
          raw_x: 1,
          raw_y: 2
        }
      }
    );
    const cleared = clearProfileAssignment(profile, {
      directionKey: 5
    });

    expect(cleared.modifiers[0]?.outputs_by_direction).toEqual({
      "6": {
        raw_x: 1,
        raw_y: 2
      }
    });
  });

  it("removes one assignment by modifier and direction only", () => {
    const profile = upsertProfileAssignment(
      upsertProfileAssignment(createDefaultProfile("test-left-stick"), {
        modifierId: "modifier-1",
        directionKey: 5,
        rawCoord: {
          raw_x: 128,
          raw_y: 128
        }
      }),
      {
        modifierId: "modifier-1",
        directionKey: 6,
        rawCoord: {
          raw_x: 1,
          raw_y: 2
        }
      }
    );
    const removed = removeProfileAssignment(profile, {
      modifierId: "modifier-1",
      directionKey: 5
    });

    expect(removed.modifiers[0]?.outputs_by_direction).toEqual({
      "6": {
        raw_x: 1,
        raw_y: 2
      }
    });
    expect(profileSchema.parse(removed)).toEqual(removed);
  });

  it("replaces one assignment and preserves profile and modifier identity", () => {
    const profile = upsertProfileAssignment(createDefaultProfile("test-left-stick"), {
      modifierId: "modifier-1",
      directionKey: 6,
      rawCoord: {
        raw_x: 0,
        raw_y: 0
      }
    });
    const replaced = replaceProfileAssignment(profile, {
      modifierId: "modifier-1",
      directionKey: 6,
      rawCoord: {
        raw_x: 12,
        raw_y: 34
      }
    });

    expect(replaced.profile_id).toBe(profile.profile_id);
    expect(replaced.modifiers.map((modifier) => modifier.modifier_id)).toEqual([
      "modifier-1"
    ]);
    expect(replaced.modifiers[0]?.outputs_by_direction["6"]).toEqual({
      raw_x: 12,
      raw_y: 34
    });
    expect(profileSchema.parse(replaced)).toEqual(replaced);
  });

  it("clears assignments for one modifier without affecting others", () => {
    const baseProfile = {
      ...createDefaultProfile("test-left-stick"),
      modifiers: [
        {
          modifier_id: "modifier-1",
          label: "Modifier 1",
          outputs_by_direction: {
            "5": {
              raw_x: 128,
              raw_y: 128
            },
            "6": {
              raw_x: 1,
              raw_y: 2
            }
          },
          symmetry_mode: "NONE" as const
        },
        {
          modifier_id: "modifier-2",
          label: "Modifier 2",
          outputs_by_direction: {
            "5": {
              raw_x: 9,
              raw_y: 9
            }
          },
          symmetry_mode: "NONE" as const
        }
      ]
    };
    const cleared = clearProfileModifierAssignments(baseProfile, "modifier-1");

    expect(cleared.modifiers[0]?.outputs_by_direction).toEqual({});
    expect(cleared.modifiers[1]?.outputs_by_direction).toEqual({
      "5": {
        raw_x: 9,
        raw_y: 9
      }
    });
    expect(profileSchema.parse(cleared)).toEqual(cleared);
  });

  it("validates manual raw assignments", () => {
    expect(parseManualRawAssignment({ rawX: "128", rawY: "200" })).toEqual({
      status: "success",
      rawCoord: {
        raw_x: 128,
        raw_y: 200
      }
    });
    expect(parseManualRawAssignment({ rawX: "1.5", rawY: "" })).toEqual({
      status: "error",
      message:
        "Raw X must be a whole number from 0 to 255. Raw Y is required."
    });
  });

  it("exports and imports stable profile JSON", () => {
    const profile = upsertProfileAssignment(createDefaultProfile("test-left-stick"), {
      directionKey: 1,
      rawCoord: {
        raw_x: 0,
        raw_y: 0
      }
    });
    const json = exportProfileJson(profile);
    const imported = importProfileJson(json);

    expect(json).toContain('"profile_format_version": 1');
    expect(json).not.toContain("workflow_mode");
    expect(json).not.toContain("effective_x");
    expect(json).not.toContain("semantic");
    expect(json.endsWith("\n")).toBe(true);
    expect(imported).toEqual({
      status: "success",
      profile
    });
  });

  it("reports invalid profile imports", () => {
    const invalidJson = importProfileJson("{not json");
    expect(invalidJson).toMatchObject({
      status: "error"
    });
    if (invalidJson.status !== "error") {
      throw new Error("expected invalid JSON import failure");
    }
    expect(invalidJson.message).toContain("Profile import failed:");

    const missingFields = importProfileJson(
      JSON.stringify({ profile_id: "missing-fields" })
    );
    expect(missingFields).toMatchObject({
      status: "error"
    });
    if (missingFields.status !== "error") {
      throw new Error("expected missing-fields import failure");
    }
    expect(missingFields.message).toContain("profile_format_version");
    expect(missingFields.message).toContain("modifiers");

    const appStateWrapper = importProfileJson(
      JSON.stringify({
        version: 1,
        dataset_id: "test-left-stick",
        profile: {
          profile_id: "saved-profile"
        }
      })
    );
    expect(appStateWrapper).toMatchObject({
      status: "error"
    });
    if (appStateWrapper.status !== "error") {
      throw new Error("expected app-state wrapper import failure");
    }
    expect(appStateWrapper.message).toContain(
      "expected app-owned neutral Profile JSON, not restored app-local workspace state"
    );

    const invalidBounds = importProfileJson(
      JSON.stringify({
        profile_id: "invalid-raw-bounds",
        profile_format_version: 1,
        controller_family: "rectangle",
        dataset_id: "test-left-stick",
        modifiers: [
          {
            modifier_id: "modifier-1",
            label: "Modifier 1",
            outputs_by_direction: {
              "5": {
                raw_x: 0,
                raw_y: 256
              }
            },
            symmetry_mode: "NONE"
          }
        ]
      })
    );

    expect(invalidBounds).toMatchObject({
      status: "error"
    });
    if (invalidBounds.status !== "error") {
      throw new Error("expected import failure");
    }
    expect(invalidBounds.message).toContain(
      "modifiers.0.outputs_by_direction.5.raw_y"
    );
    expect(invalidBounds.message).toContain("less than or equal to 255");
  });

  it("builds assignment display values from the loaded dataset", () => {
    const dataset = createIndexedDataset();
    const profile = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      directionKey: 1,
      rawCoord: {
        raw_x: 0,
        raw_y: 0
      }
    });
    const viewModel = buildProfileViewModel(profile, dataset);

    expect(viewModel.compatibility.status).toBe("compatible");
    expect(viewModel.assignmentCount).toBe(1);
    expect(viewModel.assignments[0]).toMatchObject({
      directionKey: "1",
      outputId: "left_stick:test",
      effectiveXY: "(-91, -91)",
      angle: "-135",
      radius: "120"
    });
  });

  it("builds all nine modifier editor cells including editable neutral", () => {
    const dataset = createIndexedDataset();
    const profile = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      directionKey: 5,
      rawCoord: {
        raw_x: 0,
        raw_y: 0
      }
    });
    const viewModel = buildModifierEditorViewModel(profile, dataset);

    expect(viewModel.cells.map((cell) => cell.directionKey)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9
    ]);
    expect(viewModel.cells.find((cell) => cell.directionKey === 5)).toMatchObject({
      label: "Neutral",
      assigned: true,
      rawCoordLabel: "(0, 0)",
      outputId: "left_stick:test",
      effectiveXY: "(-91, -91)"
    });
    expect(viewModel.cells.find((cell) => cell.directionKey === 6)).toMatchObject({
      assigned: false,
      summary: "Unassigned"
    });
  });

  it("keeps the current 9-way direction table row order and labels", () => {
    const dataset = createIndexedDataset();
    const viewModel = buildModifierEditorViewModel(
      createDefaultProfile(dataset.datasetId),
      dataset
    );
    const labelsByDirection = new Map(
      viewModel.cells.map((cell) => [String(cell.directionKey), cell.label])
    );

    expect(directionGridRows.map((row) => row.join(","))).toEqual([
      "7,8,9",
      "4,5,6",
      "1,2,3"
    ]);
    expect(
      directionGridRows.map((row) =>
        row.map((directionKey) => labelsByDirection.get(String(directionKey)))
      )
    ).toEqual([
      ["Up-left", "Up", "Up-right"],
      ["Left", "Neutral", "Right"],
      ["Down-left", "Down", "Down-right"]
    ]);
  });

  it("defines horizontal mirror pairs and excludes neutral", () => {
    expect(getHorizontalMirrorPair(6)).toBe(4);
    expect(getHorizontalMirrorPair(4)).toBe(6);
    expect(getHorizontalMirrorPair(9)).toBe(7);
    expect(getHorizontalMirrorPair(7)).toBe(9);
    expect(getHorizontalMirrorPair(3)).toBe(1);
    expect(getHorizontalMirrorPair(1)).toBe(3);
    expect(getHorizontalMirrorPair(5)).toBeUndefined();
  });

  it("builds selected direction pair availability", () => {
    const dataset = createMirrorDataset();
    const profile = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      directionKey: 6,
      rawCoord: {
        raw_x: 200,
        raw_y: 128
      }
    });
    const pair = buildDirectionPairViewModel({
      dataset,
      directionKey: 6,
      profile
    });

    expect(pair).toMatchObject({
      pairedDirectionKey: 4,
      pairedLabel: "4 - Left",
      sourceAssigned: true,
      pairedAssigned: false,
      copyAvailable: true,
      mirrorAvailable: true,
      swapAvailable: true,
      mirrorPreviewRawCoord: {
        raw_x: 40,
        raw_y: 128
      }
    });

    expect(
      buildDirectionPairViewModel({
        dataset,
        directionKey: 5,
        profile
      })
    ).toMatchObject({
      pairedDirectionKey: undefined,
      copyAvailable: false,
      mirrorAvailable: false,
      swapAvailable: false,
      mirrorUnavailableReason: "Neutral has no mirrored pair."
    });
  });

  it("copies and swaps paired assignments with raw storage truth", () => {
    const profile = upsertProfileAssignment(createDefaultProfile("test-left-stick"), {
      directionKey: 6,
      rawCoord: {
        raw_x: 200,
        raw_y: 128
      }
    });
    const copied = copyProfileAssignmentToPairedDirection(profile, 6);

    expect(copied).toMatchObject({
      status: "success",
      destinationDirectionKey: 4
    });

    if (copied.status !== "success") {
      throw new Error("expected copy success");
    }

    expect(copied.profile.modifiers[0]?.outputs_by_direction).toMatchObject({
      "4": {
        raw_x: 200,
        raw_y: 128
      },
      "6": {
        raw_x: 200,
        raw_y: 128
      }
    });

    const replacedLeft = upsertProfileAssignment(copied.profile, {
      directionKey: 4,
      rawCoord: {
        raw_x: 40,
        raw_y: 128
      }
    });
    const swapped = swapPairedProfileAssignments(replacedLeft, 6);

    expect(swapped).toMatchObject({
      status: "success",
      destinationDirectionKey: 6
    });

    if (swapped.status !== "success") {
      throw new Error("expected swap success");
    }

    expect(swapped.profile.modifiers[0]?.outputs_by_direction).toMatchObject({
      "4": {
        raw_x: 200,
        raw_y: 128
      },
      "6": {
        raw_x: 40,
        raw_y: 128
      }
    });
  });

  it("mirrors assignments through dataset-derived effective output symmetry", () => {
    const dataset = createMirrorDataset();
    const profile = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      directionKey: 6,
      rawCoord: {
        raw_x: 200,
        raw_y: 128
      }
    });
    const mirrored = mirrorProfileAssignmentToPairedDirection(profile, dataset, 6);

    expect(mirrored).toMatchObject({
      status: "success",
      destinationDirectionKey: 4,
      rawCoord: {
        raw_x: 40,
        raw_y: 128
      }
    });

    if (mirrored.status !== "success") {
      throw new Error("expected mirror success");
    }

    expect(mirrored.profile.modifiers[0]?.outputs_by_direction["4"]).toEqual({
      raw_x: 40,
      raw_y: 128
    });
  });

  it("keeps mirror unavailable for dataset mismatch and missing mirror output", () => {
    const dataset = createMirrorDataset();
    const mismatchProfile = upsertProfileAssignment(
      createDefaultProfile("other-dataset"),
      {
        directionKey: 6,
        rawCoord: {
          raw_x: 200,
          raw_y: 128
        }
      }
    );

    expect(
      mirrorProfileAssignmentToPairedDirection(mismatchProfile, dataset, 6)
    ).toEqual({
      status: "unavailable",
      message: "Load a matching dataset before mirroring."
    });

    const noMirrorDataset = createIndexedDataset();
    const noMirrorProfile = upsertProfileAssignment(
      createDefaultProfile(noMirrorDataset.datasetId),
      {
        directionKey: 6,
        rawCoord: {
          raw_x: 0,
          raw_y: 0
        }
      }
    );

    expect(
      mirrorProfileAssignmentToPairedDirection(noMirrorProfile, noMirrorDataset, 6)
    ).toMatchObject({
      status: "unavailable",
      message: "No exact dataset mirror for effective (91, -91)."
    });
  });

  it("keeps raw editor assignments visible when dataset does not match", () => {
    const dataset = createIndexedDataset();
    const profile = upsertProfileAssignment(createDefaultProfile("other-dataset"), {
      directionKey: 9,
      rawCoord: {
        raw_x: 0,
        raw_y: 0
      }
    });
    const viewModel = buildModifierEditorViewModel(profile, dataset);

    expect(viewModel.compatibility.status).toBe("dataset_mismatch");
    expect(viewModel.cells.find((cell) => cell.directionKey === 9)).toMatchObject({
      assigned: true,
      rawCoordLabel: "(0, 0)",
      outputId: "Unavailable",
      effectiveXY: "Unavailable"
    });
  });

  it("keeps raw assignments visible when the dataset does not match", () => {
    const dataset = createIndexedDataset();
    const profile = upsertProfileAssignment(createDefaultProfile("other-dataset"), {
      directionKey: 8,
      rawCoord: {
        raw_x: 0,
        raw_y: 0
      }
    });
    const viewModel = buildProfileViewModel(profile, dataset);

    expect(viewModel.compatibility.status).toBe("dataset_mismatch");
    expect(viewModel.assignments[0]).toMatchObject({
      directionKey: "8",
      outputId: "Unavailable",
      effectiveXY: "Unavailable"
    });
  });

  it("builds a safe profile download filename", () => {
    expect(
      profileDownloadFilename({
        ...createDefaultProfile("test-left-stick"),
        profile_id: "My Profile: test"
      })
    ).toBe("My-Profile-test.json");
  });
});

function createMirrorDataset(): IndexedDataset {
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
          {
            output_id: "left_stick:right",
            input_source: "LEFT_STICK",
            effective_x: 90,
            effective_y: 0,
            angle_value: 0,
            radius_value: 90,
            angle_source: "mapped",
            radius_source: "mapped",
            uniqueness: "unique"
          },
          {
            output_id: "left_stick:left",
            input_source: "LEFT_STICK",
            effective_x: -90,
            effective_y: 0,
            angle_value: 180,
            radius_value: 90,
            angle_source: "mapped",
            radius_source: "mapped",
            uniqueness: "non_unique"
          }
        ]
      },
      rawToEffective: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        raw_to_effective: [
          {
            input_source: "LEFT_STICK",
            raw_x: 200,
            raw_y: 128,
            output_id: "left_stick:right"
          },
          {
            input_source: "LEFT_STICK",
            raw_x: 41,
            raw_y: 128,
            output_id: "left_stick:left"
          },
          {
            input_source: "LEFT_STICK",
            raw_x: 40,
            raw_y: 128,
            output_id: "left_stick:left"
          }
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
              }
            ],
            raw_source_count: 1
          },
          {
            output_id: "left_stick:left",
            raw_sources: [
              {
                raw_x: 41,
                raw_y: 128
              },
              {
                raw_x: 40,
                raw_y: 128
              }
            ],
            raw_source_count: 2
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
