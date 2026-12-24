import type { IndexedDataset } from "@senscope/dataset";
import type { SingleSlotQuery } from "@senscope/domain";
import {
  getRequirementSemanticSources,
  type RequirementSemanticSourceRegistryEntry
} from "../realization/requirementSemanticSourceRegistry";
import { buildSolverQuerySummary } from "./solverQuerySummary";
import {
  buildTargetRequirementPresetQuery,
  listTargetRequirementPresets,
  targetRequirementPresetCategories,
  type TargetRequirementPresetCategoryId,
  type TargetRequirementPresetId
} from "./targetRequirementPresets";

export type TargetRequirementPresetRequirementViewModel = {
  id: string;
  label: string;
  summary: string;
  role: "hard_constraint" | "soft_objective";
  sourceBackedSemantic: boolean;
  sourceDetail?: string;
};

export type TargetRequirementPresetViewModel = {
  id: TargetRequirementPresetId;
  label: string;
  shortLabel: string;
  categoryId: TargetRequirementPresetCategoryId;
  categoryLabel: string;
  description: string;
  safeReason: string;
  hardRequirements: readonly TargetRequirementPresetRequirementViewModel[];
  softObjectives: readonly TargetRequirementPresetRequirementViewModel[];
  sourceBackedRequirements: readonly TargetRequirementPresetRequirementViewModel[];
  sourceLabels: readonly string[];
  boundaryNotes: readonly string[];
  queryPreview: SingleSlotQuery;
  counts: {
    hardRequirementCount: number;
    softObjectiveCount: number;
    sourceBackedSemanticRequirementCount: number;
  };
};

export function buildTargetRequirementPresetViewModels(args: {
  dataset: IndexedDataset;
}): readonly TargetRequirementPresetViewModel[] {
  const categoriesById = new Map(
    targetRequirementPresetCategories.map((category) => [category.id, category])
  );
  const sourcesByMapVariant = mapSemanticSourcesByMapVariant(
    getRequirementSemanticSources({ dataset: args.dataset })
  );

  return listTargetRequirementPresets({ dataset: args.dataset }).map((preset) => {
    const queryPreview = buildTargetRequirementPresetQuery({
      datasetId: args.dataset.datasetId,
      presetId: preset.id,
      dataset: args.dataset
    });
    const summary = buildSolverQuerySummary({
      dataset: args.dataset,
      query: queryPreview,
      queryLabel: preset.label
    });
    const category = categoriesById.get(preset.categoryId);
    const hardRequirements = summary.hardConstraintRows.map((row) =>
      buildRequirementViewModel({
        id: row.id,
        label: row.label,
        summary: row.summary,
        role: "hard_constraint",
        sourceBackedSemantic:
          row.sourceStatus === "source_backed_semantic_requirement",
        sourceDetail: row.sourceDetail
      })
    );
    const softObjectives = summary.softObjectiveRows.map((row) =>
      buildRequirementViewModel({
        id: row.id,
        label: row.label,
        summary: row.summary,
        role: "soft_objective",
        sourceBackedSemantic: false,
        sourceDetail: row.sourceDetail
      })
    );

    return {
      id: preset.id,
      label: preset.label,
      shortLabel: preset.shortLabel,
      categoryId: preset.categoryId,
      categoryLabel: category?.label ?? preset.categoryId,
      description: preset.description,
      safeReason: preset.safeReason,
      hardRequirements,
      softObjectives,
      sourceBackedRequirements: hardRequirements.filter(
        (requirement) => requirement.sourceBackedSemantic
      ),
      sourceLabels: buildSourceLabels({
        mapVariantIds: queryPreview.hard_constraints.flatMap((constraint) =>
          constraint.kind === "resolved_outcome"
            ? [constraint.map_variant_id]
            : []
        ),
        sourcesByMapVariant
      }),
      boundaryNotes: uniqueStrings([
        ...preset.boundaryNotes,
        ...summary.boundaryNotes
      ]),
      queryPreview,
      counts: {
        hardRequirementCount: hardRequirements.length,
        softObjectiveCount: softObjectives.length,
        sourceBackedSemanticRequirementCount: hardRequirements.filter(
          (requirement) => requirement.sourceBackedSemantic
        ).length
      }
    } as const satisfies TargetRequirementPresetViewModel;
  });
}

function mapSemanticSourcesByMapVariant(
  entries: readonly RequirementSemanticSourceRegistryEntry[]
): ReadonlyMap<string, RequirementSemanticSourceRegistryEntry> {
  const map = new Map<string, RequirementSemanticSourceRegistryEntry>();

  for (const entry of [...entries].sort((left, right) =>
    left.registryId.localeCompare(right.registryId)
  )) {
    if (!map.has(entry.mapVariantId)) {
      map.set(entry.mapVariantId, entry);
    }
  }

  return map;
}

function buildSourceLabels(args: {
  mapVariantIds: readonly string[];
  sourcesByMapVariant: ReadonlyMap<string, RequirementSemanticSourceRegistryEntry>;
}): readonly string[] {
  const labels = args.mapVariantIds.flatMap((mapVariantId) => {
    const source = args.sourcesByMapVariant.get(mapVariantId);

    return source === undefined
      ? [`${mapVariantId}: source-backed registry entry unavailable in dataset`]
      : [
          `${source.registryId}: ${source.requirementLabel}`,
          `source_id ${source.sourceId}`,
          `map_variant_id ${source.mapVariantId}`,
          ...(source.airContext === undefined
            ? []
            : [`air_context ${source.airContext}`]),
          `validation ${source.validationStatus}`,
          `authority ${source.sourceAuthority}`
        ];
  });

  return uniqueStrings(labels);
}

function uniqueStrings(values: readonly string[]): readonly string[] {
  return Object.freeze(Array.from(new Set(values)));
}

function buildRequirementViewModel(args: {
  id: string;
  label: string;
  summary: string;
  role: TargetRequirementPresetRequirementViewModel["role"];
  sourceBackedSemantic: boolean;
  sourceDetail?: string | undefined;
}): TargetRequirementPresetRequirementViewModel {
  return args.sourceDetail === undefined
    ? {
        id: args.id,
        label: args.label,
        summary: args.summary,
        role: args.role,
        sourceBackedSemantic: args.sourceBackedSemantic
      }
    : {
        id: args.id,
        label: args.label,
        summary: args.summary,
        role: args.role,
        sourceBackedSemantic: args.sourceBackedSemantic,
        sourceDetail: args.sourceDetail
      };
}
