import type {
  ManualParamsFunctionResolver,
  ManualParamsFunctionRule,
  ParamsDerivedValidation,
  ParamsEvidenceRef,
  SpecialFunctionOutcome
} from "./manualParamsResolverCandidateGenerator.js";
import type { TargetGeneratorDiagnostic } from "./semanticTargetCandidateSets.js";

export type ManualParamsResolverFixture = {
  fixtureId: string;
  fixtureVersion: number;
  label: string;
  description: string;
  game: "SSBU";
  gameVersion?: string;
  inputSource: "LEFT_STICK";
  situations: readonly SituationDefinition[];
  bundles: readonly SituationBundleDefinition[];
  resolvers: readonly ManualParamsResolverFixtureEntry[];
  evidence: readonly ManualParamsResolverFixtureEvidence[];
  notes: readonly string[];
};

export type SituationTier = "CORE" | "ADVANCED" | "NICHE" | "EXPERIMENTAL";

export type ActionFamily =
  | "SPECIAL"
  | "ATTACK"
  | "MOVEMENT"
  | "SHIELD"
  | "ITEM"
  | "OTHER";

export type SituationDefinition = {
  situationId: string;
  label: string;
  tier: SituationTier;
  defaultVisible: boolean;
  applicableActionFamilies: readonly ActionFamily[];
  description?: string;
  notes: readonly string[];
};

export type SituationBundleDefinition = {
  bundleId: string;
  label: string;
  tier: SituationTier;
  defaultVisible: boolean;
  situations: readonly string[];
  actionFamilies: readonly ActionFamily[];
  intendedUse: string;
  notes: readonly string[];
};

export type ManualParamsResolverFixtureEvidence = {
  evidenceId: string;
  evidence: ParamsEvidenceRef;
};

export type ManualParamsResolverFixtureEntry = {
  resolverId: string;
  label: string;
  situation: string;
  actionFamily: "SPECIAL";
  rules: readonly ManualParamsFunctionRule[];
  defaultOutcome?: SpecialFunctionOutcome | "NO_ACTION" | "UNRESOLVED";
  evidenceRefs: readonly string[];
  validation: ParamsDerivedValidation;
  notes: readonly string[];
};

export type ManualParamsResolverFixtureValidationResult = {
  valid: boolean;
  diagnostics: readonly TargetGeneratorDiagnostic[];
};

export type FixtureResolverConversionResult = {
  resolver?: ManualParamsFunctionResolver;
  diagnostics: readonly TargetGeneratorDiagnostic[];
};

