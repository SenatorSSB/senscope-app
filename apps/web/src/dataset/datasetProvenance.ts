import type { IndexedDataset } from "@senscope/dataset";
import type { CompiledSemanticSourceCandidate } from "@senscope/domain";
import { listPromotedMovementSources } from "../realization/movementOutcomeMemberships";

export type ProvenanceAvailability = "available" | "unavailable_in_runtime";

export type ProvenanceCountStatus = {
  availability: ProvenanceAvailability;
  count?: number;
};

export type DatasetProvenanceArtifactStatus = {
  artifactId: string;
  label: string;
  availability: ProvenanceAvailability;
  count?: number;
};

export type DatasetProvenanceViewModel = {
  dataset: {
    datasetId: string;
    inputSource: string;
    compiler: string;
    compilerVersion: string;
    rawMappingCount: number;
    effectiveOutputCount: number;
    derivedMetricCount: number;
  };
  artifactStatuses: readonly DatasetProvenanceArtifactStatus[];
  semanticBaseline: {
    promotedSourceCount: ProvenanceCountStatus;
    promotedMembershipCount: ProvenanceCountStatus;
    noSmashOutputIdCount: ProvenanceCountStatus;
  };
  auditBaseline: {
    availability: ProvenanceAvailability;
    promotedSourceCount?: number;
    promotedMembershipCount?: number;
    noSmashOutputIdCount?: number;
    candidatePromotionStatusCounts?: Record<string, number>;
    invariantFailureCount?: number;
  };
  candidateInventory: {
    availability: ProvenanceAvailability;
    totalCount?: number;
    candidateStatusCounts?: Record<string, number>;
    promotionStatusCounts?: Record<string, number>;
    unpromotedMapVariantIds: readonly string[];
    reviewOnlyNote: string;
  };
  scopeBoundaries: {
    noSmashScopeBoundary: string;
    observedNoSmashScope?: string;
    movementScopeBoundary: readonly string[];
    observedPromotedMovementScopes: readonly string[];
  };
  boundaryNotes: readonly string[];
};

const NO_SMASH_SCOPE_BOUNDARY =
  "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK";
const NO_SMASH_REGISTRY_ID =
  "no_smash_grounded_attacks_standing_neutral_left_stick";
const PROMOTED_MOVEMENT_SCOPE_BOUNDARY = [
  "Grounded Movements / Standing / Ground (Tap Jump Off) / LEFT_STICK",
  "Grounded Movements / Standing / Platform (Tap Jump Off) / LEFT_STICK",
  "Grounded Movements / Standing / Ground / LEFT_STICK",
  "Grounded Movements / Standing / Platform / LEFT_STICK",
  "Grounded Movements / Walking / Ground (Tap Jump Off) / LEFT_STICK",
  "Grounded Movements / Walking / Platform (Tap Jump Off) / LEFT_STICK",
  "Grounded Movements / Walking / Ground / LEFT_STICK",
  "Grounded Movements / Walking / Ground - At The Edge / LEFT_STICK",
  "Grounded Movements / Walking / Platform / LEFT_STICK",
  "Grounded Movements / Walking / Platform - At The Edge / LEFT_STICK",
  "Grounded Movements / Crouching / General (Tap Jump Off) / LEFT_STICK",
  "Grounded Movements / Crouching / General / LEFT_STICK",
  "Grounded Movements / Running / General (Tap Jump Off) / LEFT_STICK",
  "Grounded Movements / Running / General / LEFT_STICK",
  "Grounded Movements / Running / General (At The Edge) / LEFT_STICK",
  "Grounded Movements / Dashing / Dash / F15 (No Tap Jump) / LEFT_STICK",
  "Grounded Movements / Dashing / Dash / F15 (At The Edge) / LEFT_STICK",
  "Grounded Movements / Dashing / Dash / F15 / LEFT_STICK",
  "Grounded Movements / Dashing / Dash / F16 Onward (At The Edge) / LEFT_STICK",
  "Grounded Movements / Dashing / Dash / F16 Onward (No Tap Jump) / LEFT_STICK",
  "Grounded Movements / Dashing / Dash / F16 Onward / LEFT_STICK",
  "Grounded Movements / Dashing / Dash to Run / F2 to F6 (No Tap Jump) / LEFT_STICK",
  "Grounded Movements / Dashing / Dash to Run / F2 to F6 (At The Edge) / LEFT_STICK",
  "Grounded Movements / Dashing / Dash to Run / F2 to F6 / LEFT_STICK",
  "Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1 (No Tap Jump) / LEFT_STICK",
  "Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1 (At The Edge) / LEFT_STICK",
  "Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1 / LEFT_STICK",
  "Grounded Movements / Dashing / Dash to Run / Run Transition (No Tap Jump) / LEFT_STICK",
  "Grounded Movements / Dashing / Dash to Run / Run Transition (At The Edge) / LEFT_STICK",
  "Grounded Movements / Dashing / Dash to Run / Run Transition / LEFT_STICK",
  "Aerial Movements / General (Tap Jump Off) / LEFT_STICK",
  "Aerial Movements / General / LEFT_STICK",
  "Aerial Movements / Airborne / 3 - Run Off First 4F / LEFT_STICK"
] as const;

