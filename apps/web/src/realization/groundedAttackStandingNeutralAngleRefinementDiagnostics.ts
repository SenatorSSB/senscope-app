import type { IndexedDataset } from "@senscope/dataset";
import type { EffectiveOutput } from "@senscope/domain";
import {
  resolveGroundedAttackStandingNeutral,
  type GroundedAttackStandingNeutralResolvedOutcome
} from "./groundedAttackStandingNeutralResolver";
import { classifySemanticPngRole, isShadowedStandalonePngRole } from "./semanticPngRoles";

const MAP_VARIANT_ID = "grounded_attacks.standing.neutral";
const ANGLE_THRESHOLD_RAD = 0.28;
const Y35_THRESHOLD = 35;
const Y30_THRESHOLD = 30;
const SHADOWED_NEUTRAL_FIXTURE_PATH =
  "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png";
const SHADOWED_NEUTRAL_FIXTURE_DISPLAY_PATH =
  "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png";

export type GroundedAttackStandingNeutralAngleRefinementCandidateMode =
  | "current"
  | "angle_only"
  | "y30_and_angle"
  | "y_positive_and_angle"
  | "fixture_shim_equivalent";

export type GroundedAttackStandingNeutralConditionCounts = {
  pass: number;
  fail: number;
};

export type GroundedAttackStandingNeutralFailureClassification = {
  y35FailAnglePass: number;
  y30FailAnglePass: number;
  angleFailY35Pass: number;
  bothY35AndAngleFail: number;
  neitherY35NorAngleFail: number;
};

export type GroundedAttackStandingNeutralCandidateModeComparison = {
  mode: GroundedAttackStandingNeutralAngleRefinementCandidateMode;
  diagnosticOnly: true;
  matchedOutputIdCount: number;
  mismatchedOutputIdCount: number;
  expectedUpwardFTiltActualFTiltFixedCount: number;
  newMismatchCount: number;
  dominantMismatchGroups: readonly {
    expectedFixtureLabel: string | null;
    actualRuleLabel: string;
    count: number;
  }[];
};

export type GroundedAttackStandingNeutralAngleRefinementDiagnostics = {
  mapVariantId: "grounded_attacks.standing.neutral";
  inputSource: "LEFT_STICK";
  inspectedOutputIdCount: number;
  currentMatchedOutputIdCount: number;
  currentMismatchedOutputIdCount: number;
  dominantRemainingMismatch: {
    expectedFixtureLabel: "Upward F-Tilt";
    actualRuleLabel: "F-Tilt";
    count: number;
  };
  expectedUpwardFTiltActualFTilt: {
    count: number;
    xSignDistribution: readonly { xSign: "x_lt_0" | "x_eq_0" | "x_gt_0"; count: number }[];
    effectiveYDistribution: {
      min: number;
      max: number;
      bands: readonly { band: string; count: number }[];
    };
    conditionCounts: {
      yGte35: GroundedAttackStandingNeutralConditionCounts;
      yGte30: GroundedAttackStandingNeutralConditionCounts;
      yPositive: GroundedAttackStandingNeutralConditionCounts;
      absoluteAngleGte028: GroundedAttackStandingNeutralConditionCounts;
      sideRelativeAngleGte028: GroundedAttackStandingNeutralConditionCounts;
    };
    failureClassification: GroundedAttackStandingNeutralFailureClassification;
  };
  remainingMismatchCounts: {
    expectedDownwardFTiltActualFTilt: number;
    fSmashAngleVariantMismatches: number;
  };
  sideRelativeComparison: {
    evaluatedMismatchCount: number;
    differsFromAbsoluteCount: number;
    matchesExpectedFixtureCount: number;
    matchesExpectedFixtureRate: number;
  };
  fixtureShimComparison: {
    source: "tools/dataset-compiler/dataset_compiler/semantic_artifacts.py";
    differsFromCurrentFTiltRefinement: true;
    summary: string;
  };
  candidateModeComparisons: readonly GroundedAttackStandingNeutralCandidateModeComparison[];
  exactCandidateModes: readonly GroundedAttackStandingNeutralAngleRefinementCandidateMode[];
};

