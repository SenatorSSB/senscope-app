import type { IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import { generateManualParamsResolverCandidateSet } from "./manualParamsResolverCandidateGenerator.js";
import {
  fixtureEntryToManualParamsResolver,
  validateManualParamsResolverFixture,
  type ManualParamsResolverFixture,
  type ManualParamsResolverFixtureEvidence,
  type ManualParamsResolverFixtureEntry
} from "./manualParamsResolverFixtures.js";
import type { TargetGeneratorDiagnostic } from "./semanticTargetCandidateSets.js";

describe("validateManualParamsResolverFixture", () => {
  it("passes a valid SPECIAL context fixture", () => {
    const result = validateManualParamsResolverFixture(testFixture());

    expect(result.valid).toBe(true);
    expect(result.diagnostics).toEqual([]);
  });

  it("reports duplicate situation IDs", () => {
    const base = testFixture();
    const fixture = testFixture({
      situations: [
        ...base.situations,
        { ...base.situations[0]!, label: "Standing duplicate" }
      ]
    });

    expect(validationCodes(fixture)).toContain("duplicate_situation_id");
  });

  it("reports bundles that reference missing situations", () => {
    const base = testFixture();
    const fixture = testFixture({
      bundles: [
        {
          ...base.bundles[0]!,
          situations: ["standing", "missing"]
        }
      ]
    });

    expect(validationCodes(fixture)).toContain("bundle_missing_situation");
  });

  it("reports resolvers that reference missing situations", () => {
    const base = testFixture();
    const fixture = testFixture({
      resolvers: [
        {
          ...base.resolvers[0]!,
          situation: "missing"
        }
      ]
    });

    expect(validationCodes(fixture)).toContain("resolver_missing_situation");
  });

  it("reports duplicate resolver IDs", () => {
    const base = testFixture();
    const fixture = testFixture({
      resolvers: [
        ...base.resolvers,
        { ...base.resolvers[0]!, situation: "airborne" }
      ]
    });

    expect(validationCodes(fixture)).toContain("duplicate_resolver_id");
  });

  it("reports resolvers without rules", () => {
    const base = testFixture();
    const fixture = testFixture({
      resolvers: [
        {
          ...base.resolvers[0]!,
          rules: []
        }
      ]
    });

    expect(validationCodes(fixture)).toContain("resolver_without_rules");
  });

  it("warns for duplicate rule priorities", () => {
    const base = testFixture();
    const fixture = testFixture({
      resolvers: [
        {
          ...base.resolvers[0]!,
          rules: [
            rule({ ruleId: "a-side", priority: 10 }),
            rule({ ruleId: "b-side", priority: 10 })
          ]
        }
      ]
    });
    const result = validateManualParamsResolverFixture(fixture);

    expect(result.valid).toBe(true);
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        severity: "warning",
        code: "duplicate_rule_priority"
      })
    ]);
  });

  it("reports missing evidence references", () => {
    const base = testFixture();
    const fixture = testFixture({
      resolvers: [
        {
          ...base.resolvers[0]!,
          evidenceRefs: ["missing-evidence"]
        }
      ]
    });

    expect(validationCodes(fixture)).toContain("missing_evidence_ref");
  });

  it("reports duplicate evidence IDs", () => {
    const base = testFixture();
    const fixture = testFixture({
      evidence: [
        ...base.evidence,
        {
          ...base.evidence[0]!,
          evidence: {
            kind: "manual_in_game_test",
            testId: "duplicate",
            observedOutcome: "weak Side-B",
            context: { game: "SSBU", inputSource: "LEFT_STICK", situation: "standing" }
          }
        } satisfies ManualParamsResolverFixtureEvidence
      ]
    });

    expect(validationCodes(fixture)).toContain("duplicate_evidence_id");
  });

  it("reports unsupported input sources", () => {
    const fixture = {
      ...testFixture(),
      inputSource: "RIGHT_STICK"
    } as unknown as ManualParamsResolverFixture;

    expect(validationCodes(fixture)).toContain("unsupported_input_source");
  });

  it("reports unsupported action families", () => {
    const base = testFixture();
    const fixture = testFixture({
      resolvers: [
        {
          ...base.resolvers[0]!,
          actionFamily: "ATTACK"
        } as unknown as ManualParamsResolverFixtureEntry
      ]
    });

    expect(validationCodes(fixture)).toContain("unsupported_action_family");
  });

  it("requires fixtureVersion to be a positive integer", () => {
    expect(validationCodes(testFixture({ fixtureVersion: 0 }))).toContain(
      "fixture_version_invalid"
    );
    expect(validationCodes(testFixture({ fixtureVersion: 1.5 }))).toContain(
      "fixture_version_invalid"
    );
  });

  it("rejects stored ANY outcomes", () => {
    const base = testFixture();
    const fixture = testFixture({
      resolvers: [
        {
          ...base.resolvers[0]!,
          rules: [
            rule({
              outcome: {
                family: "SPECIAL",
                direction: "SIDE",
                strength: "ANY"
              } as never
            })
          ]
        }
      ]
    });

    expect(validationCodes(fixture)).toContain("stored_outcome_any_not_allowed");
  });

  it("requires validation metadata", () => {
    const base = testFixture();
    const fixture = testFixture({
      resolvers: [
        {
          ...base.resolvers[0]!,
          validation: undefined
        } as unknown as ManualParamsResolverFixtureEntry
      ]
    });

    expect(validationCodes(fixture)).toContain("missing_validation");
  });
});

