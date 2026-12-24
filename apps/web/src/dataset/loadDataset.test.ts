import { describe, expect, it, vi } from "vitest";
import {
  createArtifactResponseMap,
  createParsedDatasetBundle,
  testDatasetDescriptor
} from "../test/datasetFixtures";
import { DatasetLoadError, loadDatasetFromUrls } from "./loadDataset";
import {
  resetStartupPerformance,
  startupPerformanceMarks
} from "../performance/startupPerformance";

describe("loadDatasetFromUrls", () => {
  it("marks parsing, validation, and indexing only after each boundary", async () => {
    resetStartupPerformance();
    mockFetchFromArtifacts(createArtifactResponseMap());
    await loadDatasetFromUrls(testDatasetDescriptor);
    expect(performance.getEntriesByName(startupPerformanceMarks.artifactsParsed, "mark")).toHaveLength(1);
    expect(performance.getEntriesByName(startupPerformanceMarks.datasetValidated, "mark")).toHaveLength(1);
    expect(performance.getEntriesByName(startupPerformanceMarks.datasetIndexed, "mark")).toHaveLength(1);
  });

  it("does not mark validation or indexing when an artifact fails", async () => {
    resetStartupPerformance();
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === testDatasetDescriptor.artifacts.rawToEffective) return new Response("missing", { status: 404 });
      return new Response(JSON.stringify(createArtifactResponseMap().get(url)), { status: 200 });
    });
    await expect(loadDatasetFromUrls(testDatasetDescriptor)).rejects.toBeInstanceOf(DatasetLoadError);
    expect(performance.getEntriesByName(startupPerformanceMarks.artifactsParsed, "mark")).toHaveLength(0);
    expect(performance.getEntriesByName(startupPerformanceMarks.datasetValidated, "mark")).toHaveLength(0);
    expect(performance.getEntriesByName(startupPerformanceMarks.datasetIndexed, "mark")).toHaveLength(0);
  });

  it("fetches, validates, and indexes a browser dataset bundle", async () => {
    mockFetchFromArtifacts(createArtifactResponseMap());

    const dataset = await loadDatasetFromUrls(testDatasetDescriptor);

    expect(dataset.datasetId).toBe("test-left-stick");
    expect(dataset.inputSource).toBe("LEFT_STICK");
    expect(dataset.getOutputIdForRawCoord({ raw_x: 0, raw_y: 0 })).toBe(
      "left_stick:test"
    );
    expect(dataset.getEffectiveOutput("left_stick:test")).toMatchObject({
      effective_x: -91,
      effective_y: -91
    });
  });

  it("reports the artifact role when a fetch fails", async () => {
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);

      if (url === testDatasetDescriptor.artifacts.rawToEffective) {
        return new Response("missing", {
          status: 404,
          statusText: "Not Found"
        });
      }

      const artifact = createArtifactResponseMap().get(url);
      return new Response(JSON.stringify(artifact), {
        status: 200
      });
    });

    await expect(loadDatasetFromUrls(testDatasetDescriptor)).rejects.toMatchObject({
      artifactRole: "rawToEffective",
      artifactUrl: testDatasetDescriptor.artifacts.rawToEffective
    });
  });

  it("reports JSON parse failures with artifact context", async () => {
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);

      if (url === testDatasetDescriptor.artifacts.effectiveOutputs) {
        return new Response("{not-json", {
          status: 200
        });
      }

      const artifact = createArtifactResponseMap().get(url);
      return new Response(JSON.stringify(artifact), {
        status: 200
      });
    });

    await expect(loadDatasetFromUrls(testDatasetDescriptor)).rejects.toMatchObject({
      artifactRole: "effectiveOutputs",
      artifactUrl: testDatasetDescriptor.artifacts.effectiveOutputs
    });
  });

  it("starts every present artifact request before any response is released", async () => {
    const artifacts = createArtifactResponseMap();
    const artifactUrls = Object.values(testDatasetDescriptor.artifacts).filter(
      (url): url is string => url !== undefined
    );
    const pendingResponses = new Map<string, (response: Response) => void>();
    let resolveAllStarted!: () => void;
    const allStarted = new Promise<void>((resolve) => {
      resolveAllStarted = resolve;
    });

    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      const response = new Promise<Response>((resolve) => {
        pendingResponses.set(url, resolve);
      });
      if (pendingResponses.size === artifactUrls.length) {
        resolveAllStarted();
      }
      return response;
    });

    const loadPromise = loadDatasetFromUrls(testDatasetDescriptor);
    await allStarted;

    expect(globalThis.fetch).toHaveBeenCalledTimes(artifactUrls.length);
    expect(new Set((globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.map(([input]) => String(input)))).toEqual(
      new Set(artifactUrls)
    );

    for (const url of artifactUrls) {
      pendingResponses.get(url)?.(
        new Response(JSON.stringify(artifacts.get(url)), { status: 200 })
      );
    }
    await expect(loadPromise).resolves.toMatchObject({ datasetId: "test-left-stick" });
  });

  it("reports the earliest canonical failure when multiple requests fail", async () => {
    const artifacts = createArtifactResponseMap();
    const artifactUrls = Object.values(testDatasetDescriptor.artifacts).filter(
      (url): url is string => url !== undefined
    );
    const pendingResponses = new Map<string, (response: Response) => void>();
    let resolveAllStarted!: () => void;
    const allStarted = new Promise<void>((resolve) => {
      resolveAllStarted = resolve;
    });

    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      const response = new Promise<Response>((resolve) => {
        pendingResponses.set(url, resolve);
      });
      if (pendingResponses.size === artifactUrls.length) {
        resolveAllStarted();
      }
      return response;
    });

    const loadPromise = loadDatasetFromUrls(testDatasetDescriptor);
    await allStarted;

    for (const url of [...artifactUrls].reverse()) {
      const failed =
        url === testDatasetDescriptor.artifacts.manifest ||
        url === testDatasetDescriptor.artifacts.effectiveOutputs;
      pendingResponses.get(url)?.(
        failed
          ? new Response("missing", { status: 404, statusText: "Not Found" })
          : new Response(JSON.stringify(artifacts.get(url)), { status: 200 })
      );
    }

    await expect(loadPromise).rejects.toMatchObject({
      artifactRole: "manifest",
      artifactUrl: testDatasetDescriptor.artifacts.manifest
    });
  });

  it("wraps dataset validation errors", async () => {
    const invalidBundle = createParsedDatasetBundle({
      effectiveOutputs: {
        dataset_id: "different-dataset",
        input_source: "LEFT_STICK",
        effective_outputs: []
      }
    });
    mockFetchFromArtifacts(createArtifactResponseMap(invalidBundle));

    await expect(loadDatasetFromUrls(testDatasetDescriptor)).rejects.toThrow(
      DatasetLoadError
    );
    await expect(loadDatasetFromUrls(testDatasetDescriptor)).rejects.toThrow(
      "Dataset validation failed"
    );
  });
});

function mockFetchFromArtifacts(artifacts: Map<string, unknown>): void {
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    const artifact = artifacts.get(url);

    if (artifact === undefined) {
      return new Response("missing", {
        status: 404,
        statusText: "Not Found"
      });
    }

    return new Response(JSON.stringify(artifact), {
      status: 200
    });
  });
}
