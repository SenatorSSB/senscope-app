import { describe, expect, it } from "vitest";
import type {
  RequirementObjectiveSummary,
  RequirementPredicateSummary
} from "./requirementQueryEvaluator";
import {
  buildBlockedUnknownSourceAuthorityDisplay,
  buildCandidateSeedAuthorityDisplay,
  buildConservativeThresholdPredicateAuthorityDisplay,
  buildManualEvidenceOnlyAuthorityDisplay,
  buildNoSmashExactSemanticLookupAuthorityDisplay,
  buildRequirementObjectiveAuthorityDisplay,
  buildRequirementPredicateAuthorityDisplay,
  buildScalarMetricObjectiveAuthorityDisplay
} from "./requirementQueryAuthorityDisplay";

describe("requirementQueryAuthorityDisplay", () => {
  it("formats conservative threshold predicate authority as not no-smash", () => {
    const summary = buildConservativeThresholdPredicateAuthorityDisplay({
      label: "No-strong-input effective-output bounds",
      predicateId: "no-strong-input-effective-output-bounds"
    });

    expect(summary.authorityKind).toBe("threshold_catalog_predicate");
    expect(summary.validationStatus).toBe("conservative_threshold_model");
    expect(summary.sourceAuthority).toBe("params_threshold_catalog");
    expect(summary.displayText).toContain(
      "conservative threshold/catalog predicate, not no-smash"
    );
  });

  it("formats no-smash exact lookup authority with explicit scope", () => {
    const summary = buildNoSmashExactSemanticLookupAuthorityDisplay({
      label: "No-smash smash attack outcome exclude set"
    });

    expect(summary.authorityKind).toBe("rule_compiled_semantic_lookup");
    expect(summary.validationStatus).toBe("exact_clean_fixture_match");
    expect(summary.sourceAuthority).toBe("workbook_rules_and_labels");
    expect(summary.displayText).toContain(
      "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK only"
    );
  });

  it("formats manual evidence as non-authoritative", () => {
    const summary = buildManualEvidenceOnlyAuthorityDisplay({
      label: "Manual SPECIAL known output_id seed",
      sourceId: "manual-special-known-output-id"
    });

    expect(summary.authorityKind).toBe("manual_evidence_only");
    expect(summary.sourceAuthority).toBe("manual_evidence");
    expect(summary.displayText).toContain(
      "manual-only evidence, not authoritative semantic truth"
    );
  });

  it("formats blocked unknown source as unavailable", () => {
    const summary = buildBlockedUnknownSourceAuthorityDisplay({
      label: "Requirement query unavailable",
      sourceId: "unavailable"
    });

    expect(summary.authorityKind).toBe("blocked_unknown_source");
    expect(summary.validationStatus).toBe("blocked_unknown_source");
    expect(summary.sourceAuthority).toBe("unknown");
    expect(summary.displayText).toContain("blocked or unknown source unavailable");
  });

  it("formats candidate seed as non-final outcome", () => {
    const summary = buildCandidateSeedAuthorityDisplay({
      label: "Selected scalar preset output_id set",
      sourceId: "selected-scalar-preset-output-id-set",
      note: "predicate_candidate_seed_only"
    });

    expect(summary.authorityKind).toBe("candidate_seed");
    expect(summary.validationStatus).toBe("seed_only");
    expect(summary.sourceAuthority).toBe("user_seed");
    expect(summary.displayText).toContain(
      "candidate seed only, not a final semantic outcome"
    );
  });

  it("formats scalar metric objective as ranking-only", () => {
    const summary = buildScalarMetricObjectiveAuthorityDisplay({
      label: "General stick angle closest to 45°",
      objectiveId: "closest-angle:general-stick-angle-35-to-55"
    });

    expect(summary.authorityKind).toBe("scalar_metric_objective");
    expect(summary.validationStatus).toBe("not_validated_semantic_outcome");
    expect(summary.sourceAuthority).toBe("derived_metrics");
    expect(summary.displayText).toContain(
      "scalar ranking objective only; not a hard semantic exclusion"
    );
  });

  it("maps predicate summary to no-smash exact authority", () => {
    const summary = buildRequirementPredicateAuthorityDisplay({
      predicateId: "no-smash-smash-attack-outcome-exclude-set",
      label: "No-smash smash attack outcome exclude set",
      kind: "output_id_set",
      polarity: "exclude",
      passedCount: 1,
      failedCount: 0,
      outputIdSetSize: 1,
      sampleOutputIds: ["left_stick:09580"],
      provenanceSourceKind: "compiled_dataset_resolved_outcome_lookup",
      validationStatus: "exact_clean_fixture_match",
      limitations: []
    } satisfies RequirementPredicateSummary);

    expect(summary.authorityKind).toBe("rule_compiled_semantic_lookup");
    expect(summary.displayText).toContain("validated semantic exclusion");
  });

  it("maps objective summary to scalar objective authority", () => {
    const summary = buildRequirementObjectiveAuthorityDisplay({
      objectiveId: "closest-angle:general-stick-angle-35-to-55",
      label: "General stick angle closest to 45°",
      kind: "closest_angle",
      metricId: "angle_from_horizontal_deg",
      targetDeg: 45,
      direction: "ascending",
      tieBreak: "output_id_ascending"
    } satisfies RequirementObjectiveSummary);

    expect(summary.authorityKind).toBe("scalar_metric_objective");
    expect(summary.displayText).toContain(
      "scalar ranking objective only; not a hard semantic exclusion"
    );
  });
});