const REVIEW_ONLY_NOTE =
  "Candidate inventory is review-only and non-promoting; promotion authority remains outside app UI.";

export function buildDatasetProvenanceViewModel(
  dataset: IndexedDataset
): DatasetProvenanceViewModel {
  const optionalAvailability = dataset.optionalArtifactAvailability;
  const semanticSourcesAvailable = optionalAvailability.semanticSources;
  const semanticMembershipsAvailable = optionalAvailability.semanticMemberships;
  const semanticCandidatesAvailable = optionalAvailability.semanticSourceCandidates;
  const auditAvailable = optionalAvailability.semanticArtifactAudit;

  const noSmashMembership = semanticMembershipsAvailable
    ? dataset.getSemanticMembershipByRegistryId(NO_SMASH_REGISTRY_ID)
    : undefined;
  const noSmashSource = semanticSourcesAvailable
    ? dataset.getSemanticSourceByRegistryId(NO_SMASH_REGISTRY_ID)
    : undefined;

  const promotedMovementScopes = semanticSourcesAvailable
    ? listPromotedMovementSources(dataset).map((source) => source.scope)
    : [];

  const candidates = semanticCandidatesAvailable
    ? dataset.getSemanticSourceCandidates()
    : [];
  const promotionStatusCounts = countCandidatesBy(candidates, "promotion_status");

  const audit = auditAvailable ? dataset.semanticArtifactAudit : undefined;
  const candidateInventory = {
    availability: toAvailability(semanticCandidatesAvailable),
    unpromotedMapVariantIds: [],
    reviewOnlyNote: REVIEW_ONLY_NOTE,
    ...(semanticCandidatesAvailable
      ? {
          totalCount: candidates.length,
          candidateStatusCounts: countCandidatesBy(candidates, "candidate_status"),
          promotionStatusCounts
        }
      : {})
  };
  const auditBaseline = {
    availability: toAvailability(auditAvailable),
    ...(audit === undefined
      ? {}
      : {
          promotedSourceCount: audit.promoted_semantic_source_count,
          promotedMembershipCount: audit.promoted_semantic_membership_count,
          noSmashOutputIdCount: audit.no_smash_baseline.output_id_count,
          candidatePromotionStatusCounts: audit.promotion_status_counts,
          invariantFailureCount: audit.invariant_results.filter(
            (result) => result.status !== "passed"
          ).length
        })
  };

  return {
    dataset: {
      datasetId: dataset.datasetId,
      inputSource: dataset.inputSource,
      compiler: dataset.manifest.compiler,
      compilerVersion: dataset.manifest.compiler_version,
      rawMappingCount: dataset.rawToEffective.length,
      effectiveOutputCount: dataset.effectiveOutputs.length,
      derivedMetricCount: dataset.derivedMetrics.length
    },
    artifactStatuses: buildArtifactStatuses(dataset),
    semanticBaseline: {
      promotedSourceCount: buildCountStatus(
        semanticSourcesAvailable,
        semanticSourcesAvailable ? dataset.semanticSources.length : undefined
      ),
      promotedMembershipCount: buildCountStatus(
        semanticMembershipsAvailable,
        semanticMembershipsAvailable ? dataset.semanticMemberships.length : undefined
      ),
      noSmashOutputIdCount: buildCountStatus(
        noSmashMembership !== undefined || audit?.no_smash_baseline !== undefined,
        noSmashMembership?.output_id_count ?? audit?.no_smash_baseline.output_id_count
      )
    },
    auditBaseline,
    candidateInventory,
    scopeBoundaries: {
      noSmashScopeBoundary: NO_SMASH_SCOPE_BOUNDARY,
      ...(noSmashSource?.scope === undefined
        ? {}
        : { observedNoSmashScope: noSmashSource.scope }),
      movementScopeBoundary: PROMOTED_MOVEMENT_SCOPE_BOUNDARY,
      observedPromotedMovementScopes: promotedMovementScopes
    },
    boundaryNotes: [
      "Dataset provenance is informational and read-only in app UI.",
      "Semantic source promotion is not performed in app UI.",
      `No-smash scope remains ${NO_SMASH_SCOPE_BOUNDARY}.`,
      "Movement review uses promoted Standing including Teeter-qualified Standing, Walking including edge-qualified Walking, Crouching, Running including edge-qualified Running, Dashing including Dashing / Dash and Dash-to-run source contexts, and Airborne movement source-backed memberships.",
      "Teeter uses source_state: Standing with edge_context: TEETER as a source qualifier; it does not model entering Teeter, ledge-grab behavior, generic edge-state behavior, Dashing, or Dash-to-run.",
      "Walking, Running, Dashing / Dash, and Dash-to-run edge scopes use edge_context: AT_EDGE as a source qualifier, not a separate movement state.",
      "Running edge scope stays within Running / General (At The Edge) and does not model ledge-grab behavior, entering Running state, dash-to-run transition/history, or generic edge-state behavior.",
      "Non-edge Dashing source maps remain distinct from the Dashing edge source maps promoted for at-edge contexts.",
      "Dashing edge source maps stay within the named Dashing / Dash at-edge source context and frame window only; they do not model entering Dash state, generic Dash behavior across all frames, Dash-to-run transition behavior, run-entry history, ledge-grab behavior, generic edge-state behavior outside the named source context, or character-specific behavior.",
      "Dash-to-run source maps stay within the named Dashing / Dash to Run source context, frame window, tap-jump setting, and edge qualifier only; they remain distinct from Dashing / Dash source maps and do not model generic Dashing, generic Running, run-entry history, generic transition timing, C-stick behavior, Pro Controller behavior, or character-specific behavior.",
      "Unpromoted source-backed candidate identities are not exposed in app UI before promotion.",
      REVIEW_ONLY_NOTE
    ]
  };
}

