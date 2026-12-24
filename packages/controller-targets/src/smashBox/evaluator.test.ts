import { describe, expect, it } from "vitest";
import {
  directionKeyToSmashBoxResolvedDirection,
  evaluateSmashBoxLeftStick,
  uint8Wrap,
  type SmashBoxBank,
  type SmashBoxModifierButton,
  type SmashBoxParameterSet
} from "./index.js";

describe("uint8Wrap", () => {
  it("wraps positive and negative values as unsigned bytes", () => {
    expect(uint8Wrap(256)).toBe(0);
    expect(uint8Wrap(257)).toBe(1);
    expect(uint8Wrap(-1)).toBe(255);
    expect(uint8Wrap(-69)).toBe(187);
  });
});

describe("directionKeyToSmashBoxResolvedDirection", () => {
  it("maps numpad directions to post-SOCD direction state", () => {
    expect(directionKeyToSmashBoxResolvedDirection(1)).toEqual({
      left: true,
      right: false,
      up: false,
      down: true
    });
    expect(directionKeyToSmashBoxResolvedDirection(5)).toEqual({
      left: false,
      right: false,
      up: false,
      down: false
    });
    expect(directionKeyToSmashBoxResolvedDirection(9)).toEqual({
      left: false,
      right: true,
      up: true,
      down: false
    });
  });
});

