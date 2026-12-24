import {
  directionKeyToSmashBoxResolvedDirection,
  type SmashBoxBank,
  type SmashBoxModifierButton,
  type SmashBoxParameterSet
} from "@senscope/controller-targets";
import { describe, expect, it } from "vitest";
import {
  realizeSmashBoxRestrictedFields,
  type SmashBoxParameterFieldPath,
  type SmashBoxRestrictedEvaluationRequirement,
  type SmashBoxRestrictedRealizationProblem,
  type SmashBoxRestrictedSearchPolicy,
  type SmashBoxRestrictedTargetMatcher
} from "./index.js";

describe("realizeSmashBoxRestrictedFields", () => {
  it("solves flipper Tilt1 X = 197", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem(),
      problemId: "flipper-field-solve",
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
        rawRequirement({
          requirementId: "right-flipper",
          directionKey: 6,
          modifiers: ["tilt1"],
          raw_x: 69,
          raw_y: 128
        }),
        rawRequirement({
          requirementId: "left-flipper",
          directionKey: 4,
          modifiers: ["tilt1"],
          raw_x: 187,
          raw_y: 128
        })
      ]
    });

    expect(result.feasibility).toBe("exact");
    expect(result.candidates[0]).toMatchObject({
      assignedValues: [
        {
          fieldId: "normal-tilt1-x",
          value: 197
        }
      ],
      satisfiedRequired: 2,
      failedRequired: []
    });
  });

  it("solves Y1 Up = 40 with a non-128 center", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem({
        normal: {
          yCenter: 160,
          yModifiers: {
            y1Up: 0
          }
        }
      }),
      problemId: "y1-up-solve",
      freeFields: [
        {
          fieldId: "normal-y1-up",
          bank: "normal",
          path: "yModifiers.y1Up",
          valueDomain: {
            min: 0,
            max: 80
          }
        }
      ],
      evaluations: [
        rawRequirement({
          requirementId: "up-y1",
          directionKey: 8,
          modifiers: ["y1"],
          raw_x: 128,
          raw_y: 200
        })
      ]
    });

    expect(result.feasibility).toBe("exact");
    expect(result.candidates[0]?.assignedValues).toEqual([
      {
        fieldId: "normal-y1-up",
        value: 40
      }
    ]);
  });

  it("reports partial for contradictory one-field requirements when one required target matches", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem(),
      problemId: "contradictory-flipper",
      freeFields: [
        {
          fieldId: "normal-tilt1-x",
          bank: "normal",
          path: "tiltModifiers.tilt1.x",
          valueDomain: {
            values: [196, 197]
          }
        }
      ],
      evaluations: [
        rawRequirement({
          requirementId: "right-flipper",
          directionKey: 6,
          modifiers: ["tilt1"],
          raw_x: 69,
          raw_y: 128
        }),
        rawRequirement({
          requirementId: "left-impossible",
          directionKey: 4,
          modifiers: ["tilt1"],
          raw_x: 188,
          raw_y: 128
        })
      ]
    });

    expect(result.feasibility).toBe("partial");
    expect(
      result.candidates.some((candidate) => candidate.failedRequired.length === 0)
    ).toBe(false);
  });

  it("returns unknown_not_exhaustive when free field count exceeds cap", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem({
        searchPolicy: {
          ...defaultPolicy(),
          maxFreeFields: 1
        }
      }),
      freeFields: [
        {
          fieldId: "normal-x-center",
          bank: "normal",
          path: "xCenter",
          valueDomain: {
            values: [128]
          }
        },
        {
          fieldId: "normal-y-center",
          bank: "normal",
          path: "yCenter",
          valueDomain: {
            values: [128]
          }
        }
      ]
    });

    expect(result.feasibility).toBe("unknown_not_exhaustive");
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      "free_field_count_exceeds_cap"
    );
  });

  it("returns unknown_not_exhaustive when candidate count exceeds cap", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem({
        searchPolicy: {
          ...defaultPolicy(),
          maxCandidates: 10
        }
      }),
      freeFields: [
        {
          fieldId: "normal-tilt1-x",
          bank: "normal",
          path: "tiltModifiers.tilt1.x"
        }
      ]
    });

    expect(result.feasibility).toBe("unknown_not_exhaustive");
    expect(result.searchStats.candidateCountTotal).toBe(256);
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      "search_space_exceeds_cap"
    );
  });

  it("validates uint8 domains", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem(),
      freeFields: [
        {
          fieldId: "normal-tilt1-x",
          bank: "normal",
          path: "tiltModifiers.tilt1.x",
          valueDomain: {
            values: [-1, 256]
          }
        }
      ]
    });

    expect(result.feasibility).toBe("infeasible");
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      "invalid_uint8_domain_value",
      "invalid_uint8_domain_value"
    ]);
  });

  it("rejects invalid free field paths", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem(),
      freeFields: [
        {
          fieldId: "bad-path",
          bank: "normal",
          path: "bad.path" as SmashBoxParameterFieldPath,
          valueDomain: {
            values: [0]
          }
        }
      ]
    });

    expect(result.feasibility).toBe("infeasible");
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      "invalid_free_field_path"
    );
  });

  it("does not mutate the base parameter set", () => {
    const problem = {
      ...baseProblem(),
      freeFields: [
        {
          fieldId: "normal-tilt1-x",
          bank: "normal" as const,
          path: "tiltModifiers.tilt1.x" as const,
          valueDomain: {
            values: [197]
          }
        }
      ]
    };
    const before = JSON.stringify(problem.baseParameterSet);

    realizeSmashBoxRestrictedFields(problem);

    expect(JSON.stringify(problem.baseParameterSet)).toBe(before);
  });

  it("uses the controller-target evaluator instead of duplicated tilt arithmetic", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem({
        normal: {
          xModifiers: {
            x1: 20
          }
        }
      }),
      problemId: "linear-priority-over-tilt",
      freeFields: [
        {
          fieldId: "normal-tilt1-x",
          bank: "normal",
          path: "tiltModifiers.tilt1.x",
          valueDomain: {
            values: [197]
          }
        }
      ],
      evaluations: [
        rawRequirement({
          requirementId: "x1-plus-tilt-uses-x1",
          directionKey: 6,
          modifiers: ["x1", "tilt1"],
          raw_x: 69,
          raw_y: 128
        })
      ]
    });

    expect(result.feasibility).toBe("infeasible");
    expect(result.candidates[0]?.evaluated[0]?.rawCoord).toEqual({
      raw_x: 148,
      raw_y: 128
    });
  });

  it("sorts exact candidates before partial candidates", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem(),
      freeFields: [
        {
          fieldId: "normal-tilt1-x",
          bank: "normal",
          path: "tiltModifiers.tilt1.x",
          valueDomain: {
            values: [0, 197]
          }
        }
      ],
      evaluations: [
        rawRequirement({
          requirementId: "required-right",
          directionKey: 6,
          modifiers: ["tilt1"],
          raw_x: 69,
          raw_y: 128
        }),
        rawRequirement({
          requirementId: "optional-left-center",
          directionKey: 4,
          modifiers: ["tilt1"],
          raw_x: 128,
          raw_y: 128,
          required: false
        })
      ]
    });

    expect(result.candidates[0]?.assignedValues).toEqual([
      {
        fieldId: "normal-tilt1-x",
        value: 197
      }
    ]);
    expect(result.candidates[0]?.failedRequired).toEqual([]);
    expect(result.candidates[1]?.failedRequired).toEqual(["required-right"]);
  });

  it("raw targets still work without matcher and include match metadata", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem(),
      freeFields: [
        {
          fieldId: "normal-tilt1-x",
          bank: "normal",
          path: "tiltModifiers.tilt1.x",
          valueDomain: {
            values: [197]
          }
        }
      ],
      evaluations: [
        rawRequirement({
          requirementId: "right-flipper",
          directionKey: 6,
          modifiers: ["tilt1"],
          raw_x: 69,
          raw_y: 128
        })
      ]
    });

    expect(result.feasibility).toBe("exact");
    expect(result.candidates[0]?.evaluated[0]).toMatchObject({
      requirementId: "right-flipper",
      matched: true,
      matchKind: "exact_raw",
      notes: []
    });
  });

  it("required output_id target without matcher yields unknown_not_exhaustive", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem(),
      evaluations: [
        outputIdRequirement({
          requirementId: "output-id-target",
          directionKey: 6,
          modifiers: ["tilt1"],
          outputId: "mock-output-flipper-right"
        })
      ]
    });

    expect(result.feasibility).toBe("unknown_not_exhaustive");
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      "output_id_target_requires_matcher",
      "target_matcher_required"
    ]);
  });

  it("optional output_id target without matcher does not prevent exact required raw realization", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem(),
      freeFields: [
        {
          fieldId: "normal-tilt1-x",
          bank: "normal",
          path: "tiltModifiers.tilt1.x",
          valueDomain: {
            values: [197]
          }
        }
      ],
      evaluations: [
        rawRequirement({
          requirementId: "right-flipper",
          directionKey: 6,
          modifiers: ["tilt1"],
          raw_x: 69,
          raw_y: 128
        }),
        outputIdRequirement({
          requirementId: "optional-output",
          directionKey: 4,
          modifiers: ["tilt1"],
          outputId: "mock-output-flipper-left",
          required: false
        })
      ]
    });

    expect(result.feasibility).toBe("exact");
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      "target_matcher_required"
    );
    expect(result.candidates[0]?.evaluated[1]).toMatchObject({
      matched: false,
      matchKind: "lookup_unavailable",
      notes: ["Target matcher was not provided."]
    });
  });

  it("output_id target with matcher can satisfy requirement", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem({
        targetMatcher: fakeOutputIdMatcher
      }),
      freeFields: [
        {
          fieldId: "normal-tilt1-x",
          bank: "normal",
          path: "tiltModifiers.tilt1.x",
          valueDomain: {
            values: [197]
          }
        }
      ],
      evaluations: [
        outputIdRequirement({
          requirementId: "right-output",
          directionKey: 6,
          modifiers: ["tilt1"],
          outputId: "mock-output-flipper-right"
        })
      ]
    });

    expect(result.feasibility).toBe("exact");
    expect(result.candidates[0]).toMatchObject({
      satisfiedRequired: 1,
      failedRequired: []
    });
    expect(result.candidates[0]?.evaluated[0]).toMatchObject({
      matched: true,
      matchKind: "same_output_id",
      outputId: "mock-output-flipper-right",
      notes: ["Mock output id mock-output-flipper-right."]
    });
  });

  it("output_id target with matcher can reject requirement", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem({
        targetMatcher: fakeOutputIdMatcher
      }),
      freeFields: [
        {
          fieldId: "normal-tilt1-x",
          bank: "normal",
          path: "tiltModifiers.tilt1.x",
          valueDomain: {
            values: [197]
          }
        }
      ],
      evaluations: [
        outputIdRequirement({
          requirementId: "wrong-output",
          directionKey: 6,
          modifiers: ["tilt1"],
          outputId: "not-the-right-output"
        })
      ]
    });

    expect(result.feasibility).toBe("infeasible");
    expect(result.candidates[0]?.evaluated[0]).toMatchObject({
      matched: false,
      matchKind: "custom_miss",
      outputId: "mock-output-flipper-right"
    });
  });

  it("matcher receives rawCoord produced by controller-targets", () => {
    const seenRawCoords: string[] = [];
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem({
        targetMatcher: (context) => {
          seenRawCoords.push(`${context.rawCoord.raw_x},${context.rawCoord.raw_y}`);
          return fakeOutputIdMatcher(context);
        }
      }),
      freeFields: [
        {
          fieldId: "normal-tilt1-x",
          bank: "normal",
          path: "tiltModifiers.tilt1.x",
          valueDomain: {
            values: [197]
          }
        }
      ],
      evaluations: [
        outputIdRequirement({
          requirementId: "right-output",
          directionKey: 6,
          modifiers: ["tilt1"],
          outputId: "mock-output-flipper-right"
        })
      ]
    });

    expect(result.feasibility).toBe("exact");
    expect(seenRawCoords).toEqual(["69,128"]);
  });

  it("custom target with matcher can satisfy requirement", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem({
        targetMatcher: ({ rawCoord, target }) => ({
          matched:
            target.kind === "custom" &&
            target.matcherId === "right-flipper-custom" &&
            rawCoord.raw_x === 69 &&
            rawCoord.raw_y === 128,
          matchKind: "custom_match",
          notes: ["Matched custom right flipper predicate."]
        })
      }),
      freeFields: [
        {
          fieldId: "normal-tilt1-x",
          bank: "normal",
          path: "tiltModifiers.tilt1.x",
          valueDomain: {
            values: [197]
          }
        }
      ],
      evaluations: [
        customRequirement({
          requirementId: "custom-right",
          directionKey: 6,
          modifiers: ["tilt1"],
          matcherId: "right-flipper-custom"
        })
      ]
    });

    expect(result.feasibility).toBe("exact");
    expect(result.candidates[0]?.evaluated[0]).toMatchObject({
      matched: true,
      matchKind: "custom_match",
      notes: ["Matched custom right flipper predicate."]
    });
  });

  it("custom target without matcher returns unsupported diagnostic", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem(),
      evaluations: [
        customRequirement({
          requirementId: "custom-right",
          directionKey: 6,
          modifiers: ["tilt1"],
          matcherId: "right-flipper-custom"
        })
      ]
    });

    expect(result.feasibility).toBe("unknown_not_exhaustive");
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      "custom_target_requires_matcher",
      "target_matcher_required"
    ]);
  });

  it("matcher errors are caught and reported as target_matcher_error", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem({
        targetMatcher: () => {
          throw new Error("mock matcher failure");
        }
      }),
      freeFields: [
        {
          fieldId: "normal-tilt1-x",
          bank: "normal",
          path: "tiltModifiers.tilt1.x",
          valueDomain: {
            values: [197]
          }
        }
      ],
      evaluations: [
        outputIdRequirement({
          requirementId: "right-output",
          directionKey: 6,
          modifiers: ["tilt1"],
          outputId: "mock-output-flipper-right"
        })
      ]
    });

    expect(result.feasibility).toBe("unknown_not_exhaustive");
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      "target_matcher_error"
    );
    expect(result.candidates[0]?.evaluated[0]).toMatchObject({
      matched: false,
      matchKind: "lookup_unavailable",
      notes: ["Target matcher threw an error."]
    });
  });

  it("respects stopAfterFirstExact", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem({
        searchPolicy: {
          ...defaultPolicy(),
          stopAfterFirstExact: true
        }
      }),
      freeFields: [
        {
          fieldId: "normal-tilt1-x",
          bank: "normal",
          path: "tiltModifiers.tilt1.x",
          valueDomain: {
            values: [197, 198]
          }
        }
      ],
      evaluations: [
        rawRequirement({
          requirementId: "right-flipper",
          directionKey: 6,
          modifiers: ["tilt1"],
          raw_x: 69,
          raw_y: 128
        })
      ]
    });

    expect(result.feasibility).toBe("exact");
    expect(result.searchStats).toMatchObject({
      candidateCountEvaluated: 1,
      stoppedEarly: true
    });
  });

  it("respects maxReturnedCandidates", () => {
    const result = realizeSmashBoxRestrictedFields({
      ...baseProblem({
        searchPolicy: {
          ...defaultPolicy(),
          maxReturnedCandidates: 2
        }
      }),
      freeFields: [
        {
          fieldId: "normal-x-center",
          bank: "normal",
          path: "xCenter",
          valueDomain: {
            values: [127, 128, 129]
          }
        }
      ],
      evaluations: []
    });

    expect(result.feasibility).toBe("exact");
    expect(result.searchStats.candidateCountEvaluated).toBe(3);
    expect(result.candidates).toHaveLength(2);
  });
});

