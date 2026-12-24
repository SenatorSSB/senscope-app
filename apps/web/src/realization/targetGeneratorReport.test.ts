import type { IndexedDataset } from "@senscope/dataset";
import type {
  CompiledSemanticMembership,
  CompiledSemanticSource,
  EffectiveOutput,
  MapVariant,
  ResolvedOutcomeLookup,
  SemanticFixtureResult
} from "@senscope/domain";
import { describe, expect, it } from "vitest";
import { manualSpecialResolverFixtureSeed } from "./manualSpecialResolverFixtureSeed";
import { manualSpecialResolverScenarios } from "./manualSpecialResolverScenarios";
import { scalarDerivedTargetPresets } from "./scalarDerivedTargetPresets";
import { buildTargetGeneratorDevReport } from "./targetGeneratorReport";

describe("buildTargetGeneratorDevReport", () => {
  it("builds from the existing manual SPECIAL fixture seed", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });

    expect(report.selectedScenarioId).toBe("standing-side-b-weak");
    expect(report.scenarioPresets.map((preset) => preset.presetId)).toEqual(
      manualSpecialResolverScenarios.map((scenario) => scenario.scenarioId)
    );
    expect(report.fixture).toEqual(
      expect.objectContaining({
        fixtureId: "manual-special-left-stick-v0",
        fixtureVersion: 1,
        valid: true,
        situationCount: 3,
        resolverCount: 3,
        evidenceCount: 4
      })
    );
    expect(report.resolverConversion).toEqual(
      expect.objectContaining({
        attemptedCount: 3,
        convertedCount: 3,
        failedCount: 0
      })
    );
  });

  it("includes fixture validation diagnostics", () => {
    const report = buildTargetGeneratorDevReport({
      dataset: mockDataset(),
      fixture: {
        ...manualSpecialResolverFixtureSeed,
        fixtureId: ""
      }
    });

    expect(report.status).toBe("error");
    expect(report.fixture.valid).toBe(false);
    expect(report.fixture.diagnostics).toEqual([
      expect.objectContaining({ code: "fixture_id_missing" })
    ]);
    expect(report.diagnosticGroups).toContainEqual(
      expect.objectContaining({
        severity: "error",
        code: "fixture_id_missing",
        count: 1
      })
    );
  });

  it("preserves standing, crouching, and airborne candidate-set distinctions", () => {
    expect(
      buildTargetGeneratorDevReport({
        dataset: mockDataset(),
        selectedScenarioId: "standing-side-b-weak"
      }).candidateSetSummaries[0]
    ).toEqual(
      expect.objectContaining({
        situation: "standing",
        requestSummary: "SPECIAL/SIDE/weak",
        candidateCount: 1
      })
    );
    expect(
      buildTargetGeneratorDevReport({
        dataset: mockDataset(),
        selectedScenarioId: "crouching-side-b-weak"
      }).candidateSetSummaries[0]
    ).toEqual(
      expect.objectContaining({
        situation: "crouching",
        requestSummary: "SPECIAL/SIDE/weak",
        candidateCount: 1
      })
    );
    expect(
      buildTargetGeneratorDevReport({
        dataset: mockDataset(),
        selectedScenarioId: "airborne-down-b"
      }).candidateSetSummaries[0]
    ).toEqual(
      expect.objectContaining({
        situation: "airborne",
        requestSummary: "SPECIAL/DOWN",
        candidateCount: 1
      })
    );
  });

  it("keeps known left_stick:09580 scenario behavior unchanged", () => {
    const positiveScenarioIds = manualSpecialResolverScenarios
      .filter((scenario) => scenario.expectedOutputIds.length > 0)
      .map((scenario) => scenario.scenarioId);

    for (const scenarioId of positiveScenarioIds) {
      const report = buildTargetGeneratorDevReport({
        dataset: mockDataset(),
        selectedScenarioId: scenarioId
      });
      const summary = report.candidateSetSummaries[0];

      expect(summary?.sampleOutputIds).toEqual(["left_stick:09580"]);
    }
  });

  it("updates selected candidate, explanation, and workflow summaries", () => {
    const report = buildTargetGeneratorDevReport({
      dataset: mockDataset(),
      selectedScenarioId: "airborne-down-b"
    });

    expect(report.selectedScenarioId).toBe("airborne-down-b");
    expect(report.candidateSetSummaries).toEqual([
      expect.objectContaining({
        scenarioId: "airborne-down-b",
        situation: "airborne",
        requestSummary: "SPECIAL/DOWN",
        candidateCount: 1
      })
    ]);
    expect(report.explanationSummaries).toEqual([
      expect.objectContaining({
        situation: "airborne",
        outcomeSummary: "SPECIAL/DOWN"
      })
    ]);
    expect(report.realizationWorkflow).toEqual(
      expect.objectContaining({
        selectedScenarioId: "airborne-down-b",
        candidateSetId: "target-generator-realization:airborne-down-b",
        adaptedTargetCount: 1,
        realizationConfigProvided: false,
        bridgeRan: false
      })
    );
    expect(report.limitations.join(" ")).toContain(
      "Selected scenario airborne-down-b"
    );
  });

  it("marks negative controls clearly without requiring realization config", () => {
    const report = buildTargetGeneratorDevReport({
      dataset: mockDataset(),
      selectedScenarioId: "standing-down-b-negative"
    });
    const selectedPreset = report.scenarioPresets.find(
      (preset) => preset.presetId === "standing-down-b-negative"
    );

    expect(selectedPreset).toEqual(
      expect.objectContaining({
        diagnosticControl: true,
        realizationHandoffAllowed: false
      })
    );
    expect(report.candidateSetSummaries).toEqual([
      expect.objectContaining({
        scenarioId: "standing-down-b-negative",
        candidateCount: 0
      })
    ]);
    expect(report.realizationWorkflow.realizationConfigProvided).toBe(false);
    expect(report.realizationWorkflow.bridgeRan).toBe(false);
    expect(report.limitations.join(" ")).toContain(
      "diagnostic control; realization handoff is blocked"
    );
  });

  it("summarizes output-id membership without expanding the broader region", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });

    expect(report.membershipSummaries).toEqual([
      expect.objectContaining({
        inputSource: "LEFT_STICK",
        sourceKind: "explicit_output_id_set",
        authority: expect.objectContaining({
          authorityKind: "manual_evidence_only",
          validationStatus: "not_validated_semantic_outcome",
          sourceAuthority: "manual_evidence"
        }),
        outputIdCount: 1,
        sampleOutputIds: ["left_stick:09580"]
      })
    ]);
  });

  it("exposes promoted standing grounded movement membership summaries", () => {
    const report = buildTargetGeneratorDevReport({
      dataset: datasetWithPromotedMovementMemberships()
    });

    expect(report.movementOutcomeMembershipSummaries).toEqual([
      {
        registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        sourceId:
          "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
        sourceKind: "validated_resolved_outcome_membership",
        requirementLabel:
          "Standing grounded movement outcome memberships — Ground (Tap Jump Off)",
        scope: "Grounded Movements / Standing / Ground (Tap Jump Off) / LEFT_STICK",
        context: "standing_grounded_movement_ground_tap_jump_off",
        mapVariantId: "grounded_movements.standing.ground.tap_jump_off",
        mapVariantLabel: "Standing / 1 - Ground (Tap Jump Off)",
        totalMembershipCount: 2,
        outcomeMemberships: [
          {
            membershipId:
              "standing_grounded_movement_ground_tap_jump_off_left_stick.dash_output_ids.v1",
            sourceOutcomeLabel: "Dash",
            outputIdCount: 1,
            matchedRawCoordCount: 0,
            sampleMatchedRawCoords: [],
            diagnostics: ["warning:raw_mapping_unavailable"]
          },
          {
            membershipId:
              "standing_grounded_movement_ground_tap_jump_off_left_stick.walk_output_ids.v1",
            sourceOutcomeLabel: "Walk",
            outputIdCount: 1,
            matchedRawCoordCount: 0,
            sampleMatchedRawCoords: [],
            diagnostics: ["warning:raw_mapping_unavailable"]
          }
        ],
        rawMappingBasisNote:
          "Raw-coordinate coverage is computed from canonical raw -> output_id mapping, then matched against membership output_id sets.",
        note:
          "Source-backed final resolved outcome memberships over output_id only; not a stateful movement ontology."
      }
    ]);
  });

  it("exposes compound movement preset summaries as source-backed output_id set operations", () => {
    const report = buildTargetGeneratorDevReport({
      dataset: datasetWithPromotedMovementMemberships()
    });
    const compoundSummary = report.movementCompoundPresetSummaries.find(
      (summary) =>
        summary.presetId === "semantic-standing-ground-walk-not-dash-compound"
    );

    expect(compoundSummary).toBeDefined();
    expect(compoundSummary).toEqual(
      expect.objectContaining({
        presetId: "semantic-standing-ground-walk-not-dash-compound",
        childRequirementCount: 2,
        intersectionOutputIdCount: 1,
        unionOutputIdCount: 2,
        diagnostics: expect.arrayContaining(["warning:raw_mapping_unavailable"])
      })
    );
    expect(compoundSummary?.childRequirements).toEqual([
      expect.objectContaining({
        requirementId: "preset-standing-ground-tap-jump-off-walk-in",
        registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        sourceOutcomeLabel: "Walk",
        operator: "IN"
      }),
      expect.objectContaining({
        requirementId: "preset-standing-ground-tap-jump-off-dash-not-in",
        registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
        sourceOutcomeLabel: "Dash",
        operator: "NOT_IN"
      })
    ]);
    expect(compoundSummary?.limitations.join(" ")).toContain(
      "Compound movement summary is a source-backed output_id set operation; not stateful movement ontology."
    );
  });

  it("groups and summarizes diagnostics by severity and code", () => {
    const report = buildTargetGeneratorDevReport({
      dataset: mockDataset(),
      selectedScenarioId: "standing-down-b-negative"
    });

    expect(report.diagnosticGroups).toContainEqual(
      expect.objectContaining({
        severity: "warning",
        code: "no_params_resolver_candidates",
        count: 2
      })
    );
    expect(report.diagnosticGroups).toContainEqual(
      expect.objectContaining({
        severity: "info",
        code: "realization_config_not_provided",
        count: 1
      })
    );
  });

  it("includes A43 realization workflow status without requiring config", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });

    expect(report.realizationWorkflow).toEqual(
      expect.objectContaining({
        selectedScenarioId: "standing-side-b-weak",
        candidateSetId: "target-generator-realization:standing-side-b-weak",
        candidateCount: 1,
        sampleOutputIds: ["left_stick:09580"],
        adaptedTargetCount: 1,
        realizationConfigProvided: false,
        bridgeRan: false
      })
    );
    expect(report.realizationWorkflow.diagnostics).toContainEqual(
      expect.objectContaining({
        severity: "info",
        code: "realization_config_not_provided"
      })
    );
    expect(report.realizationWorkflow.diagnosticGroups).toContainEqual(
      expect.objectContaining({
        source: "app",
        severity: "info",
        code: "realization_config_not_provided",
        count: 1
      })
    );
  });

  it("mentions blocked broader membership and provisional manual evidence posture", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });

    expect(report.limitations.join(" ")).toContain(
      "Broader SPECIAL overlap-region membership remains unresolved"
    );
    expect(report.limitations.join(" ")).toContain(
      "app-local experimental seed"
    );
  });

  it("includes structured explanation summaries for representative outputs", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });

    expect(report.explanationSummaries.map((summary) => summary.situation)).toEqual([
      "standing"
    ]);
    expect(report.explanationSummaries[0]).toEqual(
      expect.objectContaining({
        outputId: "left_stick:09580",
        outcomeSummary: "SPECIAL/SIDE/weak",
        validationStatus: "validated_by_manual_test",
        validationScope: "single_output_id"
      })
    );
  });

  it("includes a capped scalar diagnostic example summary", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });

    expect(report.scalarExamples).toEqual([
      expect.objectContaining({
        metricId: "horizontal_component_magnitude",
        inspectedOutputs: 3,
        matchedOutputs: 2,
        candidateCount: 2,
        sampleOutputIds: ["left_stick:09580", "left_stick:77777"]
      })
    ]);
  });

  it("includes scalar preset summary groups", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });

    expect(report.scalarPresetSections.map((section) => section.title)).toEqual([
      "General control presets",
      "General angle-window presets",
      "Special move vector presets"
    ]);
    expect(report.scalarPresetSections.map((section) => section.summary)).toEqual([
      "Candidate-seed presets over general effective-output distance and control metrics.",
      "Candidate-seed presets over general stick angle degree windows.",
      "Candidate-seed presets over special move angle and distance metrics."
    ]);
    expect(report.scalarPresetSections).toEqual([
      expect.objectContaining({
        sectionId: "general_control",
        defaultCollapsed: false,
        toggleable: false
      }),
      expect.objectContaining({
        sectionId: "general_angle_window",
        defaultCollapsed: false,
        toggleable: false
      }),
      expect.objectContaining({
        sectionId: "special_move_vector",
        defaultCollapsed: true,
        toggleable: true
      })
    ]);
  });

  it("includes every B3 scalar-derived preset family in report summaries", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });
    const summaryPresetIds = report.scalarPresetSections.flatMap((section) =>
      section.presets.map((preset) => preset.presetId)
    );

    expect(new Set(summaryPresetIds)).toEqual(
      new Set(scalarDerivedTargetPresets.map((preset) => preset.presetId))
    );
    expect(
      new Set(
        report.scalarPresetSections.flatMap((section) =>
          section.presets.map((preset) => preset.family)
        )
      )
    ).toEqual(new Set(scalarDerivedTargetPresets.map((preset) => preset.family)));
  });

  it("keeps Special move presets grouped separately", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });
    const specialSection = report.scalarPresetSections.find(
      (section) => section.sectionId === "special_move_vector"
    );

    expect(specialSection?.presets.map((preset) => preset.family)).toEqual([
      "special_vector_strength",
      "special_vector_strength",
      "special_vector_angle",
      "special_vector_angle",
      "special_vector_angle"
    ]);
    expect(
      report.scalarPresetSections
        .filter((section) => section.sectionId !== "special_move_vector")
        .flatMap((section) => section.presets.map((preset) => preset.family))
    ).not.toContain("special_vector_angle");
  });

  it("shows angle-window predicate data without direction-button names", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });
    const angleSection = report.scalarPresetSections.find(
      (section) => section.sectionId === "general_angle_window"
    );

    expect(angleSection?.presets).toEqual([
      expect.objectContaining({
        metricId: "angle_from_horizontal_deg",
        predicateSummary: "15° to 30°"
      }),
      expect.objectContaining({
        metricId: "angle_from_horizontal_deg",
        predicateSummary: "35° to 55°"
      }),
      expect.objectContaining({
        metricId: "angle_from_horizontal_deg",
        predicateSummary: "60° to 75°"
      })
    ]);
    expect(angleSection?.presets.map((preset) => preset.displayLabel)).toEqual([
      "General stick angle",
      "General stick angle",
      "General stick angle"
    ]);
    expect(angleSection?.presets.map((preset) => preset.displayLabel)).not.toContain(
      "8 - Up"
    );
  });

  it("preserves candidate_seed semantic level and preset metadata", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });

    for (const preset of report.scalarPresetSections.flatMap(
      (section) => section.presets
    )) {
      expect(preset.semanticLevel).toBe("candidate_seed");
      expect(preset.validationRepresents).toBe("candidate_seed");
      expect(preset.visibilityModes.length).toBeGreaterThan(0);
      expect(preset.notes.length).toBeGreaterThan(0);
      expect(preset.limitations.length).toBeGreaterThan(0);
      expect(preset.provenanceSourceKind).toBe("app_local_scalar_preset");
    }
  });

  it("does not generate scalar preset candidates in the report summaries yet", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });

    for (const preset of report.scalarPresetSections.flatMap(
      (section) => section.presets
    )) {
      expect(preset).not.toHaveProperty("candidateCount");
      expect(preset).not.toHaveProperty("sampleOutputIds");
      expect(preset).not.toHaveProperty("candidateSetId");
    }
  });

  it("defaults selected scalar preset candidate generation to Horizontal control distance", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });

    expect(report.selectedScalarPresetId).toBe("horizontal-control-distance-over-60");
    expect(report.selectedScalarPresetCandidateSummary).toEqual(
      expect.objectContaining({
        selectedPresetId: "horizontal-control-distance-over-60",
        label: "Horizontal control distance",
        sectionId: "general_control",
        metricId: "horizontal_component_magnitude",
        predicateSummary: "> 60",
        semanticLevel: "candidate_seed",
        candidateCount: 2,
        inspectedOutputs: 3,
        matchedOutputs: 2,
        skippedWithoutMetric: 0,
        sampleOutputIds: ["left_stick:09580", "left_stick:77777"]
      })
    );
  });

  it("filters selected scalar preset candidates through no-strong-input", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });
    const filterSummary =
      report.selectedScalarPresetCandidateSummary.noStrongInputFilterSummary;
    const requirementQuerySummary =
      report.selectedScalarPresetCandidateSummary.requirementQuerySummary;

    expect(filterSummary).toEqual(
      expect.objectContaining({
        selectedPresetLabel: "Horizontal control distance",
        originalCandidateCount: 2,
        filteredCandidateCount: 1,
        removedCount: 1,
        sampleKeptOutputIds: ["left_stick:77777"],
        sampleRemovedOutputIds: ["left_stick:09580"]
      })
    );
    expect(requirementQuerySummary).toEqual(
      expect.objectContaining({
        queryId:
          "selected-scalar-preset:horizontal-control-distance-over-60:no-strong-input",
        candidateSeedKind: "scalar_preset_candidate_seed",
        candidateSeedLabel: "Horizontal control distance",
        candidateSeedAuthority: expect.objectContaining({
          authorityKind: "candidate_seed",
          validationStatus: "seed_only"
        }),
        candidateCount: 2,
        includedCandidateCount: 1,
        excludedCandidateCount: 1,
        sampleRankedOutputIds: ["left_stick:77777"]
      })
    );
    expect(requirementQuerySummary.includePredicates.join(" ")).toContain(
      "No-strong-input effective-output bounds"
    );
    expect(requirementQuerySummary.includePredicateAuthorityLabels).toEqual([
      expect.stringContaining("candidate_seed / seed_only"),
      expect.stringContaining(
        "threshold_catalog_predicate / conservative_threshold_model"
      )
    ]);
    expect(requirementQuerySummary.includePredicateAuthorities).toEqual([
      expect.objectContaining({
        label: "Selected scalar preset output_id set",
        authorityKind: "candidate_seed",
        validationStatus: "seed_only",
        sourceAuthority: "user_seed",
        displayText: expect.stringContaining(
          "candidate seed only, not a final semantic outcome"
        )
      }),
      expect.objectContaining({
        label: "No-strong-input effective-output bounds",
        authorityKind: "threshold_catalog_predicate",
        validationStatus: "conservative_threshold_model",
        sourceAuthority: "params_threshold_catalog",
        displayText: expect.stringContaining(
          "conservative threshold/catalog predicate, not no-smash"
        )
      })
    ]);
    expect(requirementQuerySummary.includePredicateAuthorityLabels.join(" ")).toContain(
      "not no-smash"
    );
    expect(requirementQuerySummary.excludePredicateAuthorityLabels).toEqual([
      expect.stringContaining("candidate_seed / seed_only")
    ]);
    expect(requirementQuerySummary.excludePredicateAuthorities).toEqual([
      expect.objectContaining({
        label: "Dev/pro example output_id exclude set",
        authorityKind: "candidate_seed",
        validationStatus: "seed_only",
        sourceAuthority: "user_seed"
      })
    ]);
  });

  it("surfaces output_id-set predicates in the selected scalar workflow summary", () => {
    const summary = buildTargetGeneratorDevReport({
      dataset: mockDataset(),
      sampleLimit: 1
    }).selectedScalarPresetCandidateSummary.requirementQuerySummary;

    expect(summary.includePredicates.join(" ")).toContain(
      "Selected scalar preset output_id set"
    );
    expect(summary.includePredicates.join(" ")).toContain("output_id_set include");
    expect(summary.includePredicates.join(" ")).toContain("size 2");
    expect(summary.includePredicates.join(" ")).toContain(
      "sample output_id: left_stick:09580"
    );
    expect(summary.excludePredicates.join(" ")).toContain(
      "Dev/pro example output_id exclude set"
    );
    expect(summary.excludePredicates.join(" ")).toContain("output_id_set exclude");
    expect(summary.excludePredicates.join(" ")).toContain("size 1");
    expect(summary.excludePredicates.join(" ")).toContain(
      "source: app_local_dev_pro_example_output_id_set"
    );
    expect(summary.excludePredicates.join(" ")).toContain(
      "not a semantic outcome source"
    );
    expect(JSON.stringify(summary)).not.toMatch(/full output_id set|final_outcome/i);
  });

  it("handles selected scalar preset zero kept no-strong-input candidates", () => {
    const report = buildTargetGeneratorDevReport({
      dataset: mockDataset(),
      selectedScalarPresetId: "vertical-control-distance-120"
    });
    const filterSummary =
      report.selectedScalarPresetCandidateSummary.noStrongInputFilterSummary;

    expect(filterSummary.originalCandidateCount).toBe(1);
    expect(filterSummary.filteredCandidateCount).toBe(0);
    expect(filterSummary.removedCount).toBe(1);
    expect(filterSummary.sampleKeptOutputIds).toEqual([]);
    expect(filterSummary.sampleRemovedOutputIds).toEqual(["left_stick:09580"]);
  });

  it("keeps selected scalar no-strong-input filter out of final-outcome territory", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });
    const filterText = JSON.stringify(
      report.selectedScalarPresetCandidateSummary.noStrongInputFilterSummary
    );

    expect(filterText).toMatch(/candidate safety bound/);
    expect(filterText).toMatch(/requirement query evaluator/);
    expect(filterText).not.toMatch(/final_outcome/);
    expect(filterText).not.toMatch(/final gameplay outcome truth/);
  });

  it("does not expose full filtered scalar candidate export data", () => {
    const filterSummary = buildTargetGeneratorDevReport({
      dataset: mockDataset()
    }).selectedScalarPresetCandidateSummary.noStrongInputFilterSummary;

    expect(filterSummary).not.toHaveProperty("keptOutputIds");
    expect(filterSummary).not.toHaveProperty("removedOutputIds");
    expect(filterSummary).not.toHaveProperty("candidateSet");
  });

  it("caps selected scalar preset sample output IDs", () => {
    const report = buildTargetGeneratorDevReport({
      dataset: mockDataset(),
      selectedScalarPresetId: "general-stick-angle-15-to-30",
      sampleLimit: 1
    });

    expect(report.selectedScalarPresetCandidateSummary).toEqual(
      expect.objectContaining({
        selectedPresetId: "general-stick-angle-15-to-30",
        metricId: "angle_from_horizontal_deg",
        predicateSummary: "15° to 30°",
        candidateCount: 1,
        sampleOutputIds: ["left_stick:00000"]
      })
    );
  });

  it("adds closest-angle objective summaries for general angle presets", () => {
    const report = buildTargetGeneratorDevReport({
      dataset: mockDataset(),
      selectedScalarPresetId: "general-stick-angle-35-to-55"
    });
    const summary =
      report.selectedScalarPresetCandidateSummary.requirementQuerySummary;

    expect(summary.objectives).toEqual([
      "General stick angle closest to 45° (angle_from_horizontal_deg, 45°, distance ascending, output_id tie-break)"
    ]);
    expect(summary.objectiveAuthorityLabels).toEqual([
      "scalar_metric_objective / not_validated_semantic_outcome: scalar ranking objective only; not a hard semantic exclusion."
    ]);
    expect(summary.objectiveAuthorities).toEqual([
      expect.objectContaining({
        label: "General stick angle closest to 45°",
        authorityKind: "scalar_metric_objective",
        validationStatus: "not_validated_semantic_outcome",
        sourceAuthority: "derived_metrics",
        displayText: expect.stringContaining(
          "scalar ranking objective only; not a hard semantic exclusion"
        )
      })
    ]);
    expect(summary.includePredicateAuthorityLabels.join(" ")).toContain(
      "candidate seed only"
    );
    expect(summary.includePredicateAuthorityLabels.join(" ")).toContain(
      "conservative threshold/catalog predicate"
    );
    expect(summary.sampleRankedOutputIds).toEqual(["left_stick:77777"]);
    expect(JSON.stringify(summary)).not.toMatch(/8 - Up|Up-right|final_outcome/i);
  });

  it("keeps Special move closest-angle objectives on the SPECIAL angle metric", () => {
    const report = buildTargetGeneratorDevReport({
      dataset: mockDataset(),
      selectedScalarPresetId: "special-move-angle-35-to-55"
    });
    const summary =
      report.selectedScalarPresetCandidateSummary.requirementQuerySummary;

    expect(summary.objectives).toEqual([
      "Special move angle closest to 45° (special_angle_from_horizontal_deg, 45°, distance ascending, output_id tie-break)"
    ]);
    expect(summary.objectiveAuthorityLabels).toEqual([
      "scalar_metric_objective / not_validated_semantic_outcome: scalar ranking objective only; not a hard semantic exclusion."
    ]);
    expect(summary.objectiveAuthorities).toEqual([
      expect.objectContaining({
        authorityKind: "scalar_metric_objective",
        sourceAuthority: "derived_metrics"
      })
    ]);
    expect(report.selectedScalarPresetCandidateSummary.metricId).toBe(
      "special_angle_from_horizontal_deg"
    );
  });

  it("changes selected scalar preset candidate generation summary", () => {
    const horizontalReport = buildTargetGeneratorDevReport({ dataset: mockDataset() });
    const verticalReport = buildTargetGeneratorDevReport({
      dataset: mockDataset(),
      selectedScalarPresetId: "vertical-control-distance-120"
    });

    expect(horizontalReport.selectedScalarPresetCandidateSummary.metricId).toBe(
      "horizontal_component_magnitude"
    );
    expect(verticalReport.selectedScalarPresetCandidateSummary).toEqual(
      expect.objectContaining({
        selectedPresetId: "vertical-control-distance-120",
        label: "Vertical control distance",
        metricId: "vertical_component_magnitude",
        predicateSummary: "equals 120",
        candidateCount: 1,
        sampleOutputIds: ["left_stick:09580"]
      })
    );
  });

  it("preserves diagnostics from selected scalar preset generation", () => {
    const report = buildTargetGeneratorDevReport({
      dataset: datasetWithoutSpecialMetrics(),
      selectedScalarPresetId: "special-move-angle-15-to-30"
    });

    expect(report.selectedScalarPresetCandidateSummary).toEqual(
      expect.objectContaining({
        selectedPresetId: "special-move-angle-15-to-30",
        label: "Special move angle",
        sectionId: "special_move_vector",
        metricId: "special_angle_from_horizontal_deg",
        candidateCount: 0,
        skippedWithoutMetric: 3
      })
    );
    expect(report.selectedScalarPresetCandidateSummary.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "output_without_metric" }),
        expect.objectContaining({ code: "metric_not_found" }),
        expect.objectContaining({ code: "no_scalar_candidates" })
      ])
    );
  });

  it("keeps SPECIAL move selected preset cautions attached", () => {
    const report = buildTargetGeneratorDevReport({
      dataset: mockDataset(),
      selectedScalarPresetId: "special-move-distance-over-60-to-70"
    });

    expect(report.selectedScalarPresetCandidateSummary).toEqual(
      expect.objectContaining({
        label: "Special move distance",
        sectionId: "special_move_vector",
        metricId: "special_capped_l2_vector_magnitude"
      })
    );
    expect(report.selectedScalarPresetCandidateSummary.limitations.join(" ")).toContain(
      "Special move presets use SPECIAL-specific truncated vector metrics"
    );
  });

  it("does not expose full selected scalar preset candidate export data", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });

    expect(report.selectedScalarPresetCandidateSummary).not.toHaveProperty(
      "candidateSet"
    );
    expect(report.selectedScalarPresetCandidateSummary).not.toHaveProperty(
      "candidates"
    );
    expect(report.selectedScalarPresetCandidateSummary).not.toHaveProperty(
      "candidateSetId"
    );
  });

  it("includes no-strong-input summary with exact bounds", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });

    expect(report.noStrongInputSummary.bounds).toEqual({
      minEffectiveX: -84,
      maxEffectiveX: 84,
      minEffectiveY: -84,
      maxEffectiveY: 86
    });
    expect(report.noStrongInputSummary.semanticClassification).toBe(
      "conservative_avoidance_envelope_eligibility_bound"
    );
    expect(report.noStrongInputSummary.semanticClassificationDescription).toMatch(
      /Conservative avoidance envelope \/ eligibility bound/
    );
    expect(report.noStrongInputSummary.authority).toEqual(
      expect.objectContaining({
        authorityKind: "threshold_catalog_predicate",
        validationStatus: "conservative_threshold_model",
        sourceAuthority: "params_threshold_catalog"
      })
    );
  });

  it("includes all six no-strong-input covered families", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });

    expect(report.noStrongInputSummary.coveredStrongInputFamilies).toEqual([
      "side_smash",
      "up_smash",
      "down_smash",
      "shield_roll",
      "shield_spotdodge",
      "strong_side_special"
    ]);
    expect(report.noStrongInputSummary.thresholdInventory.map((entry) => entry.id))
      .toEqual(report.noStrongInputSummary.coveredStrongInputFamilies);
  });

  it("includes no-strong-input counts and capped samples", () => {
    const report = buildTargetGeneratorDevReport({
      dataset: mockDataset(),
      sampleLimit: 1
    });

    expect(report.noStrongInputSummary).toEqual(
      expect.objectContaining({
        allowedOutputIdCount: 2,
        forbiddenOutputIdCount: 1,
        sampleAllowedOutputIds: ["left_stick:00000"],
        sampleForbiddenOutputIds: ["left_stick:09580"]
      })
    );
  });

  it("keeps no-strong-input wording out of final-outcome territory", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });
    const summaryText = JSON.stringify(report.noStrongInputSummary);

    expect(summaryText).toMatch(/eligibility/);
    expect(summaryText).toMatch(/Params-derived threshold interpretation/);
    expect(summaryText).not.toMatch(/final_outcome/);
    expect(summaryText).not.toMatch(/final gameplay outcome truth/);
  });

  it("does not expose full no-strong-input output_id exports or UI-only fields", () => {
    const summary = buildTargetGeneratorDevReport({
      dataset: mockDataset()
    }).noStrongInputSummary;

    expect(summary).not.toHaveProperty("allowedOutputIds");
    expect(summary).not.toHaveProperty("forbiddenOutputIds");
    expect(summary).not.toHaveProperty("candidateSet");
    expect(summary).not.toHaveProperty("component");
    expect(summary).not.toHaveProperty("props");
    expect(summary).not.toHaveProperty("type");
  });

  it("includes strongest horizontal within no-strong-input ranking", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });

    expect(report.noStrongInputRankingSummary).toEqual(
      expect.objectContaining({
        rankingId: "strongest_horizontal_within_no_strong_input",
        label: "Strongest horizontal within envelope",
        metricId: "horizontal_component_magnitude",
        rankedOutputCount: 2,
        topRankedOutputs: [
          { outputId: "left_stick:77777", metricValue: 70 },
          { outputId: "left_stick:00000", metricValue: 10 }
        ]
      })
    );
  });

  it("caps strongest horizontal no-strong-input ranking samples", () => {
    const report = buildTargetGeneratorDevReport({
      dataset: mockDataset(),
      sampleLimit: 1
    });

    expect(report.noStrongInputRankingSummary.rankedOutputCount).toBe(2);
    expect(report.noStrongInputRankingSummary.topRankedOutputs).toEqual([
      { outputId: "left_stick:77777", metricValue: 70 }
    ]);
  });

  it("keeps no-strong-input ranking out of final-outcome and global optimization territory", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });
    const text = JSON.stringify(report.noStrongInputRankingSummary);

    expect(text).toMatch(/scalar ranking inside a conservative no-strong-input envelope/);
    expect(text).toMatch(/requirement query evaluator/);
    expect(text).not.toMatch(/final_outcome/);
    expect(text).not.toMatch(/multi-slot|global optimization/i);
  });

  it("does not introduce an exact-60 scalar preset", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });
    const presetText = JSON.stringify(
      report.scalarPresetSections.flatMap((section) =>
        section.presets.map((preset) => ({
          presetId: preset.presetId,
          label: preset.label,
          displayLabel: preset.displayLabel
        }))
      )
    );

    expect(presetText).not.toMatch(/exact-60/i);
  });

  it("keeps scalar preset report wording backend-neutral", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });
    const reportText = JSON.stringify(report.scalarPresetSections);

    expect(reportText).not.toMatch(/Smash Box|Designer|HayBox|Glyph/i);
  });

  it("promotes no-smash summary to rule-compiled exact-clean metadata", () => {
    const summary = buildTargetGeneratorDevReport({
      dataset: mockDataset()
    }).selectedScalarPresetCandidateSummary.noSmashRequirementQuerySummary;

    expect(summary.label).toBe("No-smash validated semantic exclusion");
    expect(summary.sourceId).toBe(
      "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0"
    );
    expect(summary.mapVariantId).toBe("grounded_attacks.standing.neutral");
    expect(summary.context).toBe("standing_neutral_grounded_attack");
    expect(summary.sourceLabels).toEqual([
      "F-Smash",
      "U-Smash",
      "D-Smash",
      "Upward S-Smash",
      "Downward S-Smash"
    ]);
    expect(summary.userFacingLabels).toEqual([
      "F-Smash",
      "U-Smash",
      "D-Smash",
      "Up-angled F-Smash",
      "Down-angled F-Smash"
    ]);
    expect(summary.excludedSmashOutputIdCount).toBe(1);
    expect(summary.candidateCountBeforeExclusion).toBe(2);
    expect(summary.candidateCountAfterExclusion).toBe(1);
    expect(summary.sampleKeptOutputIds).toEqual(["left_stick:77777"]);
    expect(summary.sampleRemovedOutputIds).toEqual(["left_stick:09580"]);
    expect(summary.provenanceStrategy).toBe("RULE_COMPILED");
    expect(summary.validationStatus).toBe("exact_clean_fixture_match");
    expect(summary.authority).toEqual(
      expect.objectContaining({
        authorityKind: "rule_compiled_semantic_lookup",
        validationStatus: "exact_clean_fixture_match",
        sourceAuthority: "workbook_rules_and_labels",
        extractionStrategy: "rule_compiled"
      })
    );
    expect(summary.lookupMetadata).toEqual({
      semanticSourceAuthority: "workbook_rules_and_labels",
      sourceLabelAuthority: "workbook_labels",
      lookupExtractionStrategy: "rule_compiled",
      ruleCompiledStatus: "complete",
      validationStatus: "exact_clean_fixture_match",
      validationFixtureRole: "semantic_color_source",
      validationFixturePath:
        "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png",
      validationCounts: {
        inspectedOutputIdCount: 10241,
        matchedOutputIdCount: 10241,
        mismatchedOutputIdCount: 0,
        deterministicByOutputId: true,
        rawOverrideCount: 1
      },
      rawOverrideSummary: {
        rawCenterOverride: {
          rawX: 128,
          rawY: 128,
          effectiveX: 0,
          effectiveY: 0,
          overrideSourceLabel: "No Attack",
          outputEquivalenceMajoritySourceLabel: "Jab",
          note: expect.stringContaining("Exact raw center is No Attack")
        }
      },
      sourceWorkbook: "Grounded Attacks / Values & Maps.xlsx",
      sourceSheet: "Standing",
      sourceVariant: "5 - Neutral",
      fixturePath:
        "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png",
      pngRole: "semantic_source",
      semanticExtractionAllowed: true,
      deterministicByOutputId: true,
      rawOverrideCount: 1
    });
    expect(summary.provenanceNotes.join(" ")).toContain("rule-compiled");
    expect(summary.provenanceNotes.join(" ")).toContain("Raw center override");
    expect(summary.diagnostics).toEqual([
      expect.objectContaining({
        code: "missing_source_labels_for_map_variant",
        severity: "warning"
      })
    ]);
    expect(summary.requirementQuerySummary.excludePredicates.join(" ")).toContain(
      "No-smash smash attack outcome exclude set"
    );
    expect(
      summary.requirementQuerySummary.excludePredicateAuthorityLabels.join(" ")
    ).toContain(
      "rule_compiled_semantic_lookup / exact_clean_fixture_match"
    );
    expect(
      summary.requirementQuerySummary.excludePredicateAuthorityLabels.join(" ")
    ).toContain(
      "validated semantic exclusion, scope Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK only"
    );
    expect(summary.requirementQuerySummary.excludePredicateAuthorities).toEqual([
      expect.objectContaining({
        label: "No-smash smash attack outcome exclude set",
        authorityKind: "rule_compiled_semantic_lookup",
        validationStatus: "exact_clean_fixture_match",
        sourceAuthority: "workbook_rules_and_labels",
        displayText: expect.stringContaining(
          "validated semantic exclusion, scope Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK only"
        )
      })
    ]);
    expect(summary.limitations.join(" ")).toContain(
      "No-smash summary here does not generalize to all contexts, states, or controllers."
    );
  });

  it("keeps no-smash and no-strong-input summaries separate", () => {
    const selectedSummary = buildTargetGeneratorDevReport({
      dataset: mockDataset()
    }).selectedScalarPresetCandidateSummary;

    expect(selectedSummary.requirementQuerySummary.label).toContain(
      "no-strong-input"
    );
    expect(
      selectedSummary.noSmashRequirementQuerySummary.requirementQuerySummary.label
    ).toContain("no-smash");
    expect(
      selectedSummary.noSmashRequirementQuerySummary.limitations.join(" ")
    ).toContain("No-smash is not no-strong-input");
  });

  it("does not require realization config", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });

    expect(report.limitations).toContain(
      "Report generation does not run realization-solvers or require realization config."
    );
    expect(report.realizationWorkflow.realizationConfigProvided).toBe(false);
    expect(report.realizationWorkflow.bridgeRan).toBe(false);
    expect(report).not.toHaveProperty("pipelineResult");
  });

  it("does not mutate fixture or scenario inputs", () => {
    const fixtureBefore = JSON.stringify(manualSpecialResolverFixtureSeed);
    const scenariosBefore = JSON.stringify(manualSpecialResolverScenarios);

    buildTargetGeneratorDevReport({ dataset: mockDataset() });
    buildTargetGeneratorDevReport({
      dataset: mockDataset(),
      selectedScenarioId: "crouching-side-b-weak"
    });

    expect(JSON.stringify(manualSpecialResolverFixtureSeed)).toBe(fixtureBefore);
    expect(JSON.stringify(manualSpecialResolverScenarios)).toBe(scenariosBefore);
  });

  it("does not require React or UI surfaces", () => {
    const report = buildTargetGeneratorDevReport({ dataset: mockDataset() });

    expect(typeof buildTargetGeneratorDevReport).toBe("function");
    expect(report).not.toHaveProperty("props");
    expect(report).not.toHaveProperty("type");
  });
});

