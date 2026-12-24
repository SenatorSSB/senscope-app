import type { IndexedDataset } from "@senscope/dataset";
import type { RawCoord } from "@senscope/domain";
import {
  getStandingGroundedMovementOutcomeMembership,
  listPromotedStandingGroundedMovementSources
} from "./standingGroundedMovementOutcomeMemberships";
import type { StandingGroundedMovementOutcomeRequirement } from "./standingGroundedMovementOutcomeRequirements";

export type StandingGroundedMovementMembershipSetOperationDiagnostic = {
  severity: "warning" | "error";
  code:
    | "empty_requirement_list"
    | "empty_include_requirement_list"
    | "source_missing"
    | "membership_missing"
    | "output_universe_unavailable"
    | "raw_mapping_unavailable"
    | "raw_mapping_output_unknown";
  message: string;
  requirement_id?: string;
  registry_id?: string;
  source_outcome_label?: string;
};

export type MovementRequirementOutputIdCount = {
  requirementId: string;
  registryId: string;
  sourceOutcomeLabel: string;
  operator: "IN" | "NOT_IN";
  known: boolean;
  outputIdCount: number;
};

export type StandingGroundedMovementMembershipSetSummary = {
  requirementCount: number;
  knownMembershipCount: number;
  outputIdCount: number;
  outputIds: readonly string[];
  perRequirementOutputIdCounts: readonly MovementRequirementOutputIdCount[];
  diagnostics: readonly StandingGroundedMovementMembershipSetOperationDiagnostic[];
  limitations: readonly string[];
};

export type StandingGroundedMovementRequirementOverlapSummary = {
  requirementCount: number;
  knownMembershipCount: number;
  missingMembershipDiagnostics: readonly StandingGroundedMovementMembershipSetOperationDiagnostic[];
  intersectionOutputIdCount: number;
  unionOutputIdCount: number;
  sampleIntersectionOutputIds: readonly string[];
  sampleUnionOutputIds: readonly string[];
  perRequirementOutputIdCounts: readonly MovementRequirementOutputIdCount[];
  rawIntersectionMatchedCount: number;
  sampleIntersectionRawCoords: readonly RawCoord[];
  diagnostics: readonly StandingGroundedMovementMembershipSetOperationDiagnostic[];
  limitations: readonly string[];
};

type ResolvedRequirementMembershipSet = {
  requirement: StandingGroundedMovementOutcomeRequirement;
  outputIds: Set<string> | undefined;
  diagnostics: readonly StandingGroundedMovementMembershipSetOperationDiagnostic[];
};

const defaultSampleLimit = 8;
const overlapRawSampleLimit = 6;

export function intersectMovementOutcomeMemberships(
  dataset: IndexedDataset,
  requirements: readonly StandingGroundedMovementOutcomeRequirement[]
): StandingGroundedMovementMembershipSetSummary {
  if (requirements.length === 0) {
    return {
      requirementCount: 0,
      knownMembershipCount: 0,
      outputIdCount: 0,
      outputIds: [],
      perRequirementOutputIdCounts: [],
      diagnostics: [
        {
          severity: "error",
          code: "empty_requirement_list",
          message: "Movement membership intersection requires at least one requirement."
        }
      ],
      limitations: defaultLimitations()
    };
  }

  const resolved = requirements.map((requirement) =>
    resolveRequirementMembershipSet(dataset, requirement)
  );
  const knownSets = resolved.filter(
    (entry): entry is ResolvedRequirementMembershipSet & { outputIds: Set<string> } =>
      entry.outputIds !== undefined
  );
  const diagnostics = resolved.flatMap((entry) => entry.diagnostics);
  const outputIds =
    knownSets.length === 0
      ? []
      : Array.from(
          knownSets
            .slice(1)
            .reduce(
              (intersection, current) =>
                new Set(
                  Array.from(intersection).filter((outputId) =>
                    current.outputIds.has(outputId)
                  )
                ),
              new Set(knownSets[0]!.outputIds)
            )
        ).sort();

  return {
    requirementCount: requirements.length,
    knownMembershipCount: knownSets.length,
    outputIdCount: outputIds.length,
    outputIds,
    perRequirementOutputIdCounts: resolved.map(buildRequirementOutputCountRow),
    diagnostics,
    limitations: defaultLimitations()
  };
}

