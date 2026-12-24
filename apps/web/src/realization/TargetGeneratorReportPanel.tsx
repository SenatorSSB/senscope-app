import {useState} from "react";
import {ChoiceIndex} from "../workspaces/InspectionViews";
import type { ReactElement, ReactNode } from "react";
import type { TargetGeneratorDevReport } from "./targetGeneratorReport";

export function TargetGeneratorReportPanel({
  manualResolver,
  onSelectedScenarioIdChange,
  onSelectedScalarPresetIdChange,
  report
}: {
  manualResolver?: ReactNode;
  onSelectedScenarioIdChange?: (scenarioId: string) => void;
  onSelectedScalarPresetIdChange?: (presetId: string) => void;
  report: TargetGeneratorDevReport;
}): ReactElement {
  const [topic,setTopic] = useState("query");
  return (
    <section
      className="target-generator-report-panel manual-special-report-panel"
      aria-label="Target-generator dev/pro report"
    >
      <div className="manual-special-report-heading">
        <div>
          <p className="section-label">Target generation / dev-pro</p>
          <h2>Experimental target-generator report</h2>
        </div>
        <span className={`status-badge ${statusClass(report.status)}`}>
          {statusLabel(report.status)}
        </span>
      </div>

      <div className="manual-special-disclaimer">
        <p>Experimental dev/pro workflow.</p>
        <p>Package-owned generation, app-local report and presentation.</p>
        <p>Manual SPECIAL seed is not canonical generated semantic truth.</p>
        <p>No realization-solvers execution in this panel.</p>
      </div>

      <dl className="manual-special-summary">
        <div>
          <dt>Dataset</dt>
          <dd>{report.dataset.datasetId}</dd>
        </div>
        <div>
          <dt>Input source</dt>
          <dd>{report.dataset.inputSource}</dd>
        </div>
        <div>
          <dt>Validation</dt>
          <dd>{report.fixture.valid ? "Valid" : "Invalid"}</dd>
        </div>
      </dl>

      <div className="inspection-labels inspection-report">
      <div className="manual-special-section">
        <h3>Scenario selector</h3>
        <label>
          <span>Target-generator scenario</span>
          <select
            aria-label="Target-generator scenario"
            value={report.selectedScenarioId}
            onChange={(event) => onSelectedScenarioIdChange?.(event.target.value)}
          >
            {report.scenarioPresets.map((preset) => (
              <option key={preset.presetId} value={preset.presetId}>
                {preset.diagnosticControl
                  ? `${preset.label} (diagnostic control)`
                  : preset.label}
              </option>
            ))}
          </select>
        </label>
        <ul className="manual-special-list">
          {report.scenarioPresets
            .filter((preset) => preset.presetId === report.selectedScenarioId)
            .map((preset) => (
              <li key={preset.presetId}>
                <strong>{preset.label}</strong>
                <span>{preset.situation}: {preset.requestSummary}</span>
                <span>source scenario: {preset.sourceScenarioId}</span>
                {preset.sourceFixtureResolver === undefined ? null : (
                  <span>source resolver: {preset.sourceFixtureResolver}</span>
                )}
                <span>
                  realization handoff:{" "}
                  {preset.realizationHandoffAllowed ? "allowed" : "blocked"}
                </span>
                {preset.diagnosticControl ? (
                  <span>Diagnostic control; expect no generated candidate.</span>
                ) : null}
              </li>
            ))}
        </ul>
      </div>

      <SelectedScalarPresetCandidateSummary
        report={report}
        {...(onSelectedScalarPresetIdChange === undefined
          ? {}
          : { onSelectedScalarPresetIdChange })}
      />

      </div>
      <h3>Report sections</h3>
      <ChoiceIndex label="Report sections" value={topic} select={setTopic} items={[
        {id:"query",name:"Selected query"},
        {id:"presets",name:"Preset library"},
        {id:"smash",name:"No-smash"},
        {id:"strong",name:"No-strong-input"},
        {id:"ranking",name:"Horizontal ranking"},
        {id:"setup",name:"Fixture and realization"},
        ...(manualResolver ? [{id:"manual",name:"Manual SPECIAL resolver"}] : []),
        {id:"Membership",name:"Membership",hint:String(report.membershipSummaries.length)+" entries"},
        {id:"Standing grounded movement memberships",name:"Standing grounded movement memberships",hint:String(report.movementOutcomeMembershipSummaries.length)+" entries"},
        {id:"Compound movement preset summaries",name:"Compound movement preset summaries",hint:String(report.movementCompoundPresetSummaries.length)+" entries"},
        {id:"Candidate sets",name:"Candidate sets",hint:String(report.candidateSetSummaries.length)+" entries"},
        {id:"Explanations",name:"Explanations",hint:String(report.explanationSummaries.length)+" entries"},
        {id:"Scalar examples",name:"Scalar examples",hint:String(report.scalarExamples.length)+" entries"},
        {id:"Diagnostics",name:"Diagnostics",hint:String(report.diagnosticGroups.length)+" entries"},
        {id:"Limitations",name:"Limitations",hint:String(report.limitations.length)+" entries"},
      ]}/>
      <div className="inspection-report" hidden={topic !== "query"}><RequirementQuerySummarySection report={report} /></div>
      <div className="inspection-report" hidden={topic !== "smash"}><NoSmashSummarySection report={report} /></div>
      <div className="inspection-report" hidden={topic !== "strong"}><NoStrongInputSummarySection report={report} /></div>
      <div className="inspection-report" hidden={topic !== "ranking"}><NoStrongInputRankingSection report={report} /></div>
      {manualResolver && <div className="inspection-report" hidden={topic !== "manual"}>{manualResolver}</div>}
      <ReportListSection active={topic === "Membership"}
        emptyLabel="No membership summaries."
        items={report.membershipSummaries}
        title="Membership"
        renderItem={(membership) => (
          <li key={membership.membershipId}>
            <strong>{membership.label}</strong>
            <span>{membership.outputIdCount} output_id(s)</span>
            <span>source: {membership.sourceKind}</span>
            <span>
              authority: {membership.authority.authorityKind}; validation:{" "}
              {membership.authority.validationStatus}; source authority:{" "}
              {membership.authority.sourceAuthority}
            </span>
            <span>Manual-only evidence is not authoritative semantic truth.</span>
            <span>{formatSampleOutputIds(membership.sampleOutputIds)}</span>
          </li>
        )}
      />

      <ReportListSection active={topic === "Standing grounded movement memberships"}
        emptyLabel="No promoted standing grounded movement memberships."
        items={report.movementOutcomeMembershipSummaries}
        title="Standing grounded movement memberships"
        renderItem={(summary) => (
          <li key={summary.registryId}>
            <strong>{summary.requirementLabel}</strong>
            <span>registry_id: {summary.registryId}</span>
            <span>source_id: {summary.sourceId}</span>
            <span>source kind: {summary.sourceKind}</span>
            <span>map variant: {summary.mapVariantId} ({summary.mapVariantLabel})</span>
            <span>scope: {summary.scope}</span>
            <span>total outcome memberships: {summary.totalMembershipCount}</span>
            <span>
              outcomes:{" "}
              {summary.outcomeMemberships.length === 0
                ? "none"
                : summary.outcomeMemberships
                    .map(
                      (membership) =>
                        `${membership.sourceOutcomeLabel} (${membership.outputIdCount} output_id / ${membership.matchedRawCoordCount} raw)`
                    )
                    .join(", ")}
            </span>
            <span>
              sample raw coords:{" "}
              {summary.outcomeMemberships
                .flatMap((membership) =>
                  membership.sampleMatchedRawCoords.map(
                    (rawCoord) =>
                      `${membership.sourceOutcomeLabel} (${rawCoord.raw_x}, ${rawCoord.raw_y})`
                  )
                )
                .slice(0, 6)
                .join(", ") || "none"}
            </span>
            <span>{summary.rawMappingBasisNote}</span>
            <span>{summary.note}</span>
          </li>
        )}
      />

      <ReportListSection active={topic === "Compound movement preset summaries"}
        emptyLabel="No compound movement preset summaries."
        items={report.movementCompoundPresetSummaries}
        title="Compound movement preset summaries"
        renderItem={(summary) => (
          <li key={summary.presetId}>
            <strong>{summary.label}</strong>
            <span>preset_id: {summary.presetId}</span>
            <span>child requirement count: {summary.childRequirementCount}</span>
            <span>
              child requirements:{" "}
              {summary.childRequirements
                .map(
                  (requirement) =>
                    `${requirement.label} [${requirement.registryId} / ${requirement.sourceOutcomeLabel} / ${requirement.operator}]`
                )
                .join(" | ")}
            </span>
            <span>intersection output_id count: {summary.intersectionOutputIdCount}</span>
            <span>union output_id count: {summary.unionOutputIdCount}</span>
            <span>
              sample intersection output_id:{" "}
              {summary.sampleIntersectionOutputIds.join(", ") || "none"}
            </span>
            <span>
              sample union output_id: {summary.sampleUnionOutputIds.join(", ") || "none"}
            </span>
            <span>raw intersection matched count: {summary.rawIntersectionMatchedCount}</span>
            <span>
              sample raw coords:{" "}
              {summary.sampleIntersectionRawCoords
                .map((rawCoord) => `(${rawCoord.raw_x}, ${rawCoord.raw_y})`)
                .join(", ") || "none"}
            </span>
            <span>
              diagnostics: {summary.diagnostics.length === 0
                ? "none"
                : summary.diagnostics.join(", ")}
            </span>
            {summary.limitations.map((limitation) => (
              <span key={`${summary.presetId}:${limitation}`}>{limitation}</span>
            ))}
          </li>
        )}
      />

      <ReportListSection active={topic === "Candidate sets"}
        emptyLabel="No candidate-set summaries."
        items={report.candidateSetSummaries}
        title="Candidate sets"
        renderItem={(candidateSet) => (
          <li key={candidateSet.scenarioId}>
            <strong>{candidateSet.label}</strong>
            <span>
              {candidateSet.situation}: {candidateSet.requestSummary}
            </span>
            <span>{candidateSet.candidateCount} candidate(s)</span>
            {candidateSet.validationStatus === undefined ? null : (
              <span>
                {candidateSet.validationStatus} /{" "}
                {candidateSet.validationRepresents ?? "unknown"}
              </span>
            )}
            <span>{formatSampleOutputIds(candidateSet.sampleOutputIds)}</span>
          </li>
        )}
      />

      <div className="inspection-report" hidden={topic !== "setup"}>
      <div className="manual-special-section">
        <h3>Fixture</h3>
        <ul className="manual-special-list">
          <li>
            <strong>{report.fixture.fixtureId}</strong>
            <span>Version {report.fixture.fixtureVersion}</span>
            <span>{report.fixture.situationCount} situation(s)</span>
            <span>{report.fixture.resolverCount} resolver(s)</span>
            <span>{report.fixture.evidenceCount} evidence ref(s)</span>
          </li>
          <li>
            <strong>Resolver conversion</strong>
            <span>{report.resolverConversion.convertedCount} converted</span>
            <span>{report.resolverConversion.failedCount} failed</span>
          </li>
        </ul>
      </div>

      <div className="manual-special-section">
        <h3>Realization workflow</h3>
        <ul className="manual-special-list">
          <li>
            <strong>{report.realizationWorkflow.selectedScenarioId}</strong>
            {report.realizationWorkflow.candidateSetId === undefined ? null : (
              <span>candidate set: {report.realizationWorkflow.candidateSetId}</span>
            )}
            <span>{report.realizationWorkflow.candidateCount} candidate(s)</span>
            <span>
              {report.realizationWorkflow.adaptedTargetCount} adapted target(s)
            </span>
            <span>
              realization config:{" "}
              {report.realizationWorkflow.realizationConfigProvided
                ? "provided"
                : "not provided"}
            </span>
            <span>
              bridge: {report.realizationWorkflow.bridgeRan ? "ran" : "not run"}
            </span>
            <span>
              {formatSampleOutputIds(report.realizationWorkflow.sampleOutputIds)}
            </span>
            {report.realizationWorkflow.diagnosticGroups.map((group) => (
              <span key={`${group.source}:${group.severity}:${group.code}`}>
                {group.source} {group.severity}: {group.code} ({group.count})
              </span>
            ))}
          </li>
        </ul>
      </div>

      </div>
      <ReportListSection active={topic === "Explanations"}
        emptyLabel="No explanation summaries."
        items={report.explanationSummaries}
        title="Explanations"
        renderItem={(explanation) => (
          <li key={`${explanation.resolverId}:${explanation.outputId}`}>
            <strong>{explanation.situation}</strong>
            <span>
              {explanation.outputId}: {explanation.outcomeSummary}
            </span>
            {explanation.matchedRuleId === undefined ? null : (
              <span>rule: {explanation.matchedRuleId}</span>
            )}
            {explanation.predicateSummary === undefined ? null : (
              <span>{explanation.predicateSummary}</span>
            )}
            <span>
              {explanation.validationStatus} / scope{" "}
              {explanation.validationScope}
            </span>
          </li>
        )}
      />

      <ReportListSection active={topic === "Scalar examples"}
        emptyLabel="No scalar diagnostic examples."
        items={report.scalarExamples}
        title="Scalar examples"
        renderItem={(example) => (
          <li key={example.exampleId}>
            <strong>{example.label}</strong>
            <span>{example.metricId}</span>
            <span>{example.candidateCount} candidate(s)</span>
            <span>{example.matchedOutputs} matched output(s)</span>
            <span>{formatSampleOutputIds(example.sampleOutputIds)}</span>
          </li>
        )}
      />

      <ReportListSection active={topic === "Diagnostics"}
        emptyLabel="No diagnostics."
        items={report.diagnosticGroups}
        title="Diagnostics"
        renderItem={(group) => (
          <li key={`${group.severity}:${group.code}`}>
            <strong>{group.severity}</strong>
            <span>
              {group.code}: {group.count}
            </span>
          </li>
        )}
      />

      <ReportListSection active={topic === "Limitations"}
        emptyLabel="No limitations."
        items={report.limitations}
        title="Limitations"
        renderItem={(limitation) => (
          <li key={limitation}>
            <span>{limitation}</span>
          </li>
        )}
      />
      <div className="inspection-report" hidden={topic !== "presets"}><ScalarPresetSections report={report} /></div>
    </section>
  );
}