function mockDataset(): IndexedDataset {
  const metrics: Record<string, Record<string, number>> = {
    "left_stick:09580": {
      angle_from_horizontal_deg: 70,
      capped_l2_output_magnitude: 120,
      horizontal_component_magnitude: 80,
      special_angle_from_horizontal_deg: 70,
      special_capped_l2_vector_magnitude: 120,
      vertical_component_magnitude: 120
    },
    "left_stick:00000": {
      angle_from_horizontal_deg: 20,
      capped_l2_output_magnitude: 65,
      horizontal_component_magnitude: 10,
      special_angle_from_horizontal_deg: 20,
      special_capped_l2_vector_magnitude: 65,
      vertical_component_magnitude: 65
    },
    "left_stick:77777": {
      angle_from_horizontal_deg: 45,
      capped_l2_output_magnitude: 120,
      horizontal_component_magnitude: 70,
      special_angle_from_horizontal_deg: 45,
      special_capped_l2_vector_magnitude: 120,
      vertical_component_magnitude: 70
    }
  };

  return datasetWithMetrics(metrics);
}

function datasetWithoutSpecialMetrics(): IndexedDataset {
  return datasetWithMetrics({
    "left_stick:09580": { horizontal_component_magnitude: 80 },
    "left_stick:00000": { horizontal_component_magnitude: 10 }
  });
}

