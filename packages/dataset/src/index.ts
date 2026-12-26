import {
  compilerManifestSchema,
  derivedMetricsArtifactSchema,
  effectiveEquivalenceArtifactSchema,
  effectiveOutputsArtifactSchema,
  fixtureResultsArtifactSchema,
  mapVariantsArtifactSchema,
  rawToEffectiveArtifactSchema,
  resolvedOutcomeLookupsArtifactSchema,
  ruleLegendsArtifactSchema,
  semanticSourceCandidatesArtifactSchema,
  semanticArtifactAuditSchema,
  semanticSourcesArtifactSchema,
  semanticFixtureResultsArtifactSchema,
  semanticMembershipsArtifactSchema,
  semanticValidationResultsArtifactSchema,
  sourceInventorySchema,
  type CompilerManifest,
  type DerivedMetricsArtifact,
  type DerivedScalarMetric,
  type EffectiveEquivalenceArtifact,
  type EffectiveOutput,
  type EffectiveOutputsArtifact,
  type FixtureResultsArtifact,
  type MapVariant,
  type MapVariantsArtifact,
  type RawCoord,
  type RawToEffectiveArtifact,
  type ResolvedOutcomeLookup,
  type ResolvedOutcomeLookupsArtifact,
  type RuleLegendEntry,
  type RuleLegendsArtifact,
  type CompiledSemanticSourceCandidate,
  type CompiledSemanticSource,
  type CompiledSemanticMembership,
  type ScalarMetricId,
  type SemanticSourceCandidatesArtifact,
  type SemanticArtifactAudit,
  type SemanticMembershipsArtifact,
  type SemanticSourcesArtifact,
  type SemanticValidationResultsArtifact,
  type SemanticFixtureResult,
  type SemanticFixtureResultsArtifact,
  type SourceInventory,
  type StickInputSource
} from "@senscope/domain";

export const datasetPackageName = "@senscope/dataset";

export { loadRightStickGeometryBundle, type RightStickGeometryBundle } from "./rightStickGeometry.js";
export {
  loadRightStickStandingCSmashGameplayBundle,
  type RightStickStandingCSmashGameplayBundle
} from "./rightStickStandingCSmash.js";
export {
  loadRightStickParameterProjectionsBundle,
  type RightStickParameterProjectionsBundle
} from "./rightStickParameterProjections.js";

export type ParsedDatasetBundle = {
  manifest: unknown;
  effectiveOutputs: unknown;
  rawToEffective: unknown;
  effectiveEquivalence: unknown;
  derivedMetrics: unknown;
  fixtureResults: unknown;
  ruleLegends?: unknown;
  mapVariants?: unknown;
  resolvedOutcomeLookups?: unknown;
  semanticFixtureResults?: unknown;
  semanticSources?: unknown;
  semanticMemberships?: unknown;
  semanticSourceCandidates?: unknown;
  semanticArtifactAudit?: unknown;
  semanticValidationResults?: unknown;
  sourceInventory?: unknown;
};

export type OptionalArtifactAvailability = {
  ruleLegends: boolean;
  mapVariants: boolean;
  resolvedOutcomeLookups: boolean;
  semanticFixtureResults: boolean;
  semanticSources: boolean;
  semanticMemberships: boolean;
  semanticSourceCandidates: boolean;
  semanticArtifactAudit: boolean;
  semanticValidationResults: boolean;
  sourceInventory: boolean;
};

export type LoadedDataset = {
  datasetId: string;
  inputSource: StickInputSource;
  manifest: CompilerManifest;
  effectiveOutputs: EffectiveOutputsArtifact["effective_outputs"];
  rawToEffective: RawToEffectiveArtifact["raw_to_effective"];
  effectiveEquivalence: EffectiveEquivalenceArtifact["effective_equivalence"];
  derivedMetrics: DerivedMetricsArtifact["metrics"];
  workbookMagnitudeVerification: DerivedMetricsArtifact["workbook_magnitude_verification"];
  fixtureResults: FixtureResultsArtifact["fixture_results"];
  ruleLegends: RuleLegendsArtifact["rule_legends"];
  mapVariants: MapVariant[];
  resolvedOutcomeLookups: ResolvedOutcomeLookupsArtifact["resolved_outcome_lookups"];
  semanticFixtureResults: SemanticFixtureResultsArtifact["semantic_fixture_results"];
  semanticSources: SemanticSourcesArtifact["semantic_sources"];
  semanticMemberships: SemanticMembershipsArtifact["semantic_memberships"];
  semanticSourceCandidates:
    SemanticSourceCandidatesArtifact["semantic_source_candidates"];
  semanticArtifactAudit?: SemanticArtifactAudit;
  semanticValidationResults:
    SemanticValidationResultsArtifact["semantic_validation_results"];
  optionalArtifactAvailability: OptionalArtifactAvailability;
  sourceInventory?: SourceInventory;
};

export type RawCoordLookup = {
  raw_x: number;
  raw_y: number;
};

export type DatasetIndexes = {
  rawCoordToOutputId: ReadonlyMap<string, string>;
  effectiveOutputById: ReadonlyMap<string, EffectiveOutput>;
  effectiveCoordToOutputId: ReadonlyMap<string, string>;
  rawSourcesByOutputId: ReadonlyMap<string, readonly RawCoord[]>;
  scalarMetricByOutputId: ReadonlyMap<
    string,
    ReadonlyMap<ScalarMetricId, DerivedScalarMetric>
  >;
  mapVariantById: ReadonlyMap<string, MapVariant>;
  resolvedOutcomeLookupByMapVariantId: ReadonlyMap<string, ResolvedOutcomeLookup>;
  rawOverrideByMapVariantRawCoord: ReadonlyMap<string, ReadonlyMap<string, string>>;
  ruleLegendColorByMapVariantOutcome: ReadonlyMap<string, ReadonlyMap<string, string>>;
  semanticSourceByRegistryId: ReadonlyMap<string, CompiledSemanticSource>;
  semanticSourceBySourceId: ReadonlyMap<string, CompiledSemanticSource>;
  semanticMembershipByMembershipId: ReadonlyMap<string, CompiledSemanticMembership>;
  semanticMembershipsByRegistryId: ReadonlyMap<
    string,
    readonly CompiledSemanticMembership[]
  >;
  semanticMembershipsBySourceId: ReadonlyMap<
    string,
    readonly CompiledSemanticMembership[]
  >;
  semanticSourceCandidateByCandidateId: ReadonlyMap<
    string,
    CompiledSemanticSourceCandidate
  >;
  semanticSourceCandidatesByMapVariantId: ReadonlyMap<
    string,
    readonly CompiledSemanticSourceCandidate[]
  >;
};

