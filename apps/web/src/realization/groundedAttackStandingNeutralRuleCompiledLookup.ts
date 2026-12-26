import type { IndexedDataset } from "@senscope/dataset";
import {
  buildGroundedAttackStandingNeutralMismatchDiagnostics,
  buildGroundedAttackStandingNeutralMismatchSample,
  type GroundedAttackStandingNeutralMismatchDiagnostics,
  type GroundedAttackStandingNeutralMismatchSample
} from "./groundedAttackStandingNeutralMismatchDiagnostics";
import { groundedAttackStandingNeutralResolverListingRows } from "./groundedAttackStandingNeutralRowSequence";
import {
  resolveGroundedAttackStandingNeutral,
  type GroundedAttackStandingNeutralBoundaryMode
} from "./groundedAttackStandingNeutralResolver";
import { classifySemanticPngRole, isShadowedStandalonePngRole } from "./semanticPngRoles";

const MAP_VARIANT_ID = "grounded_attacks.standing.neutral";
const NEUTRAL_WITHOUT_GATE_FIXTURE_PATH =
  "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png";
const NEUTRAL_WITHOUT_GATE_FIXTURE_DISPLAY_PATH =
  "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png";

export type GroundedAttackStandingNeutralRuleCompiledLookup = {
  mapVariantId: "grounded_attacks.standing.neutral";
  inputSource: "LEFT_STICK";
  strategy: "RULE_COMPILED_APP_LOCAL_PROTOTYPE";
  outcomesByOutputId: Readonly<Record<string, string>>;
};

export type GroundedAttackStandingNeutralCleanRuleCompiledSourceCandidate = {
  lookup: GroundedAttackStandingNeutralRuleCompiledLookup;
  metadata: {
    semanticSourceAuthority: "workbook_rules";
    lookupExtractionStrategy: "rule_compiled";
    ruleCompiledStatus: "candidate_pending_independent_clean_validation";
    pngRole: "not_used_for_semantic_authority";
    validationTarget: "internal_rule_source_consistency";
    sourceWorkbook: "Grounded Attacks / Values & Maps.xlsx";
    sourceSheet: "Standing";
    sourceVariant: "5 - Neutral";
    sourceIngredients: readonly [
      "B40_threshold_catalog",
      "B43_workbook_row_sequence",
      "B46_B47_role_aware_resolver",
      "dense_effective_outputs"
    ];
  };
  validation: {
    inspectedOutputIdCount: number;
    coveredOutputIdCount: number;
    missingOutputIdCount: number;
    duplicateOutputIdCount: number;
    deterministicByOutputId: boolean;
    sourceLabelCoverage: {
      observedLabels: readonly string[];
      workbookRowLabels: readonly string[];
      unexpectedLabels: readonly string[];
      missingWorkbookRowLabels: readonly string[];
    };
    shadowedPngAuthorityUsed: false;
    shadowedStandalonePngLookupConsumed: false;
    externalCleanValidation:
      "not_performed_no_confirmed_independent_clean_source";
  };
};

export type GroundedAttackStandingNeutralRuleCompiledValidation = {
  mapVariantId: "grounded_attacks.standing.neutral";
  inputSource: "LEFT_STICK";
  inspectedOutputIdCount: number;
  matchedOutputIdCount: number;
  mismatchedOutputIdCount: number;
  mismatchSamples: readonly GroundedAttackStandingNeutralMismatchSample[];
  mismatchDiagnostics: GroundedAttackStandingNeutralMismatchDiagnostics;
  deterministicByOutputId: boolean;
  rawOverrideCount: number | "unknown";
  expectedLookupSourcePath: string;
  expectedLookupPngRole:
    | "semantic_source"
    | "regression_fixture"
    | "visual_artifact_shadowed"
    | "unknown_png_role";
  ruleCompiledStatusCandidate:
    | "exact_output_id_match_candidate"
    | "mismatched_output_id_labels_blocking"
    | "validation_blocked_shadowed_fixture_lookup";
  fixtureExtractedFallbackStatus:
    | "active_until_promotion_decision"
    | "active_blocking_mismatch"
    | "blocked_shadowed_fixture_lookup";
  comparedLookupStrategy: string | "missing_lookup";
  rawYOrientationNote: "raw_y = 255 - pixel_y";
  boundaryModeUsed: GroundedAttackStandingNeutralBoundaryMode;
};

