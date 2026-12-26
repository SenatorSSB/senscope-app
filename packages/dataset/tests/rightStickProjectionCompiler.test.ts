import {verifyProjectionReference} from "../../../tools/dataset-compiler/scripts/publicEvidence.mts";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  rightStickGeometryArtifactSchema,
  rightStickOriginalRuleContextId,
  rightStickParameterProjectionsArtifactSchema,
  rightStickSettingSchema,
  type RightStickParameterProjection
} from "@senscope/domain";
import { describe, expect, it } from "vitest";
import {
  resolveGroundedAttackStandingNeutral,
  resolveStandingGroundedAttackBase
} from "../../../apps/web/src/realization/groundedAttackStandingNeutralResolver";
import { resolveSpecialActionSelection } from "../../../packages/domain/src/specialActionSelection";
import { standingMovement } from "../../../tools/dataset-compiler/scripts/right_stick_projection_rules.mts";

const repo = fileURLToPath(new URL("../../..", import.meta.url));
const asset = "ssbu-13.0.1-gc-right-stick/parameter-projections.v1.json";
const geometry = rightStickGeometryArtifactSchema.parse(readJson("data/compiled/ssbu-13.0.1-gc-right-stick/geometry.v1.json"));
const compiled = readFileSync(join(repo, "data/compiled", asset));
const artifact = rightStickParameterProjectionsArtifactSchema.parse(JSON.parse(compiled.toString("utf8")));
const oraclePath = "docs/research/RIGHT_STICK_PARAMETER_PROJECTION_CANDIDATE_2026-12-08.json";
const oracle = readJson(oraclePath);
const leftDir = "data/compiled/ssbu-13.0.1-gc-left-stick";
const specialSource = readJson(`${leftDir}/semantic_resolvers/special_action_selection.v0.json`);
const leftOutcomes = new Map<string, Record<string, string>>(readJson(`${leftDir}/resolved_outcome_lookups.left_stick.json`)
  .resolved_outcome_lookups.map((item: { map_variant_id: string; outcomes_by_output_id: Record<string, string> }) =>
    [item.map_variant_id, item.outcomes_by_output_id]));
const leftPairs = readJson(`${leftDir}/effective_outputs.left_stick.json`).effective_outputs as {
  output_id: string; effective_x: number; effective_y: number;
}[];

function readJson(path: string) {
  return JSON.parse(readFileSync(join(repo, path), "utf8"));
}

function sha256(bytes: Buffer | string) {
  return createHash("sha256").update(bytes).digest("hex");
}

type WinnerProjection = Extract<RightStickParameterProjection, { kind: "CONDITIONAL_LEFT_RULE_PREDICTION" }>;

function expectedPartitions(p: WinnerProjection) {
  const context = p.context;
  const setting = p.input_source;
  switch (context.family) {
    case "STANDING_NEUTRAL_ATTACK":
      return oracle.standing_neutral_parameter_projection[setting];
    case "STANDING_MOVEMENT":
      return oracle.standing_grounded_movement_parameter_projection[p.original_rule_context_id].projection[setting];
    case "AERIAL_ATTACK":
      return oracle.ordinary_aerial_attack_parameter_projection[context.fighter].projection[setting];
    case "FRAME_ONE_SPECIAL":
      return oracle.ordinary_frame_one_special_parameter_projection[setting][context.situation];
    case "GENERAL_AIRBORNE_MOVEMENT":
      throw new Error("Airborne movement has no approved winner");
  }
}

function expectedSpecialIndex(situation: "STANDING" | "CROUCHING" | "AIRBORNE", x: number, y: number) {
  // Read the approved symbolic resolver independently of the compiler's domain eligibility calls.
  const tests: Record<string, boolean> = {
    "y >= 60": y >= 60,
    "y <= -60": y <= -60,
    "abs(x) >= 102": Math.abs(x) >= 102,
    "abs(x) >= 72": Math.abs(x) >= 72,
    "abs(x) >= 72 && y <= -80": Math.abs(x) >= 72 && y <= -80,
    otherwise: true
  };
  return specialSource.contexts[situation].priority.findIndex((rule: { condition: string }) => tests[rule.condition]);
}


