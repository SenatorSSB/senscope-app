import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import bytes from "../../../../data/compiled/ssbu-13.0.1-gc-right-stick/geometry.v1.json?raw";
import { betaRightStickGeometry, loadBetaRightStickGeometry } from "./rightStickGeometry";

afterEach(() => vi.unstubAllGlobals());
beforeEach(async () => {
  const {webcrypto} = await vi.importActual<{webcrypto: Crypto}>("node:crypto");
  vi.stubGlobal("crypto", webcrypto);
});

describe("beta right-stick geometry asset", () => {
  it("resolves the sibling public asset only when called", async () => {
    const fetchGeometry = vi.fn(async () => new Response(bytes));
    vi.stubGlobal("fetch", fetchGeometry);
    expect(fetchGeometry).not.toHaveBeenCalled();
    expect(betaRightStickGeometry.artifactUrl).toContain(
      "datasets/ssbu-13.0.1-gc-right-stick/geometry.v1.json"
    );
    const data = await loadBetaRightStickGeometry();
    expect(fetchGeometry).toHaveBeenCalledExactlyOnceWith(betaRightStickGeometry.artifactUrl);
    expect(data.datasetId).toBe(betaRightStickGeometry.datasetId);
    expect(data.lookup("C_STICK_SPECIAL", { raw_x: 255, raw_y: 128 }).effective).toEqual({ x: 100, y: 0 });
  });

  it("reports unavailable and unqualified asset data", async () => {
    const fetchGeometry = vi.fn()
      .mockResolvedValueOnce(new Response("", { status: 404 }))
      .mockResolvedValueOnce(new Response("{}"));
    vi.stubGlobal("fetch", fetchGeometry);
    await expect(loadBetaRightStickGeometry()).rejects.toThrow("HTTP 404");
    await expect(loadBetaRightStickGeometry()).rejects.toThrow();
  });

  it("rejects geometry bytes outside the approved snapshot and can load a fresh response", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(bytes + "\n"))
      .mockResolvedValueOnce(new Response(bytes)));
    await expect(loadBetaRightStickGeometry()).rejects.toThrow("does not match the approved D-093 asset");
    await expect(loadBetaRightStickGeometry()).resolves.toMatchObject({datasetId: betaRightStickGeometry.datasetId});
  });
});
