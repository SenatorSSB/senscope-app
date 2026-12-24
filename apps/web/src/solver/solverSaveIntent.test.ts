import { describe, expect, it } from "vitest";
import { createDefaultProfile, upsertProfileAssignment } from "../profile";
import { createIndexedDataset } from "../test/datasetFixtures";
import { buildSolverSaveIntent } from "./solverSaveIntent";

describe("buildSolverSaveIntent", () => {
  it("describes creating a new assignment", () => {
    const dataset = createIndexedDataset();
    const profile = createDefaultProfile(dataset.datasetId);

    const intent = buildSolverSaveIntent({
      profile,
      dataset,
      activeModifierId: "modifier-1",
      activeModifierLabel: "Modifier 1",
      targetDirectionKey: 6,
      candidateRawCoord: {
        raw_x: 0,
        raw_y: 0
      },
      candidateOutputId: "left_stick:test"
    });

    expect(intent.status).toBe("create");
    expect(intent.actionLabel).toBe("Save assignment");
    expect(intent.currentAssignment).toBeUndefined();
    expect(intent.candidateAssignment.rawCoordLabel).toBe("(0, 0)");
    expect(intent.candidateAssignment.outputIdLabel).toBe("left_stick:test");
    expect(intent.candidateAssignment.effectiveXYLabel).toBe("(-91, -91)");
    expect(intent.diagnostics).toEqual([]);
  });

  it("describes replacing an existing assignment", () => {
    const dataset = createIndexedDataset();
    const profile = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      modifierId: "modifier-1",
      modifierLabel: "Modifier 1",
      directionKey: 6,
      rawCoord: {
        raw_x: 0,
        raw_y: 0
      }
    });

    const intent = buildSolverSaveIntent({
      profile,
      dataset,
      activeModifierId: "modifier-1",
      activeModifierLabel: "Modifier 1",
      targetDirectionKey: 6,
      candidateRawCoord: {
        raw_x: 1,
        raw_y: 2
      }
    });

    expect(intent.status).toBe("replace");
    expect(intent.actionLabel).toBe("Replace assignment");
    expect(intent.currentAssignment?.rawCoordLabel).toBe("(0, 0)");
    expect(intent.currentAssignment?.outputIdLabel).toBe("left_stick:test");
    expect(intent.candidateAssignment.rawCoordLabel).toBe("(1, 2)");
    expect(intent.candidateAssignment.outputIdLabel).toBe("unavailable");
    expect(intent.diagnostics).toContain(
      "Candidate output_id is unavailable in the loaded dataset."
    );
  });

  it("keeps save intent scoped to the active modifier and target direction only", () => {
    const dataset = createIndexedDataset();
    const profile = {
      ...createDefaultProfile(dataset.datasetId),
      modifiers: [
        {
          modifier_id: "modifier-1",
          label: "Modifier 1",
          outputs_by_direction: {
            "6": {
              raw_x: 0,
              raw_y: 0
            }
          },
          symmetry_mode: "NONE" as const
        },
        {
          modifier_id: "modifier-2",
          label: "Modifier 2",
          outputs_by_direction: {},
          symmetry_mode: "NONE" as const
        }
      ]
    };

    const intent = buildSolverSaveIntent({
      profile,
      dataset,
      activeModifierId: "modifier-2",
      activeModifierLabel: "Modifier 2",
      targetDirectionKey: 6,
      candidateRawCoord: {
        raw_x: 0,
        raw_y: 0
      },
      candidateOutputId: "left_stick:test"
    });

    expect(intent.status).toBe("create");
    expect(intent.currentAssignment).toBeUndefined();
    expect(intent.targetModifierLabel).toBe("Modifier 2");
    expect(intent.targetDirectionLabel).toBe("6 - Right");
    expect(intent.targetLabel).toBe("Modifier 2 / 6 - Right");
    expect(intent.candidateAssignment.rawCoordLabel).toBe("(0, 0)");
    expect(intent.diagnostics).toEqual([]);
  });

  it("handles unresolved output_id candidates without inventing effective values", () => {
    const dataset = createIndexedDataset();
    const profile = createDefaultProfile(dataset.datasetId);

    const intent = buildSolverSaveIntent({
      profile,
      dataset,
      activeModifierId: "modifier-1",
      activeModifierLabel: "Modifier 1",
      targetDirectionKey: 8,
      candidateRawCoord: {
        raw_x: 255,
        raw_y: 255
      }
    });

    expect(intent.candidateAssignment.outputIdLabel).toBe("unavailable");
    expect(intent.candidateAssignment.effectiveXYLabel).toBe("unavailable");
    expect(intent.candidateAssignment.angleLabel).toBe("unavailable");
    expect(intent.candidateAssignment.radiusLabel).toBe("unavailable");
    expect(intent.diagnostics).toContain(
      "Candidate output_id is unavailable in the loaded dataset."
    );
  });

  it("builds deterministic modifier and direction labels", () => {
    const dataset = createIndexedDataset();
    const profile = createDefaultProfile(dataset.datasetId);

    const intent = buildSolverSaveIntent({
      profile,
      dataset,
      activeModifierId: "modifier-1",
      activeModifierLabel: "Modifier 1",
      targetDirectionKey: 5,
      candidateRawCoord: {
        raw_x: 0,
        raw_y: 0
      }
    });

    expect(intent.targetModifierLabel).toBe("Modifier 1");
    expect(intent.targetDirectionLabel).toBe("5 - Neutral");
    expect(intent.targetLabel).toBe("Modifier 1 / 5 - Neutral");
  });
});
