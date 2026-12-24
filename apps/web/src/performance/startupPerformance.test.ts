import { describe, expect, it, beforeEach, vi } from "vitest";
import {
  markStartupPhase,
  markStartupReadyCommitted,
  resetStartupPerformance,
  startupPerformanceMarks,
  startupPerformanceMeasures
} from "./startupPerformance";

describe("startup performance diagnostics", () => {
  beforeEach(() => {
    resetStartupPerformance();
  });

  it("clears only Senscope entries and creates the exact ordered marks/measures", () => {
    performance.mark("other-mark");
    markStartupPhase(startupPerformanceMarks.artifactsParsed);
    markStartupPhase(startupPerformanceMarks.datasetValidated);
    markStartupPhase(startupPerformanceMarks.datasetIndexed);
    markStartupReadyCommitted();
    markStartupReadyCommitted();

    expect(Object.values(startupPerformanceMarks).flatMap((name) => performance.getEntriesByName(name, "mark"))).toHaveLength(4);
    expect(Object.values(startupPerformanceMeasures).flatMap((name) => performance.getEntriesByName(name, "measure"))).toHaveLength(3);
    expect(performance.getEntriesByName("other-mark", "mark")).toHaveLength(1);
    expect(performance.getEntriesByName(startupPerformanceMeasures.validation)[0]).toMatchObject({ startTime: expect.any(Number), duration: expect.any(Number) });
  });

  it("does not fabricate measures when predecessor marks are absent", () => {
    markStartupReadyCommitted();
    expect(performance.getEntriesByName(startupPerformanceMarks.readyCommitted, "mark")).toHaveLength(1);
    expect(Object.values(startupPerformanceMeasures).flatMap((name) => performance.getEntriesByName(name, "measure"))).toHaveLength(0);
  });

  it("ignores marks from an older attempt after reset", () => {
    const firstAttempt = resetStartupPerformance();
    resetStartupPerformance();
    markStartupPhase(startupPerformanceMarks.artifactsParsed, firstAttempt);
    expect(performance.getEntriesByName(startupPerformanceMarks.artifactsParsed, "mark")).toHaveLength(0);
  });

  it("is safe when Performance APIs are unavailable", () => {
    const original = globalThis.performance;
    vi.stubGlobal("performance", undefined);
    expect(() => resetStartupPerformance()).not.toThrow();
    expect(() => markStartupPhase(startupPerformanceMarks.artifactsParsed)).not.toThrow();
    expect(() => markStartupReadyCommitted()).not.toThrow();
    vi.stubGlobal("performance", original);
  });
});
