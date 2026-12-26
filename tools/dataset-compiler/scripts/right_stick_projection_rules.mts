import { resolveGroundedAttackStandingNeutral, resolveStandingGroundedAttackBase } from "../../../apps/web/src/realization/groundedAttackStandingNeutralResolver";
import { groundedAttackStandingNeutralResolverListingRows } from "../../../apps/web/src/realization/groundedAttackStandingNeutralRowSequence";
import {
  getSpecialActionEligibility,
  resolveSpecialActionSelection,
  type SpecialActionContext,
  type SpecialActionResult
} from "../../../packages/domain/src/specialActionSelection";
import type {
  RightStickProjectedRule,
  RightStickProjectionContext
} from "../../../packages/domain/src/rightStickParameterProjections";

export type Pair = readonly [number, number];
type Winner = { rule_id: string; label: string; base_rule_id?: string };
type Predicate = { predicate_id: string; label: string; expression: string; source_rows: number[]; matches: (pair: Pair) => boolean };
type Definition = { context: RightStickProjectionContext; sources: readonly string[] };
export type WinnerDefinition = Definition & {
  rules: readonly RightStickProjectedRule[];
  inferredAngleBand?: { origin: "INFERRED"; minimum_inclusive_rad: 0.26; maximum_inclusive_rad: 1.1345; component_exclusive_min: 24 };
  resolve: (pair: Pair) => Winner;
};
export type EligibilityDefinition = Definition & { predicates: readonly Predicate[] };

const workbookRoot = "data/source/IO Stick Maps/IO Stick Maps/";
export const groundedAttackWorkbook = workbookRoot + "Grounded Attacks/Values & Maps.xlsx";
export const movementWorkbook = workbookRoot + "Grounded Movements/Values & Maps.xlsx";
export const airborneWorkbook = workbookRoot + "Aerial Movements/Values & Maps.xlsx";
export const movementFindings = "docs/dataset/DATASET_RESEARCH_FINDINGS_2026-05-10.md";
export const neutralSources = [
  groundedAttackWorkbook,
  "apps/web/src/realization/groundedAttackStandingNeutralResolver.ts",
  "apps/web/src/realization/groundedAttackStandingNeutralRowSequence.ts",
  "apps/web/src/realization/groundedAttackStandingNeutralThresholdCatalog.ts",
  "docs/project/P3_B56_GROUNDED_ATTACK_NEUTRAL_BOUNDARY_MISMATCH_DIAGNOSIS_AND_CORRECTION.md",
  "docs/project/P3_B57_NO_SMASH_PROVENANCE_PROMOTION_FROM_EXACT_CLEAN_GROUNDED_ATTACK_VALIDATION.md"
] as const;
export const aerialApproval = "docs/research/AERIAL_ATTACK_SELECTION_FRAME_ONE_APPROVAL_2026-12-05.md";
export const aerialCompiler = "tools/dataset-compiler/dataset_compiler/aerial_attack_selection.py";
export const specialApproval = "docs/research/SPECIAL_ACTION_SELECTION_FRAME_ONE_APPROVAL_2026-11-29.md";
export const specialResolver = "data/compiled/ssbu-13.0.1-gc-left-stick/semantic_resolvers/special_action_selection.v0.json";
export const specialImplementation = "packages/domain/src/specialActionSelection.ts";

function winnerOf(rule: RightStickProjectedRule): Winner {
  return { rule_id: rule.rule_id, label: rule.label };
}

export const standingNeutral: WinnerDefinition = {
  context: {
    family: "STANDING_NEUTRAL_ATTACK",
    input_family: "ATTACK",
    state_group: "GROUNDED",
    source_state: "Standing",
    map_variant_header: "5 - Neutral"
  },
  sources: neutralSources,
  rules: groundedAttackStandingNeutralResolverListingRows.map((row) => ({
    rule_id: `grounded_attacks.standing.neutral.row_${row.row}`,
    label: row.sourceLabel,
    priority_index: row.priorityIndex,
    branch: row.predicateKey,
    source_ref: groundedAttackWorkbook + "#Standing",
    source_rows: [row.row]
  })),
  resolve([x, y]) {
    const pair = { effective_x: x, effective_y: y };
    const options = { tiltSideConeGuardEnabled: false };
    const resolved = resolveGroundedAttackStandingNeutral(pair, options);
    if (resolved.sourceLabel !== resolveGroundedAttackStandingNeutral(pair).sourceLabel) {
      throw new Error("B56 fixture correction changed a reachable D-093 pair");
    }
    const base = resolveStandingGroundedAttackBase(pair, options);
    const baseId = `grounded_attacks.standing.neutral.row_${base.row}`;
    return {
      rule_id: resolved.ruleId,
      label: resolved.sourceLabel,
      ...(resolved.refinement === null ? {} : { base_rule_id: baseId })
    };
  }
};

