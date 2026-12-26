import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import {
  rightStickParameterProjectionsArtifactSchema,
  type RightStickProjectionContext,
  type RightStickSetting
} from "@senscope/domain";
import { loadRightStickParameterProjectionsBundle, loadRightStickStandingCSmashGameplayBundle } from "../src/index.js";

const dir = new URL("../../../data/compiled/ssbu-13.0.1-gc-right-stick/", import.meta.url);
const bytes = (name: string) => Uint8Array.from(readFileSync(new URL(name, dir))).buffer;
const projectionBytes = bytes("parameter-projections.v1.json");
const geometryBytes = bytes("geometry.v1.json");
const setting = "C_STICK_SMASH";
const neutral = "grounded_attacks.standing.neutral";
const marioAerial = "aerial_attack_selection.mario.established_fall_frame_one";
const richterAerial = "aerial_attack_selection.richter.established_fall_frame_one";
const movement = "grounded_movements.standing.ground.tap_jump_on";
const airborne = "aerial_movements.general.tap_jump_on";
const standingB = "special_action_selection.frame_one.standing";
const airborneB = "special_action_selection.frame_one.airborne";

let bundle: Awaited<ReturnType<typeof loadRightStickParameterProjectionsBundle>>;
beforeAll(async () => {
  bundle = await loadRightStickParameterProjectionsBundle(projectionBytes, geometryBytes);
});

function select(rule: string, input: RightStickSetting = setting) {
  const projection = bundle.settings[input].find((item) => item.original_rule_context_id === rule);
  expect(projection).toBeDefined();
  return { setting: input, projectionId: projection!.projection_id, context: projection!.context };
}

