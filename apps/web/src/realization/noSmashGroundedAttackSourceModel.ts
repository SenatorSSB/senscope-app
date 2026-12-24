export type NoSmashGroundedAttackCanonicalOutcomeLabel =
  | "f_smash"
  | "u_smash"
  | "d_smash"
  | "f_smash_up_angled"
  | "f_smash_down_angled";

export type NoSmashGroundedAttackSourceDiagnostic = {
  severity: "info" | "warning" | "error";
  code:
    | "unsupported_game"
    | "unsupported_input_source"
    | "unsupported_situation"
    | "source_label_spelling_unconfirmed"
    | "source_label_spelling_confirmed"
    | "source_map_variant_unconfirmed";
  message: string;
};

export type NoSmashGroundedAttackSourceContext = {
  game: "SSBU";
  inputSource: "LEFT_STICK";
  situation: "standing_neutral_grounded_attack";
  semanticFamily: "smash_attack_outcomes";
  selectedWorkbookFamily: "Grounded Attacks";
  selectedMapVariantLabel: "Standing / 5 - Neutral";
  selectedMapVariantHeader: "5 - Neutral";
  selectedMapVariantId: "grounded_attacks.standing.neutral";
};

export const noSmashGroundedAttackCanonicalOutcomeLabels = Object.freeze([
  "f_smash",
  "u_smash",
  "d_smash",
  "f_smash_up_angled",
  "f_smash_down_angled"
] as const satisfies readonly NoSmashGroundedAttackCanonicalOutcomeLabel[]);