const movementRules = {
  deadzone: { label: "Deadzone", rows: [3, 4], matches: ([x, y]: Pair) => Math.abs(x) < 24 && Math.abs(y) < 24 },
  walk_turnaround: { label: "Walk", rows: [13, 15], matches: ([x]: Pair) => Math.abs(x) >= 24 },
  dash: { label: "Dash", rows: [16], matches: ([x]: Pair) => Math.abs(x) >= 102 },
  short_hop: { label: "Short Hop", rows: [7], matches: ([, y]: Pair) => y >= 84 },
  full_hop: { label: "Full Hop", rows: [8], matches: ([, y]: Pair) => y >= 90 },
  crouch: { label: "Crouch", rows: [10], matches: ([, y]: Pair) => y <= -80 },
  platform_drop: { label: "Platform drop", rows: [11], matches: ([, y]: Pair) => y <= -83 },
  no_action: { label: "No Action", rows: [5], matches: () => true }
} as const;

type MovementRule = keyof typeof movementRules;
const movementContexts: readonly ["GROUND" | "PLATFORM", "OFF" | "ON", readonly MovementRule[]][] = [
  ["GROUND", "OFF", ["crouch", "dash", "walk_turnaround", "deadzone", "no_action"]],
  ["PLATFORM", "OFF", ["platform_drop", "crouch", "dash", "walk_turnaround", "deadzone", "no_action"]],
  ["GROUND", "ON", ["dash", "crouch", "full_hop", "short_hop", "walk_turnaround", "deadzone", "no_action"]],
  ["PLATFORM", "ON", ["dash", "platform_drop", "crouch", "full_hop", "short_hop", "walk_turnaround", "deadzone", "no_action"]]
];

export const standingMovement: readonly WinnerDefinition[] = movementContexts.map(([surface, tapJump, priority]) => {
  // Section 19.2 applies later checks over earlier ones. Store highest priority first.
  const rules = priority.map((key, priorityIndex) => ({
    rule_id: `grounded_movements.standing.${key}`,
    label: movementRules[key].label,
    priority_index: priorityIndex,
    branch: key,
    source_ref: movementFindings + "#192-standing-map-reconstruction-results",
    source_rows: [...movementRules[key].rows]
  }));
  return {
    context: {
      family: "STANDING_MOVEMENT",
      input_family: "MOVEMENT",
      state_group: "GROUNDED",
      source_state: "Standing",
      movement_surface: surface,
      tap_jump: tapJump
    },
    sources: [movementWorkbook, movementFindings],
    rules,
    resolve(pair) {
      const index = priority.findIndex((key) => movementRules[key].matches(pair));
      const rule = rules[index];
      if (rule === undefined) throw new Error("Standing movement requires a fallback rule");
      return winnerOf(rule);
    }
  };
});

export type SpecialSource = {
  contexts: Record<SpecialActionContext, { priority: { condition: string; result: SpecialActionResult }[] }>;
};

export function specialDefinitions(source: SpecialSource): readonly WinnerDefinition[] {
  return (["STANDING", "CROUCHING", "AIRBORNE"] as const).map((situation) => {
    const priority = source.contexts[situation].priority;
    const rules = priority.map(({ result }, priorityIndex) => ({
      rule_id: `special_action_selection.frame_one.${situation.toLowerCase()}.${priorityIndex}`,
      label: result,
      priority_index: priorityIndex,
      branch: result === "DOWN_B" && situation === "CROUCHING" && priorityIndex === 1 ? "crouch_deep_down_override" : result,
      source_ref: `${specialResolver}#/contexts/${situation}/priority/${priorityIndex}`,
      source_rows: []
    }));
    return {
      context: { family: "FRAME_ONE_SPECIAL", situation, special_button: "B", input_frame: 1 },
      sources: [specialApproval, specialResolver, specialImplementation],
      rules,
      resolve([x, y]) {
        const eligible = getSpecialActionEligibility(x, y);
        const matches: Record<string, boolean> = {
          "y >= 60": eligible.upEligible,
          "abs(x) >= 102": eligible.strongSideCandidate,
          "abs(x) >= 72": eligible.sideEligible,
          "y <= -60": eligible.downEligible,
          "abs(x) >= 72 && y <= -80": eligible.sideEligible && eligible.crouchDeepDownOverride,
          otherwise: true
        };
        const index = priority.findIndex(({ condition }) => {
          if (!Object.hasOwn(matches, condition)) throw new Error(`Unknown B-special predicate ${condition}`);
          return matches[condition];
        });
        const rule = rules[index];
        if (rule === undefined || rule.label !== resolveSpecialActionSelection(situation, x, y)) {
          throw new Error(`Pinned B-special priority disagrees with the accepted ${situation} resolver`);
        }
        return winnerOf(rule);
      }
    };
  });
}

