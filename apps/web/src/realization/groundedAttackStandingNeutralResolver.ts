import {
  groundedAttackStandingNeutralResolverListingRows,
  type GroundedAttackStandingNeutralCanonicalLabel,
  type GroundedAttackStandingNeutralResolverListingRow
} from "./groundedAttackStandingNeutralRowSequence";
import { groundedAttackStandingNeutralThresholdCatalog } from "./groundedAttackStandingNeutralThresholdCatalog";

export type GroundedAttackStandingNeutralResolvedOutcome = {
  mapVariantId: "grounded_attacks.standing.neutral";
  inputSource: "LEFT_STICK";
  sourceLabel: GroundedAttackStandingNeutralResolverListingRow["sourceLabel"];
  canonicalLabel: GroundedAttackStandingNeutralResolverListingRow["canonicalLabel"];
  userFacingLabel: GroundedAttackStandingNeutralResolverListingRow["userFacingLabel"];
  ruleId: string;
  sourceRow: number;
  priorityIndex: number;
  predicateKey: GroundedAttackStandingNeutralResolverListingRow["predicateKey"];
  semanticRole: GroundedAttackStandingNeutralResolverListingRow["semanticRole"];
  resolverDecisionLayer: GroundedAttackStandingNeutralResolverListingRow["resolverDecisionLayer"];
  baseAction: GroundedAttackStandingNeutralCanonicalLabel;
  refinement: {
    parentCanonicalLabel: GroundedAttackStandingNeutralCanonicalLabel;
    sourceLabel: string;
    canonicalLabel: GroundedAttackStandingNeutralCanonicalLabel;
  } | null;
  provenance: {
    workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx";
    sheetName: "Standing";
    mapVariantHeader: "5 - Neutral";
    mapVariantId: "grounded_attacks.standing.neutral";
  };
};

export type GroundedAttackStandingNeutralAngleMode = "absolute" | "side_relative";
export type GroundedAttackStandingNeutralBoundaryMode =
  | "inclusive_legacy"
  | "strict_vertical_tilt_boundaries"
  | "strict_turnaround_back_x_boundaries"
  | "combined_strict_boundary";

export function resolveGroundedAttackStandingNeutral(effective: {
  effective_x: number;
  effective_y: number;
}, options?: {
  angleMode?: GroundedAttackStandingNeutralAngleMode;
  boundaryMode?: GroundedAttackStandingNeutralBoundaryMode;
  tiltSideConeGuardEnabled?: boolean;
}): GroundedAttackStandingNeutralResolvedOutcome {
  const baseAttack = resolveStandingGroundedAttackBase(effective, options);

  if (baseAttack.canonicalLabel === "f_tilt") {
    return refineForwardTiltAngle(effective, { ...options, baseAttack });
  }

  if (baseAttack.canonicalLabel === "f_smash") {
    return refineForwardSmashAngle(effective, { ...options, baseAttack });
  }

  return toResolvedOutcome(baseAttack, {
    baseAction: baseAttack.canonicalLabel,
    refinement: null
  });
}

export function resolveStandingGroundedAttackBase(effective: {
  effective_x: number;
  effective_y: number;
}, options?: {
  angleMode?: GroundedAttackStandingNeutralAngleMode;
  boundaryMode?: GroundedAttackStandingNeutralBoundaryMode;
  tiltSideConeGuardEnabled?: boolean;
}): GroundedAttackStandingNeutralResolverListingRow {
  const effectiveX = effective.effective_x;
  const effectiveY = effective.effective_y;
  const absoluteX = Math.abs(effectiveX);
  const angleFromHorizontalRad = resolveAngleFromHorizontal({
    effectiveX,
    effectiveY,
    absoluteX,
    angleMode: options?.angleMode
  });
  const boundaryMode = resolveBoundaryMode(options?.boundaryMode);
  const tiltSideConeGuardEnabled = options?.tiltSideConeGuardEnabled ?? true;

  return (
    baseDecisionRows.find((row) =>
      predicateMatches({
        row,
        effectiveX,
        effectiveY,
        absoluteX,
        angleFromHorizontalRad,
        decisionLayer: "base_action",
        boundaryMode,
        tiltSideConeGuardEnabled
      })
    ) ?? jabFallbackRow
  );
}

