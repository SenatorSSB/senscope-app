import { afterEach, describe, expect, it, vi } from "vitest";
import geometry from "../../../../data/compiled/ssbu-13.0.1-gc-right-stick/geometry.v1.json?raw";
import projections from "../../../../data/compiled/ssbu-13.0.1-gc-right-stick/parameter-projections.v1.json?raw";
import { betaRightStickGeometry } from "./rightStickGeometry";
import { betaRightStickParameterProjections, loadBetaRightStickParameterProjections } from "./rightStickParameterProjections";

afterEach(() => vi.unstubAllGlobals());

describe("the opt-in parameter projection asset", () => {
  it("requests only its geometry and projection bytes when explicitly loaded", async () => {
    const { webcrypto } = await vi.importActual<{ webcrypto: Crypto }>("node:crypto");
    vi.stubGlobal("crypto", webcrypto);
    const fetchAsset = vi.fn(async (url: string) => new Response(
      url === betaRightStickParameterProjections.artifactUrl ? projections : geometry
    ));
    vi.stubGlobal("fetch", fetchAsset);
    expect(fetchAsset).not.toHaveBeenCalled();
    expect(betaRightStickParameterProjections.artifactUrl).toContain(
      "datasets/ssbu-13.0.1-gc-right-stick/parameter-projections.v1.json"
    );
    const bundle = await loadBetaRightStickParameterProjections();
    expect(fetchAsset.mock.calls).toEqual([
      [betaRightStickParameterProjections.artifactUrl], [betaRightStickGeometry.artifactUrl]
    ]);
    expect(bundle.settings.C_STICK_SMASH).toHaveLength(12);
    expect(bundle.settings.C_STICK_SPECIAL).toHaveLength(12);
    expect(bundle.settings.C_STICK_TILT).toHaveLength(12);
  });

  it.each([
    [betaRightStickParameterProjections.artifactUrl, "parameter projections request failed with HTTP 404"],
    [betaRightStickGeometry.artifactUrl, "geometry request failed with HTTP 404"]
  ])("reports an unavailable asset at %s", async (missingUrl, message) => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      new Response("", url === missingUrl ? { status: 404 } : undefined)
    ));
    await expect(loadBetaRightStickParameterProjections()).rejects.toThrow(message);
  });
});
