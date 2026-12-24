import type { IndexedDataset } from "@senscope/dataset";
import type {
  RawCoord,
  ScalarMetricId,
  SingleSlotCandidate,
  SingleSlotHardConstraint,
  SingleSlotQuery,
  SingleSlotResult
} from "@senscope/domain";
import {
  getRequirementSemanticSources,
  type RequirementSemanticSourceRegistryEntry
} from "../realization/requirementSemanticSourceRegistry";
import { inspectedScalarMetricIds } from "../viewer";
import { formatDirectionLabel } from "./presets";
import { buildCandidateRankingExplanation } from "./solverRankingExplanation";

export type ExplanationStatus = "pass" | "fail" | "neutral";

export type ExplanationSummaryItem = {
  label: string;
  value: string;
};

export type ExplanationRow = {
  id: string;
  label: string;
  value: string;
  status?: ExplanationStatus;
  detail?: string | undefined;
  note?: string | undefined;
};

export type CandidateExplanationViewModel = {
  heading: string;
  summaryItems: readonly ExplanationSummaryItem[];
  eligibilityRows: readonly ExplanationRow[];
  effectiveRows: readonly ExplanationRow[];
  scalarMetricRows: readonly ExplanationRow[];
  hardConstraintRows: readonly ExplanationRow[];
  semanticRequirementRows: readonly ExplanationRow[];
  objectiveRows: readonly ExplanationRow[];
  rankingSummary: string;
  rankingTieBreakerNote: string;
  caveats: readonly string[];
  resultNotes: readonly string[];
};

