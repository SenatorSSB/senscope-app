import type { CompiledSemanticSource } from "@senscope/domain";
import type { IndexedDataset } from "@senscope/dataset";
import { shieldContext, type ShieldData } from "../dataset/shieldDesignerDataset";
import { listSourceBackedInclusionPresetSources, type TargetRequirementPreset } from "../solver/targetRequirementPresets";

export type DesignPreset = TargetRequirementPreset & {
  design?: { path: string[]; label: string };
};

export function sourcePath(source: CompiledSemanticSource): string[] {
  const [family, ...contexts] = source.scope.split(" / ").filter(part => part !== source.input_source);
  const category = family === "Grounded Attacks" ? "Attacks"
    : family === "Grounded Movements" ? "Grounded movement"
    : family === "Aerial Movements" ? "Aerial movement"
    : family ?? "Other gameplay";
  if (/\.tap_jump_(on|off)$/.test(source.map_variant_id) && contexts.length) {
    contexts[contexts.length - 1] = contexts.at(-1)!
      .replace(/ \((?:No Tap Jump|Tap Jump Off)\)$/, "")
      .replace(" (At The Edge)", " · Edge").replace(" - At The Edge", " · Edge");
  }
  // The two General airborne sources name their state only in the sheet.
  if (category === "Aerial movement" && contexts.length === 1) contexts.unshift(source.source_sheet);
  return [category, ...contexts];
}

export const movementExclusions = [
  ["platform-fallthrough", "Platform fallthrough", "No platform fallthrough", "Land on a platform when falling onto it."],
  ["ledge", "Don't catch ledge", "Allow ledge grab", "Keep the stick outside the ledge grab cancellation range."],
  ["fast-fall", "Fast fall eligible", "Avoid fast fall", "Stay outside the fast-fall range even on a quick input."],
  ["platform-drop", "Platform drop", "No platform drop", "Stay outside the drop range while standing on a platform."],
] as const;

const jumpWinners = ["Full Hop", "Short Hop", "Buffered Coyote Jump", "Coyote Jump", "Aerial Jump"];
const eitherSide = ["Weak Side-B", "Strong Side-B"];

// Movement conditions can overlap. Only B-special selection uses a single winner.
// NOT_EQUALS fails on missing outcomes. On a resolved, single-winner map,
// excluding every other label implements the union without changing the map.
export function gameplayGoalOptions(dataset: IndexedDataset): DesignPreset[] {
  const result: DesignPreset[] = [];
  for (const source of listSourceBackedInclusionPresetSources(dataset)) {
    const map = source.map_variant_id;
    const movement = map.startsWith("grounded_movements.") || map.startsWith("aerial_movements.");
    const special = map.startsWith("special_action_selection.") && map.endsWith(".frame_one");
    if (!movement && !special) continue;
    const winners = dataset.getGoalLabels(map);
    function add(key: string, label: string, excluded: string[], description: string) {
      if (!excluded.length || excluded.length === winners.length) return;
      const id = `target-source-backed-${map.replaceAll(".", "-")}-${key}` as const;
      const path = special ? ["Special attacks", source.map_variant_header] : sourcePath(source);
      const context = path.slice(1).join(" · ");
      result.push({
        id, label: context + " · " + label, shortLabel: context + " · " + label,
        design: {path, label}, description, categoryId: "source-backed-semantic", targetDirectionKey: 5,
        hardConstraints: excluded.map(outcome_label => ({
          kind: "resolved_outcome", constraint_id: id + "-" + outcome_label, label,
          map_variant_id: map, outcome_label, operator: "NOT_EQUALS",
        })),
        softObjectives: [], boundaryNotes: [], safeReason: description,
        sourceReferences: [{registryId: source.registry_id, sourceId: source.source_id, mapVariantId: map}],
      });
    }
    if (special) {
      if (eitherSide.every(label => winners.includes(label))) {
        add("either-side-b", "Side-B (either strength)", winners.filter(label => !eitherSide.includes(label)),
          "Matches Weak Side-B or Strong Side-B on the first frame of the B press.");
      }
      continue;
    }
    if (winners.includes("Dash")) add("no-dash", "No dash", ["Dash"], "Excludes the Dash result in this situation. Dash to Run is a separate result.");
    for (const [key, condition, label, description] of movementExclusions) {
      if (winners.includes(condition)) add("exclude-" + key, label, [condition], description);
    }
    const jumps = jumpWinners.filter(label => winners.includes(label));
    const coyote = jumps.filter(label => label.includes("Coyote"));
    add("no-jump", "No jump", jumps, "Excludes " + jumps.join(", ") + " in this situation.");
    add("no-coyote", "No coyote jump", coyote, "Excludes " + coyote.join(", ") + ". Other jumps are allowed.");
  }
  return result;
}

// Player-facing names for the four combinations of numerical thresholds.
// The verified artifact retains its original source labels and membership IDs.
export const shieldRegionLabels = ["Neither", "Roll", "Spot dodge", "Spot dodge and roll"] as const;
export const shieldPriority = "Spot dodge wins over roll when both are available.";

const shieldGoals = [
  ["horizontal_only", shieldRegionLabels[1], "Choose a roll without entering the spot dodge zone."],
  ["downward_only", shieldRegionLabels[2], "Choose a spot dodge without entering the roll zone."],
  ["both", shieldRegionLabels[3], shieldPriority],
  ["exclude_horizontal", "No roll", "Stay outside the roll zone. Spot dodges are still allowed."],
  ["exclude_downward", "No spot dodge", "Stay outside the spot dodge zone. Rolls are still allowed."],
  ["neither", "Avoid both", "Stay outside both the roll and spot dodge zones."],
] as const;

export function shieldGoalOptions(data: ShieldData): DesignPreset[] {
  return shieldGoals.map(([key, label, description]): DesignPreset => {
    const filter = data.filters.find(item => item.id === shieldContext + "." + key)!;
    const id = `target-source-backed-${filter.id}` as const;
    return {
      id, label: "Shield · " + label, shortLabel: label,
      design: {path: ["Shield"], label}, description,
      categoryId: "source-backed-semantic", targetDirectionKey: 5,
      hardConstraints: filter.intervals.map(({metric, min, max}) => {
        const base = {constraint_id: id + "-" + metric, label, range: {min, max}};
        return metric === "y" ? {...base, kind: "effective_range", field: "effective_y"}
          : {...base, kind: "scalar_metric_range", metric_id: "horizontal_component_magnitude"};
      }),
      softObjectives: [], sourceReferences: [{sourceLabel: "Shield · Left stick", sourceId: filter.id}],
      boundaryNotes: ["Ultimate 13.0.1 · GameCube adapter · Left stick · Single coordinate"], safeReason: description,
    };
  });
}