type EvaluatedOutput = {
  output: EffectiveOutput;
  expectedFixtureLabel: string | null;
  currentResolved: GroundedAttackStandingNeutralResolvedOutcome;
  sideRelativeResolved: GroundedAttackStandingNeutralResolvedOutcome;
  currentLabel: string;
};

export function buildGroundedAttackStandingNeutralAngleRefinementDiagnostics(args: {
  dataset: IndexedDataset;
}): GroundedAttackStandingNeutralAngleRefinementDiagnostics {
  const fixtureLookup = args.dataset.resolvedOutcomeLookups.find(
    (lookup) => lookup.map_variant_id === MAP_VARIANT_ID
  );
  const fixtureResult = args.dataset.semanticFixtureResults?.find(
    (result) => result.map_variant_id === MAP_VARIANT_ID
  );
  const mapVariant =
    args.dataset.getMapVariant?.(MAP_VARIANT_ID) ??
    args.dataset.mapVariants?.find((variant) => variant.map_variant_id === MAP_VARIANT_ID);
  const pngRole = classifySemanticPngRole({
    ...(mapVariant === undefined ? {} : { mapVariant }),
    ...(fixtureResult === undefined
      ? {}
      : { semanticFixtureResult: fixtureResult }),
    fallbackPaths: [SHADOWED_NEUTRAL_FIXTURE_PATH, SHADOWED_NEUTRAL_FIXTURE_DISPLAY_PATH]
  });
  const outputs = [...args.dataset.effectiveOutputs].sort((left, right) =>
    left.output_id.localeCompare(right.output_id)
  );
  if (fixtureLookup !== undefined && isShadowedStandalonePngRole(pngRole)) {
    return blockedShadowedDiagnostics(outputs.length);
  }
  const evaluated = outputs.map((output) => {
    const currentResolved = resolveGroundedAttackStandingNeutral(
      {
        effective_x: output.effective_x,
        effective_y: output.effective_y
      },
      { angleMode: "absolute" }
    );
    return {
      output,
      expectedFixtureLabel: fixtureLookup?.outcomes_by_output_id[output.output_id] ?? null,
      currentResolved,
      sideRelativeResolved: resolveGroundedAttackStandingNeutral(
        {
          effective_x: output.effective_x,
          effective_y: output.effective_y
        },
        { angleMode: "side_relative" }
      ),
      currentLabel: currentResolved.sourceLabel
    };
  });
  const mismatches = evaluated.filter(
    (entry) =>
      entry.expectedFixtureLabel !== null &&
      entry.expectedFixtureLabel !== entry.currentLabel
  );
  const targetMismatches = mismatches.filter(
    (entry) =>
      entry.expectedFixtureLabel === "Upward F-Tilt" &&
      entry.currentLabel === "F-Tilt"
  );
  const candidateModeComparisons = candidateModes.map((mode) =>
    compareCandidateMode({
      mode,
      evaluated
    })
  );

  return {
    mapVariantId: MAP_VARIANT_ID,
    inputSource: "LEFT_STICK",
    inspectedOutputIdCount: evaluated.length,
    currentMatchedOutputIdCount: evaluated.length - mismatches.length,
    currentMismatchedOutputIdCount: mismatches.length,
    dominantRemainingMismatch: {
      expectedFixtureLabel: "Upward F-Tilt",
      actualRuleLabel: "F-Tilt",
      count: targetMismatches.length
    },
    expectedUpwardFTiltActualFTilt: {
      count: targetMismatches.length,
      xSignDistribution: sortXSignGroups(
        countBy(targetMismatches, (entry) => classifyXSign(entry.output.effective_x))
      ),
      effectiveYDistribution: summarizeEffectiveY(targetMismatches),
      conditionCounts: {
        yGte35: countCondition(targetMismatches, (entry) => entry.output.effective_y >= Y35_THRESHOLD),
        yGte30: countCondition(targetMismatches, (entry) => entry.output.effective_y >= Y30_THRESHOLD),
        yPositive: countCondition(targetMismatches, (entry) => entry.output.effective_y > 0),
        absoluteAngleGte028: countCondition(
          targetMismatches,
          (entry) => absoluteAngle(entry.output) >= ANGLE_THRESHOLD_RAD
        ),
        sideRelativeAngleGte028: countCondition(
          targetMismatches,
          (entry) => sideRelativeAngle(entry.output) >= ANGLE_THRESHOLD_RAD
        )
      },
      failureClassification: classifyFailures(targetMismatches)
    },
    remainingMismatchCounts: {
      expectedDownwardFTiltActualFTilt: mismatches.filter(
        (entry) =>
          entry.expectedFixtureLabel === "Downward F-Tilt" &&
          entry.currentLabel === "F-Tilt"
      ).length,
      fSmashAngleVariantMismatches: mismatches.filter(
        (entry) =>
          (entry.expectedFixtureLabel === "Upward S-Smash" ||
            entry.expectedFixtureLabel === "Downward S-Smash") &&
          (entry.currentLabel === "F-Smash" ||
            entry.currentLabel === "Upward S-Smash" ||
            entry.currentLabel === "Downward S-Smash")
      ).length
    },
    sideRelativeComparison: {
      evaluatedMismatchCount: mismatches.length,
      differsFromAbsoluteCount: mismatches.filter(
        (entry) => entry.sideRelativeResolved.ruleId !== entry.currentResolved.ruleId
      ).length,
      matchesExpectedFixtureCount: mismatches.filter(
        (entry) => entry.sideRelativeResolved.sourceLabel === entry.expectedFixtureLabel
      ).length,
      matchesExpectedFixtureRate:
        mismatches.length === 0
          ? 0
          : mismatches.filter(
              (entry) => entry.sideRelativeResolved.sourceLabel === entry.expectedFixtureLabel
            ).length / mismatches.length
    },
    fixtureShimComparison: {
      source: "tools/dataset-compiler/dataset_compiler/semantic_artifacts.py",
      differsFromCurrentFTiltRefinement: true,
      summary:
        "The fixture shim promotes F-Smash to angled S-Smash labels and demotes downward-angled outputs already labeled Upward F-Tilt to Downward F-Tilt; it does not promote straight F-Tilt labels to Upward F-Tilt."
    },
    candidateModeComparisons,
    exactCandidateModes: candidateModeComparisons
      .filter((comparison) => comparison.mismatchedOutputIdCount === 0)
      .map((comparison) => comparison.mode)
  };
}

