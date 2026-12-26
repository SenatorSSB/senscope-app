import { z } from "zod";

export * from "./specialActionSelection.js";
export * from "./rightStickGeometry.js";
export * from "./rightStickStandingCSmash.js";
export * from "./rightStickParameterProjections.js";

export const stickInputSources = [
  "LEFT_STICK",
  "C_STICK_TILT",
  "C_STICK_SMASH",
  "C_STICK_SPECIAL_UNKNOWN",
  "C_STICK_SPECIAL"
] as const;

export const scalarMetricIds = [
  "horizontal_component_magnitude",
  "vertical_component_magnitude",
  "angle_from_horizontal_deg",
  "capped_l2_output_magnitude",
  "special_angle_from_horizontal_deg",
  "special_capped_l2_vector_magnitude"
] as const;

const rawByteSchema = z.number().int().min(0).max(255);
const nonNegativeIntegerSchema = z.number().int().min(0);
const finiteNumberSchema = z.number().finite();
const nullableFiniteNumberSchema = finiteNumberSchema.nullable();
const datasetIdSchema = z.string().min(1);
const outputIdSchema = z.string().min(1);
const rgbColorSchema = z.string().regex(/^#[A-F0-9]{6}$/);
const optionalFiniteRangeSchema = z
  .object({
    min: finiteNumberSchema.optional(),
    max: finiteNumberSchema.optional()
  })
  .superRefine((value, context) => {
    if (value.min === undefined && value.max === undefined) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "range must define at least min or max"
      });
    }

    if (
      value.min !== undefined &&
      value.max !== undefined &&
      value.min > value.max
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "range min must be less than or equal to max",
        path: ["min"]
      });
    }
  });

export const stickInputSourceSchema = z.enum(stickInputSources);
export type StickInputSource = z.infer<typeof stickInputSourceSchema>;

export const scalarMetricIdSchema = z.enum(scalarMetricIds);
export type ScalarMetricId = z.infer<typeof scalarMetricIdSchema>;

export const directionKeySchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.literal(7),
  z.literal(8),
  z.literal(9)
]);
export type DirectionKey = z.infer<typeof directionKeySchema>;

export const directionOutputKeys = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9"
] as const;

export const directionOutputKeySchema = z.enum(directionOutputKeys);
export type DirectionOutputKey = z.infer<typeof directionOutputKeySchema>;

export const rawCoordSchema = z.object({
  raw_x: rawByteSchema,
  raw_y: rawByteSchema
});
export type RawCoord = z.infer<typeof rawCoordSchema>;

export const effectiveOutputSchema = z.object({
  output_id: z.string().min(1),
  input_source: stickInputSourceSchema,
  effective_x: finiteNumberSchema,
  effective_y: finiteNumberSchema,
  angle_value: nullableFiniteNumberSchema,
  radius_value: nullableFiniteNumberSchema,
  angle_source: z.enum(["mapped", "derived", "unknown"]),
  radius_source: z.enum(["mapped", "derived", "unknown"]),
  uniqueness: z.enum(["unique", "non_unique"])
});
export type EffectiveOutput = z.infer<typeof effectiveOutputSchema>;

export const rawToEffectiveMapSchema = z.object({
  input_source: stickInputSourceSchema,
  raw_x: rawByteSchema,
  raw_y: rawByteSchema,
  output_id: z.string().min(1)
});
export type RawToEffectiveMap = z.infer<typeof rawToEffectiveMapSchema>;

export const effectiveOutputEquivalenceSchema = z
  .object({
    output_id: z.string().min(1),
    raw_sources: z.array(rawCoordSchema),
    raw_source_count: z.number().int().min(0)
  })
  .superRefine((value, context) => {
    if (value.raw_source_count !== value.raw_sources.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "raw_source_count must match raw_sources.length",
        path: ["raw_source_count"]
      });
    }
  });
export type EffectiveOutputEquivalence = z.infer<
  typeof effectiveOutputEquivalenceSchema
>;

export const derivedScalarMetricSchema = z.object({
  output_id: z.string().min(1),
  metric_id: scalarMetricIdSchema,
  value: nullableFiniteNumberSchema,
  source: z.string().min(1),
  formula_id: z.string().min(1)
});
export type DerivedScalarMetric = z.infer<typeof derivedScalarMetricSchema>;

export const magnitudeVerificationMismatchSchema = z.object({
  row_number: z.number().int().min(1),
  effective_x: z.number().int(),
  effective_y: z.number().int(),
  workbook_magnitude: finiteNumberSchema,
  computed_magnitude: finiteNumberSchema,
  difference: finiteNumberSchema
});
export type MagnitudeVerificationMismatch = z.infer<
  typeof magnitudeVerificationMismatchSchema
>;