export function buildGroundedAttackStandingNeutralRuleCompiledLookup(args: {
  dataset: IndexedDataset;
  boundaryMode?: GroundedAttackStandingNeutralBoundaryMode;
  tiltSideConeGuardEnabled?: boolean;
}): GroundedAttackStandingNeutralRuleCompiledLookup {
  const outcomesByOutputId: Record<string, string> = {};
  const outputs = [...args.dataset.effectiveOutputs].sort((left, right) =>
    left.output_id.localeCompare(right.output_id)
  );

  for (const output of outputs) {
    const resolverOptions: {
      boundaryMode?: GroundedAttackStandingNeutralBoundaryMode;
      tiltSideConeGuardEnabled?: boolean;
    } = {};
    if (args.boundaryMode !== undefined) {
      resolverOptions.boundaryMode = args.boundaryMode;
    }
    if (args.tiltSideConeGuardEnabled !== undefined) {
      resolverOptions.tiltSideConeGuardEnabled = args.tiltSideConeGuardEnabled;
    }
    outcomesByOutputId[output.output_id] = resolveGroundedAttackStandingNeutral({
      effective_x: output.effective_x,
      effective_y: output.effective_y
    }, resolverOptions).sourceLabel;
  }

  return {
    mapVariantId: MAP_VARIANT_ID,
    inputSource: "LEFT_STICK",
    strategy: "RULE_COMPILED_APP_LOCAL_PROTOTYPE",
    outcomesByOutputId
  };
}

export function buildGroundedAttackStandingNeutralCleanRuleCompiledSourceCandidate(args: {
  dataset: IndexedDataset;
  boundaryMode?: GroundedAttackStandingNeutralBoundaryMode;
  tiltSideConeGuardEnabled?: boolean;
}): GroundedAttackStandingNeutralCleanRuleCompiledSourceCandidate {
  const lookup = buildGroundedAttackStandingNeutralRuleCompiledLookup(args);
  const datasetOutputIds = args.dataset.effectiveOutputs.map(
    (output) => output.output_id
  );
  const uniqueDatasetOutputIds = new Set(datasetOutputIds);
  const lookupOutputIds = Object.keys(lookup.outcomesByOutputId);
  const workbookRowLabels = [
    ...new Set(
      groundedAttackStandingNeutralResolverListingRows.map((row) => row.sourceLabel)
    )
  ].sort((left, right) => left.localeCompare(right));
  const observedLabels = [...new Set(Object.values(lookup.outcomesByOutputId))].sort(
    (left, right) => left.localeCompare(right)
  );
  const workbookRowLabelSet = new Set<string>(workbookRowLabels);
  const observedLabelSet = new Set(observedLabels);

  return {
    lookup,
    metadata: {
      semanticSourceAuthority: "workbook_rules",
      lookupExtractionStrategy: "rule_compiled",
      ruleCompiledStatus: "candidate_pending_independent_clean_validation",
      pngRole: "not_used_for_semantic_authority",
      validationTarget: "internal_rule_source_consistency",
      sourceWorkbook: "Grounded Attacks / Values & Maps.xlsx",
      sourceSheet: "Standing",
      sourceVariant: "5 - Neutral",
      sourceIngredients: [
        "B40_threshold_catalog",
        "B43_workbook_row_sequence",
        "B46_B47_role_aware_resolver",
        "dense_effective_outputs"
      ]
    },
    validation: {
      inspectedOutputIdCount: datasetOutputIds.length,
      coveredOutputIdCount: lookupOutputIds.length,
      missingOutputIdCount: [...uniqueDatasetOutputIds].filter(
        (outputId) => lookup.outcomesByOutputId[outputId] === undefined
      ).length,
      duplicateOutputIdCount: datasetOutputIds.length - uniqueDatasetOutputIds.size,
      deterministicByOutputId:
        datasetOutputIds.length === uniqueDatasetOutputIds.size &&
        lookupOutputIds.length === uniqueDatasetOutputIds.size,
      sourceLabelCoverage: {
        observedLabels,
        workbookRowLabels,
        unexpectedLabels: observedLabels.filter(
          (label) => !workbookRowLabelSet.has(label)
        ),
        missingWorkbookRowLabels: workbookRowLabels.filter(
          (label) => !observedLabelSet.has(label)
        )
      },
      shadowedPngAuthorityUsed: false,
      shadowedStandalonePngLookupConsumed: false,
      externalCleanValidation:
        "not_performed_no_confirmed_independent_clean_source"
    }
  };
}

