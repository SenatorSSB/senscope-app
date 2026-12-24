import { gameplayGoalOptions, sourcePath, type DesignPreset } from "./gameplayGoalOptions";
import type { IndexedDataset } from "@senscope/dataset";
import type { CompiledSemanticSource, DirectionKey, SingleSlotQuery, SingleSlotResult } from "@senscope/domain";
import { listTargetRequirementPresets, type TargetRequirementPreset } from "../solver/targetRequirementPresets";
import { classifySourceBackedTargetGroupForConstraints, sourceBackedTargetGroupMetadata } from "../solver/sourceBackedTargetFamilies";
import { NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID } from "../realization/requirementSemanticSourceRegistry";
import { noSmashGroundedAttackSourceModel } from "../realization/noSmashGroundedAttackSourceModel";
import { tapJumpVariant } from "./designTapJump";
import type { DesignChoice } from "./DesignTaxonomyPicker";
import { stickCenter } from "./designDirections";
import type { AerialDesignSource } from "../dataset/aerialDesignerDataset";

export type DesignerGoal = { id: string; label: string; query: SingleSlotQuery };

export function hasGoalEvidence(query: SingleSlotQuery, dataset: IndexedDataset) {
  return query.hard_constraints.every(constraint => constraint.kind !== "resolved_outcome"
    || (dataset.getMapVariant(constraint.map_variant_id) !== undefined
      && dataset.getOutcomeLabels(constraint.map_variant_id).includes(constraint.outcome_label)));
}

export function preferredHorizontalSide(direction: DirectionKey) {
  return direction === 1 || direction === 4 || direction === 7 ? "left" : "right";
}

export function preferDesignerSide(result: SingleSlotResult, direction: DirectionKey, preserveRanking = false): SingleSlotResult {
  const left = preferredHorizontalSide(direction) === "left";
  const preferred: SingleSlotResult["candidates"][number][] = [];
  const other: SingleSlotResult["candidates"][number][] = [];
  for (const candidate of result.candidates) {
    const x = candidate.raw_coord.raw_x;
    const onPreferredSide = left ? x < stickCenter.raw_x : x > stickCenter.raw_x;
    (onPreferredSide ? preferred : other).push(candidate);
  }
  if (!preferred.length) return result;
  const candidates = [...preferred, ...other];
  if (preserveRanking) {
    // Keep higher-scoring candidates first. The side preference breaks ties.
    candidates.sort((a, b) => b.total_score - a.total_score);
  }
  return { ...result, candidates, best_candidate: candidates[0]! };
}

export function buildDesignerQuery(queries: readonly SingleSlotQuery[]): SingleSlotQuery | undefined {
  const first = queries[0];
  if (!first) return undefined;
  const combined = queries.length === 1 ? first : {
    ...first,
    query_id: queries.map(query => query.query_id).join("+"),
    hard_constraints: queries.flatMap((query, index) => query.hard_constraints.map(constraint => ({
      ...constraint,
      constraint_id: `${index}:${constraint.constraint_id}`,
    }))),
    soft_objectives: queries.flatMap((query, index) => query.soft_objectives.map(objective => ({
      ...objective,
      objective_id: `${index}:${objective.objective_id}`,
    }))),
  };
  if (combined.soft_objectives.length) return combined;
  return {
    ...combined,
    soft_objectives: [{
      objective_id: "design-strongest-effective-output",
      goal: "MAXIMIZE",
      label: "Prefer the largest stick output magnitude",
      source: { kind: "scalar_metric", metric_id: "capped_l2_output_magnitude" },
      weight: 1,
    }],
  };
}
const standingNeutralId = noSmashGroundedAttackSourceModel.context.selectedMapVariantId;

export function standingNeutralSource(dataset: IndexedDataset) {
  const source = dataset.getSemanticSourceByRegistryId(NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID);
  if (source?.map_variant_id === standingNeutralId && source.input_source === "LEFT_STICK"
    && dataset.getMapVariant(standingNeutralId)?.semantic_lookup_policy === "allowed"
    && dataset.getOutcomeLabels(standingNeutralId).length) return source;
  return undefined;
}