export const magnitudeVerificationResultSchema = z.object({
  row_count: nonNegativeIntegerSchema,
  mismatch_count: nonNegativeIntegerSchema,
  tolerance: finiteNumberSchema.positive(),
  mismatches: z.array(magnitudeVerificationMismatchSchema)
});
export type MagnitudeVerificationResult = z.infer<
  typeof magnitudeVerificationResultSchema
>;

export const sourceFileSchema = z.object({
  path: z.string().min(1),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  size_bytes: nonNegativeIntegerSchema
});
export type SourceFile = z.infer<typeof sourceFileSchema>;

export const sourceInventorySchema = z
  .object({
    file_count: nonNegativeIntegerSchema,
    files: z.array(sourceFileSchema),
    root: z.string().min(1),
    total_size_bytes: nonNegativeIntegerSchema
  })
  .superRefine((value, context) => {
    if (value.file_count !== value.files.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "file_count must match files.length",
        path: ["file_count"]
      });
    }

    const computedSize = value.files.reduce(
      (total, file) => total + file.size_bytes,
      0
    );
    if (value.total_size_bytes !== computedSize) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "total_size_bytes must equal the sum of file sizes",
        path: ["total_size_bytes"]
      });
    }
  });
export type SourceInventory = z.infer<typeof sourceInventorySchema>;

export const compilerManifestSchema = z.object({
  compiler: z.string().min(1),
  compiler_version: z.string().min(1),
  dataset_id: datasetIdSchema,
  files: z.array(z.string().min(1)),
  input_source: stickInputSourceSchema,
  source: z.object({
    file_count: nonNegativeIntegerSchema,
    root: z.string().min(1),
    total_size_bytes: nonNegativeIntegerSchema
  }),
  validation: z.object({
    derived_metric_count: nonNegativeIntegerSchema,
    effective_output_count: nonNegativeIntegerSchema,
    fixture_result_count: nonNegativeIntegerSchema,
    magnitude_mismatch_count: nonNegativeIntegerSchema,
    raw_mapping_count: nonNegativeIntegerSchema,
    raw_mapping_count_expected: nonNegativeIntegerSchema
  })
});
export type CompilerManifest = z.infer<typeof compilerManifestSchema>;

export const effectiveOutputsArtifactSchema = z.object({
  dataset_id: datasetIdSchema,
  input_source: stickInputSourceSchema,
  effective_outputs: z.array(effectiveOutputSchema)
});
export type EffectiveOutputsArtifact = z.infer<
  typeof effectiveOutputsArtifactSchema
>;

export const rawToEffectiveArtifactSchema = z.object({
  dataset_id: datasetIdSchema,
  input_source: stickInputSourceSchema,
  raw_to_effective: z.array(rawToEffectiveMapSchema)
});
export type RawToEffectiveArtifact = z.infer<
  typeof rawToEffectiveArtifactSchema
>;

export const effectiveEquivalenceArtifactSchema = z.object({
  dataset_id: datasetIdSchema,
  input_source: stickInputSourceSchema,
  effective_equivalence: z.array(effectiveOutputEquivalenceSchema)
});
export type EffectiveEquivalenceArtifact = z.infer<
  typeof effectiveEquivalenceArtifactSchema
>;

export const derivedMetricsArtifactSchema = z.object({
  dataset_id: datasetIdSchema,
  input_source: stickInputSourceSchema,
  metrics: z.array(derivedScalarMetricSchema),
  workbook_magnitude_verification: magnitudeVerificationResultSchema
});
export type DerivedMetricsArtifact = z.infer<
  typeof derivedMetricsArtifactSchema
>;

export const pngOrientationSamplesSchema = z.object({
  bottom_left_pixel: rawCoordSchema,
  top_left_pixel: rawCoordSchema
});
export type PngOrientationSamples = z.infer<
  typeof pngOrientationSamplesSchema
>;

export const fixtureResultSchema = z.object({
  height: nonNegativeIntegerSchema,
  orientation_samples: pngOrientationSamplesSchema,
  path: z.string().min(1),
  status: z.enum(["passed", "failed"]),
  width: nonNegativeIntegerSchema
});
export type FixtureResult = z.infer<typeof fixtureResultSchema>;

export const fixtureResultsArtifactSchema = z.object({
  dataset_id: datasetIdSchema,
  fixture_results: z.array(fixtureResultSchema)
});
export type FixtureResultsArtifact = z.infer<
  typeof fixtureResultsArtifactSchema
>;

export const outcomeResolutionStrategySchema = z.enum([
  "RULE_COMPILED",
  "FIXTURE_EXTRACTED",
  "FIXTURE_BLOCKED_SHADOWED_PNG"
]);
export type OutcomeResolutionStrategy = z.infer<
  typeof outcomeResolutionStrategySchema
>;

export const semanticPngRoleSchema = z.enum([
  "semantic_source",
  "regression_fixture",
  "visual_artifact_shadowed",
  "unknown_png_role"
]);
export type SemanticPngRole = z.infer<typeof semanticPngRoleSchema>;