function expectedAerialRule(fighter: "Mario" | "Richter", effectiveX: number, effectiveY: number) {
  const x = Math.abs(effectiveX);
  const y = Math.abs(effectiveY);
  if (x < 48 && y < 48) return ["nair", 0] as const;
  const richter = fighter === "Richter";
  const angle = Math.atan2(y, x);
  if (richter && x > 24 && y > 24 && angle >= 0.26 && angle <= 1.1345) {
    return ["angled_fair_bair", 1] as const;
  }
  if (angle >= 0.8727) return [effectiveY > 0 ? "up_air" : "dair", richter ? 2 : 1] as const;
  return [richter ? "straight_fair_bair" : "fair_bair", richter ? 3 : 2] as const;
}

describe("D-095 compiler approval oracles", () => {
  it("pins and recomputes all 30 partitions and all 21 General Airborne predicate sets from reachable IDs", () => {
    expect(sha256(readFileSync(join(repo, oraclePath)))).toBe("585f441d914c7f2c682d802074b2368ece6973b7d4ca543b0e68008ac85cd468");
    for (const [path, digest] of Object.entries(oracle.source_sha256)) {
      // The dated replay predates the standing-angle correction. Keep its
      // source pin and verify the replacement resolver separately.
      if (path === "apps/web/src/realization/groundedAttackStandingNeutralResolver.ts") {
        expect(digest).toBe("fd06c67bce40be6a398c9ba52e72a0f71a853dbf46a8b01b3bd287fc0989bbfb");
        verifyProjectionReference(repo, path, "aacbf51f2f26e282376a9602b7f80575273ee04bd528432f652d623c445781fc");
      } else {
        verifyProjectionReference(repo, path, String(digest));
      }
    }
    const settings = rightStickSettingSchema.options;
    const ids = new Set<string>();
    let partitions = 0;
    let predicates = 0;
    for (const setting of settings) {
      const conversion = geometry.settings[setting].conversion_id;
      const table = geometry.tables[conversion];
      const outputIds = table.effective_pairs.map(([x, y]) => `${conversion}:${x}:${y}`);
      const rawCounts = new Uint32Array(outputIds.length);
      expect(table.raw_to_pair_index).toHaveLength(65536);
      for (const index of table.raw_to_pair_index) rawCounts[index]!++;
      const actual = (selected: string[]) => ({
        output_ids: selected.length,
        raw: selected.reduce((sum, id) => sum + rawCounts[outputIds.indexOf(id)]!, 0),
        sha256: sha256(selected.sort().join("\n"))
      });

      for (const p of artifact.settings[setting]) {
        expect(p.input_source).toBe(setting);
        expect(p.source_rule_input_source).toBe("LEFT_STICK");
        expect(p.right_stick_trigger_observed).toBe(false);
        expect(p.raw_override_count).toBe(0);
        expect(p.original_rule_context_id).toBe(rightStickOriginalRuleContextId(p.context));
        expect(p.projection_id).toBe(`${p.original_rule_context_id}.${setting}.v1`);
        expect(ids.has(p.projection_id)).toBe(false);
        ids.add(p.projection_id);
        for (const pin of p.rule_sources) verifyProjectionReference(repo, pin.path, pin.sha256);

        if (p.kind === "CONDITIONAL_LEFT_RULE_PREDICTION") {
          expect(Object.keys(p.winner_by_output_id)).toEqual(outputIds);
          const expected = expectedPartitions(p);
          const replayLabels = new Map<string, string>();
          const byId = new Map(p.rules.map((rule) => [rule.rule_id, rule]));
          const labels = p.prediction_partitions.map((partition) => partition.label);
          expect(new Set(labels).size).toBe(labels.length);
          for (const [index, [x, y]] of table.effective_pairs.entries()) {
            const winner = p.winner_by_output_id[outputIds[index]!]!;
            const rule = byId.get(winner.rule_id);
            if (rule?.label !== winner.label || !labels.includes(winner.label)) {
              throw new Error(`Invalid rule/partition reference at ${p.projection_id} ${x},${y}`);
            }
            if (p.context.family === "STANDING_NEUTRAL_ATTACK") {
              // Check every projected side tilt against the angular boundary
              // independently. Reconstruct the old grouping only for comparison
              // with the pre-correction replay, including its original ID hashes.
              if (winner.label.endsWith("F-Tilt")) {
                const angled = Math.abs(y) >= 24 && Math.abs(y) >= Math.abs(x) * Math.tan(0.28);
                const label = angled ? (y > 0 ? "Upward F-Tilt" : "Downward F-Tilt") : "F-Tilt";
                expect(winner.label).toBe(label);
                if (angled && Math.abs(y) < 35) replayLabels.set(outputIds[index]!, "F-Tilt");
              }
              const pair = { effective_x: x, effective_y: y };
              const withGuard = resolveGroundedAttackStandingNeutral(pair);
              const r = resolveGroundedAttackStandingNeutral(pair, { tiltSideConeGuardEnabled: false });
              const base = resolveStandingGroundedAttackBase(pair, { tiltSideConeGuardEnabled: false });
              if (withGuard.sourceLabel !== r.sourceLabel || rule.rule_id !== r.ruleId ||
                  rule.priority_index !== r.priorityIndex || rule.source_rows[0] !== r.sourceRow ||
                  winner.base_rule_id !== (r.refinement === null ? undefined : `grounded_attacks.standing.neutral.row_${base.row}`)) {
                throw new Error(`Standing Neutral accepted source provenance mismatch at ${x},${y}`);
              }
            }
            if (p.context.family === "AERIAL_ATTACK") {
              const [branch, priority] = expectedAerialRule(p.context.fighter, x, y);
              if (rule.branch !== branch || rule.priority_index !== priority ||
                  !rule.source_ref.endsWith("#accepted-effective-output-replay")) {
                throw new Error(`Aerial branch provenance mismatch at ${x},${y}`);
              }
            }
            if (p.context.family === "FRAME_ONE_SPECIAL") {
              const index = expectedSpecialIndex(p.context.situation, x, y);
              if (rule.priority_index !== index || rule.label !== specialSource.contexts[p.context.situation].priority[index].result) {
                throw new Error(`B-special priority mismatch at ${x},${y}`);
              }
            }
          }
          if (p.context.family === "AERIAL_ATTACK") {
            expect(p.inferred_angle_band?.origin).toBe(p.context.fighter === "Richter" ? "INFERRED" : undefined);
          }
          if (p.context.family === "FRAME_ONE_SPECIAL") {
            expect(p.rules.some((rule) => rule.branch === "STRONG_SIDE_B")).toBe(true);
            expect(labels).not.toContain("STRONG_SIDE_B");
          }
          expect(labels).toHaveLength(Object.keys(expected).length);
          for (const partition of p.prediction_partitions) {
            const selected = outputIds.filter((id) => p.winner_by_output_id[id]?.label === partition.label);
            const rule = p.rules.find((candidate) => candidate.label === partition.label)!;
            const key = p.context.family === "AERIAL_ATTACK" ? rule.branch : partition.label;
            const metrics = actual(selected);
            const replay = replayLabels.size === 0 ? metrics : actual(outputIds.filter((id) =>
              (replayLabels.get(id) ?? p.winner_by_output_id[id]?.label) === partition.label));
            // Keep the original workbook spelling in the historical oracle.
            expect(replay, `${p.projection_id} ${partition.label}`).toEqual(expected[key === "Platform drop" ? "Platform Drop" : key]);
            expect(selected.every((id) => p.winner_by_output_id[id]?.prediction_partition_id === partition.prediction_partition_id)).toBe(true);
            expect(partition).toMatchObject({
              output_id_count: metrics.output_ids,
              raw_coordinate_count: metrics.raw,
              output_ids_sha256: metrics.sha256
            });
            partitions++;
          }
        } else {
          expect(p.context.family).toBe("GENERAL_AIRBORNE_MOVEMENT");
          const thresholds: Record<string, (x: number, y: number) => boolean> = {
            deadzone: (x, y) => Math.max(Math.abs(x), Math.abs(y)) < 24,
            platform_fallthrough_y_at_most_neg_68: (_, y) => y <= -68,
            ledge_catch_cancel_y_at_most_neg_80: (_, y) => y <= -80,
            fast_fall_eligible_y_at_most_neg_80: (_, y) => y <= -80
          };
          const expectedIds = Object.keys(thresholds);
          thresholds.aerial_jump_y_at_least_84 = (_, y) => y >= 84;
          if (p.context.family === "GENERAL_AIRBORNE_MOVEMENT" && p.context.tap_jump === "ON") expectedIds.unshift("aerial_jump_y_at_least_84");
          expect(p.predicates.map((predicate) => predicate.predicate_id)).toEqual(expectedIds);
          expect(Object.keys(p.matching_predicates_by_output_id)).toEqual(outputIds);
          for (const value of Object.values(p.matching_predicates_by_output_id)) {
            if (value.some((id) => !expectedIds.includes(id)) || value.join() !== [...new Set(value)].sort().join()) {
              throw new Error("Unqualified, duplicate or unordered Airborne predicate");
            }
          }
          for (const predicate of p.predicates) {
            const metrics = actual(outputIds.filter((id) => p.matching_predicates_by_output_id[id]?.includes(predicate.predicate_id)));
            const eligible = thresholds[predicate.predicate_id]!;
            const expected = outputIds.filter((_, i) => {
              const [x, y] = table.effective_pairs[i]!;
              return eligible(x, y);
            });
            expect(metrics).toEqual(actual(expected));
            // Recheck the historical jump, center and shared -80 eligibility sets.
            const archived = oracle.airborne_movement_parameter_eligibility[setting];
            const prior = predicate.predicate_id.endsWith("neg_80")
              ? "fast_fall_or_ledge_catch_cancel_y_at_most_neg_80" : predicate.predicate_id;
            if (prior !== "platform_fallthrough_y_at_most_neg_68") expect(metrics).toEqual(archived[prior]);
            expect(predicate).toMatchObject({
              output_id_count: metrics.output_ids,
              raw_coordinate_count: metrics.raw,
              output_ids_sha256: metrics.sha256
            });
            predicates++;
          }
        }
      }
      expect(table.effective_pairs.some(([x, y]) => {
        const angle = Math.atan2(Math.abs(y), Math.abs(x));
        return Math.abs(x) >= 102 || (0.872665 <= angle && angle <= 0.8727);
      })).toBe(false);
    }
    expect(ids.size).toBe(36);
    expect(partitions).toBe(143);
    expect(predicates).toBe(27);
  }, 30000);

  it("preserves the published Standing left-stick outcomes and all symbolic B-special priorities", () => {
    expect(leftPairs).toHaveLength(10241);
    for (const definition of standingMovement) {
      const values = leftOutcomes.get(rightStickOriginalRuleContextId(definition.context));
      expect(values).toBeDefined();
      const differences = leftPairs.filter(({ effective_x: x, effective_y: y, output_id }) =>
        definition.resolve([x, y]).label !== values![output_id]);
      expect(differences).toEqual([]);
    }
    const neutral = leftOutcomes.get("grounded_attacks.standing.neutral")!;
    expect(leftPairs.filter((pair) => resolveGroundedAttackStandingNeutral(pair).sourceLabel !== neutral[pair.output_id])).toEqual([]);
    for (const situation of ["STANDING", "CROUCHING", "AIRBORNE"] as const) {
      const differences = leftPairs.filter(({ effective_x: x, effective_y: y }) => {
        const index = expectedSpecialIndex(situation, x, y);
        return resolveSpecialActionSelection(situation, x, y) !== specialSource.contexts[situation].priority[index].result;
      });
      expect(differences).toEqual([]);
    }
  });

  it("rebuilds the canonical and mirrored bytes twice, including reverse raw traversal", () => {
    const temporary = mkdtempSync(join(tmpdir(), "senscope-right-stick-projections-"));
    try {
      const normal = join(temporary, "normal.json");
      const mirror = join(temporary, "mirror.json");
      const reverse = join(temporary, "reverse.json");
      const run = (args: string[]) => execFileSync(join(repo, "node_modules/.bin/vite-node"), [
        "tools/dataset-compiler/scripts/build_right_stick_parameter_projections.mts", ...args
      ], { cwd: repo });
      run(["--out", normal, "--public-out", mirror]);
      run(["--out", reverse, "--reverse-raw"]);
      for (const path of [normal, mirror, reverse, join(repo, "apps/web/public/datasets", asset)]) {
        expect(readFileSync(path).equals(compiled)).toBe(true);
      }
    } finally {
      rmSync(temporary, { recursive: true, force: true });
    }
  }, 30000);
});
