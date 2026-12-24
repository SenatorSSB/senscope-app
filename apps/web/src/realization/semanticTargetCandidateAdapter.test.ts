import { describe, expect, it } from "vitest";
import {
  semanticCandidateSetsToSmashBoxDesiredFunctions
} from "./semanticTargetCandidateAdapter";
import type {
  SemanticTargetCandidate,
  SemanticTargetCandidateSet
} from "./semanticTargetCandidateSets";

type SemanticTargetCandidateOverride = Omit<
  Partial<SemanticTargetCandidate>,
  "outputId"
> & {
  outputId?: string | undefined;
};

describe("semanticCandidateSetsToSmashBoxDesiredFunctions", () => {
  it("converts output_id candidate sets to SmashBoxDesiredFunctionTarget entries", () => {
    const result = semanticCandidateSetsToSmashBoxDesiredFunctions([
      candidateSet({
        candidateSetId: "flipper-right",
        label: "Flipper right output",
        candidates: [
          candidate({
            candidateId: "right-output",
            outputId: "mock-right-output"
          })
        ]
      })
    ]);

    expect(result.diagnostics).toEqual([]);
    expect(result.desiredFunctions).toHaveLength(1);
    expect(result.desiredFunctions[0]).toMatchObject({
      functionId: "flipper-right",
      label: "Flipper right output",
      targetKind: "effective_output",
      required: true,
      candidates: [
        {
          candidateId: "right-output",
          outputId: "mock-right-output",
          acceptableCapabilities: ["xy_multitilt"]
        }
      ]
    });
  });

  it("converts raw candidate sets to explicit_raw targets", () => {
    const result = semanticCandidateSetsToSmashBoxDesiredFunctions([
      candidateSet({
        candidates: [
          candidate({
            candidateId: "raw-right",
            rawCoord: { raw_x: 69, raw_y: 128 },
            outputId: undefined
          })
        ]
      })
    ]);

    expect(result.desiredFunctions[0]?.targetKind).toBe("explicit_raw");
    expect(result.desiredFunctions[0]?.candidates[0]).toMatchObject({
      candidateId: "raw-right",
      rawCoord: { raw_x: 69, raw_y: 128 }
    });
  });

  it("converts mixed raw/output_id candidate sets to semantic_candidate_set targets", () => {
    const result = semanticCandidateSetsToSmashBoxDesiredFunctions([
      candidateSet({
        candidates: [
          candidate({
            candidateId: "raw-right",
            rawCoord: { raw_x: 69, raw_y: 128 },
            outputId: undefined
          }),
          candidate({
            candidateId: "output-right",
            outputId: "mock-right-output"
          })
        ]
      })
    ]);

    expect(result.desiredFunctions[0]?.targetKind).toBe("semantic_candidate_set");
  });

  it("carries acceptableCapabilities into function candidates", () => {
    const result = semanticCandidateSetsToSmashBoxDesiredFunctions([
      candidateSet({
        candidates: [
          candidate({
            acceptableCapabilities: ["xy_multitilt", "mode_bank_switch"],
            outputId: "mock-right-output"
          })
        ]
      })
    ]);

    expect(
      result.desiredFunctions[0]?.candidates[0]?.acceptableCapabilities
    ).toEqual(["xy_multitilt", "mode_bank_switch"]);
  });

  it("carries notes, provenance, validation, tags, and direction hints into candidates", () => {
    const result = semanticCandidateSetsToSmashBoxDesiredFunctions([
      candidateSet({
        notes: ["set note"],
        provenance: {
          sourceKind: "manual_evidence",
          sourceIds: ["test-source"],
          description: "Test fixture."
        },
        validation: {
          status: "experimental",
          represents: "candidate_seed"
        },
        candidates: [
          candidate({
            candidateId: "right-output",
            directionKey: 6,
            outputId: "mock-right-output",
            tags: ["flipper"],
            notes: ["candidate note"]
          })
        ]
      })
    ]);

    expect(result.desiredFunctions[0]?.candidates[0]).toMatchObject({
      directionKey: 6,
      notes: expect.arrayContaining([
        "sourceKind: manual_evidence",
        "sourceIds: test-source",
        "validation: experimental",
        "represents: candidate_seed",
        "provenance: Test fixture.",
        "candidateSetNote: set note",
        "tag: flipper",
        "candidate note"
      ])
    });
  });

  it("uses requiredByDefault when provided", () => {
    const result = semanticCandidateSetsToSmashBoxDesiredFunctions(
      [
        candidateSet({
          candidates: [candidate({ outputId: "mock-right-output" })]
        })
      ],
      { requiredByDefault: false }
    );

    expect(result.desiredFunctions[0]?.required).toBe(false);
  });

  it("skips candidates without rawCoord or outputId", () => {
    const result = semanticCandidateSetsToSmashBoxDesiredFunctions([
      candidateSet({
        candidates: [
          candidate({
            candidateId: "missing-target",
            outputId: undefined
          })
        ]
      })
    ]);

    expect(result.desiredFunctions).toEqual([]);
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        severity: "warning",
        code: "candidate_without_target",
        candidateId: "missing-target"
      })
    ]);
  });

  it("skips candidates without acceptableCapabilities", () => {
    const result = semanticCandidateSetsToSmashBoxDesiredFunctions([
      candidateSet({
        candidates: [
          candidate({
            candidateId: "missing-capabilities",
            outputId: "mock-right-output",
            acceptableCapabilities: []
          })
        ]
      })
    ]);

    expect(result.desiredFunctions).toEqual([]);
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        severity: "warning",
        code: "candidate_without_capabilities",
        candidateId: "missing-capabilities"
      })
    ]);
  });

  it("rejects unsupported inputSource candidate sets", () => {
    const unsupportedInputSourceSet = {
      ...candidateSet({
        candidates: [candidate({ outputId: "mock-right-output" })]
      }),
      inputSource: "RIGHT_STICK"
    } as unknown as SemanticTargetCandidateSet;

    const result = semanticCandidateSetsToSmashBoxDesiredFunctions([
      unsupportedInputSourceSet
    ]);

    expect(result.desiredFunctions).toEqual([]);
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        severity: "error",
        code: "unsupported_input_source"
      })
    ]);
  });

  it("emits candidate_set_empty for empty candidate sets", () => {
    const result = semanticCandidateSetsToSmashBoxDesiredFunctions([
      candidateSet({
        candidates: []
      })
    ]);

    expect(result.desiredFunctions).toEqual([]);
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        severity: "warning",
        code: "candidate_set_empty"
      })
    ]);
  });

  it("does not mutate candidate sets", () => {
    const set = candidateSet({
      candidates: [candidate({ outputId: "mock-right-output" })]
    });
    const before = JSON.stringify(set);

    semanticCandidateSetsToSmashBoxDesiredFunctions([set]);

    expect(JSON.stringify(set)).toBe(before);
  });
});