export function unionMovementOutcomeMemberships(
  dataset: IndexedDataset,
  requirements: readonly StandingGroundedMovementOutcomeRequirement[]
): StandingGroundedMovementMembershipSetSummary {
  if (requirements.length === 0) {
    return {
      requirementCount: 0,
      knownMembershipCount: 0,
      outputIdCount: 0,
      outputIds: [],
      perRequirementOutputIdCounts: [],
      diagnostics: [
        {
          severity: "error",
          code: "empty_requirement_list",
          message: "Movement membership union requires at least one requirement."
        }
      ],
      limitations: defaultLimitations()
    };
  }

  const resolved = requirements.map((requirement) =>
    resolveRequirementMembershipSet(dataset, requirement)
  );
  const diagnostics = resolved.flatMap((entry) => entry.diagnostics);
  const union = new Set<string>();

  for (const entry of resolved) {
    if (entry.outputIds === undefined) {
      continue;
    }
    for (const outputId of entry.outputIds) {
      union.add(outputId);
    }
  }

  const outputIds = Array.from(union).sort();
  return {
    requirementCount: requirements.length,
    knownMembershipCount: resolved.filter((entry) => entry.outputIds !== undefined).length,
    outputIdCount: outputIds.length,
    outputIds,
    perRequirementOutputIdCounts: resolved.map(buildRequirementOutputCountRow),
    diagnostics,
    limitations: defaultLimitations()
  };
}

export function differenceMovementOutcomeMemberships(
  dataset: IndexedDataset,
  includeRequirements: readonly StandingGroundedMovementOutcomeRequirement[],
  excludeRequirements: readonly StandingGroundedMovementOutcomeRequirement[]
): StandingGroundedMovementMembershipSetSummary {
  if (includeRequirements.length === 0) {
    return {
      requirementCount: 0,
      knownMembershipCount: 0,
      outputIdCount: 0,
      outputIds: [],
      perRequirementOutputIdCounts: [],
      diagnostics: [
        {
          severity: "error",
          code: "empty_include_requirement_list",
          message:
            "Movement membership difference requires at least one include requirement."
        }
      ],
      limitations: [
        ...defaultLimitations(),
        "Difference computes include-intersection minus exclude-union."
      ]
    };
  }

  const includeIntersection = intersectMovementOutcomeMemberships(
    dataset,
    includeRequirements
  );
  const excludeUnion =
    excludeRequirements.length === 0
      ? ({
          requirementCount: 0,
          knownMembershipCount: 0,
          outputIdCount: 0,
          outputIds: [],
          perRequirementOutputIdCounts: [],
          diagnostics: [],
          limitations: defaultLimitations()
        } satisfies StandingGroundedMovementMembershipSetSummary)
      : unionMovementOutcomeMemberships(dataset, excludeRequirements);

  const excluded = new Set(excludeUnion.outputIds);
  const outputIds = includeIntersection.outputIds
    .filter((outputId) => !excluded.has(outputId))
    .sort();

  return {
    requirementCount: includeRequirements.length + excludeRequirements.length,
    knownMembershipCount:
      includeIntersection.knownMembershipCount + excludeUnion.knownMembershipCount,
    outputIdCount: outputIds.length,
    outputIds,
    perRequirementOutputIdCounts: [
      ...includeIntersection.perRequirementOutputIdCounts,
      ...excludeUnion.perRequirementOutputIdCounts
    ],
    diagnostics: [...includeIntersection.diagnostics, ...excludeUnion.diagnostics],
    limitations: [
      ...defaultLimitations(),
      "Difference computes include-intersection minus exclude-union."
    ]
  };
}