function RequirementQuerySummarySection({
  report
}: {
  report: TargetGeneratorDevReport;
}): ReactElement {
  const summary =
    report.selectedScalarPresetCandidateSummary.requirementQuerySummary;

  return (
    <div
      className="manual-special-section"
      aria-label="Requirement query summary"
    >
      <h3>Requirement query summary</h3>
      <p>
        Requirement-query authority is reported per seed/predicate/objective; no
        gameplay interpretation is implied beyond each authority classification.
      </p>
      <ul className="manual-special-list">
        <li>
          <strong>{summary.label}</strong>
          <span>query: {summary.queryId}</span>
          <span>
            seed: {summary.candidateSeedLabel} ({summary.candidateSeedKind})
          </span>
          <span>
            seed authority: {summary.candidateSeedAuthority.authorityKind}; validation:{" "}
            {summary.candidateSeedAuthority.validationStatus}; source authority:{" "}
            {summary.candidateSeedAuthority.sourceAuthority}
          </span>
          <span>{summary.candidateCount} seeded output_id(s)</span>
          <span>{summary.includedCandidateCount} included output_id(s)</span>
          <span>{summary.excludedCandidateCount} excluded output_id(s)</span>
          <span>{summary.rankedCandidateCount} ranked output_id(s)</span>
          <span>
            includes:{" "}
            {summary.includePredicates.length === 0
              ? "none"
              : summary.includePredicates.join(", ")}
          </span>
          {summary.includePredicateAuthorities.length === 0 ? null : (
            <span>
              include authority:{" "}
              {summary.includePredicateAuthorities
                .map(
                  (authority) =>
                    `${authority.label} [${authority.authorityKind}; ${authority.validationStatus}; ${authority.sourceAuthority}]`
                )
                .join(" | ")}
            </span>
          )}
          {summary.includePredicateAuthorityLabels.length === 0 ? null : (
            <span>
              include authority detail:{" "}
              {summary.includePredicateAuthorityLabels.join(" | ")}
            </span>
          )}
          <span>
            excludes:{" "}
            {summary.excludePredicates.length === 0
              ? "none"
              : summary.excludePredicates.join(", ")}
          </span>
          {summary.excludePredicateAuthorities.length === 0 ? null : (
            <span>
              exclude authority:{" "}
              {summary.excludePredicateAuthorities
                .map(
                  (authority) =>
                    `${authority.label} [${authority.authorityKind}; ${authority.validationStatus}; ${authority.sourceAuthority}]`
                )
                .join(" | ")}
            </span>
          )}
          {summary.excludePredicateAuthorityLabels.length === 0 ? null : (
            <span>
              exclude authority detail:{" "}
              {summary.excludePredicateAuthorityLabels.join(" | ")}
            </span>
          )}
          <span>
            objectives:{" "}
            {summary.objectives.length === 0
              ? "none"
              : summary.objectives.join(", ")}
          </span>
          {summary.objectiveAuthorities.length === 0 ? null : (
            <span>
              objective authority: {summary.objectiveAuthorityLabels.join(" | ")}
            </span>
          )}
          {summary.objectiveAuthorities.length === 0 ? null : (
            <span>
              objective authority tiers:{" "}
              {summary.objectiveAuthorities
                .map(
                  (authority) =>
                    `${authority.label} [${authority.authorityKind}; ${authority.validationStatus}; ${authority.sourceAuthority}]`
                )
                .join(" | ")}
            </span>
          )}
          <span>
            ranked {formatSampleOutputIds(summary.sampleRankedOutputIds)}
          </span>
          {summary.diagnostics.length === 0 ? (
            <span>requirement diagnostics: none</span>
          ) : (
            summary.diagnostics.map((diagnostic) => (
              <span key={`${diagnostic.severity}:${diagnostic.code}`}>
                {diagnostic.severity}: {diagnostic.code}
              </span>
            ))
          )}
          {summary.limitations.map((limitation) => (
            <span key={limitation}>{limitation}</span>
          ))}
        </li>
      </ul>
    </div>
  );
}

