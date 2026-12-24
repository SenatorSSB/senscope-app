import type { IndexedDataset } from "@senscope/dataset";
import type { GroundedAttackStandingNeutralMismatchSample } from "./groundedAttackStandingNeutralMismatchDiagnostics";
import type { GroundedAttackStandingNeutralBoundaryMode } from "./groundedAttackStandingNeutralResolver";
import { groundedAttackStandingNeutralResolverListingRows } from "./groundedAttackStandingNeutralRowSequence";
import { validateGroundedAttackStandingNeutralRuleCompiledLookup } from "./groundedAttackStandingNeutralRuleCompiledLookup";

const BOUNDARY_MODE_CANDIDATES = [
  {
    mode: "current",
    boundaryMode: "inclusive_legacy"
  },
  {
    mode: "strict_vertical_tilt_boundaries",
    boundaryMode: "strict_vertical_tilt_boundaries"
  },
  {
    mode: "strict_turnaround_back_x_boundaries",
    boundaryMode: "strict_turnaround_back_x_boundaries"
  },
  {
    mode: "combined_strict_boundary",
    boundaryMode: "combined_strict_boundary"
  }
] as const satisfies readonly {
  mode: GroundedAttackStandingNeutralBoundaryCandidateMode;
  boundaryMode: GroundedAttackStandingNeutralBoundaryMode;
}[];

export type GroundedAttackStandingNeutralBoundaryCandidateMode =
  | "current"
  | "strict_vertical_tilt_boundaries"
  | "strict_turnaround_back_x_boundaries"
  | "combined_strict_boundary";

export type GroundedAttackStandingNeutralBoundaryMismatchDiagnosis =
  GroundedAttackStandingNeutralMismatchSample & {
    translatedActivationHints: {
      uTilt: string;
      turnaroundUTilt: string;
      dTilt: string;
      turnaroundDTilt: string;
    };
    boundaryInclusivityImpact: {
      uTiltYBoundary: "affected" | "not_affected";
      dTiltYBoundary: "affected" | "not_affected";
      turnaroundUTiltBackXBoundary: "affected" | "not_affected";
      turnaroundDTiltBackXBoundary: "affected" | "not_affected";
    };
  };

export type GroundedAttackStandingNeutralBoundaryCandidateComparison = {
  mode: GroundedAttackStandingNeutralBoundaryCandidateMode;
  boundaryMode: GroundedAttackStandingNeutralBoundaryMode;
  inspectedOutputIdCount: number;
  matchedOutputIdCount: number;
  mismatchedOutputIdCount: number;
  mismatchGroups: readonly {
    expectedFixtureLabel: string | null;
    actualRuleLabel: string;
    count: number;
  }[];
};

export type GroundedAttackStandingNeutralBoundaryMismatchDiagnostics = {
  mapVariantId: "grounded_attacks.standing.neutral";
  inputSource: "LEFT_STICK";
  sourceFixturePath: "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png";
  currentBoundaryMode: GroundedAttackStandingNeutralBoundaryMode;
  inspectedOutputIdCount: number;
  currentMatchedOutputIdCount: number;
  currentMismatchedOutputIdCount: number;
  correctedMatchedOutputIdCount: number;
  correctedMismatchedOutputIdCount: number;
  mismatchDiagnoses: readonly GroundedAttackStandingNeutralBoundaryMismatchDiagnosis[];
  candidateModeComparisons: readonly GroundedAttackStandingNeutralBoundaryCandidateComparison[];
  exactCandidateModes: readonly GroundedAttackStandingNeutralBoundaryCandidateMode[];
};