export const semanticSourceAuthoritySchema = z.enum([
  "AUTHORITATIVE_WORKBOOK",
  "PNG_FIXTURE_EXTRACTED",
  "MANUAL_TEST_EVIDENCE",
  "OWNER_APPROVED_RULE"
]);
export type SemanticSourceAuthority = z.infer<
  typeof semanticSourceAuthoritySchema
>;

export const semanticContextSchema = z
  .object({
    state_group: z.enum(["GROUNDED", "AIRBORNE", "UNIVERSAL"]).optional(),
    input_family: z
      .enum(["MOVEMENT", "ATTACK", "SPECIAL", "OTHER"])
      .optional(),
    movement_surface: z.enum(["GROUND", "PLATFORM", "TEETER"]).optional(),
    tap_jump: z.enum(["ON", "OFF", "EITHER"]).optional(),
    facing: z.enum(["LEFT", "RIGHT", "EITHER"]).optional(),
    edge_context: z.enum(["NONE", "AT_EDGE", "TEETER"]).optional(),
    dash_context: z.enum(["DASH", "DASH_TO_RUN"]).optional(),
    air_context: z.enum(["RUN_OFF_FIRST_4F"]).optional(),
    special_input_frame: z.literal(1).optional(),
    frame_window: z
      .enum(["F2_TO_F6", "F7_TO_RUN_TRANSITION_1", "RUN_TRANSITION", "F15", "F16_ONWARD"])
      .optional(),
    source_state: z.string().min(1).optional()
  })
  .strict();
export type SemanticContext = z.infer<typeof semanticContextSchema>;

export const ruleLegendEntrySchema = z.object({
  map_family_id: z.string().min(1),
  sheet_name: z.string().min(1),
  row: z.number().int().min(1),
  label: z.string().min(1),
  color_rgb: rgbColorSchema,
  raw_fill_encoding: z.string().min(1).optional()
});
export type RuleLegendEntry = z.infer<typeof ruleLegendEntrySchema>;

export const mapVariantSchema = z.object({
  map_variant_id: z.string().min(1),
  dataset_id: datasetIdSchema,
  label: z.string().min(1),
  map_family_id: z.string().min(1),
  input_source: z.literal("LEFT_STICK"),
  context: semanticContextSchema,
  workbook_path: z.string().min(1),
  sheet_name: z.string().min(1),
  column_ref: z.string().min(1).optional(),
  png_paths: z.array(z.string().min(1)),
  png_role: semanticPngRoleSchema.optional(),
  semantic_lookup_policy: z
    .enum(["allowed", "blocked_shadowed_png"])
    .optional(),
  source_authority: semanticSourceAuthoritySchema
});
export const aerialAttackContextSchema = semanticContextSchema.extend({
  game: z.literal("Super Smash Bros. Ultimate"),
  game_version: z.literal("13.0.1"),
  controller_transport: z.literal("GAMECUBE_ADAPTER"),
  input_source: z.literal("LEFT_STICK"),
  state_group: z.literal("AIRBORNE"),
  input_family: z.literal("ATTACK"),
  fighter: z.enum(["Mario", "Richter"]),
  air_context: z.literal("ESTABLISHED_FALL"),
  free_to_act: z.literal(true),
  attack_button: z.literal("A"),
  input_frame: z.literal(1),
  previous_frame: z.object({stick:z.literal("CENTERED"), attack_button:z.literal("UP")}).strict(),
  tested_frame: z.object({stick:z.literal("FRESH_DIRECTION"), attack_button:z.literal("NEW_PRESS")}).strict(),
  facing: z.literal("EITHER")
});

export const aerialAttackMapVariantSchema = mapVariantSchema.omit({workbook_path:true, sheet_name:true}).extend({
  map_family_id: z.literal("aerial_attack_selection"),
  source_authority: z.literal("OWNER_APPROVED_RULE"),
  png_paths: z.tuple([]),
  context: aerialAttackContextSchema
}).strict();
export type MapVariant = z.infer<typeof mapVariantSchema> | z.infer<typeof aerialAttackMapVariantSchema>;

export const rawOutcomeOverrideSchema = rawCoordSchema.extend({
  outcome_label: z.string().min(1),
  color_rgb: rgbColorSchema
});
export type RawOutcomeOverride = z.infer<typeof rawOutcomeOverrideSchema>;

export const resolvedOutcomeLookupSchema = z.object({
  map_variant_id: z.string().min(1),
  input_source: z.literal("LEFT_STICK"),
  strategy: outcomeResolutionStrategySchema,
  outcomes_by_output_id: z.record(outputIdSchema, z.string().min(1)),
  // A single map color can satisfy multiple independently searchable conditions.
  outcome_groups: z.record(z.string().min(1), z.array(z.string().min(1)).min(2)).optional(),
  raw_overrides: z.array(rawOutcomeOverrideSchema).optional()
});
export type ResolvedOutcomeLookup = z.infer<
  typeof resolvedOutcomeLookupSchema
