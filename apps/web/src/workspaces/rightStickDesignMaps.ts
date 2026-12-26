import type { RightStickParameterProjectionsBundle, RightStickStandingCSmashGameplayBundle } from "@senscope/dataset";
import type { RightStickParameterProjection, RightStickProjectionContext, RightStickSetting, SpecialActionResult } from "@senscope/domain";
import type { EffectivePlotPoint } from "../viewer";
import { tapJumpVariant } from "./designTapJump";
import type { DesignChoice } from "./DesignTaxonomyPicker";

type Color = EffectivePlotPoint["color"];
type DirectMap = { kind: "gameplay"; choice: DesignChoice; bundle: RightStickStandingCSmashGameplayBundle };
type ProjectionMap = { kind: "projection"; choice: DesignChoice; bundle: RightStickParameterProjectionsBundle; entry: RightStickParameterProjection };
export type RightStickDesignMap = DirectMap | ProjectionMap;

export const rightStickMapBackground: Color = [226, 231, 242, 255];
const palette: readonly Color[] = [
  [42, 105, 179, 255], [211, 136, 34, 255], [21, 132, 103, 255], [116, 72, 179, 255],
  [189, 75, 110, 255], [123, 108, 36, 255], [28, 132, 158, 255], [193, 81, 52, 255],
  [100, 133, 52, 255], [62, 79, 156, 255], [157, 90, 43, 255], [133, 61, 110, 255],
];
const quietLabels = new Set(["No Action", "No Attack", "No matching thresholds"]);
const specialOutcomes: Record<SpecialActionResult, { label: string; color: Color }> = {
  WEAK_SIDE_B: {label: "Weak Side-B", color: [242, 165, 189, 255]},
  UP_B: {label: "Up-B", color: palette[1]!},
  DOWN_B: {label: "Down-B", color: palette[2]!},
  NEUTRAL_B: {label: "Neutral-B", color: palette[3]!},
  STRONG_SIDE_B: {label: "Strong Side-B", color: palette[4]!},
};
const titleCase = (label: string) => label.charAt(0) + label.slice(1).toLowerCase();

function projectionChoice(entry: RightStickParameterProjection): DesignChoice {
  const {context, original_rule_context_id: id} = entry;
  switch (context.family) {
    case "STANDING_NEUTRAL_ATTACK":
      return {id, path: ["Grounded attacks", "Standing"], label: "Neutral stick projection"};
    case "STANDING_MOVEMENT":
      return {id, path: ["Grounded movement", "Standing", titleCase(context.movement_surface)],
        label: titleCase(context.movement_surface), immediate: true, ...tapJumpVariant(id)};
    case "AERIAL_ATTACK":
      return {id, path: ["Aerial attacks", context.fighter], label: context.fighter, immediate: true};
    case "FRAME_ONE_SPECIAL":
      return {id, path: ["Special attacks", titleCase(context.situation)], label: titleCase(context.situation), immediate: true};
    case "GENERAL_AIRBORNE_MOVEMENT":
      return {id, path: ["Aerial movement"], label: "Airborne", immediate: true, ...tapJumpVariant(id)};
  }
}

export function rightStickMapChoices(
  setting: RightStickSetting,
  projections: RightStickParameterProjectionsBundle | undefined,
  gameplay: RightStickStandingCSmashGameplayBundle | undefined,
): RightStickDesignMap[] {
  const maps: RightStickDesignMap[] = [];
  if (setting === "C_STICK_SMASH" && gameplay) {
    maps.push({kind: "gameplay", bundle: gameplay, choice: {
      id: gameplay.source.map_variant_id, path: ["Grounded attacks", "Standing"], label: `${gameplay.source.context.fighter} C-Smash gameplay`,
    }});
  }
  if (projections) {
    for (const entry of projections.settings[setting]) {
      maps.push({kind: "projection", bundle: projections, entry, choice: projectionChoice(entry)});
    }
  }
  return maps;
}

function contextSummary(context: RightStickProjectionContext): string {
  switch (context.family) {
    case "STANDING_NEUTRAL_ATTACK": return "Standing Neutral grounded attack rules.";
    case "STANDING_MOVEMENT": return `Standing on ${context.movement_surface === "GROUND" ? "the ground" : "a platform"} with Tap Jump ${titleCase(context.tap_jump)}.`;
    case "AERIAL_ATTACK": return `${context.fighter} in established fall and free to act, facing either way. Start with the stick centered and A released, then use a fresh direction and A press on frame one.`;
    case "FRAME_ONE_SPECIAL": return `${titleCase(context.situation)} B press on frame one.`;
    case "GENERAL_AIRBORNE_MOVEMENT": return `Airborne with Tap Jump ${titleCase(context.tap_jump)}. Several movement thresholds can match the same point. Platform fallthrough uses an inferred boundary. Fast fall requires a downward flick.`;
  }
}