export type IndexedDataset = LoadedDataset & {
  indexes: DatasetIndexes;
  getOutputIdForRawCoord(rawCoord: RawCoordLookup): string | undefined;
  getOutputIdForEffectiveCoord(effectiveCoord: { effective_x: number; effective_y: number }): string | undefined;
  getEffectiveOutput(outputId: string): EffectiveOutput | undefined;
  getRawSourcesForOutput(outputId: string): readonly RawCoord[];
  getScalarMetric(
    outputId: string,
    metricId: ScalarMetricId
  ): DerivedScalarMetric | undefined;
  getMapVariants(): readonly MapVariant[];
  getMapVariant(mapVariantId: string): MapVariant | undefined;
  getResolvedOutcome(mapVariantId: string, rawCoord: RawCoordLookup): string | undefined;
  /** Region labels for coloring the map. */
  getOutcomeLabels(mapVariantId: string): readonly string[];
  /** Conditions available to searches, including each member of overlapping regions. */
  getGoalLabels(mapVariantId: string): readonly string[];
  getOutcomeGroup(mapVariantId: string, region: string): readonly string[] | undefined;
  getOutcomeColor(mapVariantId: string, outcomeLabel: string): string | undefined;
  getSemanticSourceByRegistryId(registryId: string): CompiledSemanticSource | undefined;
  getSemanticSourceBySourceId(sourceId: string): CompiledSemanticSource | undefined;
  getSemanticMembershipByRegistryId(
    registryId: string
  ): CompiledSemanticMembership | undefined;
  getSemanticMembershipBySourceId(
    sourceId: string
  ): CompiledSemanticMembership | undefined;
  getSemanticMembershipByMembershipId(
    membershipId: string
  ): CompiledSemanticMembership | undefined;
  getSemanticMembershipsByRegistryId(
    registryId: string
  ): readonly CompiledSemanticMembership[];
  getSemanticMembershipsBySourceId(
    sourceId: string
  ): readonly CompiledSemanticMembership[];
  getSemanticSourceCandidates(): readonly CompiledSemanticSourceCandidate[];
  getSemanticSourceCandidate(
    candidateId: string
  ): CompiledSemanticSourceCandidate | undefined;
  getSemanticSourceCandidatesForMapVariant(
    mapVariantId: string
  ): readonly CompiledSemanticSourceCandidate[];
};

export class DatasetValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatasetValidationError";
  }
}

export function loadParsedDatasetBundle(
  bundle: ParsedDatasetBundle
): LoadedDataset {
  const manifest = compilerManifestSchema.parse(bundle.manifest);
  const effectiveOutputs = effectiveOutputsArtifactSchema.parse(
    bundle.effectiveOutputs
  );
  const rawToEffective = rawToEffectiveArtifactSchema.parse(
    bundle.rawToEffective
  );
  const effectiveEquivalence = effectiveEquivalenceArtifactSchema.parse(
    bundle.effectiveEquivalence
  );
  const derivedMetrics = derivedMetricsArtifactSchema.parse(
    bundle.derivedMetrics
  );
  const fixtureResults = fixtureResultsArtifactSchema.parse(
    bundle.fixtureResults
  );
  const ruleLegends =
    bundle.ruleLegends === undefined
      ? { dataset_id: manifest.dataset_id, rule_legends: [] }
      : ruleLegendsArtifactSchema.parse(bundle.ruleLegends);
  const mapVariants =
    bundle.mapVariants === undefined
      ? { dataset_id: manifest.dataset_id, input_source: "LEFT_STICK" as const, map_variants: [] }
      : mapVariantsArtifactSchema.parse(bundle.mapVariants);
  const resolvedOutcomeLookups =
    bundle.resolvedOutcomeLookups === undefined
      ? {
          dataset_id: manifest.dataset_id,
          input_source: "LEFT_STICK" as const,
          resolved_outcome_lookups: []
        }
      : resolvedOutcomeLookupsArtifactSchema.parse(bundle.resolvedOutcomeLookups);
  const semanticFixtureResults =
    bundle.semanticFixtureResults === undefined
      ? { dataset_id: manifest.dataset_id, semantic_fixture_results: [] }
      : semanticFixtureResultsArtifactSchema.parse(bundle.semanticFixtureResults);
  const semanticSources =
    bundle.semanticSources === undefined
      ? {
          dataset_id: manifest.dataset_id,
          input_source: "LEFT_STICK" as const,
          semantic_sources: []
        }
      : semanticSourcesArtifactSchema.parse(bundle.semanticSources);
  const semanticMemberships =
    bundle.semanticMemberships === undefined
      ? {
          dataset_id: manifest.dataset_id,
          input_source: "LEFT_STICK" as const,
          artifact_version: "m0.semantic_memberships.v1",
          semantic_memberships: []
        }
      : semanticMembershipsArtifactSchema.parse(bundle.semanticMemberships);
  const semanticSourceCandidates =
    bundle.semanticSourceCandidates === undefined
      ? {
          dataset_id: manifest.dataset_id,
          input_source: "LEFT_STICK" as const,
          artifact_version: "m0.semantic_source_candidates.v1",
          semantic_source_candidates: []
        }
      : semanticSourceCandidatesArtifactSchema.parse(bundle.semanticSourceCandidates);
  const semanticArtifactAudit =
    bundle.semanticArtifactAudit === undefined
      ? undefined
      : semanticArtifactAuditSchema.parse(bundle.semanticArtifactAudit);
  const semanticValidationResults =
    bundle.semanticValidationResults === undefined
      ? {
          dataset_id: manifest.dataset_id,
          input_source: "LEFT_STICK" as const,
          semantic_validation_results: []
        }
      : semanticValidationResultsArtifactSchema.parse(
          bundle.semanticValidationResults
        );
  const sourceInventory =
    bundle.sourceInventory === undefined
      ? undefined
      : sourceInventorySchema.parse(bundle.sourceInventory);
  if (sourceInventory !== undefined) {
    validateSourceInventoryHeaders(manifest, sourceInventory);
  }
  const optionalArtifactAvailability: OptionalArtifactAvailability = {
    ruleLegends: bundle.ruleLegends !== undefined,
    mapVariants: bundle.mapVariants !== undefined,
    resolvedOutcomeLookups: bundle.resolvedOutcomeLookups !== undefined,
    semanticFixtureResults: bundle.semanticFixtureResults !== undefined,
    semanticSources: bundle.semanticSources !== undefined,
    semanticMemberships: bundle.semanticMemberships !== undefined,
    semanticSourceCandidates: bundle.semanticSourceCandidates !== undefined,
    semanticArtifactAudit: bundle.semanticArtifactAudit !== undefined,
    semanticValidationResults: bundle.semanticValidationResults !== undefined,
    sourceInventory: bundle.sourceInventory !== undefined
  };

  validateSharedDatasetId(manifest, [
    ["effectiveOutputs", effectiveOutputs.dataset_id],
    ["rawToEffective", rawToEffective.dataset_id],
    ["effectiveEquivalence", effectiveEquivalence.dataset_id],
    ["derivedMetrics", derivedMetrics.dataset_id],
    ["fixtureResults", fixtureResults.dataset_id],
    ["ruleLegends", ruleLegends.dataset_id],
    ["mapVariants", mapVariants.dataset_id],
    ["resolvedOutcomeLookups", resolvedOutcomeLookups.dataset_id],
    ["semanticFixtureResults", semanticFixtureResults.dataset_id],
    ["semanticSources", semanticSources.dataset_id],
    ["semanticMemberships", semanticMemberships.dataset_id],
    ["semanticSourceCandidates", semanticSourceCandidates.dataset_id],
    ["semanticValidationResults", semanticValidationResults.dataset_id]
  ]);
  if (semanticArtifactAudit !== undefined) {
    validateSharedDatasetId(manifest, [
      ["semanticArtifactAudit", semanticArtifactAudit.dataset_id]
    ]);
  }

  validateSharedInputSource(manifest, [
    ["effectiveOutputs", effectiveOutputs.input_source],
    ["rawToEffective", rawToEffective.input_source],
    ["effectiveEquivalence", effectiveEquivalence.input_source],
    ["derivedMetrics", derivedMetrics.input_source],
    ["mapVariants", mapVariants.input_source],
    ["resolvedOutcomeLookups", resolvedOutcomeLookups.input_source],
    ["semanticSources", semanticSources.input_source],
    ["semanticMemberships", semanticMemberships.input_source],
    ["semanticSourceCandidates", semanticSourceCandidates.input_source],
    ["semanticValidationResults", semanticValidationResults.input_source]
  ]);
  if (semanticArtifactAudit !== undefined) {
    validateSharedInputSource(manifest, [
      ["semanticArtifactAudit", semanticArtifactAudit.input_source]
    ]);
  }

  validateSemanticArtifactAuditAggregates(
    semanticArtifactAudit,
    semanticSources,
    semanticMemberships,
    semanticSourceCandidates,
    optionalArtifactAvailability
  );

  validateRecordInputSources(
    manifest.input_source,
    effectiveOutputs,
    rawToEffective
  );
  validateManifestCounts(
    manifest,
    effectiveOutputs,
    rawToEffective,
    derivedMetrics,
    fixtureResults
  );

  const loadedDataset: LoadedDataset = {
    datasetId: manifest.dataset_id,
    inputSource: manifest.input_source,
    manifest,
    effectiveOutputs: effectiveOutputs.effective_outputs,
    rawToEffective: rawToEffective.raw_to_effective,
    effectiveEquivalence: effectiveEquivalence.effective_equivalence,
    derivedMetrics: derivedMetrics.metrics,
    workbookMagnitudeVerification:
      derivedMetrics.workbook_magnitude_verification,
    fixtureResults: fixtureResults.fixture_results,
    ruleLegends: ruleLegends.rule_legends,
    mapVariants: mapVariants.map_variants,
    resolvedOutcomeLookups: resolvedOutcomeLookups.resolved_outcome_lookups,
    semanticFixtureResults: semanticFixtureResults.semantic_fixture_results,
    semanticSources: semanticSources.semantic_sources,
    semanticMemberships: semanticMemberships.semantic_memberships,
    semanticSourceCandidates:
      semanticSourceCandidates.semantic_source_candidates,
    semanticValidationResults:
      semanticValidationResults.semantic_validation_results,
    optionalArtifactAvailability,
    ...(semanticArtifactAudit === undefined
      ? {}
      : { semanticArtifactAudit })
  };

  return sourceInventory === undefined
    ? loadedDataset
    : {
        ...loadedDataset,
        sourceInventory
    };
}