>;

export const semanticFixtureResultSchema = z.object({
  map_variant_id: z.string().min(1),
  png_path: z.string().min(1),
  strategy: outcomeResolutionStrategySchema,
  compared_pixels: z.literal(65_536),
  mismatched_pixels: nonNegativeIntegerSchema,
  deterministic_by_output_id: z.boolean(),
  raw_override_count: nonNegativeIntegerSchema,
  png_role: semanticPngRoleSchema.optional(),
  semantic_extraction_allowed: z.boolean().optional(),
  notes: z.array(z.string().min(1)).optional()
});
export type SemanticFixtureResult = z.infer<
  typeof semanticFixtureResultSchema
>;

export const ruleLegendsArtifactSchema = z.object({
  dataset_id: datasetIdSchema,
  rule_legends: z.array(ruleLegendEntrySchema)
});
export type RuleLegendsArtifact = z.infer<typeof ruleLegendsArtifactSchema>;

export const mapVariantsArtifactSchema = z.object({
  dataset_id: datasetIdSchema,
  input_source: z.literal("LEFT_STICK"),
  map_variants: z.array(mapVariantSchema)
});
export type MapVariantsArtifact = z.infer<typeof mapVariantsArtifactSchema>;

export const resolvedOutcomeLookupsArtifactSchema = z.object({
  dataset_id: datasetIdSchema,
  input_source: z.literal("LEFT_STICK"),
  resolved_outcome_lookups: z.array(resolvedOutcomeLookupSchema)
});
export type ResolvedOutcomeLookupsArtifact = z.infer<
  typeof resolvedOutcomeLookupsArtifactSchema
>;

export const semanticFixtureResultsArtifactSchema = z.object({
  dataset_id: datasetIdSchema,
  semantic_fixture_results: z.array(semanticFixtureResultSchema)
});
export type SemanticFixtureResultsArtifact = z.infer<
  typeof semanticFixtureResultsArtifactSchema
>;

export const semanticSourceAuthorityKindSchema = z.enum([
  "rule_compiled_semantic_lookup",
  "threshold_catalog_predicate",
  "manual_evidence_only",
  "blocked_unknown_source"
]);
export type SemanticSourceAuthorityKind = z.infer<
  typeof semanticSourceAuthorityKindSchema
>;

export const semanticSourceValidationStatusSchema = z.enum([
  "exact_clean_fixture_match",
  "owner_approved_rule_replay",
  "conservative_threshold_model",
  "not_validated_semantic_outcome",
  "blocked_unknown_source"
]);
export type SemanticSourceValidationStatus = z.infer<
  typeof semanticSourceValidationStatusSchema
>;

export const semanticSourceAuthoritySchemaV2 = z.enum([
  "workbook_rules_and_labels",
  "owner_approved_rule",
  "params_threshold_catalog",
  "manual_evidence",
  "unknown"
]);
export type SemanticSourceAuthorityV2 = z.infer<
  typeof semanticSourceAuthoritySchemaV2
>;

export const semanticValidationCountsSchema = z.object({
  inspected_output_id_count: nonNegativeIntegerSchema,
  matched_output_id_count: nonNegativeIntegerSchema,
  mismatched_output_id_count: nonNegativeIntegerSchema,
  deterministic_by_output_id: z.boolean(),
  raw_override_count: nonNegativeIntegerSchema
});
export type SemanticValidationCounts = z.infer<
  typeof semanticValidationCountsSchema
>;

export const semanticSourceRawOverrideSummarySchema = z.object({
  raw_center_override: z.object({
    raw_x: rawByteSchema,
    raw_y: rawByteSchema,
    effective_x: finiteNumberSchema,
    effective_y: finiteNumberSchema,
    override_source_label: z.string().min(1),
    output_equivalence_majority_source_label: z.string().min(1),
    note: z.string().min(1)
  })
});
export type SemanticSourceRawOverrideSummary = z.infer<
  typeof semanticSourceRawOverrideSummarySchema
>;

export const semanticSourceKindSchema = z.enum([
  "validated_semantic_exclusion",
  "validated_resolved_outcome_membership"
]);
export type SemanticSourceKind = z.infer<typeof semanticSourceKindSchema>;