function NoStrongInputRankingSection({
  report
}: {
  report: TargetGeneratorDevReport;
}): ReactElement {
  const summary = report.noStrongInputRankingSummary;

  return (
    <div
      className="manual-special-section"
      aria-label="Strongest horizontal within no-strong-input envelope"
    >
      <h3>Strongest horizontal within envelope</h3>
      <p>
        Scalar ranking inside a conservative no-strong-input envelope, not a
        final gameplay outcome.
      </p>
      <ul className="manual-special-list">
        <li>
          <strong>{summary.label}</strong>
          <span>metric: {summary.metricId}</span>
          <span>
            bounds x [{summary.bounds.minEffectiveX}, {summary.bounds.maxEffectiveX}],
            y [{summary.bounds.minEffectiveY}, {summary.bounds.maxEffectiveY}]
          </span>
          <span>{summary.rankedOutputCount} ranked output_id(s)</span>
          {summary.topRankedOutputs.length === 0 ? (
            <span>top ranked output_id: none</span>
          ) : (
            summary.topRankedOutputs.map((output) => (
              <span key={output.outputId}>
                {output.outputId}: {output.metricValue}
              </span>
            ))
          )}
          {summary.limitations.map((limitation) => (
            <span key={limitation}>{limitation}</span>
          ))}
        </li>
      </ul>
    </div>
  );
}

