import type {
  SmashBoxAbstractRoleCapability,
  SmashBoxDesiredFunctionTarget,
  SmashBoxFunctionCandidate
} from "@senscope/realization-solvers";
import type {
  SemanticTargetCandidate,
  SemanticTargetCandidateSet,
  SemanticTargetRealizationDiagnostic
} from "./semanticTargetCandidateSets";

export type SemanticCandidateSetAdapterOptions = {
  requiredByDefault: boolean;
};

export type SemanticCandidateSetAdapterResult = {
  desiredFunctions: readonly SmashBoxDesiredFunctionTarget[];
  diagnostics: readonly SemanticTargetRealizationDiagnostic[];
};

export function semanticCandidateSetsToSmashBoxDesiredFunctions(
  candidateSets: readonly SemanticTargetCandidateSet[],
  options: SemanticCandidateSetAdapterOptions = { requiredByDefault: true }
): SemanticCandidateSetAdapterResult {
  const diagnostics: SemanticTargetRealizationDiagnostic[] = [];
  const desiredFunctions: SmashBoxDesiredFunctionTarget[] = [];

  for (const candidateSet of candidateSets) {
    const inputSource = candidateSet.inputSource as string;

    if (inputSource !== "LEFT_STICK") {
      diagnostics.push({
        severity: "error",
        code: "unsupported_input_source",
        message: `Candidate set ${candidateSet.candidateSetId} uses unsupported inputSource ${inputSource}.`,
        candidateSetId: candidateSet.candidateSetId
      });
      continue;
    }

    if (candidateSet.candidates.length === 0) {
      diagnostics.push({
        severity: "warning",
        code: "candidate_set_empty",
        message: `Candidate set ${candidateSet.candidateSetId} has no candidates.`,
        candidateSetId: candidateSet.candidateSetId
      });
      continue;
    }

    const candidates = candidateSet.candidates.flatMap((candidate) =>
      convertCandidate(candidateSet, candidate, diagnostics)
    );

    if (candidates.length === 0) {
      continue;
    }

    desiredFunctions.push({
      functionId: candidateSet.candidateSetId,
      label: candidateSet.label,
      targetKind: targetKindForCandidates(candidates),
      candidates,
      required: options.requiredByDefault
    });
  }

  return {
    desiredFunctions,
    diagnostics
  };
}

function convertCandidate(
  candidateSet: SemanticTargetCandidateSet,
  candidate: SemanticTargetCandidate,
  diagnostics: SemanticTargetRealizationDiagnostic[]
): readonly SmashBoxFunctionCandidate[] {
  if (candidate.rawCoord === undefined && candidate.outputId === undefined) {
    diagnostics.push({
      severity: "warning",
      code: "candidate_without_target",
      message: `Candidate ${candidate.candidateId} does not include rawCoord or outputId.`,
      candidateSetId: candidateSet.candidateSetId,
      candidateId: candidate.candidateId
    });
    return [];
  }

  if (candidate.acceptableCapabilities.length === 0) {
    diagnostics.push({
      severity: "warning",
      code: "candidate_without_capabilities",
      message: `Candidate ${candidate.candidateId} does not include acceptable capabilities.`,
      candidateSetId: candidateSet.candidateSetId,
      candidateId: candidate.candidateId
    });
    return [];
  }

  return [
    {
      candidateId: candidate.candidateId,
      ...(candidate.directionKey === undefined
        ? {}
        : { directionKey: candidate.directionKey }),
      ...(candidate.rawCoord === undefined ? {} : { rawCoord: candidate.rawCoord }),
      ...(candidate.outputId === undefined ? {} : { outputId: candidate.outputId }),
      acceptableCapabilities: [
        ...(candidate.acceptableCapabilities as readonly SmashBoxAbstractRoleCapability[])
      ],
      notes: notesForCandidate(candidateSet, candidate)
    }
  ];
}

function targetKindForCandidates(
  candidates: readonly SmashBoxFunctionCandidate[]
): SmashBoxDesiredFunctionTarget["targetKind"] {
  if (
    candidates.every(
      (candidate) =>
        candidate.rawCoord !== undefined && candidate.outputId === undefined
    )
  ) {
    return "explicit_raw";
  }

  if (
    candidates.every(
      (candidate) =>
        candidate.outputId !== undefined && candidate.rawCoord === undefined
    )
  ) {
    return "effective_output";
  }

  return "semantic_candidate_set";
}

function notesForCandidate(
  candidateSet: SemanticTargetCandidateSet,
  candidate: SemanticTargetCandidate
): readonly string[] {
  return [
    `sourceKind: ${candidateSet.provenance.sourceKind}`,
    `sourceIds: ${candidateSet.provenance.sourceIds.join(", ") || "none"}`,
    `validation: ${candidateSet.validation.status}`,
    `represents: ${candidateSet.validation.represents}`,
    `provenance: ${candidateSet.provenance.description}`,
    ...candidateSet.notes.map((note) => `candidateSetNote: ${note}`),
    ...candidate.tags.map((tag) => `tag: ${tag}`),
    ...candidate.notes
  ];
}
