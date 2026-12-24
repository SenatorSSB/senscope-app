import type { IndexedDataset } from "@senscope/dataset";
import {
  fixtureEntryToManualParamsResolver,
  generateManualParamsResolverCandidateSet,
  generateScalarThresholdCandidateSet,
  resolveOutputIdMembership,
  validateManualParamsResolverFixture,
  type ManualParamsResolverFixture,
  type ScalarMetricPredicate,
  type SemanticTargetCandidateSet,
  type SpecialFunctionRequest
} from "@senscope/target-generators";
import { explainManualParamsResolverOutput } from "./manualParamsResolverExplainability";
import {
  deriveNoStrongInputCandidateSetSummary,
  type NoStrongInputCandidateSetDiagnostic
} from "./noStrongInputCandidateSets";
import {
  noStrongInputEffectiveBounds,
  noStrongInputThresholdInventory,
  type NoStrongInputThresholdFamilyId,
  type NoStrongInputThresholdInventoryEntry
} from "./noStrongInputThresholds";
import {
  type NoStrongInputRankingDiagnostic,
  type NoStrongInputRankingSummary
} from "./noStrongInputRanking";
import {
  type ScalarPresetNoStrongInputFilterDiagnostic,
  type ScalarPresetNoStrongInputFilterSummary
} from "./scalarPresetNoStrongInputFilter";
import {
  evaluateRequirementQuery,
  type RequirementDiagnostic,
  type RequirementEvaluationResult,
  type RequirementObjective,
  type RequirementObjectiveSummary,
  type RequirementPredicate,
  type RequirementPredicateSummary,
  type RequirementProvenance
} from "./requirementQueryEvaluator";
import {
  knownSpecialRegionOutputIds,
  manualSpecialResolverFixtureSeed
} from "./manualSpecialResolverFixtureSeed";
import {
  manualSpecialResolverScenarios,
  type ManualSpecialResolverScenario
} from "./manualSpecialResolverScenarios";
import type { SemanticTargetRealizationDiagnostic } from "./semanticTargetCandidateSets";
import {
  runTargetGeneratorRealizationWorkflow,
  type TargetGeneratorRealizationDiagnosticGroup
} from "./targetGeneratorRealizationWorkflow";
import {
  getScalarDerivedTargetPreset,
  scalarDerivedTargetPresets,
  type ScalarDerivedPresetFamily,
  type ScalarDerivedTargetPreset,
  type ScalarDerivedVisibilityMode
} from "./scalarDerivedTargetPresets";
import {
  deriveNoSmashGroundedAttackOutputIds,
  type NoSmashGroundedAttackOutputIdsSummary
} from "./noSmashGroundedAttackOutputIds";
import type { NoSmashLookupMetadata } from "./noSmashGroundedAttackTypes";
import {
  blockedUnknownAuthority,
  candidateSeedAuthority,
  conservativeThresholdAuthority,
  manualEvidenceOnlyAuthority,
  noSmashAuthorityFromLookupMetadata,
  type RequirementQueryAuthority
} from "./requirementQueryAuthority";
import {
  buildRequirementObjectiveAuthorityDisplay,
  buildRequirementPredicateAuthorityDisplay,
  type RequirementQueryAuthorityDisplaySummary
} from "./requirementQueryAuthorityDisplay";
import {
  getNoSmashRequirementSemanticSource,
  NO_SMASH_REQUIREMENT_QUERY_LABEL
} from "./requirementSemanticSourceRegistry";
import {
  getStandingGroundedMovementOutcomeMemberships,
  listPromotedStandingGroundedMovementSources
} from "./standingGroundedMovementOutcomeMemberships";
import { summarizeMovementRequirementOverlap } from "./standingGroundedMovementMembershipSetOperations";
import { buildStandingGroundedMovementOutcomeOverlay } from "./standingGroundedMovementOutcomeOverlays";
import { listMovementCompoundPresets } from "../solver/movementSemanticPresets";
import {
  NO_SMASH_NEUTRAL_FIXTURE_PATH,
  NO_SMASH_NEUTRAL_SOURCE_SHEET,
  NO_SMASH_NEUTRAL_SOURCE_VARIANT,
  NO_SMASH_NEUTRAL_SOURCE_WORKBOOK
} from "./noSmashGroundedAttackMetadata";

export type TargetGeneratorDevReportStatus = "ok" | "warning" | "error";

export type TargetGeneratorDiagnosticGroup = {
  severity: SemanticTargetRealizationDiagnostic["severity"];
  code: string;
  count: number;
};

export type TargetGeneratorCandidateSetSummary = {
  scenarioId: string;
  label: string;
  situation: string;
  requestSummary: string;
  candidateSetId?: string;
  candidateCount: number;
  validationStatus?: string;
  validationRepresents?: string;
  provenanceSourceKind?: string;
  sampleOutputIds: readonly string[];
  diagnostics: readonly SemanticTargetRealizationDiagnostic[];
};

export type TargetGeneratorScenarioPreset = {
  presetId: string;
  label: string;
  situation: string;
  requestSummary: string;
  sourceScenarioId: string;
  sourceFixtureResolver?: string;
  realizationHandoffAllowed: boolean;
  diagnosticControl: boolean;
  limitationNotes: readonly string[];
  diagnosticExpectations: readonly string[];
};

export type TargetGeneratorRealizationWorkflowStatus = {
  workflowId: string;
  selectedScenarioId: string;
  candidateSetId?: string;
  label?: string;
  candidateCount: number;
  sampleOutputIds: readonly string[];
  adaptedTargetCount: number;
  realizationConfigProvided: boolean;
  bridgeRan: boolean;
  diagnostics: readonly SemanticTargetRealizationDiagnostic[];
  diagnosticGroups: readonly TargetGeneratorRealizationDiagnosticGroup[];
};

export type TargetGeneratorScalarPresetSectionId =
  | "general_control"
  | "general_angle_window"
  | "special_move_vector";

export type TargetGeneratorScalarPresetSummary = {
  presetId: string;
  label: string;
  displayLabel: string;
  family: ScalarDerivedPresetFamily;
  inputSource: "LEFT_STICK";
  metricId: string;
  predicate: ScalarMetricPredicate;
  predicateSummary: string;
  semanticLevel: "candidate_seed";
  validationStatus: string;
  validationRepresents: string;
  provenanceSourceKind: string;
  visibilityModes: readonly ScalarDerivedVisibilityMode[];
  tags: readonly string[];
  notes: readonly string[];
  limitations: readonly string[];
};

export type TargetGeneratorScalarPresetSection = {
  sectionId: TargetGeneratorScalarPresetSectionId;
  title: string;
  summary: string;
  defaultCollapsed: boolean;
  toggleable: boolean;
  presets: readonly TargetGeneratorScalarPresetSummary[];
};

export const defaultScalarDerivedPresetId = "horizontal-control-distance-over-60";

export type TargetGeneratorRequirementQuerySummary = {
  queryId: string;
  label: string;
  candidateSeedKind: string;
  candidateSeedLabel: string;
  candidateSeedAuthority: RequirementQueryAuthority;
  candidateCount: number;
  includedCandidateCount: number;
  excludedCandidateCount: number;
  rankedCandidateCount: number;
  includePredicates: readonly string[];
  excludePredicates: readonly string[];
  includePredicateAuthorities: readonly RequirementQueryAuthorityDisplaySummary[];
  excludePredicateAuthorities: readonly RequirementQueryAuthorityDisplaySummary[];
  includePredicateAuthorityLabels: readonly string[];
  excludePredicateAuthorityLabels: readonly string[];
  objectives: readonly string[];
  objectiveAuthorities: readonly RequirementQueryAuthorityDisplaySummary[];
  objectiveAuthorityLabels: readonly string[];
  sampleRankedOutputIds: readonly string[];
  diagnostics: readonly RequirementDiagnostic[];
  limitations: readonly string[];
};

export type TargetGeneratorNoSmashSummaryDiagnostic = {
  severity: "info" | "warning" | "error";
  code: string;
  message: string;
};

export type TargetGeneratorNoSmashRequirementQuerySummary = {
  label: string;
  sourceId: string;
  mapVariantId: string;
  mapVariantLabel: string;
  context: string;
  sourceLabels: readonly string[];
  userFacingLabels: readonly string[];
  excludedSmashOutputIdCount: number;
  sampleExcludedSmashOutputIds: readonly string[];
  candidateCountBeforeExclusion: number;
  candidateCountAfterExclusion: number;
  sampleKeptOutputIds: readonly string[];
  sampleRemovedOutputIds: readonly string[];
  validationStatus: string;
  provenanceSourceKind: string;
  provenanceStrategy: string;
  authority: RequirementQueryAuthority;
  lookupMetadata: NoSmashLookupMetadata;
  provenanceNotes: readonly string[];
  diagnostics: readonly TargetGeneratorNoSmashSummaryDiagnostic[];
  limitations: readonly string[];
  requirementQuerySummary: TargetGeneratorRequirementQuerySummary;
};

export type TargetGeneratorScalarPresetCandidateSummary = {
  selectedPresetId: string;
  label: string;
  sectionId: TargetGeneratorScalarPresetSectionId;
  metricId: string;
  predicateSummary: string;
  semanticLevel: "candidate_seed";
  candidateCount: number;
  inspectedOutputs: number;
  matchedOutputs: number;
  skippedWithoutMetric: number;
  sampleOutputIds: readonly string[];
  diagnostics: readonly SemanticTargetRealizationDiagnostic[];
  limitations: readonly string[];
  noStrongInputFilterSummary: ScalarPresetNoStrongInputFilterSummary;
  requirementQuerySummary: TargetGeneratorRequirementQuerySummary;
  noSmashRequirementQuerySummary: TargetGeneratorNoSmashRequirementQuerySummary;
};

