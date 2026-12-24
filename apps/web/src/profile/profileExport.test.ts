import { profileSchema } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import {
  createDefaultProfile,
  exportProfileJson,
  importProfileJson,
  profileDownloadFilename,
  upsertProfileAssignment
} from ".";

describe("profile export purity", () => {
  it("exports only neutral Profile JSON fields", () => {
    const profile = {
      ...upsertProfileAssignment(createDefaultProfile("test-left-stick"), {
        directionKey: 5,
        rawCoord: {
          raw_x: 128,
          raw_y: 128
        }
      }),
      notes: ["Ready for handoff."],
      active_modifier_id: "modifier-1",
      selected_direction_key: 5,
      workflow_mode: "pro",
      overlay_layers: {},
      semantic_overlay: {},
      diagnostics: [],
      review: {},
      checklist: [],
      acknowledgements: [],
      effective_x: 0,
      effective_y: 0,
      angle_value: 0,
      radius_value: 0,
      output_id: "left_stick:neutral",
      appState: {},
      solver_result: {}
    };
    const exported = exportProfileJson(
      profile as Parameters<typeof exportProfileJson>[0]
    );
    const parsed = profileSchema.parse(JSON.parse(exported));

    expect(parsed).toEqual({
      profile_id: "senscope-profile-test-left-stick",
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
            }
          },
          symmetry_mode: "NONE"
        }
      ],
      notes: ["Ready for handoff."]
    });
    expect(Object.keys(JSON.parse(exported))).toEqual([
      "profile_id",
      "profile_format_version",
      "controller_family",
      "dataset_id",
      "modifiers",
      "notes"
    ]);

    for (const forbiddenKey of [
      "active_modifier_id",
      "selected_direction_key",
      "workflow_mode",
      "overlay_layers",
      "semantic_overlay",
      "diagnostics",
      "review",
      "checklist",
      "acknowledgements",
      "effective_x",
      "effective_y",
      "angle_value",
      "radius_value",
      "output_id",
      "semantic_review",
      "semantic_review_report",
      "appState",
      "solver_result",
      "local_id",
      "saved_at",
      "assignment_count"
    ]) {
      expect(exported).not.toContain(`"${forbiddenKey}"`);
    }
  });

  it("keeps the current neutral payload shape and 9-way serialization order", () => {
    const profile = {
      profile_id: "audit-roundtrip-profile",
      profile_format_version: 1,
      controller_family: "rectangle",
      dataset_id: "test-left-stick",
      modifiers: [
        {
          modifier_id: "modifier-1",
          label: "Modifier 1",
          outputs_by_direction: {
            "9": {
              raw_x: 255,
              raw_y: 200
            },
            "5": {
              raw_x: 0,
              raw_y: 11
            },
            "1": {
              raw_x: 0,
              raw_y: 25
            }
          },
          symmetry_mode: "NONE",
          notes: ["Preserve non-center neutral."],
          vendor_metadata: "ignored"
        },
        {
          modifier_id: "modifier-2",
          label: "Modifier 2",
          outputs_by_direction: {
            "6": {
              raw_x: 195,
              raw_y: 92
            }
          },
          symmetry_mode: "MIRROR_HORIZONTAL"
        }
      ],
      notes: ["Imported during P3-T2 validation."],
      workflow_mode: "pro"
    };
    const exported = exportProfileJson(
      profile as Parameters<typeof exportProfileJson>[0]
    );

    expect(exported).toBe(`{
  "profile_id": "audit-roundtrip-profile",
  "profile_format_version": 1,
  "controller_family": "rectangle",
  "dataset_id": "test-left-stick",
  "modifiers": [
    {
      "modifier_id": "modifier-1",
      "label": "Modifier 1",
      "outputs_by_direction": {
        "1": {
          "raw_x": 0,
          "raw_y": 25
        },
        "5": {
          "raw_x": 0,
          "raw_y": 11
        },
        "9": {
          "raw_x": 255,
          "raw_y": 200
        }
      },
      "symmetry_mode": "NONE",
      "notes": [
        "Preserve non-center neutral."
      ]
    },
    {
      "modifier_id": "modifier-2",
      "label": "Modifier 2",
      "outputs_by_direction": {
        "6": {
          "raw_x": 195,
          "raw_y": 92
        }
      },
      "symmetry_mode": "MIRROR_HORIZONTAL"
    }
  ],
  "notes": [
    "Imported during P3-T2 validation."
  ]
}
`);
  });

  it("keeps filenames stable and roundtrips exported profile data", () => {
    const profile = {
      ...upsertProfileAssignment(createDefaultProfile("test-left-stick"), {
        directionKey: 6,
        rawCoord: {
          raw_x: 200,
          raw_y: 128
        }
      }),
      modifiers: [
        {
          modifier_id: "modifier-1",
          label: "Modifier 1",
          outputs_by_direction: {
            "5": {
              raw_x: 0,
              raw_y: 11
            },
            "6": {
              raw_x: 200,
              raw_y: 128
            }
          },
          symmetry_mode: "NONE" as const
        },
        {
          modifier_id: "modifier-2",
          label: "Modifier 2",
          outputs_by_direction: {
            "1": {
              raw_x: 0,
              raw_y: 25
            }
          },
          symmetry_mode: "MIRROR_HORIZONTAL" as const
        }
      ],
      active_modifier_id: "modifier-1"
    };
    const exported = exportProfileJson(profile);
    const imported = importProfileJson(exported);

    expect(profileDownloadFilename(profile)).toBe(
      "senscope-profile-test-left-stick.json"
    );
    expect(profileDownloadFilename(profile)).not.toContain("modifier");
    expect(imported).toEqual({
      status: "success",
      profile: profileSchema.parse(JSON.parse(exported))
    });
    if (imported.status !== "success") {
      throw new Error("expected import success");
    }
    expect(imported.profile.modifiers[0]?.outputs_by_direction["5"]).toEqual({
      raw_x: 0,
      raw_y: 11
    });
    expect(imported.profile.modifiers[1]?.outputs_by_direction["1"]).toEqual({
      raw_x: 0,
      raw_y: 25
    });
  });
});