const compiledWorkbookSemanticSourceSchema = z.object({
  source_id: z.string().min(1),
  registry_id: z.string().min(1),
  source_kind: semanticSourceKindSchema,
  requirement_label: z.string().min(1),
  input_source: z.literal("LEFT_STICK"),
  scope: z.string().min(1),
  context: z.string().min(1),
  tap_jump: z.enum(["ON", "OFF", "EITHER"]).optional(),
  edge_context: z.enum(["NONE", "AT_EDGE", "TEETER"]).optional(),
  dash_context: z.enum(["DASH", "DASH_TO_RUN"]).optional(),
  air_context: z.enum(["RUN_OFF_FIRST_4F"]).optional(),
  frame_window: z
    .enum(["F2_TO_F6", "F7_TO_RUN_TRANSITION_1", "RUN_TRANSITION", "F15", "F16_ONWARD"])
    .optional(),
  authority_kind: semanticSourceAuthorityKindSchema,
  validation_status: semanticSourceValidationStatusSchema.exclude(["owner_approved_rule_replay"]),
  source_authority: semanticSourceAuthoritySchemaV2.exclude(["owner_approved_rule"]),
  source_label_authority: z.enum(["workbook_labels", "unknown"]),
  source_workbook: z.string().min(1),
  source_sheet: z.string().min(1),
  source_variant: z.string().min(1),
  map_variant_id: z.string().min(1),
  map_variant_label: z.string().min(1),
  map_variant_header: z.string().min(1),
  validation_fixture_path: z.string().min(1),
  limitations: z.array(z.string().min(1)),
  validation_counts: semanticValidationCountsSchema,
  raw_override_summary: semanticSourceRawOverrideSummarySchema
});

const frameOneSpecialRuleProvenanceSchema = z.object({
  input_frame: z.literal(1),
  owner_decision_path: z.string().min(1),
  resolver_path: z.string().min(1),
  resolver_sha256: z.string().regex(/^[a-f0-9]{64}$/),
  generated_raw_count: z.literal(65_536),
  generated_output_id_count: z.literal(10_241),
  direct_manual_output_id_count: nonNegativeIntegerSchema,
  additional_mirrored_output_id_count: nonNegativeIntegerSchema
});
export type FrameOneSpecialRuleProvenance = z.infer<typeof frameOneSpecialRuleProvenanceSchema>;

const compiledFrameOneSpecialSourceSchema = compiledWorkbookSemanticSourceSchema
  .omit({ raw_override_summary: true, validation_fixture_path: true })
  .extend({
    source_kind: z.literal("validated_resolved_outcome_membership"),
    authority_kind: z.literal("rule_compiled_semantic_lookup"),
    validation_status: z.literal("owner_approved_rule_replay"),
    source_authority: z.literal("owner_approved_rule"),
    source_label_authority: z.literal("owner_approved_rule"),
    validation_counts: semanticValidationCountsSchema.extend({
      deterministic_by_output_id: z.literal(true),
      raw_override_count: z.literal(0),
      mismatched_output_id_count: z.literal(0)
    }),
    rule_provenance: frameOneSpecialRuleProvenanceSchema
  });

export const compiledSemanticSourceSchema = z.union([
  compiledWorkbookSemanticSourceSchema,
  compiledFrameOneSpecialSourceSchema
]);
export type CompiledSemanticSource = z.infer<typeof compiledSemanticSourceSchema>;

export const semanticSourcesArtifactSchema = z.object({
  dataset_id: datasetIdSchema,
  input_source: z.literal("LEFT_STICK"),
  semantic_sources: z.array(compiledSemanticSourceSchema)
});
export type SemanticSourcesArtifact = z.infer<typeof semanticSourcesArtifactSchema>;

export const semanticMembershipKindSchema = z.literal("output_id_set");
export type SemanticMembershipKind = z.infer<typeof semanticMembershipKindSchema>;

export const semanticMembershipSourceArtifactSchema = z.object({
  artifact: z.literal("semantic_sources.left_stick.json"),
  source_id: z.string().min(1),
  registry_id: z.string().min(1)
});
export type SemanticMembershipSourceArtifact = z.infer<
  typeof semanticMembershipSourceArtifactSchema
>;

export const compiledSemanticMembershipSchema = z
  .object({
    membership_id: z.string().min(1),
    source_id: z.string().min(1),
    registry_id: z.string().min(1),
    input_source: z.literal("LEFT_STICK"),
    membership_kind: semanticMembershipKindSchema,
    membership_version: z.string().min(1),
    source_outcome_label: z.string().min(1).optional(),
    output_ids: z.array(outputIdSchema),
    output_id_count: nonNegativeIntegerSchema,
    output_ids_sha256: z.string().regex(/^[a-f0-9]{64}$/),
    source_artifact: semanticMembershipSourceArtifactSchema,
    validation_counts: semanticValidationCountsSchema
  })
  .superRefine((value, context) => {
    if (value.output_id_count !== value.output_ids.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "output_id_count must match output_ids.length",
        path: ["output_id_count"]
      });
    }

    if (new Set(value.output_ids).size !== value.output_ids.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "output_ids must be unique",
        path: ["output_ids"]
      });
    }

    if (value.source_id !== value.source_artifact.source_id) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "source_id must match source_artifact.source_id",
        path: ["source_id"]
      });
    }

    if (value.registry_id !== value.source_artifact.registry_id) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "registry_id must match source_artifact.registry_id",
        path: ["registry_id"]
      });
    }
  });
export type CompiledSemanticMembership = z.infer<
  typeof compiledSemanticMembershipSchema
