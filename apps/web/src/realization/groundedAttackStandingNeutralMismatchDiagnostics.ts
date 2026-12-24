import type { GroundedAttackStandingNeutralResolvedOutcome } from "./groundedAttackStandingNeutralResolver";

const ANGLE_GATE_THRESHOLD_RAD = 0.28;
const SIDE_ATTACK_Y_THRESHOLD = 35;
const TILT_Y_BOUNDARY = 30;
const BACK_X_U_TILT_BOUNDARY = -27;
const BACK_X_D_TILT_BOUNDARY = -40;
const SIDE_ATTACK_F_TILT_X_THRESHOLD = 30;
const SIDE_ATTACK_S_SMASH_X_THRESHOLD = 102;

export type GroundedAttackStandingNeutralMismatchXSign =
  | "x_lt_0"
  | "x_eq_0"
  | "x_gt_0";

export type GroundedAttackStandingNeutralMismatchEffectiveYBand =
  | "y_lte_neg_35"
  | "y_between_neg_34_and_pos_34"
  | "y_gte_35";

export type GroundedAttackStandingNeutralSideAngleClass =
  | "non_side_angle_region"
  | "upward_side_angle_region"
  | "downward_side_angle_region";

export type GroundedAttackStandingNeutralMismatchSample = {
  outputId: string;
  effectiveX: number;
  effectiveY: number;
  expectedFixtureLabel: string | null;
  expectedLabelResolution: "lookup_majority" | "raw_override" | "missing_lookup";
  actualRuleLabel: string;
  actualRuleId: string;
  actualPredicateKey: GroundedAttackStandingNeutralResolvedOutcome["predicateKey"];
  rawSources: readonly {
    rawX: number;
    rawY: number;
  }[];
  rawOverrideInvolved: boolean;
  predicateActivation: {
    uTiltYGte30: boolean;
    turnaroundUTiltBackXLteNeg27: boolean;
    dTiltYLteNeg30: boolean;
    turnaroundDTiltBackXLteNeg40: boolean;
  };
  strictBoundaryImpact: {
    strictVerticalWouldDisableUTilt: boolean;
    strictVerticalWouldDisableDTilt: boolean;
    strictTurnaroundWouldDisableUTilt: boolean;
    strictTurnaroundWouldDisableDTilt: boolean;
  };
  xSign: GroundedAttackStandingNeutralMismatchXSign;
  effectiveYBand: GroundedAttackStandingNeutralMismatchEffectiveYBand;
  sideAngleClass: GroundedAttackStandingNeutralSideAngleClass;
  absoluteAngleRad: number;
  sideRelativeAngleRad: number;
  thresholdComparisons: {
    absXGte30: boolean;
    absXGte102: boolean;
    yGte35: boolean;
    yLteNeg35: boolean;
    absoluteAngleGte028: boolean;
    absoluteAngleLteNeg028: boolean;
    sideRelativeAngleGte028: boolean;
    sideRelativeAngleLteNeg028: boolean;
  };
  sideRelativeComparison: {
    ruleLabel: string;
    ruleId: string;
    predicateKey: GroundedAttackStandingNeutralResolvedOutcome["predicateKey"];
    differsFromAbsolute: boolean;
    matchesExpectedFixture: boolean;
  };
};

export type GroundedAttackStandingNeutralMismatchGroupByExpectedActual = {
  expectedFixtureLabel: string | null;
  actualRuleLabel: string;
  count: number;
};

export type GroundedAttackStandingNeutralMismatchGroupByExpectedActualAndXSign = {
  expectedFixtureLabel: string | null;
  actualRuleLabel: string;
  xSign: GroundedAttackStandingNeutralMismatchXSign;
  count: number;
};

export type GroundedAttackStandingNeutralMismatchGroupByRule = {
  actualRuleId: string;
  actualRuleLabel: string;
  count: number;
};

export type GroundedAttackStandingNeutralMismatchGroupByXSign = {
  xSign: GroundedAttackStandingNeutralMismatchXSign;
  count: number;
};

