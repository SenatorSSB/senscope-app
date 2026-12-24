import type { IndexedDataset } from "@senscope/dataset";
import {
  fixtureEntryToManualParamsResolver,
  type ManualParamsResolverFixture
} from "./manualParamsResolverFixtures";
import {
  generateManualParamsResolverCandidateSet,
  type SpecialFunctionRequest
} from "./manualParamsResolverCandidateGenerator";
import {
  knownSpecialRegionOutputIds,
  manualSpecialResolverFixtureSeed
} from "./manualSpecialResolverFixtureSeed";
import type {
  SemanticTargetCandidateSet,
  SemanticTargetRealizationDiagnostic
} from "./semanticTargetCandidateSets";

export type ManualSpecialResolverScenario = {
  scenarioId: string;
  label: string;
  fixtureId: string;
  situation: string;
  request: SpecialFunctionRequest;
  expectedOutputIds: readonly string[];
  expectedNoOutputIds?: readonly string[];
  notes: readonly string[];
};

export type ManualSpecialResolverScenarioResult = {
  scenario: ManualSpecialResolverScenario;
  candidateSet?: SemanticTargetCandidateSet;
  diagnostics: readonly SemanticTargetRealizationDiagnostic[];
};

const singleOutputSeedNotes = [
  "A26 recorded blocked expansion; scenarios intentionally use the A20 single-output seed.",
  "These scenarios are regression fixtures, not production semantic coverage."
] as const;

export const manualSpecialResolverScenarios = [
  {
    scenarioId: "standing-side-b-weak",
    label: "Standing weak Side-B",
    fixtureId: manualSpecialResolverFixtureSeed.fixtureId,
    situation: "standing",
    request: { family: "SPECIAL", direction: "SIDE", strength: "WEAK" },
    expectedOutputIds: knownSpecialRegionOutputIds,
    expectedNoOutputIds: [],
    notes: [
      ...singleOutputSeedNotes,
      "Standing context resolves left_stick:09580 to weak Side-B."
    ]
  },
  {
    scenarioId: "crouching-side-b-weak",
    label: "Crouching weak Side-B",
    fixtureId: manualSpecialResolverFixtureSeed.fixtureId,
    situation: "crouching",
    request: { family: "SPECIAL", direction: "SIDE", strength: "WEAK" },
    expectedOutputIds: knownSpecialRegionOutputIds,
    expectedNoOutputIds: [],
    notes: [
      ...singleOutputSeedNotes,
      "Crouching context resolves left_stick:09580 to weak Side-B."
    ]
  },
  {
    scenarioId: "airborne-down-b",
    label: "Airborne Down-B",
    fixtureId: manualSpecialResolverFixtureSeed.fixtureId,
    situation: "airborne",
    request: { family: "SPECIAL", direction: "DOWN" },
    expectedOutputIds: knownSpecialRegionOutputIds,
    expectedNoOutputIds: [],
    notes: [
      ...singleOutputSeedNotes,
      "Airborne context resolves left_stick:09580 to Down-B."
    ]
  },
  {
    scenarioId: "standing-side-b-any",
    label: "Standing Side-B any strength",
    fixtureId: manualSpecialResolverFixtureSeed.fixtureId,
    situation: "standing",
    request: { family: "SPECIAL", direction: "SIDE", strength: "ANY" },
    expectedOutputIds: knownSpecialRegionOutputIds,
    expectedNoOutputIds: [],
    notes: [
      ...singleOutputSeedNotes,
      "ANY strength requests intentionally match the weak Side-B seed outcome."
    ]
  },
  {
    scenarioId: "airborne-side-b-negative",
    label: "Airborne Side-B negative control",
    fixtureId: manualSpecialResolverFixtureSeed.fixtureId,
    situation: "airborne",
    request: { family: "SPECIAL", direction: "SIDE", strength: "ANY" },
    expectedOutputIds: [],
    expectedNoOutputIds: knownSpecialRegionOutputIds,
    notes: [
      ...singleOutputSeedNotes,
      "Airborne left_stick:09580 should not emit Side-B from this fixture."
    ]
  },
  {
    scenarioId: "standing-down-b-negative",
    label: "Standing Down-B negative control",
    fixtureId: manualSpecialResolverFixtureSeed.fixtureId,
    situation: "standing",
    request: { family: "SPECIAL", direction: "DOWN" },
    expectedOutputIds: [],
    expectedNoOutputIds: knownSpecialRegionOutputIds,
    notes: [
      ...singleOutputSeedNotes,
      "Standing left_stick:09580 should not emit Down-B from this fixture."
    ]
  }
] as const satisfies readonly ManualSpecialResolverScenario[];

export function runManualSpecialResolverScenario(args: {
  fixture?: ManualParamsResolverFixture;
  dataset: IndexedDataset;
  scenario: ManualSpecialResolverScenario;
}): ManualSpecialResolverScenarioResult {
  const fixture = args.fixture ?? manualSpecialResolverFixtureSeed;
  const entry = fixture.resolvers.find(
    (resolver) => resolver.situation === args.scenario.situation
  );

  if (entry === undefined) {
    return {
      scenario: cloneScenario(args.scenario),
      diagnostics: [
        {
          severity: "error",
          code: "scenario_resolver_not_found",
          message: `Scenario ${args.scenario.scenarioId} references missing situation ${args.scenario.situation}.`
        }
      ]
    };
  }

  const conversion = fixtureEntryToManualParamsResolver({ fixture, entry });
  if (conversion.resolver === undefined) {
    return {
      scenario: cloneScenario(args.scenario),
      diagnostics: conversion.diagnostics
    };
  }

  const result = generateManualParamsResolverCandidateSet(args.dataset, {
    requestId: args.scenario.scenarioId,
    label: args.scenario.label,
    resolver: conversion.resolver,
    outcomeRequest: args.scenario.request,
    acceptableCapabilities: ["xy_multitilt"],
    candidateSetId: `manual-special-scenario:${args.scenario.scenarioId}`,
    tags: ["manual-special-scenario"],
    notes: [...args.scenario.notes]
  });

  return {
    scenario: cloneScenario(args.scenario),
    ...(result.candidateSet === undefined ? {} : { candidateSet: result.candidateSet }),
    diagnostics: [...conversion.diagnostics, ...result.diagnostics]
  };
}

function cloneScenario(
  scenario: ManualSpecialResolverScenario
): ManualSpecialResolverScenario {
  return {
    ...scenario,
    request: { ...scenario.request },
    expectedOutputIds: [...scenario.expectedOutputIds],
    ...(scenario.expectedNoOutputIds === undefined
      ? {}
      : { expectedNoOutputIds: [...scenario.expectedNoOutputIds] }),
    notes: [...scenario.notes]
  };
}
