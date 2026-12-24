import { z } from "zod";
import { rightStickGeometryDatasetId, rightStickSettingSchema } from "./rightStickGeometry.js";

export const rightStickParameterProjectionSchemaId = "senscope.right_stick.parameter_projections.v1";
export const rightStickProjectionGeometrySha256 = "990966a59eeb709a048ae641260415facdb5744d126a8672b818ef72830a9d35";

// Keep the opt-in schemas out of the default bundle when these exports are unused.
const projectionSchemas = /* @__PURE__ */ createProjectionSchemas();
export const {
  rightStickProjectionContextSchema,
  rightStickProjectedRuleSchema,
  rightStickParameterProjectionsArtifactSchema
} = projectionSchemas;

export type RightStickProjectionContext = z.infer<typeof rightStickProjectionContextSchema>;
export type RightStickProjectedRule = z.infer<typeof rightStickProjectedRuleSchema>;
export type RightStickParameterProjectionsArtifact = z.infer<typeof rightStickParameterProjectionsArtifactSchema>;
export type RightStickParameterProjection = z.infer<typeof projectionSchemas.entrySchema>;

export function rightStickOriginalRuleContextId(context: RightStickProjectionContext): string {
  switch (context.family) {
    case "STANDING_NEUTRAL_ATTACK":
      return "grounded_attacks.standing.neutral";
    case "STANDING_MOVEMENT":
      return `grounded_movements.standing.${context.movement_surface.toLowerCase()}.tap_jump_${context.tap_jump.toLowerCase()}`;
    case "AERIAL_ATTACK":
      return `aerial_attack_selection.${context.fighter.toLowerCase()}.established_fall_frame_one`;
    case "FRAME_ONE_SPECIAL":
      return `special_action_selection.frame_one.${context.situation.toLowerCase()}`;
    case "GENERAL_AIRBORNE_MOVEMENT":
      return `aerial_movements.general.tap_jump_${context.tap_jump.toLowerCase()}`;
  }
}

