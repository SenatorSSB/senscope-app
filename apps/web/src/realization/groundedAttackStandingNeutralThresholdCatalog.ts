import { groundedAttackStandingNeutralResolverListingRows } from "./groundedAttackStandingNeutralRowSequence";

export type GroundedAttackStandingNeutralCatalogLabelLayer = {
  canonicalLabel: string;
  sourceLabel: string;
  userFacingLabel: string;
  confirmation:
    | "confirmed_from_workbook_standing_neutral"
    | "expected_from_workbook_standing_neutral";
  outcomeFamily: "smash" | "non_smash" | "neutral_or_default";
};

export type GroundedAttackStandingNeutralThresholdFact = {
  thresholdId:
    | "dash_stick_x"
    | "attack_s3_stick_x"
    | "attack_hi3_stick_y"
    | "attack_lw3_stick_y"
    | "attack_hi4_stick_y"
    | "attack_lw4_stick_y"
    | "attack_s3_stick_dir_hi"
    | "attack_s3_stick_dir_lw"
    | "attack_s4_stick_dir_hi"
    | "attack_s4_stick_dir_lw";
  sourceParamName: string;
  normalizedValue: number;
  scaleClampMax:
    | {
        kind: "effective_component_scale";
        max: 120;
      }
    | {
        kind: "angle_threshold_radians";
      };
  scaledValue:
    | {
        kind: "effective_component";
        value: number;
      }
    | {
        kind: "not_applicable";
      };
  activationBoundary:
    | {
        metric:
          | "abs_effective_x"
          | "effective_y"
          | "angle_from_horizontal_rad";
        comparison: ">=" | "<=";
        value: number;
      }
    | {
        metric: "angle_from_horizontal_rad";
        comparison: ">=" | "<=";
        value: number;
      };
  quantization:
    | {
        mode: "none_integer_scaled_value";
        note: string;
      }
    | {
        mode: "non_integer_activation_boundary";
        note: string;
      };
  mechanicOutcomeFamily:
    | "f_smash_side_threshold"
    | "f_tilt_side_threshold"
    | "u_tilt_threshold"
    | "d_tilt_threshold"
    | "u_smash_threshold"
    | "d_smash_threshold"
    | "f_tilt_angle_variant"
    | "f_smash_angle_variant";
  semanticRole: "activation_predicate";
  provenanceRefs: readonly string[];
  sourceRowRefStatus: "exact_row_ref_confirmed";
  confidence:
    | "documented_threshold_fact"
    | "documented_threshold_fact_with_quantized_activation";
  validationStatus:
    | "params_threshold_interpretation"
    | "params_threshold_interpretation_with_fixture_validation_required";
};

export type GroundedAttackStandingNeutralPriorityOrder = {
  status: "domain_confirmed_workbook_listing_order";
  confirmationSource: readonly [
    "user_domain_confirmation",
    "values_and_maps_resolver_local_listing"
  ];
  prioritySemantics: readonly [
    "first_listed_row_highest_priority",
    "last_listed_row_lowest_priority"
  ];
  appliesTo: "grounded_attacks.standing.neutral";
  guardrail: "generic_workbook_row_order_non_semantic";
  rowSequenceEncoding:
    | "not_encoded_in_b41_requires_b42_symbolic_resolver_listing_read"
    | "encoded_from_b43_standing_neutral_listing_extractor";
  validationRequirement:
    "must_match_standing_neutral_final_winner_fixture_before_rule_compiled_promotion";
  diagnostics: readonly string[];
};