function blockedShadowedDiagnostics(
  inspectedOutputIdCount: number
): GroundedAttackStandingNeutralAngleRefinementDiagnostics {
  return {
    mapVariantId: MAP_VARIANT_ID,
    inputSource: "LEFT_STICK",
    inspectedOutputIdCount,
    currentMatchedOutputIdCount: 0,
    currentMismatchedOutputIdCount: 0,
    dominantRemainingMismatch: {
      expectedFixtureLabel: "Upward F-Tilt",
      actualRuleLabel: "F-Tilt",
      count: 0
    },
    expectedUpwardFTiltActualFTilt: {
      count: 0,
      xSignDistribution: [],
      effectiveYDistribution: {
        min: 0,
        max: 0,
        bands: []
      },
      conditionCounts: {
        yGte35: { pass: 0, fail: 0 },
        yGte30: { pass: 0, fail: 0 },
        yPositive: { pass: 0, fail: 0 },
        absoluteAngleGte028: { pass: 0, fail: 0 },
        sideRelativeAngleGte028: { pass: 0, fail: 0 }
      },
      failureClassification: {
        y35FailAnglePass: 0,
        y30FailAnglePass: 0,
        angleFailY35Pass: 0,
        bothY35AndAngleFail: 0,
        neitherY35NorAngleFail: 0
      }
    },
    remainingMismatchCounts: {
      expectedDownwardFTiltActualFTilt: 0,
      fSmashAngleVariantMismatches: 0
    },
    sideRelativeComparison: {
      evaluatedMismatchCount: 0,
      differsFromAbsoluteCount: 0,
      matchesExpectedFixtureCount: 0,
      matchesExpectedFixtureRate: 0
    },
    fixtureShimComparison: {
      source: "tools/dataset-compiler/dataset_compiler/semantic_artifacts.py",
      differsFromCurrentFTiltRefinement: true,
      summary:
        "Shadowed standalone PNG lookup is blocked from semantic validation, so angle-refinement diagnostics are suppressed until a clean semantic source is available."
    },
    candidateModeComparisons: [],
    exactCandidateModes: []
  };
}