function createProjectionSchemas() {
  const tapJump = z.enum(["OFF", "ON"]);
  const rightStickProjectionContextSchema = z.discriminatedUnion("family", [
    z.object({
      family: z.literal("STANDING_NEUTRAL_ATTACK"),
      input_family: z.literal("ATTACK"),
      state_group: z.literal("GROUNDED"),
      source_state: z.literal("Standing"),
      map_variant_header: z.literal("5 - Neutral")
    }).strict(),
    z.object({
      family: z.literal("STANDING_MOVEMENT"),
      input_family: z.literal("MOVEMENT"),
      state_group: z.literal("GROUNDED"),
      source_state: z.literal("Standing"),
      movement_surface: z.enum(["GROUND", "PLATFORM"]),
      tap_jump: tapJump
    }).strict(),
    z.object({
      family: z.literal("AERIAL_ATTACK"),
      input_family: z.literal("ATTACK"),
      state_group: z.literal("AIRBORNE"),
      fighter: z.enum(["Mario", "Richter"]),
      air_context: z.literal("ESTABLISHED_FALL"),
      free_to_act: z.literal(true),
      facing: z.literal("EITHER"),
      attack_button: z.literal("A"),
      input_frame: z.literal(1),
      previous_frame: z.object({
        stick: z.literal("CENTERED"),
        attack_button: z.literal("UP")
      }).strict().readonly(),
      tested_frame: z.object({
        stick: z.literal("FRESH_DIRECTION"),
        attack_button: z.literal("NEW_PRESS")
      }).strict().readonly()
    }).strict(),
    z.object({
      family: z.literal("FRAME_ONE_SPECIAL"),
      situation: z.enum(["STANDING", "CROUCHING", "AIRBORNE"]),
      special_button: z.literal("B"),
      input_frame: z.literal(1)
    }).strict(),
    z.object({
      family: z.literal("GENERAL_AIRBORNE_MOVEMENT"),
      input_family: z.literal("MOVEMENT"),
      state_group: z.literal("AIRBORNE"),
      source_state: z.literal("Airborne"),
      tap_jump: tapJump
    }).strict()
  ]).readonly();

  const identifier = z.string().regex(/^[A-Za-z0-9._-]+$/);
  const outputId = z.string().regex(/^(c_stick_tilt|c_stick_smash_special):-?\d+:-?\d+$/);
  const digest = z.string().regex(/^[0-9a-f]{64}$/);
  const nonnegativeInt = z.number().int().nonnegative();

  const rightStickProjectedRuleSchema = z.object({
    rule_id: identifier,
    label: z.string().min(1),
    priority_index: nonnegativeInt,
    branch: identifier,
    source_ref: z.string().min(1),
    source_rows: z.array(z.number().int().positive()).readonly()
  }).strict().readonly();

  const winnerSchema = z.object({
    rule_id: identifier,
    label: z.string().min(1),
    prediction_partition_id: identifier,
    base_rule_id: identifier.optional()
  }).strict().readonly();

  const setMetadata = {
    output_id_count: nonnegativeInt,
    raw_coordinate_count: nonnegativeInt,
    output_ids_sha256: digest
  };

  const common = {
    projection_id: identifier,
    original_rule_context_id: identifier,
    input_source: rightStickSettingSchema,
    source_rule_input_source: z.literal("LEFT_STICK"),
    context: rightStickProjectionContextSchema,
    rule_sources: z.array(z.object({
      path: z.string().min(1),
      sha256: digest
    }).strict().readonly()).min(1).readonly(),
    raw_override_count: z.literal(0),
    right_stick_trigger_observed: z.literal(false)
  };

  const entrySchema = z.discriminatedUnion("kind", [
    z.object({
      ...common,
      kind: z.literal("CONDITIONAL_LEFT_RULE_PREDICTION"),
      rules: z.array(rightStickProjectedRuleSchema).min(1).readonly(),
      inferred_angle_band: z.object({
        origin: z.literal("INFERRED"),
        minimum_inclusive_rad: z.literal(0.2600),
        maximum_inclusive_rad: z.literal(1.1345),
        component_exclusive_min: z.literal(24)
      }).strict().readonly().optional(),
      winner_by_output_id: z.record(outputId, winnerSchema).readonly(),
      prediction_partitions: z.array(z.object({
        prediction_partition_id: identifier,
        label: z.string().min(1),
        ...setMetadata
      }).strict().readonly()).min(1).readonly()
    }).strict(),
    z.object({
      ...common,
      kind: z.literal("PARAMETER_ELIGIBILITY"),
      matching_predicates_by_output_id: z.record(outputId, z.array(identifier).readonly()).readonly(),
      predicates: z.array(z.object({
        predicate_id: identifier,
        label: z.string().min(1),
        expression: z.string().min(1),
        source_rows: z.array(z.number().int().positive()).min(1).readonly(),
        ...setMetadata
      }).strict().readonly()).min(1).readonly()
    }).strict()
  ]).readonly();

  const rightStickParameterProjectionsArtifactSchema = z.object({
    schema: z.literal(rightStickParameterProjectionSchemaId),
    dataset_id: z.literal(rightStickGeometryDatasetId),
    geometry_sha256: z.literal(rightStickProjectionGeometrySha256),
    game: z.literal("Super Smash Bros. Ultimate"),
    game_version: z.literal("13.0.1"),
    controller_transport: z.literal("GAMECUBE_ADAPTER"),
    authority: z.literal("D-095"),
    settings: z.object({
      C_STICK_TILT: z.array(entrySchema).length(12).readonly(),
      C_STICK_SMASH: z.array(entrySchema).length(12).readonly(),
      C_STICK_SPECIAL: z.array(entrySchema).length(12).readonly()
    }).strict().readonly()
  }).strict().readonly();

  return { rightStickProjectionContextSchema, rightStickProjectedRuleSchema, rightStickParameterProjectionsArtifactSchema, entrySchema };
}