describe("fixtureEntryToManualParamsResolver", () => {
  it("converts fixture entries into A18 runtime resolvers", () => {
    const fixture = testFixture();
    const entry = fixture.resolvers[0]!;
    const result = fixtureEntryToManualParamsResolver({ fixture, entry });

    expect(result.diagnostics).toEqual([]);
    expect(result.resolver).toMatchObject({
      resolverId: "special-standing",
      game: "SSBU",
      gameVersion: "13.0.1",
      inputSource: "LEFT_STICK",
      situation: "standing",
      actionFamily: "SPECIAL",
      validation: entry.validation
    });
    expect(result.resolver?.rules).toEqual(entry.rules);
    expect(result.resolver?.evidence).toEqual([fixture.evidence[0]!.evidence]);
    expect(result.resolver?.notes).toContain("fixture note");
    expect(result.resolver?.notes).toContain("standing note");
  });

  it("returns diagnostics and still returns a resolver for missing evidence refs", () => {
    const fixture = testFixture();
    const result = fixtureEntryToManualParamsResolver({
      fixture,
      entry: {
        ...fixture.resolvers[0]!,
        evidenceRefs: ["standing-manual-test", "missing-evidence"]
      }
    });

    expect(result.resolver).toBeDefined();
    expect(result.resolver?.evidence).toEqual([fixture.evidence[0]!.evidence]);
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        severity: "error",
        code: "missing_evidence_ref"
      })
    ]);
  });

  it("does not mutate fixture or entry inputs", () => {
    const fixture = testFixture();
    const entry = fixture.resolvers[0]!;
    const before = JSON.stringify({ fixture, entry });

    fixtureEntryToManualParamsResolver({ fixture, entry });

    expect(JSON.stringify({ fixture, entry })).toBe(before);
  });

  it("feeds a converted standing resolver into the A18 generator", () => {
    const fixture = testFixture();
    const result = fixtureEntryToManualParamsResolver({
      fixture,
      entry: fixture.resolvers[0]!
    });

    const generated = generateManualParamsResolverCandidateSet(
      mockDataset(),
      {
        requestId: "standing-side",
        label: "Standing weak Side-B",
        resolver: result.resolver!,
        outcomeRequest: { family: "SPECIAL", direction: "SIDE", strength: "WEAK" },
        acceptableCapabilities: ["xy_multitilt"]
      }
    );

    expect(generated.candidateSet?.candidates.map((candidate) => candidate.outputId)).toEqual([
      "shared-output"
    ]);
    expect(generated.candidateSet?.context.situation).toBe("standing");
  });

  it("feeds a converted airborne resolver into the A18 generator", () => {
    const fixture = testFixture();
    const airborne = fixture.resolvers.find(
      (resolver: ManualParamsResolverFixtureEntry) => resolver.situation === "airborne"
    )!;
    const result = fixtureEntryToManualParamsResolver({ fixture, entry: airborne });

    const generated = generateManualParamsResolverCandidateSet(
      mockDataset(),
      {
        requestId: "airborne-down",
        label: "Airborne Down-B",
        resolver: result.resolver!,
        outcomeRequest: { family: "SPECIAL", direction: "DOWN" },
        acceptableCapabilities: ["xy_multitilt"]
      }
    );

    expect(generated.candidateSet?.candidates.map((candidate) => candidate.outputId)).toEqual([
      "shared-output"
    ]);
    expect(generated.candidateSet?.context.situation).toBe("airborne");
  });

  it("keeps standing, crouching, and airborne contexts distinct", () => {
    const fixture = testFixture();
    const generatedSituations = fixture.resolvers.map(
      (entry: ManualParamsResolverFixtureEntry) => {
        const result = fixtureEntryToManualParamsResolver({ fixture, entry });
        const direction = entry.situation === "airborne" ? "DOWN" : "SIDE";
        const generated = generateManualParamsResolverCandidateSet(mockDataset(), {
          requestId: `${entry.situation}-special`,
          label: entry.label,
          resolver: result.resolver!,
          outcomeRequest: { family: "SPECIAL", direction, strength: "ANY" },
          acceptableCapabilities: ["xy_multitilt"]
        });
        return generated.candidateSet?.context.situation;
      }
    );

    expect(generatedSituations).toEqual(["standing", "crouching", "airborne"]);
  });
});

