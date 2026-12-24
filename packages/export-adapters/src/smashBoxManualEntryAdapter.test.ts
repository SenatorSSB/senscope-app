import {
  loadIndexedDatasetBundle,
  type ParsedDatasetBundle
} from "@senscope/dataset";
import type {
  EffectiveOutput,
  Profile,
  RawCoord,
  RawToEffectiveMap
} from "@senscope/domain";
import { describe, expect, it, vi } from "vitest";
import {
  assessSmashBoxManualEntry,
  buildSmashBoxManualEntryArtifact,
  neutralJsonExportAdapter,
  smashBoxManualEntryAdapter,
  smashBoxManualEntryFilename
} from "./index.js";
import type { ExportAdapterContext } from "./types.js";

const testProfile: Profile = {
  profile_id: "smash-box-test-profile",
  profile_format_version: 1,
  controller_family: "rectangle",
  dataset_id: "test-left-stick",
  modifiers: [
    {
      modifier_id: "modifier-1",
      label: "Main modifier",
      outputs_by_direction: {
        "5": {
          raw_x: 130,
          raw_y: 128
        },
        "6": {
          raw_x: 200,
          raw_y: 128
        },
        "8": {
          raw_x: 128,
          raw_y: 200
        }
      },
      symmetry_mode: "NONE"
    }
  ]
};