export function summarizeMovementRequirementOverlap(
  dataset: IndexedDataset,
  requirements: readonly StandingGroundedMovementOutcomeRequirement[]
): StandingGroundedMovementRequirementOverlapSummary {
  const intersection = intersectMovementOutcomeMemberships(dataset, requirements);
  const union = unionMovementOutcomeMemberships(dataset, requirements);
  const diagnostics = dedupeDiagnostics([
    ...intersection.diagnostics,
    ...union.diagnostics
  ]);
  const overlapRawSummary = summarizeIntersectionRawCoords(dataset, intersection.outputIds);
  const overlapDiagnostics = dedupeDiagnostics([
    ...diagnostics,
    ...overlapRawSummary.diagnostics
  ]);

  return {
    requirementCount: requirements.length,
    knownMembershipCount: intersection.knownMembershipCount,
    missingMembershipDiagnostics: diagnostics.filter((diagnostic) =>
      [
        "source_missing",
        "membership_missing",
        "output_universe_unavailable",
        "empty_requirement_list"
      ].includes(diagnostic.code)
    ),
    intersectionOutputIdCount: intersection.outputIdCount,
    unionOutputIdCount: union.outputIdCount,
    sampleIntersectionOutputIds: intersection.outputIds.slice(0, defaultSampleLimit),
    sampleUnionOutputIds: union.outputIds.slice(0, defaultSampleLimit),
    perRequirementOutputIdCounts: intersection.perRequirementOutputIdCounts,
    rawIntersectionMatchedCount: overlapRawSummary.matchedRawCoordCount,
    sampleIntersectionRawCoords: overlapRawSummary.sampleRawCoords,
    diagnostics: overlapDiagnostics,
    limitations: [
      ...defaultLimitations(),
      "Overlap summary compares source-backed output_id memberships only; not stateful movement logic."
    ]
  };
}

function resolveRequirementMembershipSet(
  dataset: IndexedDataset,
  requirement: StandingGroundedMovementOutcomeRequirement
): ResolvedRequirementMembershipSet {
  const source = listPromotedStandingGroundedMovementSources(dataset).find(
    (candidate) => candidate.registryId === requirement.registry_id
  );
  if (source === undefined) {
    return {
      requirement,
      outputIds: undefined,
      diagnostics: [
        {
          severity: "error",
          code: "source_missing",
          message:
            `Movement requirement ${requirement.requirement_id} references missing source registry_id ${requirement.registry_id}.`,
          requirement_id: requirement.requirement_id,
          registry_id: requirement.registry_id,
          source_outcome_label: requirement.source_outcome_label
        }
      ]
    };
  }

  const membership = getStandingGroundedMovementOutcomeMembership(
    dataset,
    requirement.registry_id,
    requirement.source_outcome_label
  );
  if (membership === undefined) {
    return {
      requirement,
      outputIds: undefined,
      diagnostics: [
        {
          severity: "error",
          code: "membership_missing",
          message:
            `Movement requirement ${requirement.requirement_id} references missing source_outcome_label ${requirement.source_outcome_label} for registry_id ${requirement.registry_id}.`,
          requirement_id: requirement.requirement_id,
          registry_id: requirement.registry_id,
          source_outcome_label: requirement.source_outcome_label
        }
      ]
    };
  }

  if (requirement.operator === "IN") {
    return {
      requirement,
      outputIds: new Set(membership.output_ids),
      diagnostics: []
    };
  }

  const universe = collectDatasetOutputUniverse(dataset);
  if (universe === undefined) {
    return {
      requirement,
      outputIds: undefined,
      diagnostics: [
        {
          severity: "error",
          code: "output_universe_unavailable",
          message:
            `Movement requirement ${requirement.requirement_id} uses NOT_IN semantics but dataset output_id universe is unavailable.`,
          requirement_id: requirement.requirement_id,
          registry_id: requirement.registry_id,
          source_outcome_label: requirement.source_outcome_label
        }
      ]
    };
  }

  const excludedOutputIds = new Set(membership.output_ids);
  return {
    requirement,
    outputIds: new Set(
      universe.filter((outputId) => !excludedOutputIds.has(outputId))
    ),
    diagnostics: []
  };
}