export type TargetGeneratorNoStrongInputThresholdSummary = {
  id: NoStrongInputThresholdFamilyId;
  label: string;
  context: string;
  activationThresholdDescription: string;
  safeBoundContribution: string;
  coveredByCoreEnvelope: boolean;
  coveredByCoreEnvelopeExplanation: string;
  sourceProvenanceNote: string;
  validationStatus: string;
  validationPosture: string;
  limitations: readonly string[];
};

export type TargetGeneratorNoStrongInputSummary = {
  bounds: typeof noStrongInputEffectiveBounds;
  coveredStrongInputFamilies: readonly NoStrongInputThresholdFamilyId[];
  thresholdInventory: readonly TargetGeneratorNoStrongInputThresholdSummary[];
  allowedOutputIdCount: number;
  forbiddenOutputIdCount: number;
  sampleAllowedOutputIds: readonly string[];
  sampleForbiddenOutputIds: readonly string[];
  semanticClassification: "conservative_avoidance_envelope_eligibility_bound";
  semanticClassificationDescription: string;
  validationProvenancePosture: string;
  authority: RequirementQueryAuthority;
  diagnostics: readonly NoStrongInputCandidateSetDiagnostic[];
  limitations: readonly string[];
};

export type TargetGeneratorMovementOutcomeMembershipSummary = {
  registryId: string;
  sourceId: string;
  sourceKind: "validated_resolved_outcome_membership";
  requirementLabel: string;
  scope: string;
  context: string;
  mapVariantId: string;
  mapVariantLabel: string;
  totalMembershipCount: number;
  outcomeMemberships: readonly {
    membershipId: string;
    sourceOutcomeLabel: string;
    outputIdCount: number;
    matchedRawCoordCount: number;
    sampleMatchedRawCoords: readonly { raw_x: number; raw_y: number }[];
    diagnostics: readonly string[];
  }[];
  rawMappingBasisNote: string;
  note: string;
};

export type TargetGeneratorMovementCompoundPresetSummary = {
  presetId: string;
  label: string;
  childRequirementCount: number;
  childRequirements: readonly {
    requirementId: string;
    label: string;
    registryId: string;
    sourceOutcomeLabel: string;
    operator: "IN" | "NOT_IN";
  }[];
  intersectionOutputIdCount: number;
  unionOutputIdCount: number;
  sampleIntersectionOutputIds: readonly string[];
  sampleUnionOutputIds: readonly string[];
  rawIntersectionMatchedCount: number;
  sampleIntersectionRawCoords: readonly { raw_x: number; raw_y: number }[];
  diagnostics: readonly string[];
  limitations: readonly string[];
};

export type TargetGeneratorDevReport = {
  status: TargetGeneratorDevReportStatus;
  selectedScenarioId: string;
  selectedScalarPresetId: string;
  scenarioPresets: readonly TargetGeneratorScenarioPreset[];
  dataset: {
    datasetId: string;
    inputSource: string;
  };
  fixture: {
    fixtureId: string;
    fixtureVersion: number;
    valid: boolean;
    situationCount: number;
    resolverCount: number;
    evidenceCount: number;
    diagnostics: readonly SemanticTargetRealizationDiagnostic[];
  };
  resolverConversion: {
    attemptedCount: number;
    convertedCount: number;
    failedCount: number;
    diagnostics: readonly SemanticTargetRealizationDiagnostic[];
  };
  membershipSummaries: readonly {
    membershipId: string;
    label: string;
    inputSource: "LEFT_STICK";
    sourceKind: string;
    authority: RequirementQueryAuthority;
    outputIdCount: number;
    sampleOutputIds: readonly string[];
    diagnostics: readonly SemanticTargetRealizationDiagnostic[];
  }[];
  movementOutcomeMembershipSummaries: readonly TargetGeneratorMovementOutcomeMembershipSummary[];
  movementCompoundPresetSummaries: readonly TargetGeneratorMovementCompoundPresetSummary[];
  candidateSetSummaries: readonly TargetGeneratorCandidateSetSummary[];
  realizationWorkflow: TargetGeneratorRealizationWorkflowStatus;
  explanationSummaries: readonly {
    resolverId: string;
    situation: string;
    outputId: string;
    outcomeSummary: string;
    matchedRuleId?: string;
    predicateSummary?: string;
    evidenceRefs: readonly string[];
    validationStatus: string;
    validationScope: string;
  }[];
  scalarPresetSections: readonly TargetGeneratorScalarPresetSection[];
  selectedScalarPresetCandidateSummary: TargetGeneratorScalarPresetCandidateSummary;
  noStrongInputSummary: TargetGeneratorNoStrongInputSummary;
  noStrongInputRankingSummary: NoStrongInputRankingSummary;
  scalarExamples: readonly {
    exampleId: string;
    label: string;
    metricId: string;
    candidateCount: number;
    inspectedOutputs: number;
    matchedOutputs: number;
    skippedWithoutMetric: number;
    sampleOutputIds: readonly string[];
    diagnostics: readonly SemanticTargetRealizationDiagnostic[];
  }[];
  diagnostics: readonly SemanticTargetRealizationDiagnostic[];
  diagnosticGroups: readonly TargetGeneratorDiagnosticGroup[];
  limitations: readonly string[];
};

export function buildTargetGeneratorDevReport(args: {
  dataset: IndexedDataset;
  fixture?: ManualParamsResolverFixture;
  scenarios?: readonly ManualSpecialResolverScenario[];
  sampleLimit?: number;
  selectedScenarioId?: string;
  selectedScalarPresetId?: string;
}): TargetGeneratorDevReport {
  const dataset = args.dataset;
  const fixture = args.fixture ?? manualSpecialResolverFixtureSeed;
  const scenarios = args.scenarios ?? manualSpecialResolverScenarios;
  const sampleLimit = args.sampleLimit ?? 3;
  const selectedScenarioId = selectScenarioId(args.selectedScenarioId, scenarios);
  const selectedScalarPresetId = selectScalarPresetId(args.selectedScalarPresetId);
  const selectedScenarios = scenarios.filter(
    (scenario) => scenario.scenarioId === selectedScenarioId
  );
  const scenarioPresets = buildScenarioPresets({ fixture, scenarios });

  const validation = validateManualParamsResolverFixture(fixture);
  const diagnostics: SemanticTargetRealizationDiagnostic[] = [
    ...validation.diagnostics
  ];
  const resolverConversionDiagnostics: SemanticTargetRealizationDiagnostic[] = [];
  const convertedResolvers = new Map<
    string,
    NonNullable<ReturnType<typeof fixtureEntryToManualParamsResolver>["resolver"]>
  >();

  for (const entry of fixture.resolvers) {
    const conversion = fixtureEntryToManualParamsResolver({ fixture, entry });
    resolverConversionDiagnostics.push(...conversion.diagnostics);
    diagnostics.push(...conversion.diagnostics);

    if (conversion.resolver !== undefined) {
      convertedResolvers.set(entry.resolverId, conversion.resolver);
    }
  }

  const membershipSummaries = buildMembershipSummaries(dataset, sampleLimit);
  diagnostics.push(
    ...membershipSummaries.flatMap((summary) => summary.diagnostics)
  );
  const movementOutcomeMembershipSummaries =
    buildMovementOutcomeMembershipSummaries(dataset, sampleLimit);
  const movementCompoundPresetSummaries =
    buildMovementCompoundPresetSummaries(dataset);

  const candidateSetSummaries = buildCandidateSetSummaries({
    dataset,
    fixture,
    scenarios: selectedScenarios,
    sampleLimit
  });
  diagnostics.push(
    ...candidateSetSummaries.flatMap((summary) => summary.diagnostics)
  );

  const explanationSummaries = buildExplanationSummaries({
    dataset,
    fixture,
    convertedResolvers,
    selectedScenarioId,
    scenarios,
    outputId: knownSpecialRegionOutputIds[0],
    sampleLimit
  });

  const scalarExamples = buildScalarExamples(dataset, sampleLimit);
  diagnostics.push(...scalarExamples.flatMap((summary) => summary.diagnostics));

  const scalarPresetSections = buildScalarPresetSections();

  const selectedScalarPresetCandidateSummary =
    buildSelectedScalarPresetCandidateSummary({
      dataset,
      presetId: selectedScalarPresetId,
      sampleLimit
    });
  diagnostics.push(...selectedScalarPresetCandidateSummary.diagnostics);

  const noStrongInputSummary = buildNoStrongInputSummary(dataset, sampleLimit);
  const noStrongInputRankingSummary = buildNoStrongInputRankingSummary(
    dataset,
    sampleLimit
  );

  const realizationWorkflow = buildRealizationWorkflowStatus({
    dataset,
    fixture,
    selectedScenarioId,
    sampleLimit
  });
  diagnostics.push(...realizationWorkflow.diagnostics);

  const limitations = buildLimitations(
    scenarioPresets.find((preset) => preset.presetId === selectedScenarioId)
  );

  return {
    status: reportStatus(validation.valid, diagnostics, limitations),
    selectedScenarioId,
    selectedScalarPresetId,
    scenarioPresets,
    dataset: {
      datasetId: dataset.datasetId,
      inputSource: dataset.inputSource
    },
    fixture: {
      fixtureId: fixture.fixtureId,
      fixtureVersion: fixture.fixtureVersion,
      valid: validation.valid,
      situationCount: fixture.situations.length,
      resolverCount: fixture.resolvers.length,
      evidenceCount: fixture.evidence.length,
      diagnostics: validation.diagnostics
    },
    resolverConversion: {
      attemptedCount: fixture.resolvers.length,
      convertedCount: convertedResolvers.size,
      failedCount: fixture.resolvers.length - convertedResolvers.size,
      diagnostics: resolverConversionDiagnostics
    },
    membershipSummaries,
    movementOutcomeMembershipSummaries,
    movementCompoundPresetSummaries,
    candidateSetSummaries,
    realizationWorkflow,
    explanationSummaries,
    scalarPresetSections,
    selectedScalarPresetCandidateSummary,
    noStrongInputSummary,
    noStrongInputRankingSummary,
    scalarExamples,
    diagnostics,
    diagnosticGroups: groupDiagnostics(diagnostics),
    limitations
  };
}

