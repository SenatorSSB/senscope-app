import { profileSchema, type Profile } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import {
  neutralJsonExportAdapter,
  neutralJsonProfileFilename,
  serializeNeutralProfile
} from "./index.js";
import type { ExportAdapterContext } from "./types.js";

const testProfile: Profile = {
  profile_id: "test-profile",
  profile_format_version: 1,
  controller_family: "rectangle",
  dataset_id: "test-left-stick",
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
          raw_x: 200,
          raw_y: 128
        }
      },
      symmetry_mode: "NONE"
    }
  ],
  notes: ["Ready for handoff."]
};

describe("neutralJsonExportAdapter", () => {
  it("assesses deterministically", () => {
    const context = createContext(testProfile);

    expect(neutralJsonExportAdapter.assess(context)).toEqual(
      neutralJsonExportAdapter.assess(context)
    );
  });

  it("does not mutate the profile when building a preview", () => {
    const context = createContext(testProfile);
    const before = structuredClone(context.profile);

    neutralJsonExportAdapter.preview(context);

    expect(context.profile).toEqual(before);
  });

  it("emits an artifact that parses as a valid Profile", () => {
    const [artifact] = neutralJsonExportAdapter.preview(createContext(testProfile));

    expect(artifact).toMatchObject({
      artifactId: "neutral-profile-json",
      label: "Neutral Profile JSON",
      mimeType: "application/json",
      filename: "test-profile.json"
    });
    expect(profileSchema.parse(JSON.parse(artifact!.content))).toEqual(testProfile);
  });

  it("keeps adapter diagnostics out of exported Profile JSON", () => {
    const report = neutralJsonExportAdapter.assess(
      createContext({
        ...testProfile,
        dataset_id: "other-dataset"
      })
    );
    const [artifact] = neutralJsonExportAdapter.preview(
      createContext({
        ...testProfile,
        dataset_id: "other-dataset"
      })
    );

    expect(report.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      "dataset_mismatch"
    ]);
    expect(artifact!.content).not.toContain("dataset_mismatch");
    expect(artifact!.content).not.toContain("diagnostics");
    expect(profileSchema.parse(JSON.parse(artifact!.content))).toMatchObject({
      dataset_id: "other-dataset"
    });
  });

  it("exports the expected public API helpers", () => {
    expect(neutralJsonExportAdapter.id).toBe("neutral-json");
    expect(neutralJsonExportAdapter.targetKinds).toEqual([
      "neutral_json",
      "human_readable_preview"
    ]);
    expect(neutralJsonProfileFilename(testProfile)).toBe("test-profile.json");
    expect(serializeNeutralProfile(testProfile)).toBe(
      `${JSON.stringify(testProfile, null, 2)}\n`
    );
  });
});

function createContext(profile: Profile): ExportAdapterContext {
  return {
    profile,
    dataset: {
      datasetId: "test-left-stick",
      inputSource: "LEFT_STICK"
    } as ExportAdapterContext["dataset"]
  };
}