export function refineForwardTiltAngle(effective: {
  effective_x: number;
  effective_y: number;
}, options?: {
  angleMode?: GroundedAttackStandingNeutralAngleMode;
  boundaryMode?: GroundedAttackStandingNeutralBoundaryMode;
  tiltSideConeGuardEnabled?: boolean;
  baseAttack?: GroundedAttackStandingNeutralResolverListingRow;
}): GroundedAttackStandingNeutralResolvedOutcome {
  const baseAttack = options?.baseAttack ?? fTiltBaseRow;
  const refinement = findAngleRefinement({
    rows: fTiltRefinementRows,
    effective,
    angleMode: options?.angleMode
  });

  return toResolvedOutcome(refinement ?? baseAttack, {
    baseAction: baseAttack.canonicalLabel,
    refinement: refinement
      ? {
          parentCanonicalLabel: baseAttack.canonicalLabel,
          sourceLabel: refinement.sourceLabel,
          canonicalLabel: refinement.canonicalLabel
        }
      : null
  });
}

export function refineForwardSmashAngle(effective: {
  effective_x: number;
  effective_y: number;
}, options?: {
  angleMode?: GroundedAttackStandingNeutralAngleMode;
  boundaryMode?: GroundedAttackStandingNeutralBoundaryMode;
  tiltSideConeGuardEnabled?: boolean;
  baseAttack?: GroundedAttackStandingNeutralResolverListingRow;
}): GroundedAttackStandingNeutralResolvedOutcome {
  const baseAttack = options?.baseAttack ?? fSmashBaseRow;
  const refinement = findAngleRefinement({
    rows: fSmashRefinementRows,
    effective,
    angleMode: options?.angleMode
  });

  return toResolvedOutcome(refinement ?? baseAttack, {
    baseAction: baseAttack.canonicalLabel,
    refinement: refinement
      ? {
          parentCanonicalLabel: baseAttack.canonicalLabel,
          sourceLabel: refinement.sourceLabel,
          canonicalLabel: refinement.canonicalLabel
        }
      : null
  });
}

const baseDecisionRows = groundedAttackStandingNeutralResolverListingRows.filter(
  (row) => row.resolverDecisionLayer === "base_action"
);

const fTiltRefinementRows = groundedAttackStandingNeutralResolverListingRows.filter(
  (row) =>
    row.resolverDecisionLayer === "angle_refinement" &&
    row.parentCanonicalLabel === "f_tilt"
);

const fSmashRefinementRows = groundedAttackStandingNeutralResolverListingRows.filter(
  (row) =>
    row.resolverDecisionLayer === "angle_refinement" &&
    row.parentCanonicalLabel === "f_smash"
);

const jabFallbackRow = resolveJabFallbackRow();
const fTiltBaseRow = resolveRequiredRow("f_tilt");
const fSmashBaseRow = resolveRequiredRow("f_smash");

const thresholds = {
  dashStickX: thresholdBoundary("dash_stick_x"),
  attackS3StickX: thresholdBoundary("attack_s3_stick_x"),
  attackHi3StickY: thresholdBoundary("attack_hi3_stick_y"),
  attackLw3StickY: thresholdBoundary("attack_lw3_stick_y"),
  attackHi4StickY: thresholdBoundary("attack_hi4_stick_y"),
  attackLw4StickY: thresholdBoundary("attack_lw4_stick_y"),
  attackS3StickDirHi: thresholdBoundary("attack_s3_stick_dir_hi"),
  attackS3StickDirLw: thresholdBoundary("attack_s3_stick_dir_lw"),
  attackS4StickDirHi: thresholdBoundary("attack_s4_stick_dir_hi"),
  attackS4StickDirLw: thresholdBoundary("attack_s4_stick_dir_lw")
} as const;