export type GroundedAttackStandingNeutralMismatchGroupByEffectiveYBand = {
  effectiveYBand: GroundedAttackStandingNeutralMismatchEffectiveYBand;
  count: number;
};

export type GroundedAttackStandingNeutralMismatchGroupBySideAngleClass = {
  sideAngleClass: GroundedAttackStandingNeutralSideAngleClass;
  count: number;
};

export type GroundedAttackStandingNeutralSideRelativeComparisonSummary = {
  angleGateThresholdRad: 0.28;
  evaluatedMismatchCount: number;
  differsFromAbsoluteCount: number;
  matchesExpectedFixtureCount: number;
  matchesExpectedFixtureRate: number;
};

export type GroundedAttackStandingNeutralMismatchDiagnostics = {
  groupedByExpectedActual: readonly GroundedAttackStandingNeutralMismatchGroupByExpectedActual[];
  groupedByExpectedActualAndXSign: readonly GroundedAttackStandingNeutralMismatchGroupByExpectedActualAndXSign[];
  groupedByActualRule: readonly GroundedAttackStandingNeutralMismatchGroupByRule[];
  groupedByXSign: readonly GroundedAttackStandingNeutralMismatchGroupByXSign[];
  groupedByEffectiveYBand: readonly GroundedAttackStandingNeutralMismatchGroupByEffectiveYBand[];
  groupedBySideAngleClass: readonly GroundedAttackStandingNeutralMismatchGroupBySideAngleClass[];
  dominantExpectedActualGroup: GroundedAttackStandingNeutralMismatchGroupByExpectedActual | null;
  sideRelativeComparison: GroundedAttackStandingNeutralSideRelativeComparisonSummary;
};

export function buildGroundedAttackStandingNeutralMismatchDiagnostics(args: {
  mismatches: readonly GroundedAttackStandingNeutralMismatchSample[];
}): GroundedAttackStandingNeutralMismatchDiagnostics {
  const groupedByExpectedActual = sortGroups(
    groupRows(args.mismatches, (sample) => ({
      key: `${sample.expectedFixtureLabel ?? "null"}|${sample.actualRuleLabel}`,
      value: {
        expectedFixtureLabel: sample.expectedFixtureLabel,
        actualRuleLabel: sample.actualRuleLabel
      }
    }))
  );
  const groupedByExpectedActualAndXSign = sortGroups(
    groupRows(args.mismatches, (sample) => ({
      key: `${sample.expectedFixtureLabel ?? "null"}|${sample.actualRuleLabel}|${sample.xSign}`,
      value: {
        expectedFixtureLabel: sample.expectedFixtureLabel,
        actualRuleLabel: sample.actualRuleLabel,
        xSign: sample.xSign
      }
    }))
  );
  const groupedByActualRule = sortGroups(
    groupRows(args.mismatches, (sample) => ({
      key: `${sample.actualRuleId}|${sample.actualRuleLabel}`,
      value: {
        actualRuleId: sample.actualRuleId,
        actualRuleLabel: sample.actualRuleLabel
      }
    }))
  );
  const groupedByXSign = sortGroups(
    groupRows(args.mismatches, (sample) => ({
      key: sample.xSign,
      value: {
        xSign: sample.xSign
      }
    }))
  );
  const groupedByEffectiveYBand = sortGroups(
    groupRows(args.mismatches, (sample) => ({
      key: sample.effectiveYBand,
      value: {
        effectiveYBand: sample.effectiveYBand
      }
    }))
  );
  const groupedBySideAngleClass = sortGroups(
    groupRows(args.mismatches, (sample) => ({
      key: sample.sideAngleClass,
      value: {
        sideAngleClass: sample.sideAngleClass
      }
    }))
  );

  const differsFromAbsoluteCount = args.mismatches.filter(
    (sample) => sample.sideRelativeComparison.differsFromAbsolute
  ).length;
  const matchesExpectedFixtureCount = args.mismatches.filter(
    (sample) => sample.sideRelativeComparison.matchesExpectedFixture
  ).length;
  const evaluatedMismatchCount = args.mismatches.length;

  return {
    groupedByExpectedActual,
    groupedByExpectedActualAndXSign,
    groupedByActualRule,
    groupedByXSign,
    groupedByEffectiveYBand,
    groupedBySideAngleClass,
    dominantExpectedActualGroup: groupedByExpectedActual[0] ?? null,
    sideRelativeComparison: {
      angleGateThresholdRad: ANGLE_GATE_THRESHOLD_RAD,
      evaluatedMismatchCount,
      differsFromAbsoluteCount,
      matchesExpectedFixtureCount,
      matchesExpectedFixtureRate:
        evaluatedMismatchCount === 0
          ? 0
          : matchesExpectedFixtureCount / evaluatedMismatchCount
    }
  };
}