export type AerialProjection = {
  fighter: "Mario" | "Richter";
  rules: RightStickProjectedRule[];
  winners: string[];
  inferredAngleBand?: WinnerDefinition["inferredAngleBand"];
};

export function aerialDefinitions(
  evaluations: readonly AerialProjection[],
  pairs: readonly Pair[]
): readonly WinnerDefinition[] {
  return evaluations.map((evaluation) => {
    const ruleById = new Map(evaluation.rules.map((rule) => [rule.rule_id, rule]));
    const mapped = new Map(pairs.map(([x, y], i) => [`${x}:${y}`, ruleById.get(evaluation.winners[i])]));
    return {
      context: {
        family: "AERIAL_ATTACK",
        input_family: "ATTACK",
        state_group: "AIRBORNE",
        fighter: evaluation.fighter,
        air_context: "ESTABLISHED_FALL",
        free_to_act: true,
        facing: "EITHER",
        attack_button: "A",
        input_frame: 1,
        previous_frame: { stick: "CENTERED", attack_button: "UP" },
        tested_frame: { stick: "FRESH_DIRECTION", attack_button: "NEW_PRESS" }
      },
      sources: [aerialApproval, aerialCompiler],
      rules: evaluation.rules,
      ...(evaluation.inferredAngleBand === undefined ? {} : { inferredAngleBand: evaluation.inferredAngleBand }),
      resolve([x, y]) {
        const rule = mapped.get(`${x}:${y}`);
        if (rule === undefined) throw new Error("Missing accepted aerial output rule");
        return winnerOf(rule);
      }
    };
  });
}

const deadzone: Predicate = {
  predicate_id: "deadzone",
  label: "Deadzone",
  expression: "abs(x) < 24 && abs(y) < 24",
  source_rows: [3, 4],
  matches: ([x, y]) => Math.abs(x) < 24 && Math.abs(y) < 24
};
const aerialJump: Predicate = {
  predicate_id: "aerial_jump_y_at_least_84",
  label: "Aerial Jump",
  expression: "y >= 84",
  source_rows: [8],
  matches: ([, y]) => y >= 84
};
// The airborne pass-through band begins at -68 on the unrestricted maps.
// -83 is pass_stick_y for dropping through a platform from the ground.
const platform: Predicate = {
  predicate_id: "platform_fallthrough_y_at_most_neg_68",
  label: "Platform fallthrough",
  expression: "y <= -68 (inferred from airborne maps)",
  source_rows: [12],
  matches: ([, y]) => y <= -68
};
const ledge: Predicate = {
  predicate_id: "ledge_catch_cancel_y_at_most_neg_80",
  label: "Don't catch ledge",
  expression: "y <= -80",
  source_rows: [11],
  matches: ([, y]) => y <= -80
};
const fall: Predicate = {
  predicate_id: "fast_fall_eligible_y_at_most_neg_80",
  label: "Fast fall eligible",
  expression: "y <= -80 (requires a downward flick)",
  source_rows: [10],
  matches: ([, y]) => y <= -80
};

export const airborneMovement: readonly EligibilityDefinition[] = (["OFF", "ON"] as const).map((tapJump) => ({
  context: {
    family: "GENERAL_AIRBORNE_MOVEMENT",
    input_family: "MOVEMENT",
    state_group: "AIRBORNE",
    source_state: "Airborne",
    tap_jump: tapJump
  },
  sources: [airborneWorkbook],
  predicates: tapJump === "ON" ? [aerialJump, deadzone, platform, ledge, fall] : [deadzone, platform, ledge, fall]
}));
