import { describe, expect, it } from "vitest";
import {
  resolveGroundedAttackStandingNeutral,
  resolveStandingGroundedAttackBase,
  type GroundedAttackStandingNeutralResolvedOutcome
} from "./groundedAttackStandingNeutralResolver";
import { groundedAttackStandingNeutralResolverListingRows } from "./groundedAttackStandingNeutralRowSequence";

describe("resolveGroundedAttackStandingNeutral", () => {
  it("uses effective_x/effective_y inputs and map-variant-scoped metadata", () => {
    const resolved = resolveGroundedAttackStandingNeutral({
      effective_x: 0,
      effective_y: 0
    });

    expect(resolved.mapVariantId).toBe("grounded_attacks.standing.neutral");
    expect(resolved.inputSource).toBe("LEFT_STICK");
    expect(resolved.provenance).toEqual({
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      sheetName: "Standing",
      mapVariantHeader: "5 - Neutral",
      mapVariantId: "grounded_attacks.standing.neutral"
    });
  });

  it("uses 87/-87 activation boundaries for non-integer 0.72 thresholds", () => {
    expect(resolveLabel(0, 87)).toBe("U-Smash");
    expect(resolveLabel(0, 86)).not.toBe("U-Smash");

    expect(resolveLabel(0, -87)).toBe("D-Smash");
    expect(resolveLabel(0, -86)).not.toBe("D-Smash");
  });

  it("activates the major threshold families at expected boundaries", () => {
    expect(resolveLabel(102, 0)).toBe("F-Smash");
    expect(resolveLabel(101, 0)).toBe("F-Tilt");

    expect(resolveLabel(30, 0)).toBe("F-Tilt");
    expect(resolveLabel(29, 0)).toBe("Jab");

    expect(resolveLabel(0, 30)).toBe("U-Tilt");
    expect(resolveLabel(0, 29)).toBe("Jab");

    expect(resolveLabel(0, -30)).toBe("D-Tilt");
    expect(resolveLabel(0, -29)).toBe("Jab");
  });

  it("keeps the near-threshold side-angle cone boundary as Jab at x=±27 and y=±30/±32", () => {
    expect(resolveLabel(27, 30)).toBe("Jab");
    expect(resolveLabel(27, 32)).toBe("Jab");
    expect(resolveLabel(27, -30)).toBe("Jab");
    expect(resolveLabel(27, -32)).toBe("Jab");

    expect(resolveLabel(-27, 30)).toBe("Jab");
    expect(resolveLabel(-27, 32)).toBe("Jab");
    expect(resolveLabel(-27, -30)).toBe("Jab");
    expect(resolveLabel(-27, -32)).toBe("Jab");
  });

  it("preserves a legacy mode without the side-angle cone guard for boundary diagnostics only", () => {
    const legacy = (x: number, y: number) =>
      resolveGroundedAttackStandingNeutral(
        { effective_x: x, effective_y: y },
        { tiltSideConeGuardEnabled: false }
      ).sourceLabel;

    expect(legacy(27, 30)).toBe("U-Tilt");
    expect(legacy(-27, 30)).toBe("Turnaround U-Tilt");
    expect(legacy(27, -30)).toBe("D-Tilt");
    expect(legacy(-27, -30)).toBe("D-Tilt");
  });

  it("preserves source/canonical/user-facing label layers including turnaround labels", () => {
    const fSmash = resolveGroundedAttackStandingNeutral({
      effective_x: 102,
      effective_y: 0
    });
    expect(outcomeTuple(fSmash)).toEqual([
      "F-Smash",
      "f_smash",
      "F-Smash"
    ]);

    const turnaroundUpTilt = resolveGroundedAttackStandingNeutral({
      effective_x: -40,
      effective_y: 70
    });
    expect(outcomeTuple(turnaroundUpTilt)).toEqual([
      "Turnaround U-Tilt",
      "u_tilt_turnaround",
      "Turnaround U-Tilt"
    ]);
  });

  it("selects the base action before applying angle refinements", () => {
    const verticalBase = resolveStandingGroundedAttackBase({
      effective_x: 30,
      effective_y: 50
    });
    expect(verticalBase.sourceLabel).toBe("U-Tilt");

    const sideBase = resolveStandingGroundedAttackBase({
      effective_x: 80,
      effective_y: 40
    });
    expect(sideBase.sourceLabel).toBe("F-Tilt");

    const sideResolved = resolveGroundedAttackStandingNeutral({
      effective_x: 80,
      effective_y: 40
    });
    expect(sideResolved.sourceLabel).toBe("Upward F-Tilt");
    expect(sideResolved.baseAction).toBe("f_tilt");
    expect(sideResolved.refinement).toMatchObject({
      parentCanonicalLabel: "f_tilt",
      canonicalLabel: "f_tilt_up_angled"
    });
  });

  it("refines F-Smash angle labels only after F-Smash wins the base stage", () => {
    const resolved = resolveGroundedAttackStandingNeutral({
      effective_x: 120,
      effective_y: 40
    });

    expect(resolved.sourceLabel).toBe("Upward S-Smash");
    expect(resolved.baseAction).toBe("f_smash");
    expect(resolved.refinement).toMatchObject({
      parentCanonicalLabel: "f_smash",
      canonicalLabel: "f_smash_up_angled"
    });
  });

  it("records resolver metadata for fallback and unrefined base outcomes", () => {
    const fallback = resolveGroundedAttackStandingNeutral({
      effective_x: 0,
      effective_y: 0
    });
    expect(fallback.semanticRole).toBe("fallback_default");
    expect(fallback.resolverDecisionLayer).toBe("fallback");
    expect(fallback.baseAction).toBe("jab");
    expect(fallback.refinement).toBeNull();

    const straightFTilt = resolveGroundedAttackStandingNeutral({
      effective_x: 80,
      effective_y: 0
    });
    expect(straightFTilt.sourceLabel).toBe("F-Tilt");
    expect(straightFTilt.semanticRole).toBe("base_action_selector");
    expect(straightFTilt.baseAction).toBe("f_tilt");
    expect(straightFTilt.refinement).toBeNull();
  });

  it.each([-1, 1])("measures both side attacks from the pressed horizontal, sign %i", (sign) => {
    expect(resolveLabel(sign * 55, 23)).toBe("F-Tilt");
    expect(resolveLabel(sign * 55, 24)).toBe("Upward F-Tilt");
    expect(resolveLabel(sign * 87, -25)).toBe("F-Tilt");
    expect(resolveLabel(sign * 87, -27)).toBe("Downward F-Tilt");
    expect(resolveLabel(sign * 118, 32)).toBe("F-Smash");
    expect(resolveLabel(sign * 118, 34)).toBe("Upward S-Smash");
    expect(resolveLabel(sign * 118, -34)).toBe("Downward S-Smash");
  });

  it("reserves absolute-angle mode for legacy comparisons", () => {
    const absolute = resolveGroundedAttackStandingNeutral(
      {
        effective_x: -127,
        effective_y: 35
      },
      { angleMode: "absolute" }
    );
    const sideRelative = resolveGroundedAttackStandingNeutral(
      {
        effective_x: -127,
        effective_y: 35
      },
      { angleMode: "side_relative" }
    );
    const defaultMode = resolveGroundedAttackStandingNeutral({
      effective_x: -127,
      effective_y: 35
    });

    expect(absolute.sourceLabel).toBe("Upward S-Smash");
    expect(sideRelative.sourceLabel).toBe("F-Smash");
    expect(defaultMode.sourceLabel).toBe(sideRelative.sourceLabel);
  });

  it("does not encode output_id membership in resolver rows", () => {
    const serializedRows = JSON.stringify(groundedAttackStandingNeutralResolverListingRows);
    const serializedOutcome = JSON.stringify(
      resolveGroundedAttackStandingNeutral({
        effective_x: 0,
        effective_y: 0
      })
    );

    expect(serializedRows).not.toContain("left_stick:");
    expect(serializedOutcome).not.toContain("left_stick:");
  });
});

function resolveLabel(effective_x: number, effective_y: number): string {
  return resolveGroundedAttackStandingNeutral({ effective_x, effective_y })
    .sourceLabel;
}

function outcomeTuple(
  resolved: GroundedAttackStandingNeutralResolvedOutcome
): [string, string, string] {
  return [resolved.sourceLabel, resolved.canonicalLabel, resolved.userFacingLabel];
}