function buildNoStrongInputSummary(
  dataset: IndexedDataset,
  sampleLimit: number
): TargetGeneratorNoStrongInputSummary {
  const candidateSummary = deriveNoStrongInputCandidateSetSummary(dataset, {
    sampleLimit
  });

  return {
    bounds: noStrongInputEffectiveBounds,
    coveredStrongInputFamilies: noStrongInputThresholdInventory.map(
      (entry) => entry.id
    ),
    thresholdInventory: noStrongInputThresholdInventory.map(thresholdSummary),
    allowedOutputIdCount: candidateSummary.allowedOutputIdCount,
    forbiddenOutputIdCount: candidateSummary.forbiddenOutputIdCount,
    sampleAllowedOutputIds: candidateSummary.sampleAllowedOutputIds,
    sampleForbiddenOutputIds: candidateSummary.sampleForbiddenOutputIds,
    semanticClassification: "conservative_avoidance_envelope_eligibility_bound",
    semanticClassificationDescription:
      "Conservative avoidance envelope / eligibility bound; not an action label or gameplay action guarantee.",
    validationProvenancePosture:
      "Params-derived threshold interpretation aligned to dataset effective outputs and output_id summaries.",
    authority: conservativeThresholdAuthority({
      scope: "No-strong-input effective-output envelope for LEFT_STICK.",
      limitations: [
        "Conservative threshold/envelope predicate only.",
        "Not exact semantic-final-outcome truth."
      ]
    }),
    diagnostics: candidateSummary.diagnostics,
    limitations: candidateSummary.limitations
  };
}

function buildNoStrongInputRankingSummary(
  dataset: IndexedDataset,
  sampleLimit: number
): NoStrongInputRankingSummary {
  const outputIds = getDatasetOutputIds(dataset);

  if (outputIds === undefined) {
    return {
      rankingId: "strongest_horizontal_within_no_strong_input",
      label: "Strongest horizontal within envelope",
      metricId: "horizontal_component_magnitude",
      bounds: noStrongInputEffectiveBounds,
      rankedOutputCount: 0,
      topRankedOutputs: [],
      diagnostics: [
        {
          severity: "error",
          code: "dataset_output_iteration_unavailable",
          message:
            "The dataset does not expose iterable effective outputs for no-strong-input ranking."
        }
      ],
      limitations: noStrongInputRankingLimitations()
    };
  }

  const result = evaluateRequirementQuery(dataset, {
    queryId: "no-strong-input:strongest-horizontal",
    label: "Strongest horizontal within no-strong-input",
    inputSource: "LEFT_STICK",
    candidateSeed: {
      kind: "output_id_list",
      seedId: "dataset-effective-output-ids",
      label: "Dataset effective output IDs",
      outputIds,
      provenance: {
        sourceKind: "compiled_dataset_effective_outputs",
        sourceIds: ["effective_outputs"],
        description:
          "Dataset effective output IDs used as the no-strong-input ranking candidate seed.",
        validationStatus: "authoritative_generated",
        represents: "candidate_seed"
      },
      limitations: [
        "Dataset output IDs are candidate seeds for requirement query evaluation."
      ]
    },
    includePredicates: [buildNoStrongInputBoundsPredicate()],
    excludePredicates: [],
    objectives: [
      {
        kind: "maximize_metric",
        objectiveId: "maximize-horizontal-component-magnitude",
        label: "Maximize horizontal component magnitude",
        metricId: "horizontal_component_magnitude",
        provenance: {
          sourceKind: "compiled_dataset_scalar_metric",
          sourceIds: ["horizontal_component_magnitude"],
          description:
            "Dataset scalar metric used to rank no-strong-input candidates.",
          validationStatus: "authoritative_generated",
          represents: "eligibility"
        },
        limitations: ["Ranking uses horizontal_component_magnitude only."]
      },
      {
        kind: "deterministic_tie_break",
        objectiveId: "output-id-ascending",
        label: "Output ID ascending tie-break",
        field: "output_id",
        direction: "ascending",
        provenance: {
          sourceKind: "app_local_requirement_query",
          sourceIds: ["output_id"],
          description: "Stable output_id ordering for deterministic reports.",
          validationStatus: "deterministic_report_order",
          represents: "candidate_seed"
        },
        limitations: ["Tie-breaks are deterministic by output_id ascending."]
      }
    ],
    context: {
      game: "SSBU",
      inputSource: "LEFT_STICK",
      situation: "generic"
    },
    provenance: {
      sourceKind: "app_local_requirement_query",
      sourceIds: ["no-strong-input", "horizontal_component_magnitude"],
      description:
        "No-strong-input strongest-horizontal ranking produced through the app-local requirement query evaluator.",
      validationStatus: "experimental",
      represents: "eligibility"
    },
    limitations: [
      "No-strong-input ranking is produced through the app-local requirement query evaluator."
    ],
    sampleLimit
  });

  return {
    rankingId: "strongest_horizontal_within_no_strong_input",
    label: "Strongest horizontal within envelope",
    metricId: "horizontal_component_magnitude",
    bounds: noStrongInputEffectiveBounds,
    rankedOutputCount: result.rankedCandidateCount,
    topRankedOutputs: result.rankedCandidates.map((candidate) => ({
      outputId: candidate.outputId,
      metricValue:
        candidate.objectiveValues["maximize-horizontal-component-magnitude"] ?? 0
    })),
    diagnostics: requirementDiagnosticsToNoStrongInputRankingDiagnostics(
      result.diagnostics
    ),
    limitations: noStrongInputRankingLimitations()
  };
}

function noStrongInputRankingLimitations(): readonly string[] {
  return [
    "Strongest-within-envelope ranking is scalar ranking inside a conservative no-strong-input envelope.",
    "Ranking is produced through the app-local requirement query evaluator.",
    "Ranking uses horizontal_component_magnitude only.",
    "Ranking does not identify action labels.",
    "Tie-breaks are deterministic by output_id ascending.",
    "Samples are capped for report display and are not full candidate exports."
  ];
}

function requirementDiagnosticsToNoStrongInputRankingDiagnostics(
  diagnostics: readonly RequirementDiagnostic[]
): NoStrongInputRankingDiagnostic[] {
  const rankingDiagnostics: NoStrongInputRankingDiagnostic[] = [];

  for (const diagnostic of diagnostics) {
    if (diagnostic.code === "effective_output_lookup_missing") {
      rankingDiagnostics.push({
        severity: diagnostic.severity === "error" ? "error" : "warning",
        code: "effective_output_lookup_missing",
        message: diagnostic.message
      });
    }
    if (diagnostic.code === "ranking_metric_missing") {
      rankingDiagnostics.push({
        severity: diagnostic.severity === "error" ? "error" : "warning",
        code: "ranking_metric_missing",
        message: diagnostic.message
      });
    }
  }

  return rankingDiagnostics;
}

function getDatasetOutputIds(dataset: IndexedDataset): readonly string[] | undefined {
  if (Array.isArray(dataset.effectiveOutputs)) {
    return dataset.effectiveOutputs.map((output) => output.output_id);
  }

  const effectiveOutputById = dataset.indexes?.effectiveOutputById;
  if (effectiveOutputById instanceof Map) {
    return Array.from(effectiveOutputById.keys());
  }

  return undefined;
}

function thresholdSummary(
  entry: NoStrongInputThresholdInventoryEntry
): TargetGeneratorNoStrongInputThresholdSummary {
  return {
    id: entry.id,
    label: entry.label,
    context: entry.context,
    activationThresholdDescription: entry.activationThresholdDescription,
    safeBoundContribution: entry.safeBoundContribution,
    coveredByCoreEnvelope: entry.coveredByCoreEnvelope,
    coveredByCoreEnvelopeExplanation: entry.coveredByCoreEnvelopeExplanation,
    sourceProvenanceNote: entry.sourceProvenanceNote,
    validationStatus: entry.validationStatus,
    validationPosture: entry.validationPosture,
    limitations: entry.limitations
  };
}

function buildScalarPresetSections(): readonly TargetGeneratorScalarPresetSection[] {
  return [
    {
      sectionId: "general_control",
      title: "General control presets",
      summary:
        "Candidate-seed presets over general effective-output distance and control metrics.",
      defaultCollapsed: false,
      toggleable: false,
      presets: scalarDerivedTargetPresets
        .filter((preset) =>
          [
            "horizontal_control_strength",
            "vertical_control_strength",
            "general_stick_strength"
          ].includes(preset.family)
        )
        .map(scalarPresetSummary)
    },
    {
      sectionId: "general_angle_window",
      title: "General angle-window presets",
      summary:
        "Candidate-seed presets over general stick angle degree windows.",
      defaultCollapsed: false,
      toggleable: false,
      presets: scalarDerivedTargetPresets
        .filter((preset) => preset.family === "general_stick_angle")
        .map(scalarPresetSummary)
    },
    {
      sectionId: "special_move_vector",
      title: "Special move vector presets",
      summary:
        "Candidate-seed presets over special move angle and distance metrics.",
      defaultCollapsed: true,
      toggleable: true,
      presets: scalarDerivedTargetPresets
        .filter((preset) =>
          ["special_vector_strength", "special_vector_angle"].includes(
            preset.family
          )
        )
        .map(scalarPresetSummary)
    }
  ];
}