export function loadIndexedDatasetBundle(
  bundle: ParsedDatasetBundle
): IndexedDataset {
  return indexLoadedDataset(loadParsedDatasetBundle(bundle));
}

export function indexLoadedDataset(loadedDataset: LoadedDataset): IndexedDataset {
  const indexes = buildDatasetIndexes(loadedDataset);
  const emptyRawSources: readonly RawCoord[] = [];

  return {
    ...loadedDataset,
    indexes,
    getOutputIdForRawCoord(rawCoord: RawCoordLookup): string | undefined {
      if (!isRawByte(rawCoord.raw_x) || !isRawByte(rawCoord.raw_y)) {
        return undefined;
      }

      return indexes.rawCoordToOutputId.get(rawCoordKey(rawCoord));
    },
    getOutputIdForEffectiveCoord(effectiveCoord): string | undefined {
      return indexes.effectiveCoordToOutputId.get(effectiveCoordKey(effectiveCoord));
    },
    getEffectiveOutput(outputId: string): EffectiveOutput | undefined {
      return indexes.effectiveOutputById.get(outputId);
    },
    getRawSourcesForOutput(outputId: string): readonly RawCoord[] {
      return indexes.rawSourcesByOutputId.get(outputId) ?? emptyRawSources;
    },
    getScalarMetric(
      outputId: string,
      metricId: ScalarMetricId
    ): DerivedScalarMetric | undefined {
      return indexes.scalarMetricByOutputId.get(outputId)?.get(metricId);
    },
    getMapVariants(): readonly MapVariant[] {
      return loadedDataset.mapVariants;
    },
    getMapVariant(mapVariantId: string): MapVariant | undefined {
      return indexes.mapVariantById.get(mapVariantId);
    },
    getResolvedOutcome(
      mapVariantId: string,
      rawCoord: RawCoordLookup
    ): string | undefined {
      if (!isRawByte(rawCoord.raw_x) || !isRawByte(rawCoord.raw_y)) {
        return undefined;
      }

      const rawOverride = indexes.rawOverrideByMapVariantRawCoord
        .get(mapVariantId)
        ?.get(rawCoordKey(rawCoord));
      if (rawOverride !== undefined) {
        return rawOverride;
      }

      const outputId = indexes.rawCoordToOutputId.get(rawCoordKey(rawCoord));
      if (outputId === undefined) {
        return undefined;
      }

      return indexes.resolvedOutcomeLookupByMapVariantId
        .get(mapVariantId)
        ?.outcomes_by_output_id[outputId];
    },
    getOutcomeLabels(mapVariantId: string): readonly string[] {
      const lookup = indexes.resolvedOutcomeLookupByMapVariantId.get(mapVariantId);
      if (lookup === undefined) {
        return [];
      }

      return Array.from(
        new Set([
          ...Object.values(lookup.outcomes_by_output_id),
          ...(lookup.raw_overrides ?? []).map((override) => override.outcome_label)
        ])
      ).sort((left, right) => left.localeCompare(right));
    },
    getOutcomeGroup(mapVariantId, region) {
      const groups = indexes.resolvedOutcomeLookupByMapVariantId.get(mapVariantId)?.outcome_groups;
      return groups && Object.hasOwn(groups, region) ? groups[region] : undefined;
    },
    getGoalLabels(mapVariantId) {
      const regions = this.getOutcomeLabels(mapVariantId);
      if (!indexes.resolvedOutcomeLookupByMapVariantId.get(mapVariantId)?.outcome_groups) return regions;
      const labels = regions.flatMap(region => this.getOutcomeGroup(mapVariantId, region) ?? [region]);
      return [...new Set(labels)].sort((a, b) => a.localeCompare(b));
    },
    getOutcomeColor(
      mapVariantId: string,
      outcomeLabel: string
    ): string | undefined {
      return indexes.ruleLegendColorByMapVariantOutcome
        .get(mapVariantId)
        ?.get(outcomeLabel);
    },
    getSemanticSourceByRegistryId(
      registryId: string
    ): CompiledSemanticSource | undefined {
      return indexes.semanticSourceByRegistryId.get(registryId);
    },
    getSemanticSourceBySourceId(
      sourceId: string
    ): CompiledSemanticSource | undefined {
      return indexes.semanticSourceBySourceId.get(sourceId);
    },
    getSemanticMembershipByRegistryId(
      registryId: string
    ): CompiledSemanticMembership | undefined {
      return indexes.semanticMembershipsByRegistryId.get(registryId)?.[0];
    },
    getSemanticMembershipBySourceId(
      sourceId: string
    ): CompiledSemanticMembership | undefined {
      return indexes.semanticMembershipsBySourceId.get(sourceId)?.[0];
    },
    getSemanticMembershipByMembershipId(
      membershipId: string
    ): CompiledSemanticMembership | undefined {
      return indexes.semanticMembershipByMembershipId.get(membershipId);
    },
    getSemanticMembershipsByRegistryId(
      registryId: string
    ): readonly CompiledSemanticMembership[] {
      return indexes.semanticMembershipsByRegistryId.get(registryId) ?? [];
    },
    getSemanticMembershipsBySourceId(
      sourceId: string
    ): readonly CompiledSemanticMembership[] {
      return indexes.semanticMembershipsBySourceId.get(sourceId) ?? [];
    },
    getSemanticSourceCandidates(): readonly CompiledSemanticSourceCandidate[] {
      return loadedDataset.semanticSourceCandidates;
    },
    getSemanticSourceCandidate(
      candidateId: string
    ): CompiledSemanticSourceCandidate | undefined {
      return indexes.semanticSourceCandidateByCandidateId.get(candidateId);
    },
    getSemanticSourceCandidatesForMapVariant(
      mapVariantId: string
    ): readonly CompiledSemanticSourceCandidate[] {
      return indexes.semanticSourceCandidatesByMapVariantId.get(mapVariantId) ?? [];
    }
  };
}

