import type { IndexedDataset } from "@senscope/dataset";
import type {
  SingleSlotHardConstraint,
  SingleSlotQuery,
  SingleSlotSoftObjective
} from "@senscope/domain";
import { NO_SMASH_GROUNDED_ATTACK_SCOPE } from "../realization/noSmashGroundedAttackMetadata";
import {
  getRequirementSemanticSources,
  type RequirementSemanticSourceRegistryEntry
} from "../realization/requirementSemanticSourceRegistry";
import { formatDirectionLabel } from "./presets";
import {
  formatEffectiveFieldLabel,
  formatMetricLabel,
  formatNumericSource,
  formatObjectiveGoal
} from "./proQuery";

export type SolverQuerySummaryStatus = "ready" | "unavailable";

export type SolverQueryRequirementRole = "hard_constraint" | "soft_objective";

export type SolverQueryRequirementSourceStatus =
  | "source_backed_semantic_requirement"
  | "app_local_or_display_only";

export type SolverQueryRequirementSummary = {
  id: string;
  role: SolverQueryRequirementRole;
  label: string;
  summary: string;
  classifications: readonly string[];
  sourceStatus: SolverQueryRequirementSourceStatus;
  sourceDetail?: string;
};

export type SolverQuerySummaryViewModel = {
  status: SolverQuerySummaryStatus;
  queryLabel: string;
  queryId: string;
  datasetId: string;
  targetDirectionLabel: string;
  inputSource: string;
  searchSpace: string;
  hardConstraintRows: readonly SolverQueryRequirementSummary[];
  softObjectiveRows: readonly SolverQueryRequirementSummary[];
  sourceBackedSemanticRows: readonly SolverQueryRequirementSummary[];
  boundaryNotes: readonly string[];
};

export function buildSolverQuerySummary(args: {
  dataset: IndexedDataset;
  query: SingleSlotQuery | undefined;
  queryLabel: string;
}): SolverQuerySummaryViewModel {
  const boundaryNotes = buildBoundaryNotes();

  if (args.query === undefined) {
    return {
      status: "unavailable",
      queryLabel: args.queryLabel,
      queryId: "Unavailable",
      datasetId: args.dataset.datasetId,
      targetDirectionLabel: "Unavailable",
      inputSource: "Unavailable",
      searchSpace: "Unavailable",
      hardConstraintRows: [],
      softObjectiveRows: [],
      sourceBackedSemanticRows: [],
      boundaryNotes
    };
  }

  const semanticSourcesByMapVariant = mapSemanticSourcesByMapVariant(
    getRequirementSemanticSources({ dataset: args.dataset })
  );

  const hardConstraintRows = args.query.hard_constraints.map((constraint) =>
    summarizeHardConstraint(constraint, semanticSourcesByMapVariant)
  );
  const softObjectiveRows = args.query.soft_objectives.map((objective) =>
    summarizeSoftObjective(objective)
  );

  return {
    status: "ready",
    queryLabel: args.queryLabel,
    queryId: args.query.query_id,
      datasetId: args.query.dataset_id,
      targetDirectionLabel: formatDirectionLabel(args.query.target_direction_key),
      inputSource: formatInputSource(args.query.input_source),
      searchSpace:
        args.query.search_space === "ALL_RAW_COORDS"
          ? "All raw coordinates"
        : "Candidate subset",
    hardConstraintRows,
    softObjectiveRows,
    sourceBackedSemanticRows: hardConstraintRows.filter(
      (row) => row.sourceStatus === "source_backed_semantic_requirement"
    ),
    boundaryNotes
  };
}

