import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { RightStickGeometryArtifact, RightStickSetting } from "@senscope/domain";
import { loadRightStickGeometryBundle } from "../src/index.js";

const artifactPath = new URL(
  "../../../data/compiled/ssbu-13.0.1-gc-right-stick/geometry.v1.json", import.meta.url
);
const original = readFileSync(artifactPath, "utf8");

function artifact(): RightStickGeometryArtifact {
  return JSON.parse(original) as RightStickGeometryArtifact;
}

describe("right-stick geometry", () => {
  it("keeps all three settings distinct and the Smash/Special geometry shared", () => {
    const bundle = loadRightStickGeometryBundle(artifact());
    const raw = { raw_x: 255, raw_y: 128 };
    const tilt = bundle.lookup("C_STICK_TILT", raw);
    const smash = bundle.lookup("C_STICK_SMASH", raw);
    const special = bundle.lookup("C_STICK_SPECIAL", raw);
    expect(tilt).toEqual({
      setting: "C_STICK_TILT",
      conversionId: "c_stick_tilt",
      raw,
      effective: { x: 75, y: 0 },
      outputId: "c_stick_tilt:75:0"
    });
    expect(smash.effective).toEqual({ x: 100, y: 0 });
    expect(special).toEqual({ ...smash, setting: "C_STICK_SPECIAL" });
    expect(bundle.reachableOutputs("C_STICK_TILT")).toHaveLength(561);
    const smashOutputs = bundle.reachableOutputs("C_STICK_SMASH");
    expect(smashOutputs).toHaveLength(741);
    expect(smashOutputs.reduce((count, item) => count + item.rawSourceCount, 0)).toBe(65_536);
    expect(bundle.reachableOutputs("C_STICK_SPECIAL")).toEqual(smashOutputs);
    expect(bundle.settings.C_STICK_SMASH.provenance.kind).toBe("direct_workbook");
    expect(bundle.settings.C_STICK_SPECIAL.provenance.kind).toBe("owner_relayed_alias");
    expect(bundle.scope).toMatchObject({
      kind: "geometry_only", capture_frame: "unspecified", held_or_later_frame: "unqualified"
    });
  });

  it("uses bottom-left raw coordinates and preserves signed outputs", () => {
    const bundle = loadRightStickGeometryBundle(artifact());
    expect(bundle.lookup("C_STICK_TILT", { raw_x: 128, raw_y: 128 }).effective).toEqual({ x: 0, y: 0 });
    expect(bundle.lookup("C_STICK_SMASH", { raw_x: 128, raw_y: 0 }).effective).toEqual({ x: 0, y: -100 });
    expect(bundle.lookup("C_STICK_SPECIAL", { raw_x: 0, raw_y: 255 }).effective).toEqual({ x: -71, y: 70 });
  });

  it("rejects out-of-range and non-integer raw bytes and unqualified settings", () => {
    const bundle = loadRightStickGeometryBundle(artifact());
    expect(() => bundle.lookup("C_STICK_SPECIAL_UNKNOWN" as RightStickSetting, { raw_x: 0, raw_y: 0 })).toThrow();
    expect(() => bundle.lookup("C_STICK_TILT", { raw_x: 256, raw_y: 0 })).toThrow();
    expect(() => bundle.lookup("C_STICK_TILT", { raw_x: 0, raw_y: 1.5 })).toThrow();
  });

  it("rejects wrong table references, invalid indexes, and gameplay payloads", () => {
    const wrongAlias = artifact();
    expect(() => loadRightStickGeometryBundle({
      ...wrongAlias,
      settings: {
        ...wrongAlias.settings,
        C_STICK_SPECIAL: { ...wrongAlias.settings.C_STICK_SPECIAL, conversion_id: "c_stick_tilt" }
      }
    })).toThrow(/conversion_id/);

    const badIndex = artifact();
    badIndex.tables.c_stick_tilt.raw_to_pair_index[0] = 561;
    expect(() => loadRightStickGeometryBundle(badIndex)).toThrow(/raw_to_pair_index/);
    expect(() => loadRightStickGeometryBundle({ ...artifact(), memberships: [] })).toThrow(/memberships/);
  });

  it("rejects duplicate output pairs and unreachable indexes", () => {
    const duplicate = artifact();
    duplicate.tables.c_stick_tilt.effective_pairs[1] = duplicate.tables.c_stick_tilt.effective_pairs[0]!;
    expect(() => loadRightStickGeometryBundle(duplicate)).toThrow(/effective_pairs/);

    const unreachable = artifact();
    unreachable.tables.c_stick_tilt.raw_to_pair_index.fill(0);
    expect(() => loadRightStickGeometryBundle(unreachable)).toThrow(/Every effective pair must be reachable/);
  });
});