function scalarPresetSummary(
  preset: ScalarDerivedTargetPreset
): TargetGeneratorScalarPresetSummary {
  return {
    presetId: preset.presetId,
    label: preset.label,
    displayLabel: displayLabelForScalarPreset(preset),
    family: preset.family,
    inputSource: preset.inputSource,
    metricId: preset.metricId,
    predicate: preset.predicate,
    predicateSummary: formatScalarMetricPredicate(preset.predicate),
    semanticLevel: preset.semanticLevel,
    validationStatus: preset.validation.status,
    validationRepresents: preset.validation.represents,
    provenanceSourceKind: preset.validation.provenance.sourceKind,
    visibilityModes: preset.visibility.modes,
    tags: preset.tags,
    notes: preset.notes,
    limitations: preset.limitations
  };
}

function displayLabelForScalarPreset(
  preset: ScalarDerivedTargetPreset
): string {
  switch (preset.family) {
    case "special_vector_angle":
      return "Special move angle";
    case "special_vector_strength":
      return "Special move distance";
    default:
      return preset.label;
  }
}

function selectScalarPresetId(requestedPresetId: string | undefined): string {
  if (
    requestedPresetId !== undefined &&
    getScalarDerivedTargetPreset(requestedPresetId) !== undefined
  ) {
    return requestedPresetId;
  }

  return defaultScalarDerivedPresetId;
}

function buildSelectedScalarPresetCandidateSummary(args: {
  dataset: IndexedDataset;
  presetId: string;
  sampleLimit: number;
}): TargetGeneratorScalarPresetCandidateSummary {
  const preset =
    getScalarDerivedTargetPreset(args.presetId) ??
    getScalarDerivedTargetPreset(defaultScalarDerivedPresetId);

  if (preset === undefined) {
    return {
      selectedPresetId: defaultScalarDerivedPresetId,
      label: "Horizontal control distance",
      sectionId: "general_control",
      metricId: "horizontal_component_magnitude",
      predicateSummary: "> 60",
      semanticLevel: "candidate_seed",
      candidateCount: 0,
      inspectedOutputs: 0,
      matchedOutputs: 0,
      skippedWithoutMetric: 0,
      sampleOutputIds: [],
      diagnostics: [
        {
          severity: "error",
          code: "metric_not_found",
          message:
            "Default scalar-derived preset horizontal-control-distance-over-60 was not found."
        }
      ],
      limitations: [
        "Scalar-derived preset candidate generation is unavailable without a selected preset."
      ],
      noStrongInputFilterSummary: emptyScalarPresetNoStrongInputFilterSummary(
        "Horizontal control distance"
      ),
      requirementQuerySummary: emptyRequirementQuerySummary(
        "selected-scalar-preset:no-strong-input"
      ),
      noSmashRequirementQuerySummary: emptyNoSmashRequirementQuerySummary(
        "Horizontal control distance",
        "selected-scalar-preset:no-smash"
      )
    };
  }

  const result = generateScalarThresholdCandidateSet(args.dataset, {
    requestId: `scalar-derived-preset:${preset.presetId}`,
    label: displayLabelForScalarPreset(preset),
    inputSource: preset.inputSource,
    metricId: preset.metricId,
    predicate: preset.predicate,
    acceptableCapabilities: ["xy_multitilt"],
    context: {
      situation: "generic"
    },
    candidateSetId: `target-generator-report:scalar-derived:${preset.presetId}`,
    tags: ["target-generator-report", "scalar-derived-preset", ...preset.tags],
    notes: [
      ...preset.notes,
      "Selected scalar-derived preset generation remains candidate_seed output, not final gameplay outcome truth."
    ]
  });

  const candidates = result.candidateSet?.candidates ?? [];
  const candidateOutputIds = candidates.flatMap((candidate) =>
    candidate.outputId === undefined ? [] : [candidate.outputId]
  );

  const requirementQuery = evaluateRequirementQuery(args.dataset, {
    queryId: `selected-scalar-preset:${preset.presetId}:no-strong-input`,
    label: `${displayLabelForScalarPreset(preset)} plus no-strong-input`,
    inputSource: "LEFT_STICK",
    candidateSeed: {
      kind: "scalar_preset_candidate_seed",
      seedId: `scalar-derived-preset:${preset.presetId}`,
      label: displayLabelForScalarPreset(preset),
      outputIds: candidateOutputIds,
      presetId: preset.presetId,
      metricId: preset.metricId,
      provenance: {
        sourceKind: "app_local_scalar_preset",
        sourceIds: [preset.presetId, preset.metricId],
        description:
          "Selected scalar-derived preset output IDs generated before requirement query evaluation.",
        validationStatus: preset.validation.status,
        represents: "candidate_seed"
      },
      limitations: preset.limitations
    },
    includePredicates: [
      buildSelectedScalarPresetOutputIdSetPredicate({
        preset,
        outputIds: candidateOutputIds
      }),
      buildNoStrongInputBoundsPredicate()
    ],
    excludePredicates: [buildDevProExampleOutputIdSetPredicate()],
    objectives: buildSelectedScalarPresetObjectives(preset),
    context: {
      game: "SSBU",
      inputSource: "LEFT_STICK",
      situation: "generic"
    },
    provenance: {
      sourceKind: "app_local_requirement_query",
      sourceIds: [preset.presetId, "no-strong-input"],
      description:
        "Selected scalar preset candidates filtered through no-strong-input bounds by the app-local requirement query evaluator.",
      validationStatus: "experimental",
      represents: "eligibility"
    },
    limitations: [
      "Selected scalar-derived preset plus no-strong-input filtering is produced through the app-local requirement query evaluator."
    ],
    sampleLimit: args.sampleLimit
  });
  const noSmashRequirementQuerySummary = buildNoSmashRequirementQuerySummary({
    dataset: args.dataset,
    preset,
    candidateOutputIds,
    sampleLimit: args.sampleLimit
  });

  return {
    selectedPresetId: preset.presetId,
    label: displayLabelForScalarPreset(preset),
    sectionId: sectionIdForScalarPresetFamily(preset.family),
    metricId: preset.metricId,
    predicateSummary: formatScalarMetricPredicate(preset.predicate),
    semanticLevel: preset.semanticLevel,
    candidateCount: candidates.length,
    inspectedOutputs: result.stats.inspectedOutputs,
    matchedOutputs: result.stats.matchedOutputs,
    skippedWithoutMetric: result.stats.skippedWithoutMetric,
    sampleOutputIds: candidateOutputIds.slice(0, args.sampleLimit),
    diagnostics: result.diagnostics,
    limitations: preset.limitations,
    noStrongInputFilterSummary: scalarPresetNoStrongInputFilterSummaryFromRequirementQuery(
      {
        selectedPresetLabel: displayLabelForScalarPreset(preset),
        originalCandidateCount: candidateOutputIds.length,
        result: requirementQuery
      }
    ),
    requirementQuerySummary: summarizeRequirementQueryResult(requirementQuery),
    noSmashRequirementQuerySummary
  };
}

function emptyScalarPresetNoStrongInputFilterSummary(
  selectedPresetLabel: string
): ScalarPresetNoStrongInputFilterSummary {
  return {
    selectedPresetLabel,
    originalCandidateCount: 0,
    filteredCandidateCount: 0,
    removedCount: 0,
    sampleKeptOutputIds: [],
    sampleRemovedOutputIds: [],
    diagnostics: [],
    limitations: [
      "No-strong-input filtering is unavailable without a selected scalar-derived preset."
    ]
  };
}

function scalarPresetNoStrongInputFilterSummaryFromRequirementQuery(args: {
  selectedPresetLabel: string;
  originalCandidateCount: number;
  result: RequirementEvaluationResult;
}): ScalarPresetNoStrongInputFilterSummary {
  return {
    selectedPresetLabel: args.selectedPresetLabel,
    originalCandidateCount: args.originalCandidateCount,
    filteredCandidateCount: args.result.includedCandidateCount,
    removedCount: args.result.excludedCandidateCount,
    sampleKeptOutputIds: args.result.rankedCandidates.map(
      (candidate) => candidate.outputId
    ),
    sampleRemovedOutputIds: args.result.removedSamples.map(
      (sample) => sample.outputId
    ),
    diagnostics: requirementDiagnosticsToScalarFilterDiagnostics(
      args.result.diagnostics
    ),
    limitations: [
      "No-strong-input filtering is a candidate safety bound over dataset effective outputs.",
      "Filtering is produced through the app-local requirement query evaluator.",
      "Filtering does not rank candidates or identify action labels.",
      "Only one selected scalar-derived preset is filtered at a time.",
      "Samples are capped for report display and are not full candidate exports."
    ]
  };
}

function requirementDiagnosticsToScalarFilterDiagnostics(
  diagnostics: readonly RequirementDiagnostic[]
): ScalarPresetNoStrongInputFilterDiagnostic[] {
  return diagnostics.flatMap((diagnostic) =>
    diagnostic.code === "effective_output_lookup_missing"
      ? [
          {
            severity: "warning" as const,
            code: "effective_output_lookup_missing" as const,
            message: diagnostic.message
          }
        ]
      : []
  );
}

