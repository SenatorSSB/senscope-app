import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const compiled = new URL("../../../data/compiled/", import.meta.url);
const aerial = new URL("ssbu-13.0.1-gc-aerial-designer/", compiled);
const leftStick = new URL("ssbu-13.0.1-gc-left-stick/", compiled);
const sha = (url: URL) => createHash("sha256").update(readFileSync(url)).digest("hex");

describe("Designer aerial data stays pinned to its measured left-stick grid", () => {
  it("ships the exact approved lookups with the matching raw/effective geometry", () => {
    const manifestUrl = new URL("aerial_candidate_manifest.json", aerial);
    expect(sha(manifestUrl)).toBe("afb9c4e107919c89dada04608275b988fb7d0aeaf71ebca20d90857c76d6659a");
    const manifest = JSON.parse(readFileSync(manifestUrl, "utf8"));
    for (const [name, expected] of Object.entries(manifest.measured_input_sha256))
      expect(sha(new URL(name, leftStick)), name).toBe(expected);
    for (const name of ["map_variants", "resolved_outcome_lookups", "semantic_sources", "semantic_memberships"])
      expect(sha(new URL(`aerial-${name}.json`, aerial)), name).toBe(manifest.files_sha256[`${name}.left_stick.json`]);
  });
});