export function buildGroundedAttackStandingNeutralMismatchSample(args: {
  outputId: string;
  effectiveX: number;
  effectiveY: number;
  expectedFixtureLabel: string | null;
  expectedLabelResolution?: GroundedAttackStandingNeutralMismatchSample["expectedLabelResolution"];
  absoluteResolved: GroundedAttackStandingNeutralResolvedOutcome;
  sideRelativeResolved: GroundedAttackStandingNeutralResolvedOutcome;
  rawSources?: readonly {
    rawX: number;
    rawY: number;
  }[];
  rawOverrideInvolved?: boolean;
}): GroundedAttackStandingNeutralMismatchSample {
  const absoluteAngleRad = Math.atan2(args.effectiveY, args.effectiveX);
  const absX = Math.abs(args.effectiveX);
  const sideRelativeAngleRad = Math.atan2(args.effectiveY, absX);
  const xSign = classifyXSign(args.effectiveX);
  const effectiveYBand = classifyEffectiveYBand(args.effectiveY);
  const sideAngleClass = classifySideAngleClass({
    absX,
    effectiveY: args.effectiveY
  });

  return {
    outputId: args.outputId,
    effectiveX: args.effectiveX,
    effectiveY: args.effectiveY,
    expectedFixtureLabel: args.expectedFixtureLabel,
    expectedLabelResolution: args.expectedLabelResolution ?? "lookup_majority",
    actualRuleLabel: args.absoluteResolved.sourceLabel,
    actualRuleId: args.absoluteResolved.ruleId,
    actualPredicateKey: args.absoluteResolved.predicateKey,
    rawSources: args.rawSources ?? [],
    rawOverrideInvolved: args.rawOverrideInvolved ?? false,
    predicateActivation: {
      uTiltYGte30: args.effectiveY >= TILT_Y_BOUNDARY,
      turnaroundUTiltBackXLteNeg27:
        args.effectiveX <= BACK_X_U_TILT_BOUNDARY &&
        args.effectiveY >= TILT_Y_BOUNDARY,
      dTiltYLteNeg30: args.effectiveY <= -TILT_Y_BOUNDARY,
      turnaroundDTiltBackXLteNeg40:
        args.effectiveX <= BACK_X_D_TILT_BOUNDARY &&
        args.effectiveY <= -TILT_Y_BOUNDARY
    },
    strictBoundaryImpact: {
      strictVerticalWouldDisableUTilt: args.effectiveY === TILT_Y_BOUNDARY,
      strictVerticalWouldDisableDTilt: args.effectiveY === -TILT_Y_BOUNDARY,
      strictTurnaroundWouldDisableUTilt:
        args.effectiveX === BACK_X_U_TILT_BOUNDARY &&
        args.effectiveY >= TILT_Y_BOUNDARY,
      strictTurnaroundWouldDisableDTilt:
        args.effectiveX === BACK_X_D_TILT_BOUNDARY &&
        args.effectiveY <= -TILT_Y_BOUNDARY
    },
    xSign,
    effectiveYBand,
    sideAngleClass,
    absoluteAngleRad,
    sideRelativeAngleRad,
    thresholdComparisons: {
      absXGte30: absX >= SIDE_ATTACK_F_TILT_X_THRESHOLD,
      absXGte102: absX >= SIDE_ATTACK_S_SMASH_X_THRESHOLD,
      yGte35: args.effectiveY >= SIDE_ATTACK_Y_THRESHOLD,
      yLteNeg35: args.effectiveY <= -SIDE_ATTACK_Y_THRESHOLD,
      absoluteAngleGte028: absoluteAngleRad >= ANGLE_GATE_THRESHOLD_RAD,
      absoluteAngleLteNeg028: absoluteAngleRad <= -ANGLE_GATE_THRESHOLD_RAD,
      sideRelativeAngleGte028: sideRelativeAngleRad >= ANGLE_GATE_THRESHOLD_RAD,
      sideRelativeAngleLteNeg028: sideRelativeAngleRad <= -ANGLE_GATE_THRESHOLD_RAD
    },
    sideRelativeComparison: {
      ruleLabel: args.sideRelativeResolved.sourceLabel,
      ruleId: args.sideRelativeResolved.ruleId,
      predicateKey: args.sideRelativeResolved.predicateKey,
      differsFromAbsolute:
        args.sideRelativeResolved.ruleId !== args.absoluteResolved.ruleId,
      matchesExpectedFixture:
        args.expectedFixtureLabel !== null &&
        args.sideRelativeResolved.sourceLabel === args.expectedFixtureLabel
    }
  };
}