describe("evaluateSmashBoxLeftStick", () => {
  it("treats default cardinal values as absolute raw coordinates", () => {
    const result = evaluate({
      bank: {
        right: 61
      },
      directionKey: 6
    });

    expect(result.rawCoord.raw_x).toBe(61);
    expect(result.applied.xSource).toBe("cardinal");
  });

  it("applies linear modifiers relative to center, not cardinal defaults", () => {
    const result = evaluate({
      bank: {
        xCenter: 128,
        left: 200,
        xModifiers: {
          x1: 20,
          x2: 40,
          x3: 60
        }
      },
      directionKey: 4,
      modifiers: ["x1"]
    });

    expect(result.rawCoord.raw_x).toBe(108);
    expect(result.applied).toMatchObject({
      xSource: "linear",
      xModifier: "x1"
    });
  });

  it("supports flipper-style multitilt overflow arithmetic", () => {
    const parameterSet = createParameterSet({
      normal: {
        xCenter: 128,
        tiltModifiers: {
          tilt1: {
            x: 197,
            yUp: 40,
            yDown: 40
          },
          tilt2: {
            x: 0,
            yUp: 0,
            yDown: 0
          },
          tilt3: {
            x: 0,
            yUp: 0,
            yDown: 0
          }
        }
      }
    });

    expect(
      evaluateSmashBoxLeftStick(parameterSet, {
        direction: directionKeyToSmashBoxResolvedDirection(6),
        modifiers: ["tilt1"]
      }).rawCoord.raw_x
    ).toBe(69);
    expect(
      evaluateSmashBoxLeftStick(parameterSet, {
        direction: directionKeyToSmashBoxResolvedDirection(4),
        modifiers: ["tilt1"]
      }).rawCoord.raw_x
    ).toBe(187);
  });

  it("applies multitilt only to axes with active directions", () => {
    const left = evaluate({
      directionKey: 4,
      modifiers: ["tilt1"],
      bank: {
        xCenter: 128,
        yCenter: 128,
        tiltModifiers: {
          tilt1: {
            x: 197,
            yUp: 40,
            yDown: 40
          },
          tilt2: {
            x: 0,
            yUp: 0,
            yDown: 0
          },
          tilt3: {
            x: 0,
            yUp: 0,
            yDown: 0
          }
        }
      }
    });
    const upRight = evaluate({
      directionKey: 9,
      modifiers: ["tilt1"],
      bank: {
        xCenter: 128,
        yCenter: 128,
        tiltModifiers: {
          tilt1: {
            x: 197,
            yUp: 40,
            yDown: 40
          },
          tilt2: {
            x: 0,
            yUp: 0,
            yDown: 0
          },
          tilt3: {
            x: 0,
            yUp: 0,
            yDown: 0
          }
        }
      }
    });

    expect(left.rawCoord).toEqual({
      raw_x: 187,
      raw_y: 128
    });
    expect(left.applied.ySource).toBe("center");
    expect(upRight.rawCoord).toEqual({
      raw_x: 69,
      raw_y: 168
    });
    expect(upRight.applied).toMatchObject({
      xSource: "tilt",
      ySource: "tilt"
    });
  });

  it("lets linear modifiers beat multitilt on the same axis", () => {
    const result = evaluate({
      directionKey: 9,
      modifiers: ["x2", "tilt1"]
    });

    expect(result.rawCoord).toEqual({
      raw_x: 168,
      raw_y: 168
    });
    expect(result.applied).toMatchObject({
      xSource: "linear",
      xModifier: "x2",
      ySource: "tilt",
      yModifier: "tilt1"
    });
  });

  it("combines X and Y linear modifiers on perpendicular axes", () => {
    const result = evaluate({
      directionKey: 9,
      modifiers: ["x1", "y1"]
    });

    expect(result.rawCoord).toEqual({
      raw_x: 148,
      raw_y: 148
    });
    expect(result.applied).toMatchObject({
      xSource: "linear",
      xModifier: "x1",
      ySource: "linear",
      yModifier: "y1"
    });
  });

  it("fuses x1+x2 into x3 and y1+y2 into y3", () => {
    const result = evaluate({
      directionKey: 9,
      modifiers: ["x1", "x2", "y1", "y2"]
    });

    expect(result.rawCoord).toEqual({
      raw_x: 188,
      raw_y: 188
    });
    expect(result.applied).toMatchObject({
      xModifier: "x3",
      yModifier: "y3"
    });
  });

  it("fuses tilt1+tilt2 into tilt3", () => {
    const result = evaluate({
      directionKey: 9,
      modifiers: ["tilt1", "tilt2"],
      bank: {
        tiltModifiers: {
          tilt1: {
            x: 10,
            yUp: 10,
            yDown: 10
          },
          tilt2: {
            x: 20,
            yUp: 20,
            yDown: 20
          },
          tilt3: {
            x: 80,
            yUp: 70,
            yDown: 60
          }
        }
      }
    });

    expect(result.rawCoord).toEqual({
      raw_x: 208,
      raw_y: 198
    });
    expect(result.applied).toMatchObject({
      xModifier: "tilt3",
      yModifier: "tilt3"
    });
  });

  it("uses the Mode bank for centers, defaults, and modifiers", () => {
    const parameterSet = createParameterSet({
      normal: {
        xCenter: 128,
        right: 195,
        xModifiers: {
          x1: 20,
          x2: 40,
          x3: 60
        }
      },
      mode: {
        xCenter: 100,
        yCenter: 150,
        right: 210,
        up: 220,
        xModifiers: {
          x1: 7,
          x2: 8,
          x3: 9
        },
        yModifiers: {
          y1Up: 9,
          y1Down: 10,
          y2Up: 20,
          y2Down: 21,
          y3Up: 30,
          y3Down: 31
        }
      }
    });

    const defaultResult = evaluateSmashBoxLeftStick(parameterSet, {
      direction: directionKeyToSmashBoxResolvedDirection(6),
      modifiers: ["mode"]
    });
    const modifierResult = evaluateSmashBoxLeftStick(parameterSet, {
      direction: directionKeyToSmashBoxResolvedDirection(9),
      modifiers: ["mode", "x1", "y1"]
    });

    expect(defaultResult).toMatchObject({
      activeBank: "mode",
      rawCoord: {
        raw_x: 210,
        raw_y: 150
      }
    });
    expect(modifierResult).toMatchObject({
      activeBank: "mode",
      rawCoord: {
        raw_x: 107,
        raw_y: 159
      }
    });
  });

  it("supports non-center neutral output from the Mode bank", () => {
    const result = evaluate({
      directionKey: 5,
      modifiers: ["mode"],
      parameterSet: createParameterSet({
        mode: {
          xCenter: 128,
          yCenter: 200
        }
      })
    });

    expect(result).toMatchObject({
      activeBank: "mode",
      rawCoord: {
        raw_x: 128,
        raw_y: 200
      },
      applied: {
        xSource: "center",
        ySource: "center"
      }
    });
  });
});

function evaluate({
  bank,
  directionKey,
  modifiers = [],
  parameterSet
}: {
  directionKey: 1 | 4 | 5 | 6 | 9;
  modifiers?: readonly SmashBoxModifierButton[];
  bank?: PartialBank;
  parameterSet?: SmashBoxParameterSet;
}): ReturnType<typeof evaluateSmashBoxLeftStick> {
  return evaluateSmashBoxLeftStick(
    parameterSet ?? createParameterSet(bank === undefined ? {} : { normal: bank }),
    {
      direction: directionKeyToSmashBoxResolvedDirection(directionKey),
      modifiers
    }
  );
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
