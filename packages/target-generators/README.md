# @senscope/target-generators

This package converts dataset metrics, output IDs and resolver rules into candidate sets. [Public exports](src/index.ts) include fixture validation and structured traces. Application code maps the candidates to solver requests and formats the traces for display.

The TypeScript examples are independent. Each `declare const dataset` assumes an existing `IndexedDataset`. The ID `side-output` is a synthetic value used by the [resolver tests](src/manualParamsResolverCandidateGenerator.test.ts). For an executable query against the bundled maps, use the [CLI example](../../DEVELOPERS.md#run-a-first-check).

## Package Boundary

| Task | API | Implementation |
| --- | --- | --- |
| Filter scalar metrics | `generateScalarThresholdCandidateSet`, `scalarMetricMatchesPredicate` | [Scalar thresholds](src/scalarThresholdCandidateGenerator.ts) |
| Select IDs by list, coordinates, rectangle, metric or compound operation | `resolveOutputIdMembership` | [Membership resolution](src/outputIdMembershipResolver.ts) |
| Match SPECIAL outcomes | `generateManualParamsResolverCandidateSet`, `manualParamsRulePredicateMatches`, `specialOutcomeMatchesRequest` | [Manual parameter rules](src/manualParamsResolverCandidateGenerator.ts) |
| Validate fixtures and convert entries | `validateManualParamsResolverFixture`, `fixtureEntryToManualParamsResolver` | [Fixtures](src/manualParamsResolverFixtures.ts) |
| Trace rule and predicate evaluation | `explainManualParamsResolverOutputCore` | [Explanation core](src/manualParamsResolverExplanationCore.ts) |

These generators support `LEFT_STICK` only. Keep raw controller coordinates and effective in-game output IDs separate. Use the lookup tables, metrics and equivalence classes in `@senscope/dataset`. Recomputing values from raw X and Y can change boundary cases.

## App-Local Responsibilities

The web app owns the [manual SPECIAL seed data](../../apps/web/src/realization/manualSpecialResolverFixtureSeed.ts), scenario fixtures, smoke tests, report models, UI and [formatted explanations](../../apps/web/src/realization/manualParamsResolverExplainability.ts). Its adapters turn candidate sets into desired-function targets for `@senscope/realization-solvers`. Keep controller-specific matching, export and application diagnostics in those layers.

## Public API Overview

[The package entry point](src/index.ts) exports the functions above and their request, result and diagnostic types. Import them from `@senscope/target-generators`. Check [diagnostics](#diagnostics) before using candidates.

## Example: Scalar Threshold Candidates

```ts
import {
  generateScalarThresholdCandidateSet,
  type ScalarThresholdCandidateRequest
} from "@senscope/target-generators";
import type { IndexedDataset } from "@senscope/dataset";

declare const dataset: IndexedDataset;

const request: ScalarThresholdCandidateRequest = {
  requestId: "fast-walk",
  label: "Fast walk",
  inputSource: "LEFT_STICK",
  metricId: "horizontal_component_magnitude",
  predicate: { kind: "range", min: 50, includeMin: true },
  acceptableCapabilities: ["xy_multitilt"],
  tags: ["movement"]
};

const result = generateScalarThresholdCandidateSet(dataset, request);

for (const candidate of result.candidateSet?.candidates ?? []) {
  console.log(candidate.outputId);
}
```

The generator iterates dataset effective outputs, reads the requested scalar metric through `@senscope/dataset`, emits one `output_id` candidate per matching effective output, and reports diagnostics such as missing metrics or unsupported input sources.

## Example: Output-Id Membership

```ts
import {
  resolveOutputIdMembership,
  type OutputIdMembershipResolutionRequest
} from "@senscope/target-generators";
import type { IndexedDataset } from "@senscope/dataset";

declare const dataset: IndexedDataset;

const request: OutputIdMembershipResolutionRequest = {
  requestId: "special-membership",
  label: "SPECIAL membership",
  inputSource: "LEFT_STICK",
  source: {
    kind: "compound",
    op: "OR",
    sources: [
      { kind: "explicit_output_id_set", outputIds: ["left_stick:09580"] },
      {
        kind: "dataset_metric_predicate",
        metricId: "special_capped_l2_vector_magnitude",
        predicate: { kind: "range", min: 80, includeMin: true }
      }
    ]
  }
};

const membership = resolveOutputIdMembership(dataset, request);

console.log(membership.outputIds);
console.log(membership.diagnostics);
```

`resolveOutputIdMembership` is the generic package API. `resolveSpecialOutputIdMembership` exists only as a compatibility alias for older SPECIAL-oriented call sites.

## Example: Manual Params Resolver Candidates

```ts
import {
  generateManualParamsResolverCandidateSet,
  type ManualParamsFunctionResolver,
  type ManualParamsResolverCandidateRequest
} from "@senscope/target-generators";
import type { IndexedDataset } from "@senscope/dataset";

declare const dataset: IndexedDataset;

const resolver: ManualParamsFunctionResolver = {
  resolverId: "special-standing",
  label: "Standing special resolver",
  game: "SSBU",
  inputSource: "LEFT_STICK",
  situation: "standing",
  actionFamily: "SPECIAL",
  rules: [
    {
      ruleId: "side-rule",
      label: "Side-B rule",
      priority: 10,
      predicate: { kind: "output_id_set", outputIds: ["side-output"] },
      outcome: { family: "SPECIAL", direction: "SIDE", strength: "WEAK" },
      represents: "final_outcome",
      notes: []
    }
  ],
  evidence: [],
  validation: {
    status: "experimental",
    represents: "final_outcome",
    scope: "single_output_id",
    notes: []
  },
  notes: []
};

const request: ManualParamsResolverCandidateRequest = {
  requestId: "standing-side",
  label: "Standing weak Side-B",
  resolver,
  outcomeRequest: { family: "SPECIAL", direction: "SIDE", strength: "WEAK" },
  acceptableCapabilities: ["xy_multitilt"]
};

const generated = generateManualParamsResolverCandidateSet(dataset, request);

console.log(generated.candidateSet?.context.situation);
console.log(generated.candidateSet?.candidates.map((candidate) => candidate.outputId));
```

Manual params resolver candidates are resolver-derived candidate seeds. They are not generated semantic maps, compiler artifacts, app reports, or `SmashBoxDesiredFunctionTarget` objects.

## Example: Fixture Validation and Conversion

```ts
import {
  fixtureEntryToManualParamsResolver,
  validateManualParamsResolverFixture,
  type ManualParamsResolverFixture
} from "@senscope/target-generators";

const fixture: ManualParamsResolverFixture = {
  fixtureId: "manual-params-resolver-example",
  fixtureVersion: 1,
  label: "Manual params resolver example",
  description: "Small package-contract fixture example.",
  game: "SSBU",
  gameVersion: "13.0.1",
  inputSource: "LEFT_STICK",
  situations: [
    {
      situationId: "standing",
      label: "Standing",
      tier: "CORE",
      defaultVisible: true,
      applicableActionFamilies: ["SPECIAL"],
      notes: []
    }
  ],
  bundles: [],
  evidence: [],
  resolvers: [
    {
      resolverId: "special-standing",
      label: "Standing special resolver",
      situation: "standing",
      actionFamily: "SPECIAL",
      rules: [
        {
          ruleId: "side-rule",
          label: "Side-B rule",
          priority: 10,
          predicate: { kind: "output_id_set", outputIds: ["side-output"] },
          outcome: { family: "SPECIAL", direction: "SIDE", strength: "WEAK" },
          represents: "final_outcome",
          notes: []
        }
      ],
      evidenceRefs: [],
      validation: {
        status: "experimental",
        represents: "final_outcome",
        scope: "output_id_set",
        notes: []
      },
      notes: []
    }
  ],
  notes: []
};

const validation = validateManualParamsResolverFixture(fixture);
if (!validation.valid) throw new Error(JSON.stringify(validation.diagnostics));

const entry = fixture.resolvers[0];
if (!entry) throw new Error("Missing resolver entry");

const converted = fixtureEntryToManualParamsResolver({ fixture, entry });
if (converted.diagnostics.some(d => d.severity === "error")) {
  throw new Error(JSON.stringify(converted.diagnostics));
}
console.log(converted.resolver?.resolverId);
```

Fixture APIs describe and validate resolver source material. Concrete manual SPECIAL seed data remains app-local until evidence is mature enough for a separate source-data or dataset path.

## Example: Structured Explanation Core

```ts
import {
  explainManualParamsResolverOutputCore,
  type ManualParamsFunctionResolver
} from "@senscope/target-generators";
import type { IndexedDataset } from "@senscope/dataset";

declare const resolver: ManualParamsFunctionResolver;
declare const dataset: IndexedDataset;

const explanation = explainManualParamsResolverOutputCore({
  resolver,
  outputId: "side-output",
  dataset
});

if (explanation.reasonCode === "rule_matched") {
  console.log(explanation.matchedRule?.ruleId);
  console.log(explanation.resolvedOutcome);
}

for (const trace of explanation.ruleTraces) {
  console.log(trace.ruleId, trace.matched, trace.predicateTrace.reasonCode);
}
```

The explanation core returns machine-readable rule and predicate traces. It intentionally does not format user-facing prose.

## Diagnostics

[TargetGeneratorDiagnostic](src/semanticTargetCandidateSets.ts) contains `severity`, `code`, `message` and optional candidate identifiers. Check diagnostics after both validation and conversion. Conversion can return a resolver and report missing evidence in the same result.

```ts
import type { TargetGeneratorDiagnostic } from "@senscope/target-generators";

function hasErrors(diagnostics: readonly TargetGeneratorDiagnostic[]): boolean {
  return diagnostics.some(diagnostic => diagnostic.severity === "error");
}
```

`SemanticTargetRealizationDiagnostic` exported by this package is a compatibility alias for `TargetGeneratorDiagnostic`. It is intentionally narrower than the app-local `SemanticTargetRealizationDiagnostic` union, which also includes realization adapter, pipeline, scenario, smoke, and report diagnostics.

## Compatibility Aliases

- `resolveSpecialOutputIdMembership` aliases `resolveOutputIdMembership`.
- Package-level `SemanticTargetRealizationDiagnostic` aliases `TargetGeneratorDiagnostic`.

These aliases preserve existing import paths and terminology while the package stabilizes. New package-facing code should prefer the generic names when practical.

## Testing and Import-Boundary Guarantees

The [entry point tests](src/index.test.ts) exercise public exports. The [import boundary test](src/importBoundaries.test.ts) scans package source for references to app code, controller targets, realization solvers, export adapters, dataset compiler internals, generated data, source data, React, React DOM and Vite.

After `npm ci`, run these commands from the repository root.

```bash
npm run typecheck -w @senscope/target-generators
npm run test -w @senscope/target-generators
```

## Deferred Work and Non-Goals

Controller configuration, profile-wide optimization, automatic role binding and file generation are outside this package. Changes to compiled maps belong in the [dataset pipeline](../../docs/ENGINEERING.md#reproduce-a-dataset).
