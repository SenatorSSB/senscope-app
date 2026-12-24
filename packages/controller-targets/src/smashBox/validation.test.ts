import { describe, expect, it } from "vitest";
import {
  validateSmashBoxBank,
  validateSmashBoxParameterSet,
  type SmashBoxBank,
  type SmashBoxParameterSet
} from "./index.js";

describe("Smash Box parameter validation", () => {
  it("accepts uint8 boundary values", () => {
    const result = validateSmashBoxBank(
      createBank({
        xCenter: 0,
        yCenter: 255
      })
    );

    expect(result).toEqual({
      success: true,
      issues: []
    });
  });

  it("rejects non-integer values", () => {
    const result = validateSmashBoxBank(
      createBank({
        xCenter: 128.5
      })
    );

    expect(result.success).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        path: "bank.xCenter",
        message: "Designer value must be an integer in [0,255]"
      })
    );
  });

  it("rejects negative values", () => {
    const result = validateSmashBoxBank(
      createBank({
        xCenter: -1
      })
    );

    expect(result.success).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        path: "bank.xCenter",
        message: "Designer value must be in [0,255]"
      })
    );
  });

  it("rejects values above 255", () => {
    const result = validateSmashBoxBank(
      createBank({
        xCenter: 256
      })
    );

    expect(result.success).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        path: "bank.xCenter",
        message: "Designer value must be in [0,255]"
      })
    );
  });

  it("rejects missing fields", () => {
    const bank = createBank() as Record<string, unknown>;
    delete bank.xCenter;

    const result = validateSmashBoxBank(bank);

    expect(result.success).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        path: "bank.xCenter",
        message: "Designer value is required"
      })
    );
  });

  it("validates normal and mode banks in a parameter set", () => {
    const parameterSet = createParameterSet() as {
      normal: SmashBoxBank;
      mode: Record<string, unknown>;
    };
    parameterSet.mode.tiltModifiers = {};

    const result = validateSmashBoxParameterSet(parameterSet);

    expect(result.success).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        path: "mode.tiltModifiers.tilt1.x",
        message: "Designer value is required"
      })
    );
  });
});

type PartialBank = Partial<
  Omit<SmashBoxBank, "xModifiers" | "yModifiers" | "tiltModifiers">
> & {
  xModifiers?: Partial<SmashBoxBank["xModifiers"]>;
  yModifiers?: Partial<SmashBoxBank["yModifiers"]>;
  tiltModifiers?: Partial<SmashBoxBank["tiltModifiers"]>;
};

function createParameterSet(): SmashBoxParameterSet {
  return {
    normal: createBank(),
    mode: createBank()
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
      x1: overrides.xModifiers?.x1 ?? 20,
      x2: overrides.xModifiers?.x2 ?? 40,
      x3: overrides.xModifiers?.x3 ?? 60
    },
    yModifiers: {
      y1Up: overrides.yModifiers?.y1Up ?? 20,
      y1Down: overrides.yModifiers?.y1Down ?? 20,
      y2Up: overrides.yModifiers?.y2Up ?? 40,
      y2Down: overrides.yModifiers?.y2Down ?? 40,
      y3Up: overrides.yModifiers?.y3Up ?? 60,
      y3Down: overrides.yModifiers?.y3Down ?? 60
    },
    tiltModifiers: {
      tilt1: {
        x: overrides.tiltModifiers?.tilt1?.x ?? 197,
        yUp: overrides.tiltModifiers?.tilt1?.yUp ?? 40,
        yDown: overrides.tiltModifiers?.tilt1?.yDown ?? 40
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