function buildDatasetIndexes(loadedDataset: LoadedDataset): DatasetIndexes {
  const effectiveOutputById = new Map<string, EffectiveOutput>();
  const effectiveCoordToOutputId = new Map<string, string>();
  const rawCoordToOutputId = new Map<string, string>();
  const rawSourcesByOutputId = new Map<string, readonly RawCoord[]>();
  const scalarMetricByOutputId = new Map<
    string,
    Map<ScalarMetricId, DerivedScalarMetric>
  >();
  const mapVariantById = new Map<string, MapVariant>();
  const resolvedOutcomeLookupByMapVariantId = new Map<string, ResolvedOutcomeLookup>();
  const rawOverrideByMapVariantRawCoord = new Map<string, Map<string, string>>();
  const ruleLegendColorByMapVariantOutcome = new Map<string, Map<string, string>>();
  const semanticSourceByRegistryId = new Map<string, CompiledSemanticSource>();
  const semanticSourceBySourceId = new Map<string, CompiledSemanticSource>();
  const semanticMembershipByMembershipId = new Map<
    string,
    CompiledSemanticMembership
  >();
  const semanticMembershipsByRegistryId = new Map<
    string,
    CompiledSemanticMembership[]
  >();
  const semanticMembershipsBySourceId = new Map<
    string,
    CompiledSemanticMembership[]
  >();
  const semanticSourceCandidateByCandidateId = new Map<
    string,
    CompiledSemanticSourceCandidate
  >();
  const semanticSourceCandidatesByMapVariantId = new Map<
    string,
    CompiledSemanticSourceCandidate[]
  >();
  const semanticFixtureResultByMapVariantId = new Map<
    string,
    SemanticFixtureResult
  >();

  for (const output of loadedDataset.effectiveOutputs) {
    assertDatasetInvariant(
      !effectiveOutputById.has(output.output_id),
      `effective_outputs output_id must be unique: ${output.output_id}`
    );
    const effectiveKey = effectiveCoordKey(output);
    assertDatasetInvariant(
      !effectiveCoordToOutputId.has(effectiveKey),
      `effective_outputs effective coordinate must be unique: ${effectiveKey}`
    );
    effectiveOutputById.set(output.output_id, output);
    effectiveCoordToOutputId.set(effectiveKey, output.output_id);
  }

  for (const mapping of loadedDataset.rawToEffective) {
    assertKnownOutputId(effectiveOutputById, "raw_to_effective", mapping.output_id);

    const key = rawCoordKey(mapping);
    assertDatasetInvariant(
      !rawCoordToOutputId.has(key),
      `raw_to_effective raw coordinate must be unique: ${key}`
    );
    rawCoordToOutputId.set(key, mapping.output_id);
  }

  for (const equivalence of loadedDataset.effectiveEquivalence) {
    assertKnownOutputId(
      effectiveOutputById,
      "effective_equivalence",
      equivalence.output_id
    );
    assertDatasetInvariant(
      !rawSourcesByOutputId.has(equivalence.output_id),
      `effective_equivalence output_id must be unique: ${equivalence.output_id}`
    );
    const seenRawSources = new Set<string>();
    const rawSources = equivalence.raw_sources.map((rawSource) => {
      const key = rawCoordKey(rawSource);
      assertDatasetInvariant(
        !seenRawSources.has(key),
        `effective_equivalence raw source must be unique per output_id: ${equivalence.output_id}/${key}`
      );
      seenRawSources.add(key);

      const mappedOutputId = rawCoordToOutputId.get(key);
      assertDatasetInvariant(
        mappedOutputId !== undefined,
        `effective_equivalence raw source references unknown raw coordinate: ${key}`
      );
      assertDatasetInvariant(
        mappedOutputId === equivalence.output_id,
        `effective_equivalence raw source output_id must match raw_to_effective: ${key} (${mappedOutputId} vs ${equivalence.output_id})`
      );

      return { ...rawSource };
    });
    assertDatasetInvariant(
      equivalence.raw_source_count === seenRawSources.size,
      `effective_equivalence raw_source_count must match unique raw_sources.length: ${equivalence.output_id} (${equivalence.raw_source_count} vs ${seenRawSources.size})`
    );
    rawSourcesByOutputId.set(equivalence.output_id, rawSources);
  }

  const rawOutputIds = new Set(rawCoordToOutputId.values());
  assertDatasetInvariant(
    rawSourcesByOutputId.size === rawOutputIds.size,
    `effective_equivalence output coverage must match raw_to_effective output coverage (${rawSourcesByOutputId.size} vs ${rawOutputIds.size})`
  );
  for (const outputId of rawOutputIds) {
    assertDatasetInvariant(
      rawSourcesByOutputId.has(outputId),
      `effective_equivalence is missing raw_to_effective output_id: ${outputId}`
    );
  }
  for (const outputId of effectiveOutputById.keys()) {
    assertDatasetInvariant(
      rawSourcesByOutputId.has(outputId),
      `effective_outputs output_id must have raw/equivalence coverage: ${outputId}`
    );
  }
  assertDatasetInvariant(
    loadedDataset.effectiveEquivalence.reduce(
      (count, equivalence) => count + equivalence.raw_sources.length,
      0
    ) === loadedDataset.rawToEffective.length,
    `effective_equivalence raw coverage must match raw_to_effective length`
  );

  for (const metric of loadedDataset.derivedMetrics) {
    assertKnownOutputId(effectiveOutputById, "metrics", metric.output_id);

    let metricsForOutput = scalarMetricByOutputId.get(metric.output_id);
    if (metricsForOutput === undefined) {
      metricsForOutput = new Map<ScalarMetricId, DerivedScalarMetric>();
      scalarMetricByOutputId.set(metric.output_id, metricsForOutput);
    }

    assertDatasetInvariant(
      !metricsForOutput.has(metric.metric_id),
      `metrics metric_id must be unique per output_id: ${metric.output_id}/${metric.metric_id}`
    );
    metricsForOutput.set(metric.metric_id, metric);
  }

  const legendColorByFamilySheetLabel = buildLegendColorByFamilySheetLabel(
    loadedDataset.ruleLegends
  );

  for (const mapVariant of loadedDataset.mapVariants) {
    assertDatasetInvariant(
      mapVariant.dataset_id === loadedDataset.datasetId,
      `map_variants dataset_id must match manifest.dataset_id: ${mapVariant.map_variant_id}`
    );
    assertDatasetInvariant(
      mapVariant.input_source === loadedDataset.inputSource,
      `map_variants input_source must match manifest.input_source: ${mapVariant.map_variant_id}`
    );
    assertDatasetInvariant(
      !mapVariantById.has(mapVariant.map_variant_id),
      `map_variants map_variant_id must be unique: ${mapVariant.map_variant_id}`
    );
    mapVariantById.set(mapVariant.map_variant_id, mapVariant);
    ruleLegendColorByMapVariantOutcome.set(
      mapVariant.map_variant_id,
      ("sheet_name" in mapVariant ? legendColorByFamilySheetLabel.get(
        `${mapVariant.map_family_id}\u0000${mapVariant.sheet_name}`
      ) : undefined) ?? new Map<string, string>()
    );
  }

  for (const lookup of loadedDataset.resolvedOutcomeLookups) {
    assertDatasetInvariant(
      mapVariantById.has(lookup.map_variant_id),
      `resolved_outcome_lookups references unknown map_variant_id: ${lookup.map_variant_id}`
    );
    assertDatasetInvariant(
      !resolvedOutcomeLookupByMapVariantId.has(lookup.map_variant_id),
      `resolved_outcome_lookups map_variant_id must be unique: ${lookup.map_variant_id}`
    );

    if (lookup.outcome_groups) {
      const regions = new Set(Object.values(lookup.outcomes_by_output_id));
      for (const [region, conditions] of Object.entries(lookup.outcome_groups)) {
        assertDatasetInvariant(
          regions.has(region) && new Set(conditions).size === conditions.length &&
            conditions.every(label => !Object.hasOwn(lookup.outcome_groups!, label)),
          `Invalid or nested outcome group: ${lookup.map_variant_id}/${region}`
        );
      }
    }
    for (const outputId of Object.keys(lookup.outcomes_by_output_id)) {
      assertKnownOutputId(effectiveOutputById, "resolved_outcome_lookups", outputId);
    }
    for (const outputId of effectiveOutputById.keys()) {
      assertDatasetInvariant(
        Object.prototype.hasOwnProperty.call(
          lookup.outcomes_by_output_id,
          outputId
        ),
        `resolved_outcome_lookups missing outcomes_by_output_id entry: ${lookup.map_variant_id}/${outputId}`
      );
    }

    const overrideByRawCoord = new Map<string, string>();
    for (const override of lookup.raw_overrides ?? []) {
      const key = rawCoordKey(override);
      assertDatasetInvariant(
        rawCoordToOutputId.has(key),
        `resolved_outcome_lookups raw override references unknown raw coordinate: ${key}`
      );
      assertDatasetInvariant(
        !overrideByRawCoord.has(key),
        `resolved_outcome_lookups raw override must be unique per map/raw coordinate: ${lookup.map_variant_id}/${key}`
      );
      overrideByRawCoord.set(key, override.outcome_label);
    }

    resolvedOutcomeLookupByMapVariantId.set(lookup.map_variant_id, lookup);
    rawOverrideByMapVariantRawCoord.set(lookup.map_variant_id, overrideByRawCoord);
  }

  for (const fixtureResult of loadedDataset.semanticFixtureResults) {
    assertDatasetInvariant(
      mapVariantById.has(fixtureResult.map_variant_id),
      `semantic_fixture_results references unknown map_variant_id: ${fixtureResult.map_variant_id}`
    );
    assertDatasetInvariant(
      !semanticFixtureResultByMapVariantId.has(fixtureResult.map_variant_id),
      `semantic_fixture_results map_variant_id must be unique: ${fixtureResult.map_variant_id}`
    );
    semanticFixtureResultByMapVariantId.set(
      fixtureResult.map_variant_id,
      fixtureResult
    );
  }

  for (const semanticSource of loadedDataset.semanticSources) {
    assertDatasetInvariant(
      semanticSource.input_source === loadedDataset.inputSource,
      `semantic_sources input_source must match manifest.input_source: ${semanticSource.registry_id}`
    );
    assertDatasetInvariant(
      mapVariantById.has(semanticSource.map_variant_id),
      `semantic_sources references unknown map_variant_id: ${semanticSource.map_variant_id}`
    );
    assertDatasetInvariant(
      !semanticSourceByRegistryId.has(semanticSource.registry_id),
      `semantic_sources registry_id must be unique: ${semanticSource.registry_id}`
    );
    assertDatasetInvariant(
      !semanticSourceBySourceId.has(semanticSource.source_id),
      `semantic_sources source_id must be unique: ${semanticSource.source_id}`
    );
    semanticSourceByRegistryId.set(semanticSource.registry_id, semanticSource);
    semanticSourceBySourceId.set(semanticSource.source_id, semanticSource);
  }

  for (const semanticMembership of loadedDataset.semanticMemberships) {
    assertDatasetInvariant(
      semanticMembership.output_id_count === semanticMembership.output_ids.length,
      `semantic_memberships output_id_count must match output_ids.length: ${semanticMembership.membership_id} (${semanticMembership.output_id_count} vs ${semanticMembership.output_ids.length})`
    );

    const seenSemanticMembershipOutputIds = new Set<string>();
    for (const outputId of semanticMembership.output_ids) {
      assertDatasetInvariant(
        !seenSemanticMembershipOutputIds.has(outputId),
        `semantic_memberships output_ids must be unique: ${semanticMembership.membership_id} contains duplicate output_id ${outputId}`
      );
      seenSemanticMembershipOutputIds.add(outputId);
    }

    assertDatasetInvariant(
      semanticMembership.input_source === loadedDataset.inputSource,
      `semantic_memberships input_source must match manifest.input_source: ${semanticMembership.registry_id}`
    );
    const semanticSourceByRegistry = semanticSourceByRegistryId.get(
      semanticMembership.registry_id
    );
    assertDatasetInvariant(
      semanticSourceByRegistry !== undefined,
      `semantic_memberships references unknown semantic source registry_id: ${semanticMembership.registry_id}`
    );
    const semanticSourceBySource = semanticSourceBySourceId.get(
      semanticMembership.source_id
    );
    assertDatasetInvariant(
      semanticSourceBySource !== undefined,
      `semantic_memberships references unknown semantic source source_id: ${semanticMembership.source_id}`
    );
    assertDatasetInvariant(
      semanticSourceByRegistry.source_id === semanticMembership.source_id &&
        semanticSourceBySource.registry_id === semanticMembership.registry_id,
      `semantic_memberships registry_id/source_id must identify the same semantic source: ${semanticMembership.membership_id}`
    );
    assertDatasetInvariant(
      semanticMembership.source_artifact.registry_id === semanticMembership.registry_id &&
        semanticMembership.source_artifact.source_id === semanticMembership.source_id,
      `semantic_memberships source_artifact must match registry_id/source_id: ${semanticMembership.membership_id}`
    );
    assertDatasetInvariant(
      !semanticMembershipByMembershipId.has(semanticMembership.membership_id),
      `semantic_memberships membership_id must be unique: ${semanticMembership.membership_id}`
    );

    for (const outputId of semanticMembership.output_ids) {
      assertKnownOutputId(
        effectiveOutputById,
        `semantic_memberships (${semanticMembership.membership_id})`,
        outputId
      );
    }

    semanticMembershipByMembershipId.set(
      semanticMembership.membership_id,
      semanticMembership
    );
    let membershipsByRegistryId = semanticMembershipsByRegistryId.get(
      semanticMembership.registry_id
    );
    if (membershipsByRegistryId === undefined) {
      membershipsByRegistryId = [];
      semanticMembershipsByRegistryId.set(
        semanticMembership.registry_id,
        membershipsByRegistryId
      );
    }
    membershipsByRegistryId.push(semanticMembership);
    let membershipsBySourceId = semanticMembershipsBySourceId.get(
      semanticMembership.source_id
    );
    if (membershipsBySourceId === undefined) {
      membershipsBySourceId = [];
      semanticMembershipsBySourceId.set(
        semanticMembership.source_id,
        membershipsBySourceId
      );
    }
    membershipsBySourceId.push(semanticMembership);
  }

  for (const candidate of loadedDataset.semanticSourceCandidates) {
    assertDatasetInvariant(
      candidate.input_source === loadedDataset.inputSource,
      `semantic_source_candidates input_source must match manifest.input_source: ${candidate.candidate_id}`
    );
    const mapVariant = mapVariantById.get(candidate.map_variant_id);
    assertDatasetInvariant(
      mapVariant !== undefined,
      `semantic_source_candidates references unknown map_variant_id: ${candidate.map_variant_id}`
    );
    assertDatasetInvariant(
      !semanticSourceCandidateByCandidateId.has(candidate.candidate_id),
      `semantic_source_candidates candidate_id must be unique: ${candidate.candidate_id}`
    );

    assertDatasetInvariant(
      candidate.map_family_id === mapVariant.map_family_id,
      `semantic_source_candidates map_family_id must match map_variants: ${candidate.candidate_id}`
    );
    assertDatasetInvariant(
      candidate.map_variant_label === mapVariant.label,
      `semantic_source_candidates map_variant_label must match map_variants: ${candidate.candidate_id}`
    );
    assertDatasetInvariant(
      structurallyEqual(candidate.context, mapVariant.context),
      `semantic_source_candidates context must match map_variants: ${candidate.candidate_id}`
    );
    assertDatasetInvariant(
      candidate.source_authority_observed === mapVariant.source_authority,
      `semantic_source_candidates source_authority_observed must match map_variants: ${candidate.candidate_id}`
    );
    for (const field of ["png_role", "semantic_lookup_policy"] as const) {
      assertDatasetInvariant(
        optionalFieldMatches(candidate, mapVariant, field),
        `semantic_source_candidates ${field} must match map_variants: ${candidate.candidate_id}`
      );
    }
    assertDatasetInvariant(
      candidate.resolved_lookup_available ===
        resolvedOutcomeLookupByMapVariantId.has(candidate.map_variant_id),
      `semantic_source_candidates resolved_lookup_available must match resolved_outcome_lookups presence: ${candidate.candidate_id}`
    );

    if (candidate.fixture_result_summary !== undefined) {
      const fixtureResult = semanticFixtureResultByMapVariantId.get(
        candidate.map_variant_id
      );
      assertDatasetInvariant(
        fixtureResult !== undefined,
        `semantic_source_candidates fixture_result_summary requires matching semantic_fixture_results entry: ${candidate.map_variant_id}`
      );
      assertDatasetInvariant(
        fixtureResult.compared_pixels ===
          candidate.fixture_result_summary.compared_pixels &&
          fixtureResult.mismatched_pixels ===
            candidate.fixture_result_summary.mismatched_pixels &&
          fixtureResult.deterministic_by_output_id ===
            candidate.fixture_result_summary.deterministic_by_output_id &&
          fixtureResult.raw_override_count ===
            candidate.fixture_result_summary.raw_override_count &&
          fixtureResult.semantic_extraction_allowed ===
            candidate.fixture_result_summary.semantic_extraction_allowed &&
          fixtureResult.strategy === candidate.fixture_result_summary.strategy,
        `semantic_source_candidates fixture_result_summary must match semantic_fixture_results entry: ${candidate.candidate_id}`
      );
    }

    if (candidate.promotion_status === "not_promoted") {
      assertDatasetInvariant(
        candidate.promoted_source_reference === undefined,
        `semantic_source_candidates not_promoted candidate must not define promoted_source_reference: ${candidate.candidate_id}`
      );
    } else {
      const promotedSourceReference = candidate.promoted_source_reference;
      assertDatasetInvariant(
        promotedSourceReference !== undefined,
        `semantic_source_candidates currently_promoted_reference must define promoted_source_reference: ${candidate.candidate_id}`
      );
      const semanticSource = semanticSourceByRegistryId.get(
        promotedSourceReference.registry_id
      );
      assertDatasetInvariant(
        semanticSource !== undefined &&
          semanticSource.source_id === promotedSourceReference.source_id,
        `semantic_source_candidates promoted source reference must match existing semantic source: ${candidate.candidate_id}`
      );
      assertDatasetInvariant(
        semanticSource.map_variant_id === candidate.map_variant_id,
        `semantic_source_candidates promoted source map_variant_id must match candidate: ${candidate.candidate_id}`
      );

      if (promotedSourceReference.membership_id !== undefined) {
        const semanticMembership = semanticMembershipByMembershipId.get(
          promotedSourceReference.membership_id
        );
        assertDatasetInvariant(
          semanticMembership !== undefined &&
            semanticMembership.registry_id === promotedSourceReference.registry_id &&
            semanticMembership.source_id === promotedSourceReference.source_id,
          `semantic_source_candidates promoted source membership reference must match existing semantic membership: ${candidate.candidate_id}`
        );
      }
    }

    semanticSourceCandidateByCandidateId.set(candidate.candidate_id, candidate);
    let candidatesForMapVariant = semanticSourceCandidatesByMapVariantId.get(
      candidate.map_variant_id
    );
    if (candidatesForMapVariant === undefined) {
      candidatesForMapVariant = [];
      semanticSourceCandidatesByMapVariantId.set(
        candidate.map_variant_id,
        candidatesForMapVariant
      );
    }
    candidatesForMapVariant.push(candidate);
  }

  return {
    rawCoordToOutputId,
    effectiveOutputById,
    effectiveCoordToOutputId,
    rawSourcesByOutputId,
    scalarMetricByOutputId,
    mapVariantById,
    resolvedOutcomeLookupByMapVariantId,
    rawOverrideByMapVariantRawCoord,
    ruleLegendColorByMapVariantOutcome,
    semanticSourceByRegistryId,
    semanticSourceBySourceId,
    semanticMembershipByMembershipId,
    semanticMembershipsByRegistryId,
    semanticMembershipsBySourceId,
    semanticSourceCandidateByCandidateId,
    semanticSourceCandidatesByMapVariantId
  };
}