export function validateManualParamsResolverFixture(
  fixture: ManualParamsResolverFixture
): ManualParamsResolverFixtureValidationResult {
  const diagnostics: TargetGeneratorDiagnostic[] = [];

  if (fixture.fixtureId.trim().length === 0) {
    diagnostics.push({
      severity: "error",
      code: "fixture_id_missing",
      message: "Manual params resolver fixture must include fixtureId."
    });
  }

  if (!Number.isInteger(fixture.fixtureVersion) || fixture.fixtureVersion <= 0) {
    diagnostics.push({
      severity: "error",
      code: "fixture_version_invalid",
      message: `Manual params resolver fixture ${fixture.fixtureId} must use a positive integer fixtureVersion.`
    });
  }

  if ((fixture.inputSource as string) !== "LEFT_STICK") {
    diagnostics.push({
      severity: "error",
      code: "unsupported_input_source",
      message: `Manual params resolver fixture ${fixture.fixtureId} uses unsupported inputSource ${fixture.inputSource}.`
    });
  }

  const situationIds = collectDuplicateDiagnostics(
    fixture.situations,
    (situation) => situation.situationId,
    "duplicate_situation_id",
    (situationId) =>
      `Manual params resolver fixture ${fixture.fixtureId} defines duplicate situationId ${situationId}.`,
    diagnostics
  );

  collectDuplicateDiagnostics(
    fixture.bundles,
    (bundle) => bundle.bundleId,
    "duplicate_bundle_id",
    (bundleId) =>
      `Manual params resolver fixture ${fixture.fixtureId} defines duplicate bundleId ${bundleId}.`,
    diagnostics
  );

  for (const bundle of fixture.bundles) {
    for (const situation of bundle.situations) {
      if (!situationIds.has(situation)) {
        diagnostics.push({
          severity: "error",
          code: "bundle_missing_situation",
          message: `Bundle ${bundle.bundleId} references missing situation ${situation}.`
        });
      }
    }
  }

  collectDuplicateDiagnostics(
    fixture.resolvers,
    (resolver) => resolver.resolverId,
    "duplicate_resolver_id",
    (resolverId) =>
      `Manual params resolver fixture ${fixture.fixtureId} defines duplicate resolverId ${resolverId}.`,
    diagnostics
  );

  const evidenceIds = collectDuplicateDiagnostics(
    fixture.evidence,
    (evidence) => evidence.evidenceId,
    "duplicate_evidence_id",
    (evidenceId) =>
      `Manual params resolver fixture ${fixture.fixtureId} defines duplicate evidenceId ${evidenceId}.`,
    diagnostics
  );

  for (const entry of fixture.resolvers) {
    validateFixtureEntry(entry, situationIds, evidenceIds, diagnostics);
  }

  const referencedEvidenceCount = fixture.resolvers.reduce(
    (count, entry) => count + entry.evidenceRefs.length,
    0
  );
  if (referencedEvidenceCount > 0 && fixture.evidence.length === 0) {
    diagnostics.push({
      severity: "error",
      code: "missing_evidence_ref",
      message: `Manual params resolver fixture ${fixture.fixtureId} references evidence but defines no fixture evidence.`
    });
  }

  return {
    valid: !diagnostics.some((diagnostic) => diagnostic.severity === "error"),
    diagnostics
  };
}

export function fixtureEntryToManualParamsResolver(args: {
  fixture: ManualParamsResolverFixture;
  entry: ManualParamsResolverFixtureEntry;
}): FixtureResolverConversionResult {
  const diagnostics: TargetGeneratorDiagnostic[] = [];
  const evidenceById = new Map(
    args.fixture.evidence.map((evidence) => [evidence.evidenceId, evidence.evidence])
  );
  const evidence: ParamsEvidenceRef[] = [];

  for (const evidenceRef of args.entry.evidenceRefs) {
    const resolvedEvidence = evidenceById.get(evidenceRef);
    if (resolvedEvidence === undefined) {
      diagnostics.push({
        severity: "error",
        code: "missing_evidence_ref",
        message: `Resolver ${args.entry.resolverId} references missing evidence ${evidenceRef}.`
      });
      continue;
    }
    evidence.push(resolvedEvidence);
  }

  return {
    resolver: {
      resolverId: args.entry.resolverId,
      label: args.entry.label,
      game: args.fixture.game,
      ...(args.fixture.gameVersion === undefined
        ? {}
        : { gameVersion: args.fixture.gameVersion }),
      inputSource: args.fixture.inputSource,
      situation: args.entry.situation,
      actionFamily: args.entry.actionFamily,
      rules: [...args.entry.rules],
      ...(args.entry.defaultOutcome === undefined
        ? {}
        : { defaultOutcome: args.entry.defaultOutcome }),
      evidence,
      validation: args.entry.validation,
      notes: [...args.fixture.notes, ...args.entry.notes]
    },
    diagnostics
  };
}