function predicateMatches(args: {
  row: GroundedAttackStandingNeutralResolverListingRow;
  effectiveX: number;
  effectiveY: number;
  absoluteX: number;
  angleFromHorizontalRad: number;
  decisionLayer: "base_action" | "angle_refinement";
  boundaryMode: GroundedAttackStandingNeutralBoundaryMode;
  tiltSideConeGuardEnabled: boolean;
}): boolean {
  const {
    row,
    effectiveX,
    effectiveY,
    absoluteX,
    angleFromHorizontalRad,
    decisionLayer,
    boundaryMode,
    tiltSideConeGuardEnabled
  } = args;

  switch (row.predicateKey) {
    case "jab_fallback":
      return true;
    case "u_tilt_y_gte_30":
      return (
        decisionLayer === "base_action" &&
        uTiltBoundaryActive(effectiveY, boundaryMode) &&
        effectiveY < thresholds.attackHi4StickY &&
        absoluteX < thresholds.dashStickX &&
        effectiveX > -27 &&
        (!tiltSideConeGuardEnabled ||
          !isJabSideAngleConeCandidate({ absoluteX, effectiveY })) &&
        !isForwardTiltBaseCandidate({ absoluteX, effectiveY })
      );
    case "turnaround_u_tilt_back_x_lte_neg_27":
      return (
        decisionLayer === "base_action" &&
        turnaroundUTiltBoundaryActive(effectiveX, boundaryMode) &&
        uTiltBoundaryActive(effectiveY, boundaryMode) &&
        effectiveY < thresholds.attackHi4StickY &&
        absoluteX < thresholds.dashStickX &&
        absoluteX < 72 &&
        (!tiltSideConeGuardEnabled ||
          !isJabSideAngleConeCandidate({ absoluteX, effectiveY })) &&
        !isForwardTiltBaseCandidate({ absoluteX, effectiveY })
      );
    case "u_smash_y_gte_87":
      return (
        decisionLayer === "base_action" &&
        effectiveY >= thresholds.attackHi4StickY &&
        absoluteX < thresholds.dashStickX
      );
    case "d_tilt_y_lte_neg_30":
      return (
        decisionLayer === "base_action" &&
        dTiltBoundaryActive(effectiveY, boundaryMode) &&
        effectiveY > thresholds.attackLw4StickY &&
        absoluteX < thresholds.dashStickX &&
        effectiveX > -40 &&
        (!tiltSideConeGuardEnabled ||
          !isJabSideAngleConeCandidate({ absoluteX, effectiveY })) &&
        !isForwardTiltBaseCandidate({ absoluteX, effectiveY })
      );
    case "turnaround_d_tilt_back_x_lte_neg_40":
      return (
        decisionLayer === "base_action" &&
        turnaroundDTiltBoundaryActive(effectiveX, boundaryMode) &&
        dTiltBoundaryActive(effectiveY, boundaryMode) &&
        effectiveY > thresholds.attackLw4StickY &&
        absoluteX < thresholds.dashStickX &&
        absoluteX < 72 &&
        (!tiltSideConeGuardEnabled ||
          !isJabSideAngleConeCandidate({ absoluteX, effectiveY })) &&
        !isForwardTiltBaseCandidate({ absoluteX, effectiveY })
      );
    case "d_smash_y_lte_neg_87":
      return (
        decisionLayer === "base_action" &&
        effectiveY <= thresholds.attackLw4StickY &&
        absoluteX < thresholds.dashStickX
      );
    case "f_tilt_abs_x_gte_30":
      return (
        decisionLayer === "base_action" &&
        isForwardTiltBaseCandidate({ absoluteX, effectiveY })
      );
    case "upward_f_tilt_angle_gate":
      return (
        decisionLayer === "angle_refinement" &&
        angleFromHorizontalRad >= thresholds.attackS3StickDirHi
      );
    case "downward_f_tilt_angle_gate":
      return (
        decisionLayer === "angle_refinement" &&
        angleFromHorizontalRad <= thresholds.attackS3StickDirLw
      );
    case "f_smash_abs_x_gte_102":
      return decisionLayer === "base_action" && absoluteX >= thresholds.dashStickX;
    case "upward_s_smash_angle_gate":
      return (
        decisionLayer === "angle_refinement" &&
        angleFromHorizontalRad >= thresholds.attackS4StickDirHi
      );
    case "downward_s_smash_angle_gate":
      return (
        decisionLayer === "angle_refinement" &&
        angleFromHorizontalRad <= thresholds.attackS4StickDirLw
      );
  }
}