export function buildCandidateExplanationViewModel({
  candidate,
  dataset,
  query,
  result
}: {
  candidate: SingleSlotCandidate;
  dataset: IndexedDataset;
  query: SingleSlotQuery;
  result: SingleSlotResult;
}): CandidateExplanationViewModel {
  const rankIndex = result.candidates.findIndex((resultCandidate) =>
    rawCoordsEqual(resultCandidate.raw_coord, candidate.raw_coord)
  );
  const outputId =
    candidate.output_id ?? dataset.getOutputIdForRawCoord(candidate.raw_coord);
  const effectiveOutput =
    outputId === undefined ? undefined : dataset.getEffectiveOutput(outputId);
  const rawSourceCount =
    outputId === undefined
      ? undefined
      : dataset.getRawSourcesForOutput(outputId).length;
  const ranking = buildCandidateRankingExplanation({
    candidate,
    query
  });
  const objectiveNotesById = new Map(
    candidate.objective_results.map((resultRow) => [
      resultRow.objective_id,
      resultRow.note
    ])
  );
  const hardConstraintCount = candidate.hard_constraint_results.length;
  const satisfiedHardConstraintCount = candidate.hard_constraint_results.filter(
    (constraintResult) => constraintResult.satisfied
  ).length;
  const semanticSourcesByMapVariant = mapSemanticSourcesByMapVariant(
    getRequirementSemanticSources({ dataset })
  );

  return {
    heading: `Candidate ${formatRawCoord(candidate.raw_coord)}`,
    summaryItems: [
      {
        label: "Rank",
        value: rankIndex === -1 ? "Not ranked" : `${rankIndex + 1} of ${result.candidates.length}`
      },
      {
        label: "Target direction",
        value: formatDirectionLabel(result.target_direction_key)
      },
      {
        label: "Raw coordinate",
        value: formatRawCoord(candidate.raw_coord)
      },
      {
        label: "Output ID",
        value: outputId ?? "Unavailable"
      },
      {
        label: "Total score",
        value: formatNumber(candidate.total_score)
      },
      {
        label: "Result set",
        value: `${formatInteger(result.feasible_count)} feasible / ${formatInteger(
          result.candidates_evaluated
        )} evaluated`
      }
    ],
    eligibilityRows: [
      {
        id: "eligibility",
        label: "Eligibility",
        value: candidate.feasible ? "Accepted" : "Rejected",
        status: candidate.feasible ? "pass" : "fail",
        detail: candidate.feasible
          ? "Candidate satisfied all hard constraints for this query."
          : "Candidate did not satisfy all hard constraints for this query."
      },
      {
        id: "ranked-presence",
        label: "Shown in ranked feasible set",
        value: rankIndex === -1 ? "No" : "Yes",
        status: rankIndex === -1 ? "fail" : "pass",
        detail:
          rankIndex === -1
            ? "Candidate is not present in the ranked feasible result list."
            : rankIndex === 0
              ? "Candidate is the top-ranked feasible result for this query run."
              : `Candidate is ranked ${rankIndex + 1} of ${result.candidates.length} feasible results.`
      },
      {
        id: "hard-constraint-pass-count",
        label: "Hard constraints satisfied",
        value: `${satisfiedHardConstraintCount}/${hardConstraintCount}`,
        status:
          satisfiedHardConstraintCount === hardConstraintCount ? "pass" : "fail",
        detail:
          hardConstraintCount === 0
            ? "No hard constraints were configured."
            : "Accepted candidates must satisfy every hard constraint."
      }
    ],
    effectiveRows: [
      {
        id: "effective-x-y",
        label: "Effective x/y",
        value:
          effectiveOutput === undefined
            ? "Unavailable"
            : `(${formatNumber(effectiveOutput.effective_x)}, ${formatNumber(
                effectiveOutput.effective_y
              )})`,
        note:
          effectiveOutput === undefined
            ? "Resolved output data was not available."
            : undefined
      },
      {
        id: "angle-value",
        label: "Angle",
        value: formatNullableNumber(effectiveOutput?.angle_value),
        detail:
          effectiveOutput === undefined
            ? undefined
            : `source: ${effectiveOutput.angle_source}`
      },
      {
        id: "radius-value",
        label: "Radius",
        value: formatNullableNumber(effectiveOutput?.radius_value),
        detail:
          effectiveOutput === undefined
            ? undefined
            : `source: ${effectiveOutput.radius_source}`
      },
      {
        id: "raw-source-count",
        label: "Raw-source count",
        value:
          rawSourceCount === undefined ? "Unavailable" : formatInteger(rawSourceCount),
        detail:
          effectiveOutput === undefined
            ? undefined
            : `uniqueness: ${effectiveOutput.uniqueness}`
      }
    ],
    scalarMetricRows: inspectedScalarMetricIds.map((metricId) =>
      buildScalarMetricRow(dataset, outputId, metricId)
    ),
    hardConstraintRows: candidate.hard_constraint_results.map((constraintResult) => {
      const constraint = query.hard_constraints.find(
        (candidateConstraint) =>
          candidateConstraint.constraint_id === constraintResult.constraint_id
      );

      return {
        id: constraintResult.constraint_id,
        label: constraint?.label ?? formatId(constraintResult.constraint_id),
        value: formatUnknownValue(constraintResult.value),
        status: constraintResult.satisfied ? "pass" : "fail",
        detail:
          constraint === undefined
            ? constraintResult.kind
            : formatHardConstraintRequirement(constraint),
        note: constraintResult.note
      };
    }),
    semanticRequirementRows: query.hard_constraints
      .filter((constraint) => constraint.kind === "resolved_outcome")
      .map((constraint) => {
        const constraintResult = candidate.hard_constraint_results.find(
          (resultRow) => resultRow.constraint_id === constraint.constraint_id
        );
        const sourceEntry = semanticSourcesByMapVariant.get(constraint.map_variant_id);

        return {
          id: constraint.constraint_id,
          label: constraint.label ?? formatId(constraint.constraint_id),
          value:
            constraintResult === undefined
              ? "Unavailable"
              : constraintResult.satisfied
                ? "Matched"
                : "Not matched",
          status:
            constraintResult === undefined
              ? "neutral"
              : constraintResult.satisfied
                ? "pass"
                : "fail",
          detail:
            sourceEntry === undefined
              ? `${constraint.map_variant_id} ${
                  constraint.operator === "EQUALS" ? "=" : "!="
                } ${constraint.outcome_label}; no promoted source-backed semantic entry matched this map variant.`
              : `${constraint.map_variant_id} ${
                  constraint.operator === "EQUALS" ? "=" : "!="
                } ${constraint.outcome_label}; source-backed scope: ${sourceEntry.scope}.`,
          note: constraintResult?.note
        } satisfies ExplanationRow;
      }),
    objectiveRows: ranking.factors.map((factor) => ({
      id: factor.id,
      label: factor.label,
      value: factor.value,
      status: factor.status === "unavailable" ? "fail" : "neutral",
      detail: factor.detail,
      note:
        objectiveNotesById.get(factor.id) ??
        (factor.status === "unavailable"
          ? "Objective result was unavailable for this candidate."
          : undefined)
    })),
    rankingSummary: ranking.summary,
    rankingTieBreakerNote: ranking.tieBreakerNote,
    caveats: candidate.notes,
    resultNotes: result.explanation.notes
  };
}

