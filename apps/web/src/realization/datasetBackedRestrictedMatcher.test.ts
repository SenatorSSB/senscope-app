import {
  directionKeyToSmashBoxResolvedDirection,
  type SmashBoxBank,
  type SmashBoxModifierButton,
  type SmashBoxParameterSet
} from "@senscope/controller-targets";
import type { IndexedDataset } from "@senscope/dataset";
import type { DirectionKey, RawCoord } from "@senscope/domain";
import {
  type SmashBoxAbstractRole,
  type SmashBoxDesiredFunctionTarget,
  type SmashBoxFunctionRoleAssignment,
  type SmashBoxRestrictedEvaluationRequirement,
  type SmashBoxRestrictedMatchContext,
  type SmashBoxRestrictedRealizationProblem,
  type SmashBoxRestrictedSearchPolicy,
  type SmashBoxRestrictedTargetMatcher,
  type SmashBoxRolePlan,
  type SmashBoxRolePlanRestrictedBridgeProblem
} from "@senscope/realization-solvers";
import { describe, expect, it } from "vitest";
import {
  createDatasetBackedRestrictedTargetMatcher,
  realizeSmashBoxRestrictedFieldsWithDatasetMatcher,
  realizeSmashBoxRolePlanRestrictedBridgeWithDatasetMatcher
} from "./datasetBackedRestrictedMatcher";

describe("createDatasetBackedRestrictedTargetMatcher", () => {
  it("matches output_id targets when dataset lookup returns the same output_id", () => {
    const matcher = createDatasetBackedRestrictedTargetMatcher({
      dataset: mockDataset({
        "69,128": "mock-right-output"
      })
    });

    expect(
      matcher(
        matchContext({
          rawCoord: { raw_x: 69, raw_y: 128 },
          target: { kind: "output_id", outputId: "mock-right-output" }
        })
      )
    ).toEqual({
      matched: true,
      matchKind: "same_output_id",
      outputId: "mock-right-output",
      notes: []
    });
  });

  it("misses output_id targets when dataset lookup returns a different output_id", () => {
    const matcher = createDatasetBackedRestrictedTargetMatcher({
      dataset: mockDataset({
        "69,128": "mock-right-output"
      })
    });

    expect(
      matcher(
        matchContext({
          rawCoord: { raw_x: 69, raw_y: 128 },
          target: { kind: "output_id", outputId: "mock-left-output" }
        })
      )
    ).toEqual({
      matched: false,
      matchKind: "custom_miss",
      outputId: "mock-right-output",
      notes: []
    });
  });

  it("returns lookup_unavailable when output_id lookup is missing", () => {
    const matcher = createDatasetBackedRestrictedTargetMatcher({
      dataset: mockDataset({})
    });

    const result = matcher(
      matchContext({
        rawCoord: { raw_x: 10, raw_y: 20 },
        target: { kind: "output_id", outputId: "missing-output" }
      })
    );

    expect(result).toMatchObject({
      matched: false,
      matchKind: "lookup_unavailable"
    });
    expect(result.notes[0]).toContain("No dataset output_id lookup is available");
  });

  it("returns exact_raw for exact raw targets", () => {
    const matcher = createDatasetBackedRestrictedTargetMatcher({
      dataset: mockDataset({})
    });

    expect(
      matcher(
        matchContext({
          rawCoord: { raw_x: 69, raw_y: 128 },
          target: { kind: "raw", rawCoord: { raw_x: 69, raw_y: 128 } }
        })
      )
    ).toEqual({
      matched: true,
      matchKind: "exact_raw",
      notes: []
    });
  });

  it("returns custom_miss for raw target mismatches", () => {
    const matcher = createDatasetBackedRestrictedTargetMatcher({
      dataset: mockDataset({})
    });

    expect(
      matcher(
        matchContext({
          rawCoord: { raw_x: 69, raw_y: 128 },
          target: { kind: "raw", rawCoord: { raw_x: 187, raw_y: 128 } }
        })
      )
    ).toEqual({
      matched: false,
      matchKind: "custom_miss",
      notes: []
    });
  });

  it("delegates custom targets to the provided customMatcher", () => {
    const customMatcher: SmashBoxRestrictedTargetMatcher = (context) => ({
      matched: context.target.kind === "custom",
      matchKind: "custom_match",
      notes: ["custom delegate matched"]
    });
    const matcher = createDatasetBackedRestrictedTargetMatcher({
      dataset: mockDataset({}),
      customMatcher
    });

    expect(
      matcher(
        matchContext({
          target: { kind: "custom", matcherId: "semantic-right" }
        })
      )
    ).toEqual({
      matched: true,
      matchKind: "custom_match",
      notes: ["custom delegate matched"]
    });
  });

  it("returns unsupported_target for custom targets without a delegate", () => {
    const matcher = createDatasetBackedRestrictedTargetMatcher({
      dataset: mockDataset({})
    });

    const result = matcher(
      matchContext({
        target: { kind: "custom", matcherId: "semantic-right" }
      })
    );

    expect(result).toMatchObject({
      matched: false,
      matchKind: "unsupported_target"
    });
    expect(result.notes[0]).toContain("No custom matcher is configured");
  });

  it("does not mutate context", () => {
    const matcher = createDatasetBackedRestrictedTargetMatcher({
      dataset: mockDataset({
        "69,128": "mock-right-output"
      })
    });
    const context = matchContext({
      rawCoord: { raw_x: 69, raw_y: 128 },
      target: { kind: "output_id", outputId: "mock-right-output" }
    });
    const before = JSON.stringify(context);

    matcher(context);

    expect(JSON.stringify(context)).toBe(before);
  });
});