function datasetWithPromotedMovementMemberships(): IndexedDataset {
  const baseDataset = mockDataset() as IndexedDataset & {
    semanticSources?: readonly CompiledSemanticSource[];
    semanticMemberships?: readonly CompiledSemanticMembership[];
  };
  const semanticSources: CompiledSemanticSource[] = [
    {
      source_id:
        "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
      registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
      source_kind: "validated_resolved_outcome_membership",
      requirement_label:
        "Standing grounded movement outcome memberships — Ground (Tap Jump Off)",
      input_source: "LEFT_STICK",
      scope: "Grounded Movements / Standing / Ground (Tap Jump Off) / LEFT_STICK",
      context: "standing_grounded_movement_ground_tap_jump_off",
      authority_kind: "rule_compiled_semantic_lookup",
      validation_status: "exact_clean_fixture_match",
      source_authority: "workbook_rules_and_labels",
      source_label_authority: "workbook_labels",
      source_workbook: "Grounded Movements / Values & Maps.xlsx",
      source_sheet: "Standing",
      source_variant: "1 - Ground (Tap Jump Off)",
      map_variant_id: "grounded_movements.standing.ground.tap_jump_off",
      map_variant_label: "Standing / 1 - Ground (Tap Jump Off)",
      map_variant_header: "1 - Ground (Tap Jump Off)",
      validation_fixture_path:
        "Grounded Movements / Maps / Without Restrictor Gate / Standing / 1 - Ground (Tap Jump Off).png",
      limitations: ["Dataset-backed movement metadata."],
      validation_counts: {
        inspected_output_id_count: 10241,
        matched_output_id_count: 10241,
        mismatched_output_id_count: 0,
        deterministic_by_output_id: true,
        raw_override_count: 1
      },
      raw_override_summary: {
        raw_center_override: {
          raw_x: 128,
          raw_y: 128,
          effective_x: 0,
          effective_y: 0,
          override_source_label: "No Action",
          output_equivalence_majority_source_label: "Deadzone",
          note: "Center override."
        }
      }
    }
  ];
  const semanticMemberships: CompiledSemanticMembership[] = [
    {
      membership_id:
        "standing_grounded_movement_ground_tap_jump_off_left_stick.dash_output_ids.v1",
      source_id:
        "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
      registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
      input_source: "LEFT_STICK",
      membership_kind: "output_id_set",
      membership_version: "v1",
      source_outcome_label: "Dash",
      output_ids: ["left_stick:09580"],
      output_id_count: 1,
      output_ids_sha256:
        "1cb6ee343677f6f2f656b95db67d0b9ac58f50d1afb55789d0f6cce8cf8372aa",
      source_artifact: {
        artifact: "semantic_sources.left_stick.json",
        source_id:
          "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
        registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick"
      },
      validation_counts: {
        inspected_output_id_count: 10241,
        matched_output_id_count: 10241,
        mismatched_output_id_count: 0,
        deterministic_by_output_id: true,
        raw_override_count: 1
      }
    },
    {
      membership_id:
        "standing_grounded_movement_ground_tap_jump_off_left_stick.walk_output_ids.v1",
      source_id:
        "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
      registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
      input_source: "LEFT_STICK",
      membership_kind: "output_id_set",
      membership_version: "v1",
      source_outcome_label: "Walk",
      output_ids: ["left_stick:77777"],
      output_id_count: 1,
      output_ids_sha256:
        "fcf07f4e62980fdaef5509d4f35cbf8b3c297fd00b616f568f7620e8fbc9fb68",
      source_artifact: {
        artifact: "semantic_sources.left_stick.json",
        source_id:
          "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
        registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick"
      },
      validation_counts: {
        inspected_output_id_count: 10241,
        matched_output_id_count: 10241,
        mismatched_output_id_count: 0,
        deterministic_by_output_id: true,
        raw_override_count: 1
      }
    }
  ];
  const semanticSourceByRegistryId = new Map(
    semanticSources.map((source) => [source.registry_id, source])
  );
  const semanticMembershipsByRegistryId = new Map<
    string,
    CompiledSemanticMembership[]
  >();
  for (const membership of semanticMemberships) {
    const list = semanticMembershipsByRegistryId.get(membership.registry_id);
    if (list === undefined) {
      semanticMembershipsByRegistryId.set(membership.registry_id, [membership]);
    } else {
      list.push(membership);
    }
  }

  return {
    ...baseDataset,
    semanticSources,
    semanticMemberships,
    getSemanticSourceByRegistryId(registryId: string) {
      return semanticSourceByRegistryId.get(registryId);
    },
    getSemanticMembershipsByRegistryId(registryId: string) {
      return semanticMembershipsByRegistryId.get(registryId) ?? [];
    }
  } as IndexedDataset;
}

