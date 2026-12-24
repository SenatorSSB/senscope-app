import type {
  SmashBoxBank,
  SmashBoxParameterSet
} from "@senscope/controller-targets";
import type { DirectionKey } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import {
  realizeSmashBoxRolePlanRestrictedBridge,
  type SmashBoxAbstractRole,
  type SmashBoxDesiredFunctionTarget,
  type SmashBoxFunctionRoleAssignment,
  type SmashBoxRolePlan,
  type SmashBoxRolePlanBinding,
  type SmashBoxRolePlanRestrictedBridgeProblem,
  type SmashBoxRestrictedSearchPolicy,
  type SmashBoxRestrictedTargetMatcher
} from "./index.js";

describe("realizeSmashBoxRolePlanRestrictedBridge", () => {
  it("bridges xy_multitilt role bound to tilt1 into an A10 restricted problem", () => {
    const result = realizeSmashBoxRolePlanRestrictedBridge(flipperBridgeProblem());

    expect(result.feasibility).toBe("realized");
    expect(result.generatedProblems[0]).toMatchObject({
      problemId: "flipper-bridge:restricted",
      freeFields: [
        {
          fieldId: "normal.tiltModifiers.tilt1.x",
          bank: "normal",
          path: "tiltModifiers.tilt1.x"
        }
      ],
      requirementIds: ["flipper-right:right-tilt", "flipper-left:left-tilt"]
    });
  });

  it("solves flipper bridge and returns tilt1.x = 197", () => {
    const result = realizeSmashBoxRolePlanRestrictedBridge(flipperBridgeProblem());

    expect(result.realizationResults[0]?.feasibility).toBe("exact");
    expect(result.realizationResults[0]?.candidates[0]).toMatchObject({
      assignedValues: [
        {
          fieldId: "normal.tiltModifiers.tilt1.x",
          value: 197
        }
      ],
      satisfiedRequired: 2,
      failedRequired: []
    });
  });

  it("maps direction 6 + xy_multitilt to a tilt1 evaluation input", () => {
    const result = realizeSmashBoxRolePlanRestrictedBridge(flipperBridgeProblem());

    expect(result.generatedProblems[0]?.evaluations[0]?.input).toEqual({
      direction: {
        left: false,
        right: true,
        up: false,
        down: false
      },
      modifiers: ["tilt1"]
    });
  });

  it("maps mode + xy_multitilt chord to mode and tilt1 evaluation input", () => {
    const result = realizeSmashBoxRolePlanRestrictedBridge(
      bridgeProblem({
        desiredFunctions: [
          functionTarget({
            functionId: "mode-flipper",
            candidateId: "mode-right",
            directionKey: 6,
            rawCoord: {
              raw_x: 69,
              raw_y: 128
            },
            acceptableCapabilities: ["xy_multitilt", "mode_bank_switch"]
          })
        ],
        roles: [
          role("role-1", "xy_multitilt"),
          role("role-mode", "mode_bank_switch")
        ],
        bindings: [
          { abstractRoleId: "role-1", concreteRole: "tilt1" },
          { abstractRoleId: "role-mode", concreteRole: "mode" }
        ],
        assignments: [
          assignment({
            functionId: "mode-flipper",
            candidateId: "mode-right",
            directionKey: 6,
            roleIds: ["role-mode", "role-1"]
          })
        ]
      })
    );

    expect(result.generatedProblems[0]?.evaluations[0]?.input.modifiers).toEqual([
      "mode",
      "tilt1"
    ]);
  });

  it("generates x field for left/right directions", () => {
    expect(pathsForSingleRole("xy_multitilt", "tilt1", 6)).toEqual([
      "tiltModifiers.tilt1.x"
    ]);
    expect(pathsForSingleRole("xy_multitilt", "tilt1", 4)).toEqual([
      "tiltModifiers.tilt1.x"
    ]);
  });

  it("generates yUp field for up directions", () => {
    expect(pathsForSingleRole("xy_multitilt", "tilt1", 8)).toEqual([
      "tiltModifiers.tilt1.yUp"
    ]);
  });

  it("generates yDown field for down directions", () => {
    expect(pathsForSingleRole("xy_multitilt", "tilt1", 2)).toEqual([
      "tiltModifiers.tilt1.yDown"
    ]);
  });

  it("generates both x and yUp for up-right/up-left diagonals", () => {
    expect(pathsForSingleRole("xy_multitilt", "tilt1", 9)).toEqual([
      "tiltModifiers.tilt1.x",
      "tiltModifiers.tilt1.yUp"
    ]);
    expect(pathsForSingleRole("xy_multitilt", "tilt1", 7)).toEqual([
      "tiltModifiers.tilt1.x",
      "tiltModifiers.tilt1.yUp"
    ]);
  });

  it("generates both x and yDown for down-right/down-left diagonals", () => {
    expect(pathsForSingleRole("xy_multitilt", "tilt1", 3)).toEqual([
      "tiltModifiers.tilt1.x",
      "tiltModifiers.tilt1.yDown"
    ]);
    expect(pathsForSingleRole("xy_multitilt", "tilt1", 1)).toEqual([
      "tiltModifiers.tilt1.x",
      "tiltModifiers.tilt1.yDown"
    ]);
  });

  it("x_axis_linear bound to x1 generates xModifiers.x1 when X axis is active", () => {
    expect(pathsForSingleRole("x_axis_linear", "x1", 6)).toEqual([
      "xModifiers.x1"
    ]);
  });

  it("y_axis_linear bound to y1 generates yModifiers.y1Up/y1Down as direction requires", () => {
    expect(pathsForSingleRole("y_axis_linear", "y1", 8)).toEqual([
      "yModifiers.y1Up"
    ]);
    expect(pathsForSingleRole("y_axis_linear", "y1", 2)).toEqual([
      "yModifiers.y1Down"
    ]);
  });

  it("reports missing_role_binding", () => {
    const result = realizeSmashBoxRolePlanRestrictedBridge(
      flipperBridgeProblem({
        bindings: []
      })
    );

    expect(result.feasibility).toBe("unsupported");
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      "missing_role_binding"
    );
  });

  it("reports incompatible_role_binding", () => {
    const result = realizeSmashBoxRolePlanRestrictedBridge(
      flipperBridgeProblem({
        bindings: [{ abstractRoleId: "role-1", concreteRole: "x1" }]
      })
    );

    expect(result.feasibility).toBe("unsupported");
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      "incompatible_role_binding"
    );
  });

  it("reports unsupported_candidate_without_match_target", () => {
    const result = realizeSmashBoxRolePlanRestrictedBridge(
      bridgeProblem({
        desiredFunctions: [
          functionTarget({
            functionId: "no-raw",
            candidateId: "candidate-without-raw",
            directionKey: 6,
            rawCoord: undefined,
            acceptableCapabilities: ["xy_multitilt"]
          })
        ],
        assignments: [
          assignment({
            functionId: "no-raw",
            candidateId: "candidate-without-raw",
            directionKey: 6,
            roleIds: ["role-1"]
          })
        ]
      })
    );

    expect(result.feasibility).toBe("unsupported");
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      "unsupported_candidate_without_match_target"
    );
  });

  it("raw_first uses rawCoord when both rawCoord and outputId exist", () => {
    const result = realizeSmashBoxRolePlanRestrictedBridge(
      bridgeProblemWithTargetCandidate({
        rawCoord: {
          raw_x: 69,
          raw_y: 128
        },
        outputId: "mock-output-flipper-right",
        bridgePolicy: {
          supportedCapabilities: ["xy_multitilt", "x_axis_linear", "y_axis_linear"],
          maxGeneratedProblems: 8,
          targetPreference: "raw_first"
        }
      })
    );

    expect(result.generatedProblems[0]?.evaluations[0]?.target).toEqual({
      kind: "raw",
      rawCoord: {
        raw_x: 69,
        raw_y: 128
      }
    });
  });

  it("output_id_first uses outputId when both rawCoord and outputId exist", () => {
    const result = realizeSmashBoxRolePlanRestrictedBridge(
      bridgeProblemWithTargetCandidate({
        rawCoord: {
          raw_x: 69,
          raw_y: 128
        },
        outputId: "mock-output-flipper-right",
        bridgePolicy: {
          supportedCapabilities: ["xy_multitilt", "x_axis_linear", "y_axis_linear"],
          maxGeneratedProblems: 8,
          targetPreference: "output_id_first"
        }
      })
    );

    expect(result.generatedProblems[0]?.evaluations[0]?.target).toEqual({
      kind: "output_id",
      outputId: "mock-output-flipper-right"
    });
  });

  it("candidate with only outputId creates output_id target", () => {
    const result = realizeSmashBoxRolePlanRestrictedBridge(
      bridgeProblemWithTargetCandidate({
        rawCoord: undefined,
        outputId: "mock-output-flipper-right"
      })
    );

    expect(result.generatedProblems[0]?.evaluations[0]?.target).toEqual({
      kind: "output_id",
      outputId: "mock-output-flipper-right"
    });
  });

  it("bridge passes targetMatcher through to restricted realizer", () => {
    const seenRawCoords: string[] = [];
    const result = realizeSmashBoxRolePlanRestrictedBridge(
      bridgeProblemWithTargetCandidate({
        rawCoord: undefined,
        outputId: "mock-output-flipper-right",
        targetMatcher: (context) => {
          seenRawCoords.push(`${context.rawCoord.raw_x},${context.rawCoord.raw_y}`);
          return fakeOutputIdMatcher(context);
        }
      })
    );

    expect(result.feasibility).toBe("realized");
    expect(seenRawCoords).toContain("69,128");
  });

  it("output_id bridge can solve with fake matcher", () => {
    const result = realizeSmashBoxRolePlanRestrictedBridge(
      bridgeProblemWithTargetCandidate({
        rawCoord: undefined,
        outputId: "mock-output-flipper-right",
        targetMatcher: fakeOutputIdMatcher
      })
    );

    expect(result.feasibility).toBe("realized");
    expect(result.realizationResults[0]?.candidates[0]).toMatchObject({
      assignedValues: [
        {
          fieldId: "normal.tiltModifiers.tilt1.x",
          value: 197
        }
      ],
      failedRequired: []
    });
    expect(result.realizationResults[0]?.candidates[0]?.evaluated[0]).toMatchObject({
      matched: true,
      matchKind: "same_output_id",
      outputId: "mock-output-flipper-right"
    });
  });

  it("reports unsupported_mode_field_generation for mode-alone numeric solving", () => {
    const result = realizeSmashBoxRolePlanRestrictedBridge(
      bridgeProblem({
        desiredFunctions: [
          functionTarget({
            functionId: "mode-alone",
            candidateId: "mode-neutral",
            directionKey: 5,
            rawCoord: {
              raw_x: 140,
              raw_y: 128
            },
            acceptableCapabilities: ["mode_bank_switch"]
          })
        ],
        roles: [role("role-mode", "mode_bank_switch")],
        bindings: [{ abstractRoleId: "role-mode", concreteRole: "mode" }],
        assignments: [
          assignment({
            functionId: "mode-alone",
            candidateId: "mode-neutral",
            directionKey: 5,
            roleIds: ["role-mode"]
          })
        ]
      })
    );

    expect(result.feasibility).toBe("unsupported");
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      "unsupported_mode_field_generation"
    );
  });

  it("does not mutate base parameter set, role plan, desired functions, or bindings", () => {
    const problem = flipperBridgeProblem();
    const before = JSON.stringify({
      baseParameterSet: problem.baseParameterSet,
      rolePlan: problem.rolePlan,
      desiredFunctions: problem.desiredFunctions,
      bindings: problem.bindings
    });

    realizeSmashBoxRolePlanRestrictedBridge(problem);

    expect(
      JSON.stringify({
        baseParameterSet: problem.baseParameterSet,
        rolePlan: problem.rolePlan,
        desiredFunctions: problem.desiredFunctions,
        bindings: problem.bindings
      })
    ).toBe(before);
  });

  it("respects A10 search cap behavior", () => {
    const result = realizeSmashBoxRolePlanRestrictedBridge(
      flipperBridgeProblem({
        searchPolicy: {
          ...defaultPolicy(),
          maxCandidates: 1
        }
      })
    );

    expect(result.feasibility).toBe("unknown_not_exhaustive");
    expect(result.realizationResults[0]?.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      "search_space_exceeds_cap"
    );
  });
});