const candidateModes: readonly GroundedAttackStandingNeutralAngleRefinementCandidateMode[] =
  [
    "current",
    "angle_only",
    "y30_and_angle",
    "y_positive_and_angle",
    "fixture_shim_equivalent"
  ];

function compareCandidateMode(args: {
  mode: GroundedAttackStandingNeutralAngleRefinementCandidateMode;
  evaluated: readonly EvaluatedOutput[];
}): GroundedAttackStandingNeutralCandidateModeComparison {
  let matchedOutputIdCount = 0;
  const mismatchGroups = new Map<string, {
    expectedFixtureLabel: string | null;
    actualRuleLabel: string;
    count: number;
  }>();
  let newMismatchCount = 0;
  let expectedUpwardFTiltActualFTiltFixedCount = 0;

  for (const entry of args.evaluated) {
    const candidateLabel = applyCandidateMode(args.mode, entry);
    const expectedLabel = entry.expectedFixtureLabel;
    const currentMatches = expectedLabel !== null && entry.currentLabel === expectedLabel;
    const candidateMatches = expectedLabel !== null && candidateLabel === expectedLabel;

    if (candidateMatches) {
      matchedOutputIdCount += 1;
      if (
        entry.expectedFixtureLabel === "Upward F-Tilt" &&
        entry.currentLabel === "F-Tilt"
      ) {
        expectedUpwardFTiltActualFTiltFixedCount += 1;
      }
      continue;
    }

    if (currentMatches && !candidateMatches) {
      newMismatchCount += 1;
    }
    const key = `${expectedLabel ?? "null"}|${candidateLabel}`;
    const previous = mismatchGroups.get(key);
    mismatchGroups.set(key, {
      expectedFixtureLabel: expectedLabel,
      actualRuleLabel: candidateLabel,
      count: (previous?.count ?? 0) + 1
    });
  }

  return {
    mode: args.mode,
    diagnosticOnly: true,
    matchedOutputIdCount,
    mismatchedOutputIdCount: args.evaluated.length - matchedOutputIdCount,
    expectedUpwardFTiltActualFTiltFixedCount,
    newMismatchCount,
    dominantMismatchGroups: sortMismatchGroups([...mismatchGroups.values()]).slice(
      0,
      5
    )
  };
}

function applyCandidateMode(
  mode: GroundedAttackStandingNeutralAngleRefinementCandidateMode,
  entry: EvaluatedOutput
): string {
  if (mode === "current" || mode === "fixture_shim_equivalent") {
    return entry.currentLabel;
  }
  if (entry.currentLabel !== "F-Tilt") {
    return entry.currentLabel;
  }

  const angle = absoluteAngle(entry.output);
  const y = entry.output.effective_y;
  if (mode === "angle_only") {
    return angleCandidateLabel({ angle, upwardYGate: true, downwardYGate: true });
  }
  if (mode === "y30_and_angle") {
    return angleCandidateLabel({
      angle,
      upwardYGate: y >= Y30_THRESHOLD,
      downwardYGate: y <= -Y30_THRESHOLD
    });
  }
  return angleCandidateLabel({
    angle,
    upwardYGate: y > 0,
    downwardYGate: y < 0
  });
}

function angleCandidateLabel(args: {
  angle: number;
  upwardYGate: boolean;
  downwardYGate: boolean;
}): string {
  if (args.upwardYGate && args.angle >= ANGLE_THRESHOLD_RAD) {
    return "Upward F-Tilt";
  }
  if (args.downwardYGate && args.angle <= -ANGLE_THRESHOLD_RAD) {
    return "Downward F-Tilt";
  }
  return "F-Tilt";
}

