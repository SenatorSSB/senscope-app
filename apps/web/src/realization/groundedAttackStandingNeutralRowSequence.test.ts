import { describe, expect, it } from "vitest";
import {
  groundedAttackStandingNeutralFlatPriorityInterpretationStatus,
  groundedAttackStandingNeutralResolverListingRows
} from "./groundedAttackStandingNeutralRowSequence";

describe("groundedAttackStandingNeutralResolverListingRows", () => {
  it("is scoped to grounded_attacks.standing.neutral and preserves first-to-last listing order", () => {
    expect(
      groundedAttackStandingNeutralResolverListingRows.every(
        (row) => row.mapVariantId === "grounded_attacks.standing.neutral"
      )
    ).toBe(true);
    expect(
      groundedAttackStandingNeutralResolverListingRows.map((row) => row.priorityIndex)
    ).toEqual([...groundedAttackStandingNeutralResolverListingRows.keys()]);
    expect(
      groundedAttackStandingNeutralResolverListingRows.map((row) => row.row)
    ).toEqual([3, 5, 7, 8, 10, 12, 13, 15, 16, 17, 18, 19, 20]);
  });

  it("includes full-map source labels needed for grounded attack compilation", () => {
    const labels = groundedAttackStandingNeutralResolverListingRows.map(
      (row) => row.sourceLabel
    );
    expect(labels).toEqual(
      expect.arrayContaining([
        "Jab",
        "F-Tilt",
        "Upward F-Tilt",
        "Downward F-Tilt",
        "U-Tilt",
        "D-Tilt",
        "F-Smash",
        "Upward S-Smash",
        "Downward S-Smash",
        "U-Smash",
        "D-Smash",
        "Turnaround U-Tilt",
        "Turnaround D-Tilt"
      ])
    );
  });

  it("classifies every extracted row with explicit resolver-local semantic roles", () => {
    expect(
      groundedAttackStandingNeutralResolverListingRows.map((row) => [
        row.sourceLabel,
        row.semanticRole,
        row.resolverDecisionLayer,
        row.parentCanonicalLabel
      ])
    ).toEqual([
      ["Jab", "fallback_default", "fallback", null],
      ["U-Tilt", "base_action_selector", "base_action", null],
      ["Turnaround U-Tilt", "turnaround_variant", "base_action", "u_tilt"],
      ["U-Smash", "base_action_selector", "base_action", null],
      ["D-Tilt", "base_action_selector", "base_action", null],
      ["Turnaround D-Tilt", "turnaround_variant", "base_action", "d_tilt"],
      ["D-Smash", "base_action_selector", "base_action", null],
      ["F-Tilt", "base_action_selector", "base_action", null],
      ["Upward F-Tilt", "angle_refinement", "angle_refinement", "f_tilt"],
      ["Downward F-Tilt", "angle_refinement", "angle_refinement", "f_tilt"],
      ["F-Smash", "base_action_selector", "base_action", null],
      ["Upward S-Smash", "angle_refinement", "angle_refinement", "f_smash"],
      ["Downward S-Smash", "angle_refinement", "angle_refinement", "f_smash"]
    ]);
    expect(
      groundedAttackStandingNeutralResolverListingRows.some(
        (row) => (row.semanticRole as string) === "unknown"
      )
    ).toBe(false);
  });

  it("represents the base/refinement distinction and rejects flat final-label priority", () => {
    const refinements = groundedAttackStandingNeutralResolverListingRows.filter(
      (row) => row.resolverDecisionLayer === "angle_refinement"
    );
    expect(refinements.map((row) => row.sourceLabel)).toEqual([
      "Upward F-Tilt",
      "Downward F-Tilt",
      "Upward S-Smash",
      "Downward S-Smash"
    ]);
    expect(
      refinements.every((row) => row.parentCanonicalLabel === "f_tilt" || row.parentCanonicalLabel === "f_smash")
    ).toBe(true);
    expect(groundedAttackStandingNeutralFlatPriorityInterpretationStatus).toMatchObject({
      status: "rejected_after_b44_b45_validation",
      supersededBy: "role_aware_base_then_refinement_resolver"
    });
  });

  it("records extractor provenance and keeps generic workbook row order guardrail outside this module", () => {
    const extractedFrom = groundedAttackStandingNeutralResolverListingRows[0]?.extractedFrom;
    expect(extractedFrom).toEqual({
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      extractionSurface:
        "tools/dataset-compiler/dataset_compiler/grounded_attack_resolver_rows.py",
      extractionTest:
        "tools/dataset-compiler/tests/test_grounded_attack_resolver_rows.py"
    });

    const serialized = JSON.stringify(groundedAttackStandingNeutralResolverListingRows);
    expect(serialized).not.toContain("generic_workbook_row_order_non_semantic");
  });
});
