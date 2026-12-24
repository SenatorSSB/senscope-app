import { describe, expect, it } from "vitest";
import {
  resolveSpecialActionSelection,
  type SpecialActionContext,
  type SpecialActionResult
} from "./specialActionSelection.js";

function expectResolved(
  effectiveX: number,
  effectiveY: number,
  expected: Record<SpecialActionContext, SpecialActionResult>
): void {
  for (const context of ["STANDING", "CROUCHING", "AIRBORNE"] as const) {
    expect(resolveSpecialActionSelection(context, effectiveX, effectiveY)).toBe(
      expected[context]
    );
  }
}

describe("special action selection resolver", () => {
  it("resolves the confirmed manual overpaint correction at effective (101, -79)", () => {
    expectResolved(101, -79, {
      STANDING: "WEAK_SIDE_B",
      CROUCHING: "WEAK_SIDE_B",
      AIRBORNE: "DOWN_B"
    });
  });

  it("resolves side and strong-side thresholds", () => {
    expectResolved(71, 0, {
      STANDING: "NEUTRAL_B",
      CROUCHING: "NEUTRAL_B",
      AIRBORNE: "NEUTRAL_B"
    });
    expectResolved(72, 0, {
      STANDING: "WEAK_SIDE_B",
      CROUCHING: "WEAK_SIDE_B",
      AIRBORNE: "WEAK_SIDE_B"
    });
    expectResolved(101, 0, {
      STANDING: "WEAK_SIDE_B",
      CROUCHING: "WEAK_SIDE_B",
      AIRBORNE: "WEAK_SIDE_B"
    });
    expectResolved(102, 0, {
      STANDING: "STRONG_SIDE_B",
      CROUCHING: "STRONG_SIDE_B",
      AIRBORNE: "STRONG_SIDE_B"
    });
  });

  it("resolves the down threshold on the vertical axis", () => {
    expectResolved(0, -59, {
      STANDING: "NEUTRAL_B",
      CROUCHING: "NEUTRAL_B",
      AIRBORNE: "NEUTRAL_B"
    });
    expectResolved(0, -60, {
      STANDING: "DOWN_B",
      CROUCHING: "DOWN_B",
      AIRBORNE: "DOWN_B"
    });
  });

  it("resolves context priority in side/down overlap", () => {
    expectResolved(72, -60, {
      STANDING: "WEAK_SIDE_B",
      CROUCHING: "WEAK_SIDE_B",
      AIRBORNE: "DOWN_B"
    });
    expectResolved(72, -80, {
      STANDING: "WEAK_SIDE_B",
      CROUCHING: "DOWN_B",
      AIRBORNE: "DOWN_B"
    });
  });
});