function validationCodes(
  fixture: ManualParamsResolverFixture
): readonly string[] {
  return validateManualParamsResolverFixture(fixture).diagnostics.map(
    (diagnostic: TargetGeneratorDiagnostic) => diagnostic.code
  );
}

function testFixture(
  overrides: Partial<ManualParamsResolverFixture> = {}
): ManualParamsResolverFixture {
  return {
    fixtureId: "manual-params-resolver-test-fixture",
    fixtureVersion: 1,
    label: "Manual params resolver test fixture",
    description: "Tiny SPECIAL context fixture for A19 source validation.",
    game: "SSBU",
    gameVersion: "13.0.1",
    inputSource: "LEFT_STICK",
    situations: [
      situation("standing", "Standing"),
      situation("crouching", "Crouching"),
      situation("airborne", "Airborne")
    ],
    bundles: [
      {
        bundleId: "special_action_common_contexts",
        label: "Common special-action contexts",
        tier: "CORE",
        defaultVisible: true,
        situations: ["standing", "crouching", "airborne"],
        actionFamilies: ["SPECIAL"],
        intendedUse:
          "Check common grounded and airborne contexts for special action selection.",
        notes: []
      }
    ],
    evidence: [
      evidence("standing-manual-test", "standing", "weak Side-B"),
      evidence("crouching-manual-test", "crouching", "weak Side-B"),
      evidence("airborne-manual-test", "airborne", "Down-B")
    ],
    resolvers: [
      resolver("special-standing", "standing", "standing-manual-test", "SIDE", "WEAK"),
      resolver("special-crouching", "crouching", "crouching-manual-test", "SIDE", "WEAK"),
      resolver("special-airborne", "airborne", "airborne-manual-test", "DOWN")
    ],
    notes: ["fixture note"],
    ...overrides
  };
}

function situation(situationId: string, label: string) {
  return {
    situationId,
    label,
    tier: "CORE" as const,
    defaultVisible: true,
    applicableActionFamilies: ["SPECIAL"] as const,
    notes: []
  };
}

function evidence(evidenceId: string, situation: string, observedOutcome: string) {
  return {
    evidenceId,
    evidence: {
      kind: "manual_in_game_test" as const,
      testId: evidenceId,
      observedOutcome,
      outputId: "shared-output",
      context: {
        game: "SSBU" as const,
        inputSource: "LEFT_STICK" as const,
        situation,
        actionFamily: "SPECIAL"
      },
      notes: ["manual/test evidence"]
    }
  };
}

function resolver(
  resolverId: string,
  situation: string,
  evidenceRef: string,
  direction: "SIDE" | "DOWN",
  strength?: "WEAK"
): ManualParamsResolverFixtureEntry {
  return {
    resolverId,
    label: `${situation} special resolver`,
    situation,
    actionFamily: "SPECIAL",
    rules: [
      rule({
        outcome: {
          family: "SPECIAL",
          direction,
          ...(strength === undefined ? {} : { strength })
        }
      })
    ],
    evidenceRefs: [evidenceRef],
    validation: {
      status: "manual_evidence",
      represents: "final_outcome",
      scope: "output_id_set",
      notes: ["test fixture validation"]
    },
    notes: [`${situation} note`]
  };
}

function rule(
  overrides: Partial<ManualParamsResolverFixtureEntry["rules"][number]> = {}
): ManualParamsResolverFixtureEntry["rules"][number] {
  return {
    ruleId: "shared-output-rule",
    label: "Shared output rule",
    priority: 10,
    predicate: { kind: "output_id_set", outputIds: ["shared-output"] },
    outcome: { family: "SPECIAL", direction: "SIDE", strength: "WEAK" },
    represents: "final_outcome",
    notes: [],
    ...overrides
  };
}

function mockDataset(): IndexedDataset {
  return {
    datasetId: "mock-dataset",
    effectiveOutputs: [{ output_id: "shared-output" }]
  } as unknown as IndexedDataset;
}
