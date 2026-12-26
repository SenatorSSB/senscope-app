import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { createSingleSlotHardConstraintMatcher, solveSingleSlotQuery } from "@senscope/solver";
import { loadRightStickParameterProjectionsBundle } from "@senscope/dataset";
import shield from "../../../../data/compiled/ssbu-13.0.1-gc-shield/shield.left.v1.json?raw";
import geometry from "../../../../data/compiled/ssbu-13.0.1-gc-right-stick/geometry.v1.json?raw";
import projections from "../../../../data/compiled/ssbu-13.0.1-gc-right-stick/parameter-projections.v1.json?raw";
import { indexShieldDataset, shieldContext } from "../dataset/shieldDesignerDataset";
import { createCommittedSemanticIndexedDataset } from "../test/datasetFixtures";
import { buildTargetRequirementQuery, type TargetRequirementPreset } from "../solver/targetRequirementPresets";
import { acceptsTapJump, forTapJump } from "./designTapJump";
import { buildDesignerQuery, designerGoalPresets, designMapChoices, designGoalChoices } from "./designerGoals";
import { shieldGoalOptions, gameplayGoalOptions } from "./gameplayGoalOptions";
import { rightStickGoalChoices } from "./rightStickDesignGoals";
import { rightStickMapChoices } from "./rightStickDesignMaps";

const base = createCommittedSemanticIndexedDataset();
const hash = JSON.parse(shield).geometry.sha256;
const hashes = {
  effectiveOutputs: hash["effective_outputs.left_stick.json"],
  rawToEffective: hash["raw_to_effective.left_stick.json"],
  effectiveEquivalence: hash["effective_equivalence.left_stick.json"],
};
const bytes = (text: string) => new TextEncoder().encode(text).buffer;
const query = (preset: TargetRequirementPreset) => buildTargetRequirementQuery(base.datasetId, preset);
beforeAll(async () => {
  const {webcrypto} = await vi.importActual<{webcrypto: Crypto}>("node:crypto");
  vi.stubGlobal("crypto", webcrypto);
});
afterAll(() => vi.unstubAllGlobals());

it("rejects unverified bytes, mismatched geometry and unknown IDs", async () => {
  await expect(indexShieldDataset(base, hashes, bytes(shield + " "))).rejects.toThrow("Unrecognized");
  await expect(indexShieldDataset(base, {...hashes, effectiveOutputs:"bad"}, bytes(shield))).rejects.toThrow("does not match");
  const data = await indexShieldDataset(base, hashes, bytes(shield));
  expect(() => data.regionIndex("unmeasured")).toThrow("Unknown");
});

it("matches the six Shield goals to the verified sets and both boundaries on every raw point", async () => {
  const data = await indexShieldDataset(base, hashes, bytes(shield));
  const options = shieldGoalOptions(data);
  expect(data.regions.map(region => options.find(option =>
    option.id === "target-source-backed-" + region.id)?.shortLabel))
    .toEqual(["Avoid both", "Roll", "Spot dodge", "Spot dodge and roll"]);
  expect(options.every(option => option.design?.path.join("/") === "Shield")).toBe(true);
  expect(options.map(option => [option.shortLabel, data.filters.find(filter =>
    filter.id === option.sourceReferences[0]!.sourceId)!.rawCount])).toEqual([
    ["Roll", 27447], ["Spot dodge", 12177], ["Spot dodge and roll", 3349],
    ["No roll", 34740], ["No spot dodge", 50010], ["Avoid both", 22563],
  ]);
  const regions = [0,0,0,0];
  const checks = options.map(option => ({
    ids: data.filters.find(f => f.id === option.sourceReferences[0]!.sourceId)!.ids,
    matches: createSingleSlotHardConstraintMatcher(query(option),base),
  }));
  const disagreements = base.rawToEffective.filter(row => {
    const { effective_x: x, effective_y: y } = base.getEffectiveOutput(row.output_id)!;
    const mask = Number(Math.abs(x) >= 84) + 2 * Number(y <= -84);
    regions[mask]!++;
    return data.regionIndex(row.output_id) !== mask || checks.some(({ids, matches}) => matches(row) !== ids.has(row.output_id));
  });
  expect(disagreements).toEqual([]);
  expect(regions).toEqual([22563,27447,12177,3349]);
  expect(data.filters).toHaveLength(8);
  expect(data.filters.every(filter => filter.id.startsWith(shieldContext + "."))).toBe(true);
}, 20000);