function toResolvedOutcome(
  row: GroundedAttackStandingNeutralResolverListingRow,
  resolution: {
    baseAction: GroundedAttackStandingNeutralCanonicalLabel;
    refinement: GroundedAttackStandingNeutralResolvedOutcome["refinement"];
  }
): GroundedAttackStandingNeutralResolvedOutcome {
  return {
    mapVariantId: "grounded_attacks.standing.neutral",
    inputSource: "LEFT_STICK",
    sourceLabel: row.sourceLabel,
    canonicalLabel: row.canonicalLabel,
    userFacingLabel: row.userFacingLabel,
    ruleId: `grounded_attacks.standing.neutral.row_${row.row}`,
    sourceRow: row.row,
    priorityIndex: row.priorityIndex,
    predicateKey: row.predicateKey,
    semanticRole: row.semanticRole,
    resolverDecisionLayer: row.resolverDecisionLayer,
    baseAction: resolution.baseAction,
    refinement: resolution.refinement,
    provenance: {
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      sheetName: "Standing",
      mapVariantHeader: "5 - Neutral",
      mapVariantId: "grounded_attacks.standing.neutral"
    }
  };
}

function findAngleRefinement(args: {
  rows: readonly GroundedAttackStandingNeutralResolverListingRow[];
  effective: {
    effective_x: number;
    effective_y: number;
  };
  angleMode?: GroundedAttackStandingNeutralAngleMode | undefined;
  boundaryMode?: GroundedAttackStandingNeutralBoundaryMode | undefined;
  tiltSideConeGuardEnabled?: boolean | undefined;
}): GroundedAttackStandingNeutralResolverListingRow | undefined {
  const effectiveX = args.effective.effective_x;
  const effectiveY = args.effective.effective_y;
  const absoluteX = Math.abs(effectiveX);
  const angleFromHorizontalRad = resolveAngleFromHorizontal({
    effectiveX,
    effectiveY,
    absoluteX,
    angleMode: args.angleMode
  });
  const boundaryMode = resolveBoundaryMode(args.boundaryMode);
  const tiltSideConeGuardEnabled = args.tiltSideConeGuardEnabled ?? true;

  return args.rows.find((row) =>
    predicateMatches({
      row,
      effectiveX,
      effectiveY,
      absoluteX,
      angleFromHorizontalRad,
      decisionLayer: "angle_refinement",
      boundaryMode,
      tiltSideConeGuardEnabled
    })
  );
}

function isForwardTiltBaseCandidate(args: {
  absoluteX: number;
  effectiveY: number;
}): boolean {
  const sideRelativeAngleFromHorizontalRad = Math.atan2(
    args.effectiveY,
    args.absoluteX
  );
  return (
    args.absoluteX >= thresholds.attackS3StickX &&
    args.absoluteX < thresholds.dashStickX &&
    args.effectiveY > thresholds.attackLw4StickY &&
    args.effectiveY < thresholds.attackHi4StickY &&
    sideRelativeAngleFromHorizontalRad >= -0.8727 &&
    sideRelativeAngleFromHorizontalRad <= 0.8727
  );
}

function isJabSideAngleConeCandidate(args: {
  absoluteX: number;
  effectiveY: number;
}): boolean {
  const sideRelativeAngleFromHorizontalRad = Math.atan2(
    args.effectiveY,
    args.absoluteX
  );
  return (
    args.absoluteX < thresholds.attackS3StickX &&
    args.effectiveY > thresholds.attackLw4StickY &&
    args.effectiveY < thresholds.attackHi4StickY &&
    sideRelativeAngleFromHorizontalRad >= -0.8727 &&
    sideRelativeAngleFromHorizontalRad <= 0.8727
  );
}

