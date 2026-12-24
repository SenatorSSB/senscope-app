import { readFileSync } from "node:fs";
import type { StandingCSmashContext } from "@senscope/domain";
import { beforeAll, describe, expect, it } from "vitest";
import {
  loadRightStickStandingCSmashGameplayBundle,
  type RightStickStandingCSmashGameplayBundle
} from "../src/index.js";

const assetDir = new URL("../../../data/compiled/ssbu-13.0.1-gc-right-stick/", import.meta.url);
const geometry = Uint8Array.from(readFileSync(new URL("geometry.v1.json", assetDir))).buffer;
const readGameplay = () => JSON.parse(readFileSync(new URL("standing-c-smash-general.v1.json", assetDir), "utf8"));

let bundle: RightStickStandingCSmashGameplayBundle;
beforeAll(async () => {
  bundle = await loadRightStickStandingCSmashGameplayBundle(readGameplay(), geometry);
});

describe("D-094 gameplay lookup", () => {
  it.each([
    [156, 165, "up_smash", "#000099"],
    [157, 165, "forward_smash", "#990000"],
    [156, 91, "down_smash", "#009900"],
    [157, 91, "forward_smash", "#990000"],
    [255, 128, "forward_smash", "#990000"],
    [128, 128, "no_attack", "#000000"],
    [167, 128, "no_attack", "#000000"]
  ])("resolves raw (%i, %i) to %s in both lookup paths", (raw_x, raw_y, outcomeKey, colorRgb) => {
    const selection = { setting: "C_STICK_SMASH", context: bundle.source.context } as const;
    const { raw, effective, ...result } = bundle.lookup({ ...selection, raw: { raw_x, raw_y } });
    expect(result).toMatchObject({
      ...selection,
      outcomeKey,
      colorRgb,
      sourceId: bundle.source.source_id,
      membershipId: `${bundle.source.registry_id}.${outcomeKey}_output_ids.v1`,
      outputId: `c_stick_smash_special:${effective.x}:${effective.y}`
    });
    expect(raw).toEqual({ raw_x, raw_y });
    expect(bundle.lookupOutputId({ ...selection, outputId: result.outputId })).toEqual(result);
    if (outcomeKey === "no_attack") {
      expect(result.outputId).toBe("c_stick_smash_special:0:0");
    }
  });

  it.each(["C_STICK_SPECIAL", "C_STICK_SPECIAL_UNKNOWN", "C_STICK_TILT"] as const)(
    "rejects %s even with the shared output ID",
    (setting) => {
      const selection = { setting, context: bundle.source.context };
      expect(() => bundle.lookup({ ...selection, raw: { raw_x: 255, raw_y: 128 } })).toThrow("requires the C-Smash setting");
      expect(() => bundle.lookupOutputId({ ...selection, outputId: "c_stick_smash_special:100:0" })).toThrow("requires the C-Smash setting");
    }
  );

  it.each([
    { fighter: "Luigi" },
    { facing: "LEFT" },
    { state: "CROUCHING" },
    { input_frame: 1 },
    { surface: "PLATFORM" },
    { free_to_act: false },
    { bindings: "CUSTOM" },
    { controller_transport: "USB" },
    { game_version: "13.0.2" },
    { previous_frame: { left_stick: "CENTERED", right_stick: "DISPLACED" } },
    { tested_frame: { left_stick: "DISPLACED", right_stick: "FRESH_INPUT", buttons: "NONE" } },
    { tested_frame: { left_stick: "CENTERED", right_stick: "HELD", buttons: "NONE" } },
    { tested_frame: { left_stick: "CENTERED", right_stick: "FRESH_INPUT", buttons: "A" } },
    { previous_frame: undefined }
  ])("rejects mismatched and missing context fields %j in both lookup paths", (patch) => {
    const selection = {
      setting: "C_STICK_SMASH",
      context: { ...bundle.source.context, ...patch } as unknown as StandingCSmashContext
    } as const;
    expect(() => bundle.lookup({ ...selection, raw: { raw_x: 255, raw_y: 128 } })).toThrow();
    expect(() => bundle.lookupOutputId({ ...selection, outputId: "c_stick_smash_special:100:0" })).toThrow();
  });

  it("rejects a foreign output ID and an invalid raw coordinate", () => {
    const selection = { setting: "C_STICK_SMASH", context: bundle.source.context } as const;
    expect(() => bundle.lookupOutputId({ ...selection, outputId: "c_stick_tilt:0:0" })).toThrow(RangeError);
    expect(() => bundle.lookup({ ...selection, raw: { raw_x: 256, raw_y: 128 } })).toThrow();
  });

  it("requires the approved artifact metadata, membership IDs and exact geometry bytes", async () => {
    const artifact = readGameplay();
    await expect(loadRightStickStandingCSmashGameplayBundle({}, geometry)).rejects.toThrow();
    const forged = structuredClone(artifact);
    forged.memberships[0].output_ids[0] = artifact.memberships[2].output_ids[0];
    forged.memberships[0].output_ids.sort();
    await expect(loadRightStickStandingCSmashGameplayBundle(forged, geometry)).rejects.toThrow("membership digest mismatch");
    artifact.source.validation.raw_override_count = 1;
    await expect(loadRightStickStandingCSmashGameplayBundle(artifact, geometry)).rejects.toThrow();
    const editedGeometry = new TextEncoder().encode(new TextDecoder().decode(geometry) + "\n");
    await expect(loadRightStickStandingCSmashGameplayBundle(readGameplay(), editedGeometry.buffer)).rejects.toThrow("exact D-093 geometry SHA-256");
  });
});