it("uses the standing-neutral exclusions together with Walk and a neutral F-Tilt", async () => {
  const data = await indexShieldDataset(base, hashes, bytes(shield));
  const options = shieldGoalOptions(data);
  const goals = designerGoalPresets(base);
  const queries = [
    options.find(g => g.shortLabel === "No roll")!,
    options.find(g => g.shortLabel === "No spot dodge")!,
    goals.find(g => g.id === "target-semantic-standing-ground-walk")!,
    goals.find(g => g.shortLabel === "Neutral · F-Tilt")!,
  ].map(query);
  const result = solveSingleSlotQuery(buildDesignerQuery(queries)!, base);
  expect(result.feasible_count).toBe(2448);
});

it("filters exact per-raw movement winners and unions the two Side-B strengths in each context", () => {
  const choices = gameplayGoalOptions(base);
  const expected = [
    ["grounded_movements.standing.ground.tap_jump_on","No dash",44513],
    ["grounded_movements.standing.ground.tap_jump_on","No jump",50266],
    ["grounded_movements.running.general.at_edge.tap_jump_on","No coyote jump",64243],
    ["grounded_movements.dashing.dash.f15.at_edge.tap_jump_on","No coyote jump",64243],
    ["grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on","No coyote jump",64243],
    ["aerial_movements.airborne.run_off_first_4f","No coyote jump",62174],
    ["special_action_selection.standing.frame_one","Side-B (either strength)",26749],
    ["special_action_selection.crouching.frame_one","Side-B (either strength)",20558],
    ["special_action_selection.airborne.frame_one","Side-B (either strength)",17503],
  ] as const;
  for (const [map,label,expectedCount] of expected) {
    const option = choices.find(o => o.sourceReferences[0]?.mapVariantId === map && o.design?.label === label);
    expect(option, map).toBeDefined();
    const matches = createSingleSlotHardConstraintMatcher(query(option!), base);
    const points = base.rawToEffective.filter(matches);
    expect(points, map).toHaveLength(expectedCount);
    if (label.startsWith("Side-B")) {
      expect(new Set(points.map(p => base.getResolvedOutcome(map,p)))).toEqual(new Set(["Weak Side-B","Strong Side-B"]));
    }
  }
  expect(choices.some(g => g.design?.label === "No coyote jump" &&
    g.sourceReferences[0]?.mapVariantId === "grounded_movements.dashing.dash.f15.tap_jump_on")).toBe(false);
}, 15000);

it("matches independent airborne goals and their exclusions on all three maps", () => {
  const all = designerGoalPresets(base);
  for (const map of base.getMapVariants().filter(m => m.map_variant_id.startsWith("aerial_movements."))) {
    const choices = all.filter(g => g.sourceReferences[0]?.mapVariantId === map.map_variant_id);
    const matcher = (name: string) => {
      const goal = choices.find(g => (g.design?.label ?? g.sourceReferences[0]?.sourceOutcomeLabel) === name);
      expect(goal, name).toBeDefined();
      return createSingleSlotHardConstraintMatcher(query(goal!), base);
    };
    for (const [include, exclude, boundary] of [
      ["Platform fallthrough", "No platform fallthrough", -68],
      ["Don't catch ledge", "Allow ledge grab", -80],
      ["Fast fall eligible", "Avoid fast fall", -80],
    ] as const) {
      const yes = matcher(include);
      const no = matcher(exclude);
      const wrong = base.rawToEffective.find(point => {
        const match = base.getEffectiveOutput(point.output_id)!.effective_y <= boundary;
        return yes(point) !== match || no(point) === match;
      });
      expect(wrong, map.map_variant_id + " " + include).toBeUndefined();
    }
  }
}, 20000);