export function buildGroundedAttackStandingNeutralBoundaryMismatchDiagnostics(args: {
  dataset: IndexedDataset;
}): GroundedAttackStandingNeutralBoundaryMismatchDiagnostics {
  const candidateComparisons = BOUNDARY_MODE_CANDIDATES.map((candidate) => {
    const validation = validateGroundedAttackStandingNeutralRuleCompiledLookup({
      dataset: args.dataset,
      boundaryMode: candidate.boundaryMode,
      tiltSideConeGuardEnabled: false,
      mismatchSampleLimit: args.dataset.effectiveOutputs.length
    });
    return {
      mode: candidate.mode,
      boundaryMode: candidate.boundaryMode,
      inspectedOutputIdCount: validation.inspectedOutputIdCount,
      matchedOutputIdCount: validation.matchedOutputIdCount,
      mismatchedOutputIdCount: validation.mismatchedOutputIdCount,
      mismatchGroups: validation.mismatchDiagnostics.groupedByExpectedActual
    } as const;
  });

  const currentValidation = validateGroundedAttackStandingNeutralRuleCompiledLookup({
    dataset: args.dataset,
    boundaryMode: "inclusive_legacy",
    tiltSideConeGuardEnabled: false,
    mismatchSampleLimit: args.dataset.effectiveOutputs.length
  });
  const correctedValidation = validateGroundedAttackStandingNeutralRuleCompiledLookup({
    dataset: args.dataset,
    boundaryMode: "inclusive_legacy",
    tiltSideConeGuardEnabled: true,
    mismatchSampleLimit: args.dataset.effectiveOutputs.length
  });

  const translatedActivationHints = {
    uTilt: translatedActivationForPredicate("u_tilt_y_gte_30"),
    turnaroundUTilt: translatedActivationForPredicate(
      "turnaround_u_tilt_back_x_lte_neg_27"
    ),
    dTilt: translatedActivationForPredicate("d_tilt_y_lte_neg_30"),
    turnaroundDTilt: translatedActivationForPredicate(
      "turnaround_d_tilt_back_x_lte_neg_40"
    )
  } as const;

  const mismatchDiagnoses = currentValidation.mismatchSamples.map((sample) => ({
    ...sample,
    translatedActivationHints,
    boundaryInclusivityImpact: {
      uTiltYBoundary: toBoundaryImpactLabel(
        sample.strictBoundaryImpact.strictVerticalWouldDisableUTilt
      ),
      dTiltYBoundary: toBoundaryImpactLabel(
        sample.strictBoundaryImpact.strictVerticalWouldDisableDTilt
      ),
      turnaroundUTiltBackXBoundary:
        toBoundaryImpactLabel(
          sample.strictBoundaryImpact.strictTurnaroundWouldDisableUTilt
        ),
      turnaroundDTiltBackXBoundary:
        toBoundaryImpactLabel(
          sample.strictBoundaryImpact.strictTurnaroundWouldDisableDTilt
        )
    }
  }));

  return {
    mapVariantId: "grounded_attacks.standing.neutral",
    inputSource: "LEFT_STICK",
    sourceFixturePath:
      "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png",
    currentBoundaryMode: "inclusive_legacy",
    inspectedOutputIdCount: currentValidation.inspectedOutputIdCount,
    currentMatchedOutputIdCount: currentValidation.matchedOutputIdCount,
    currentMismatchedOutputIdCount: currentValidation.mismatchedOutputIdCount,
    correctedMatchedOutputIdCount: correctedValidation.matchedOutputIdCount,
    correctedMismatchedOutputIdCount: correctedValidation.mismatchedOutputIdCount,
    mismatchDiagnoses: Object.freeze(mismatchDiagnoses),
    candidateModeComparisons: Object.freeze(candidateComparisons),
    exactCandidateModes: Object.freeze(
      candidateComparisons
        .filter((comparison) => comparison.mismatchedOutputIdCount === 0)
        .map((comparison) => comparison.mode)
    )
  };
}

function translatedActivationForPredicate(predicateKey: string): string {
  const row = groundedAttackStandingNeutralResolverListingRows.find(
    (entry) => entry.predicateKey === predicateKey
  );
  return row?.translatedActivation ?? "unknown";
}

function toBoundaryImpactLabel(
  affected: boolean
): "affected" | "not_affected" {
  return affected ? "affected" : "not_affected";
}