function buildSelectedScalarPresetObjectives(
  preset: ScalarDerivedTargetPreset
): readonly RequirementObjective[] {
  if (!isScalarPresetAngleMetric(preset.metricId)) {
    return [];
  }

  const angleTargetDeg = angleTargetDegForPreset(preset);
  if (angleTargetDeg === undefined) {
    return [];
  }

  const label = `${displayLabelForScalarPreset(preset)} closest to ${formatDegrees(
    angleTargetDeg
  )}`;

  return [
    {
      kind: "closest_angle",
      objectiveId: `closest-angle:${preset.presetId}`,
      label,
      metricId: preset.metricId,
      targetDeg: angleTargetDeg,
      direction: "ascending",
      tieBreak: "output_id_ascending",
      provenance: {
        sourceKind: "compiled_dataset_scalar_metric",
        sourceIds: [preset.metricId],
        description:
          "Dataset scalar angle metric used to rank selected preset candidates by circular angular distance.",
        validationStatus: preset.validation.status,
        represents: "priority_resolution"
      },
      limitations: [
        "Closest-angle ranking is a degree-distance objective over an existing scalar angle metric.",
        "Closest-angle ranking is not a gameplay outcome predicate.",
        "General stick angle and Special move angle remain separate metrics."
      ]
    }
  ];
}

function buildSelectedScalarPresetOutputIdSetPredicate(args: {
  preset: ScalarDerivedTargetPreset;
  outputIds: readonly string[];
}): RequirementPredicate {
  return {
    kind: "output_id_set",
    predicateId: `selected-scalar-preset-output-id-set:${args.preset.presetId}`,
    label: "Selected scalar preset output_id set",
    outputIds: args.outputIds,
    provenance: {
      sourceKind: "app_local_scalar_preset_candidate_set",
      sourceIds: [args.preset.presetId, args.preset.metricId],
      description:
        "Output IDs generated by the selected scalar preset and fed back as an explicit requirement query membership predicate.",
      validationStatus: args.preset.validation.status,
      represents: "candidate_seed"
    },
    limitations: [
      "Selected scalar preset output_id set is a workflow membership check, not semantic truth.",
      "Samples are capped for report display and are not full candidate exports."
    ]
  };
}

function buildDevProExampleOutputIdSetPredicate(): RequirementPredicate {
  return {
    kind: "output_id_set",
    predicateId: "dev-pro-example-output-id-exclude-set",
    label: "Dev/pro example output_id exclude set",
    outputIds: ["left_stick:00000"],
    provenance: {
      sourceKind: "app_local_dev_pro_example_output_id_set",
      sourceIds: ["dev-pro-example-output-id-exclude-set"],
      description:
        "Tiny deterministic app-local example set used only to prove output_id-set predicate workflow rendering.",
      validationStatus: "example_fixture_not_semantic_truth",
      represents: "candidate_seed"
    },
    limitations: [
      "Example output_id set is not a semantic outcome source.",
      "Example output_id set is intentionally tiny and app-local.",
      "Samples are capped for report display and are not full candidate exports."
    ]
  };
}

function isScalarPresetAngleMetric(
  metricId: string
): metricId is "angle_from_horizontal_deg" | "special_angle_from_horizontal_deg" {
  return (
    metricId === "angle_from_horizontal_deg" ||
    metricId === "special_angle_from_horizontal_deg"
  );
}

function angleTargetDegForPreset(
  preset: ScalarDerivedTargetPreset
): number | undefined {
  if (
    preset.metricId !== "angle_from_horizontal_deg" &&
    preset.metricId !== "special_angle_from_horizontal_deg"
  ) {
    return undefined;
  }

  const predicate = preset.predicate;
  if (predicate.kind === "range") {
    const min = predicate.min ?? predicate.max;
    const max = predicate.max ?? predicate.min;
    if (min !== undefined && max !== undefined) {
      return (min + max) / 2;
    }
  }

  if (predicate.kind === "equals") {
    return predicate.value;
  }

  return undefined;
}

function summarizeRequirementQueryResult(
  result: RequirementEvaluationResult
): TargetGeneratorRequirementQuerySummary {
  const includePredicateSummaries = result.predicateSummaries.filter(
    (summary) => summary.polarity === "include"
  );
  const excludePredicateSummaries = result.predicateSummaries.filter(
    (summary) => summary.polarity === "exclude"
  );
  const includePredicateAuthorities = includePredicateSummaries.map(
    buildRequirementPredicateAuthorityDisplay
  );
  const excludePredicateAuthorities = excludePredicateSummaries.map(
    buildRequirementPredicateAuthorityDisplay
  );
  const objectiveAuthorities = result.objectiveSummaries.map(
    buildRequirementObjectiveAuthorityDisplay
  );

  return {
    queryId: result.queryId,
    label: result.label,
    candidateSeedKind: result.candidateSeedSummary.kind,
    candidateSeedLabel: result.candidateSeedSummary.label,
    candidateSeedAuthority: candidateSeedAuthority({
      scope: `Requirement query candidate seed: ${result.candidateSeedSummary.label}.`,
      limitations: [
        "Candidate seeds are workflow starting points.",
        "Candidate seeds are not final semantic outcomes."
      ]
    }),
    candidateCount: result.candidateCount,
    includedCandidateCount: result.includedCandidateCount,
    excludedCandidateCount: result.excludedCandidateCount,
    rankedCandidateCount: result.rankedCandidateCount,
    includePredicates: includePredicateSummaries.map(
      formatRequirementPredicateSummary
    ),
    excludePredicates: excludePredicateSummaries.map(
      formatRequirementPredicateSummary
    ),
    includePredicateAuthorities,
    excludePredicateAuthorities,
    includePredicateAuthorityLabels: includePredicateAuthorities.map(
      (authority) => authority.displayText
    ),
    excludePredicateAuthorityLabels: excludePredicateAuthorities.map(
      (authority) => authority.displayText
    ),
    objectives: result.objectiveSummaries.map(formatRequirementObjectiveSummary),
    objectiveAuthorities,
    objectiveAuthorityLabels: objectiveAuthorities.map(
      (authority) => authority.displayText
    ),
    sampleRankedOutputIds: result.rankedCandidates.map(
      (candidate) => candidate.outputId
    ),
    diagnostics: result.diagnostics,
    limitations: result.limitations
  };
}

function formatRequirementPredicateSummary(
  summary: RequirementPredicateSummary
): string {
  const counts = `${summary.passedCount} passed, ${summary.failedCount} failed`;
  const provenance = `source: ${summary.provenanceSourceKind}; validation: ${summary.validationStatus}`;

  if (summary.kind === "output_id_set") {
    return `${summary.label} (${summary.predicateId}; output_id_set ${summary.polarity}; size ${summary.outputIdSetSize ?? 0}; ${formatOutputIdSamples(summary.sampleOutputIds ?? [])}; ${counts}; ${provenance}; limitations: ${summary.limitations.join(" ")})`;
  }

  return `${summary.label} (${summary.predicateId}; ${summary.kind} ${summary.polarity}; ${counts}; ${provenance})`;
}

function formatRequirementObjectiveSummary(
  summary: RequirementObjectiveSummary
): string {
  if (summary.kind === "closest_angle") {
    const target =
      summary.targetDeg === undefined ? "unknown target" : formatDegrees(summary.targetDeg);
    return `${summary.label} (${summary.metricId ?? "unknown metric"}, ${target}, distance ascending, output_id tie-break)`;
  }

  if (summary.kind === "maximize_metric") {
    return `${summary.label} (${summary.metricId ?? "unknown metric"}, descending)`;
  }

  return summary.label;
}

function formatOutputIdSamples(outputIds: readonly string[]): string {
  return outputIds.length === 0
    ? "sample output_id: none"
    : `sample output_id: ${outputIds.join(", ")}`;
}

function emptyRequirementQuerySummary(
  queryId: string
): TargetGeneratorRequirementQuerySummary {
  return {
    queryId,
    label: "Requirement query unavailable",
    candidateSeedKind: "unavailable",
    candidateSeedLabel: "Unavailable",
    candidateSeedAuthority: blockedUnknownAuthority({
      scope: "Unavailable requirement query candidate seed.",
      limitations: [
        "Requirement query candidate seed is unavailable without selected preset context.",
        "Blocked/unknown requirements are not usable until their source is resolved."
      ]
    }),
    candidateCount: 0,
    includedCandidateCount: 0,
    excludedCandidateCount: 0,
    rankedCandidateCount: 0,
    includePredicates: [],
    excludePredicates: [],
    includePredicateAuthorities: [],
    excludePredicateAuthorities: [],
    includePredicateAuthorityLabels: [],
    excludePredicateAuthorityLabels: [],
    objectives: [],
    objectiveAuthorities: [],
    objectiveAuthorityLabels: [],
    sampleRankedOutputIds: [],
    diagnostics: [],
    limitations: [
      "Requirement query evaluation is unavailable without a selected scalar-derived preset."
    ]
  };
}

function emptyNoSmashRequirementQuerySummary(
  selectedPresetLabel: string,
  queryId: string
): TargetGeneratorNoSmashRequirementQuerySummary {
  const lookupMetadata = unavailableNoSmashLookupMetadata();
  const noSmashSource = getNoSmashRequirementSemanticSource();

  return {
    label: NO_SMASH_REQUIREMENT_QUERY_LABEL,
    sourceId: "unavailable",
    mapVariantId: noSmashSource.mapVariantId,
    mapVariantLabel: noSmashSource.mapVariantLabel,
    context: noSmashSource.context,
    sourceLabels: [],
    userFacingLabels: [],
    excludedSmashOutputIdCount: 0,
    sampleExcludedSmashOutputIds: [],
    candidateCountBeforeExclusion: 0,
    candidateCountAfterExclusion: 0,
    sampleKeptOutputIds: [],
    sampleRemovedOutputIds: [],
    validationStatus: "unavailable",
    provenanceSourceKind: "unavailable",
    provenanceStrategy: "unavailable",
    authority: noSmashAuthorityFromLookupMetadata({
      lookupMetadata,
      limitations: [
        "No-smash authority is unavailable without selected preset context."
      ]
    }),
    lookupMetadata,
    provenanceNotes: [],
    diagnostics: [
      {
        severity: "warning",
        code: "no_smash_summary_unavailable",
        message:
          "No-smash requirement query summary is unavailable without a selected scalar-derived preset."
      }
    ],
    limitations: [
      "No-smash requirement query summary is unavailable without a selected scalar-derived preset.",
      "No-smash and no-strong-input are separate summaries.",
      "No-smash summary here does not generalize to all contexts, states, or controllers."
    ],
    requirementQuerySummary: {
      ...emptyRequirementQuerySummary(queryId),
      label: `${selectedPresetLabel} plus no-smash`
    }
  };
}

