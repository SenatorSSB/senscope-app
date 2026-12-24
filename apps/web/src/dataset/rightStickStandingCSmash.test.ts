import { afterEach, describe, expect, it, vi } from "vitest";
import geometry from "../../../../data/compiled/ssbu-13.0.1-gc-right-stick/geometry.v1.json?raw";
import gameplay from "../../../../data/compiled/ssbu-13.0.1-gc-right-stick/standing-c-smash-general.v1.json?raw";
import { betaRightStickGeometry } from "./rightStickGeometry";
import { betaRightStickStandingCSmash, loadBetaRightStickStandingCSmash } from "./rightStickStandingCSmash";

afterEach(() => vi.unstubAllGlobals());

describe("the opt-in Standing C-Smash beta asset", () => {
  it("fetches both sibling assets when called", async () => {
    const { webcrypto } = await vi.importActual<{ webcrypto: Crypto }>("node:crypto");
    vi.stubGlobal("crypto", webcrypto);
    const fetchAsset = vi.fn(async (url: string) => new Response(
      url === betaRightStickStandingCSmash.artifactUrl ? gameplay : geometry
    ));
    vi.stubGlobal("fetch", fetchAsset);
    expect(fetchAsset).not.toHaveBeenCalled();
    expect(betaRightStickStandingCSmash.artifactUrl).toContain(
      "datasets/ssbu-13.0.1-gc-right-stick/standing-c-smash-general.v1.json"
    );
    const bundle = await loadBetaRightStickStandingCSmash();
    expect(fetchAsset.mock.calls).toEqual([
      [betaRightStickStandingCSmash.artifactUrl], [betaRightStickGeometry.artifactUrl]
    ]);
    expect(bundle.lookup({
      setting: "C_STICK_SMASH",
      context: bundle.source.context,
      raw: { raw_x: 156, raw_y: 165 }
    }).outcomeKey).toBe("up_smash");
  });

  it.each([
    [betaRightStickStandingCSmash.artifactUrl, "Standing C-Smash gameplay request failed with HTTP 404"],
    [betaRightStickGeometry.artifactUrl, "Right-stick geometry request failed with HTTP 404"]
  ])("reports an unavailable asset at %s", async (missingUrl, error) => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      new Response("", url === missingUrl ? { status: 404 } : undefined)
    ));
    await expect(loadBetaRightStickStandingCSmash()).rejects.toThrow(error);
  });
});