function baseProblem({
  normal,
  searchPolicy = defaultPolicy(),
  targetMatcher
}: {
  normal?: PartialBank;
  searchPolicy?: SmashBoxRestrictedSearchPolicy;
  targetMatcher?: SmashBoxRestrictedTargetMatcher;
} = {}): SmashBoxRestrictedRealizationProblem {
  return {
    problemId: "restricted-field-problem",
    baseParameterSet: createParameterSet(normal === undefined ? {} : { normal }),
    freeFields: [],
    evaluations: [],
    searchPolicy,
    ...(targetMatcher === undefined ? {} : { targetMatcher })
  };
}

function rawRequirement({
  directionKey,
  modifiers,
  raw_x,
  raw_y,
  required = true,
  requirementId
}: {
  requirementId: string;
  directionKey: 1 | 4 | 6 | 8;
  modifiers: readonly SmashBoxModifierButton[];
  raw_x: number;
  raw_y: number;
  required?: boolean;
}): SmashBoxRestrictedEvaluationRequirement {
  return {
    requirementId,
    label: requirementId,
    input: {
      direction: directionKeyToSmashBoxResolvedDirection(directionKey),
      modifiers
    },
    target: {
      kind: "raw",
      rawCoord: {
        raw_x,
        raw_y
      }
    },
    required
  };
}

function outputIdRequirement({
  directionKey,
  modifiers,
  outputId,
  required = true,
  requirementId
}: {
  requirementId: string;
  directionKey: 1 | 4 | 6 | 8;
  modifiers: readonly SmashBoxModifierButton[];
  outputId: string;
  required?: boolean;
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
    required
  };
}

function customRequirement({
  directionKey,
  matcherId,
  modifiers,
  required = true,
  requirementId
}: {
  requirementId: string;
  directionKey: 1 | 4 | 6 | 8;
  modifiers: readonly SmashBoxModifierButton[];
  matcherId: string;
  required?: boolean;
}): SmashBoxRestrictedEvaluationRequirement {
  return {
    requirementId,
    label: requirementId,
    input: {
      direction: directionKeyToSmashBoxResolvedDirection(directionKey),
      modifiers
    },
    target: {
      kind: "custom",
      matcherId
    },
    required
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
