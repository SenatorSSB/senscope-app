import type {
  SmashBoxBank,
  SmashBoxParameterSet
} from "@senscope/controller-targets";
import type { IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import { runSemanticTargetRealizationPipeline } from "./semanticTargetRealizationPipeline";
import type { SemanticTargetCandidateSet } from "./semanticTargetCandidateSets";

describe("runSemanticTargetRealizationPipeline", () => {
  it("realizes flipper output_id candidate sets through the full pipeline", () => {
    const result = runSemanticTargetRealizationPipeline({
      candidateSets: flipperCandidateSets(),
      rolePlanner: {
        buttonBudget: {
          kind: "minimize_count",
          maxCount: 1,
          includeModeAsButton: true
        },
        modePolicy: {
          kind: "disallow_mode"
        },
        rolePolicy: {
          allowedCapabilities: ["xy_multitilt"]
        },
        searchPolicy: {
          maxRoleCount: 1,
          maxFunctions: 4,
          maxPlans: 4,
          maxAssignmentBranches: 1000
        }
      },
      bridge: {
        baseParameterSet: createParameterSet(),
        bindings: [{ abstractRoleId: "role-1", concreteRole: "tilt1" }],
        searchPolicy: {
          maxFreeFields: 1,
          maxEvaluations: 4,
          maxCandidates: 256,
          stopAfterFirstExact: true,
          maxReturnedCandidates: 4
        },
        bridgePolicy: {
          supportedCapabilities: ["xy_multitilt", "x_axis_linear", "y_axis_linear"],
          maxGeneratedProblems: 1,
          targetPreference: "output_id_first"
        }
      },
      dataset: flipperDataset()
    });

    expect(result.diagnostics).toEqual([]);
    expect(result.desiredFunctions).toHaveLength(2);
    expect(result.desiredFunctions.map((item) => item.targetKind)).toEqual([
      "effective_output",
      "effective_output"
    ]);
    expect(result.selectedPlan?.roles).toEqual([
      expect.objectContaining({
        capability: "xy_multitilt"
      })
    ]);
    expect(
      result.selectedPlan?.assignments
        .map((item) => item.chord.directionKey)
        .sort((left, right) => left - right)
    ).toEqual([4, 6]);
    expect(result.bridgeResult?.feasibility).toBe("realized");
    expect(
      result.bridgeResult?.generatedProblems[0]?.evaluations.map((item) => item.target)
    ).toEqual(
      expect.arrayContaining([
        {
          kind: "output_id",
          outputId: "mock-right-output"
        },
        {
          kind: "output_id",
          outputId: "mock-left-output"
        }
      ])
    );
    expect(result.bridgeResult?.realizationResults[0]?.candidates[0]).toMatchObject({
      assignedValues: [
        {
          fieldId: "normal.tiltModifiers.tilt1.x",
          value: 197
        }
      ],
      failedRequired: []
    });
  });

  it("returns diagnostics and skips the bridge when no role plan is found", () => {
    const result = runSemanticTargetRealizationPipeline({
      candidateSets: flipperCandidateSets().slice(0, 1),
      rolePlanner: {
        buttonBudget: {
          kind: "minimize_count",
          maxCount: 1,
          includeModeAsButton: true
        },
        modePolicy: {
          kind: "disallow_mode"
        },
        rolePolicy: {
          allowedCapabilities: []
        }
      },
      bridge: {
        baseParameterSet: createParameterSet(),
        bindings: [],
        searchPolicy: {
          maxFreeFields: 1,
          maxEvaluations: 1,
          maxCandidates: 256,
          stopAfterFirstExact: true
        }
      },
      dataset: flipperDataset()
    });

    expect(result.selectedPlan).toBeUndefined();
    expect(result.bridgeResult).toBeUndefined();
    expect(result.diagnostics).toEqual([
      expect.objectContaining({ code: "no_role_plan_found" }),
      expect.objectContaining({ code: "bridge_not_run" })
    ]);
  });

  it("returns adapter diagnostics for empty candidate sets and does not run planning", () => {
    const result = runSemanticTargetRealizationPipeline({
      candidateSets: [
        {
          ...flipperCandidateSets()[0],
          candidates: []
        } as SemanticTargetCandidateSet
      ],
      rolePlanner: {
        buttonBudget: {
          kind: "minimize_count",
          maxCount: 1,
          includeModeAsButton: true
        },
        modePolicy: {
          kind: "disallow_mode"
        },
        rolePolicy: {
          allowedCapabilities: ["xy_multitilt"]
        }
      },
      bridge: {
        baseParameterSet: createParameterSet(),
        bindings: [{ abstractRoleId: "role-1", concreteRole: "tilt1" }],
        searchPolicy: {
          maxFreeFields: 1,
          maxEvaluations: 1,
          maxCandidates: 256,
          stopAfterFirstExact: true
        }
      },
      dataset: flipperDataset()
    });

    expect(result.desiredFunctions).toEqual([]);
    expect(result.rolePlannerResult).toBeUndefined();
    expect(result.bridgeResult).toBeUndefined();
    expect(result.diagnostics).toEqual([
      expect.objectContaining({ code: "candidate_set_empty" })
    ]);
  });

  it("does not mutate candidate sets, base parameter set, or bindings", () => {
    const candidateSets = flipperCandidateSets();
    const baseParameterSet = createParameterSet();
    const bindings = [{ abstractRoleId: "role-1", concreteRole: "tilt1" }] as const;
    const before = {
      candidateSets: JSON.stringify(candidateSets),
      baseParameterSet: JSON.stringify(baseParameterSet),
      bindings: JSON.stringify(bindings)
    };

    runSemanticTargetRealizationPipeline({
      candidateSets,
      rolePlanner: {
        buttonBudget: {
          kind: "minimize_count",
          maxCount: 1,
          includeModeAsButton: true
        },
        modePolicy: {
          kind: "disallow_mode"
        },
        rolePolicy: {
          allowedCapabilities: ["xy_multitilt"]
        }
      },
      bridge: {
        baseParameterSet,
        bindings,
        searchPolicy: {
          maxFreeFields: 1,
          maxEvaluations: 4,
          maxCandidates: 256,
          stopAfterFirstExact: true
        },
        bridgePolicy: {
          supportedCapabilities: ["xy_multitilt", "x_axis_linear", "y_axis_linear"],
          maxGeneratedProblems: 1,
          targetPreference: "output_id_first"
        }
      },
      dataset: flipperDataset()
    });

    expect(JSON.stringify(candidateSets)).toBe(before.candidateSets);
    expect(JSON.stringify(baseParameterSet)).toBe(before.baseParameterSet);
    expect(JSON.stringify(bindings)).toBe(before.bindings);
  });
});

function flipperCandidateSets(): readonly SemanticTargetCandidateSet[] {
  return [
    {
      candidateSetId: "flipper-right",
      label: "Flipper right output",
      inputSource: "LEFT_STICK",
      context: { game: "SSBU", inputSource: "LEFT_STICK", situation: "generic" },
      request: {
        requestId: "flipper-right",
        label: "Flipper right output",
        kind: "manual_output_id_set"
      },
      candidates: [
        {
          candidateId: "right-output",
          directionKey: 6,
          outputId: "mock-right-output",
          acceptableCapabilities: ["xy_multitilt"],
          tags: ["flipper", "irar"],
          notes: []
        }
      ],
      provenance: {
        sourceKind: "manual_evidence",
        sourceIds: ["test"],
        description: "Test fixture."
      },
      validation: { status: "experimental", represents: "candidate_seed" },
      notes: []
    },
    {
      candidateSetId: "flipper-left",
      label: "Flipper left output",
      inputSource: "LEFT_STICK",
      context: { game: "SSBU", inputSource: "LEFT_STICK", situation: "generic" },
      request: {
        requestId: "flipper-left",
        label: "Flipper left output",
        kind: "manual_output_id_set"
      },
      candidates: [
        {
          candidateId: "left-output",
          directionKey: 4,
          outputId: "mock-left-output",
          acceptableCapabilities: ["xy_multitilt"],
          tags: ["flipper", "irar"],
          notes: []
        }
      ],
      provenance: {
        sourceKind: "manual_evidence",
        sourceIds: ["test"],
        description: "Test fixture."
      },
      validation: { status: "experimental", represents: "candidate_seed" },
      notes: []
    }
  ];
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