function candidateSet(
  overrides: Partial<SemanticTargetCandidateSet> = {}
): SemanticTargetCandidateSet {
  return {
    candidateSetId: "candidate-set",
    label: "Candidate set",
    inputSource: "LEFT_STICK",
    context: {
      game: "SSBU",
      inputSource: "LEFT_STICK",
      situation: "generic"
    },
    request: {
      requestId: "candidate-set",
      label: "Candidate set",
      kind: "manual_output_id_set"
    },
    candidates: [candidate({ outputId: "mock-output" })],
    provenance: {
      sourceKind: "manual_evidence",
      sourceIds: ["test"],
      description: "Test fixture."
    },
    validation: {
      status: "experimental",
      represents: "candidate_seed"
    },
    notes: [],
    ...overrides
  };
}

function candidate(
  overrides: SemanticTargetCandidateOverride = {}
): SemanticTargetCandidate {
  const { outputId, ...restOverrides } = overrides;
  const baseCandidate: SemanticTargetCandidate = {
    candidateId: "candidate",
    outputId: "mock-output",
    acceptableCapabilities: ["xy_multitilt"],
    tags: [],
    notes: []
  };
  const candidateValue: SemanticTargetCandidate = {
    ...baseCandidate,
    ...restOverrides
  };

  if ("outputId" in overrides) {
    delete candidateValue.outputId;
    if (outputId !== undefined) {
      candidateValue.outputId = outputId;
    }
  }

  return candidateValue;
}
