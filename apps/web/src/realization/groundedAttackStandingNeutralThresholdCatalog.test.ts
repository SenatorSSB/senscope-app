import { describe, expect, it } from "vitest";
import { groundedAttackStandingNeutralThresholdCatalog } from "./groundedAttackStandingNeutralThresholdCatalog";

describe("groundedAttackStandingNeutralThresholdCatalog", () => {
  it("uses the exact catalog id, map variant id, and LEFT_STICK source identity", () => {
    expect(groundedAttackStandingNeutralThresholdCatalog.catalogId).toBe(
      "ssbu_left_stick_grounded_attack_standing_neutral_threshold_catalog_v0"
    );
    expect(
      groundedAttackStandingNeutralThresholdCatalog.sourceIdentity.mapVariantId
    ).toBe("grounded_attacks.standing.neutral");
    expect(groundedAttackStandingNeutralThresholdCatalog.inputSource).toBe(
      "LEFT_STICK"
    );
    expect(groundedAttackStandingNeutralThresholdCatalog.sourceIdentity).toMatchObject(
      {
        workbookFamily: "Grounded Attacks",
        workbookDisplayPath: "Grounded Attacks / Values & Maps.xlsx",
        sheetName: "Standing",
        mapVariantHeader: "5 - Neutral",
        mapVariantLabel: "Standing / 5 - Neutral"
      }
    );
  });

  it("preserves required source labels without collapsing to generic smash labels", () => {
    const sourceLabels = groundedAttackStandingNeutralThresholdCatalog.labelLayers.map(
      (entry) => entry.sourceLabel
    );

    expect(sourceLabels).toEqual(
      expect.arrayContaining([
        "F-Smash",
        "Upward S-Smash",
        "Downward S-Smash",
        "U-Smash",
        "D-Smash",
        "Jab",
        "F-Tilt",
        "Upward F-Tilt",
        "Downward F-Tilt",
        "U-Tilt",
        "D-Tilt",
        "Turnaround U-Tilt",
        "Turnaround D-Tilt"
      ])
    );
    expect(sourceLabels).not.toContain("Smash");
    expect(sourceLabels).not.toContain("Attack");
  });

  it("preserves angled user-facing labels", () => {
    const userFacingLabels =
      groundedAttackStandingNeutralThresholdCatalog.labelLayers.map(
        (entry) => entry.userFacingLabel
      );

    expect(userFacingLabels).toEqual(
      expect.arrayContaining(["Up-angled F-Smash", "Down-angled F-Smash"])
    );
  });

  it("encodes all required threshold facts by source param name", () => {
    const thresholdParamNames =
      groundedAttackStandingNeutralThresholdCatalog.thresholdFacts.map(
        (fact) => fact.sourceParamName
      );

    expect(thresholdParamNames).toEqual(
      expect.arrayContaining([
        "dash_stick_x",
        "attack_s3_stick_x",
        "attack_hi3_stick_y",
        "attack_lw3_stick_y",
        "attack_hi4_stick_y",
        "attack_lw4_stick_y",
        "attack_s3_stick_dir_hi",
        "attack_s3_stick_dir_lw",
        "attack_s4_stick_dir_hi",
        "attack_s4_stick_dir_lw"
      ])
    );
  });

  it("uses activation boundaries for non-integer 0.72 and -0.72 thresholds", () => {
    const byId = new Map(
      groundedAttackStandingNeutralThresholdCatalog.thresholdFacts.map((fact) => [
        fact.thresholdId,
        fact
      ])
    );

    expect(byId.get("attack_hi4_stick_y")?.scaledValue).toEqual({
      kind: "effective_component",
      value: 86.4
    });
    expect(byId.get("attack_hi4_stick_y")?.activationBoundary).toEqual({
      metric: "effective_y",
      comparison: ">=",
      value: 87
    });

    expect(byId.get("attack_lw4_stick_y")?.scaledValue).toEqual({
      kind: "effective_component",
      value: -86.4
    });
    expect(byId.get("attack_lw4_stick_y")?.activationBoundary).toEqual({
      metric: "effective_y",
      comparison: "<=",
      value: -87
    });
  });

  it("keeps threshold facts as activation predicates, not safe-bound substitutions", () => {
    for (const threshold of groundedAttackStandingNeutralThresholdCatalog.thresholdFacts) {
      expect(threshold.semanticRole).toBe("activation_predicate");
      expect(threshold.activationBoundary).toHaveProperty("comparison");
    }
  });

  it("encodes grounded-attacks standing-neutral resolver-local listing order semantics", () => {
    expect(groundedAttackStandingNeutralThresholdCatalog.candidatePriorityOrder).toEqual(
      expect.objectContaining({
        status: "domain_confirmed_workbook_listing_order",
        confirmationSource: [
          "user_domain_confirmation",
          "values_and_maps_resolver_local_listing"
        ],
        prioritySemantics: [
          "first_listed_row_highest_priority",
          "last_listed_row_lowest_priority"
        ],
        appliesTo: "grounded_attacks.standing.neutral",
        guardrail: "generic_workbook_row_order_non_semantic",
        rowSequenceEncoding:
          "encoded_from_b43_standing_neutral_listing_extractor",
        validationRequirement:
          "must_match_standing_neutral_final_winner_fixture_before_rule_compiled_promotion"
      })
    );

    const diagnostics =
      groundedAttackStandingNeutralThresholdCatalog.candidatePriorityOrder.diagnostics.join(
        " "
      );
    expect(diagnostics).toMatch(/first listed row has highest priority/i);
    expect(diagnostics).toMatch(/must not be generalized to arbitrary workbook row order/i);
    expect(
      groundedAttackStandingNeutralThresholdCatalog.resolverListingRows
    ).toHaveLength(13);
  });

  it("does not encode output_id membership or emit rule-compiled lookups", () => {
    expect(groundedAttackStandingNeutralThresholdCatalog.boundaries).toEqual({
      emitsResolvedOutcomeLookup: false,
      includesOutputIdMembership: false,
      ruleCompiledStatus: "deferred"
    });

    const serialized = JSON.stringify(
      groundedAttackStandingNeutralThresholdCatalog
    );
    expect(serialized).not.toContain("left_stick:");
    expect(serialized).not.toContain("outcomes_by_output_id");
  });
});
