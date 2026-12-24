import { describe, expect, it } from "vitest";
import {
  generateSmashBoxAbstractRoleCapabilityMultisets,
  generateSmashBoxRoleChords,
  instantiateSmashBoxAbstractRoles,
  planSmashBoxRoles,
  type SmashBoxRolePlannerProblem
} from "./index.js";

describe("generateSmashBoxAbstractRoleCapabilityMultisets", () => {
  it("creates no duplicate abstract role multisets for equivalent role orderings", () => {
    const multisets = generateSmashBoxAbstractRoleCapabilityMultisets({
      allowedCapabilities: ["xy_multitilt", "x_axis_linear"],
      maxCount: 2,
      modePolicy: { kind: "disallow_mode" }
    });
    const keys = multisets.map((multiset) => multiset.join("|"));

    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("x_axis_linear|xy_multitilt");
    expect(keys).not.toContain("xy_multitilt|x_axis_linear");
  });

  it("excludes Mode when modePolicy disallows it", () => {
    const multisets = generateSmashBoxAbstractRoleCapabilityMultisets({
      allowedCapabilities: ["xy_multitilt", "mode_bank_switch"],
      maxCount: 2,
      modePolicy: { kind: "disallow_mode" }
    });

    expect(multisets.every((multiset) => !multiset.includes("mode_bank_switch"))).toBe(
      true
    );
  });

  it("includes Mode when modePolicy allows it", () => {
    const multisets = generateSmashBoxAbstractRoleCapabilityMultisets({
      allowedCapabilities: ["xy_multitilt", "mode_bank_switch"],
      maxCount: 2,
      modePolicy: { kind: "allow_mode" }
    });

    expect(multisets.some((multiset) => multiset.includes("mode_bank_switch"))).toBe(
      true
    );
  });

  it("requires Mode when modePolicy requires it", () => {
    const multisets = generateSmashBoxAbstractRoleCapabilityMultisets({
      allowedCapabilities: ["xy_multitilt", "mode_bank_switch"],
      maxCount: 2,
      modePolicy: { kind: "require_mode" }
    });

    expect(multisets.length).toBeGreaterThan(0);
    expect(multisets.every((multiset) => multiset.includes("mode_bank_switch"))).toBe(
      true
    );
  });
});

describe("generateSmashBoxRoleChords", () => {
  it("generates direction-only, single-role, mode-only, and mode+single-role chords", () => {
    const roles = instantiateSmashBoxAbstractRoles([
      "xy_multitilt",
      "mode_bank_switch"
    ]);
    const directionSixChords = generateSmashBoxRoleChords(roles).filter(
      (chord) => chord.directionKey === 6
    );

    expect(directionSixChords).toEqual(
      expect.arrayContaining([
        { directionKey: 6, roleIds: [] },
        { directionKey: 6, roleIds: ["role-1"] },
        { directionKey: 6, roleIds: ["role-mode"] },
        { directionKey: 6, roleIds: ["role-mode", "role-1"] }
      ])
    );
  });
});