function NoSmashSummarySection({
  report
}: {
  report: TargetGeneratorDevReport;
}): ReactElement {
  const summary =
    report.selectedScalarPresetCandidateSummary.noSmashRequirementQuerySummary;

  return (
    <div
      className="manual-special-section"
      aria-label="No-smash smash outcome exclusion"
    >
      <h3>No-smash validated semantic exclusion</h3>
      <p>
        No-smash here is a validated rule-compiled semantic exclusion lookup for
        standing neutral grounded attack.
      </p>
      <p>
        This is separate from no-strong-input, which is a conservative
        threshold envelope.
      </p>
      <p>
        Scope caveat: this no-smash provenance applies only to Grounded Attacks
        / Standing / 5 - Neutral / LEFT_STICK.
      </p>
      <p>
        This no-smash constraint does not generalize to all contexts, states, or
        controllers.
      </p>
      <p>
        Excluded smash outcomes (user-facing): F-Smash, Up-angled F-Smash,
        Down-angled F-Smash, Up-Smash, Down-Smash.
      </p>
      <ul className="manual-special-list">
        <li>
          <strong>{summary.label}</strong>
          <span>
            authority: {summary.authority.authorityKind}; validation:{" "}
            {summary.authority.validationStatus}; source authority:{" "}
            {summary.authority.sourceAuthority}
          </span>
          <span>source: {summary.sourceId}</span>
          <span>
            map variant: {summary.mapVariantId} ({summary.mapVariantLabel})
          </span>
          <span>context: {summary.context}</span>
          <span>source labels: {summary.sourceLabels.join(", ")}</span>
          <span>user-facing labels: {summary.userFacingLabels.join(", ")}</span>
          <span>
            excluded smash outcomes: {summary.excludedSmashOutputIdCount} output_id(s)
          </span>
          <span>
            candidates before/after exclusion: {summary.candidateCountBeforeExclusion}/
            {summary.candidateCountAfterExclusion}
          </span>
          <span>
            excluded {formatSampleOutputIds(summary.sampleExcludedSmashOutputIds)}
          </span>
          <span>kept {formatSampleOutputIds(summary.sampleKeptOutputIds)}</span>
          <span>
            removed {formatSampleOutputIds(summary.sampleRemovedOutputIds)}
          </span>
          <span>
            validation: {summary.validationStatus}; source:{" "}
            {summary.provenanceSourceKind}; strategy: {summary.provenanceStrategy}
          </span>
          <span>
            source authority: {summary.lookupMetadata.semanticSourceAuthority};
            source labels: {summary.lookupMetadata.sourceLabelAuthority};
            extraction: {summary.lookupMetadata.lookupExtractionStrategy};
            rule-compiled: {summary.lookupMetadata.ruleCompiledStatus}
          </span>
          <span>
            source workbook/sheet/variant: {summary.lookupMetadata.sourceWorkbook} /{" "}
            {summary.lookupMetadata.sourceSheet} /{" "}
            {summary.lookupMetadata.sourceVariant}
          </span>
          <span>fixture path: {summary.lookupMetadata.fixturePath}</span>
          <span>
            deterministic_by_output_id:{" "}
            {formatLookupMetadataValue(summary.lookupMetadata.deterministicByOutputId)};
            raw_override_count:{" "}
            {formatLookupMetadataValue(summary.lookupMetadata.rawOverrideCount)}
          </span>
          <span>
            validation: {summary.lookupMetadata.validationStatus}; fixture role:{" "}
            {summary.lookupMetadata.validationFixtureRole}; validation fixture path:{" "}
            {summary.lookupMetadata.validationFixturePath}
          </span>
          <span>
            validation counts - inspected:{" "}
            {formatLookupMetadataValue(
              summary.lookupMetadata.validationCounts.inspectedOutputIdCount
            )}
            , matched:{" "}
            {formatLookupMetadataValue(
              summary.lookupMetadata.validationCounts.matchedOutputIdCount
            )}
            , mismatched:{" "}
            {formatLookupMetadataValue(
              summary.lookupMetadata.validationCounts.mismatchedOutputIdCount
            )}
            , deterministic_by_output_id:{" "}
            {formatLookupMetadataValue(
              summary.lookupMetadata.validationCounts.deterministicByOutputId
            )}
            , raw_override_count:{" "}
            {formatLookupMetadataValue(
              summary.lookupMetadata.validationCounts.rawOverrideCount
            )}
          </span>
          {summary.lookupMetadata.rawOverrideSummary === "unknown" ? null : (
            <span>
              raw center override preserved: raw (
              {summary.lookupMetadata.rawOverrideSummary.rawCenterOverride.rawX},
              {summary.lookupMetadata.rawOverrideSummary.rawCenterOverride.rawY})
              {" -> "}effective (
              {summary.lookupMetadata.rawOverrideSummary.rawCenterOverride.effectiveX},
              {summary.lookupMetadata.rawOverrideSummary.rawCenterOverride.effectiveY}),
              {summary.lookupMetadata.rawOverrideSummary.rawCenterOverride.overrideSourceLabel}{" "}
              override over{" "}
              {
                summary.lookupMetadata.rawOverrideSummary.rawCenterOverride
                  .outputEquivalenceMajoritySourceLabel
              }{" "}
              majority.
            </span>
          )}
          {summary.provenanceNotes.map((note) => (
            <span key={note}>{note}</span>
          ))}
          <span>{buildNoSmashSourceAuthorityCaveat(summary.lookupMetadata)}</span>
          <span>query: {summary.requirementQuerySummary.queryId}</span>
          <span>
            excludes:{" "}
            {summary.requirementQuerySummary.excludePredicates.length === 0
              ? "none"
              : summary.requirementQuerySummary.excludePredicates.join(", ")}
          </span>
          {summary.requirementQuerySummary.excludePredicateAuthorities.length ===
          0 ? null : (
            <span>
              exclude authority:{" "}
              {summary.requirementQuerySummary.excludePredicateAuthorities
                .map(
                  (authority) =>
                    `${authority.label} [${authority.authorityKind}; ${authority.validationStatus}; ${authority.sourceAuthority}]`
                )
                .join(" | ")}
            </span>
          )}
          {summary.requirementQuerySummary.excludePredicateAuthorityLabels.length ===
          0 ? null : (
            <span>
              exclude authority detail:{" "}
              {summary.requirementQuerySummary.excludePredicateAuthorityLabels.join(
                " | "
              )}
            </span>
          )}
          {summary.diagnostics.length === 0 ? (
            <span>no-smash diagnostics: none</span>
          ) : (
            summary.diagnostics.map((diagnostic) => (
              <span key={`${diagnostic.severity}:${diagnostic.code}`}>
                {diagnostic.severity}: {diagnostic.code}
              </span>
            ))
          )}
          {summary.limitations.map((limitation) => (
            <span key={limitation}>{limitation}</span>
          ))}
        </li>
      </ul>
    </div>
  );
}