export function designerGoalPresets(dataset: IndexedDataset): DesignPreset[] {
  const otherGoals = listTargetRequirementPresets({ dataset }).filter(preset =>
    preset.categoryId !== "numeric-ranking" && preset.id !== "target-no-smash-grounded-attack-standing-neutral"
    // The standalone outcome and No dash already cover these duplicate
    // standing shortcuts. Each standing map has one winner per point.
    && preset.id !== "target-semantic-standing-ground-not-dash"
    && !(preset.id.startsWith("target-semantic-standing-") && preset.id.endsWith("-compound")));
  const source = standingNeutralSource(dataset);
  const additional = gameplayGoalOptions(dataset);
  if (!source) return [...otherGoals, ...additional];

  // Only the exclusion has a precomputed membership. Use the map's raw lookup
  // for individual moves. Exact center stays "No Attack" on the map.
  const moves = dataset.getOutcomeLabels(standingNeutralId).filter(label => label !== "No Attack");
  const attacks = moves.map((label): TargetRequirementPreset => {
    const id = `target-source-backed-grounded-attacks-standing-neutral-left-stick-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` as const;
    return {
      id, label: `Standing from neutral · ${label}`, shortLabel: `Neutral · ${label}`,
      description: "Start standing with the left stick centered. The search finds positions for the selected attack.",
      categoryId: "source-backed-semantic", targetDirectionKey: 5,
      hardConstraints: [{
        kind: "resolved_outcome", constraint_id: id + "-in", label,
        map_variant_id: standingNeutralId, outcome_label: label, operator: "EQUALS",
      }],
      softObjectives: [], boundaryNotes: [],
      safeReason: "Uses the standing attack lookup for a neutral starting stick.",
      sourceReferences: [{
        registryId: source.registry_id, sourceId: source.source_id, mapVariantId: standingNeutralId,
        sourceLabel: label, sourceOutcomeLabel: label,
      }],
    };
  });
  return [...attacks, ...otherGoals, ...additional];
}

function attackFirst(choices: DesignChoice[]) {
  return choices.sort((a, b) => Number(b.path[0] === "Attacks") - Number(a.path[0] === "Attacks"));
}

export function designMapChoices(sources: readonly CompiledSemanticSource[]): DesignChoice[] {
  return attackFirst(sources.map(source => {
    const scope = sourcePath(source);
    if ("rule_provenance" in source) {
      const situation = source.map_variant_header;
      return { id: "source:" + source.registry_id, path: [scope[0]!, situation], label: situation, immediate: true };
    }
    const label = scope.length > 1 ? scope.pop()! : source.map_variant_label;
    return { id: "source:" + source.registry_id, path: scope, ...tapJumpVariant(source.map_variant_id),
      label: source.registry_id === NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID ? "Neutral stick" : label };
  }));
}

export function designGoalChoices(
  presets: readonly DesignPreset[],
  dataset: IndexedDataset,
  aerialSources?: readonly AerialDesignSource[],
): DesignChoice[] {
  return attackFirst(presets.map(preset => {
    const aerial = aerialSources?.find(source => preset.sourceReferences.some(ref => ref.registryId === source.registry_id));
    if (aerial) return {id:preset.id, path:["Aerial attacks", aerial.context_metadata.fighter],
      label:preset.sourceReferences[0]!.sourceOutcomeLabel!};
    const mapIds = new Set([
      ...preset.sourceReferences.flatMap(ref => ref.mapVariantId ? [ref.mapVariantId] : []),
      ...preset.hardConstraints.flatMap(constraint =>
        constraint.kind === "resolved_outcome" ? [constraint.map_variant_id] : []),
    ]);
    const operations = preset.hardConstraints.map(c => c.kind === "resolved_outcome"
      ? [c.operator, c.outcome_label] : c.kind);
    const variant = tapJumpVariant(mapIds.size === 1 ? [...mapIds][0] : undefined, JSON.stringify(operations));
    if (preset.design) return {id: preset.id, ...preset.design, ...variant};
    const family = classifySourceBackedTargetGroupForConstraints({
      presetId: preset.id,
      mapVariantIds: [...mapIds],
      sourceReferences: preset.sourceReferences,
    });
    let path: string[];
    const fromNeutral = mapIds.size === 1 && mapIds.has(standingNeutralId);
    if (fromNeutral) {
      path = ["Attacks", "Standing", "Neutral stick"];
    } else {
      const sources = [...mapIds].flatMap(id => dataset.semanticSources.filter(source => source.map_variant_id === id));
      const contexts = new Map(sources.map(source => {
        const scope = sourcePath(source);
        // The frame is part of source provenance. These goals vary by situation.
        const path = family === "special-attacks" ? [scope[0]!, source.map_variant_header] : scope;
        return [source.map_variant_id, path];
      }));
      if (mapIds.size === 1 && contexts.size === 1) {
        path = [...contexts.values()][0]!;
      } else if (mapIds.size > 1) {
        path = ["Other gameplay", "Combined contexts"];
      } else {
        const label = sourceBackedTargetGroupMetadata[family].label;
        path = ["Other gameplay", label];
      }
    }
    const label = preset.hardConstraints.length === 1 && preset.softObjectives.length === 0
      && preset.hardConstraints[0]?.kind === "resolved_outcome"
      && preset.hardConstraints[0].operator === "EQUALS"
      ? preset.hardConstraints[0].outcome_label : preset.label;
    return { id: preset.id, path, label, ...variant, defaultContext: fromNeutral };
  }));
}
