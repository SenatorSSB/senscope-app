import type { DirectionKey, RawCoord } from "@senscope/domain";
import { movementExclusions } from "./gameplayGoalOptions";
import { tapJumpVariant } from "./designTapJump";
import type { DesignChoice } from "./DesignTaxonomyPicker";
import { preferredHorizontalSide } from "./designerGoals";
import { stickCenter } from "./designDirections";
import { rightNumericValue, type NumericGoalDraft } from "./NumericDesignGoal";
import { rightStickProjectionLabel, type RightStickDesignMap } from "./rightStickDesignMaps";
import type { RightStickDesignData } from "./rightStickDesignData";

export type RightStickMatchGoal = {
  choice: DesignChoice;
  displayLabel: string;
  matches: (outputId: string) => boolean;
};
export type RightStickDesignGoal = RightStickMatchGoal & {
  map: RightStickDesignMap;
  threshold?: string;
  shortcut?: boolean;
};
export type DesignerCandidate = {raw_coord: RawCoord};
export type DesignerFindResult = {
  feasible_count: number;
  candidates: readonly DesignerCandidate[];
  best_candidate?: DesignerCandidate | undefined;
};

export function rightStickGoalChoices(maps: readonly RightStickDesignMap[]): RightStickDesignGoal[] {
  return maps.flatMap(map => {
    function goal(key: string, label: string, matches: RightStickDesignGoal["matches"], threshold?: string): RightStickDesignGoal {
      const {id, label: context, path, immediate} = map.choice;
      const goalPath = immediate && path.length > 1 ? path : [...path, context];
      const displayLabel = [...goalPath.slice(1), label].join(" · ");
      return {map, matches, displayLabel, ...(threshold !== undefined && {threshold}), choice: {
        id: JSON.stringify([id, key]), label, path: goalPath, ...tapJumpVariant(id, key),
      }};
    }
    // Search shortcuts can be query terms without becoming reported outcomes.
    function shortcut(...args: Parameters<typeof goal>): RightStickDesignGoal {
      return {...goal(...args), shortcut:true};
    }
    if (map.kind === "gameplay") {
      return map.bundle.memberships.map(membership => {
        const outputIds = new Set(membership.output_ids);
        return goal(membership.outcome_key, membership.outcome_label, outputId => outputIds.has(outputId));
      });
    }
    const entry = map.entry;
    if (entry.kind === "PARAMETER_ELIGIBILITY") {
      const goals = entry.predicates.map(predicate => goal(predicate.predicate_id, predicate.label,
        outputId => entry.matching_predicates_by_output_id[outputId]?.includes(predicate.predicate_id) ?? false, predicate.expression));
      for (const [key, condition, label, description] of movementExclusions) {
        const predicate = entry.predicates.find(item => item.label === condition);
        if (!predicate) continue;
        goals.push(shortcut("exclude-" + key, label, outputId => {
          const matched = entry.matching_predicates_by_output_id[outputId];
          return !!matched && !matched.includes(predicate.predicate_id);
        }, description));
      }
      const jump = entry.predicates.find(predicate => predicate.label === "Aerial Jump" && predicate.raw_coordinate_count > 0);
      if (jump) goals.push(shortcut("exclude-jump", "No jump", outputId => {
        const matched = entry.matching_predicates_by_output_id[outputId];
        return !!matched && !matched.includes(jump.predicate_id);
      }, "Excludes the Aerial Jump threshold."));
      return goals;
    }
    const goals = [...new Set(entry.rules.map(rule => rule.label))].map(label => goal(label, rightStickProjectionLabel(entry,label),
      outputId => entry.winner_by_output_id[outputId]?.label === label));
    if (entry.context.family === "FRAME_ONE_SPECIAL") {
      goals.push(shortcut("either-side", "Side-B (either strength)", outputId => {
        const winner = entry.winner_by_output_id[outputId]?.label;
        return winner === "WEAK_SIDE_B" || winner === "STRONG_SIDE_B";
      }));
    }
    if (entry.context.family === "STANDING_MOVEMENT" && entry.context.movement_surface === "PLATFORM") {
      goals.push(shortcut("exclude-platform-drop", "No platform drop", outputId => {
        const winner = entry.winner_by_output_id[outputId]?.label;
        return winner !== undefined && winner !== "Platform drop";
      }));
    }
    if (entry.context.family === "STANDING_MOVEMENT" && entry.context.tap_jump === "ON" &&
        Object.values(entry.winner_by_output_id).some(({label}) => label === "Short Hop" || label === "Full Hop")) {
      goals.push(shortcut("exclude-jump", "No jump", outputId => {
        const winner = entry.winner_by_output_id[outputId]?.label;
        return winner !== undefined && winner !== "Short Hop" && winner !== "Full Hop";
      }));
    }
    return goals;
  });
}

export function findRightStickCoordinates(
  data: Pick<RightStickDesignData, "rawToEffective" | "outputs">,
  goals: readonly RightStickMatchGoal[],
  direction: DirectionKey,
  mirrored: boolean,
  ranking?: NumericGoalDraft,
): DesignerFindResult {
  if (!data.outputs || !data.rawToEffective || (!goals.length && !ranking)) return {feasible_count:0,candidates:[]};
  const scores = new Map(data.outputs.filter(output => goals.every(goal => goal.matches(output.outputId))).map(output => {
    const { effective_x: x, effective_y: y } = output;
    const value = ranking ? rightNumericValue(ranking, x, y) : Math.min(120, Math.hypot(x, y));
    return [output.outputId, ranking?.operation === "MINIMIZE" ? -value : value];
  }));
  const left = preferredHorizontalSide(direction) === "left";
  const matches = data.rawToEffective.filter(row => (!mirrored || row.raw_x !== 0) && scores.has(row.output_id));
  const preferred = (x: number) => left ? x < stickCenter.raw_x : x > stickCenter.raw_x;
  matches.sort((a, b) => {
    const byScore = scores.get(b.output_id)! - scores.get(a.output_id)!;
    const bySide = Number(preferred(b.raw_x)) - Number(preferred(a.raw_x));
    return (ranking ? byScore || bySide : bySide || byScore) || a.raw_x - b.raw_x || a.raw_y - b.raw_y;
  });
  const candidates = matches.slice(0,20).map(({raw_x,raw_y}) => ({raw_coord:{raw_x,raw_y}}));
  return {feasible_count: matches.length, candidates, ...(candidates[0] && {best_candidate:candidates[0]})};
}
