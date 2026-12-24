import {
  validateManualParamsResolverFixture,
  type ManualParamsResolverFixture,
  type SituationTier
} from "./manualParamsResolverFixtures";
import type {
  ManualSpecialResolverFixtureSmokeResult
} from "./manualSpecialResolverPipelineSmoke";
import type {
  ParamsEvidenceRef,
  SpecialFunctionOutcome
} from "./manualParamsResolverCandidateGenerator";
import type { SemanticTargetRealizationDiagnostic } from "./semanticTargetCandidateSets";

export type ManualSpecialResolverReportStatus = "ok" | "warning" | "error";

export type ManualSpecialResolverReport = {
  fixtureId: string;
  fixtureVersion: number;
  status: ManualSpecialResolverReportStatus;
  validation: {
    valid: boolean;
    diagnostics: readonly SemanticTargetRealizationDiagnostic[];
  };
  situations: readonly {
    situationId: string;
    label: string;
    tier: SituationTier;
    defaultVisible: boolean;
  }[];
  bundles: readonly {
    bundleId: string;
    label: string;
    situations: readonly string[];
  }[];
  resolvers: readonly {
    resolverId: string;
    label: string;
    situation: string;
    outcomeSummary: string;
    evidenceRefs: readonly string[];
    validationStatus: string;
    validationScope: string;
    generatedCandidateCount?: number;
  }[];
  evidence: readonly {
    evidenceId: string;
    kind: string;
    label: string;
  }[];
  limitations: readonly string[];
  diagnostics: readonly SemanticTargetRealizationDiagnostic[];
};

export function buildManualSpecialResolverReport(args: {
  fixture: ManualParamsResolverFixture;
  smokeResult?: ManualSpecialResolverFixtureSmokeResult;
}): ManualSpecialResolverReport {
  const validation =
    args.smokeResult?.validation ?? validateManualParamsResolverFixture(args.fixture);
  const diagnostics = [
    ...validation.diagnostics,
    ...(args.smokeResult?.diagnostics ?? [])
  ];
  const limitations = buildLimitations(args.fixture);

  return {
    fixtureId: args.fixture.fixtureId,
    fixtureVersion: args.fixture.fixtureVersion,
    status: reportStatus(validation.valid, diagnostics, limitations),
    validation: {
      valid: validation.valid,
      diagnostics: validation.diagnostics
    },
    situations: args.fixture.situations.map((situation) => ({
      situationId: situation.situationId,
      label: situation.label,
      tier: situation.tier,
      defaultVisible: situation.defaultVisible
    })),
    bundles: args.fixture.bundles.map((bundle) => ({
      bundleId: bundle.bundleId,
      label: bundle.label,
      situations: [...bundle.situations]
    })),
    resolvers: args.fixture.resolvers.map((resolver) => ({
      resolverId: resolver.resolverId,
      label: resolver.label,
      situation: resolver.situation,
      outcomeSummary: outcomeSummaryForResolver(resolver.rules),
      evidenceRefs: [...resolver.evidenceRefs],
      validationStatus: resolver.validation.status,
      validationScope: resolver.validation.scope,
      ...(args.smokeResult === undefined
        ? {}
        : {
            generatedCandidateCount:
              args.smokeResult.candidateSets.find(
                (candidateSet) =>
                  candidateSet.context.situation === resolver.situation
              )?.candidates.length ?? 0
          })
    })),
    evidence: args.fixture.evidence.map((evidence) => ({
      evidenceId: evidence.evidenceId,
      kind: evidence.evidence.kind,
      label: evidenceLabel(evidence.evidence)
    })),
    limitations,
    diagnostics
  };
}

function reportStatus(
  valid: boolean,
  diagnostics: readonly SemanticTargetRealizationDiagnostic[],
  limitations: readonly string[]
): ManualSpecialResolverReportStatus {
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

function buildLimitations(fixture: ManualParamsResolverFixture): readonly string[] {
  const fixtureNotes = fixture.notes.join(" ");
  const hasKnownOutput = fixtureNotes.includes("left_stick:09580");
  const hasUnresolvedRegion =
    fixtureNotes.includes("broader") && fixtureNotes.includes("unresolved");

  return [
    hasKnownOutput
      ? "Known output_id: left_stick:09580 only."
      : "Known SPECIAL output_id membership is not complete.",
    hasUnresolvedRegion
      ? "Broader overlap-region membership unresolved."
      : "Broader overlap-region membership has not been established by this report.",
    "Validation posture: validated_by_manual_test with scope = single_output_id.",
    "Fixture source is experimental app-local source data, not generated semantic truth."
  ];
}

function outcomeSummaryForResolver(
  rules: ManualParamsResolverFixture["resolvers"][number]["rules"]
): string {
  const finalRule = [...rules]
    .sort((left, right) => {
      if (left.priority !== right.priority) {
        return left.priority - right.priority;
      }
      return left.ruleId.localeCompare(right.ruleId);
    })
    .find((rule) => rule.represents === "final_outcome");

  if (finalRule === undefined) {
    return "Unresolved SPECIAL outcome";
  }

  return formatSpecialOutcome(finalRule.outcome);
}

function formatSpecialOutcome(outcome: SpecialFunctionOutcome): string {
  if (outcome.direction === "SIDE" && outcome.strength === "WEAK") {
    return "Weak Side-B";
  }

  if (outcome.direction === "SIDE" && outcome.strength === "STRONG") {
    return "Strong Side-B";
  }

  return `${titleCase(outcome.direction.toLowerCase())}-B`;
}

function evidenceLabel(evidence: ParamsEvidenceRef): string {
  switch (evidence.kind) {
    case "manual_in_game_test":
      return evidence.observedOutcome;
    case "workbook_cell_region":
      return evidence.label ?? `${evidence.workbookPath} / ${evidence.sheetName}`;
    case "compiled_fixture":
      return evidence.fixtureId;
    case "derived_formula":
      return evidence.description;
  }
}

function titleCase(value: string): string {
  return `${value.slice(0, 1).toUpperCase()}${value.slice(1)}`;
}