function datasetWithMetrics(
  metrics: Record<string, Record<string, number>>
): IndexedDataset {
  const effectiveOutputs: EffectiveOutput[] = [
    effectiveOutput("left_stick:09580", 80, 120),
    effectiveOutput("left_stick:00000", 10, 20),
    effectiveOutput("left_stick:77777", 70, 70)
  ];
  const effectiveOutputById = new Map(
    effectiveOutputs.map((output) => [output.output_id, output])
  );
  const mapVariants: MapVariant[] = [
    {
      map_variant_id: "grounded_attacks.standing.neutral",
      dataset_id: "mock-left-stick",
      label: "Standing / 5 - Neutral",
      map_family_id: "grounded_attacks",
      input_source: "LEFT_STICK",
      context: {
        state_group: "GROUNDED",
        input_family: "ATTACK",
        source_state: "Standing"
      },
      workbook_path: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      sheet_name: "Standing",
      png_paths: [
        "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png"
      ],
      source_authority: "AUTHORITATIVE_WORKBOOK"
    }
  ];
  const mapVariantById = new Map(
    mapVariants.map((variant) => [variant.map_variant_id, variant])
  );
  const resolvedOutcomeLookups: ResolvedOutcomeLookup[] = [
    {
      map_variant_id: "grounded_attacks.standing.neutral",
      input_source: "LEFT_STICK",
      strategy: "FIXTURE_EXTRACTED",
      outcomes_by_output_id: {
        "left_stick:09580": "F-Smash",
        "left_stick:00000": "U-Smash",
        "left_stick:11111": "D-Smash",
        "left_stick:22222": "Upward S-Smash",
        "left_stick:33333": "Downward S-Smash",
        "left_stick:77777": "Jab"
      }
    }
  ];
  const semanticFixtureResults: SemanticFixtureResult[] = [
    {
      map_variant_id: "grounded_attacks.standing.neutral",
      png_path:
        "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png",
      strategy: "FIXTURE_EXTRACTED",
      compared_pixels: 65_536,
      mismatched_pixels: 0,
      deterministic_by_output_id: true,
      raw_override_count: 1,
      notes: ["Deterministic by output_id after explicit raw overrides."]
    }
  ];

  return {
    datasetId: "mock-left-stick",
    inputSource: "LEFT_STICK",
    effectiveOutputs,
    mapVariants,
    resolvedOutcomeLookups,
    semanticFixtureResults,
    indexes: {
      effectiveOutputById
    },
    getMapVariants() {
      return mapVariants;
    },
    getMapVariant(mapVariantId: string) {
      return mapVariantById.get(mapVariantId);
    },
    getEffectiveOutput(outputId: string) {
      return effectiveOutputById.get(outputId);
    },
    getScalarMetric(outputId: string, metricId: string) {
      const value = metrics[outputId]?.[metricId];
      return value === undefined ? undefined : { metric_id: metricId, value };
    }
  } as unknown as IndexedDataset;
}

function effectiveOutput(
  outputId: string,
  effectiveX: number,
  effectiveY: number
): EffectiveOutput {
  return {
    output_id: outputId,
    input_source: "LEFT_STICK",
    effective_x: effectiveX,
    effective_y: effectiveY,
    angle_value: null,
    radius_value: null,
    angle_source: "unknown",
    radius_source: "unknown",
    uniqueness: "non_unique"
  };
}
