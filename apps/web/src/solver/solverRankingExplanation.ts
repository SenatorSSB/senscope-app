import type {
  SingleSlotCandidate,
  SingleSlotObjectiveResult,
  SingleSlotQuery,
  SingleSlotSoftObjective
} from "@senscope/domain";
import { formatNumericSource, formatObjectiveGoal } from "./proQuery";

export type CandidateRankingFactorStatus = "available" | "unavailable";

export type CandidateRankingFactor = {
  id: string;
  label: string;
  value: string;
  detail: string;
  status: CandidateRankingFactorStatus;
};

export type CandidateRankingExplanationStatus =
  | "available"
  | "unavailable"
  | "not_applicable";

export type CandidateRankingExplanation = {
  status: CandidateRankingExplanationStatus;
  summary: string;
  factors: readonly CandidateRankingFactor[];
  tieBreakerNote: string;
};

const TIE_BREAKER_NOTE =
  "Tie-break order after total score: lower raw_x, then lower raw_y, then output_id lexical order.";

export function buildCandidateRankingExplanation(args: {
  candidate: SingleSlotCandidate;
  query: SingleSlotQuery;
}): CandidateRankingExplanation {
  if (args.query.soft_objectives.length === 0) {
    return {
      status: "not_applicable",
      summary:
        "No soft objectives were configured for this query. Ranking falls back to deterministic tie-break ordering among feasible candidates.",
      factors: [],
      tieBreakerNote: TIE_BREAKER_NOTE
    };
  }

  if (args.candidate.objective_results.length === 0) {
    return {
      status: "unavailable",
      summary:
        "Ranking details unavailable: this candidate did not include objective result values for the active soft objectives.",
      factors: args.query.soft_objectives.map((objective) =>
        unavailableFactor(objective)
      ),
      tieBreakerNote: TIE_BREAKER_NOTE
    };
  }

  const factors = args.query.soft_objectives.map((objective) =>
    toRankingFactor(
      objective,
      args.candidate.objective_results.find(
        (result) => result.objective_id === objective.objective_id
      )
    )
  );
  const missingFactors = factors.some((factor) => factor.status === "unavailable");

  return {
    status: missingFactors ? "unavailable" : "available",
    summary: missingFactors
      ? "Ranking details are partially unavailable because one or more objective result values were missing."
      : "Soft objectives contributed deterministic per-objective scores; higher total score ranks earlier within this query scope.",
    factors,
    tieBreakerNote: TIE_BREAKER_NOTE
  };
}

function toRankingFactor(
  objective: SingleSlotSoftObjective,
  result: SingleSlotObjectiveResult | undefined
): CandidateRankingFactor {
  if (result === undefined) {
    return unavailableFactor(objective);
  }

  if (result.value === null || result.value === undefined) {
    return unavailableObjectiveResultFactor(objective, result);
  }

  return {
    id: objective.objective_id,
    label: objective.label ?? formatId(objective.objective_id),
    value: formatNullableNumber(result.value),
    detail: `${formatObjectiveRequirement(objective)}; weight ${formatNumber(
      result.weight
    )}; contribution ${formatNumber(result.score)}`,
    status: "available"
  };
}

function unavailableFactor(objective: SingleSlotSoftObjective): CandidateRankingFactor {
  return {
    id: objective.objective_id,
    label: objective.label ?? formatId(objective.objective_id),
    value: "Unavailable",
    detail: `${formatObjectiveRequirement(objective)}; objective result was not present.`,
    status: "unavailable"
  };
}

function unavailableObjectiveResultFactor(
  objective: SingleSlotSoftObjective,
  result: SingleSlotObjectiveResult
): CandidateRankingFactor {
  const note = result.note === undefined ? "" : `; note: ${result.note}`;

  return {
    id: objective.objective_id,
    label: objective.label ?? formatId(objective.objective_id),
    value: "Unavailable",
    detail: `${formatObjectiveRequirement(objective)}; weight ${formatNumber(
      result.weight
    )}; contribution ${formatNumber(result.score)}; objective result value was unavailable${note}`,
    status: "unavailable"
  };
}

function formatObjectiveRequirement(objective: SingleSlotSoftObjective): string {
  const source = formatNumericSource(objective.source);
  if (objective.goal === "TARGET") {
    return `Target ${source} = ${formatNumber(objective.target_value)}`;
  }

  return `${formatObjectiveGoal(objective.goal)} ${source}`;
}

function formatNullableNumber(value: number | null | undefined): string {
  if (value === undefined) {
    return "Missing";
  }

  if (value === null) {
    return "Unknown";
  }

  return formatNumber(value);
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