function pathsForSingleRole(
  capability: SmashBoxAbstractRole["capability"],
  concreteRole: SmashBoxRolePlanBinding["concreteRole"],
  directionKey: DirectionKey
): string[] {
  const result = realizeSmashBoxRolePlanRestrictedBridge(
    bridgeProblem({
      desiredFunctions: [
        functionTarget({
          functionId: "function-1",
          candidateId: "candidate-1",
          directionKey,
          rawCoord: {
            raw_x: 128,
            raw_y: 128
          },
          acceptableCapabilities: [capability]
        })
      ],
      roles: [role("role-1", capability)],
      bindings: [{ abstractRoleId: "role-1", concreteRole }],
      assignments: [
        assignment({
          functionId: "function-1",
          candidateId: "candidate-1",
          directionKey,
          roleIds: ["role-1"]
        })
      ]
    })
  );

  return result.generatedProblems[0]?.freeFields.map((field) => field.path) ?? [];
}

function bridgeProblemWithTargetCandidate({
  bridgePolicy,
  outputId,
  rawCoord,
  targetMatcher
}: {
  rawCoord:
    | SmashBoxDesiredFunctionTarget["candidates"][number]["rawCoord"]
    | undefined;
  outputId?: string;
  targetMatcher?: SmashBoxRestrictedTargetMatcher;
  bridgePolicy?: SmashBoxRolePlanRestrictedBridgeProblem["bridgePolicy"];
}): SmashBoxRolePlanRestrictedBridgeProblem {
  return bridgeProblem({
    ...(bridgePolicy === undefined ? {} : { bridgePolicy }),
    ...(targetMatcher === undefined ? {} : { targetMatcher }),
    desiredFunctions: [
      functionTarget({
        functionId: "output-target",
        candidateId: "candidate-1",
        directionKey: 6,
        rawCoord,
        ...(outputId === undefined ? {} : { outputId }),
        acceptableCapabilities: ["xy_multitilt"]
      })
    ],
    assignments: [
      assignment({
        functionId: "output-target",
        candidateId: "candidate-1",
        directionKey: 6,
        roleIds: ["role-1"]
      })
    ]
  });
}