function buildArtifactStatuses(
  dataset: IndexedDataset
): readonly DatasetProvenanceArtifactStatus[] {
  const optionalAvailability = dataset.optionalArtifactAvailability;
  const sourceInventoryCount = optionalAvailability.sourceInventory
    ? dataset.sourceInventory?.file_count ?? 0
    : undefined;

  return [
    buildArtifactStatus(
      "raw_to_effective",
      "Raw mapping records",
      "available",
      dataset.rawToEffective.length
    ),
    buildArtifactStatus(
      "effective_outputs",
      "Effective outputs",
      "available",
      dataset.effectiveOutputs.length
    ),
    buildArtifactStatus(
      "derived_metrics",
      "Derived metrics",
      "available",
      dataset.derivedMetrics.length
    ),
    buildArtifactStatus(
      "semantic_sources",
      "Semantic sources artifact",
      toAvailability(optionalAvailability.semanticSources),
      optionalAvailability.semanticSources ? dataset.semanticSources.length : undefined
    ),
    buildArtifactStatus(
      "semantic_memberships",
      "Semantic memberships artifact",
      toAvailability(optionalAvailability.semanticMemberships),
      optionalAvailability.semanticMemberships
        ? dataset.semanticMemberships.length
        : undefined
    ),
    buildArtifactStatus(
      "semantic_source_candidates",
      "Semantic source candidates artifact",
      toAvailability(optionalAvailability.semanticSourceCandidates),
      optionalAvailability.semanticSourceCandidates
        ? dataset.semanticSourceCandidates.length
        : undefined
    ),
    buildArtifactStatus(
      "semantic_artifact_audit",
      "Semantic artifact audit",
      toAvailability(optionalAvailability.semanticArtifactAudit)
    ),
    buildArtifactStatus(
      "map_variants",
      "Map variants",
      toAvailability(optionalAvailability.mapVariants),
      optionalAvailability.mapVariants ? dataset.mapVariants.length : undefined
    ),
    buildArtifactStatus(
      "resolved_outcome_lookups",
      "Resolved outcome lookups",
      toAvailability(optionalAvailability.resolvedOutcomeLookups),
      optionalAvailability.resolvedOutcomeLookups
        ? dataset.resolvedOutcomeLookups.length
        : undefined
    ),
    buildArtifactStatus(
      "semantic_fixture_results",
      "Semantic fixture results",
      toAvailability(optionalAvailability.semanticFixtureResults),
      optionalAvailability.semanticFixtureResults
        ? dataset.semanticFixtureResults.length
        : undefined
    ),
    buildArtifactStatus(
      "source_inventory",
      "Source inventory",
      toAvailability(optionalAvailability.sourceInventory),
      sourceInventoryCount
    )
  ];
}

function toAvailability(available: boolean): ProvenanceAvailability {
  return available ? "available" : "unavailable_in_runtime";
}

function buildCountStatus(
  available: boolean,
  count: number | undefined
): ProvenanceCountStatus {
  return count === undefined
    ? { availability: toAvailability(available) }
    : { availability: toAvailability(available), count };
}

function buildArtifactStatus(
  artifactId: string,
  label: string,
  availability: ProvenanceAvailability,
  count?: number
): DatasetProvenanceArtifactStatus {
  return count === undefined
    ? {
        artifactId,
        label,
        availability
      }
    : {
        artifactId,
        label,
        availability,
        count
      };
}

function countCandidatesBy(
  candidates: readonly CompiledSemanticSourceCandidate[],
  field: "candidate_status" | "promotion_status"
): Record<string, number> {
  const counts: Record<string, number> = {};

  for (const candidate of candidates) {
    const key = candidate[field];
    counts[key] = (counts[key] ?? 0) + 1;
  }

  return counts;
}