export const groundedAttackStandingNeutralThresholdCatalog = Object.freeze({
  catalogId: "ssbu_left_stick_grounded_attack_standing_neutral_threshold_catalog_v0",
  catalogVersion: 0,
  game: "SSBU",
  gameVersion: "13.0.1",
  inputSource: "LEFT_STICK",
  sourceIdentity: Object.freeze({
    workbookFamily: "Grounded Attacks",
    workbookPath: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
    workbookDisplayPath: "Grounded Attacks / Values & Maps.xlsx",
    sheetName: "Standing",
    mapVariantHeader: "5 - Neutral",
    mapVariantLabel: "Standing / 5 - Neutral",
    mapVariantId: "grounded_attacks.standing.neutral",
    pngFixturePath:
      "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png",
    pngFixtureDisplayPath:
      "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png"
  }),
  labelLayers: Object.freeze([
    {
      canonicalLabel: "f_smash",
      sourceLabel: "F-Smash",
      userFacingLabel: "F-Smash",
      confirmation: "confirmed_from_workbook_standing_neutral",
      outcomeFamily: "smash"
    },
    {
      canonicalLabel: "f_smash_up_angled",
      sourceLabel: "Upward S-Smash",
      userFacingLabel: "Up-angled F-Smash",
      confirmation: "confirmed_from_workbook_standing_neutral",
      outcomeFamily: "smash"
    },
    {
      canonicalLabel: "f_smash_down_angled",
      sourceLabel: "Downward S-Smash",
      userFacingLabel: "Down-angled F-Smash",
      confirmation: "confirmed_from_workbook_standing_neutral",
      outcomeFamily: "smash"
    },
    {
      canonicalLabel: "u_smash",
      sourceLabel: "U-Smash",
      userFacingLabel: "U-Smash",
      confirmation: "confirmed_from_workbook_standing_neutral",
      outcomeFamily: "smash"
    },
    {
      canonicalLabel: "d_smash",
      sourceLabel: "D-Smash",
      userFacingLabel: "D-Smash",
      confirmation: "confirmed_from_workbook_standing_neutral",
      outcomeFamily: "smash"
    },
    {
      canonicalLabel: "jab",
      sourceLabel: "Jab",
      userFacingLabel: "Jab",
      confirmation: "expected_from_workbook_standing_neutral",
      outcomeFamily: "non_smash"
    },
    {
      canonicalLabel: "f_tilt",
      sourceLabel: "F-Tilt",
      userFacingLabel: "F-Tilt",
      confirmation: "expected_from_workbook_standing_neutral",
      outcomeFamily: "non_smash"
    },
    {
      canonicalLabel: "f_tilt_up_angled",
      sourceLabel: "Upward F-Tilt",
      userFacingLabel: "Up-angled F-Tilt",
      confirmation: "expected_from_workbook_standing_neutral",
      outcomeFamily: "non_smash"
    },
    {
      canonicalLabel: "f_tilt_down_angled",
      sourceLabel: "Downward F-Tilt",
      userFacingLabel: "Down-angled F-Tilt",
      confirmation: "expected_from_workbook_standing_neutral",
      outcomeFamily: "non_smash"
    },
    {
      canonicalLabel: "u_tilt",
      sourceLabel: "U-Tilt",
      userFacingLabel: "U-Tilt",
      confirmation: "expected_from_workbook_standing_neutral",
      outcomeFamily: "non_smash"
    },
    {
      canonicalLabel: "u_tilt_turnaround",
      sourceLabel: "Turnaround U-Tilt",
      userFacingLabel: "Turnaround U-Tilt",
      confirmation: "confirmed_from_workbook_standing_neutral",
      outcomeFamily: "non_smash"
    },
    {
      canonicalLabel: "d_tilt",
      sourceLabel: "D-Tilt",
      userFacingLabel: "D-Tilt",
      confirmation: "expected_from_workbook_standing_neutral",
      outcomeFamily: "non_smash"
    },
    {
      canonicalLabel: "d_tilt_turnaround",
      sourceLabel: "Turnaround D-Tilt",
      userFacingLabel: "Turnaround D-Tilt",
      confirmation: "confirmed_from_workbook_standing_neutral",
      outcomeFamily: "non_smash"
    },
    {
      canonicalLabel: "no_attack",
      sourceLabel: "No Attack",
      userFacingLabel: "No Attack",
      confirmation: "expected_from_workbook_standing_neutral",
      outcomeFamily: "neutral_or_default"
    }
  ] as const satisfies readonly GroundedAttackStandingNeutralCatalogLabelLayer[]),
  thresholdFacts: Object.freeze([
    {
      thresholdId: "dash_stick_x",
      sourceParamName: "dash_stick_x",
      normalizedValue: 0.85,
      scaleClampMax: { kind: "effective_component_scale", max: 120 },
      scaledValue: { kind: "effective_component", value: 102 },
      activationBoundary: {
        metric: "abs_effective_x",
        comparison: ">=",
        value: 102
      },
      quantization: {
        mode: "none_integer_scaled_value",
        note: "0.85 * 120 = 102 is already integer-valued."
      },
      mechanicOutcomeFamily: "f_smash_side_threshold",
      semanticRole: "activation_predicate",
      provenanceRefs: [
        "docs/project/phase-3/P3_B39_PARAMS_FIRST_GROUNDED_ATTACK_RULE_COMPILED_LOOKUP_DESIGN.md",
        "docs/research/SPECIAL_ACTION_SELECTION_RESOLVER_2026-05-18.md"
      ],
      sourceRowRefStatus: "exact_row_ref_confirmed",
      confidence: "documented_threshold_fact",
      validationStatus: "params_threshold_interpretation"
    },
    {
      thresholdId: "attack_s3_stick_x",
      sourceParamName: "attack_s3_stick_x",
      normalizedValue: 0.25,
      scaleClampMax: { kind: "effective_component_scale", max: 120 },
      scaledValue: { kind: "effective_component", value: 30 },
      activationBoundary: {
        metric: "abs_effective_x",
        comparison: ">=",
        value: 30
      },
      quantization: {
        mode: "none_integer_scaled_value",
        note: "0.25 * 120 = 30 is already integer-valued."
      },
      mechanicOutcomeFamily: "f_tilt_side_threshold",
      semanticRole: "activation_predicate",
      provenanceRefs: [
        "docs/project/phase-3/P3_B39_PARAMS_FIRST_GROUNDED_ATTACK_RULE_COMPILED_LOOKUP_DESIGN.md"
      ],
      sourceRowRefStatus: "exact_row_ref_confirmed",
      confidence: "documented_threshold_fact",
      validationStatus: "params_threshold_interpretation"
    },
    {
      thresholdId: "attack_hi3_stick_y",
      sourceParamName: "attack_hi3_stick_y",
      normalizedValue: 0.25,
      scaleClampMax: { kind: "effective_component_scale", max: 120 },
      scaledValue: { kind: "effective_component", value: 30 },
      activationBoundary: {
        metric: "effective_y",
        comparison: ">=",
        value: 30
      },
      quantization: {
        mode: "none_integer_scaled_value",
        note: "0.25 * 120 = 30 is already integer-valued."
      },
      mechanicOutcomeFamily: "u_tilt_threshold",
      semanticRole: "activation_predicate",
      provenanceRefs: [
        "docs/project/phase-3/P3_B39_PARAMS_FIRST_GROUNDED_ATTACK_RULE_COMPILED_LOOKUP_DESIGN.md"
      ],
      sourceRowRefStatus: "exact_row_ref_confirmed",
      confidence: "documented_threshold_fact",
      validationStatus: "params_threshold_interpretation"
    },
    {
      thresholdId: "attack_lw3_stick_y",
      sourceParamName: "attack_lw3_stick_y",
      normalizedValue: -0.25,
      scaleClampMax: { kind: "effective_component_scale", max: 120 },
      scaledValue: { kind: "effective_component", value: -30 },
      activationBoundary: {
        metric: "effective_y",
        comparison: "<=",
        value: -30
      },
      quantization: {
        mode: "none_integer_scaled_value",
        note: "-0.25 * 120 = -30 is already integer-valued."
      },
      mechanicOutcomeFamily: "d_tilt_threshold",
      semanticRole: "activation_predicate",
      provenanceRefs: [
        "docs/project/phase-3/P3_B39_PARAMS_FIRST_GROUNDED_ATTACK_RULE_COMPILED_LOOKUP_DESIGN.md"
      ],
      sourceRowRefStatus: "exact_row_ref_confirmed",
      confidence: "documented_threshold_fact",
      validationStatus: "params_threshold_interpretation"
    },
    {
      thresholdId: "attack_hi4_stick_y",
      sourceParamName: "attack_hi4_stick_y",
      normalizedValue: 0.72,
      scaleClampMax: { kind: "effective_component_scale", max: 120 },
      scaledValue: { kind: "effective_component", value: 86.4 },
      activationBoundary: {
        metric: "effective_y",
        comparison: ">=",
        value: 87
      },
      quantization: {
        mode: "non_integer_activation_boundary",
        note:
          "0.72 * 120 = 86.4; activation boundary uses integer effective_y >= 87."
      },
      mechanicOutcomeFamily: "u_smash_threshold",
      semanticRole: "activation_predicate",
      provenanceRefs: [
        "docs/project/phase-3/P3_B39_PARAMS_FIRST_GROUNDED_ATTACK_RULE_COMPILED_LOOKUP_DESIGN.md",
        "docs/project/phase-3/P3_B12_NO_STRONG_INPUT_SOURCE_MODEL_DESIGN.md"
      ],
      sourceRowRefStatus: "exact_row_ref_confirmed",
      confidence: "documented_threshold_fact_with_quantized_activation",
      validationStatus:
        "params_threshold_interpretation_with_fixture_validation_required"
    },
    {
      thresholdId: "attack_lw4_stick_y",
      sourceParamName: "attack_lw4_stick_y",
      normalizedValue: -0.72,
      scaleClampMax: { kind: "effective_component_scale", max: 120 },
      scaledValue: { kind: "effective_component", value: -86.4 },
      activationBoundary: {
        metric: "effective_y",
        comparison: "<=",
        value: -87
      },
      quantization: {
        mode: "non_integer_activation_boundary",
        note:
          "-0.72 * 120 = -86.4; activation boundary uses integer effective_y <= -87."
      },
      mechanicOutcomeFamily: "d_smash_threshold",
      semanticRole: "activation_predicate",
      provenanceRefs: [
        "docs/project/phase-3/P3_B39_PARAMS_FIRST_GROUNDED_ATTACK_RULE_COMPILED_LOOKUP_DESIGN.md",
        "docs/project/phase-3/P3_B12_NO_STRONG_INPUT_SOURCE_MODEL_DESIGN.md"
      ],
      sourceRowRefStatus: "exact_row_ref_confirmed",
      confidence: "documented_threshold_fact_with_quantized_activation",
      validationStatus:
        "params_threshold_interpretation_with_fixture_validation_required"
    },
    {
      thresholdId: "attack_s3_stick_dir_hi",
      sourceParamName: "attack_s3_stick_dir_hi",
      normalizedValue: 0.28,
      scaleClampMax: { kind: "angle_threshold_radians" },
      scaledValue: { kind: "not_applicable" },
      activationBoundary: {
        metric: "angle_from_horizontal_rad",
        comparison: ">=",
        value: 0.28
      },
      quantization: {
        mode: "none_integer_scaled_value",
        note:
          "Direction-angle thresholds are radian comparisons, not 120-scaled components."
      },
      mechanicOutcomeFamily: "f_tilt_angle_variant",
      semanticRole: "activation_predicate",
      provenanceRefs: [
        "docs/project/phase-3/P3_B39_PARAMS_FIRST_GROUNDED_ATTACK_RULE_COMPILED_LOOKUP_DESIGN.md",
        "docs/archive/proposed-updates/PROJECT_DOC_UPDATES_2026-05-11_SPECIALS_AND_ANGLES.md"
      ],
      sourceRowRefStatus: "exact_row_ref_confirmed",
      confidence: "documented_threshold_fact",
      validationStatus: "params_threshold_interpretation"
    },
    {
      thresholdId: "attack_s3_stick_dir_lw",
      sourceParamName: "attack_s3_stick_dir_lw",
      normalizedValue: -0.28,
      scaleClampMax: { kind: "angle_threshold_radians" },
      scaledValue: { kind: "not_applicable" },
      activationBoundary: {
        metric: "angle_from_horizontal_rad",
        comparison: "<=",
        value: -0.28
      },
      quantization: {
        mode: "none_integer_scaled_value",
        note:
          "Direction-angle thresholds are radian comparisons, not 120-scaled components."
      },
      mechanicOutcomeFamily: "f_tilt_angle_variant",
      semanticRole: "activation_predicate",
      provenanceRefs: [
        "docs/project/phase-3/P3_B39_PARAMS_FIRST_GROUNDED_ATTACK_RULE_COMPILED_LOOKUP_DESIGN.md",
        "docs/archive/proposed-updates/PROJECT_DOC_UPDATES_2026-05-11_SPECIALS_AND_ANGLES.md"
      ],
      sourceRowRefStatus: "exact_row_ref_confirmed",
      confidence: "documented_threshold_fact",
      validationStatus: "params_threshold_interpretation"
    },
    {
      thresholdId: "attack_s4_stick_dir_hi",
      sourceParamName: "attack_s4_stick_dir_hi",
      normalizedValue: 0.28,
      scaleClampMax: { kind: "angle_threshold_radians" },
      scaledValue: { kind: "not_applicable" },
      activationBoundary: {
        metric: "angle_from_horizontal_rad",
        comparison: ">=",
        value: 0.28
      },
      quantization: {
        mode: "none_integer_scaled_value",
        note:
          "Direction-angle thresholds are radian comparisons, not 120-scaled components."
      },
      mechanicOutcomeFamily: "f_smash_angle_variant",
      semanticRole: "activation_predicate",
      provenanceRefs: [
        "docs/project/phase-3/P3_B39_PARAMS_FIRST_GROUNDED_ATTACK_RULE_COMPILED_LOOKUP_DESIGN.md",
        "docs/archive/proposed-updates/PROJECT_DOC_UPDATES_2026-05-11_SPECIALS_AND_ANGLES.md"
      ],
      sourceRowRefStatus: "exact_row_ref_confirmed",
      confidence: "documented_threshold_fact",
      validationStatus: "params_threshold_interpretation"
    },
    {
      thresholdId: "attack_s4_stick_dir_lw",
      sourceParamName: "attack_s4_stick_dir_lw",
      normalizedValue: -0.28,
      scaleClampMax: { kind: "angle_threshold_radians" },
      scaledValue: { kind: "not_applicable" },
      activationBoundary: {
        metric: "angle_from_horizontal_rad",
        comparison: "<=",
        value: -0.28
      },
      quantization: {
        mode: "none_integer_scaled_value",
        note:
          "Direction-angle thresholds are radian comparisons, not 120-scaled components."
      },
      mechanicOutcomeFamily: "f_smash_angle_variant",
      semanticRole: "activation_predicate",
      provenanceRefs: [
        "docs/project/phase-3/P3_B39_PARAMS_FIRST_GROUNDED_ATTACK_RULE_COMPILED_LOOKUP_DESIGN.md",
        "docs/archive/proposed-updates/PROJECT_DOC_UPDATES_2026-05-11_SPECIALS_AND_ANGLES.md"
      ],
      sourceRowRefStatus: "exact_row_ref_confirmed",
      confidence: "documented_threshold_fact",
      validationStatus: "params_threshold_interpretation"
    }
  ] as const satisfies readonly GroundedAttackStandingNeutralThresholdFact[]),
  resolverListingRows: groundedAttackStandingNeutralResolverListingRows,
  candidatePriorityOrder: Object.freeze({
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
      "must_match_standing_neutral_final_winner_fixture_before_rule_compiled_promotion",
    diagnostics: [
      "Domain-confirmed resolver-local semantics for Grounded Attacks / Standing / 5 - Neutral use Values & Maps listing order: first listed row has highest priority and last listed row has lowest priority.",
      "This ordering policy is context-specific to grounded_attacks.standing.neutral and must not be generalized to arbitrary workbook row order.",
      "B43 now encodes the exact Standing / 5 - Neutral resolver listing row sequence from a narrow committed extractor surface."
    ]
  } as const satisfies GroundedAttackStandingNeutralPriorityOrder),
  validationPolicy: Object.freeze({
    deterministicByOutputIdRequired: true,
    mismatchedPixelsMustEqual: 0,
    rawYOrientationRule: "raw_y = 255 - pixel_y",
    pngFixtureRoleBeforePromotion: "extraction_shortcut",
    pngFixtureRoleAfterPromotion: "regression_fixture"
  }),
  noSmashGroupingPolicy: Object.freeze({
    status: "query_grouping_only",
    groupedSourceLabels: Object.freeze([
      "F-Smash",
      "Upward S-Smash",
      "Downward S-Smash",
      "U-Smash",
      "D-Smash"
    ] as const),
    note:
      "No-smash remains a grouped query over source outcomes, not an independent semantic source."
  }),
  boundaries: Object.freeze({
    emitsResolvedOutcomeLookup: false,
    includesOutputIdMembership: false,
    ruleCompiledStatus: "deferred"
  }),
  diagnostics: Object.freeze([
    "Exact params workbook row refs for Standing / 5 - Neutral threshold entries are confirmed through B43 narrow row-sequence extraction.",
    "Resolver-local priority semantics and exact listing row sequence are encoded for grounded_attacks.standing.neutral from committed extractor output.",
    "Threshold facts are prepared as activation-predicate inputs for B41, not runtime semantic truth."
  ]),
  limitations: Object.freeze([
    "Catalog is scoped to LEFT_STICK and Grounded Attacks / Standing / 5 - Neutral only.",
    "This catalog does not emit rule-compiled outcomes or output_id membership.",
    "Promotion to rule_compiled requires exact final-winner fixture validation against the symbolic resolver."
  ])
});