export const noSmashGroundedAttackSourceModel = Object.freeze({
  sourceId: "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
  game: "SSBU",
  inputSource: "LEFT_STICK",
  context: {
    game: "SSBU",
    inputSource: "LEFT_STICK",
    situation: "standing_neutral_grounded_attack",
    semanticFamily: "smash_attack_outcomes",
    selectedWorkbookFamily: "Grounded Attacks",
    selectedMapVariantLabel: "Standing / 5 - Neutral",
    selectedMapVariantHeader: "5 - Neutral",
    selectedMapVariantId: "grounded_attacks.standing.neutral"
  } as const satisfies NoSmashGroundedAttackSourceContext,
  semanticLevel: "final_outcome" as const,
  includedCanonicalOutcomeLabels: noSmashGroundedAttackCanonicalOutcomeLabels,
  sourceLabelBindings: Object.freeze([
    {
      canonicalLabel: "f_smash",
      sourceLabel: "F-Smash",
      userFacingLabel: "F-Smash",
      confirmation: "confirmed_from_workbook_standing_neutral"
    },
    {
      canonicalLabel: "u_smash",
      sourceLabel: "U-Smash",
      userFacingLabel: "U-Smash",
      confirmation: "confirmed_from_workbook_standing_neutral"
    },
    {
      canonicalLabel: "d_smash",
      sourceLabel: "D-Smash",
      userFacingLabel: "D-Smash",
      confirmation: "confirmed_from_workbook_standing_neutral"
    },
    {
      canonicalLabel: "f_smash_up_angled",
      sourceLabel: "Upward S-Smash",
      userFacingLabel: "Up-angled F-Smash",
      confirmation: "confirmed_from_workbook_standing_neutral"
    },
    {
      canonicalLabel: "f_smash_down_angled",
      sourceLabel: "Downward S-Smash",
      userFacingLabel: "Down-angled F-Smash",
      confirmation: "confirmed_from_workbook_standing_neutral"
    }
  ] as const),
  excludedOutcomeFamilyNotes: Object.freeze([
    "Exclude jab.",
    "Exclude tilt attacks.",
    "Exclude non-smash grounded attacks.",
    "Exclude movement actions.",
    "Exclude defensive actions.",
    "Exclude special actions.",
    "Exclude shield roll.",
    "Exclude spotdodge.",
    "Exclude strong Side Special.",
    "Exclude generic strong-input thresholds."
  ] as const),
  distinctionNotes: Object.freeze([
    "No-smash means excluding actual smash attack outcomes for standing neutral grounded attack.",
    "No-smash is not no-strong-input and must not be reduced to threshold-only envelope logic.",
    "Workbook labels Upward S-Smash and Downward S-Smash are treated as up-angled and down-angled side-smash variants in user-facing wording."
  ] as const),
  thresholdProvenanceExplanations: Object.freeze([
    "Threshold-like notes are retained only as provenance/explanation.",
    "Workbook/source labels remain the primary semantic source for this model."
  ] as const),
  provenance: Object.freeze({
    references: Object.freeze([
      "docs/project/phase-3/P3_B29_NO_SMASH_GROUNDED_ATTACK_SOURCE_MODEL_PREP.md",
      "docs/validation/MANUAL_CHECKS_OVERLAP_VALIDATION_2026-05-11.md",
      "docs/dataset/DATASET_RESEARCH_FINDINGS_2026-05-10.md",
      "docs/project/phase-3/P3_B28_SEMANTIC_OUTCOME_PREDICATE_SOURCE_BOUNDARY_DESIGN.md"
    ] as const),
    notes: Object.freeze([
      "Workbook Standing / 5 - Neutral confirms source labels F-Smash, U-Smash, D-Smash, Upward S-Smash, and Downward S-Smash.",
      "Upward/Downward S-Smash are modeled as angled side-smash variants for canonical no-smash grouping."
    ] as const)
  }),
  validation: Object.freeze({
    currentStatus: "source_fixture_prototype_pre_output_id_alignment",
    targetStatusAfterExtraction: "validated_against_workbook_map",
    outputIdAlignmentStatus: "pending_b31",
    notes: Object.freeze([
      "This model does not claim runtime semantic predicate validation yet.",
      "Output_id alignment is intentionally deferred to B31."
    ] as const)
  }),
  diagnostics: Object.freeze([
    {
      severity: "info",
      code: "source_label_spelling_confirmed",
      message:
        "Standing / 5 - Neutral workbook label spellings are confirmed for all five smash outcomes."
    },
    {
      severity: "warning",
      code: "source_map_variant_unconfirmed",
      message:
        "Standing / 5 - Neutral source map variant is confirmed, but output_id alignment still depends on available runtime map-variant lookup surfaces."
    }
  ] as const satisfies readonly NoSmashGroundedAttackSourceDiagnostic[]),
  limitations: Object.freeze([
    "LEFT_STICK is the only active implementation source.",
    "Context is standing neutral grounded attack only; no wider gameplay-state claims are made.",
    "No output_id sets are resolved in B30."
  ] as const)
});

export function validateNoSmashGroundedAttackSourceContext(context: {
  game: string;
  inputSource: string;
  situation: string;
}): readonly NoSmashGroundedAttackSourceDiagnostic[] {
  const diagnostics: NoSmashGroundedAttackSourceDiagnostic[] = [];

  if (context.game !== noSmashGroundedAttackSourceModel.context.game) {
    diagnostics.push({
      severity: "error",
      code: "unsupported_game",
      message: `No-smash grounded attack source fixture only supports game=${noSmashGroundedAttackSourceModel.context.game}.`
    });
  }

  if (context.inputSource !== noSmashGroundedAttackSourceModel.context.inputSource) {
    diagnostics.push({
      severity: "error",
      code: "unsupported_input_source",
      message:
        "No-smash grounded attack source fixture currently supports inputSource=LEFT_STICK only."
    });
  }

  if (context.situation !== noSmashGroundedAttackSourceModel.context.situation) {
    diagnostics.push({
      severity: "error",
      code: "unsupported_situation",
      message:
        "No-smash grounded attack source fixture currently supports situation=standing_neutral_grounded_attack only."
    });
  }

  return Object.freeze(diagnostics);
}