function buildRequirementOutputCountRow(
  entry: ResolvedRequirementMembershipSet
): MovementRequirementOutputIdCount {
  return {
    requirementId: entry.requirement.requirement_id,
    registryId: entry.requirement.registry_id,
    sourceOutcomeLabel: entry.requirement.source_outcome_label,
    operator: entry.requirement.operator,
    known: entry.outputIds !== undefined,
    outputIdCount: entry.outputIds?.size ?? 0
  };
}

function collectDatasetOutputUniverse(
  dataset: IndexedDataset
): readonly string[] | undefined {
  if (Array.isArray(dataset.effectiveOutputs)) {
    return dataset.effectiveOutputs.map((output) => output.output_id);
  }

  const effectiveOutputById = dataset.indexes?.effectiveOutputById;
  if (effectiveOutputById instanceof Map) {
    return Array.from(effectiveOutputById.keys());
  }

  return undefined;
}

function summarizeIntersectionRawCoords(
  dataset: IndexedDataset,
  intersectionOutputIds: readonly string[]
): {
  matchedRawCoordCount: number;
  sampleRawCoords: readonly RawCoord[];
  diagnostics: readonly StandingGroundedMovementMembershipSetOperationDiagnostic[];
} {
  if (!Array.isArray((dataset as { rawToEffective?: unknown }).rawToEffective)) {
    return {
      matchedRawCoordCount: 0,
      sampleRawCoords: [],
      diagnostics: [
        {
          severity: "warning",
          code: "raw_mapping_unavailable",
          message:
            "Raw mapping is unavailable; overlap summary includes output_id counts only."
        }
      ]
    };
  }

  const intersectionSet = new Set(intersectionOutputIds);
  const rawMappings = dataset.rawToEffective;
  const sampleRawCoords: RawCoord[] = [];
  const unknownOutputIds = new Set<string>();
  let matchedRawCoordCount = 0;

  for (const mapping of rawMappings) {
    if (!intersectionSet.has(mapping.output_id)) {
      continue;
    }

    if (
      typeof dataset.getEffectiveOutput === "function" &&
      dataset.getEffectiveOutput(mapping.output_id) === undefined
    ) {
      unknownOutputIds.add(mapping.output_id);
      continue;
    }

    matchedRawCoordCount += 1;
    if (sampleRawCoords.length < overlapRawSampleLimit) {
      sampleRawCoords.push({
        raw_x: mapping.raw_x,
        raw_y: mapping.raw_y
      });
    }
  }

  const diagnostics: StandingGroundedMovementMembershipSetOperationDiagnostic[] = [];
  if (unknownOutputIds.size > 0) {
    diagnostics.push({
      severity: "warning",
      code: "raw_mapping_output_unknown",
      message:
        `Encountered ${unknownOutputIds.size} raw mapping output_id value(s) missing from effective outputs while summarizing overlap.`
    });
  }

  return {
    matchedRawCoordCount,
    sampleRawCoords,
    diagnostics
  };
}

function defaultLimitations(): readonly string[] {
  return [
    "Set operations are computed on source-backed output_id memberships only.",
    "Set operations do not infer stateful/manual movement behavior.",
    "Samples are capped for report display and are not full candidate exports."
  ];
}

function dedupeDiagnostics(
  diagnostics: readonly StandingGroundedMovementMembershipSetOperationDiagnostic[]
): readonly StandingGroundedMovementMembershipSetOperationDiagnostic[] {
  const seen = new Set<string>();
  const deduped: StandingGroundedMovementMembershipSetOperationDiagnostic[] = [];

  for (const diagnostic of diagnostics) {
    const key = `${diagnostic.severity}:${diagnostic.code}:${diagnostic.message}:${diagnostic.requirement_id ?? "none"}`;
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    deduped.push(diagnostic);
  }

  return deduped;
}