function buildLegendColorByFamilySheetLabel(
  ruleLegends: readonly RuleLegendEntry[]
): Map<string, Map<string, string>> {
  const result = new Map<string, Map<string, string>>();
  for (const entry of ruleLegends) {
    const key = `${entry.map_family_id}\u0000${entry.sheet_name}`;
    let labels = result.get(key);
    if (labels === undefined) {
      labels = new Map<string, string>();
      result.set(key, labels);
    }
    const label = normalizeLegendLabel(entry.label);
    labels.set(label === "Platform Drop" ? "Platform drop" : label, entry.color_rgb);
  }
  return result;
}

function normalizeLegendLabel(label: string): string {
  return label.replace(/^[├└─ ]+/, "").trim();
}

function assertKnownOutputId(
  effectiveOutputById: ReadonlyMap<string, EffectiveOutput>,
  artifactName: string,
  outputId: string
): void {
  assertDatasetInvariant(
    effectiveOutputById.has(outputId),
    `${artifactName} references unknown output_id: ${outputId}`
  );
}

function rawCoordKey(rawCoord: RawCoordLookup): string {
  return `${rawCoord.raw_x},${rawCoord.raw_y}`;
}

function effectiveCoordKey(effectiveCoord: { effective_x: number; effective_y: number }): string {
  return `${effectiveCoord.effective_x},${effectiveCoord.effective_y}`;
}