function resolveAngleFromHorizontal(args: {
  effectiveX: number;
  effectiveY: number;
  absoluteX: number;
  angleMode?: GroundedAttackStandingNeutralAngleMode | undefined;
}): number {
  // The angle thresholds apply after the vertical deadzone. Measure from
  // the side being pressed. Absolute mode is for legacy comparisons only.
  if (Math.abs(args.effectiveY) < 24) return 0;
  const horizontal = args.angleMode === "absolute" ? args.effectiveX : args.absoluteX;
  return Math.atan2(args.effectiveY, horizontal);
}

function resolveBoundaryMode(
  mode: GroundedAttackStandingNeutralBoundaryMode | undefined
): GroundedAttackStandingNeutralBoundaryMode {
  return mode ?? "inclusive_legacy";
}

function usesStrictVerticalTiltBoundaries(
  mode: GroundedAttackStandingNeutralBoundaryMode
): boolean {
  return (
    mode === "strict_vertical_tilt_boundaries" ||
    mode === "combined_strict_boundary"
  );
}

function usesStrictTurnaroundBackXBoundaries(
  mode: GroundedAttackStandingNeutralBoundaryMode
): boolean {
  return (
    mode === "strict_turnaround_back_x_boundaries" ||
    mode === "combined_strict_boundary"
  );
}

function uTiltBoundaryActive(
  effectiveY: number,
  mode: GroundedAttackStandingNeutralBoundaryMode
): boolean {
  return usesStrictVerticalTiltBoundaries(mode)
    ? effectiveY > thresholds.attackHi3StickY
    : effectiveY >= thresholds.attackHi3StickY;
}

function dTiltBoundaryActive(
  effectiveY: number,
  mode: GroundedAttackStandingNeutralBoundaryMode
): boolean {
  return usesStrictVerticalTiltBoundaries(mode)
    ? effectiveY < thresholds.attackLw3StickY
    : effectiveY <= thresholds.attackLw3StickY;
}

function turnaroundUTiltBoundaryActive(
  effectiveX: number,
  mode: GroundedAttackStandingNeutralBoundaryMode
): boolean {
  return usesStrictTurnaroundBackXBoundaries(mode)
    ? effectiveX < -27
    : effectiveX <= -27;
}

function turnaroundDTiltBoundaryActive(
  effectiveX: number,
  mode: GroundedAttackStandingNeutralBoundaryMode
): boolean {
  return usesStrictTurnaroundBackXBoundaries(mode)
    ? effectiveX < -40
    : effectiveX <= -40;
}

function resolveJabFallbackRow(): GroundedAttackStandingNeutralResolverListingRow {
  const row = groundedAttackStandingNeutralResolverListingRows.find(
    (entry) => entry.predicateKey === "jab_fallback"
  );
  if (row === undefined) {
    throw new Error("Grounded attack neutral resolver is missing Jab fallback row.");
  }
  return row;
}

function resolveRequiredRow(
  canonicalLabel: GroundedAttackStandingNeutralCanonicalLabel
): GroundedAttackStandingNeutralResolverListingRow {
  const row = groundedAttackStandingNeutralResolverListingRows.find(
    (entry) => entry.canonicalLabel === canonicalLabel
  );
  if (row === undefined) {
    throw new Error(
      `Grounded attack neutral resolver is missing ${canonicalLabel} row.`
    );
  }
  return row;
}

function thresholdBoundary(
  thresholdId: (typeof groundedAttackStandingNeutralThresholdCatalog.thresholdFacts)[number]["thresholdId"]
): number {
  const fact = groundedAttackStandingNeutralThresholdCatalog.thresholdFacts.find(
    (entry) => entry.thresholdId === thresholdId
  );
  if (fact === undefined) {
    throw new Error(`Missing grounded attack threshold fact: ${thresholdId}`);
  }
  return fact.activationBoundary.value;
}
