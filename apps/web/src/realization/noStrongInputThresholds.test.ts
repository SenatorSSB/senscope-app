import { describe, expect, it } from "vitest";
import {
  explainNoStrongInputBoundResult,
  isWithinNoStrongInputEffectiveBounds,
  noStrongInputEffectiveBounds,
  noStrongInputThresholdInventory,
  type NoStrongInputThresholdFamilyId
} from "./noStrongInputThresholds";

const expectedFamilyIds: readonly NoStrongInputThresholdFamilyId[] = [
  "side_smash",
  "up_smash",
  "down_smash",
  "shield_roll",
  "shield_spotdodge",
  "strong_side_special"
];

describe("no-strong-input thresholds", () => {
  it("defines the canonical effective-output bounds", () => {
    expect(noStrongInputEffectiveBounds).toEqual({
      minEffectiveX: -84,
      maxEffectiveX: 84,
      minEffectiveY: -84,
      maxEffectiveY: 86
    });
  });

  it("accepts inside and boundary examples", () => {
    expect(isWithinNoStrongInputEffectiveBounds({ effective_x: 0, effective_y: 0 }))
      .toBe(true);
    expect(isWithinNoStrongInputEffectiveBounds({ effective_x: -84, effective_y: -84 }))
      .toBe(true);
    expect(isWithinNoStrongInputEffectiveBounds({ effective_x: 84, effective_y: 86 }))
      .toBe(true);
  });

  it("rejects examples outside any bound", () => {
    expect(isWithinNoStrongInputEffectiveBounds({ effective_x: -85, effective_y: 0 }))
      .toBe(false);
    expect(isWithinNoStrongInputEffectiveBounds({ effective_x: 85, effective_y: 0 }))
      .toBe(false);
    expect(isWithinNoStrongInputEffectiveBounds({ effective_x: 0, effective_y: -85 }))
      .toBe(false);
    expect(isWithinNoStrongInputEffectiveBounds({ effective_x: 0, effective_y: 87 }))
      .toBe(false);
  });

  it("reports failed effective component bounds", () => {
    expect(
      explainNoStrongInputBoundResult({ effective_x: -85, effective_y: 87 })
    ).toEqual({
      withinBounds: false,
      failedBounds: ["effective_x", "effective_y"]
    });
  });

  it("includes all six covered families", () => {
    expect(noStrongInputThresholdInventory.map((entry) => entry.id)).toEqual(
      expectedFamilyIds
    );
  });

  it("records which thresholds define or are covered by each core bound", () => {
    const byId = new Map(
      noStrongInputThresholdInventory.map((entry) => [entry.id, entry])
    );

    expect(byId.get("side_smash")?.safeBoundContribution).toBe(
      "covered_by_stricter_x_bound"
    );
    expect(byId.get("strong_side_special")?.safeBoundContribution).toBe(
      "covered_by_stricter_x_bound"
    );
    expect(byId.get("down_smash")?.safeBoundContribution).toBe(
      "covered_by_stricter_negative_y_bound"
    );
    expect(byId.get("shield_roll")?.safeBoundContribution).toBe("defines_x_bound");
    expect(byId.get("shield_spotdodge")?.safeBoundContribution).toBe(
      "defines_negative_y_bound"
    );
    expect(byId.get("up_smash")?.safeBoundContribution).toBe(
      "defines_positive_y_bound"
    );

    for (const entry of noStrongInputThresholdInventory) {
      expect(entry.coveredByCoreEnvelope).toBe(true);
      expect(entry.coveredByCoreEnvelopeExplanation).toMatch(/bound|stricter/i);
    }
  });

  it("uses effective component names rather than raw coordinate names", () => {
    expect(
      isWithinNoStrongInputEffectiveBounds({ effective_x: 1, effective_y: 1 })
    ).toBe(true);

    // @ts-expect-error raw coordinate fields are intentionally not accepted.
    isWithinNoStrongInputEffectiveBounds({ raw_x: 128, raw_y: 128 });
  });

  it("keeps exported wording in eligibility territory", () => {
    const exportedText = JSON.stringify({
      noStrongInputEffectiveBounds,
      noStrongInputThresholdInventory
    });

    expect(exportedText).toMatch(/eligibility envelope/);
    expect(exportedText).not.toMatch(/final_outcome/);
    expect(exportedText).not.toMatch(/final gameplay outcome truth/);
  });
});
