import { z } from "zod";
import { rightStickGeometryDatasetId } from "./rightStickGeometry.js";

export const standingCSmashGeometrySha256 =
  "990966a59eeb709a048ae641260415facdb5744d126a8672b818ef72830a9d35";
const sourceId = "ssbu_c_stick_smash_grounded_attack_standing_general_mario_facing_right_fresh_v1";
const registryId = "grounded_attacks_standing_c_stick_smash_mario_facing_right_fresh";
const workbook = "data/source/IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx";
const fixture = "data/source/IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing (C-Smash)/General.png";

export const standingCSmashContextSchema = z.object({
  game: z.literal("Super Smash Bros. Ultimate"),
  game_version: z.literal("13.0.1"),
  controller_mode: z.literal("GAMECUBE"),
  controller_transport: z.literal("GAMECUBE_ADAPTER"),
  fighter: z.literal("Mario"),
  facing: z.literal("RIGHT"),
  state: z.literal("STANDING"),
  surface: z.literal("FLAT_GROUND"),
  free_to_act: z.literal(true),
  bindings: z.literal("STANDARD"),
  input_frame: z.literal(0),
  previous_frame: z.object({
    left_stick: z.literal("CENTERED"),
    right_stick: z.literal("CENTERED")
  }).strict().readonly(),
  tested_frame: z.object({
    left_stick: z.literal("CENTERED"),
    right_stick: z.literal("FRESH_INPUT"),
    buttons: z.literal("NONE")
  }).strict().readonly()
}).strict().readonly();
export type StandingCSmashContext = z.infer<typeof standingCSmashContextSchema>;

function membershipSchema<Key extends string>(
  key: Key, label: string, color: string, idCount: number, rawCount: number, digest: string
) {
  return z.object({
    membership_id: z.literal(`${registryId}.${key}_output_ids.v1`),
    membership_kind: z.literal("output_id_set"),
    source_id: z.literal(sourceId),
    registry_id: z.literal(registryId),
    input_source: z.literal("C_STICK_SMASH"),
    context: standingCSmashContextSchema,
    outcome_key: z.literal(key),
    outcome_label: z.literal(label),
    color_rgb: z.literal(color),
    output_ids: z.array(z.string().min(1)).length(idCount).readonly(),
    output_id_count: z.literal(idCount),
    raw_coordinate_count: z.literal(rawCount),
    output_ids_sha256: z.literal(digest)
  }).strict();
}

const standingCSmashMembershipSchema = z.discriminatedUnion("outcome_key", [
  membershipSchema("up_smash", "Up Smash", "#000099", 118, 9854,
    "96b25f32d45efdbdf68a195efb030220dce672549344d947c71e3a3beadcc7f8"),
  membershipSchema("down_smash", "Down Smash", "#009900", 118, 10019,
    "44da96a0ebb9749fcf23576c16a61e955283e554412350475de202237e73bfaa"),
  membershipSchema("forward_smash", "F-Smash", "#990000", 504, 39914,
    "dc293cd21fb14c70d6034790ce649eb491c720ddae8113a8a8bcc127310749bf"),
  membershipSchema("no_attack", "No Attack", "#000000", 1, 5749,
    "f0428ddf38f1bb766c0a44e250039f4387fd7618dd4f3fea024e81d0bc867a19")
]);

export const rightStickStandingCSmashArtifactSchema = z.object({
  schema_version: z.literal(1),
  dataset_id: z.literal(rightStickGeometryDatasetId),
  geometry: z.object({
    artifact: z.literal("geometry.v1.json"),
    sha256: z.literal(standingCSmashGeometrySha256),
    conversion_id: z.literal("c_stick_smash_special"),
    capture_frame: z.literal("unspecified")
  }).strict().readonly(),
  source: z.object({
    source_id: z.literal(sourceId),
    registry_id: z.literal(registryId),
    map_variant_id: z.literal("grounded_attacks.standing.c_stick_smash.mario.facing_right.fresh_general"),
    input_source: z.literal("C_STICK_SMASH"),
    context: standingCSmashContextSchema,
    status: z.literal("promoted"),
    authority: z.literal("D-094"),
    provenance: z.object({
      owner_approval: z.literal("docs/research/STANDING_C_SMASH_GENERAL_OWNER_APPROVAL_2026-12-07.md"),
      workbook: z.literal(workbook),
      workbook_sha256: z.literal("0e658673187134150b6bccf0c57da1da6efbbbeaa9ff904c6d64db8e723601d5"),
      sheet: z.literal("Standing (C-Smash)"),
      variant: z.literal("General"),
      fixture: z.literal(fixture),
      fixture_sha256: z.literal("131778af5fce7aabb1dd072056daf235fb57dc7ad6ceb6fc9d973e1e85abe44c"),
      fixture_role: z.literal("regression_fixture"),
      prior_replay_sha256: z.literal("73dfa7bb9eef3c820c013ef8216440097178b7ad27af44aabcd9bc314acc5b6c"),
      white_center: z.object({
        raw_x: z.literal(128),
        raw_y: z.literal(128),
        role: z.literal("display_only")
      }).strict().readonly()
    }).strict().readonly(),
    validation: z.object({
      effective_pair_count: z.literal(741),
      raw_coordinate_count: z.literal(65536),
      compared_fixture_pixels: z.literal(65536),
      fixture_mismatch_count: z.literal(0),
      deterministic_by_output_id: z.literal(true),
      raw_override_count: z.literal(0)
    }).strict().readonly()
  }).strict().readonly(),
  memberships: z.array(standingCSmashMembershipSchema.readonly()).length(4).readonly()
}).strict().readonly();

export type RightStickStandingCSmashArtifact = z.infer<typeof rightStickStandingCSmashArtifactSchema>;