function validateFixtureEntry(
  entry: ManualParamsResolverFixtureEntry,
  situationIds: ReadonlySet<string>,
  evidenceIds: ReadonlySet<string>,
  diagnostics: TargetGeneratorDiagnostic[]
): void {
  if (!situationIds.has(entry.situation)) {
    diagnostics.push({
      severity: "error",
      code: "resolver_missing_situation",
      message: `Resolver ${entry.resolverId} references missing situation ${entry.situation}.`
    });
  }

  if ((entry.actionFamily as string) !== "SPECIAL") {
    diagnostics.push({
      severity: "error",
      code: "unsupported_action_family",
      message: `Resolver ${entry.resolverId} uses unsupported actionFamily ${entry.actionFamily}.`
    });
  }

  if (entry.rules.length === 0) {
    diagnostics.push({
      severity: "error",
      code: "resolver_without_rules",
      message: `Resolver ${entry.resolverId} must include at least one rule.`
    });
  }

  collectDuplicateDiagnostics(
    entry.rules,
    (rule) => rule.ruleId,
    "duplicate_rule_id",
    (ruleId) => `Resolver ${entry.resolverId} defines duplicate ruleId ${ruleId}.`,
    diagnostics
  );

  collectDuplicatePriorities(entry, diagnostics);

  for (const evidenceRef of entry.evidenceRefs) {
    if (!evidenceIds.has(evidenceRef)) {
      diagnostics.push({
        severity: "error",
        code: "missing_evidence_ref",
        message: `Resolver ${entry.resolverId} references missing evidence ${evidenceRef}.`
      });
    }
  }

  const validation = entry.validation as ParamsDerivedValidation | undefined;
  if (
    validation === undefined ||
    validation.status === undefined ||
    validation.represents === undefined
  ) {
    diagnostics.push({
      severity: "error",
      code: "missing_validation",
      message: `Resolver ${entry.resolverId} must include validation status and represents metadata.`
    });
  }

  for (const rule of entry.rules) {
    if (storedOutcomeUsesAny(rule.outcome)) {
      diagnostics.push({
        severity: "error",
        code: "stored_outcome_any_not_allowed",
        message: `Resolver ${entry.resolverId} rule ${rule.ruleId} stores ANY in an outcome; ANY is request-side only.`
      });
    }
  }

  if (
    entry.defaultOutcome !== undefined &&
    entry.defaultOutcome !== "NO_ACTION" &&
    entry.defaultOutcome !== "UNRESOLVED" &&
    storedOutcomeUsesAny(entry.defaultOutcome)
  ) {
    diagnostics.push({
      severity: "error",
      code: "stored_outcome_any_not_allowed",
      message: `Resolver ${entry.resolverId} stores ANY in defaultOutcome; ANY is request-side only.`
    });
  }
}

function collectDuplicateDiagnostics<T>(
  values: readonly T[],
  getId: (value: T) => string,
  code: TargetGeneratorDiagnostic["code"],
  message: (id: string) => string,
  diagnostics: TargetGeneratorDiagnostic[]
): ReadonlySet<string> {
  const ids = new Set<string>();
  const duplicateIds = new Set<string>();

  for (const value of values) {
    const id = getId(value);
    if (ids.has(id)) {
      duplicateIds.add(id);
    }
    ids.add(id);
  }

  for (const duplicateId of duplicateIds) {
    diagnostics.push({
      severity: "error",
      code,
      message: message(duplicateId)
    });
  }

  return ids;
}

function collectDuplicatePriorities(
  entry: ManualParamsResolverFixtureEntry,
  diagnostics: TargetGeneratorDiagnostic[]
): void {
  const counts = new Map<number, number>();
  for (const rule of entry.rules) {
    counts.set(rule.priority, (counts.get(rule.priority) ?? 0) + 1);
  }

  for (const [priority, count] of counts.entries()) {
    if (count <= 1) {
      continue;
    }
    diagnostics.push({
      severity: "warning",
      code: "duplicate_rule_priority",
      message: `Resolver ${entry.resolverId} has duplicate priority ${priority}; runtime evaluation will use ruleId as deterministic tie-break.`
    });
  }
}

function storedOutcomeUsesAny(outcome: SpecialFunctionOutcome): boolean {
  return (outcome as { strength?: string }).strength === "ANY";
}