describe("realizeSmashBoxRestrictedFieldsWithDatasetMatcher", () => {
  it("realizes Tilt1.x = 197 through output_id matching", () => {
    const result = realizeSmashBoxRestrictedFieldsWithDatasetMatcher({
      dataset: flipperDataset(),
      problem: {
        ...baseRestrictedProblem(),
        problemId: "flipper-output-id-restricted",
        freeFields: [
          {
            fieldId: "normal-tilt1-x",
            bank: "normal",
            path: "tiltModifiers.tilt1.x",
            valueDomain: {
              min: 0,
              max: 255
            }
          }
        ],
        evaluations: [
          outputIdRequirement({
            requirementId: "right-flipper",
            directionKey: 6,
            modifiers: ["tilt1"],
            outputId: "mock-right-output"
          }),
          outputIdRequirement({
            requirementId: "left-flipper",
            directionKey: 4,
            modifiers: ["tilt1"],
            outputId: "mock-left-output"
          })
        ]
      }
    });

    expect(result.feasibility).toBe("exact");
    expect(result.candidates[0]).toMatchObject({
      assignedValues: [
        {
          fieldId: "normal-tilt1-x",
          value: 197
        }
      ],
      failedRequired: []
    });
  });
});

describe("realizeSmashBoxRolePlanRestrictedBridgeWithDatasetMatcher", () => {
  it("realizes Tilt1.x = 197 through bridge output_id candidates", () => {
    const result = realizeSmashBoxRolePlanRestrictedBridgeWithDatasetMatcher({
      dataset: flipperDataset(),
      problem: flipperBridgeProblem()
    });

    expect(result.feasibility).toBe("realized");
    expect(result.generatedProblems[0]?.evaluations.map((item) => item.target)).toEqual([
      {
        kind: "output_id",
        outputId: "mock-right-output"
      },
      {
        kind: "output_id",
        outputId: "mock-left-output"
      }
    ]);
    expect(result.realizationResults[0]?.candidates[0]).toMatchObject({
      assignedValues: [
        {
          fieldId: "normal.tiltModifiers.tilt1.x",
          value: 197
        }
      ],
      failedRequired: []
    });
  });
});

function matchContext(
  overrides: Partial<SmashBoxRestrictedMatchContext> = {}
): SmashBoxRestrictedMatchContext {
  return {
    requirementId: "requirement-1",
    rawCoord: {
      raw_x: 128,
      raw_y: 128
    },
    target: {
      kind: "raw",
      rawCoord: {
        raw_x: 128,
        raw_y: 128
      }
    },
    ...overrides
  };
}

function flipperDataset(): IndexedDataset {
  return mockDataset({
    "69,128": "mock-right-output",
    "187,128": "mock-left-output"
  });
}

function mockDataset(outputIdsByRawCoord: Record<string, string>): IndexedDataset {
  return {
    getOutputIdForRawCoord(rawCoord: { raw_x: number; raw_y: number }) {
      return outputIdsByRawCoord[`${rawCoord.raw_x},${rawCoord.raw_y}`];
    }
  } as IndexedDataset;
}

function baseRestrictedProblem(): SmashBoxRestrictedRealizationProblem {
  return {
    problemId: "restricted-field-problem",
    baseParameterSet: createParameterSet(),
    freeFields: [],
    evaluations: [],
    searchPolicy: defaultPolicy()
  };
}

function outputIdRequirement({
  directionKey,
  modifiers,
  outputId,
  requirementId
}: {
  requirementId: string;
  directionKey: 4 | 6;
  modifiers: readonly SmashBoxModifierButton[];
  outputId: string;
}): SmashBoxRestrictedEvaluationRequirement {
  return {
    requirementId,
    label: requirementId,
    input: {
      direction: directionKeyToSmashBoxResolvedDirection(directionKey),
      modifiers
    },
    target: {
      kind: "output_id",
      outputId
    },
    required: true
  };
}

function flipperBridgeProblem(): SmashBoxRolePlanRestrictedBridgeProblem {
  return {
    problemId: "flipper-output-id-bridge",
    baseParameterSet: createParameterSet(),
    desiredFunctions: [
      functionTarget({
        functionId: "flipper-right",
        candidateId: "right-tilt",
        directionKey: 6,
        outputId: "mock-right-output"
      }),
      functionTarget({
        functionId: "flipper-left",
        candidateId: "left-tilt",
        directionKey: 4,
        outputId: "mock-left-output"
      })
    ],
    rolePlan: rolePlan(
      [role("role-1", "xy_multitilt")],
      [
        assignment({
          functionId: "flipper-right",
          candidateId: "right-tilt",
          directionKey: 6,
          roleIds: ["role-1"]
        }),
        assignment({
          functionId: "flipper-left",
          candidateId: "left-tilt",
          directionKey: 4,
          roleIds: ["role-1"]
        })
      ]
    ),
    bindings: [{ abstractRoleId: "role-1", concreteRole: "tilt1" }],
    searchPolicy: defaultPolicy(),
    bridgePolicy: {
      supportedCapabilities: ["xy_multitilt", "x_axis_linear", "y_axis_linear"],
      maxGeneratedProblems: 8,
      targetPreference: "output_id_first"
    }
  };
}

