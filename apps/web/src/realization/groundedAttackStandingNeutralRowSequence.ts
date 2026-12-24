export type GroundedAttackStandingNeutralPredicateKey =
  | "jab_fallback"
  | "u_tilt_y_gte_30"
  | "turnaround_u_tilt_back_x_lte_neg_27"
  | "u_smash_y_gte_87"
  | "d_tilt_y_lte_neg_30"
  | "turnaround_d_tilt_back_x_lte_neg_40"
  | "d_smash_y_lte_neg_87"
  | "f_tilt_abs_x_gte_30"
  | "upward_f_tilt_angle_gate"
  | "downward_f_tilt_angle_gate"
  | "f_smash_abs_x_gte_102"
  | "upward_s_smash_angle_gate"
  | "downward_s_smash_angle_gate";

export type GroundedAttackStandingNeutralRowSemanticRole =
  | "base_action_selector"
  | "angle_refinement"
  | "turnaround_variant"
  | "smash_variant"
  | "fallback_default"
  | "unknown";

export type GroundedAttackStandingNeutralResolverDecisionLayer =
  | "base_action"
  | "angle_refinement"
  | "fallback";

export type GroundedAttackStandingNeutralCanonicalLabel =
  | "jab"
  | "u_tilt"
  | "u_tilt_turnaround"
  | "u_smash"
  | "d_tilt"
  | "d_tilt_turnaround"
  | "d_smash"
  | "f_tilt"
  | "f_tilt_up_angled"
  | "f_tilt_down_angled"
  | "f_smash"
  | "f_smash_up_angled"
  | "f_smash_down_angled";

export type GroundedAttackStandingNeutralResolverListingRow = {
  mapVariantId: "grounded_attacks.standing.neutral";
  sheetName: "Standing";
  mapVariantHeader: "5 - Neutral";
  section: "NEUTRAL" | "UP" | "DOWN" | "SIDE";
  row: number;
  priorityIndex: number;
  sourceLabelRaw: string;
  sourceLabel: string;
  canonicalLabel: GroundedAttackStandingNeutralCanonicalLabel;
  userFacingLabel: string;
  semanticRole: GroundedAttackStandingNeutralRowSemanticRole;
  resolverDecisionLayer: GroundedAttackStandingNeutralResolverDecisionLayer;
  parentCanonicalLabel: GroundedAttackStandingNeutralCanonicalLabel | null;
  sourceParamName: string;
  normalizedValue: number | null;
  translatedActivation: string;
  predicateKey: GroundedAttackStandingNeutralPredicateKey;
  extractedFrom: {
    workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx";
    extractionSurface:
      "tools/dataset-compiler/dataset_compiler/grounded_attack_resolver_rows.py";
    extractionTest:
      "tools/dataset-compiler/tests/test_grounded_attack_resolver_rows.py";
  };
};

export const groundedAttackStandingNeutralFlatPriorityInterpretationStatus =
  Object.freeze({
    status: "rejected_after_b44_b45_validation",
    supersededBy: "role_aware_base_then_refinement_resolver",
    reason:
      "B44/B45 showed that flat final-label priority lets angle-refinement rows and base-action rows compete in the wrong decision layer.",
    retainedSemantics:
      "Workbook listing order remains meaningful only inside a resolver-local semantic role/layer."
  } as const);

