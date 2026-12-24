import { describe, expect, it } from "vitest";
import type {
  ManualParamsResolverFixture,
  ManualParamsResolverExplanationCore,
  OutputIdMembershipResolutionRequest,
  SemanticTargetCandidateSet,
  SemanticTargetRealizationDiagnostic,
  TargetGeneratorDiagnostic,
  TargetGeneratorDiagnosticCode
} from "./index.js";

describe("target generator package exports", () => {
  it("exports SemanticTargetCandidateSet contracts", () => {
    const candidateSet = {
      candidateSetId: "set",
      label: "Set",
      inputSource: "LEFT_STICK",
      context: {
        game: "SSBU",
        inputSource: "LEFT_STICK",
        situation: "generic"
      },
      request: {
        requestId: "request",
        label: "Request",
        kind: "manual_output_id_set"
      },
      candidates: [
        {
          candidateId: "candidate",
          outputId: "left_stick:00001",
          acceptableCapabilities: ["xy_multitilt"],
          tags: [],
          notes: []
        }
      ],
      provenance: {
        sourceKind: "manual_evidence",
        sourceIds: ["test"],
        description: "Test contract value."
      },
      validation: {
        status: "manual_evidence",
        represents: "candidate_seed"
      },
      notes: []
    } satisfies SemanticTargetCandidateSet;

  const diagnostic = {
    severity: "info",
    code: "no_scalar_candidates",
    message: "Contract diagnostic."
  } satisfies SemanticTargetRealizationDiagnostic;

    expect(candidateSet.candidates[0]?.acceptableCapabilities).toEqual([
      "xy_multitilt"
    ]);
    expect(diagnostic.code).toBe("no_scalar_candidates");
  });

  it("exports target-generator diagnostic names with the compatibility alias", () => {
    const code = "unsupported_input_source" satisfies TargetGeneratorDiagnosticCode;
    const diagnostic = {
      severity: "error",
      code,
      message: "Package-domain diagnostic."
    } satisfies TargetGeneratorDiagnostic;
    const compatibilityDiagnostic =
      diagnostic satisfies SemanticTargetRealizationDiagnostic;

    expect(compatibilityDiagnostic.code).toBe("unsupported_input_source");
  });

  it("exports output-id membership resolver contracts", () => {
    const request = {
      requestId: "membership",
      label: "Membership",
      inputSource: "LEFT_STICK",
      source: {
        kind: "explicit_output_id_set",
        outputIds: ["left_stick:09580"]
      }
    } satisfies OutputIdMembershipResolutionRequest;

    expect(request.source.kind).toBe("explicit_output_id_set");
  });

  it("exports manual resolver fixture contracts", () => {
    const fixture = {
      fixtureId: "fixture",
      fixtureVersion: 1,
      label: "Fixture",
      description: "Fixture contract.",
      game: "SSBU",
      inputSource: "LEFT_STICK",
      situations: [],
      bundles: [],
      resolvers: [],
      evidence: [],
      notes: []
    } satisfies ManualParamsResolverFixture;

    expect(fixture.fixtureVersion).toBe(1);
  });

  it("exports manual resolver explanation core contracts", () => {
    const explanation = {
      outputId: "left_stick:09580",
      situation: "standing",
      ruleTraces: [],
      evidenceRefs: [],
      validation: {
        status: "manual_evidence",
        represents: "final_outcome",
        scope: "single_output_id",
        notes: []
      },
      reasonCode: "no_rule_matched"
    } satisfies ManualParamsResolverExplanationCore;

    expect(explanation.reasonCode).toBe("no_rule_matched");
  });
});