function buildScalarMetricRow(
  dataset: IndexedDataset,
  outputId: string | undefined,
  metricId: ScalarMetricId
): ExplanationRow {
  const metric =
    outputId === undefined ? undefined : dataset.getScalarMetric(outputId, metricId);

  return {
    id: metricId,
    label: formatId(metricId),
    value: formatNullableNumber(metric?.value),
    detail:
      metric === undefined
        ? undefined
        : `source: ${metric.source}; formula: ${metric.formula_id}`,
    note: metric === undefined ? "Metric was not present in the dataset." : undefined
  };
}

function formatHardConstraintRequirement(
  constraint: SingleSlotHardConstraint
): string {
  switch (constraint.kind) {
    case "raw_coord":
      return `required raw coordinate ${formatRawCoord(constraint.raw_coord)}`;
    case "raw_range":
      return `${constraint.axis} ${formatRange(constraint.range)}`;
    case "effective_range":
      return `${constraint.field} ${formatRange(constraint.range)}`;
    case "scalar_metric_range":
      return `${formatId(constraint.metric_id)} ${formatRange(constraint.range)}`;
    case "resolved_outcome":
      return `${constraint.map_variant_id} ${
        constraint.operator === "EQUALS" ? "equals" : "does not equal"
      } ${constraint.outcome_label}`;
  }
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

function formatUnknownValue(value: unknown): string {
  if (typeof value === "number") {
    return formatNumber(value);
  }

  if (value === null || value === undefined) {
    return value === null ? "Unknown" : "Unavailable";
  }

  if (isRawCoord(value)) {
    return formatRawCoord(value);
  }

  if (isResolvedOutcomeResultValue(value)) {
    return `${value.actual_outcome ?? "Unknown"} (${value.operator} ${value.expected_outcome})`;
  }

  return String(value);
}

function isResolvedOutcomeResultValue(value: unknown): value is {
  actual_outcome: string | null;
  expected_outcome: string;
  operator: string;
} {
  return (
    typeof value === "object" &&
    value !== null &&
    "actual_outcome" in value &&
    "expected_outcome" in value &&
    "operator" in value
  );
}

function formatNullableNumber(value: number | null | undefined): string {
  if (value === undefined) {
    return "Unavailable";
  }

  if (value === null) {
    return "Unknown";
  }

  return formatNumber(value);
}

function formatRawCoord(rawCoord: RawCoord): string {
  return `(${rawCoord.raw_x}, ${rawCoord.raw_y})`;
}

function formatId(value: string): string {
  return value
    .split(/[_-]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 3
  }).format(value);
}

function formatInteger(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0
  }).format(value);
}

function mapSemanticSourcesByMapVariant(
  entries: readonly RequirementSemanticSourceRegistryEntry[]
): ReadonlyMap<string, RequirementSemanticSourceRegistryEntry> {
  const byMapVariant = new Map<string, RequirementSemanticSourceRegistryEntry>();

  for (const entry of [...entries].sort((left, right) =>
    left.registryId.localeCompare(right.registryId)
  )) {
    if (!byMapVariant.has(entry.mapVariantId)) {
      byMapVariant.set(entry.mapVariantId, entry);
    }
  }

  return byMapVariant;
}

function rawCoordsEqual(left: RawCoord, right: RawCoord): boolean {
  return left.raw_x === right.raw_x && left.raw_y === right.raw_y;
}

function isRawCoord(value: unknown): value is RawCoord {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  return "raw_x" in value && "raw_y" in value;
}