function flipperBridgeProblem(
  overrides: Partial<SmashBoxRolePlanRestrictedBridgeProblem> = {}
): SmashBoxRolePlanRestrictedBridgeProblem {
  return bridgeProblem({
    desiredFunctions: [
      functionTarget({
        functionId: "flipper-right",
        candidateId: "right-tilt",
        directionKey: 6,
        rawCoord: {
          raw_x: 69,
          raw_y: 128
        },
        acceptableCapabilities: ["xy_multitilt"]
      }),
      functionTarget({
        functionId: "flipper-left",
        candidateId: "left-tilt",
        directionKey: 4,
        rawCoord: {
          raw_x: 187,
          raw_y: 128
        },
        acceptableCapabilities: ["xy_multitilt"]
      })
    ],
    assignments: [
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
    ],
    ...overrides
  });
}

function bridgeProblem({
  assignments = [
    assignment({
      functionId: "function-1",
      candidateId: "candidate-1",
      directionKey: 6,
      roleIds: ["role-1"]
    })
  ],
  baseParameterSet = createParameterSet(),
  bindings = [{ abstractRoleId: "role-1", concreteRole: "tilt1" }],
  bridgePolicy,
  desiredFunctions = [
    functionTarget({
      functionId: "function-1",
      candidateId: "candidate-1",
      directionKey: 6,
      rawCoord: {
        raw_x: 128,
        raw_y: 128
      },
      acceptableCapabilities: ["xy_multitilt"]
    })
  ],
  problemId = "flipper-bridge",
  roles = [role("role-1", "xy_multitilt")],
  searchPolicy = defaultPolicy(),
  targetMatcher
}: Partial<SmashBoxRolePlanRestrictedBridgeProblem> & {
  assignments?: readonly SmashBoxFunctionRoleAssignment[];
  roles?: readonly SmashBoxAbstractRole[];
} = {}): SmashBoxRolePlanRestrictedBridgeProblem {
  return {
    problemId,
    baseParameterSet,
    desiredFunctions,
    rolePlan: rolePlan(roles, assignments),
    bindings,
    searchPolicy,
    ...(targetMatcher === undefined ? {} : { targetMatcher }),
    ...(bridgePolicy === undefined ? {} : { bridgePolicy })
  };
}