function isRawByte(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= 255;
}

function validateSharedDatasetId(
  manifest: CompilerManifest,
  artifactDatasetIds: Array<[string, string]>
): void {
  for (const [artifactName, datasetId] of artifactDatasetIds) {
    assertDatasetInvariant(
      datasetId === manifest.dataset_id,
      `${artifactName}.dataset_id must match manifest.dataset_id`
    );
  }
}

function validateSourceInventoryHeaders(
  manifest: CompilerManifest,
  sourceInventory: SourceInventory
): void {
  const fields = ["root", "file_count", "total_size_bytes"] as const;

  for (const field of fields) {
    const inventoryValue = sourceInventory[field];
    const manifestValue = manifest.source[field];
    assertDatasetInvariant(
      inventoryValue === manifestValue,
      `sourceInventory.${field} does not match manifest.source.${field}: ${JSON.stringify(inventoryValue)} !== ${JSON.stringify(manifestValue)}`
    );
  }
}

function validateSharedInputSource(
  manifest: CompilerManifest,
  artifactInputSources: Array<[string, StickInputSource]>
): void {
  for (const [artifactName, inputSource] of artifactInputSources) {
    assertDatasetInvariant(
      inputSource === manifest.input_source,
      `${artifactName}.input_source must match manifest.input_source`
    );
  }
}