function NoStrongInputSummarySection({
  report
}: {
  report: TargetGeneratorDevReport;
}): ReactElement {
  const summary = report.noStrongInputSummary;

  return (
    <div
      className="manual-special-section"
      aria-label="Conservative no-strong-input envelope"
    >
      <h3>Conservative no-strong-input envelope</h3>
      <p>Avoids selected strong-input thresholds.</p>
      <p>
        Conservative threshold/envelope predicate, not exact semantic-final-outcome
        truth.
      </p>
      <ul className="manual-special-list">
        <li>
          <strong>Authority</strong>
          <span>
            {summary.authority.authorityKind}; {summary.authority.validationStatus}
            ; source authority: {summary.authority.sourceAuthority}
          </span>
        </li>
        <li>
          <strong>Bounds</strong>
          <span>
            x [{summary.bounds.minEffectiveX}, {summary.bounds.maxEffectiveX}]
          </span>
          <span>
            y [{summary.bounds.minEffectiveY}, {summary.bounds.maxEffectiveY}]
          </span>
        </li>
        <li>
          <strong>Covered families</strong>
          <span>
            {summary.thresholdInventory.map((entry) => entry.label).join(", ")}
          </span>
        </li>
        <li>
          <strong>Output ID summary</strong>
          <span>{summary.allowedOutputIdCount} allowed output_id(s)</span>
          <span>{summary.forbiddenOutputIdCount} forbidden output_id(s)</span>
          <span>
            allowed {formatSampleOutputIds(summary.sampleAllowedOutputIds)}
          </span>
          <span>
            forbidden {formatSampleOutputIds(summary.sampleForbiddenOutputIds)}
          </span>
        </li>
        <li>
          <strong>Validation</strong>
          <span>{summary.validationProvenancePosture}</span>
          <span>{summary.semanticClassificationDescription}</span>
        </li>
        {summary.limitations.map((limitation) => (
          <li key={limitation}>
            <strong>Limitation</strong>
            <span>{limitation}</span>
          </li>
        ))}
      </ul>
      <SelectedScalarPresetNoStrongInputFilterSummary report={report} />
    </div>
  );
}