describe("smashBoxManualEntryAdapter", () => {
  it("preserves the matching-dataset guide and report byte baseline", () => {
    const context = createContext(testProfile);
    const lookup = vi.spyOn(context.dataset, "getOutputIdForRawCoord");
    expect(smashBoxManualEntryAdapter.preview(context)).toMatchSnapshot();
    expect(smashBoxManualEntryAdapter.assess(context)).toMatchSnapshot();
    expect(lookup.mock.calls).toEqual([
      [{ raw_x: 130, raw_y: 128 }],
      [{ raw_x: 200, raw_y: 128 }],
      [{ raw_x: 128, raw_y: 200 }],
      [{ raw_x: 130, raw_y: 128 }],
      [{ raw_x: 200, raw_y: 128 }],
      [{ raw_x: 128, raw_y: 200 }]
    ]);
  });

  it("withholds foreign-dataset facts without calling any dataset method", () => {
    const profile = createAsymmetricProfile("foreign-dataset");
    const context = createContext(profile);
    const forbiddenLookup = vi.fn(() => { throw new Error("Foreign dataset queried"); });
    context.dataset = new Proxy(context.dataset, {
      get(target, property, receiver) {
        const value: unknown = Reflect.get(target, property, receiver);
        return typeof value === "function" ? forbiddenLookup : value;
      }
    });
    const before = structuredClone(profile);
    const neutralBefore = neutralJsonExportAdapter.preview(context);
    const report = smashBoxManualEntryAdapter.assess(context);
    const [artifact] = smashBoxManualEntryAdapter.preview(context);

    expect(forbiddenLookup).not.toHaveBeenCalled();
    expect(report.supportedCapabilities).not.toContain("dataset_effective_preview");
    expect(report.unsupportedCapabilities).toEqual(["dataset_effective_preview"]);
    expect(report.diagnostics).toContainEqual(expect.objectContaining({
      code: "dataset_mismatch", category: "dataset_compatibility", severity: "warning",
      message: "Profile dataset foreign-dataset does not match loaded dataset test-left-stick. Raw coordinates are preserved; effective/game output details are unavailable."
    }));
    expect(report.diagnostics.some((item) => item.code === "dataset_lookup_missing")).toBe(false);
    expect(artifact!.content).toContain("Profile dataset: foreign-dataset\nLoaded dataset: test-left-stick");
    expectRawOnlyRows(artifact!.content, profile);
    expect(report.diagnostics).toContainEqual(expect.objectContaining({
      code: "non_center_neutral_requires_manual_validation", directionKey: 5,
      rawCoord: profile.modifiers[0]!.outputs_by_direction["5"]
    }));
    expect(profile).toEqual(before);
    expect(neutralJsonExportAdapter.preview(context)).toEqual(neutralBefore);
    expect(JSON.parse(neutralBefore[0]!.content)).toEqual(before);
  });

  it("reports a missing runtime dataset through the manual-only context", () => {
    const profile = createAsymmetricProfile("profile-dataset");
    const before = structuredClone(profile);
    const report = assessSmashBoxManualEntry({ profile });
    const artifact = buildSmashBoxManualEntryArtifact({ profile });

    expect(report.diagnostics).toContainEqual(expect.objectContaining({
      code: "dataset_missing", category: "dataset_compatibility", severity: "warning",
      message: "No dataset is loaded for Profile dataset profile-dataset. Raw coordinates are preserved; effective/game output details are unavailable."
    }));
    expect(report.diagnostics.some((item) => item.code === "dataset_mismatch" || item.code === "dataset_lookup_missing")).toBe(false);
    expect(report.unsupportedCapabilities).toEqual(["dataset_effective_preview"]);
    expect(artifact.content).toContain("Profile dataset: profile-dataset\nLoaded dataset: Unavailable");
    expectRawOnlyRows(artifact.content, profile);
    expect(profile).toEqual(before);
  });

  it("still rejects a Profile whose dataset identity is missing", () => {
    const malformed = structuredClone(testProfile);
    Reflect.deleteProperty(malformed, "dataset_id");
    expect(() => assessSmashBoxManualEntry({ profile: malformed })).toThrow();
    expect(() => buildSmashBoxManualEntryArtifact({ profile: malformed })).toThrow();
  });

  it("is exported from the package index", () => {
    expect(smashBoxManualEntryAdapter.id).toBe("smash-box-manual-entry");
    expect(smashBoxManualEntryAdapter.description).toBe(
      "Generates human-readable Smash Box Designer guidance only. Not an importable Smash Box file and does not write to a controller or firmware target."
    );
    expect(smashBoxManualEntryFilename(testProfile)).toBe(
      "smash-box-test-profile.smash-box-manual-entry.md"
    );
  });

  it("assesses deterministically", () => {
    const context = createContext(testProfile);

    expect(smashBoxManualEntryAdapter.assess(context)).toEqual(
      smashBoxManualEntryAdapter.assess(context)
    );
  });

  it("does not mutate the profile when building a preview", () => {
    const context = createContext(testProfile);
    const before = structuredClone(context.profile);

    smashBoxManualEntryAdapter.preview(context);

    expect(context.profile).toEqual(before);
  });

  it("emits one Markdown artifact", () => {
    const artifacts = smashBoxManualEntryAdapter.preview(createContext(testProfile));

    expect(artifacts).toHaveLength(1);
    expect(artifacts[0]).toMatchObject({
      artifactId: "smash-box-manual-entry-guide",
      label: "Smash Box manual-entry guide",
      mimeType: "text/markdown",
      filename: "smash-box-test-profile.smash-box-manual-entry.md"
    });
  });

  it("states the closed-source encrypted-file non-goal", () => {
    const [artifact] = smashBoxManualEntryAdapter.preview(createContext(testProfile));

    expect(artifact!.content).toContain(
      "This guide does not generate a Smash Box Designer import file."
    );
    expect(artifact!.content).toContain("Smash Box Designer is closed source");
    expect(artifact!.content).toContain("export files are encrypted");
  });

  it("states manual entry and the missing realization solver", () => {
    const [artifact] = smashBoxManualEntryAdapter.preview(createContext(testProfile));

    expect(artifact!.content).toContain("Manual realization required");
    expect(artifact!.content).toContain("Realization solver not implemented");
    expect(artifact!.content).toContain(
      "Automatic realization of Designer fields is not implemented in P3-A4"
    );
  });

  it("includes desired output rows for assigned directions", () => {
    const [artifact] = smashBoxManualEntryAdapter.preview(createContext(testProfile));

    expect(artifact!.content).toContain("## Desired output table");
    expect(artifact!.content).toContain(
      "| Main modifier | 6 - Right | 200 | 128 | left_stick:right | 90 | 0 | 0 | 90 |"
    );
    expect(artifact!.content).toContain(
      "| Main modifier | 8 - Up | 128 | 200 | left_stick:up | 0 | 90 | 90 | 90 |"
    );
  });

  it("uses dataset lookup values when available", () => {
    const [artifact] = smashBoxManualEntryAdapter.preview(createContext(testProfile));

    expect(artifact!.content).toContain("left_stick:right");
    expect(artifact!.content).toContain("effective (90, 0)");
    expect(artifact!.content).toContain("capped_l2_output_magnitude=90");
  });

  it("emits non-center neutral diagnostics for direction 5 assignments", () => {
    const report = smashBoxManualEntryAdapter.assess(createContext(testProfile));
    const diagnostic = report.diagnostics.find(
      (item) => item.code === "non_center_neutral_requires_manual_validation"
    );

    expect(diagnostic).toMatchObject({
      category: "target_constraint",
      severity: "warning",
      modifierId: "modifier-1",
      directionKey: 5,
      rawCoord: {
        raw_x: 130,
        raw_y: 128
      }
    });
  });

  it("emits missing lookup diagnostics while preserving raw rows", () => {
    const profile: Profile = {
      ...testProfile,
      modifiers: [
        {
          modifier_id: "modifier-1",
          label: "Main modifier",
          outputs_by_direction: {
            "6": {
              raw_x: 255,
              raw_y: 255
            }
          },
          symmetry_mode: "NONE"
        }
      ]
    };
    const context = createContext(profile);
    const report = smashBoxManualEntryAdapter.assess(context);
    const [artifact] = smashBoxManualEntryAdapter.preview(context);

    expect(report.diagnostics).toContainEqual(
      expect.objectContaining({
        code: "dataset_lookup_missing",
        category: "dataset_compatibility",
        severity: "warning",
        rawCoord: {
          raw_x: 255,
          raw_y: 255
        }
      })
    );
    expect(artifact!.content).toContain(
      "| Main modifier | 6 - Right | 255 | 255 | Unavailable |"
    );
  });

  it("emits profile_empty and manual entry diagnostics for an empty profile", () => {
    const emptyProfile: Profile = {
      ...testProfile,
      profile_id: "empty-profile",
      modifiers: [
        {
          modifier_id: "modifier-1",
          label: "Main modifier",
          outputs_by_direction: {},
          symmetry_mode: "NONE"
        }
      ]
    };
    const context = createContext(emptyProfile);
    const report = smashBoxManualEntryAdapter.assess(context);
    const [artifact] = smashBoxManualEntryAdapter.preview(context);

    expect(report.readiness).toBe("ready_with_warnings");
    expect(report.diagnostics.map((diagnostic) => diagnostic.code)).toEqual(
      expect.arrayContaining(["profile_empty", "manual_entry_required"])
    );
    expect(artifact!.content).toContain(
      "No assigned directions were found in this profile."
    );
  });

  it("keeps adapter diagnostics out of the Profile JSON", () => {
    const context = createContext(testProfile);

    smashBoxManualEntryAdapter.assess(context);
    smashBoxManualEntryAdapter.preview(context);

    const profileJson = JSON.stringify(context.profile);
    expect(profileJson).not.toContain("manual_entry_required");
    expect(profileJson).not.toContain("target_realization_not_attempted");
    expect(profileJson).not.toContain("diagnostics");
  });
});