function buildNoSmashRequirementQuerySummary(args: {
  dataset: IndexedDataset;
  preset: ScalarDerivedTargetPreset;
  candidateOutputIds: readonly string[];
  sampleLimit: number;
}): TargetGeneratorNoSmashRequirementQuerySummary {
  const noSmashOutputIds = deriveNoSmashGroundedAttackOutputIds({
    dataset: args.dataset,
    sampleLimit: args.sampleLimit
  });
  const selectedPresetLabel = displayLabelForScalarPreset(args.preset);
  const queryId = `selected-scalar-preset:${args.preset.presetId}:no-smash`;
  const blockedDiagnostics = noSmashOutputIds.diagnostics.map((diagnostic) => ({
    severity: diagnostic.severity,
    code: diagnostic.code,
    message: diagnostic.message
  }));

  if (noSmashOutputIds.status !== "derived_from_dataset_resolved_outcome_lookup") {
    return {
      label: NO_SMASH_REQUIREMENT_QUERY_LABEL,
      sourceId: noSmashOutputIds.sourceId,
      mapVariantId: noSmashOutputIds.mapVariant.mapVariantId,
      mapVariantLabel: noSmashOutputIds.mapVariant.mapVariantLabel,
      context: noSmashOutputIds.context.situation,
      sourceLabels: noSmashOutputIds.includedSourceLabels,
      userFacingLabels: noSmashOutputIds.includedUserFacingLabels,
      excludedSmashOutputIdCount: 0,
      sampleExcludedSmashOutputIds: [],
      candidateCountBeforeExclusion: args.candidateOutputIds.length,
      candidateCountAfterExclusion: args.candidateOutputIds.length,
      sampleKeptOutputIds: args.candidateOutputIds.slice(0, args.sampleLimit),
      sampleRemovedOutputIds: [],
      validationStatus: noSmashOutputIds.provenance.validationStatus,
      provenanceSourceKind: noSmashOutputIds.provenance.sourceKind,
      provenanceStrategy: noSmashOutputIds.provenance.runtimeLookup.strategy,
      authority: noSmashAuthorityFromLookupMetadata({
        lookupMetadata: noSmashOutputIds.provenance.lookupMetadata,
        limitations: noSmashOutputIds.limitations
      }),
      lookupMetadata: noSmashOutputIds.provenance.lookupMetadata,
      provenanceNotes: noSmashOutputIds.provenance.notes,
      diagnostics: blockedDiagnostics,
      limitations: [
        ...noSmashOutputIds.limitations,
        "No-smash and no-strong-input are separate summaries.",
        "No-smash summary here does not generalize to all contexts, states, or controllers."
      ],
      requirementQuerySummary: {
        ...emptyRequirementQuerySummary(queryId),
        label: `${selectedPresetLabel} plus no-smash`,
        candidateCount: args.candidateOutputIds.length,
        includedCandidateCount: args.candidateOutputIds.length
      }
    };
  }

  const noSmashQueryResult = evaluateRequirementQuery(args.dataset, {
    queryId,
    label: `${selectedPresetLabel} plus no-smash`,
    inputSource: "LEFT_STICK",
    candidateSeed: {
      kind: "scalar_preset_candidate_seed",
      seedId: `scalar-derived-preset:${args.preset.presetId}`,
      label: selectedPresetLabel,
      outputIds: args.candidateOutputIds,
      presetId: args.preset.presetId,
      metricId: args.preset.metricId,
      provenance: {
        sourceKind: "app_local_scalar_preset",
        sourceIds: [args.preset.presetId, args.preset.metricId],
        description:
          "Selected scalar-derived preset output IDs generated before no-smash requirement query evaluation.",
        validationStatus: args.preset.validation.status,
        represents: "candidate_seed"
      },
      limitations: args.preset.limitations
    },
    includePredicates: [
      buildSelectedScalarPresetOutputIdSetPredicate({
        preset: args.preset,
        outputIds: args.candidateOutputIds
      })
    ],
    excludePredicates: [buildNoSmashOutputIdSetPredicate(noSmashOutputIds)],
    objectives: buildSelectedScalarPresetObjectives(args.preset),
    context: {
      game: "SSBU",
      inputSource: "LEFT_STICK",
      situation: "generic"
    },
    provenance: {
      sourceKind: "app_local_requirement_query",
      sourceIds: [
        args.preset.presetId,
        noSmashOutputIds.sourceId,
        noSmashOutputIds.mapVariant.mapVariantId
      ],
      description:
        "Selected scalar preset candidates filtered by no-smash smash-outcome exclusion through the app-local requirement query evaluator.",
      validationStatus: "experimental",
      represents: "eligibility"
    },
    limitations: [
      "No-smash requirement query excludes source-backed smash outcomes from standing neutral grounded attacks.",
      "No-smash and no-strong-input are separate summaries."
    ],
    sampleLimit: args.sampleLimit
  });

  return {
    label: NO_SMASH_REQUIREMENT_QUERY_LABEL,
    sourceId: noSmashOutputIds.sourceId,
    mapVariantId: noSmashOutputIds.mapVariant.mapVariantId,
    mapVariantLabel: noSmashOutputIds.mapVariant.mapVariantLabel,
    context: noSmashOutputIds.context.situation,
    sourceLabels: noSmashOutputIds.includedSourceLabels,
    userFacingLabels: noSmashOutputIds.includedUserFacingLabels,
    excludedSmashOutputIdCount: noSmashOutputIds.outputIdCount,
    sampleExcludedSmashOutputIds:
      noSmashOutputIds.sampleSmashAttackOutcomeOutputIds,
    candidateCountBeforeExclusion: noSmashQueryResult.candidateCount,
    candidateCountAfterExclusion: noSmashQueryResult.includedCandidateCount,
    sampleKeptOutputIds: noSmashQueryResult.rankedCandidates.map(
      (candidate) => candidate.outputId
    ),
    sampleRemovedOutputIds: noSmashQueryResult.removedSamples.map(
      (sample) => sample.outputId
    ),
    validationStatus: noSmashOutputIds.provenance.validationStatus,
    provenanceSourceKind: noSmashOutputIds.provenance.sourceKind,
    provenanceStrategy: noSmashOutputIds.provenance.runtimeLookup.strategy,
    authority: noSmashAuthorityFromLookupMetadata({
      lookupMetadata: noSmashOutputIds.provenance.lookupMetadata,
      limitations: noSmashOutputIds.limitations
    }),
    lookupMetadata: noSmashOutputIds.provenance.lookupMetadata,
    provenanceNotes: noSmashOutputIds.provenance.notes,
    diagnostics: [
      ...blockedDiagnostics,
      ...noSmashQueryResult.diagnostics.map((diagnostic) => ({
        severity: diagnostic.severity,
        code: diagnostic.code,
        message: diagnostic.message
      }))
    ],
    limitations: [
      ...noSmashOutputIds.limitations,
      ...noSmashQueryResult.limitations,
      "No-smash summary here does not generalize to all contexts, states, or controllers."
    ],
    requirementQuerySummary: summarizeRequirementQueryResult(noSmashQueryResult)
  };
}

function buildNoSmashOutputIdSetPredicate(
  noSmashOutputIds: NoSmashGroundedAttackOutputIdsSummary
): RequirementPredicate {
  const noSmashSource = getNoSmashRequirementSemanticSource();

  return {
    kind: "output_id_set",
    predicateId: "no-smash-smash-attack-outcome-exclude-set",
    label: "No-smash smash attack outcome exclude set",
    outputIds: noSmashOutputIds.smashAttackOutcomeOutputIds,
    provenance: {
      sourceKind: noSmashOutputIds.provenance.sourceKind,
      sourceIds: noSmashOutputIds.provenance.sourceIds,
      description:
        `Source-backed smash outcomes for standing neutral grounded attacks, derived from the validated rule-compiled ${noSmashSource.mapVariantId} lookup.`,
      validationStatus: noSmashOutputIds.provenance.validationStatus,
      represents: "eligibility"
    },
    limitations: [
      "No-smash excludes source-backed smash outcomes for standing neutral grounded attacks only.",
      "No-smash exclusion membership is derived from a rule-compiled lookup validated against the clean Without Restrictor Gate semantic fixture.",
      `Validation scope is ${noSmashSource.scope} only.`,
      "No-smash exclusion here does not apply to all contexts, states, or controllers.",
      "No-smash is not no-strong-input and is not a threshold-only predicate.",
      "Samples are capped for report display and are not full candidate exports."
    ]
  };
}

function buildNoStrongInputBoundsPredicate(): RequirementPredicate {
  return {
    kind: "effective_output_bounds",
    predicateId: "no-strong-input-effective-output-bounds",
    label: "No-strong-input effective-output bounds",
    bounds: noStrongInputEffectiveBounds,
    provenance: noStrongInputRequirementProvenance(),
    limitations: [
      "No-strong-input is a conservative effective-output eligibility envelope.",
      "The combined envelope spans grounded attack, shield, and special contexts."
    ]
  };
}