export function validateGroundedAttackStandingNeutralRuleCompiledLookup(args: {
  dataset: IndexedDataset;
  mismatchSampleLimit?: number;
  boundaryMode?: GroundedAttackStandingNeutralBoundaryMode;
  tiltSideConeGuardEnabled?: boolean;
}): GroundedAttackStandingNeutralRuleCompiledValidation {
  const compiled = buildGroundedAttackStandingNeutralRuleCompiledLookup(args);
  const boundaryMode = args.boundaryMode ?? "inclusive_legacy";
  const sampleLimit = args.mismatchSampleLimit ?? 20;
  const fixtureLookup = args.dataset.resolvedOutcomeLookups.find(
    (lookup) => lookup.map_variant_id === MAP_VARIANT_ID
  );
  const fixtureResult = args.dataset.semanticFixtureResults?.find(
    (result) => result.map_variant_id === MAP_VARIANT_ID
  );
  const mapVariant =
    args.dataset.getMapVariant?.(MAP_VARIANT_ID) ??
    args.dataset.mapVariants?.find((variant) => variant.map_variant_id === MAP_VARIANT_ID);
  const pngRole = classifySemanticPngRole({
    ...(mapVariant === undefined ? {} : { mapVariant }),
    ...(fixtureResult === undefined
      ? {}
      : { semanticFixtureResult: fixtureResult }),
    fallbackPaths: [
      NEUTRAL_WITHOUT_GATE_FIXTURE_PATH,
      NEUTRAL_WITHOUT_GATE_FIXTURE_DISPLAY_PATH
    ]
  });

  const inspectedOutputIds = Object.keys(compiled.outcomesByOutputId).sort((a, b) =>
    a.localeCompare(b)
  );
  const effectiveOutputById = new Map(
    args.dataset.effectiveOutputs.map((output) => [output.output_id, output] as const)
  );

  if (fixtureLookup !== undefined && isShadowedStandalonePngRole(pngRole)) {
    return {
      mapVariantId: MAP_VARIANT_ID,
      inputSource: "LEFT_STICK",
      inspectedOutputIdCount: inspectedOutputIds.length,
      matchedOutputIdCount: 0,
      mismatchedOutputIdCount: 0,
      mismatchSamples: Object.freeze([]),
      mismatchDiagnostics: buildGroundedAttackStandingNeutralMismatchDiagnostics({
        mismatches: []
      }),
      deterministicByOutputId: true,
      rawOverrideCount: fixtureResult?.raw_override_count ?? "unknown",
      expectedLookupSourcePath: NEUTRAL_WITHOUT_GATE_FIXTURE_DISPLAY_PATH,
      expectedLookupPngRole: pngRole,
      ruleCompiledStatusCandidate: "validation_blocked_shadowed_fixture_lookup",
      fixtureExtractedFallbackStatus: "blocked_shadowed_fixture_lookup",
      comparedLookupStrategy: fixtureLookup.strategy,
      rawYOrientationNote: "raw_y = 255 - pixel_y",
      boundaryModeUsed: boundaryMode
    };
  }

  const rawSourcesByOutputId = buildRawSourcesByOutputId(args.dataset);
  const rawOverrideByCoord = new Map<string, string>(
    (fixtureLookup?.raw_overrides ?? []).map((override) => [
      `${override.raw_x},${override.raw_y}`,
      override.outcome_label
    ] as const)
  );

  let matchedOutputIdCount = 0;
  const allMismatches: GroundedAttackStandingNeutralMismatchSample[] = [];

  for (const outputId of inspectedOutputIds) {
    const effectiveOutput = effectiveOutputById.get(outputId);
    if (effectiveOutput === undefined) {
      throw new Error(`Missing effective output row for ${outputId}.`);
    }
    const absoluteResolverOptions =
      args.tiltSideConeGuardEnabled === undefined
        ? {
            angleMode: "absolute" as const,
            boundaryMode
          }
        : {
            angleMode: "absolute" as const,
            boundaryMode,
            tiltSideConeGuardEnabled: args.tiltSideConeGuardEnabled
          };
    const absoluteResolved = resolveGroundedAttackStandingNeutral(
      {
        effective_x: effectiveOutput.effective_x,
        effective_y: effectiveOutput.effective_y
      },
      absoluteResolverOptions
    );
    const sideRelativeResolverOptions =
      args.tiltSideConeGuardEnabled === undefined
        ? {
            angleMode: "side_relative" as const,
            boundaryMode
          }
        : {
            angleMode: "side_relative" as const,
            boundaryMode,
            tiltSideConeGuardEnabled: args.tiltSideConeGuardEnabled
          };
    const sideRelativeResolved = resolveGroundedAttackStandingNeutral(
      {
        effective_x: effectiveOutput.effective_x,
        effective_y: effectiveOutput.effective_y
      },
      sideRelativeResolverOptions
    );
    const actualRuleLabel = sideRelativeResolved.sourceLabel;
    const expectedFixtureLabel =
      fixtureLookup?.outcomes_by_output_id[outputId] ?? null;
    const rawSources = rawSourcesByOutputId.get(outputId) ?? [];
    const rawOverrideInvolved = rawSources.some(
      (raw) =>
        rawOverrideByCoord.get(`${raw.rawX},${raw.rawY}`) === expectedFixtureLabel
    );

    if (expectedFixtureLabel !== null && expectedFixtureLabel === actualRuleLabel) {
      matchedOutputIdCount += 1;
      continue;
    }

    allMismatches.push(
      buildGroundedAttackStandingNeutralMismatchSample({
        outputId,
        effectiveX: effectiveOutput.effective_x,
        effectiveY: effectiveOutput.effective_y,
        expectedFixtureLabel,
        expectedLabelResolution:
          expectedFixtureLabel === null
            ? "missing_lookup"
            : rawOverrideInvolved
              ? "raw_override"
              : "lookup_majority",
        absoluteResolved,
        sideRelativeResolved,
        rawSources,
        rawOverrideInvolved
      })
    );
  }

  const mismatchSamples = allMismatches.slice(0, sampleLimit);
  const mismatchedOutputIdCount = inspectedOutputIds.length - matchedOutputIdCount;
  const exactMatch = mismatchedOutputIdCount === 0;

  return {
    mapVariantId: MAP_VARIANT_ID,
    inputSource: "LEFT_STICK",
    inspectedOutputIdCount: inspectedOutputIds.length,
    matchedOutputIdCount,
    mismatchedOutputIdCount,
    mismatchSamples: Object.freeze(mismatchSamples),
    mismatchDiagnostics: buildGroundedAttackStandingNeutralMismatchDiagnostics({
      mismatches: allMismatches
    }),
    deterministicByOutputId:
      fixtureResult?.deterministic_by_output_id ??
      (fixtureLookup?.raw_overrides?.length ?? 0) === 0,
    rawOverrideCount:
      fixtureResult?.raw_override_count ?? fixtureLookup?.raw_overrides?.length ?? "unknown",
    expectedLookupSourcePath: NEUTRAL_WITHOUT_GATE_FIXTURE_DISPLAY_PATH,
    expectedLookupPngRole: pngRole,
    ruleCompiledStatusCandidate: exactMatch
      ? "exact_output_id_match_candidate"
      : "mismatched_output_id_labels_blocking",
    fixtureExtractedFallbackStatus: exactMatch
      ? "active_until_promotion_decision"
      : "active_blocking_mismatch",
    comparedLookupStrategy: fixtureLookup?.strategy ?? "missing_lookup",
    rawYOrientationNote: "raw_y = 255 - pixel_y",
    boundaryModeUsed: boundaryMode
  };
}

function buildRawSourcesByOutputId(
  dataset: IndexedDataset
): ReadonlyMap<
  string,
  readonly {
    rawX: number;
    rawY: number;
  }[]
> {
  const rawSourcesByOutputId = new Map<
    string,
    {
      rawX: number;
      rawY: number;
    }[]
  >();

  if (typeof dataset.getRawSourcesForOutput === "function") {
    for (const output of dataset.effectiveOutputs) {
      const rawSources = dataset.getRawSourcesForOutput(output.output_id).map((raw) => ({
        rawX: raw.raw_x,
        rawY: raw.raw_y
      }));
      rawSourcesByOutputId.set(output.output_id, rawSources);
    }
    return rawSourcesByOutputId;
  }

  for (const rawMapping of dataset.rawToEffective ?? []) {
    const bucket =
      rawSourcesByOutputId.get(rawMapping.output_id) ??
      [];
    bucket.push({
      rawX: rawMapping.raw_x,
      rawY: rawMapping.raw_y
    });
    rawSourcesByOutputId.set(rawMapping.output_id, bucket);
  }

  return rawSourcesByOutputId;
}