function SelectedScalarPresetNoStrongInputFilterSummary({
  report
}: {
  report: TargetGeneratorDevReport;
}): ReactElement {
  const summary =
    report.selectedScalarPresetCandidateSummary.noStrongInputFilterSummary;

  return (
    <div aria-label="Selected scalar preset no-strong-input filter">
      <h4>Selected preset no-strong-input filter</h4>
      <ul className="manual-special-list">
        <li>
          <strong>{summary.selectedPresetLabel}</strong>
          <span>{summary.originalCandidateCount} original candidate(s)</span>
          <span>{summary.filteredCandidateCount} kept candidate(s)</span>
          <span>{summary.removedCount} removed candidate(s)</span>
          <span>kept {formatSampleOutputIds(summary.sampleKeptOutputIds)}</span>
          <span>
            removed {formatSampleOutputIds(summary.sampleRemovedOutputIds)}
          </span>
          {summary.diagnostics.length === 0 ? (
            <span>filter diagnostics: none</span>
          ) : (
            summary.diagnostics.map((diagnostic) => (
              <span key={`${diagnostic.severity}:${diagnostic.code}`}>
                {diagnostic.severity}: {diagnostic.code}
              </span>
            ))
          )}
          {summary.limitations.map((limitation) => (
            <span key={limitation}>{limitation}</span>
          ))}
        </li>
      </ul>
    </div>
  );
}

