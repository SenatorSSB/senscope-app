import { describe, expect, it } from "vitest";
import { explainGoalOverlap } from "./designGoalOverlap";

const rows = ["AB", "BC", "AC", "AB"].map((id, raw_x) => ({raw_x, raw_y: 120, output_id: id}));
const goals = [..."ABC"].map(label => ({label, matches: (row: typeof rows[number]) => row.output_id.includes(label)}));

describe("Designer goal overlap", () => {
  it("finds every achievable pair when no triple is possible, using exact raw counts", () => {
    const analysis = explainGoalOverlap(rows, goals, false);
    expect(analysis.everyPairMatches).toBe(true);
    expect(analysis.maximum).toBe(2);
    expect(analysis.alternatives.map(option => [option.kept.join(""), option.omitted.join(""), option.count])).toEqual([
      ["AB","C",2], ["BC","A",1], ["AC","B",1],
    ]);
    for (const option of analysis.alternatives) {
      expect(rows.filter(option.matches)).toEqual(rows.filter(row => option.kept.every(label => row.output_id.includes(label))));
    }
  });

  it("applies the mirrored search boundary to both counts and the preview, including shared effective outputs", () => {
    const {alternatives} = explainGoalOverlap(rows, goals, true);
    const ab = alternatives.find(option => option.omitted[0] === "C")!;
    expect(ab.count).toBe(1);
    expect(rows.filter(ab.matches)).toEqual([rows[3]]);
    const none = explainGoalOverlap(rows.slice(0,1), goals, true);
    expect(none.unavailableAlone).toEqual(["A","B","C"]);
    expect(none.alternatives).toEqual([]);
    const unpairedOnly = explainGoalOverlap(rows.slice(0, 1), goals.slice(0, 2), true);
    expect(unpairedOnly.mirrorExcludedMatches).toBe(1);
    expect(unpairedOnly.alternatives).toEqual([]);
  });

  it("looks beyond single omissions and distinguishes goals numbered above 32", () => {
    const many = Array.from({length: 35}, (_, index) => ({
      label: String(index),
      matches: (row: typeof rows[number]) => index % 2 === row.raw_x % 2,
    }));
    const {maximum, alternatives} = explainGoalOverlap(rows, many, false);
    expect(maximum).toBe(18);
    expect(alternatives).toHaveLength(1);
    expect(alternatives[0]?.kept).toContain("34");
    expect(alternatives[0]?.omitted).toHaveLength(17);
    expect(rows.filter(alternatives[0]!.matches)).toEqual([rows[0], rows[2]]);
  });
});