function fromHex(hex: string): Color {
  const rgb = Number.parseInt(hex.slice(1), 16);
  return [rgb >> 16 & 255, rgb >> 8 & 255, rgb & 255, 255];
}

type Point = { label: string; detail: string; color?: Color };
export function rightStickProjectionLabel(entry: RightStickParameterProjection, label: string) {
  return entry.context.family === "FRAME_ONE_SPECIAL" ? specialOutcomes[label as SpecialActionResult]?.label ?? label : label;
}

export function describeRightStickMap(map: RightStickDesignMap) {
  const gameplay = map.kind === "gameplay";
  const eligibility = map.kind === "projection" && map.entry.kind === "PARAMETER_ELIGIBILITY";
  const mode = gameplay ? "Gameplay outcome" : eligibility ? "Matching thresholds" : "Projected outcome";
  const scope = gameplay
    ? "Mario standing on flat ground facing right and free to act, with standard bindings. Start with both sticks centered, then move C-Smash with the left stick centered and no buttons pressed."
    : contextSummary(map.entry.context);
  const source = gameplay
    ? [map.bundle.source.authority, `${map.bundle.source.provenance.sheet} / ${map.bundle.source.provenance.variant}`, map.bundle.source.provenance.workbook]
    : ["D-095 · Original left-stick rules", ...map.entry.rule_sources.map(rule => rule.path)];
  const inferred = map.kind === "projection" && map.entry.kind === "CONDITIONAL_LEFT_RULE_PREDICTION" && Boolean(map.entry.inferred_angle_band);
  return {mode, scope, source, inferred, gameplay};
}

export function resolveRightStickMap(map: RightStickDesignMap, outputIds: readonly string[]) {

  function resolve(outputId: string): Point {
    if (map.kind === "gameplay") {
      const result = map.bundle.lookupOutputId({setting: "C_STICK_SMASH", context: map.bundle.source.context, outputId});
      return {label: result.label, color: fromHex(result.colorRgb), detail: result.membershipId};
    }
    const entry = map.entry;
    const result = map.bundle.lookupOutputId({setting: entry.input_source, projectionId: entry.projection_id, context: entry.context, outputId});
    if (result.kind === "PARAMETER_ELIGIBILITY" && entry.kind === "PARAMETER_ELIGIBILITY") {
      const matches = entry.predicates.filter(predicate => result.matchingPredicateIds.includes(predicate.predicate_id));
      return {label: matches.map(predicate => predicate.label).join(" + ") || "No matching thresholds",
        detail: matches.map(predicate => `${predicate.label} · ${predicate.expression} · rows ${predicate.source_rows.join(", ")}`).join("\n")};
    }
    if (result.kind === "CONDITIONAL_LEFT_RULE_PREDICTION") {
      const {winner} = result;
      const special = entry.context.family === "FRAME_ONE_SPECIAL" && specialOutcomes[winner.label as SpecialActionResult];
      const detail = `${winner.rule_id} · ${winner.source_ref} · priority ${winner.priority_index}`;
      return special ? {...special, detail} : {label: winner.label, detail};
    }
    throw new Error("Right-stick map result does not match the selected source");
  }

  const legend = new Map<string, Color>();
  let paletteIndex = 0;
  const points = new Map(outputIds.map(outputId => {
    const point = resolve(outputId);
    let color = legend.get(point.label);
    if (!color) {
      color = point.color ?? (quietLabels.has(point.label) ? rightStickMapBackground : palette[paletteIndex++ % palette.length]!);
      legend.set(point.label, color);
    }
    return [outputId, {...point, color}] as const;
  }));
  const orderedLegend = map.kind === "projection" && map.entry.context.family === "FRAME_ONE_SPECIAL"
    ? new Map(Object.values(specialOutcomes).filter(({label}) => legend.has(label)).map(({label, color}) => [label, color]))
    : legend;
  const predicates = map.kind === "projection" && map.entry.kind === "PARAMETER_ELIGIBILITY" ? map.entry.predicates : [];
  return {...describeRightStickMap(map), legend: orderedLegend, points, predicates};
}