describe("D-095 conditional projections", () => {
  it("keeps an adjacent raw pair on opposite sides of the adopted Standing Neutral split", () => {
    const selection = select(neutral, "C_STICK_TILT");
    const lookup = (raw_y: number) => bundle.lookup({ ...selection, raw: { raw_x: 95, raw_y } });
    expect(lookup(164)).toMatchObject({
      kind: "CONDITIONAL_LEFT_RULE_PREDICTION",
      effective: { x: -48, y: 54 },
      winner: { label: "Upward F-Tilt", source_rows: [16], branch: "upward_f_tilt_angle_gate" },
      baseRule: { label: "F-Tilt", source_rows: [15] },
      right_stick_trigger_observed: false,
      source_rule_input_source: "LEFT_STICK"
    });
    const up = lookup(165);
    expect(up).toMatchObject({
      effective: { x: -46, y: 56 },
      winner: { label: "Turnaround U-Tilt", source_rows: [7] }
    });
    const { raw: _raw, effective: _effective, ...effectiveResult } = up;
    expect(bundle.lookupOutputId({ ...selection, outputId: up.outputId })).toEqual(effectiveResult);
  });

  it("retains both source identities even when a direct C-Smash outcome disagrees", async () => {
    const raw = { raw_x: 255, raw_y: 128 };
    const projection = bundle.lookup({ ...select(neutral), raw });
    expect(projection).toMatchObject({ winner: { label: "F-Tilt" }, right_stick_trigger_observed: false });
    const direct = await loadRightStickStandingCSmashGameplayBundle(
      JSON.parse(readFileSync(new URL("standing-c-smash-general.v1.json", dir), "utf8")),
      geometryBytes
    );
    expect(direct.lookup({ setting, context: direct.source.context, raw })).toMatchObject({
      outputId: projection.outputId,
      label: "F-Smash"
    });
  });

  it("returns all overlapping Airborne predicates and never assigns a winner", () => {
    const selection = select(airborne);
    const falling = bundle.lookup({ ...selection, raw: { raw_x: 219, raw_y: 0 } });
    expect(falling).toMatchObject({
      kind: "PARAMETER_ELIGIBILITY",
      effective: { x: 54, y: -83 },
      matchingPredicateIds: [
        "fast_fall_eligible_y_at_most_neg_80",
        "ledge_catch_cancel_y_at_most_neg_80",
        "platform_fallthrough_y_at_most_neg_68"
      ]
    });
    expect(falling).not.toHaveProperty("winner");
    expect(bundle.lookup({ ...selection, raw: { raw_x: 255, raw_y: 128 } })).toMatchObject({ matchingPredicateIds: [] });
  });

  it("records the original B priority and the inferred Richter angle band", () => {
    const raw = { raw_x: 162, raw_y: 96 };
    expect(bundle.lookup({ ...select(standingB), raw })).toMatchObject({
      effective: { x: 75, y: -65 },
      winner: { label: "WEAK_SIDE_B", priority_index: 2 }
    });
    expect(bundle.lookup({ ...select(airborneB), raw })).toMatchObject({
      winner: { label: "DOWN_B", priority_index: 1 }
    });
    expect(bundle.lookup({ ...select(richterAerial), raw: { raw_x: 255, raw_y: 255 } })).toMatchObject({
      winner: { label: "Angled Fair/Bair", priority_index: 1 },
      inferredAngleBand: { origin: "INFERRED", minimum_inclusive_rad: 0.26, maximum_inclusive_rad: 1.1345 }
    });
  });

  it("gives raw aliases equal results and keeps the C-Special source independently selectable", () => {
    const selection = select(neutral, "C_STICK_SPECIAL");
    const { raw: _center, ...center } = bundle.lookup({ ...selection, raw: { raw_x: 128, raw_y: 128 } });
    const { raw: _edge, ...edge } = bundle.lookup({ ...selection, raw: { raw_x: 167, raw_y: 128 } });
    expect(center).toEqual(edge);
    expect(center).toMatchObject({ setting: "C_STICK_SPECIAL", outputId: "c_stick_smash_special:0:0" });
    expect(select(neutral).projectionId).not.toBe(selection.projectionId);
  });

  it.each(["C_STICK_TILT", "C_STICK_SPECIAL", "C_STICK_SPECIAL_UNKNOWN"])(
    "rejects a C-Smash projection requested as %s",
    (wrongSetting) => {
      const selection = { ...select(neutral), setting: wrongSetting as RightStickSetting };
      expect(() => bundle.lookup({ ...selection, raw: { raw_x: 255, raw_y: 128 } })).toThrow();
      expect(() => bundle.lookupOutputId({ ...selection, outputId: "c_stick_smash_special:100:0" })).toThrow();
    }
  );

  it.each([
    [movement, { movement_surface: "PLATFORM" }],
    [movement, { tap_jump: "OFF" }],
    [movement, { tap_jump: undefined }],
    [marioAerial, { fighter: "Richter" }],
    [marioAerial, { input_frame: 2 }],
    [marioAerial, { attack_button: "B" }],
    [marioAerial, { tested_frame: { stick: "HELD", attack_button: "NEW_PRESS" } }],
    [marioAerial, { extra: "unqualified" }],
    [standingB, { special_button: "A" }]
  ])("rejects a changed or incomplete %s context %j", (id, patch) => {
    const exact = select(id);
    const selection = { ...exact, context: { ...exact.context, ...patch } as RightStickProjectionContext };
    expect(() => bundle.lookup({ ...selection, raw: { raw_x: 255, raw_y: 128 } })).toThrow();
    expect(() => bundle.lookupOutputId({ ...selection, outputId: "c_stick_smash_special:100:0" })).toThrow();
  });

  it("rejects malformed, foreign and missing lookup identities", () => {
    const exact = select(neutral);
    expect(() => bundle.lookup({ ...exact, raw: { raw_x: 256, raw_y: 128 } })).toThrow();
    expect(() => bundle.lookup({ ...exact, projectionId: "unknown", raw: { raw_x: 255, raw_y: 128 } })).toThrow();
    for (const outputId of ["toString", "c_stick_tilt:0:0", "c_stick_smash_special:101:0", "left_stick:00000"]) {
      expect(() => bundle.lookupOutputId({ ...exact, outputId })).toThrow(RangeError);
      expect(() => bundle.lookupOutputId({ ...select(airborne), outputId })).toThrow(RangeError);
    }
  });

  it("validates the artifact schema and pins the exact artifact and geometry bytes", async () => {
    const decoded = new TextDecoder().decode(projectionBytes);
    const artifact = JSON.parse(decoded);
    const invalid = artifact.settings.C_STICK_SMASH[0];
    invalid.right_stick_trigger_observed = true;
    expect(rightStickParameterProjectionsArtifactSchema.safeParse(artifact).success).toBe(false);
    await expect(loadRightStickParameterProjectionsBundle(new TextEncoder().encode(decoded + "\n").buffer, geometryBytes))
      .rejects.toThrow("Parameter projections SHA-256");
    await expect(loadRightStickParameterProjectionsBundle(projectionBytes, bytes("standing-c-smash-general.v1.json")))
      .rejects.toThrow("D-093 geometry SHA-256");
  });
});