describe("planSmashBoxRoles", () => {
  it("satisfies the flipper/iRAR toy problem with one xy_multitilt role", () => {
    const result = planSmashBoxRoles(flipperProblem());

    expect(result.feasibility).toBe("feasible");
    expect(result.plans[0]).toMatchObject({
      roleCount: 1,
      usesMode: false,
      roles: [
        {
          roleId: "role-1",
          capability: "xy_multitilt"
        }
      ],
      unassignedFunctionIds: []
    });
    expect(result.plans[0]?.assignments).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          functionId: "flipper-right",
          candidateId: "right-tilt",
          chord: {
            directionKey: 6,
            roleIds: ["role-1"]
          }
        }),
        expect.objectContaining({
          functionId: "flipper-left",
          candidateId: "left-tilt",
          chord: {
            directionKey: 4,
            roleIds: ["role-1"]
          }
        })
      ])
    );
  });

  it("satisfies the Mode multiplier toy problem with Mode plus one ordinary role", () => {
    const result = planSmashBoxRoles(modeMultiplierProblem());

    expect(result.feasibility).toBe("feasible");
    expect(result.plans[0]).toMatchObject({
      roleCount: 2,
      usesMode: true,
      roles: [
        {
          roleId: "role-1",
          capability: "xy_multitilt"
        },
        {
          roleId: "role-mode",
          capability: "mode_bank_switch"
        }
      ],
      unassignedFunctionIds: []
    });
    expect(result.plans[0]?.assignments).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          functionId: "normal-role-output",
          chord: {
            directionKey: 6,
            roleIds: ["role-1"]
          }
        }),
        expect.objectContaining({
          functionId: "mode-role-output",
          chord: {
            directionKey: 6,
            roleIds: ["role-mode", "role-1"]
          },
          matchKind: "mode_bank_candidate"
        }),
        expect.objectContaining({
          functionId: "mode-alone-output",
          chord: {
            directionKey: 5,
            roleIds: ["role-mode"]
          },
          matchKind: "mode_bank_candidate"
        })
      ])
    );
  });

  it("reports missing required functions as partially feasible when another required function is covered", () => {
    const result = planSmashBoxRoles({
      ...flipperProblem(),
      desiredFunctions: [
        flipperProblem().desiredFunctions[0]!,
        {
          functionId: "missing-required",
          label: "Missing required",
          targetKind: "explicit_raw",
          required: true,
          candidates: [
            {
              candidateId: "x-only",
              directionKey: 6,
              acceptableCapabilities: ["x_axis_linear"]
            }
          ]
        }
      ]
    });

    expect(result.feasibility).toBe("partially_feasible");
    expect(result.plans[0]?.unassignedFunctionIds).toContain("missing-required");
  });

  it("reports infeasible when exhaustive search finds no required coverage", () => {
    const result = planSmashBoxRoles({
      ...flipperProblem(),
      rolePolicy: {
        allowedCapabilities: ["xy_multitilt"]
      },
      desiredFunctions: [
        {
          functionId: "missing-required",
          label: "Missing required",
          targetKind: "explicit_raw",
          required: true,
          candidates: [
            {
              candidateId: "x-only",
              directionKey: 6,
              acceptableCapabilities: ["x_axis_linear"]
            }
          ]
        }
      ]
    });

    expect(result.feasibility).toBe("infeasible");
    expect(result.plans[0]?.unassignedFunctionIds).toContain("missing-required");
  });

  it("reports unknown_not_exhaustive when function caps are exceeded", () => {
    const result = planSmashBoxRoles({
      ...flipperProblem(),
      searchPolicy: {
        maxRoleCount: 3,
        maxFunctions: 1,
        maxPlans: 50,
        maxAssignmentBranches: 10000
      }
    });

    expect(result.feasibility).toBe("unknown_not_exhaustive");
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      "function_count_exceeds_cap"
    );
  });

  it("reports unknown_not_exhaustive when assignment branch caps are exceeded", () => {
    const result = planSmashBoxRoles({
      ...modeMultiplierProblem(),
      searchPolicy: {
        maxRoleCount: 3,
        maxFunctions: 8,
        maxPlans: 50,
        maxAssignmentBranches: 1
      }
    });

    expect(result.feasibility).toBe("unknown_not_exhaustive");
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      "assignment_branches_exceed_cap"
    );
  });

  it("ranks fewer-role plans above more-role plans when required coverage is equal", () => {
    const result = planSmashBoxRoles({
      ...flipperProblem(),
      desiredFunctions: [flipperProblem().desiredFunctions[0]!]
    });

    expect(result.feasibility).toBe("feasible");
    expect(result.plans[0]?.roleCount).toBe(1);
    expect(result.plans[0]?.score.requiredFunctionsSatisfied).toBe(1);
  });

  it("does not mutate the input problem", () => {
    const problem = modeMultiplierProblem();
    const before = JSON.stringify(problem);

    planSmashBoxRoles(problem);

    expect(JSON.stringify(problem)).toBe(before);
  });
});

function flipperProblem(): SmashBoxRolePlannerProblem {
  return {
    problemId: "flipper-toy",
    desiredFunctions: [
      {
        functionId: "flipper-right",
        label: "Right flipper",
        targetKind: "explicit_raw",
        required: true,
        candidates: [
          {
            candidateId: "right-tilt",
            directionKey: 6,
            rawCoord: {
              raw_x: 69,
              raw_y: 128
            },
            acceptableCapabilities: ["xy_multitilt"]
          }
        ]
      },
      {
        functionId: "flipper-left",
        label: "Left flipper",
        targetKind: "explicit_raw",
        required: true,
        candidates: [
          {
            candidateId: "left-tilt",
            directionKey: 4,
            rawCoord: {
              raw_x: 187,
              raw_y: 128
            },
            acceptableCapabilities: ["xy_multitilt"]
          }
        ]
      }
    ],
    buttonBudget: {
      kind: "minimize_count",
      maxCount: 3,
      includeModeAsButton: true
    },
    modePolicy: {
      kind: "disallow_mode"
    },
    rolePolicy: {
      allowedCapabilities: ["xy_multitilt"]
    }
  };
}

function modeMultiplierProblem(): SmashBoxRolePlannerProblem {
  return {
    problemId: "mode-multiplier-toy",
    desiredFunctions: [
      {
        functionId: "normal-role-output",
        label: "Normal role output",
        targetKind: "explicit_raw",
        required: true,
        candidates: [
          {
            candidateId: "normal-role",
            directionKey: 6,
            acceptableCapabilities: ["xy_multitilt"]
          }
        ]
      },
      {
        functionId: "mode-role-output",
        label: "Mode plus role output",
        targetKind: "explicit_raw",
        required: true,
        candidates: [
          {
            candidateId: "mode-role",
            directionKey: 6,
            acceptableCapabilities: ["xy_multitilt", "mode_bank_switch"]
          }
        ]
      },
      {
        functionId: "mode-alone-output",
        label: "Mode-alone output",
        targetKind: "explicit_raw",
        required: true,
        candidates: [
          {
            candidateId: "mode-alone",
            directionKey: 5,
            acceptableCapabilities: ["mode_bank_switch"]
          }
        ]
      }
    ],
    buttonBudget: {
      kind: "minimize_count",
      maxCount: 3,
      includeModeAsButton: true
    },
    modePolicy: {
      kind: "allow_mode"
    },
    rolePolicy: {
      allowedCapabilities: ["xy_multitilt", "mode_bank_switch"]
    }
  };
}