it("pairs movement choices by setting, preserving state, frame, surface and outcome", () => {
  const sources = base.semanticSources.filter(source => source.map_variant_id.includes("movements."));
  const maps = designMapChoices(sources);
  const choices = designGoalChoices(designerGoalPresets(base), base);
  expect(maps.filter(choice => choice.tapJump?.enabled === false)).toHaveLength(13);
  expect(maps.filter(choice => choice.tapJump?.enabled === true)).toHaveLength(21);
  for (const list of [maps, choices]) {
    for (const enabled of [false, true]) {
      const shown = list.filter(choice => acceptsTapJump(choice, enabled) && choice.tapJump);
      const labels = shown.map(choice => [...choice.path, choice.label].join("/"));
      expect(labels.every(label => !label.includes("Tap Jump"))).toBe(true);
      expect(new Set(labels).size).toEqual(labels.length);
      expect(new Set(shown.map(choice => choice.tapJump!.key)).size).toEqual(shown.length);
      for (const choice of shown) {
        const pair = forTapJump(list, choice.id, !enabled);
        if (!pair) {
          expect(enabled).toBe(true);
          continue;
        }
        expect(pair.path).toEqual(choice.path);
        expect(pair.label).toBe(choice.label);
        expect(forTapJump(list, pair.id, enabled)).toBe(choice);
      }
    }
  }
  expect(maps.filter(choice => !forTapJump(maps, choice.id, false))).toHaveLength(8);
  expect(maps.filter(choice => !choice.tapJump).map(choice => choice.label)).toEqual(["3 - Run Off First 4F"]);
});

it("keeps projected Side-B and jump exclusions specific to the right-stick setting", async () => {
  const bundle = await loadRightStickParameterProjectionsBundle(bytes(projections), bytes(geometry));
  for (const setting of ["C_STICK_TILT","C_STICK_SMASH","C_STICK_SPECIAL"] as const) {
    const maps = rightStickMapChoices(setting, bundle, undefined);
    const options = rightStickGoalChoices(maps);
    const choices = options.map(goal => goal.choice);
    for (const enabled of [false,true]) {
      expect(maps.filter(map => map.choice.tapJump?.enabled === enabled)).toHaveLength(3);
      for (const map of maps.filter(map => map.kind === "projection" && "tap_jump" in map.entry.context)) {
        if (map.kind !== "projection" || !("tap_jump" in map.entry.context)) throw new Error("Missing setting");
        expect(acceptsTapJump(map.choice, enabled)).toBe((map.entry.context.tap_jump === "ON") === enabled);
      }
      for (const choice of choices.filter(c => c.tapJump?.enabled === enabled)) {
        const other = forTapJump(choices, choice.id, !enabled);
        if (other) {
          expect(other.label).toBe(choice.label);
          expect(other.path).toEqual(choice.path);
          expect(forTapJump(choices, other.id, enabled)).toBe(choice);
        }
      }
    }
    expect(options.some(g => g.choice.path.includes("Shield"))).toBe(false);
    const side = options.filter(g => g.choice.label === "Side-B (either strength)");
    expect(side).toHaveLength(3);
    const jumps = options.filter(g => g.choice.label === "No jump");
    expect(jumps).toHaveLength(setting === "C_STICK_TILT" ? 0 : 3);
    for (const goal of [...side, ...jumps]) {
      if (goal.map.kind !== "projection") throw new Error("Unqualified right stick map");
      const entry = goal.map.entry;
      if (entry.kind === "PARAMETER_ELIGIBILITY") {
        const jump = entry.predicates.find(p => p.label === "Aerial Jump")!;
        expect(Object.entries(entry.matching_predicates_by_output_id)
          .every(([id,hits]) => goal.matches(id) === !hits.includes(jump.predicate_id))).toBe(true);
      } else {
        expect(Object.entries(entry.winner_by_output_id).every(([id, {label}]) => goal.matches(id) ===
          (side.includes(goal) ? ["STRONG_SIDE_B","WEAK_SIDE_B"].includes(label) : !["Full Hop","Short Hop"].includes(label)))).toBe(true);
      }
    }
  }
});
