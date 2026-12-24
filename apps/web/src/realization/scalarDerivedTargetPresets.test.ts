import { describe, expect, it } from "vitest";
import {
  getScalarDerivedTargetPreset,
  getScalarDerivedTargetPresetsByFamily,
  scalarDerivedTargetPresets,
  type ScalarDerivedPresetFamily
} from "./scalarDerivedTargetPresets";

const expectedFamilies: readonly ScalarDerivedPresetFamily[] = [
  "horizontal_control_strength",
  "vertical_control_strength",
  "general_stick_strength",
  "general_stick_angle",
  "special_vector_strength",
  "special_vector_angle"
];

describe("scalar-derived target presets", () => {
  it("represents all selected B2 scalar-derived families", () => {
    expect(new Set(scalarDerivedTargetPresets.map((preset) => preset.family))).toEqual(
      new Set(expectedFamilies)
    );
  });

  it("scopes every preset to LEFT_STICK candidate seeds", () => {
    for (const preset of scalarDerivedTargetPresets) {
      expect(preset.inputSource).toBe("LEFT_STICK");
      expect(preset.semanticLevel).toBe("candidate_seed");
      expect(preset.validation.represents).toBe("candidate_seed");
    }
  });

  it("avoids final-outcome labels", () => {
    const forbiddenLabels = [
      "Walk",
      "Run",
      "Full Drift",
      "Up-B works",
      "Side-B"
    ];

    for (const preset of scalarDerivedTargetPresets) {
      expect(forbiddenLabels).not.toContain(preset.label);
    }
  });

  it("keeps reviewed general angle windows on the general angle metric", () => {
    expect(getScalarDerivedTargetPresetsByFamily("general_stick_angle")).toHaveLength(3);
    expect(
      getScalarDerivedTargetPresetsByFamily("general_stick_angle").map((preset) => ({
        presetId: preset.presetId,
        predicate: preset.predicate
      }))
    ).toEqual([
      {
        presetId: "general-stick-angle-15-to-30",
        predicate: { kind: "range", min: 15, max: 30, includeMin: true, includeMax: true }
      },
      {
        presetId: "general-stick-angle-35-to-55",
        predicate: { kind: "range", min: 35, max: 55, includeMin: true, includeMax: true }
      },
      {
        presetId: "general-stick-angle-60-to-75",
        predicate: { kind: "range", min: 60, max: 75, includeMin: true, includeMax: true }
      }
    ]);
    for (const preset of getScalarDerivedTargetPresetsByFamily("general_stick_angle")) {
      expect(preset.metricId).toBe("angle_from_horizontal_deg");
      expect(preset.metricId).not.toBe("special_angle_from_horizontal_deg");
    }
  });

  it("keeps SPECIAL move presets on SPECIAL metrics with caution metadata", () => {
    const specialPresets = scalarDerivedTargetPresets.filter((preset) =>
      preset.family.startsWith("special_vector")
    );

    expect(specialPresets).toHaveLength(5);
    for (const preset of specialPresets) {
      expect(preset.metricId).toMatch(/^special_/);
      expect(preset.visibility.modes).toContain("simple");
      expect(preset.visibility.modes).toContain("special_overlay_only");
      expect([...preset.tags, ...preset.notes, ...preset.limitations].join(" ")).toMatch(
        /Special move|SPECIAL/
      );
      expect(preset.limitations.join(" ")).toMatch(
        /not final gameplay outcomes|not move outcome truth/i
      );
    }
  });

  it("defines simple/pro visibility and direction exposure policy metadata", () => {
    for (const preset of scalarDerivedTargetPresets) {
      expect(preset.visibility.modes.length).toBeGreaterThan(0);
      expect(preset.visibility.modes).toEqual(
        expect.arrayContaining(["pro", "dev_pro"])
      );
      expect(preset.visibility.directionExposure.simpleVisibleDirections).toEqual([
        2, 3, 6, 9, 8
      ]);
      expect(
        preset.visibility.directionExposure.simpleImplicitNeutralDirection
      ).toBe(5);
      expect(preset.visibility.directionExposure.proExpandableDirections).toEqual([
        1, 2, 3, 4, 5, 6, 7, 8, 9
      ]);
    }
  });

  it("does not mark Pro Controller or C-stick as supported", () => {
    for (const preset of scalarDerivedTargetPresets) {
      expect(preset.visibility.controllerSupport).toEqual({
        leftStick: true,
        cStick: false,
        proController: false
      });
    }
  });

  it("does not include exact-60 presets", () => {
    expect(
      scalarDerivedTargetPresets.some(
        (preset) =>
          preset.predicate.kind === "equals" && preset.predicate.value === 60
      )
    ).toBe(false);
  });

  it("drops the old scaffold preset ids", () => {
    expect(getScalarDerivedTargetPreset("horizontal-control-strength-50-plus")).toBeUndefined();
    expect(getScalarDerivedTargetPreset("vertical-control-strength-50-plus")).toBeUndefined();
    expect(getScalarDerivedTargetPreset("general-stick-strength-80-plus")).toBeUndefined();
    expect(getScalarDerivedTargetPreset("general-stick-angle-right")).toBeUndefined();
    expect(getScalarDerivedTargetPreset("general-stick-angle-up")).toBeUndefined();
    expect(getScalarDerivedTargetPreset("special-vector-strength-80-plus")).toBeUndefined();
    expect(getScalarDerivedTargetPreset("special-vector-angle-up")).toBeUndefined();
  });

  it("keeps preset ids unique", () => {
    const ids = scalarDerivedTargetPresets.map((preset) => preset.presetId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("exports deterministic immutable lookup helpers", () => {
    expect(getScalarDerivedTargetPreset("general-stick-angle-60-to-75")?.presetId).toBe(
      "general-stick-angle-60-to-75"
    );
    expect(getScalarDerivedTargetPreset("missing")).toBeUndefined();
    expect(getScalarDerivedTargetPresetsByFamily("general_stick_angle").map(
      (preset) => preset.presetId
    )).toEqual([
      "general-stick-angle-15-to-30",
      "general-stick-angle-35-to-55",
      "general-stick-angle-60-to-75"
    ]);

    expect(Object.isFrozen(scalarDerivedTargetPresets)).toBe(true);
    expect(Object.isFrozen(scalarDerivedTargetPresets[0])).toBe(true);
    expect(
      Object.isFrozen(getScalarDerivedTargetPresetsByFamily("general_stick_angle"))
    ).toBe(true);
  });
});