function functionTarget({
  acceptableCapabilities,
  candidateId,
  directionKey,
  functionId,
  rawCoord,
  outputId
}: {
  functionId: string;
  candidateId: string;
  directionKey: DirectionKey;
  rawCoord: SmashBoxDesiredFunctionTarget["candidates"][number]["rawCoord"];
  outputId?: string;
  acceptableCapabilities: SmashBoxDesiredFunctionTarget["candidates"][number]["acceptableCapabilities"];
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
        ...(rawCoord === undefined ? {} : { rawCoord }),
        ...(outputId === undefined ? {} : { outputId }),
        acceptableCapabilities
      }
    ]
  };
}

const fakeOutputIdMatcher: SmashBoxRestrictedTargetMatcher = ({
  rawCoord,
  target
}) => {
  const outputId =
    rawCoord.raw_x === 69 && rawCoord.raw_y === 128
      ? "mock-output-flipper-right"
      : rawCoord.raw_x === 187 && rawCoord.raw_y === 128
        ? "mock-output-flipper-left"
        : "other";
  const matched = target.kind === "output_id" && outputId === target.outputId;

  return {
    matched,
    matchKind: matched ? "same_output_id" : "custom_miss",
    outputId,
    notes: [`Mock output id ${outputId}.`]
  };
};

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
    usesMode: roles.some((item) => item.capability === "mode_bank_switch"),
    roles,
    assignments,
    unassignedFunctionIds: [],
    score: {
      requiredFunctionsSatisfied: assignments.length,
      optionalFunctionsSatisfied: 0,
      roleCountPenalty: roles.length,
      modeUtility: 0,
      manualReviewPenalty: 0,
      totalScore: 0
    },
    notes: []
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