function summarizeHardConstraint(
  constraint: SingleSlotHardConstraint,
  semanticSourcesByMapVariant: ReadonlyMap<
    string,
    RequirementSemanticSourceRegistryEntry
  >
): SolverQueryRequirementSummary {
  const label = constraint.label ?? formatId(constraint.constraint_id);

  if (constraint.kind === "resolved_outcome") {
    const semanticSource = semanticSourcesByMapVariant.get(constraint.map_variant_id);
    const sourceBacked = semanticSource !== undefined;

    return {
      id: constraint.constraint_id,
      role: "hard_constraint",
      label,
      summary: `${constraint.map_variant_id} ${
        constraint.operator === "EQUALS" ? "=" : "!="
      } ${constraint.outcome_label}`,
      classifications: sourceBacked
        ? ["Hard constraint", "Source-backed semantic requirement"]
        : ["Hard constraint", "App-local semantic helper"],
      sourceStatus: sourceBacked
        ? "source_backed_semantic_requirement"
        : "app_local_or_display_only",
      sourceDetail: sourceBacked
        ? `scope: ${semanticSource.scope}; context: ${semanticSource.context}; validation: ${semanticSource.validationStatus}; authority: ${semanticSource.sourceAuthority}`
        : "No promoted source-backed semantic registry entry matched this map variant."
    };
  }

  if (constraint.kind === "raw_coord") {
    return {
      id: constraint.constraint_id,
      role: "hard_constraint",
      label,
      summary: `raw coordinate = (${constraint.raw_coord.raw_x}, ${constraint.raw_coord.raw_y})`,
      classifications: ["Hard constraint", "App-local numeric filter"],
      sourceStatus: "app_local_or_display_only"
    };
  }

  if (constraint.kind === "raw_range") {
    return {
      id: constraint.constraint_id,
      role: "hard_constraint",
      label,
      summary: `${constraint.axis} ${formatRange(constraint.range)}`,
      classifications: ["Hard constraint", "App-local numeric filter"],
      sourceStatus: "app_local_or_display_only"
    };
  }

  if (constraint.kind === "effective_range") {
    return {
      id: constraint.constraint_id,
      role: "hard_constraint",
      label,
      summary: `${formatEffectiveFieldLabel(constraint.field)} ${formatRange(
        constraint.range
      )}`,
      classifications: ["Hard constraint", "App-local numeric filter"],
      sourceStatus: "app_local_or_display_only"
    };
  }

  return {
    id: constraint.constraint_id,
    role: "hard_constraint",
    label,
    summary: `${formatMetricLabel(constraint.metric_id)} ${formatRange(
      constraint.range
    )}`,
    classifications: ["Hard constraint", "App-local numeric filter"],
    sourceStatus: "app_local_or_display_only"
  };
}

function summarizeSoftObjective(
  objective: SingleSlotSoftObjective
): SolverQueryRequirementSummary {
  const label = objective.label ?? formatId(objective.objective_id);
  const sourceLabel = formatNumericSource(objective.source);

  return {
    id: objective.objective_id,
    role: "soft_objective",
    label,
    summary:
      objective.goal === "TARGET"
        ? `Target ${sourceLabel} = ${formatNumber(objective.target_value)} (weight ${formatNumber(
            objective.weight
          )})`
        : `${formatObjectiveGoal(objective.goal)} ${sourceLabel} (weight ${formatNumber(
            objective.weight
          )})`,
    classifications: ["Soft objective", "Ranking objective"],
    sourceStatus: "app_local_or_display_only",
    sourceDetail:
      "Soft objectives affect ranking among feasible candidates; they are not hard semantic exclusion predicates."
  };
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

function buildBoundaryNotes(): readonly string[] {
  return [
    "Raw coordinates are canonical storage truth; effective outputs and output_id are dataset/runtime mappings.",
    "Effective angle/radius are mapped dataset values in this workflow and are not inferred from raw coordinates here.",
    "Source-backed semantic requirements are shown only when an existing promoted source entry matches the active query requirement.",
    `No-smash semantic scope remains ${NO_SMASH_GROUNDED_ATTACK_SCOPE}.`,
    "Movement semantics remain limited to promoted Standing, Walking, Crouching, Running, Dashing, and Airborne source-backed movement contexts."
  ];
}

function formatRange(range: {
  min?: number | undefined;
  max?: number | undefined;
}): string {
  if (range.min !== undefined && range.max !== undefined) {
    return `${formatNumber(range.min)} to ${formatNumber(range.max)}`;
  }

  if (range.min !== undefined) {
    return `>= ${formatNumber(range.min)}`;
  }

  return `<= ${formatNumber(range.max ?? 0)}`;
}

function formatId(value: string): string {
  return value
    .split(/[_-]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatInputSource(inputSource: SingleSlotQuery["input_source"]): string {
  if (inputSource === "LEFT_STICK") {
    return "Left stick";
  }

  return inputSource;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 3
  }).format(value);
}