>;

export const semanticMembershipsArtifactSchema = z.object({
  dataset_id: datasetIdSchema,
  input_source: z.literal("LEFT_STICK"),
  artifact_version: z.string().min(1),
  semantic_memberships: z.array(compiledSemanticMembershipSchema)
});
export type SemanticMembershipsArtifact = z.infer<
  typeof semanticMembershipsArtifactSchema
>;

export const semanticSourceCandidateStatusSchema = z.literal("unreviewed");
export type SemanticSourceCandidateStatus = z.infer<
  typeof semanticSourceCandidateStatusSchema
>;

export const semanticSourceCandidatePromotionStatusSchema = z.enum([
  "not_promoted",
  "currently_promoted_reference"
]);
export type SemanticSourceCandidatePromotionStatus = z.infer<
  typeof semanticSourceCandidatePromotionStatusSchema
>;

export const semanticSourceCandidateFixtureResultSummarySchema = z.object({
  compared_pixels: nonNegativeIntegerSchema,
  mismatched_pixels: nonNegativeIntegerSchema,
  deterministic_by_output_id: z.boolean(),
  raw_override_count: nonNegativeIntegerSchema,
  semantic_extraction_allowed: z.boolean(),
  strategy: outcomeResolutionStrategySchema
});
export type SemanticSourceCandidateFixtureResultSummary = z.infer<
  typeof semanticSourceCandidateFixtureResultSummarySchema
>;

export const semanticSourceCandidatePromotedSourceReferenceSchema = z.object({
  source_id: z.string().min(1),
  registry_id: z.string().min(1),
  membership_id: z.string().min(1).optional()
});
export type SemanticSourceCandidatePromotedSourceReference = z.infer<
  typeof semanticSourceCandidatePromotedSourceReferenceSchema
>;

export const compiledSemanticSourceCandidateSchema = z
  .object({
    candidate_id: z.string().min(1),
    candidate_status: semanticSourceCandidateStatusSchema,
    promotion_status: semanticSourceCandidatePromotionStatusSchema,
    map_variant_id: z.string().min(1),
    map_family_id: z.string().min(1),
    map_variant_label: z.string().min(1),
    input_source: z.literal("LEFT_STICK"),
    context: semanticContextSchema,
    source_authority_observed: semanticSourceAuthoritySchema,
    png_role: semanticPngRoleSchema.optional(),
    semantic_lookup_policy: z
      .enum(["allowed", "blocked_shadowed_png"])
      .optional(),
    fixture_result_summary:
      semanticSourceCandidateFixtureResultSummarySchema.optional(),
    resolved_lookup_available: z.boolean(),
    notes: z.array(z.string().min(1)),
    promoted_source_reference:
      semanticSourceCandidatePromotedSourceReferenceSchema.optional()
  })
  .superRefine((value, context) => {
    if (
      value.promotion_status === "not_promoted" &&
      value.promoted_source_reference !== undefined
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "unpromoted candidates must not expose promoted source references",
        path: ["promoted_source_reference"]
      });
    }

    if (
      value.promotion_status === "currently_promoted_reference" &&
      value.promoted_source_reference === undefined
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "currently promoted candidate references must include promoted_source_reference",
        path: ["promoted_source_reference"]
      });
    }
  });
export type CompiledSemanticSourceCandidate = z.infer<
  typeof compiledSemanticSourceCandidateSchema
>;

export const semanticSourceCandidatesArtifactSchema = z
  .object({
    dataset_id: datasetIdSchema,
    input_source: z.literal("LEFT_STICK"),
    artifact_version: z.string().min(1),
    semantic_source_candidates: z.array(compiledSemanticSourceCandidateSchema)
  })
  .superRefine((value, context) => {
    const seenCandidateIds = new Set<string>();

    for (const [index, candidate] of value.semantic_source_candidates.entries()) {
      if (seenCandidateIds.has(candidate.candidate_id)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: `candidate_id must be unique: ${candidate.candidate_id}`,
          path: ["semantic_source_candidates", index, "candidate_id"]
        });
      }

      seenCandidateIds.add(candidate.candidate_id);
    }
  });
export type SemanticSourceCandidatesArtifact = z.infer<
  typeof semanticSourceCandidatesArtifactSchema
>;

export const semanticArtifactAuditInvariantResultSchema = z.object({
  check_id: z.string().min(1),
  message: z.string().min(1),
  status: z.string().min(1)
});
export type SemanticArtifactAuditInvariantResult = z.infer<
  typeof semanticArtifactAuditInvariantResultSchema
>;

export const semanticArtifactAuditNoSmashBaselineSchema = z.object({
  membership_id: z.string().min(1),
  output_id_count: nonNegativeIntegerSchema,
  registry_id: z.string().min(1),
  source_id: z.string().min(1),
  validation_counts: semanticValidationCountsSchema
});
export type SemanticArtifactAuditNoSmashBaseline = z.infer<
  typeof semanticArtifactAuditNoSmashBaselineSchema