function buildNoSmashSourceAuthorityCaveat(
  metadata: TargetGeneratorDevReport["selectedScalarPresetCandidateSummary"]["noSmashRequirementQuerySummary"]["lookupMetadata"]
): string {
  if (!metadata.semanticExtractionAllowed) {
    return `No-smash semantic lookup is blocked: PNG role is ${metadata.pngRole}; shadowed standalone PNG fixtures are visualization artifacts only.`;
  }
  if (
    metadata.lookupExtractionStrategy === "rule_compiled" &&
    metadata.ruleCompiledStatus === "complete" &&
    metadata.validationStatus === "exact_clean_fixture_match"
  ) {
    return "No-smash is rule-compiled from workbook rules and labels, exactly matched against the clean Without Restrictor Gate semantic fixture, with one raw-center override preserved as provenance evidence.";
  }
  return `Semantic lookup authority: ${metadata.semanticSourceAuthority}; extraction strategy: ${metadata.lookupExtractionStrategy}; rule-compiled status: ${metadata.ruleCompiledStatus}.`;
}

function formatLookupMetadataValue(value: boolean | number | "unknown"): string {
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  return String(value);
}

function SelectedScalarPresetCandidateSummary({
  onSelectedScalarPresetIdChange,
  report
}: {
  onSelectedScalarPresetIdChange?: (presetId: string) => void;
  report: TargetGeneratorDevReport;
}): ReactElement {
  const summary = report.selectedScalarPresetCandidateSummary;
  const presetOptions = report.scalarPresetSections.flatMap((section) =>
    section.presets.map((preset) => ({
      presetId: preset.presetId,
      label: preset.displayLabel,
      sectionTitle: section.title
    }))
  );

  return (
    <div
      className="manual-special-section"
      aria-label="Selected scalar preset candidate generation"
    >
      <h3>Selected preset candidate generation</h3>
      <label>
        <span>Scalar-derived preset</span>
        <select
          aria-label="Scalar-derived preset"
          value={report.selectedScalarPresetId}
          onChange={(event) =>
            onSelectedScalarPresetIdChange?.(event.target.value)
          }
        >
          {presetOptions.map((preset) => (
            <option key={preset.presetId} value={preset.presetId}>
              {preset.label} ({preset.sectionTitle})
            </option>
          ))}
        </select>
      </label>
      <ul className="manual-special-list">
        <li>
          <strong>{summary.label}</strong>
          <span>{summary.metricId}</span>
          <span>{summary.predicateSummary}</span>
          <span>
            {summary.semanticLevel}; candidate seed/start point, not final semantic
            outcome.
          </span>
          <span>{summary.candidateCount} candidate(s)</span>
          <span>{summary.matchedOutputs} matched output(s)</span>
          <span>{formatSampleOutputIds(summary.sampleOutputIds)}</span>
          {summary.diagnostics.length === 0 ? (
            <span>diagnostics: none</span>
          ) : (
            summary.diagnostics.map((diagnostic) => (
              <span key={`${diagnostic.severity}:${diagnostic.code}`}>
                {diagnostic.severity}: {diagnostic.code}
              </span>
            ))
          )}
          {summary.limitations.map((limitation) => (
            <span key={limitation}>{limitation}</span>
          ))}
        </li>
      </ul>
    </div>
  );
}

