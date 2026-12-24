import { describe, expect, it } from "vitest";
import {
  buildGroundedAttackStandingNeutralMismatchDiagnostics,
  buildGroundedAttackStandingNeutralMismatchSample
} from "./groundedAttackStandingNeutralMismatchDiagnostics";
import type { GroundedAttackStandingNeutralResolvedOutcome } from "./groundedAttackStandingNeutralResolver";

describe("groundedAttackStandingNeutralMismatchDiagnostics", () => {
  it("groups mismatches by expected/actual labels and x sign", () => {
    const mismatches = [
      createMismatchSample({
        outputId: "left_stick:00010",
        effectiveX: -90,
        effectiveY: 40,
        expectedFixtureLabel: "Upward F-Tilt",
        absoluteLabel: "F-Tilt",
        absoluteRuleId: "grounded_attacks.standing.neutral.row_15",
        absolutePredicateKey: "f_tilt_abs_x_gte_30",
        sideRelativeLabel: "Upward F-Tilt",
        sideRelativeRuleId: "grounded_attacks.standing.neutral.row_16",
        sideRelativePredicateKey: "upward_f_tilt_angle_gate"
      }),
      createMismatchSample({
        outputId: "left_stick:00011",
        effectiveX: -95,
        effectiveY: 45,
        expectedFixtureLabel: "Upward F-Tilt",
        absoluteLabel: "F-Tilt",
        absoluteRuleId: "grounded_attacks.standing.neutral.row_15",
        absolutePredicateKey: "f_tilt_abs_x_gte_30",
        sideRelativeLabel: "Upward F-Tilt",
        sideRelativeRuleId: "grounded_attacks.standing.neutral.row_16",
        sideRelativePredicateKey: "upward_f_tilt_angle_gate"
      }),
      createMismatchSample({
        outputId: "left_stick:00012",
        effectiveX: 102,
        effectiveY: 40,
        expectedFixtureLabel: "Upward S-Smash",
        absoluteLabel: "F-Smash",
        absoluteRuleId: "grounded_attacks.standing.neutral.row_18",
        absolutePredicateKey: "f_smash_abs_x_gte_102",
        sideRelativeLabel: "Upward S-Smash",
        sideRelativeRuleId: "grounded_attacks.standing.neutral.row_19",
        sideRelativePredicateKey: "upward_s_smash_angle_gate"
      })
    ];

    const diagnostics = buildGroundedAttackStandingNeutralMismatchDiagnostics({
      mismatches
    });

    expect(diagnostics.groupedByExpectedActual[0]).toEqual({
      expectedFixtureLabel: "Upward F-Tilt",
      actualRuleLabel: "F-Tilt",
      count: 2
    });
    expect(diagnostics.groupedByExpectedActualAndXSign[0]).toEqual({
      expectedFixtureLabel: "Upward F-Tilt",
      actualRuleLabel: "F-Tilt",
      xSign: "x_lt_0",
      count: 2
    });
    expect(diagnostics.groupedByXSign).toEqual([
      {
        xSign: "x_lt_0",
        count: 2
      },
      {
        xSign: "x_gt_0",
        count: 1
      }
    ]);
    expect(diagnostics.groupedByActualRule[0]).toEqual({
      actualRuleId: "grounded_attacks.standing.neutral.row_15",
      actualRuleLabel: "F-Tilt",
      count: 2
    });
    expect(diagnostics.sideRelativeComparison).toMatchObject({
      evaluatedMismatchCount: 3,
      differsFromAbsoluteCount: 3,
      matchesExpectedFixtureCount: 3
    });
  });

  it("records representative sample angle and threshold comparisons", () => {
    const sample = createMismatchSample({
      outputId: "left_stick:01000",
      effectiveX: -80,
      effectiveY: -40,
      expectedFixtureLabel: "Downward F-Tilt",
      absoluteLabel: "F-Tilt",
      absoluteRuleId: "grounded_attacks.standing.neutral.row_15",
      absolutePredicateKey: "f_tilt_abs_x_gte_30",
      sideRelativeLabel: "Downward F-Tilt",
      sideRelativeRuleId: "grounded_attacks.standing.neutral.row_17",
      sideRelativePredicateKey: "downward_f_tilt_angle_gate"
    });

    expect(sample).toMatchObject({
      outputId: "left_stick:01000",
      effectiveX: -80,
      effectiveY: -40,
      expectedFixtureLabel: "Downward F-Tilt",
      actualRuleLabel: "F-Tilt",
      actualRuleId: "grounded_attacks.standing.neutral.row_15",
      xSign: "x_lt_0",
      effectiveYBand: "y_lte_neg_35",
      sideAngleClass: "downward_side_angle_region",
      thresholdComparisons: {
        absXGte30: true,
        absXGte102: false,
        yGte35: false,
        yLteNeg35: true,
        absoluteAngleGte028: false,
        absoluteAngleLteNeg028: true,
        sideRelativeAngleGte028: false,
        sideRelativeAngleLteNeg028: true
      },
      sideRelativeComparison: {
        ruleLabel: "Downward F-Tilt",
        ruleId: "grounded_attacks.standing.neutral.row_17",
        predicateKey: "downward_f_tilt_angle_gate",
        differsFromAbsolute: true,
        matchesExpectedFixture: true
      }
    });
    expect(sample.absoluteAngleRad).toBeCloseTo(-2.677945044588987, 10);
    expect(sample.sideRelativeAngleRad).toBeCloseTo(-0.4636476090008061, 10);
  });
});