function functionTarget({
  candidateId,
  directionKey,
  functionId,
  outputId
}: {
  functionId: string;
  candidateId: string;
  directionKey: DirectionKey;
  outputId: string;
}): SmashBoxDesiredFunctionTarget {
  return {
    functionId,
    label: functionId,
    targetKind: "explicit_raw",
    required: true,
    candidates: [
      {
        candidateId,
        directionKey,
        outputId,
        acceptableCapabilities: ["xy_multitilt"]
      }
    ]
  };
}

function role(
  roleId: string,
  capability: SmashBoxAbstractRole["capability"]
): SmashBoxAbstractRole {
  return {
    roleId,
    capability,
    label: roleId
  };
}

function assignment({
  candidateId,
  directionKey,
  functionId,
  roleIds
}: {
  functionId: string;
  candidateId: string;
  directionKey: DirectionKey;
  roleIds: readonly string[];
}): SmashBoxFunctionRoleAssignment {
  return {
    functionId,
    candidateId,
    chord: {
      directionKey,
      roleIds
    },
    matchKind: "role_capability_candidate",
    notes: []
  };
}

function rolePlan(
  roles: readonly SmashBoxAbstractRole[],
  assignments: readonly SmashBoxFunctionRoleAssignment[]
): SmashBoxRolePlan {
  return {
    planId: "plan-1",
    roleCount: roles.length,
    usesMode: false,
    roles,
    assignments,
    unassignedFunctionIds: [],
    notes: [],
    score: {
      requiredFunctionsSatisfied: assignments.length,
      optionalFunctionsSatisfied: 0,
      roleCountPenalty: roles.length,
      modeUtility: 0,
      manualReviewPenalty: 0,
      totalScore: 0
    }
  };
}

function defaultPolicy(): SmashBoxRestrictedSearchPolicy {
  return {
    maxFreeFields: 2,
    maxEvaluations: 16,
    maxCandidates: 50000,
    stopAfterFirstExact: false,
    maxReturnedCandidates: 25
  };
}

type PartialBank = Partial<
  Omit<SmashBoxBank, "xModifiers" | "yModifiers" | "tiltModifiers">
> & {
  xModifiers?: Partial<SmashBoxBank["xModifiers"]>;
  yModifiers?: Partial<SmashBoxBank["yModifiers"]>;
  tiltModifiers?: Partial<SmashBoxBank["tiltModifiers"]>;
};

function createParameterSet({
  mode,
  normal
}: {
  normal?: PartialBank;
  mode?: PartialBank;
} = {}): SmashBoxParameterSet {
  return {
    normal: createBank(normal),
    mode: createBank(mode)
  };
}

function createBank(overrides: PartialBank = {}): SmashBoxBank {
  return {
    xCenter: overrides.xCenter ?? 128,
    yCenter: overrides.yCenter ?? 128,
    left: overrides.left ?? 61,
    right: overrides.right ?? 195,
    up: overrides.up ?? 255,
    down: overrides.down ?? 0,
    xModifiers: {
      x1: overrides.xModifiers?.x1 ?? 0,
      x2: overrides.xModifiers?.x2 ?? 0,
      x3: overrides.xModifiers?.x3 ?? 0
    },
    yModifiers: {
      y1Up: overrides.yModifiers?.y1Up ?? 0,
      y1Down: overrides.yModifiers?.y1Down ?? 0,
      y2Up: overrides.yModifiers?.y2Up ?? 0,
      y2Down: overrides.yModifiers?.y2Down ?? 0,
      y3Up: overrides.yModifiers?.y3Up ?? 0,
      y3Down: overrides.yModifiers?.y3Down ?? 0
    },
    tiltModifiers: {
      tilt1: {
        x: overrides.tiltModifiers?.tilt1?.x ?? 0,
        yUp: overrides.tiltModifiers?.tilt1?.yUp ?? 0,
        yDown: overrides.tiltModifiers?.tilt1?.yDown ?? 0
      },
      tilt2: {
        x: overrides.tiltModifiers?.tilt2?.x ?? 0,
        yUp: overrides.tiltModifiers?.tilt2?.yUp ?? 0,
        yDown: overrides.tiltModifiers?.tilt2?.yDown ?? 0
      },
      tilt3: {
        x: overrides.tiltModifiers?.tilt3?.x ?? 0,
        yUp: overrides.tiltModifiers?.tilt3?.yUp ?? 0,
        yDown: overrides.tiltModifiers?.tilt3?.yDown ?? 0
      }
    }
  };
}