function classifyFailures(
  mismatches: readonly EvaluatedOutput[]
): GroundedAttackStandingNeutralFailureClassification {
  let y35FailAnglePass = 0;
  let y30FailAnglePass = 0;
  let angleFailY35Pass = 0;
  let bothY35AndAngleFail = 0;
  let neitherY35NorAngleFail = 0;

  for (const entry of mismatches) {
    const y35Pass = entry.output.effective_y >= Y35_THRESHOLD;
    const y30Pass = entry.output.effective_y >= Y30_THRESHOLD;
    const anglePass = absoluteAngle(entry.output) >= ANGLE_THRESHOLD_RAD;
    if (!y35Pass && anglePass) {
      y35FailAnglePass += 1;
    }
    if (!y30Pass && anglePass) {
      y30FailAnglePass += 1;
    }
    if (!anglePass && y35Pass) {
      angleFailY35Pass += 1;
    }
    if (!y35Pass && !anglePass) {
      bothY35AndAngleFail += 1;
    }
    if (y35Pass && anglePass) {
      neitherY35NorAngleFail += 1;
    }
  }

  return {
    y35FailAnglePass,
    y30FailAnglePass,
    angleFailY35Pass,
    bothY35AndAngleFail,
    neitherY35NorAngleFail
  };
}

function summarizeEffectiveY(mismatches: readonly EvaluatedOutput[]) {
  const values = mismatches.map((entry) => entry.output.effective_y);
  return {
    min: Math.min(...values),
    max: Math.max(...values),
    bands: sortBandGroups(
      countBy(mismatches, (entry) => classifyYBand(entry.output.effective_y))
    )
  };
}

function countCondition(
  entries: readonly EvaluatedOutput[],
  predicate: (entry: EvaluatedOutput) => boolean
): GroundedAttackStandingNeutralConditionCounts {
  const pass = entries.filter(predicate).length;
  return {
    pass,
    fail: entries.length - pass
  };
}

function absoluteAngle(output: EffectiveOutput): number {
  return Math.atan2(output.effective_y, output.effective_x);
}

function sideRelativeAngle(output: EffectiveOutput): number {
  return Math.atan2(output.effective_y, Math.abs(output.effective_x));
}

function classifyXSign(effectiveX: number): "x_lt_0" | "x_eq_0" | "x_gt_0" {
  if (effectiveX < 0) {
    return "x_lt_0";
  }
  if (effectiveX > 0) {
    return "x_gt_0";
  }
  return "x_eq_0";
}

function classifyYBand(effectiveY: number): string {
  if (effectiveY < -35) {
    return "y_lt_neg35";
  }
  if (effectiveY < -29) {
    return "y_neg35_to_neg30";
  }
  if (effectiveY < 0) {
    return "y_neg29_to_neg1";
  }
  if (effectiveY === 0) {
    return "y_eq_0";
  }
  if (effectiveY < 30) {
    return "y_1_to_29";
  }
  if (effectiveY < 35) {
    return "y_30_to_34";
  }
  return "y_gte_35";
}

function countBy<T>(
  entries: readonly T[],
  keyFn: (entry: T) => string
): { key: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const key = keyFn(entry);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].map(([key, count]) => ({ key, count }));
}

function sortXSignGroups(
  groups: readonly { key: string; count: number }[]
): { xSign: "x_lt_0" | "x_eq_0" | "x_gt_0"; count: number }[] {
  return [...groups]
    .sort((left, right) => right.count - left.count || left.key.localeCompare(right.key))
    .map((group) => {
      if (
        group.key === "x_lt_0" ||
        group.key === "x_eq_0" ||
        group.key === "x_gt_0"
      ) {
        return { xSign: group.key, count: group.count };
      }
      throw new Error(`Unexpected x sign group: ${group.key}`);
    });
}

function sortBandGroups(
  groups: readonly { key: string; count: number }[]
): { band: string; count: number }[] {
  return [...groups]
    .sort((left, right) => right.count - left.count || left.key.localeCompare(right.key))
    .map((group) => {
      return { band: group.key, count: group.count };
    });
}

function sortMismatchGroups(
  groups: readonly {
    expectedFixtureLabel: string | null;
    actualRuleLabel: string;
    count: number;
  }[]
) {
  return [...groups].sort(
    (left, right) =>
      right.count - left.count ||
      (left.expectedFixtureLabel ?? "").localeCompare(
        right.expectedFixtureLabel ?? ""
      ) ||
      left.actualRuleLabel.localeCompare(right.actualRuleLabel)
  );
}