function createMismatchSample(args: {
  outputId: string;
  effectiveX: number;
  effectiveY: number;
  expectedFixtureLabel: string | null;
  absoluteLabel: GroundedAttackStandingNeutralResolvedOutcome["sourceLabel"];
  absoluteRuleId: string;
  absolutePredicateKey: GroundedAttackStandingNeutralResolvedOutcome["predicateKey"];
  sideRelativeLabel: GroundedAttackStandingNeutralResolvedOutcome["sourceLabel"];
  sideRelativeRuleId: string;
  sideRelativePredicateKey: GroundedAttackStandingNeutralResolvedOutcome["predicateKey"];
}) {
  return buildGroundedAttackStandingNeutralMismatchSample({
    outputId: args.outputId,
    effectiveX: args.effectiveX,
    effectiveY: args.effectiveY,
    expectedFixtureLabel: args.expectedFixtureLabel,
    absoluteResolved: createResolvedOutcome({
      sourceLabel: args.absoluteLabel,
      ruleId: args.absoluteRuleId,
      predicateKey: args.absolutePredicateKey
    }),
    sideRelativeResolved: createResolvedOutcome({
      sourceLabel: args.sideRelativeLabel,
      ruleId: args.sideRelativeRuleId,
      predicateKey: args.sideRelativePredicateKey
    })
  });
}

function createResolvedOutcome(args: {
  sourceLabel: GroundedAttackStandingNeutralResolvedOutcome["sourceLabel"];
  ruleId: string;
  predicateKey: GroundedAttackStandingNeutralResolvedOutcome["predicateKey"];
}): GroundedAttackStandingNeutralResolvedOutcome {
  return {
    mapVariantId: "grounded_attacks.standing.neutral",
    inputSource: "LEFT_STICK",
    sourceLabel: args.sourceLabel,
    canonicalLabel: "f_tilt",
    userFacingLabel: args.sourceLabel,
    ruleId: args.ruleId,
    sourceRow: 15,
    priorityIndex: 7,
    predicateKey: args.predicateKey,
    semanticRole: "base_action_selector",
    resolverDecisionLayer: "base_action",
    baseAction: "f_tilt",
    refinement: null,
    provenance: {
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      sheetName: "Standing",
      mapVariantHeader: "5 - Neutral",
      mapVariantId: "grounded_attacks.standing.neutral"
    }
  };
}