export const groundedAttackStandingNeutralResolverListingRows = Object.freeze([
  {
    mapVariantId: "grounded_attacks.standing.neutral",
    sheetName: "Standing",
    mapVariantHeader: "5 - Neutral",
    section: "NEUTRAL",
    row: 3,
    priorityIndex: 0,
    sourceLabelRaw: "Jab",
    sourceLabel: "Jab",
    canonicalLabel: "jab",
    userFacingLabel: "Jab",
    semanticRole: "fallback_default",
    resolverDecisionLayer: "fallback",
    parentCanonicalLabel: null,
    sourceParamName: "n/a",
    normalizedValue: null,
    translatedActivation: "n/a",
    predicateKey: "jab_fallback",
    extractedFrom: {
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      extractionSurface:
        "tools/dataset-compiler/dataset_compiler/grounded_attack_resolver_rows.py",
      extractionTest:
        "tools/dataset-compiler/tests/test_grounded_attack_resolver_rows.py"
    }
  },
  {
    mapVariantId: "grounded_attacks.standing.neutral",
    sheetName: "Standing",
    mapVariantHeader: "5 - Neutral",
    section: "UP",
    row: 5,
    priorityIndex: 1,
    sourceLabelRaw: "U-Tilt",
    sourceLabel: "U-Tilt",
    canonicalLabel: "u_tilt",
    userFacingLabel: "U-Tilt",
    semanticRole: "base_action_selector",
    resolverDecisionLayer: "base_action",
    parentCanonicalLabel: null,
    sourceParamName: "attack_hi3_stick_y",
    normalizedValue: 0.25,
    translatedActivation: "y ≥ 30",
    predicateKey: "u_tilt_y_gte_30",
    extractedFrom: {
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      extractionSurface:
        "tools/dataset-compiler/dataset_compiler/grounded_attack_resolver_rows.py",
      extractionTest:
        "tools/dataset-compiler/tests/test_grounded_attack_resolver_rows.py"
    }
  },
  {
    mapVariantId: "grounded_attacks.standing.neutral",
    sheetName: "Standing",
    mapVariantHeader: "5 - Neutral",
    section: "UP",
    row: 7,
    priorityIndex: 2,
    sourceLabelRaw: "└ Turnaround U-Tilt",
    sourceLabel: "Turnaround U-Tilt",
    canonicalLabel: "u_tilt_turnaround",
    userFacingLabel: "Turnaround U-Tilt",
    semanticRole: "turnaround_variant",
    resolverDecisionLayer: "base_action",
    parentCanonicalLabel: "u_tilt",
    sourceParamName: "back_attack_hi3_stick_x",
    normalizedValue: 0.22,
    translatedActivation: "|x| ≥ 27",
    predicateKey: "turnaround_u_tilt_back_x_lte_neg_27",
    extractedFrom: {
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      extractionSurface:
        "tools/dataset-compiler/dataset_compiler/grounded_attack_resolver_rows.py",
      extractionTest:
        "tools/dataset-compiler/tests/test_grounded_attack_resolver_rows.py"
    }
  },
  {
    mapVariantId: "grounded_attacks.standing.neutral",
    sheetName: "Standing",
    mapVariantHeader: "5 - Neutral",
    section: "UP",
    row: 8,
    priorityIndex: 3,
    sourceLabelRaw: "U-Smash",
    sourceLabel: "U-Smash",
    canonicalLabel: "u_smash",
    userFacingLabel: "U-Smash",
    semanticRole: "base_action_selector",
    resolverDecisionLayer: "base_action",
    parentCanonicalLabel: null,
    sourceParamName: "attack_hi4_stick_y",
    normalizedValue: 0.72,
    translatedActivation: "y ≥ 87",
    predicateKey: "u_smash_y_gte_87",
    extractedFrom: {
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      extractionSurface:
        "tools/dataset-compiler/dataset_compiler/grounded_attack_resolver_rows.py",
      extractionTest:
        "tools/dataset-compiler/tests/test_grounded_attack_resolver_rows.py"
    }
  },
  {
    mapVariantId: "grounded_attacks.standing.neutral",
    sheetName: "Standing",
    mapVariantHeader: "5 - Neutral",
    section: "DOWN",
    row: 10,
    priorityIndex: 4,
    sourceLabelRaw: "D-Tilt",
    sourceLabel: "D-Tilt",
    canonicalLabel: "d_tilt",
    userFacingLabel: "D-Tilt",
    semanticRole: "base_action_selector",
    resolverDecisionLayer: "base_action",
    parentCanonicalLabel: null,
    sourceParamName: "attack_lw3_stick_y",
    normalizedValue: -0.25,
    translatedActivation: "y ≤ -30",
    predicateKey: "d_tilt_y_lte_neg_30",
    extractedFrom: {
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      extractionSurface:
        "tools/dataset-compiler/dataset_compiler/grounded_attack_resolver_rows.py",
      extractionTest:
        "tools/dataset-compiler/tests/test_grounded_attack_resolver_rows.py"
    }
  },
  {
    mapVariantId: "grounded_attacks.standing.neutral",
    sheetName: "Standing",
    mapVariantHeader: "5 - Neutral",
    section: "DOWN",
    row: 12,
    priorityIndex: 5,
    sourceLabelRaw: "└ Turnaround D-Tilt",
    sourceLabel: "Turnaround D-Tilt",
    canonicalLabel: "d_tilt_turnaround",
    userFacingLabel: "Turnaround D-Tilt",
    semanticRole: "turnaround_variant",
    resolverDecisionLayer: "base_action",
    parentCanonicalLabel: "d_tilt",
    sourceParamName: "?",
    normalizedValue: 0.33,
    translatedActivation: "|x| ≥ 40",
    predicateKey: "turnaround_d_tilt_back_x_lte_neg_40",
    extractedFrom: {
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      extractionSurface:
        "tools/dataset-compiler/dataset_compiler/grounded_attack_resolver_rows.py",
      extractionTest:
        "tools/dataset-compiler/tests/test_grounded_attack_resolver_rows.py"
    }
  },
  {
    mapVariantId: "grounded_attacks.standing.neutral",
    sheetName: "Standing",
    mapVariantHeader: "5 - Neutral",
    section: "DOWN",
    row: 13,
    priorityIndex: 6,
    sourceLabelRaw: "D-Smash",
    sourceLabel: "D-Smash",
    canonicalLabel: "d_smash",
    userFacingLabel: "D-Smash",
    semanticRole: "base_action_selector",
    resolverDecisionLayer: "base_action",
    parentCanonicalLabel: null,
    sourceParamName: "attack_lw4_stick_y",
    normalizedValue: -0.72,
    translatedActivation: "y ≤ -87",
    predicateKey: "d_smash_y_lte_neg_87",
    extractedFrom: {
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      extractionSurface:
        "tools/dataset-compiler/dataset_compiler/grounded_attack_resolver_rows.py",
      extractionTest:
        "tools/dataset-compiler/tests/test_grounded_attack_resolver_rows.py"
    }
  },
  {
    mapVariantId: "grounded_attacks.standing.neutral",
    sheetName: "Standing",
    mapVariantHeader: "5 - Neutral",
    section: "SIDE",
    row: 15,
    priorityIndex: 7,
    sourceLabelRaw: "F-Tilt",
    sourceLabel: "F-Tilt",
    canonicalLabel: "f_tilt",
    userFacingLabel: "F-Tilt",
    semanticRole: "base_action_selector",
    resolverDecisionLayer: "base_action",
    parentCanonicalLabel: null,
    sourceParamName: "attack_s3_stick_x",
    normalizedValue: 0.25,
    translatedActivation: "|x| ≥ 30",
    predicateKey: "f_tilt_abs_x_gte_30",
    extractedFrom: {
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      extractionSurface:
        "tools/dataset-compiler/dataset_compiler/grounded_attack_resolver_rows.py",
      extractionTest:
        "tools/dataset-compiler/tests/test_grounded_attack_resolver_rows.py"
    }
  },
  {
    mapVariantId: "grounded_attacks.standing.neutral",
    sheetName: "Standing",
    mapVariantHeader: "5 - Neutral",
    section: "SIDE",
    row: 16,
    priorityIndex: 8,
    sourceLabelRaw: "├ Upward F-Tilt",
    sourceLabel: "Upward F-Tilt",
    canonicalLabel: "f_tilt_up_angled",
    userFacingLabel: "Up-angled F-Tilt",
    semanticRole: "angle_refinement",
    resolverDecisionLayer: "angle_refinement",
    parentCanonicalLabel: "f_tilt",
    sourceParamName: "attack_s3_stick_dir_hi",
    normalizedValue: 0.28,
    translatedActivation: "y ≥ 35",
    predicateKey: "upward_f_tilt_angle_gate",
    extractedFrom: {
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      extractionSurface:
        "tools/dataset-compiler/dataset_compiler/grounded_attack_resolver_rows.py",
      extractionTest:
        "tools/dataset-compiler/tests/test_grounded_attack_resolver_rows.py"
    }
  },
  {
    mapVariantId: "grounded_attacks.standing.neutral",
    sheetName: "Standing",
    mapVariantHeader: "5 - Neutral",
    section: "SIDE",
    row: 17,
    priorityIndex: 9,
    sourceLabelRaw: "└ Downward F-Tilt",
    sourceLabel: "Downward F-Tilt",
    canonicalLabel: "f_tilt_down_angled",
    userFacingLabel: "Down-angled F-Tilt",
    semanticRole: "angle_refinement",
    resolverDecisionLayer: "angle_refinement",
    parentCanonicalLabel: "f_tilt",
    sourceParamName: "attack_s3_stick_dir_lw",
    normalizedValue: -0.28,
    translatedActivation: "y ≤ -35",
    predicateKey: "downward_f_tilt_angle_gate",
    extractedFrom: {
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      extractionSurface:
        "tools/dataset-compiler/dataset_compiler/grounded_attack_resolver_rows.py",
      extractionTest:
        "tools/dataset-compiler/tests/test_grounded_attack_resolver_rows.py"
    }
  },
  {
    mapVariantId: "grounded_attacks.standing.neutral",
    sheetName: "Standing",
    mapVariantHeader: "5 - Neutral",
    section: "SIDE",
    row: 18,
    priorityIndex: 10,
    sourceLabelRaw: "F-Smash",
    sourceLabel: "F-Smash",
    canonicalLabel: "f_smash",
    userFacingLabel: "F-Smash",
    semanticRole: "base_action_selector",
    resolverDecisionLayer: "base_action",
    parentCanonicalLabel: null,
    sourceParamName: "dash_stick_x",
    normalizedValue: 0.85,
    translatedActivation: "|x| ≥ 102",
    predicateKey: "f_smash_abs_x_gte_102",
    extractedFrom: {
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      extractionSurface:
        "tools/dataset-compiler/dataset_compiler/grounded_attack_resolver_rows.py",
      extractionTest:
        "tools/dataset-compiler/tests/test_grounded_attack_resolver_rows.py"
    }
  },
  {
    mapVariantId: "grounded_attacks.standing.neutral",
    sheetName: "Standing",
    mapVariantHeader: "5 - Neutral",
    section: "SIDE",
    row: 19,
    priorityIndex: 11,
    sourceLabelRaw: "├ Upward S-Smash",
    sourceLabel: "Upward S-Smash",
    canonicalLabel: "f_smash_up_angled",
    userFacingLabel: "Up-angled F-Smash",
    semanticRole: "angle_refinement",
    resolverDecisionLayer: "angle_refinement",
    parentCanonicalLabel: "f_smash",
    sourceParamName: "attack_s4_stick_dir_hi",
    normalizedValue: 0.28,
    translatedActivation: "y ≥ 35",
    predicateKey: "upward_s_smash_angle_gate",
    extractedFrom: {
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      extractionSurface:
        "tools/dataset-compiler/dataset_compiler/grounded_attack_resolver_rows.py",
      extractionTest:
        "tools/dataset-compiler/tests/test_grounded_attack_resolver_rows.py"
    }
  },
  {
    mapVariantId: "grounded_attacks.standing.neutral",
    sheetName: "Standing",
    mapVariantHeader: "5 - Neutral",
    section: "SIDE",
    row: 20,
    priorityIndex: 12,
    sourceLabelRaw: "└ Downward S-Smash",
    sourceLabel: "Downward S-Smash",
    canonicalLabel: "f_smash_down_angled",
    userFacingLabel: "Down-angled F-Smash",
    semanticRole: "angle_refinement",
    resolverDecisionLayer: "angle_refinement",
    parentCanonicalLabel: "f_smash",
    sourceParamName: "attack_s4_stick_dir_lw",
    normalizedValue: -0.28,
    translatedActivation: "y ≤ -35",
    predicateKey: "downward_s_smash_angle_gate",
    extractedFrom: {
      workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      extractionSurface:
        "tools/dataset-compiler/dataset_compiler/grounded_attack_resolver_rows.py",
      extractionTest:
        "tools/dataset-compiler/tests/test_grounded_attack_resolver_rows.py"
    }
  }
] as const satisfies readonly GroundedAttackStandingNeutralResolverListingRow[]);