function ScalarPresetSections({
  report
}: {
  report: TargetGeneratorDevReport;
}): ReactElement {
  const [picked,setPicked] = useState("");
  const current = report.scalarPresetSections.find(item=>item.sectionId === picked) ??
    report.scalarPresetSections.find(item=>!item.defaultCollapsed) ?? report.scalarPresetSections[0];
  if (report.scalarPresetSections.length === 0) {
    return (
      <div className="manual-special-section">
        <h3>Scalar-derived presets</h3>
        <p className="state-block solver-empty">No scalar preset summaries.</p>
      </div>
    );
  }

  return (
    <>
      <h3>Scalar presets</h3>
      {current && <ChoiceIndex label="Preset groups" value={current.sectionId} select={setPicked}
        items={report.scalarPresetSections.map(section=>({id:section.sectionId,name:section.title}))}/>}
      {report.scalarPresetSections.map(section=><section hidden={section!==current}
        className="manual-special-section inspection-report" key={section.sectionId} aria-label={section.title}>
        <ScalarPresetSectionContent section={section} />
      </section>)}
    </>
  );
}

function ScalarPresetSectionContent({
  section
}: {
  section: TargetGeneratorDevReport["scalarPresetSections"][number];
}): ReactElement {
  return (
    <>
      <p>{section.summary}</p>
      {section.presets.length === 0 ? (
        <p className="state-block solver-empty">No scalar presets.</p>
      ) : (
        <ul className="manual-special-list">
          {section.presets.map((preset) => (
            <li key={preset.presetId}>
              <strong>{preset.displayLabel}</strong>
              <span>{preset.metricId}</span>
              <span>{preset.predicateSummary}</span>
              <span>
                {preset.semanticLevel}; candidate seed/start point, not final
                semantic outcome.
              </span>
              <span>visibility: {preset.visibilityModes.join(", ")}</span>
              {preset.notes.map((note) => (
                <span key={note}>{note}</span>
              ))}
              {preset.limitations.slice(0, 2).map((limitation) => (
                <span key={limitation}>{limitation}</span>
              ))}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ReportListSection<T>({
  active,
  emptyLabel,
  items,
  renderItem,
  title
}: {
  active:boolean;
  emptyLabel: string;
  items: readonly T[];
  renderItem: (item: T) => ReactElement;
  title: string;
}): ReactElement {
  return (
    <section hidden={!active} className="manual-special-section inspection-report" aria-label={title}>
      {items.length === 0 ? (
        <p className="state-block solver-empty">{emptyLabel}</p>
      ) : (
        <ul className="manual-special-list">{items.map(renderItem)}</ul>
      )}
    </section>
  );
}

function formatSampleOutputIds(outputIds: readonly string[]): string {
  if (outputIds.length === 0) {
    return "sample output_id: none";
  }

  return `sample output_id: ${outputIds.join(", ")}`;
}

function statusLabel(status: TargetGeneratorDevReport["status"]): string {
  switch (status) {
    case "ok":
      return "OK";
    case "warning":
      return "Warning";
    case "error":
      return "Error";
  }
}

function statusClass(status: TargetGeneratorDevReport["status"]): string {
  switch (status) {
    case "ok":
      return "status-badge-ready";
    case "warning":
      return "export-readiness-warning";
    case "error":
      return "status-badge-error";
  }
}