>;

export const semanticArtifactAuditArtifactPresenceSchema = z.object({
  map_variants: z.boolean(),
  resolved_outcome_lookups: z.boolean(),
  semantic_fixture_results: z.boolean(),
  semantic_memberships: z.boolean(),
  semantic_source_candidates: z.boolean(),
  semantic_sources: z.boolean()
});
export type SemanticArtifactAuditArtifactPresence = z.infer<
  typeof semanticArtifactAuditArtifactPresenceSchema
>;

export const semanticArtifactAuditSchema = z.object({
  artifact_presence: semanticArtifactAuditArtifactPresenceSchema,
  artifact_version: z.string().min(1),
  candidate_count: nonNegativeIntegerSchema,
  candidate_status_counts: z.record(z.string().min(1), nonNegativeIntegerSchema),
  dataset_id: datasetIdSchema,
  input_source: z.literal("LEFT_STICK"),
  invariant_results: z.array(semanticArtifactAuditInvariantResultSchema),
  no_smash_baseline: semanticArtifactAuditNoSmashBaselineSchema,
  notes: z.array(z.string().min(1)),
  promoted_membership_ids_sha256: z.string().regex(/^[a-f0-9]{64}$/),
  promoted_semantic_membership_count: nonNegativeIntegerSchema,
  promoted_semantic_source_count: nonNegativeIntegerSchema,
  promoted_source_keys: z.array(
    z.object({
      registry_id: z.string().min(1),
      source_id: z.string().min(1)
    })
  ),
  promoted_source_keys_sha256: z.string().regex(/^[a-f0-9]{64}$/),
  promotion_status_counts: z.record(z.string().min(1), nonNegativeIntegerSchema)
});
export type SemanticArtifactAudit = z.infer<typeof semanticArtifactAuditSchema>;

export const semanticValidationResultsArtifactSchema = z.object({
  dataset_id: datasetIdSchema,
  input_source: z.literal("LEFT_STICK"),
  semantic_validation_results: z.array(z.never())
});
export type SemanticValidationResultsArtifact = z.infer<
  typeof semanticValidationResultsArtifactSchema
>;

export const modifierDirectionalMapSchema = z.object({
  modifier_id: z.string().min(1),
  label: z.string().min(1),
  outputs_by_direction: z
    .object({
      "1": rawCoordSchema.optional(),
      "2": rawCoordSchema.optional(),
      "3": rawCoordSchema.optional(),
      "4": rawCoordSchema.optional(),
      "5": rawCoordSchema.optional(),
      "6": rawCoordSchema.optional(),
      "7": rawCoordSchema.optional(),
      "8": rawCoordSchema.optional(),
      "9": rawCoordSchema.optional()
    })
    .strict(),
  symmetry_mode: z.enum(["NONE", "MIRROR_HORIZONTAL"]),
  notes: z.array(z.string().min(1)).optional()
});
export type ModifierDirectionalMap = z.infer<
  typeof modifierDirectionalMapSchema
>;

export const profileSchema = z
  .object({
    profile_id: z.string().min(1),
    profile_format_version: z.number().int().min(1),
    controller_family: z.string().min(1),
    dataset_id: datasetIdSchema,
    modifiers: z.array(modifierDirectionalMapSchema),
    notes: z.array(z.string().min(1)).optional()
  })
  .superRefine((value, context) => {
    const seenModifierIds = new Set<string>();

    for (const [index, modifier] of value.modifiers.entries()) {
      if (seenModifierIds.has(modifier.modifier_id)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: `modifier_id must be unique: ${modifier.modifier_id}`,
          path: ["modifiers", index, "modifier_id"]
        });
      }

      seenModifierIds.add(modifier.modifier_id);
    }
  });
export type Profile = z.infer<typeof profileSchema>;

export const singleSlotHardConstraintSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("raw_coord"),
    constraint_id: z.string().min(1),
    label: z.string().min(1).optional(),
    raw_coord: rawCoordSchema
  }),
  z.object({
    kind: z.literal("raw_range"),
    constraint_id: z.string().min(1),
    label: z.string().min(1).optional(),
    axis: z.enum(["raw_x", "raw_y"]),
    range: optionalFiniteRangeSchema
  }),
  z.object({
    kind: z.literal("effective_range"),
    constraint_id: z.string().min(1),
    label: z.string().min(1).optional(),
    field: z.enum(["effective_x", "effective_y", "angle_value", "radius_value"]),
    range: optionalFiniteRangeSchema
  }),
  z.object({
    kind: z.literal("scalar_metric_range"),
    constraint_id: z.string().min(1),
    label: z.string().min(1).optional(),
    metric_id: scalarMetricIdSchema,
    range: optionalFiniteRangeSchema
  }),
  z.object({
    kind: z.literal("resolved_outcome"),
    constraint_id: z.string().min(1),
    label: z.string().min(1).optional(),
    map_variant_id: z.string().min(1),
    outcome_label: z.string().min(1),
    operator: z.enum(["EQUALS", "NOT_EQUALS"])
  })
]);
export type SingleSlotHardConstraint = z.infer<
  typeof singleSlotHardConstraintSchema