function unavailableNoSmashLookupMetadata(): NoSmashLookupMetadata {
  return {
    semanticSourceAuthority: "unknown",
    sourceLabelAuthority: "unknown",
    lookupExtractionStrategy: "unknown",
    ruleCompiledStatus: "unavailable",
    validationStatus: "unknown",
    validationFixtureRole: "unknown_png_role",
    validationFixturePath: NO_SMASH_NEUTRAL_FIXTURE_PATH,
    validationCounts: {
      inspectedOutputIdCount: "unknown",
      matchedOutputIdCount: "unknown",
      mismatchedOutputIdCount: "unknown",
      deterministicByOutputId: "unknown",
      rawOverrideCount: "unknown"
    },
    rawOverrideSummary: "unknown",
    sourceWorkbook: NO_SMASH_NEUTRAL_SOURCE_WORKBOOK,
    sourceSheet: NO_SMASH_NEUTRAL_SOURCE_SHEET,
    sourceVariant: NO_SMASH_NEUTRAL_SOURCE_VARIANT,
    fixturePath: NO_SMASH_NEUTRAL_FIXTURE_PATH,
    pngRole: "unknown_png_role",
    semanticExtractionAllowed: false,
    deterministicByOutputId: "unknown",
    rawOverrideCount: "unknown"
  };
}

function noStrongInputRequirementProvenance(): RequirementProvenance {
  return {
    sourceKind: "params_threshold_interpretation",
    sourceIds: ["no-strong-input-effective-output-bounds"],
    description:
      "Params-derived no-strong-input threshold interpretation aligned to dataset effective outputs.",
    validationStatus: "params_threshold_interpretation",
    represents: "eligibility"
  };
}

function sectionIdForScalarPresetFamily(
  family: ScalarDerivedPresetFamily
): TargetGeneratorScalarPresetSectionId {
  switch (family) {
    case "general_stick_angle":
      return "general_angle_window";
    case "special_vector_angle":
    case "special_vector_strength":
      return "special_move_vector";
    case "horizontal_control_strength":
    case "vertical_control_strength":
    case "general_stick_strength":
      return "general_control";
  }
}

function buildRealizationWorkflowStatus(args: {
  dataset: IndexedDataset;
  fixture: ManualParamsResolverFixture;
  selectedScenarioId: string;
  sampleLimit: number;
}): TargetGeneratorRealizationWorkflowStatus {
  const result = runTargetGeneratorRealizationWorkflow({
    dataset: args.dataset,
    fixture: args.fixture,
    scenarioId: args.selectedScenarioId
  });

  return {
    workflowId: result.workflowId,
    selectedScenarioId: result.selectedScenarioId,
    ...(result.candidateSetSummary.candidateSetId === undefined
      ? {}
      : { candidateSetId: result.candidateSetSummary.candidateSetId }),
    ...(result.candidateSetSummary.label === undefined
      ? {}
      : { label: result.candidateSetSummary.label }),
    candidateCount: result.candidateSetSummary.candidateCount,
    sampleOutputIds: result.candidateSetSummary.sampleOutputIds.slice(
      0,
      args.sampleLimit
    ),
    adaptedTargetCount: result.adaptedTargetCount,
    realizationConfigProvided: result.realizationConfigProvided,
    bridgeRan: result.bridgeRan,
    diagnostics: result.diagnostics,
    diagnosticGroups: result.diagnosticGroups
  };
}

function selectScenarioId(
  requestedScenarioId: string | undefined,
  scenarios: readonly ManualSpecialResolverScenario[]
): string {
  if (
    requestedScenarioId !== undefined &&
    scenarios.some((scenario) => scenario.scenarioId === requestedScenarioId)
  ) {
    return requestedScenarioId;
  }

  return "standing-side-b-weak";
}

function buildScenarioPresets(args: {
  fixture: ManualParamsResolverFixture;
  scenarios: readonly ManualSpecialResolverScenario[];
}): readonly TargetGeneratorScenarioPreset[] {
  return args.scenarios.map((scenario) => {
    const sourceFixtureResolver = args.fixture.resolvers.find(
      (resolver) => resolver.situation === scenario.situation
    );
    const diagnosticControl = scenario.expectedOutputIds.length === 0;

    return {
      presetId: scenario.scenarioId,
      label: scenario.label,
      situation: scenario.situation,
      requestSummary: formatSpecialFunctionRequest(scenario.request),
      sourceScenarioId: scenario.scenarioId,
      ...(sourceFixtureResolver === undefined
        ? {}
        : { sourceFixtureResolver: sourceFixtureResolver.resolverId }),
      realizationHandoffAllowed: !diagnosticControl,
      diagnosticControl,
      limitationNotes: [
        ...scenario.notes,
        ...(diagnosticControl
          ? ["Diagnostic control; not intended for realization handoff."]
          : [
              "Adaptation-only realization handoff is allowed when no concrete config is supplied."
            ])
      ],
      diagnosticExpectations: diagnosticControl
        ? ["no_params_resolver_candidates", "realization_config_not_provided"]
        : ["realization_config_not_provided"]
    };
  });
}

function buildMembershipSummaries(
  dataset: IndexedDataset,
  sampleLimit: number
): TargetGeneratorDevReport["membershipSummaries"] {
  const membership = resolveOutputIdMembership(dataset, {
    requestId: "manual-special-known-output-id",
    label: "Known manual SPECIAL output_id seed",
    inputSource: "LEFT_STICK",
    source: {
      kind: "explicit_output_id_set",
      outputIds: knownSpecialRegionOutputIds
    }
  });

  return [
    {
      membershipId: "manual-special-known-output-id",
      label: "Known manual SPECIAL output_id seed",
      inputSource: "LEFT_STICK",
      sourceKind: "explicit_output_id_set",
      authority: manualEvidenceOnlyAuthority({
        scope: "Manual SPECIAL known output_id seed.",
        limitations: [
          "Manual SPECIAL seed is evidence/annotation only until promoted through validation.",
          "Manual-only evidence is not authoritative semantic truth."
        ]
      }),
      outputIdCount: membership.outputIds.length,
      sampleOutputIds: membership.outputIds.slice(0, sampleLimit),
      diagnostics: membership.diagnostics
    }
  ];
}

function buildMovementOutcomeMembershipSummaries(
  dataset: IndexedDataset,
  sampleLimit: number
): TargetGeneratorDevReport["movementOutcomeMembershipSummaries"] {
  return listPromotedStandingGroundedMovementSources(dataset).map((source) => {
    const memberships = getStandingGroundedMovementOutcomeMemberships(
      dataset,
      source.registryId
    );

    return {
      registryId: source.registryId,
      sourceId: source.sourceId,
      sourceKind: source.sourceKind,
      requirementLabel: source.requirementLabel,
      scope: source.scope,
      context: source.context,
      mapVariantId: source.mapVariantId,
      mapVariantLabel: source.mapVariantLabel,
      totalMembershipCount: memberships.length,
      outcomeMemberships: memberships.map((membership) => {
        const overlay = buildStandingGroundedMovementOutcomeOverlay({
          dataset,
          registryId: source.registryId,
          sourceOutcomeLabel: membership.source_outcome_label,
          sampleLimit
        });

        return {
          membershipId: membership.membership_id,
          sourceOutcomeLabel: membership.source_outcome_label,
          outputIdCount: membership.output_id_count,
          matchedRawCoordCount: overlay.matchedRawCoordCount,
          sampleMatchedRawCoords: overlay.sampleMatchedRawCoords,
          diagnostics: overlay.diagnostics.map(
            (diagnostic) => `${diagnostic.severity}:${diagnostic.code}`
          )
        };
      }),
      rawMappingBasisNote:
        "Raw-coordinate coverage is computed from canonical raw -> output_id mapping, then matched against membership output_id sets.",
      note:
        "Source-backed final resolved outcome memberships over output_id only; not a stateful movement ontology."
    };
  });
}

function buildMovementCompoundPresetSummaries(
  dataset: IndexedDataset
): TargetGeneratorDevReport["movementCompoundPresetSummaries"] {
  return listMovementCompoundPresets().map((compoundPreset) => {
    const overlapSummary = summarizeMovementRequirementOverlap(
      dataset,
      compoundPreset.compoundRequirement.requirements
    );

    return {
      presetId: compoundPreset.presetId,
      label: compoundPreset.label,
      childRequirementCount:
        compoundPreset.compoundRequirement.requirements.length,
      childRequirements: compoundPreset.compoundRequirement.requirements.map(
        (requirement) => ({
          requirementId: requirement.requirement_id,
          label: requirement.label,
          registryId: requirement.registry_id,
          sourceOutcomeLabel: requirement.source_outcome_label,
          operator: requirement.operator
        })
      ),
      intersectionOutputIdCount: overlapSummary.intersectionOutputIdCount,
      unionOutputIdCount: overlapSummary.unionOutputIdCount,
      sampleIntersectionOutputIds: overlapSummary.sampleIntersectionOutputIds,
      sampleUnionOutputIds: overlapSummary.sampleUnionOutputIds,
      rawIntersectionMatchedCount: overlapSummary.rawIntersectionMatchedCount,
      sampleIntersectionRawCoords: overlapSummary.sampleIntersectionRawCoords,
      diagnostics: overlapSummary.diagnostics.map(
        (diagnostic) => `${diagnostic.severity}:${diagnostic.code}`
      ),
      limitations: [
        "Compound movement summary is a source-backed output_id set operation; not stateful movement ontology.",
        ...overlapSummary.limitations
      ]
    };
  });
}