function classifyXSign(effectiveX: number): GroundedAttackStandingNeutralMismatchXSign {
  if (effectiveX < 0) {
    return "x_lt_0";
  }
  if (effectiveX > 0) {
    return "x_gt_0";
  }
  return "x_eq_0";
}

function classifyEffectiveYBand(
  effectiveY: number
): GroundedAttackStandingNeutralMismatchEffectiveYBand {
  if (effectiveY <= -SIDE_ATTACK_Y_THRESHOLD) {
    return "y_lte_neg_35";
  }
  if (effectiveY >= SIDE_ATTACK_Y_THRESHOLD) {
    return "y_gte_35";
  }
  return "y_between_neg_34_and_pos_34";
}

function classifySideAngleClass(args: {
  absX: number;
  effectiveY: number;
}): GroundedAttackStandingNeutralSideAngleClass {
  if (
    args.absX >= SIDE_ATTACK_F_TILT_X_THRESHOLD &&
    args.effectiveY >= SIDE_ATTACK_Y_THRESHOLD
  ) {
    return "upward_side_angle_region";
  }
  if (
    args.absX >= SIDE_ATTACK_F_TILT_X_THRESHOLD &&
    args.effectiveY <= -SIDE_ATTACK_Y_THRESHOLD
  ) {
    return "downward_side_angle_region";
  }
  return "non_side_angle_region";
}

function groupRows<GroupValue extends object>(
  rows: readonly GroundedAttackStandingNeutralMismatchSample[],
  selector: (
    sample: GroundedAttackStandingNeutralMismatchSample
  ) => {
    key: string;
    value: GroupValue;
  }
): Array<GroupValue & { count: number }> {
  const counts = new Map<string, GroupValue & { count: number }>();
  for (const sample of rows) {
    const selected = selector(sample);
    const existing = counts.get(selected.key);
    if (existing !== undefined) {
      existing.count += 1;
      continue;
    }
    counts.set(selected.key, {
      ...selected.value,
      count: 1
    });
  }
  return [...counts.values()];
}

function sortGroups<GroupValue extends { count: number }>(
  groups: GroupValue[]
): GroupValue[] {
  return groups.sort((left, right) => {
    if (left.count !== right.count) {
      return right.count - left.count;
    }
    return JSON.stringify(left).localeCompare(JSON.stringify(right));
  });
}