>;

export const singleSlotNumericSourceSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("effective_field"),
    field: z.enum(["effective_x", "effective_y", "angle_value", "radius_value"])
  }),
  z.object({
    kind: z.literal("scalar_metric"),
    metric_id: scalarMetricIdSchema
  })
]);
export type SingleSlotNumericSource = z.infer<
  typeof singleSlotNumericSourceSchema
>;

export const singleSlotSoftObjectiveSchema = z.discriminatedUnion("goal", [
  z.object({
    goal: z.literal("MAXIMIZE"),
    objective_id: z.string().min(1),
    label: z.string().min(1).optional(),
    source: singleSlotNumericSourceSchema,
    weight: finiteNumberSchema.positive()
  }),
  z.object({
    goal: z.literal("MINIMIZE"),
    objective_id: z.string().min(1),
    label: z.string().min(1).optional(),
    source: singleSlotNumericSourceSchema,
    weight: finiteNumberSchema.positive()
  }),
  z.object({
    goal: z.literal("TARGET"),
    objective_id: z.string().min(1),
    label: z.string().min(1).optional(),
    source: singleSlotNumericSourceSchema,
    target_value: finiteNumberSchema,
    weight: finiteNumberSchema.positive()
  })
]);
export type SingleSlotSoftObjective = z.infer<
  typeof singleSlotSoftObjectiveSchema
>;

export const singleSlotQuerySchema = z
  .object({
    query_id: z.string().min(1),
    dataset_id: datasetIdSchema,
    controller_family: z.string().min(1),
    input_source: z.literal("LEFT_STICK"),
    target_modifier_id: z.string().min(1).optional(),
    target_direction_key: directionKeySchema,
    hard_constraints: z.array(singleSlotHardConstraintSchema),
    soft_objectives: z.array(singleSlotSoftObjectiveSchema),
    search_space: z.enum(["ALL_RAW_COORDS", "CANDIDATE_SUBSET"]),
    candidate_subset: z.array(rawCoordSchema).optional()
  })
  .superRefine((value, context) => {
    if (
      value.search_space === "CANDIDATE_SUBSET" &&
      value.candidate_subset === undefined
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "candidate_subset is required for CANDIDATE_SUBSET",
        path: ["candidate_subset"]
      });
    }
  });
export type SingleSlotQuery = z.infer<typeof singleSlotQuerySchema>;

export const singleSlotConstraintResultSchema = z.object({
  constraint_id: z.string().min(1),
  kind: z.enum([
    "raw_coord",
    "raw_range",
    "effective_range",
    "scalar_metric_range",
    "resolved_outcome"
  ]),
  satisfied: z.boolean(),
  value: z.unknown().optional(),
  note: z.string().min(1).optional()
});
export type SingleSlotConstraintResult = z.infer<
  typeof singleSlotConstraintResultSchema
>;

export const singleSlotObjectiveResultSchema = z.object({
  objective_id: z.string().min(1),
  goal: z.enum(["MAXIMIZE", "MINIMIZE", "TARGET"]),
  value: nullableFiniteNumberSchema.optional(),
  score: finiteNumberSchema,
  weight: finiteNumberSchema.positive(),
  note: z.string().min(1).optional()
});
export type SingleSlotObjectiveResult = z.infer<
  typeof singleSlotObjectiveResultSchema
>;

export const singleSlotCandidateSchema = z.object({
  raw_coord: rawCoordSchema,
  output_id: z.string().min(1).optional(),
  feasible: z.boolean(),
  hard_constraint_results: z.array(singleSlotConstraintResultSchema),
  objective_results: z.array(singleSlotObjectiveResultSchema),
  total_score: finiteNumberSchema,
  notes: z.array(z.string().min(1))
});
export type SingleSlotCandidate = z.infer<typeof singleSlotCandidateSchema>;

export const singleSlotResultSchema = z.object({
  query_id: z.string().min(1),
  dataset_id: datasetIdSchema,
  input_source: z.literal("LEFT_STICK"),
  target_direction_key: directionKeySchema,
  candidates_evaluated: nonNegativeIntegerSchema,
  feasible_count: nonNegativeIntegerSchema,
  candidates: z.array(singleSlotCandidateSchema),
  best_candidate: singleSlotCandidateSchema.optional(),
  explanation: z.object({
    hard_constraints_applied: z.array(z.string().min(1)),
    soft_objectives_applied: z.array(z.string().min(1)),
    notes: z.array(z.string().min(1))
  })
});
export type SingleSlotResult = z.infer<typeof singleSlotResultSchema>;