function validateSemanticArtifactAuditAggregates(
  audit: SemanticArtifactAudit | undefined,
  semanticSources: SemanticSourcesArtifact,
  semanticMemberships: SemanticMembershipsArtifact,
  semanticSourceCandidates: SemanticSourceCandidatesArtifact,
  availability: OptionalArtifactAvailability
): void {
  if (audit === undefined) {
    return;
  }

  if (availability.semanticSources) {
    assertAuditAggregateMatches(
      "semanticArtifactAudit.promoted_semantic_source_count",
      audit.promoted_semantic_source_count,
      "semanticSources.semantic_sources.length",
      semanticSources.semantic_sources.length
    );

    const sourceKeys = semanticSources.semantic_sources
      .map(({ registry_id, source_id }) => ({ registry_id, source_id }))
      .sort((left, right) =>
        compareStrings(
          `${left.registry_id}\u0000${left.source_id}`,
          `${right.registry_id}\u0000${right.source_id}`
        )
      );
    assertAuditAggregateMatches(
      "semanticArtifactAudit.promoted_source_keys",
      audit.promoted_source_keys,
      "semanticSources.semantic_sources projected sorted keys",
      sourceKeys
    );

    const baselineSource = semanticSources.semantic_sources.find(
      (source) =>
        source.registry_id === audit.no_smash_baseline.registry_id &&
        source.source_id === audit.no_smash_baseline.source_id
    );
    assertDatasetInvariant(
      baselineSource !== undefined,
      `semanticArtifactAudit.no_smash_baseline.registry_id/source_id does not identify a semanticSources entry: ${JSON.stringify({
        registry_id: audit.no_smash_baseline.registry_id,
        source_id: audit.no_smash_baseline.source_id
      })}`
    );
    assertAuditAggregateMatches(
      "semanticArtifactAudit.no_smash_baseline.validation_counts",
      audit.no_smash_baseline.validation_counts,
      "semanticSources baseline validation_counts",
      baselineSource.validation_counts
    );
  }

  if (availability.semanticMemberships) {
    assertAuditAggregateMatches(
      "semanticArtifactAudit.promoted_semantic_membership_count",
      audit.promoted_semantic_membership_count,
      "semanticMemberships.semantic_memberships.length",
      semanticMemberships.semantic_memberships.length
    );

    const baselineMembership = semanticMemberships.semantic_memberships.find(
      (membership) =>
        membership.membership_id === audit.no_smash_baseline.membership_id
    );
    assertDatasetInvariant(
      baselineMembership !== undefined,
      `semanticArtifactAudit.no_smash_baseline.membership_id does not identify a semanticMemberships entry: ${JSON.stringify(
        audit.no_smash_baseline.membership_id
      )}`
    );
    assertAuditAggregateMatches(
      "semanticArtifactAudit.no_smash_baseline.membership_identity",
      {
        membership_id: baselineMembership.membership_id,
        registry_id: baselineMembership.registry_id,
        source_id: baselineMembership.source_id,
        output_id_count: baselineMembership.output_id_count
      },
      "semanticMemberships baseline identity",
      {
        membership_id: audit.no_smash_baseline.membership_id,
        registry_id: audit.no_smash_baseline.registry_id,
        source_id: audit.no_smash_baseline.source_id,
        output_id_count: audit.no_smash_baseline.output_id_count
      }
    );
  }

  if (availability.semanticSourceCandidates) {
    assertAuditAggregateMatches(
      "semanticArtifactAudit.candidate_count",
      audit.candidate_count,
      "semanticSourceCandidates.semantic_source_candidates.length",
      semanticSourceCandidates.semantic_source_candidates.length
    );
    assertAuditAggregateMatches(
      "semanticArtifactAudit.candidate_status_counts",
      audit.candidate_status_counts,
      "semanticSourceCandidates candidate_status frequency map",
      countByKey(
        semanticSourceCandidates.semantic_source_candidates,
        (candidate) => candidate.candidate_status
      )
    );
    assertAuditAggregateMatches(
      "semanticArtifactAudit.promotion_status_counts",
      audit.promotion_status_counts,
      "semanticSourceCandidates promotion_status frequency map",
      countByKey(
        semanticSourceCandidates.semantic_source_candidates,
        (candidate) => candidate.promotion_status
      )
    );
  }
}

