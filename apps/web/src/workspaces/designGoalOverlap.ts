import type { RawCoord } from "@senscope/domain";
import { rawCanvasSize } from "../viewer/types";

export type GoalAlternative = {
  kept: string[];
  omitted: string[];
  count: number;
  matches: (raw: RawCoord) => boolean;
};

type RawOutput = RawCoord & { output_id: string };
type Requirement = { label: string; matches: (row: RawOutput) => boolean };

/** Inspect the same eligible raw coordinates as the finder. Only observed combinations are enumerated. */
export function explainGoalOverlap(rows: readonly RawOutput[], goals: readonly Requirement[], mirrored: boolean) {
  const cells = new Uint32Array(rawCanvasSize ** 2);
  const cell = (raw: RawCoord) => raw.raw_y * rawCanvasSize + raw.raw_x;
  const seen = new Set<number>();
  const combinations = new Map<string, { id: number; indices: number[]; count: number }>();
  let maximum = 0;
  let mirrorExcludedMatches = 0;
  let nextId = 1;
  for (const raw of rows) {
    if (mirrored && raw.raw_x === 0) {
      if (goals.length && goals.every(goal => goal.matches(raw))) mirrorExcludedMatches++;
      continue;
    }
    const indices = [];
    for (const [index, goal] of goals.entries()) {
      if (goal.matches(raw)) {
        indices.push(index);
        seen.add(index);
      }
    }
    if (!indices.length || indices.length < maximum) continue;
    if (indices.length > maximum) {
      maximum = indices.length;
      combinations.clear();
    }
    const key = indices.join(",");
    let combination = combinations.get(key);
    if (!combination) {
      combination = { id: nextId++, indices, count: 0 };
      combinations.set(key, combination);
    }
    combination.count++;
    cells[cell(raw)] = combination.id;
  }
  const alternatives: GoalAlternative[] = [...combinations.values()].sort((a, b) => b.count - a.count)
    .map(({id, indices, count}) => ({
      kept: indices.map(index => goals[index]!.label),
      omitted: goals.flatMap((goal, index) => indices.includes(index) ? [] : [goal.label]),
      count,
      matches: raw => cells[cell(raw)] === id,
    }));
  return {
    total: goals.length,
    mirrorExcludedMatches,
    maximum,
    everyPairMatches: goals.length === 3 && maximum === 2 && alternatives.length === 3,
    unavailableAlone: goals.flatMap((goal, index) => seen.has(index) ? [] : [goal.label]),
    alternatives,
  };
}
