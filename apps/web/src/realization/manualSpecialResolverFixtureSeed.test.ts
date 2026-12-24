import type { IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import { generateManualParamsResolverCandidateSet } from "./manualParamsResolverCandidateGenerator";
import {
  fixtureEntryToManualParamsResolver,
  validateManualParamsResolverFixture
} from "./manualParamsResolverFixtures";
import {
  knownSpecialRegionOutputIds,
  manualSpecialResolverFixtureSeed
} from "./manualSpecialResolverFixtureSeed";

describe("manualSpecialResolverFixtureSeed", () => {
  it("validates successfully", () => {
    expect(validateManualParamsResolverFixture(manualSpecialResolverFixtureSeed)).toEqual({
      valid: true,
      diagnostics: []
    });
  });

  it("has standing, crouching, and airborne situations", () => {
    expect(
      manualSpecialResolverFixtureSeed.situations.map(
        (situation) => situation.situationId
      )
    ).toEqual(["standing", "crouching", "airborne"]);
  });

  it("has the common SPECIAL situation bundle", () => {
    expect(manualSpecialResolverFixtureSeed.bundles).toEqual([
      expect.objectContaining({
        bundleId: "special_action_common_contexts",
        situations: ["standing", "crouching", "airborne"],
        actionFamilies: ["SPECIAL"]
      })
    ]);
  });

  it("uses the exact documented output_id seed", () => {
    expect(knownSpecialRegionOutputIds).toEqual(["left_stick:09580"]);
    expect(
      manualSpecialResolverFixtureSeed.notes.some((note) =>
        note.includes("broader Side-B/Down-B region output_id membership remains unresolved")
      )
    ).toBe(true);
  });

  it("resolves evidence refs for every resolver", () => {
    for (const entry of manualSpecialResolverFixtureSeed.resolvers) {
      const result = fixtureEntryToManualParamsResolver({
        fixture: manualSpecialResolverFixtureSeed,
        entry
      });

      expect(result.diagnostics).toEqual([]);
      expect(result.resolver?.evidence.length).toBe(entry.evidenceRefs.length);
    }
  });

  it("converts each resolver to the A18 runtime resolver shape", () => {
    const converted = manualSpecialResolverFixtureSeed.resolvers.map((entry) =>
      fixtureEntryToManualParamsResolver({
        fixture: manualSpecialResolverFixtureSeed,
        entry
      }).resolver
    );

    expect(converted.map((resolver) => resolver?.situation)).toEqual([
      "standing",
      "crouching",
      "airborne"
    ]);
    expect(converted.every((resolver) => resolver?.actionFamily === "SPECIAL")).toBe(
      true
    );
    expect(
      converted.every(
        (resolver) => resolver?.validation.scope === "single_output_id"
      )
    ).toBe(true);
  });

  it("standing resolver emits weak Side-B candidates", () => {
    const generated = generateForSituation("standing", {
      family: "SPECIAL",
      direction: "SIDE",
      strength: "WEAK"
    });

    expect(generated.candidateSet?.candidates.map((candidate) => candidate.outputId)).toEqual([
      "left_stick:09580"
    ]);
  });

  it("crouching resolver emits weak Side-B candidates", () => {
    const generated = generateForSituation("crouching", {
      family: "SPECIAL",
      direction: "SIDE",
      strength: "WEAK"
    });

    expect(generated.candidateSet?.candidates.map((candidate) => candidate.outputId)).toEqual([
      "left_stick:09580"
    ]);
  });

  it("airborne resolver emits Down-B candidates", () => {
    const generated = generateForSituation("airborne", {
      family: "SPECIAL",
      direction: "DOWN"
    });

    expect(generated.candidateSet?.candidates.map((candidate) => candidate.outputId)).toEqual([
      "left_stick:09580"
    ]);
  });

  it("the same output_id resolves differently by context", () => {
    const standing = generateForSituation("standing", {
      family: "SPECIAL",
      direction: "SIDE",
      strength: "WEAK"
    });
    const airborne = generateForSituation("airborne", {
      family: "SPECIAL",
      direction: "DOWN"
    });

    expect(standing.candidateSet?.context.situation).toBe("standing");
    expect(airborne.candidateSet?.context.situation).toBe("airborne");
    expect(standing.candidateSet?.candidates[0]?.outputId).toBe(
      airborne.candidateSet?.candidates[0]?.outputId
    );
  });

  it("Side-B ANY request matches standing and crouching weak Side-B", () => {
    const standing = generateForSituation("standing", {
      family: "SPECIAL",
      direction: "SIDE",
      strength: "ANY"
    });
    const crouching = generateForSituation("crouching", {
      family: "SPECIAL",
      direction: "SIDE",
      strength: "ANY"
    });

    expect(standing.candidateSet?.candidates.map((candidate) => candidate.outputId)).toEqual([
      "left_stick:09580"
    ]);
    expect(crouching.candidateSet?.candidates.map((candidate) => candidate.outputId)).toEqual([
      "left_stick:09580"
    ]);
  });
});

function generateForSituation(
  situation: "standing" | "crouching" | "airborne",
  outcomeRequest: Parameters<typeof generateManualParamsResolverCandidateSet>[1]["outcomeRequest"]
) {
  const entry = manualSpecialResolverFixtureSeed.resolvers.find(
    (resolver) => resolver.situation === situation
  );
  if (entry === undefined) {
    throw new Error(`Missing resolver for ${situation}`);
  }

  const conversion = fixtureEntryToManualParamsResolver({
    fixture: manualSpecialResolverFixtureSeed,
    entry
  });
  if (conversion.resolver === undefined) {
    throw new Error(`Unable to convert resolver for ${situation}`);
  }

  return generateManualParamsResolverCandidateSet(mockDataset(), {
    requestId: `${situation}-special`,
    label: `${situation} SPECIAL`,
    resolver: conversion.resolver,
    outcomeRequest,
    acceptableCapabilities: ["xy_multitilt"]
  });
}

function mockDataset(): IndexedDataset {
  return {
    datasetId: "mock-dataset",
    effectiveOutputs: [{ output_id: "left_stick:09580" }]
  } as unknown as IndexedDataset;
}