function countByKey<T>(items: readonly T[], getKey: (item: T) => string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of items) {
    const key = getKey(item);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return Object.fromEntries(
    Object.entries(counts).sort(([left], [right]) => compareStrings(left, right))
  );
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableJson).join(",")}]`;
  }
  if (value !== null && typeof value === "object") {
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => compareStrings(left, right))
      .map(([key, entry]) => `${JSON.stringify(key)}:${stableJson(entry)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function compareStrings(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function assertAuditAggregateMatches(
  auditField: string,
  auditValue: unknown,
  derivedField: string,
  derivedValue: unknown
): void {
  assertDatasetInvariant(
    stableJson(auditValue) === stableJson(derivedValue),
    `${auditField} does not match ${derivedField}: ${stableJson(
      auditValue
    )} !== ${stableJson(derivedValue)}`
  );
}

function validateRecordInputSources(
  inputSource: StickInputSource,
  effectiveOutputs: EffectiveOutputsArtifact,
  rawToEffective: RawToEffectiveArtifact
): void {
  for (const [index, output] of effectiveOutputs.effective_outputs.entries()) {
    assertDatasetInvariant(
      output.input_source === inputSource,
      `effective_outputs[${index}].input_source must match manifest.input_source`
    );
  }

  for (const [index, mapping] of rawToEffective.raw_to_effective.entries()) {
    assertDatasetInvariant(
      mapping.input_source === inputSource,
      `raw_to_effective[${index}].input_source must match manifest.input_source`
    );
  }
}

function validateManifestCounts(
  manifest: CompilerManifest,
  effectiveOutputs: EffectiveOutputsArtifact,
  rawToEffective: RawToEffectiveArtifact,
  derivedMetrics: DerivedMetricsArtifact,
  fixtureResults: FixtureResultsArtifact
): void {
  const { validation } = manifest;
  const { workbook_magnitude_verification: magnitudeVerification } =
    derivedMetrics;

  assertCountMatches(
    "manifest.validation.effective_output_count",
    validation.effective_output_count,
    "effective_outputs.length",
    effectiveOutputs.effective_outputs.length
  );
  assertCountMatches(
    "manifest.validation.raw_mapping_count",
    validation.raw_mapping_count,
    "raw_to_effective.length",
    rawToEffective.raw_to_effective.length
  );
  assertCountMatches(
    "manifest.validation.raw_mapping_count_expected",
    validation.raw_mapping_count_expected,
    "raw_to_effective.length",
    rawToEffective.raw_to_effective.length
  );
  assertCountMatches(
    "manifest.validation.derived_metric_count",
    validation.derived_metric_count,
    "metrics.length",
    derivedMetrics.metrics.length
  );
  assertCountMatches(
    "manifest.validation.fixture_result_count",
    validation.fixture_result_count,
    "fixture_results.length",
    fixtureResults.fixture_results.length
  );
  assertCountMatches(
    "manifest.validation.magnitude_mismatch_count",
    validation.magnitude_mismatch_count,
    "workbook_magnitude_verification.mismatch_count",
    magnitudeVerification.mismatch_count
  );
  assertCountMatches(
    "workbook_magnitude_verification.mismatch_count",
    magnitudeVerification.mismatch_count,
    "workbook_magnitude_verification.mismatches.length",
    magnitudeVerification.mismatches.length
  );
  assertCountMatches(
    "workbook_magnitude_verification.row_count",
    magnitudeVerification.row_count,
    "raw_to_effective.length",
    rawToEffective.raw_to_effective.length
  );
}

function assertCountMatches(
  leftLabel: string,
  leftCount: number,
  rightLabel: string,
  rightCount: number
): void {
  assertDatasetInvariant(
    leftCount === rightCount,
    `${leftLabel} (${leftCount}) must match ${rightLabel} (${rightCount})`
  );
}

function assertDatasetInvariant(
  condition: boolean,
  message: string
): asserts condition {
  if (!condition) {
    throw new DatasetValidationError(message);
  }
}

function structurallyEqual(left: unknown, right: unknown): boolean {
  if (left === right) {
    return true;
  }
  if (
    typeof left !== "object" ||
    left === null ||
    typeof right !== "object" ||
    right === null
  ) {
    return false;
  }
  const leftRecord = left as Record<string, unknown>;
  const rightRecord = right as Record<string, unknown>;
  const leftKeys = Object.keys(leftRecord).sort();
  const rightKeys = Object.keys(rightRecord).sort();
  return (
    leftKeys.length === rightKeys.length &&
    leftKeys.every(
      (key, index) =>
        key === rightKeys[index] &&
        structurallyEqual(leftRecord[key], rightRecord[key])
    )
  );
}

function optionalFieldMatches(
  left: object,
  right: object,
  field: "png_role" | "semantic_lookup_policy"
): boolean {
  const leftRecord = left as Record<string, unknown>;
  const rightRecord = right as Record<string, unknown>;
  const leftHasField = Object.prototype.hasOwnProperty.call(leftRecord, field);
  const rightHasField = Object.prototype.hasOwnProperty.call(rightRecord, field);
  return (
    leftHasField === rightHasField &&
    (!leftHasField || leftRecord[field] === rightRecord[field])
  );
}