function buildCandidateSetSummaries(args: {
  dataset: IndexedDataset;
  fixture: ManualParamsResolverFixture;
  scenarios: readonly ManualSpecialResolverScenario[];
  sampleLimit: number;
}): readonly TargetGeneratorCandidateSetSummary[] {
  return args.scenarios.map((scenario) => {
    const entry = args.fixture.resolvers.find(
      (resolver) => resolver.situation === scenario.situation
    );

    if (entry === undefined) {
      return {
        scenarioId: scenario.scenarioId,
        label: scenario.label,
        situation: scenario.situation,
        requestSummary: formatSpecialFunctionRequest(scenario.request),
        candidateCount: 0,
        sampleOutputIds: [],
        diagnostics: [
          {
            severity: "error",
            code: "scenario_resolver_not_found",
            message: `Scenario ${scenario.scenarioId} references missing situation ${scenario.situation}.`
          }
        ]
      };
    }

    const conversion = fixtureEntryToManualParamsResolver({
      fixture: args.fixture,
      entry
    });
    if (conversion.resolver === undefined) {
      return {
        scenarioId: scenario.scenarioId,
        label: scenario.label,
        situation: scenario.situation,
        requestSummary: formatSpecialFunctionRequest(scenario.request),
        candidateCount: 0,
        sampleOutputIds: [],
        diagnostics: conversion.diagnostics
      };
    }

    const generation = generateManualParamsResolverCandidateSet(args.dataset, {
      requestId: scenario.scenarioId,
      label: scenario.label,
      resolver: conversion.resolver,
      outcomeRequest: scenario.request,
      acceptableCapabilities: ["xy_multitilt"],
      candidateSetId: `target-generator-report:${scenario.scenarioId}`,
      tags: ["target-generator-report"],
      notes: [...scenario.notes]
    });

    return candidateSummaryFromSet({
      scenario,
      ...(generation.candidateSet === undefined
        ? {}
        : { candidateSet: generation.candidateSet }),
      diagnostics: [...conversion.diagnostics, ...generation.diagnostics],
      sampleLimit: args.sampleLimit
    });
  });
}

function candidateSummaryFromSet(args: {
  scenario: ManualSpecialResolverScenario;
  candidateSet?: SemanticTargetCandidateSet;
  diagnostics: readonly SemanticTargetRealizationDiagnostic[];
  sampleLimit: number;
}): TargetGeneratorCandidateSetSummary {
  const candidates = args.candidateSet?.candidates ?? [];

  return {
    scenarioId: args.scenario.scenarioId,
    label: args.scenario.label,
    situation: args.scenario.situation,
    requestSummary: formatSpecialFunctionRequest(args.scenario.request),
    ...(args.candidateSet === undefined
      ? {}
      : {
          candidateSetId: args.candidateSet.candidateSetId,
          validationStatus: args.candidateSet.validation.status,
          validationRepresents: args.candidateSet.validation.represents,
          provenanceSourceKind: args.candidateSet.provenance.sourceKind
        }),
    candidateCount: candidates.length,
    sampleOutputIds: candidates
      .flatMap((candidate) => (candidate.outputId === undefined ? [] : [candidate.outputId]))
      .slice(0, args.sampleLimit),
    diagnostics: args.diagnostics
  };
}

function buildExplanationSummaries(args: {
  dataset: IndexedDataset;
  fixture: ManualParamsResolverFixture;
  convertedResolvers: ReadonlyMap<
    string,
    NonNullable<ReturnType<typeof fixtureEntryToManualParamsResolver>["resolver"]>
  >;
  selectedScenarioId: string;
  scenarios: readonly ManualSpecialResolverScenario[];
  outputId: string;
  sampleLimit: number;
}): TargetGeneratorDevReport["explanationSummaries"] {
  const selectedScenario = args.scenarios.find(
    (scenario) => scenario.scenarioId === args.selectedScenarioId
  );
  const entries =
    selectedScenario === undefined
      ? []
      : args.fixture.resolvers.filter(
          (entry) => entry.situation === selectedScenario.situation
        );

  return entries.slice(0, args.sampleLimit).flatMap((entry) => {
    const resolver = args.convertedResolvers.get(entry.resolverId);
    if (resolver === undefined) {
      return [];
    }

    const explanation = explainManualParamsResolverOutput({
      resolver,
      outputId: args.outputId,
      dataset: args.dataset
    });

    return [
      {
        resolverId: resolver.resolverId,
        situation: resolver.situation,
        outputId: explanation.outputId,
        outcomeSummary:
          explanation.resolvedOutcome === undefined
            ? "Unresolved"
            : formatSpecialFunctionRequest(explanation.resolvedOutcome),
        ...(explanation.matchedRule === undefined
          ? {}
          : {
              matchedRuleId: explanation.matchedRule.ruleId,
              predicateSummary: explanation.matchedRule.predicateSummary
            }),
        evidenceRefs: [...explanation.evidenceRefs],
        validationStatus: explanation.validation.status,
        validationScope: explanation.validation.scope
      }
    ];
  });
}

function buildScalarExamples(
  dataset: IndexedDataset,
  sampleLimit: number
): TargetGeneratorDevReport["scalarExamples"] {
  const result = generateScalarThresholdCandidateSet(dataset, {
    requestId: "dev-horizontal-magnitude-at-least-50",
    label: "Horizontal magnitude >= 50 dev diagnostic",
    inputSource: "LEFT_STICK",
    metricId: "horizontal_component_magnitude",
    predicate: {
      kind: "range",
      min: 50,
      includeMin: true
    },
    acceptableCapabilities: ["xy_multitilt"],
    context: {
      situation: "generic"
    },
    candidateSetId: "target-generator-report:horizontal-magnitude-at-least-50",
    tags: ["target-generator-report", "scalar-diagnostic"],
    notes: [
      "Dev/pro diagnostic scalar candidate example; not semantic outcome truth."
    ]
  });

  return [
    {
      exampleId: "dev-horizontal-magnitude-at-least-50",
      label: "Horizontal magnitude >= 50 dev diagnostic",
      metricId: "horizontal_component_magnitude",
      candidateCount: result.candidateSet?.candidates.length ?? 0,
      inspectedOutputs: result.stats.inspectedOutputs,
      matchedOutputs: result.stats.matchedOutputs,
      skippedWithoutMetric: result.stats.skippedWithoutMetric,
      sampleOutputIds:
        result.candidateSet?.candidates
          .flatMap((candidate) =>
            candidate.outputId === undefined ? [] : [candidate.outputId]
          )
          .slice(0, sampleLimit) ?? [],
      diagnostics: result.diagnostics
    }
  ];
}

function reportStatus(
  valid: boolean,
  diagnostics: readonly SemanticTargetRealizationDiagnostic[],
  limitations: readonly string[]
): TargetGeneratorDevReportStatus {
  if (!valid || diagnostics.some((diagnostic) => diagnostic.severity === "error")) {
    return "error";
  }

  if (
    limitations.length > 0 ||
    diagnostics.some((diagnostic) => diagnostic.severity === "warning")
  ) {
    return "warning";
  }

  return "ok";
}

function groupDiagnostics(
  diagnostics: readonly SemanticTargetRealizationDiagnostic[]
): readonly TargetGeneratorDiagnosticGroup[] {
  const counts = new Map<string, TargetGeneratorDiagnosticGroup>();

  for (const diagnostic of diagnostics) {
    const key = `${diagnostic.severity}:${diagnostic.code}`;
    const existing = counts.get(key);
    if (existing === undefined) {
      counts.set(key, {
        severity: diagnostic.severity,
        code: diagnostic.code,
        count: 1
      });
    } else {
      counts.set(key, {
        ...existing,
        count: existing.count + 1
      });
    }
  }

  return Array.from(counts.values()).sort((left, right) => {
    const severityOrder =
      severityRank(left.severity) - severityRank(right.severity);
    if (severityOrder !== 0) {
      return severityOrder;
    }
    return left.code.localeCompare(right.code);
  });
}

function severityRank(
  severity: SemanticTargetRealizationDiagnostic["severity"]
): number {
  switch (severity) {
    case "error":
      return 0;
    case "warning":
      return 1;
    case "info":
      return 2;
  }
}

function buildLimitations(
  selectedPreset: TargetGeneratorScenarioPreset | undefined
): readonly string[] {
  return [
    "Manual SPECIAL evidence remains an app-local experimental seed, not canonical generated semantic truth.",
    "Broader SPECIAL overlap-region membership remains unresolved; current membership is limited to left_stick:09580.",
    ...(selectedPreset === undefined
      ? []
      : selectedPreset.diagnosticControl
        ? [
            `Selected scenario ${selectedPreset.presetId} is a diagnostic control; realization handoff is blocked.`
          ]
        : [
            `Selected scenario ${selectedPreset.presetId} uses the A20 single-output seed; realization handoff remains adaptation-only without config.`
          ]),
    "Scalar threshold output is included only as a dev/pro diagnostic over dataset-exposed metrics, not as a semantic outcome claim.",
    "Report generation does not run realization-solvers or require realization config.",
    "C-stick and Pro Controller target generation remain architecturally reserved and unimplemented."
  ];
}

function formatSpecialFunctionRequest(request: SpecialFunctionRequest): string {
  const strength =
    request.strength === undefined ? "" : `/${request.strength.toLowerCase()}`;
  return `${request.family}/${request.direction}${strength}`;
}

function formatScalarMetricPredicate(predicate: ScalarMetricPredicate): string {
  switch (predicate.kind) {
    case "range": {
      if (
        predicate.min !== undefined &&
        predicate.max !== undefined &&
        predicate.includeMin &&
        predicate.includeMax
      ) {
        return `${predicate.min}° to ${predicate.max}°`;
      }

      const lowerBound =
        predicate.min === undefined
          ? undefined
          : `${predicate.includeMin ? ">=" : ">"} ${predicate.min}`;
      const upperBound =
        predicate.max === undefined
          ? undefined
          : `${predicate.includeMax ? "<=" : "<"} ${predicate.max}`;
      return [lowerBound, upperBound].filter(Boolean).join(" and ");
    }
    case "equals":
      return `equals ${predicate.value}`;
  }
}

function formatDegrees(degrees: number): string {
  return Number.isInteger(degrees) ? `${degrees}°` : `${degrees.toFixed(1)}°`;
}