function createAsymmetricProfile(datasetId: string): Profile {
  return {
    ...testProfile,
    dataset_id: datasetId,
    modifiers: [{
      ...testProfile.modifiers[0]!,
      outputs_by_direction: {
        "1": { raw_x: 30, raw_y: 41 }, "2": { raw_x: 117, raw_y: 8 },
        "3": { raw_x: 211, raw_y: 66 }, "4": { raw_x: 19, raw_y: 140 },
        "5": { raw_x: 90, raw_y: 150 }, "6": { raw_x: 200, raw_y: 128 },
        "7": { raw_x: 71, raw_y: 215 }, "8": { raw_x: 128, raw_y: 200 },
        "9": { raw_x: 243, raw_y: 251 }
      }
    }]
  };
}

function expectRawOnlyRows(content: string, profile: Profile): void {
  const rows = content.split("\n").filter((line) => line.startsWith("| Main modifier |"));
  expect(rows).toHaveLength(9);
  for (const [index, row] of rows.entries()) {
    const cells = row.split("|").map((cell) => cell.trim());
    const direction = String(index + 1) as keyof Profile["modifiers"][number]["outputs_by_direction"];
    const raw = profile.modifiers[0]!.outputs_by_direction[direction]!;
    expect(cells[2]).toMatch(new RegExp(`^${direction} - `));
    expect(cells.slice(3, 5)).toEqual([String(raw.raw_x), String(raw.raw_y)]);
    expect(cells.slice(5, 10)).toEqual(Array(5).fill("Unavailable"));
  }
  expect(content.match(/scalar metrics unavailable/g)).toHaveLength(9);
  expect(content).not.toContain("left_stick:");
  expect(content).not.toContain("capped_l2_output_magnitude=");
  expect(content).toContain("This guide does not generate a Smash Box Designer import file.");
}

function createContext(profile: Profile): ExportAdapterContext {
  return {
    profile,
    dataset: loadIndexedDatasetBundle(createDatasetBundle())
  };
}

function createDatasetBundle(): ParsedDatasetBundle {
  const outputs = [
    makeOutput("left_stick:neutral-shift", 2, 0, 0, 2),
    makeOutput("left_stick:right", 90, 0, 0, 90),
    makeOutput("left_stick:up", 0, 90, 90, 90)
  ];
  const mappings = [
    makeMapping({ raw_x: 130, raw_y: 128 }, "left_stick:neutral-shift"),
    makeMapping({ raw_x: 200, raw_y: 128 }, "left_stick:right"),
    makeMapping({ raw_x: 128, raw_y: 200 }, "left_stick:up")
  ];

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
        source: "TEST_EFFECTIVE_COMPONENTS",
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
  angle: number,
  radius: number
): EffectiveOutput {
  return {
    output_id: outputId,
    input_source: "LEFT_STICK",
    effective_x: effectiveX,
    effective_y: effectiveY,
    angle_value: angle,
    radius_value: radius,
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
