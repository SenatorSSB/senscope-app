import {
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from "@testing-library/react";
import { StrictMode } from "react";
import { loadIndexedDatasetBundle, type IndexedDataset } from "@senscope/dataset";
import { profileSchema } from "@senscope/domain";
import derivedMetricsArtifact from "../../../data/compiled/ssbu-13.0.1-gc-left-stick/derived_metrics.left_stick.json";
import effectiveEquivalenceArtifact from "../../../data/compiled/ssbu-13.0.1-gc-left-stick/effective_equivalence.left_stick.json";
import effectiveOutputsArtifact from "../../../data/compiled/ssbu-13.0.1-gc-left-stick/effective_outputs.left_stick.json";
import fixtureResultsArtifact from "../../../data/compiled/ssbu-13.0.1-gc-left-stick/fixture_results.json";
import manifestArtifact from "../../../data/compiled/ssbu-13.0.1-gc-left-stick/manifest.json";
import mapVariantsArtifact from "../../../data/compiled/ssbu-13.0.1-gc-left-stick/map_variants.left_stick.json";
import rawToEffectiveArtifact from "../../../data/compiled/ssbu-13.0.1-gc-left-stick/raw_to_effective.left_stick.json";
import resolvedOutcomeLookupsArtifact from "../../../data/compiled/ssbu-13.0.1-gc-left-stick/resolved_outcome_lookups.left_stick.json";
import ruleLegendsArtifact from "../../../data/compiled/ssbu-13.0.1-gc-left-stick/rule_legends.json";
import semanticFixtureResultsArtifact from "../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_fixture_results.left_stick.json";
import semanticMembershipsArtifact from "../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_memberships.left_stick.json";
import semanticSourcesArtifact from "../../../data/compiled/ssbu-13.0.1-gc-left-stick/semantic_sources.left_stick.json";
import sourceInventoryArtifact from "../../../data/compiled/ssbu-13.0.1-gc-left-stick/source_files.json";
import { describe, expect, it, vi } from "vitest";
import { DatasetShell } from "./App";
import { upsertProfileAssignment } from "./profile";
import * as realization from "./realization";
import type { TargetGeneratorDevReport } from "./realization";
import {
  buildDefaultPersistedAppState,
  getPersistedAppStateStorageKey
} from "./appState";
import {
  createCommittedSemanticIndexedDataset,
  createArtifactResponseMap,
  createParsedDatasetBundle,
  createIndexedDataset,
  testDatasetDescriptor
} from "./test/datasetFixtures";
import type {
  DatasetArtifactUrlDescriptor,
  DatasetLoader
} from "./dataset/loadDataset";
import {
  resetStartupPerformance,
  startupPerformanceMarks
} from "./performance/startupPerformance";

describe("DatasetShell", () => {
  it("keeps the default URL-loader marks single under StrictMode", async () => {
    resetStartupPerformance();
    const artifacts = createArtifactResponseMap();
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => new Response(JSON.stringify(artifacts.get(String(input))), { status: 200 }));

    render(<StrictMode><DatasetShell datasetDescriptor={testDatasetDescriptor} /></StrictMode>);

    expect(await screen.findByText("Ready")).toBeTruthy();
    expect(performance.getEntriesByName(startupPerformanceMarks.artifactsParsed, "mark")).toHaveLength(1);
    expect(performance.getEntriesByName(startupPerformanceMarks.readyCommitted, "mark")).toHaveLength(1);
  });

  it("resets default URL-loader marks between failed and retried attempts", async () => {
    resetStartupPerformance();
    const artifacts = createArtifactResponseMap();
    let failed = false;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      if (!failed) {
        failed = true;
        return new Response("missing", { status: 404, statusText: "Not Found" });
      }
      return new Response(JSON.stringify(artifacts.get(String(input))), { status: 200 });
    });

    render(<DatasetShell datasetDescriptor={testDatasetDescriptor} />);
    expect(await screen.findByText("Load failed")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Ready")).toBeTruthy();
    expect(performance.getEntriesByName(startupPerformanceMarks.artifactsParsed, "mark")).toHaveLength(1);
    expect(performance.getEntriesByName(startupPerformanceMarks.readyCommitted, "mark")).toHaveLength(1);
  });

  it("does not instrument injected loaders", async () => {
    resetStartupPerformance();
    const loadDataset: DatasetLoader = async () => createIndexedDataset();
    render(<DatasetShell datasetDescriptor={testDatasetDescriptor} loadDataset={loadDataset} />);
    await screen.findByText("Ready");
    expect(performance.getEntriesByName(startupPerformanceMarks.artifactsParsed, "mark")).toHaveLength(0);
    expect(performance.getEntriesByName(startupPerformanceMarks.readyCommitted, "mark")).toHaveLength(0);
  });

  it("shows loading state while the dataset promise is pending", () => {
    const loadDataset: DatasetLoader = () => new Promise(() => undefined);

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(
      screen.getByText("Loading and validating dataset artifacts...")
    ).toBeTruthy();
    expect(screen.getByText("Loading")).toBeTruthy();
  });

  it("shows dataset counts and viewer panels after loading", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText("Current profile target")).toBeTruthy();
    });
    expect(screen.getByText("Ready")).toBeTruthy();
    expect(screen.getAllByText("test-left-stick").length).toBeGreaterThan(0);
    expect(screen.getAllByText("LEFT_STICK").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Raw controller coordinate map")).toBeTruthy();
    expect(screen.getByLabelText("Effective output space map")).toBeTruthy();
    expect(screen.getByLabelText("Map overlay layers")).toBeTruthy();
    expect(screen.getByText("Map overlays")).toBeTruthy();
    expect(screen.getByText("Simplified mode")).toBeTruthy();
    expect(screen.getByLabelText("Current profile target")).toBeTruthy();
    expect(screen.getByText("Current profile slot")).toBeTruthy();
    expect(screen.getByLabelText("Current profile target").textContent).toContain(
      "Modifier 1 / 6 - Right"
    );
    expect(screen.getByText("Source-backed single-slot profile design")).toBeTruthy();
    expect(screen.queryByText("Phase 3 / P3-A4 workflow")).toBeNull();
    expect(screen.getByLabelText("Modifier design workflow")).toBeTruthy();
    expect(screen.getByText("Start with a target, then save a candidate")).toBeTruthy();
    expect(
      screen.getByText("Store the coordinate in the active modifier slot.")
    ).toBeTruthy();
    const designSection = document.querySelector("#design-section");
    const advancedTools = screen.getByLabelText("Advanced inspection and maps");
    expect(advancedTools).toHaveProperty("open", false);
    expect(
      designSection!.compareDocumentPosition(advancedTools) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    const workflowNav = screen.getByLabelText("Workflow sections");
    expect(within(workflowNav).getByText("Choose target")).toBeTruthy();
    expect(within(workflowNav).getByText("Save assignment")).toBeTruthy();
    expect(within(workflowNav).getByText("Inspect")).toBeTruthy();
    expect(within(workflowNav).getByText("Review")).toBeTruthy();
    expect(within(workflowNav).getByText("Export")).toBeTruthy();
    expect(within(workflowNav).getByText("Source-backed details")).toBeTruthy();
    expect(screen.getByText("Pick a common target")).toBeTruthy();
    expect(screen.getAllByText("Strong right modifier").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Cardinal" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Special" })).toBeTruthy();
    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    expect(
      within(sourceBackedSection).getByRole("heading", {
        name: "Source-backed targets"
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /No-smash: Grounded Attack Standing Neutral/
      })
    ).toBeTruthy();
    const manualEditorDisclosure = screen.getByLabelText("Manual profile editor");
    expect(manualEditorDisclosure).toHaveProperty("open", false);
    expect(
      within(manualEditorDisclosure).getByText(
        "Use this to edit raw coordinates, mirror pairs, or manage modifiers directly."
      )
    ).toBeTruthy();
    expect(screen.getByText("Saved assignments")).toBeTruthy();
    expect(
      screen.getByText(
        "Save a recommended coordinate first to make this profile useful."
      )
    ).toBeTruthy();
    expect(screen.getByLabelText("Profile review")).toBeTruthy();
    expect(screen.getByLabelText("Profile review").textContent).toContain(
      "Review recommended"
    );
    expect(screen.getByLabelText("Profile review").textContent).toContain(
      "Download and copy remain available"
    );
    expect(
      screen.getByRole("button", {
        name: "Download neutral Profile JSON"
      })
    ).toHaveProperty("disabled", false);
    const exportSummary = screen.getByLabelText("Profile export summary");
    expect(
      within(exportSummary).getByRole("heading", {
        name: "Neutral Profile JSON export"
      })
    ).toBeTruthy();
    expect(exportSummary.textContent).toContain("Assigned directions");
    expect(exportSummary.textContent).toContain("Review items");
    expect(exportSummary.textContent).toContain("0/1 modifiers");
    expect(exportSummary.textContent).toContain(
      "senscope-profile-test-left-stick.json"
    );
    expect(
      within(exportSummary).getByText(
        "Download and copy use the existing app-owned neutral Profile JSON payload with raw coordinates only. This is not a vendor-private file and does not write to a controller or firmware target."
      )
    ).toBeTruthy();
    expect(
      within(exportSummary).getByText("Preview current neutral Profile JSON")
    ).toBeTruthy();
    const exportAdapters = screen.getByLabelText("Export adapters");
    expect(within(exportAdapters).getByText("Adapter capability reports")).toBeTruthy();
    expect(
      within(exportAdapters).getByText(
        "Neutral Profile JSON export is the canonical MVP output. The reports below are secondary capability checks and previews."
      )
    ).toBeTruthy();
    expect(
      within(exportAdapters).getByText(
        "Warnings and info are review items unless an adapter is marked blocked."
      )
    ).toBeTruthy();
    expect(
      within(exportAdapters).getByText(
        "Adapter readiness describes format support and artifact production; it is not a game-legality or semantic outcome judgment."
      )
    ).toBeTruthy();
    expect(
      within(exportAdapters).getByText(
        "Semantic review reports are separate artifacts; profile export remains raw coordinate profile data."
      )
    ).toBeTruthy();
    expect(screen.getByLabelText("Actionable export readiness groups")).toBeTruthy();
    expect(
      screen.getAllByRole("link", { name: "Go to Saved assignments" })[0]
    ).toHaveProperty("hash", "#assignments-section");
    expect(
      screen.getAllByRole("link", { name: "Go to Export actions" })[0]
    ).toHaveProperty("hash", "#export-section");
    expect(document.querySelector("#dataset-provenance-section")).toBeTruthy();
    const provenanceDetails = screen
      .getByText("Debug/provenance details")
      .closest("details");
    expect(provenanceDetails).toHaveProperty("open", false);
    expect(document.querySelector("#assignments-section")).toBeTruthy();
    expect(document.querySelector("#export-section")).toBeTruthy();
    expect(document.querySelector("#semantic-review-section")).toBeTruthy();
    const neutralAdapter = within(exportAdapters).getByLabelText(
      "Neutral JSON adapter report"
    );
    const smashBoxAdapter = within(exportAdapters).getByLabelText(
      "Smash Box manual-entry guide adapter report"
    );
    expect(within(neutralAdapter).getAllByText("Neutral JSON").length).toBeGreaterThan(
      0
    );
    expect(within(neutralAdapter).getByText("Ready with warnings")).toBeTruthy();
    expect(within(neutralAdapter).getByText("Human-readable preview")).toBeTruthy();
    expect(within(neutralAdapter).getByText("Multi-modifier")).toBeTruthy();
    expect(within(neutralAdapter).getByText("Full 9-way")).toBeTruthy();
    expect(within(neutralAdapter).getByText("Single modifier")).toBeTruthy();
    expect(within(neutralAdapter).getByText("Left/right mirroring")).toBeTruthy();
    expect(within(neutralAdapter).getByText("Profile structure")).toBeTruthy();
    expect(within(neutralAdapter).getByText("Warning")).toBeTruthy();
    expect(within(neutralAdapter).getByText("profile_empty")).toBeTruthy();
    expect(
      within(neutralAdapter).getByText("Neutral Profile JSON")
    ).toBeTruthy();
    expect(
      within(neutralAdapter).getByText("Canonical export artifact.")
    ).toBeTruthy();
    expect(
      within(neutralAdapter).getByText(
        "Matches the app-owned neutral Profile JSON export format."
      )
    ).toBeTruthy();
    expect(
      within(neutralAdapter).getByLabelText("Adapter scan summary")
    ).toBeTruthy();
    expect(
      within(neutralAdapter).getByText("Capability details").closest("details")
    ).toHaveProperty("open", false);
    expect(
      within(neutralAdapter).getByText("Diagnostics").closest("details")
    ).toHaveProperty("open", false);
    expect(
      within(neutralAdapter).getByText("Preview artifacts").closest("details")
    ).toHaveProperty("open", false);
    expect(
      within(neutralAdapter).getByText(
        /Adapter can produce its artifact; 1 preview artifact and 1 readiness reason to review/
      )
    ).toBeTruthy();
    expect(
      within(neutralAdapter).getByText("application/json")
    ).toBeTruthy();
    expect(
      within(neutralAdapter).getByText("senscope-profile-test-left-stick.json")
    ).toBeTruthy();
    expect(within(neutralAdapter).getAllByText(/bytes/).length).toBeGreaterThan(
      0
    );
    expect(within(neutralAdapter).getByText("Preview content")).toBeTruthy();
    expect(within(neutralAdapter).getByText(/"profile_id":/)).toBeTruthy();
    expect(
      within(smashBoxAdapter).getAllByText("Smash Box manual-entry guide").length
    ).toBeGreaterThan(0);
    expect(within(smashBoxAdapter).getByText("Ready with warnings")).toBeTruthy();
    expect(within(smashBoxAdapter).getByText("Manual guidance only.")).toBeTruthy();
    expect(
      within(smashBoxAdapter).getByText(
        "Human-readable helper for manual entry and review; not an importable vendor file and does not write to a controller or firmware target."
      )
    ).toBeTruthy();
    expect(within(smashBoxAdapter).getByText("Clipboard text")).toBeTruthy();
    expect(within(smashBoxAdapter).getByText("Human-readable preview")).toBeTruthy();
    expect(within(smashBoxAdapter).getByText("Single modifier")).toBeTruthy();
    expect(within(smashBoxAdapter).getByText("Multi-modifier")).toBeTruthy();
    expect(within(smashBoxAdapter).getByText("Full 9-way")).toBeTruthy();
    expect(within(smashBoxAdapter).getByText("Target capability")).toBeTruthy();
    expect(
      within(smashBoxAdapter).getByText("smash_box_file_export_out_of_scope")
    ).toBeTruthy();
    expect(within(smashBoxAdapter).getByText("Preview notice")).toBeTruthy();
    expect(within(smashBoxAdapter).getByText("manual_entry_required")).toBeTruthy();
    expect(within(smashBoxAdapter).getByText("Target constraint")).toBeTruthy();
    expect(
      within(smashBoxAdapter).getByText("target_realization_not_attempted")
    ).toBeTruthy();
    expect(within(smashBoxAdapter).getByText("text/markdown")).toBeTruthy();
    expect(
      within(smashBoxAdapter).getByText(
        "senscope-profile-test-left-stick.smash-box-manual-entry.md"
      )
    ).toBeTruthy();
    expect(
      within(smashBoxAdapter).getByText(
        /does not generate a Smash Box Designer import file/
      )
    ).toBeTruthy();
    expect(screen.getByLabelText("Modifier comparison")).toBeTruthy();
    expect(
      screen.getByText("Create or duplicate another modifier to compare assignments.")
    ).toBeTruthy();
    const smashBoxEvaluation = screen.getByLabelText(
      "Smash Box parameter evaluation"
    );
    expect(
      within(smashBoxEvaluation).getByText("Smash Box parameter evaluation")
    ).toBeTruthy();
    expect(
      within(smashBoxEvaluation).getByText(
        "Evaluates Senscope-owned Smash Box parameter JSON. This is not a Smash Box Designer import/export file."
      )
    ).toBeTruthy();
    expect(
      within(smashBoxEvaluation).getByLabelText("Smash Box profile comparison")
    ).toBeTruthy();
    expect(within(smashBoxEvaluation).getByText("Profile comparison")).toBeTruthy();
    expect(
      within(smashBoxEvaluation).getByText(
        "Evaluate a Smash Box parameter set before comparing to the active profile."
      )
    ).toBeTruthy();
    expect(screen.getByText("No coordinate selected")).toBeTruthy();
  });

  it("keeps the current workflow UI scoped to the single-slot solver only", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    expect(
      screen.getByText(
        "Use safe presets over the current single-slot solver, then save and export the result."
      )
    ).toBeTruthy();
    expect(screen.queryByText(/multi-slot/i)).toBeNull();
    expect(screen.queryByText(/global optimizer/i)).toBeNull();
    expect(screen.queryByText(/global optimization/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Pro" }));

    expect(
      screen.getByText(
        "Use explicit single-slot controls with the same solver, viewer, explanation, and profile state."
      )
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /optimize profile/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /run optimizer/i })).toBeNull();
  });

  it("shows the manual SPECIAL resolver report in pro mode", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pro" }));

    const developerReports = await screen.findByLabelText(
      "Developer/debug reports"
    );
    expect(developerReports).toHaveProperty("open", false);
    expect(
      within(developerReports).getByText(
        "Experimental target-generator, manual-special, scalar, and realization diagnostics. Not required for normal modifier design."
      )
    ).toBeTruthy();

    fireEvent.click(
      within(developerReports).getByText(/^Developer\/debug reports/)
    );
    expect(developerReports).toHaveProperty("open", true);

    fireEvent.click(await within(developerReports).findByRole("button", {name:"Manual SPECIAL resolver"}));
    const panel = within(developerReports).getByRole("region", {name:"Manual SPECIAL resolver report"});
    expect(
      within(panel).getByText("Experimental params-derived SPECIAL resolver seed")
    ).toBeTruthy();
    expect(
      within(panel).getByText("Manual source fixture, not generated semantic map.")
    ).toBeTruthy();
    expect(within(panel).getByText("Known output_id: left_stick:09580.")).toBeTruthy();
    expect(
      within(panel).getAllByText("Broader overlap-region membership unresolved.")
        .length
    ).toBeGreaterThanOrEqual(1);
  });

  it("gates target-generator report work behind its disclosure and caches reopen", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();
    const buildReport = vi.spyOn(realization, "buildTargetGeneratorDevReport");

    try {
      render(
        <DatasetShell
          datasetDescriptor={testDatasetDescriptor}
          loadDataset={loadDataset}
        />
      );

      expect(await screen.findByText("Ready")).toBeTruthy();
      expect(buildReport).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: "Pro" }));
      const developerReports = await screen.findByLabelText(
        "Developer/debug reports"
      );
      expect(buildReport).not.toHaveBeenCalled();

      fireEvent.click(
        within(developerReports).getByText(/^Developer\/debug reports/)
      );
      const targetReport = await screen.findByLabelText(
        "Target-generator dev/pro report"
      );
      expect(buildReport).toHaveBeenCalledTimes(1);
      const firstReport = buildReport.mock.results[0]?.value as TargetGeneratorDevReport;
      expect(firstReport).toBeTruthy();
      expect(within(targetReport).getByText("Experimental target-generator report")).toBeTruthy();
      expect(targetReport.textContent).toContain(firstReport.dataset.datasetId);
      expect(targetReport.textContent).toContain(firstReport.selectedScenarioId);
      expect(targetReport.textContent).toContain(
        firstReport.realizationWorkflow.selectedScenarioId
      );
      expect(targetReport.textContent).toContain(
        firstReport.scenarioPresets.find(
          (preset) => preset.presetId === firstReport.selectedScenarioId
        )?.requestSummary
      );
      expect(targetReport.textContent).toContain(
        firstReport.selectedScalarPresetCandidateSummary.label
      );
      expect(targetReport.textContent).toContain(
        firstReport.selectedScalarPresetCandidateSummary.candidateCount.toString()
      );

      const firstReportText = targetReport.textContent;
      fireEvent.click(
        within(developerReports).getByText(/^Developer\/debug reports/)
      );
      fireEvent.click(
        within(developerReports).getByText(/^Developer\/debug reports/)
      );
      expect(buildReport).toHaveBeenCalledTimes(1);
      expect(
        (await screen.findByLabelText("Target-generator dev/pro report")).textContent
      ).toBe(firstReportText);

      fireEvent.change(screen.getByLabelText("Target-generator scenario"), {
        target: { value: "crouching-side-b-weak" }
      });
      expect(buildReport).toHaveBeenCalledTimes(2);
      const scenarioReport = buildReport.mock.results[1]?.value as TargetGeneratorDevReport;
      expect(scenarioReport.selectedScenarioId).toBe("crouching-side-b-weak");
      expect(screen.getByLabelText("Target-generator scenario")).toHaveProperty(
        "value",
        scenarioReport.selectedScenarioId
      );
      expect(targetReport.textContent).toContain(
        scenarioReport.realizationWorkflow.selectedScenarioId
      );
      fireEvent.change(screen.getByLabelText("Scalar-derived preset"), {
        target: { value: "vertical-control-distance-120" }
      });
      expect(buildReport).toHaveBeenCalledTimes(3);
      const scalarReport = buildReport.mock.results[2]?.value as TargetGeneratorDevReport;
      expect(scalarReport.selectedScalarPresetId).toBe(
        "vertical-control-distance-120"
      );
      expect(screen.getByLabelText("Scalar-derived preset")).toHaveProperty(
        "value",
        scalarReport.selectedScalarPresetId
      );
      expect(targetReport.textContent).toContain(
        scalarReport.selectedScalarPresetCandidateSummary.metricId
      );
      expect(targetReport.textContent).toContain(
        scalarReport.selectedScalarPresetCandidateSummary.predicateSummary
      );
      expect(targetReport.textContent).toContain(
        scalarReport.selectedScalarPresetCandidateSummary.label
      );
      expect(targetReport.textContent).toContain(
        scalarReport.selectedScalarPresetCandidateSummary.requirementQuerySummary.queryId
      );

      const selectedReportText = targetReport.textContent;
      fireEvent.click(
        within(developerReports).getByText(/^Developer\/debug reports/)
      );
      fireEvent.click(
        within(developerReports).getByText(/^Developer\/debug reports/)
      );
      expect(buildReport).toHaveBeenCalledTimes(3);
      expect(
        (await screen.findByLabelText("Target-generator dev/pro report")).textContent
      ).toBe(selectedReportText);
    } finally {
      buildReport.mockRestore();
    }
  });

  it("gates a restored Pro startup until the developer disclosure opens", async () => {
    const dataset = createIndexedDataset();
    const loadDataset: DatasetLoader = async () => dataset;
    const storageKey = getPersistedAppStateStorageKey(dataset.datasetId);
    const persisted = buildDefaultPersistedAppState(dataset);
    const buildReport = vi.spyOn(realization, "buildTargetGeneratorDevReport");

    window.localStorage.setItem(
      storageKey,
      JSON.stringify({ ...persisted, workflow_mode: "pro" })
    );

    try {
      render(
        <DatasetShell
          datasetDescriptor={testDatasetDescriptor}
          loadDataset={loadDataset}
        />
      );

      expect(await screen.findByText("Ready")).toBeTruthy();
      expect(screen.getByText("Pro mode")).toBeTruthy();
      expect(
        screen.getByText("Restored app-local workspace state from this browser.", {
          exact: true
        })
      ).toBeTruthy();
      expect(buildReport).not.toHaveBeenCalled();

      const developerReports = screen.getByLabelText("Developer/debug reports");
      fireEvent.click(
        within(developerReports).getByText(/^Developer\/debug reports/)
      );
      expect(await screen.findByLabelText("Target-generator dev/pro report")).toBeTruthy();
      expect(buildReport).toHaveBeenCalledTimes(1);
    } finally {
      window.localStorage.removeItem(storageKey);
      buildReport.mockRestore();
    }
  });

  it("shows the restore cue before unchanged accepted-state repair details", async () => {
    const dataset = createIndexedDataset();
    const loadDataset: DatasetLoader = async () => dataset;
    const storageKey = getPersistedAppStateStorageKey(dataset.datasetId);
    const persisted = buildDefaultPersistedAppState(dataset);

    window.localStorage.setItem(
      storageKey,
      JSON.stringify({ ...persisted, selected_direction_key: 10 })
    );

    try {
      render(
        <DatasetShell
          datasetDescriptor={testDatasetDescriptor}
          loadDataset={loadDataset}
        />
      );

      expect(await screen.findByText("Ready")).toBeTruthy();
      expect(
        screen.getByText(
          "Restored app-local workspace state from this browser. Repaired invalid selected direction.",
          { exact: true }
        )
      ).toBeTruthy();
    } finally {
      window.localStorage.removeItem(storageKey);
    }
  });

  it("loads and evaluates the Smash Box parameter example", async () => {
    const dataset = createIndexedDataset();
    const loadDataset: DatasetLoader = async () => dataset;
    const persisted = buildDefaultPersistedAppState(dataset);
    const comparisonProfile = upsertProfileAssignment(persisted.profile, {
      directionKey: 6,
      rawCoord: { raw_x: 69, raw_y: 128 }
    });
    expect(comparisonProfile.modifiers[0]?.outputs_by_direction["6"]).toEqual({
      raw_x: 69,
      raw_y: 128
    });
    window.localStorage.setItem(
      getPersistedAppStateStorageKey(dataset.datasetId),
      JSON.stringify({ ...persisted, profile: comparisonProfile })
    );

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(
      await screen.findByText("Restored app-local workspace state from this browser.", {
        exact: true
      })
    ).toBeTruthy();

    const panel = screen.getByLabelText("Smash Box parameter evaluation");
    const input = within(panel).getByLabelText("Smash Box parameter JSON");

    fireEvent.click(
      within(panel).getByRole("button", {
        name: "Load example"
      })
    );

    expect((input as HTMLTextAreaElement).value).toContain(
      "senscope.smash-box-parameter-set.v0"
    );

    fireEvent.click(
      within(panel).getByRole("button", {
        name: "Evaluate"
      })
    );

    const report = await within(panel).findByLabelText(
      "Smash Box evaluation report"
    );
    expect(within(report).getAllByText("No modifier").length).toBeGreaterThan(0);
    expect(within(report).getAllByText("Mode").length).toBeGreaterThan(0);
    expect(within(report).getAllByText("Tilt1").length).toBeGreaterThan(0);
    expect(within(report).getAllByText("(69, 128)").length).toBeGreaterThan(0);
    expect(
      within(report).getAllByText("No dataset lookup available").length
    ).toBeGreaterThan(0);
    const comparison = within(panel).getByLabelText(
      "Smash Box profile comparison"
    );
    await waitFor(() => {
      expect(within(comparison).getByText("Exact raw match")).toBeTruthy();
    });
    expect(
      within(comparison).getByText(
        /does not solve for Designer fields, generate Smash Box files, or change the Profile/
      )
    ).toBeTruthy();
    expect(within(comparison).getByText("Total assignments")).toBeTruthy();
    expect(
      within(comparison).getAllByText("Extra evaluated outputs").length
    ).toBeGreaterThan(0);
    expect(within(comparison).getByText("Raw duplicates")).toBeTruthy();
    expect(within(comparison).getByText("Effective-output duplicates")).toBeTruthy();
  });

  it("shows a Smash Box parameter JSON error", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    const panel = screen.getByLabelText("Smash Box parameter evaluation");

    fireEvent.change(within(panel).getByLabelText("Smash Box parameter JSON"), {
      target: {
        value: "{"
      }
    });
    fireEvent.click(
      within(panel).getByRole("button", {
        name: "Evaluate"
      })
    );

    expect((await within(panel).findByRole("alert")).textContent).toContain(
      "Invalid JSON"
    );
  });

  it("keeps overlay toggles when switching workflow modes", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText("Current profile target")).toBeTruthy();
    });
    expect(screen.getByText("Ready")).toBeTruthy();
    expect(screen.getByLabelText("Profile")).toHaveProperty("checked", true);
    expect(screen.getByLabelText("Selected")).toHaveProperty("checked", true);
    expect(screen.getByLabelText("Active candidate")).toHaveProperty(
      "checked",
      true
    );
    expect(screen.getByLabelText("Feasible candidates")).toHaveProperty(
      "checked",
      false
    );

    fireEvent.click(screen.getByLabelText("Feasible candidates"));
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Simplified"
      })
    );

    expect(screen.getByLabelText("Feasible candidates")).toHaveProperty(
      "checked",
      true
    );
  });

  it("retains a Simplified solver run across the app's Pro-mode remount", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Run selected target" }));
    fireEvent.click(screen.getByRole("button", { name: /Strong left modifier/ }));
    expect(screen.getByLabelText("Previous solver run query summary")).toBeTruthy();
    expect(screen.getByText("Pending target: Strong left.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Pro" }));

    expect(screen.getByLabelText("Previous solver run query summary")).toBeTruthy();
    expect(screen.getByText("Pending pro query is awaiting Run query.")).toBeTruthy();
    expect(
      within(screen.getByLabelText("Previous solver run query summary")).getByText(
        "Ran target: Strong right"
      )
    ).toBeTruthy();
    expect(screen.getByLabelText("Solver result summary")).toBeTruthy();
  });

  it("keeps modifier editor tools visible in pro mode", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );

    expect(screen.queryByLabelText("Manual profile editor")).toBeNull();
    expect(screen.getByText("Profile workspace")).toBeTruthy();
    expect(screen.getByText("9-way direction table")).toBeTruthy();
    expect(screen.getByText("Raw coordinate slots")).toBeTruthy();
    expect(screen.getByText("5 is Neutral")).toBeTruthy();
    expect(
      screen.getByText(/Save raw controller coordinates into the neutral Profile JSON/)
    ).toBeTruthy();
    expect(screen.getByLabelText("Modifier directions")).toBeTruthy();
    expect(
      screen.getByLabelText("Raw storage and dataset-derived details")
    ).toBeTruthy();
    expect(screen.getByText("Saved raw coordinate")).toBeTruthy();
    expect(screen.getByText("Dataset output_id")).toBeTruthy();
    expect(screen.getByText("Effective output x/y")).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: "Apply raw coordinate"
      })
    ).toBeTruthy();
  });

  it("shows pro-mode movement overlay controls and structured source facts", async () => {
    const loadDataset: DatasetLoader = async () =>
      createMovementOverlayFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );
    expect(screen.getByLabelText("Advanced inspection and maps")).toHaveProperty(
      "open",
      true
    );

    const section = await screen.findByLabelText("Movement overlay summary");
    expect(
      screen.getByRole("heading", {
        name: "Movement outcome overlay"
      })
    ).toBeTruthy();
    expect(
      within(section).getByText(
        "Highlights source-backed final resolved outcome memberships; not stateful movement logic."
      )
    ).toBeTruthy();
    expect(within(section).getByLabelText("Movement overlay membership legend")).toBeTruthy();
    expect(within(section).getByText("Source context")).toBeTruthy();
    expect(within(section).getByText("Selected membership")).toBeTruthy();
    expect(within(section).getByText("Membership output_id coverage")).toBeTruthy();
    expect(within(section).getByText("Shaded raw coordinates")).toBeTruthy();
    expect(
      within(section).getByText(
        /Equivalent raw coordinates can share one output_id\/effective output/
      )
    ).toBeTruthy();
    expect(
      screen.getByRole("checkbox", {
        name: "Movement outcome overlay"
      })
    ).toHaveProperty("checked", false);
    const sourceDetails = within(section).getByLabelText("Movement overlay source details");
    expect(sourceDetails.querySelector("details")).toBeNull();
    const fact = (name:string) => within(sourceDetails).getByText(name).nextElementSibling?.textContent;
    expect(fact("Source state")).toBe("Standing");
    expect(fact("Scope")).toBe("Grounded Movements / Standing / Ground (Tap Jump Off) / LEFT_STICK");
    expect(fact("Selected outcome")).toBe("Dash");
    expect(fact("Distinct output IDs")).toBe("1");
    expect(fact("Membership ID")).toBe("standing_grounded_movement_ground_tap_jump_off_left_stick.dash_output_ids.v1");
    expect(fact("Matched raw coordinates")).toBe("1");
    expect(fact("Total raw coordinates")).toBe("3");
    expect(fact("Mapping basis")).toBe("raw -> output_id -> membership output_ids");

    fireEvent.change(screen.getByLabelText("Source outcome label"), {
      target: {
        value: "Walk"
      }
    });

    expect(fact("Selected outcome")).toBe("Walk");
    expect(fact("Matched raw coordinates")).toBe("2");
    expect(
      within(section).getByText(
        /This selected membership currently covers 2 raw coordinates across 1 output_id values/
      )
    ).toBeTruthy();
  });

  it("uses stable accessible labels and focused wording guardrails for movement overlay controls", async () => {
    const loadDataset: DatasetLoader = async () =>
      createMovementOverlayFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );

    const panel = await screen.findByLabelText(
      "Movement outcome overlay panel"
    );
    const sourceSelector = within(panel).getByLabelText("Movement source context");
    const outcomeSelector = within(panel).getByLabelText("Source outcome label");
    const opacityInput = within(panel).getByLabelText("Overlay opacity");
    const overlayToggle = within(panel).getByLabelText("Movement outcome overlay");

    expect(sourceSelector).toBeTruthy();
    expect(outcomeSelector).toBeTruthy();
    expect(opacityInput).toBeTruthy();
    expect(overlayToggle).toBeTruthy();
    expect(
      within(panel).getByText(/not stateful movement logic/i)
    ).toBeTruthy();

    const outcomeOptions = within(outcomeSelector).getAllByRole("option");
    expect(outcomeOptions.map((option) => option.textContent)).toEqual([
      "Dash",
      "Walk"
    ]);

    const panelText = panel.textContent?.toLowerCase() ?? "";
    expect(panelText.includes("safe movement")).toBe(false);
    expect(panelText.includes("walkable")).toBe(false);
    expect(panelText.includes("dash-safe")).toBe(false);
    expect(panelText.includes("legal")).toBe(false);
  });

  it("groups movement source contexts by Standing, Walking, Crouching, Running, Dashing, and Airborne in the overlay selector", async () => {
    const loadDataset: DatasetLoader = async () => createCommittedSemanticDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );

    const panel = await screen.findByLabelText("Movement outcome overlay panel");
    const sourceSelector = within(panel).getByLabelText(
      "Movement source context"
    ) as HTMLSelectElement;
    const optgroupLabels = Array.from(
      sourceSelector.querySelectorAll("optgroup")
    ).map((group) => group.getAttribute("label"));
    const optionLabels = within(sourceSelector).getAllByRole("option").map((option) => {
      return option.textContent ?? "";
    });

    expect(optgroupLabels).toEqual([
      "Standing movement",
      "Walking movement",
      "Crouching movement",
      "Running movement",
      "Dashing movement",
      "Airborne movement"
    ]);
    expect(
      optionLabels.some((label) => label === "1 - Ground (Tap Jump Off)")
    ).toBe(true);
    expect(
      optionLabels.some((label) => label === "1 - General (Tap Jump Off)")
    ).toBe(true);
    expect(
      optionLabels.some((label) => label === "1 - F15 (Tap Jump Off)")
    ).toBe(true);
    expect(optionLabels.join(" ")).not.toMatch(/registry_id|_left_stick/i);
  });

  it("shows a graceful no-promoted-sources state for movement overlay controls", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );

    const panel = await screen.findByLabelText(
      "Movement outcome overlay panel"
    );
    expect(
      within(panel).getByText("No promoted movement sources available.")
    ).toBeTruthy();
    expect(
      within(panel).queryByLabelText("Movement source context")
    ).toBeNull();
  });

  it("runs a minimal single-slot query and selects a candidate", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );
    expect(
      screen.getByText(
        "Hover or click a raw/effective coordinate to inspect mappings, semantic outcomes, query fit, and profile impact."
      )
    ).toBeTruthy();
    expect(screen.queryByText("Coordinate formats")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Run query"
      })
    );

    expect(await screen.findByText("Evaluated raw coordinates: 1")).toBeTruthy();
    expect(screen.getByText("Feasible matches: 1")).toBeTruthy();
    expect(screen.getByText("Candidate (0, 0)")).toBeTruthy();
    expect(screen.getByText("No hard constraints were applied")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: /\(0, 0\).*left_stick:test/s
      })
    );

    expect(screen.getByText("Locked selection")).toBeTruthy();
    expect(screen.getAllByText("left_stick:test").length).toBeGreaterThan(0);
    expect(screen.getByText("Current solver fit")).toBeTruthy();
    expect(screen.getByText("Fits current query")).toBeTruthy();
    expect(screen.getByText("Selected raw coordinate and dataset output")).toBeTruthy();
    expect(
      screen.queryByText(
        "Hover or click a raw/effective coordinate to inspect mappings, semantic outcomes, query fit, and profile impact."
      )
    ).toBeNull();
  });

  it("inspects raw coordinates from the keyboard lookup without profile mutation", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    const lookup = screen.getByRole("form", { name: "Raw coordinate lookup" });
    const submit = within(lookup).getByRole("button", {
      name: "Inspect coordinate"
    });

    fireEvent.change(within(lookup).getByLabelText("Raw X"), {
      target: { value: "0" }
    });
    fireEvent.change(within(lookup).getByLabelText("Raw Y"), {
      target: { value: "0" }
    });
    submit.focus();
    fireEvent.submit(lookup);

    expect(within(lookup).getByRole("status").textContent).toBe(
      "Inspecting raw coordinate (0, 0)."
    );
    expect(screen.getByText("Raw (0, 0)")).toBeTruthy();
    expect(document.activeElement).toBe(submit);
    expect(screen.getByText("0/1 modifiers")).toBeTruthy();

    fireEvent.change(within(lookup).getByLabelText("Raw X"), {
      target: { value: "256" }
    });
    submit.focus();
    fireEvent.submit(lookup);

    expect(within(lookup).getByRole("status").textContent).toBe(
      "Enter whole-number raw bytes from 0 to 255."
    );
    expect(screen.getByText("Raw (0, 0)")).toBeTruthy();
    expect(screen.getByText("0/1 modifiers")).toBeTruthy();
  });

  it("builds and runs a richer pro-mode query", async () => {
    const loadDataset: DatasetLoader = async () => createPresetFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );

    fireEvent.change(screen.getByLabelText("Effective X min"), {
      target: {
        value: "80"
      }
    });
    fireEvent.change(
      screen.getByLabelText("Horizontal Component Magnitude min"),
      {
        target: {
          value: "100"
        }
      }
    );
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Enabled"
      })
    );

    expect(screen.getByLabelText("Pro query summary")).toBeTruthy();
    expect(screen.getAllByText(/Effective X >= 80/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Horizontal Component Magnitude >= 100/).length).toBeGreaterThan(
      0
    );
    expect(screen.getAllByText(/Maximize Horizontal Component Magnitude/).length).toBeGreaterThan(
      0
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Run query"
      })
    );

    expect(await screen.findByLabelText("Pro candidate table")).toBeTruthy();
    expect(screen.getByText("Feasible matches: 2")).toBeTruthy();
    expect(screen.getAllByText("(200, 128)").length).toBeGreaterThan(0);
    expect(screen.getAllByText("(110, 0)").length).toBeGreaterThan(0);
    expect(screen.getAllByText("110").length).toBeGreaterThan(0);
  });

  it("blocks invalid pro-mode ranges before running the solver", async () => {
    const loadDataset: DatasetLoader = async () => createPresetFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );
    fireEvent.change(screen.getByLabelText("Raw X min"), {
      target: {
        value: "220"
      }
    });
    fireEvent.change(screen.getByLabelText("Raw X max"), {
      target: {
        value: "120"
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Run query"
      })
    );

    expect(screen.getAllByText("Raw X min must be less than or equal to max.").length).toBeGreaterThan(0);
    expect(screen.queryByLabelText("Pro candidate table")).toBeNull();
  });

  it("loads a simplified preset into pro mode as an editable seed", async () => {
    const loadDataset: DatasetLoader = async () => createPresetFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );
    fireEvent.change(screen.getByLabelText("Preset seed"), {
      target: {
        value: "controlled-right-radius"
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Load preset into pro"
      })
    );

    expect(screen.getByLabelText("Angle From Horizontal Deg min")).toHaveProperty(
      "value",
      "-20"
    );
    expect(
      screen.getByLabelText("Capped L2 Output Magnitude min")
    ).toHaveProperty("value", "90");
    expect(screen.getByLabelText("Effective X min")).toHaveProperty("value", "1");
    expect(
      screen.getAllByText(/Target Capped L2 Output Magnitude = 100/).length
    ).toBeGreaterThan(0);
  });

  it("loads a movement compound preset into pro mode with source-backed child constraints", async () => {
    const loadDataset: DatasetLoader = async () =>
      createMovementOverlayFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );

    const compoundSection = screen.getByLabelText(
      "Compound source-backed movement requirements"
    );
    expect(
      within(compoundSection).getByText(
        "All child requirements use exact final resolved outcome memberships over output_id."
      )
    ).toBeTruthy();
    expect(
      within(compoundSection).getByText("Not stateful movement logic.")
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Movement compound preset"), {
      target: {
        value: "semantic-standing-ground-walk-not-dash-compound"
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Load movement compound preset"
      })
    );

    expect(screen.getByLabelText("Target direction")).toHaveProperty("value", "6");
    const queryPreview = screen.getByLabelText("Pro query summary");
    expect(
      within(queryPreview).getByText(
        /grounded_movements\.standing\.ground\.tap_jump_off = Walk/
      )
    ).toBeTruthy();
    expect(
      within(queryPreview).getByText(
        /grounded_movements\.standing\.ground\.tap_jump_off != Dash/
      )
    ).toBeTruthy();
  });

  it("loads a pro-only debug preset into pro mode", async () => {
    const loadDataset: DatasetLoader = async () => createPresetFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );
    fireEvent.change(screen.getByLabelText("Preset seed"), {
      target: {
        value: "debug-near-neutral"
      }
    });

    expect(screen.getByLabelText("Selected preset seed")).toBeTruthy();
    expect(screen.getByText("Near-neutral raw window")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Load preset into pro"
      })
    );

    expect(screen.getByLabelText("Target direction")).toHaveProperty("value", "5");
    expect(screen.getByLabelText("Raw X min")).toHaveProperty("value", "120");
    expect(screen.getByLabelText("Raw Y max")).toHaveProperty("value", "136");
  });

  it("saves an active pro solver candidate into the selected editor direction", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: /8 Up/
      })
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );

    expect(screen.getByLabelText("Target direction")).toHaveProperty("value", "8");
    expect(screen.getByText("Selected 8 - Up")).toBeTruthy();
    expect(screen.getByLabelText("Current profile target").textContent).toContain(
      "Modifier 1 / 8 - Up"
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Run query"
      })
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Save assignment to Modifier 1 / 8 - Up"
      })
    );

    expect(screen.getByText("Saved Modifier 1 / 8 - Up as (0, 0).")).toBeTruthy();
    expect(screen.getByLabelText("Saved profile assignments")).toBeTruthy();
    expect(screen.getAllByText("Modifier 1").length).toBeGreaterThan(0);
    expect(screen.getAllByText("8").length).toBeGreaterThan(0);
    expect(screen.getAllByText("(0, 0)").length).toBeGreaterThan(0);
    expect(screen.getAllByText("left_stick:test").length).toBeGreaterThan(0);
    expect(screen.getAllByText("(-91, -91)").length).toBeGreaterThan(0);
  });

  it("restores persisted profile and active target after remounting", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();
    const rendered = render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Add modifier"
      })
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: /8 Up/
      })
    );
    fireEvent.change(screen.getByLabelText("Manual raw X"), {
      target: {
        value: "0"
      }
    });
    fireEvent.change(screen.getByLabelText("Manual raw Y"), {
      target: {
        value: "0"
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Apply raw coordinate"
      })
    );

    expect(screen.getByText("Saved Modifier 2 / 8 - Up as (0, 0).")).toBeTruthy();
    rendered.unmount();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText("Current profile target")).toBeTruthy();
    });
    expect(screen.getByLabelText("Current profile target").textContent).toContain(
      "Modifier 2 / 8 - Up"
    );
    expect(
      screen
        .getByRole("button", {
          name: /Modifier 2 modifier-2 1\/9 assigned/
        })
        .getAttribute("aria-pressed")
    ).toBe("true");
    expect(screen.getAllByText("(0, 0)").length).toBeGreaterThan(0);
  });

  it("resets loaded profile state when the loaded dataset id changes", async () => {
    const secondDatasetDescriptor: DatasetArtifactUrlDescriptor = {
      ...testDatasetDescriptor,
      datasetId: "second-left-stick",
      label: "Second Left Stick"
    };
    const loadDataset: DatasetLoader = async (descriptor = testDatasetDescriptor) =>
      createIndexedDatasetForId(descriptor.datasetId);
    const rendered = render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Add modifier"
      })
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: /8 Up/
      })
    );
    fireEvent.change(screen.getByLabelText("Manual raw X"), {
      target: {
        value: "0"
      }
    });
    fireEvent.change(screen.getByLabelText("Manual raw Y"), {
      target: {
        value: "0"
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Apply raw coordinate"
      })
    );

    expect(screen.getByText("Saved Modifier 2 / 8 - Up as (0, 0).")).toBeTruthy();

    rendered.rerender(
      <DatasetShell
        datasetDescriptor={secondDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect((await screen.findAllByText("second-left-stick")).length).toBeGreaterThan(
      0
    );
    expect(screen.getByLabelText("Current profile target").textContent).toContain(
      "Modifier 1 / 6 - Right"
    );
    expect(
      screen.queryByRole("button", {
        name: /Modifier 2 modifier-2/
      })
    ).toBeNull();
  });

  it("manages modifiers and scopes editor assignments to the active modifier", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    expect(screen.getByText("Profile modifiers")).toBeTruthy();
    expect(
      screen
        .getByRole("button", {
          name: /Modifier 1 modifier-1 0\/9 assigned/
        })
        .getAttribute("aria-pressed")
    ).toBe("true");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Add modifier"
      })
    );

    expect(screen.getByText("Created Modifier 2.")).toBeTruthy();
    expect(
      screen
        .getByRole("button", {
          name: /Modifier 2 modifier-2 0\/9 assigned/
        })
        .getAttribute("aria-pressed")
    ).toBe("true");

    fireEvent.change(screen.getByLabelText("Manual raw X"), {
      target: {
        value: "0"
      }
    });
    fireEvent.change(screen.getByLabelText("Manual raw Y"), {
      target: {
        value: "0"
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Apply raw coordinate"
      })
    );

    expect(screen.getByText("Saved Modifier 2 / 6 - Right as (0, 0).")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: /Modifier 1 modifier-1 0\/9 assigned/
      })
    );

    expect(
      screen
        .getByRole("button", {
          name: /6 Right Unassigned/
        })
        .getAttribute("aria-pressed")
    ).toBe("true");

    fireEvent.click(
      screen.getByRole("button", {
        name: /Modifier 2 modifier-2 1\/9 assigned/
      })
    );
    expect(screen.getAllByText("(0, 0)").length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText("Active modifier name"), {
      target: {
        value: "Angles"
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Rename active"
      })
    );
    expect(screen.getByText("Renamed Modifier 2 to Angles.")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Duplicate active"
      })
    );
    expect(screen.getByText("Duplicated Angles as Angles copy.")).toBeTruthy();
    expect(
      screen
        .getByRole("button", {
          name: /Angles copy modifier-3 1\/9 assigned/
        })
        .getAttribute("aria-pressed")
    ).toBe("true");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Delete active"
      })
    );
    expect(screen.getByRole("button", { name: "Confirm" })).toBeTruthy();
    expect(screen.queryByText("Deleted Angles copy.")).toBeNull();
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Confirm" }));
    });
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Delete active" }));
    });
    fireEvent.click(screen.getByRole("button", { name: "Delete active" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Delete active" }));
    });
    fireEvent.click(screen.getByRole("button", { name: "Delete active" }));
    fireEvent.change(screen.getByLabelText("Active modifier name"), {
      target: { value: "Angles copy edited" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Rename active" }));
    expect(screen.getByText("Renamed Angles copy to Angles copy edited.")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Confirm" })[0]!);
    await waitFor(() => {
      expect(document.activeElement).toBe(document.getElementById("material-action-status"));
    });
    expect(screen.getAllByText("Deleted Angles copy.").length).toBeGreaterThan(0);
    expect(
      screen
        .getByRole("button", {
          name: /Angles modifier-2 1\/9 assigned/
        })
        .getAttribute("aria-pressed")
    ).toBe("true");
  });

  it("saves solver candidates into the active modifier target", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Add modifier"
      })
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Run query"
      })
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Save assignment to Modifier 2 / 6 - Right"
      })
    );

    expect(screen.getByText("Saved Modifier 2 / 6 - Right as (0, 0).")).toBeTruthy();
    expect(screen.getByLabelText("Profile review").textContent).toContain(
      "Review recommended"
    );
    expect(screen.getByLabelText("Modifier comparison table")).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: /Modifier 2 modifier-2 1\/9 assigned/
      })
    ).toBeTruthy();
  });

  it("replaces an existing solver target with comparison, review feedback, and neutral export", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();
    const originalClipboard = navigator.clipboard;
    const writeText = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText
      }
    });

    try {
      render(
        <DatasetShell
          datasetDescriptor={testDatasetDescriptor}
          loadDataset={loadDataset}
        />
      );

      expect(await screen.findByText("Ready")).toBeTruthy();
      fireEvent.change(screen.getByLabelText("Manual raw X"), {
        target: {
          value: "1"
        }
      });
      fireEvent.change(screen.getByLabelText("Manual raw Y"), {
        target: {
          value: "2"
        }
      });
      fireEvent.click(
        screen.getByRole("button", {
          name: "Apply raw coordinate"
        })
      );
      expect(
        await screen.findByText(/^Saved Modifier 1 \/ .+ as \(1, 2\)\.$/)
      ).toBeTruthy();

      fireEvent.click(
        screen.getByRole("button", {
          name: "Pro"
        })
      );
      fireEvent.click(
        screen.getByRole("button", {
          name: "Run query"
        })
      );

      const comparison = await screen.findByLabelText(
        "Current and candidate assignment comparison"
      );
      expect(within(comparison).getByText("Current saved")).toBeTruthy();
      expect(within(comparison).getByText("Candidate")).toBeTruthy();
      expect(within(comparison).getByText("(1, 2)")).toBeTruthy();
      expect(within(comparison).getByText("(0, 0)")).toBeTruthy();
      expect(within(comparison).getAllByText("unavailable").length).toBeGreaterThan(0);

      fireEvent.click(
        screen.getByRole("button", {
          name: "Replace assignment for Modifier 1 / 6 - Right"
        })
      );

      expect(screen.getByText(/Replaced Modifier 1 \/ 6 - Right as \(0, 0\)\./)).toBeTruthy();
      expect(screen.getByText(/Review updated/)).toBeTruthy();
      expect(screen.getByLabelText("Profile semantic review counts").textContent).toContain(
        "Known output_id"
      );
      expect(screen.getByLabelText("Profile semantic review counts").textContent).toContain(
        "1"
      );

      fireEvent.click(
        screen.getByRole("button", {
          name: "Copy neutral Profile JSON"
        })
      );

      await waitFor(() => {
        expect(writeText).toHaveBeenCalled();
      });

      const copiedJson = writeText.mock.calls.at(-1)?.[0];
      expect(typeof copiedJson).toBe("string");
      const parsed = profileSchema.parse(JSON.parse(copiedJson as string));
      expect(parsed.modifiers[0]?.outputs_by_direction["6"]).toEqual({
        raw_x: 0,
        raw_y: 0
      });
      expect(copiedJson as string).not.toContain("semanticReview");
      expect(copiedJson as string).not.toContain("profileSemanticReview");
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
    }
  });

  it("runs source-backed target preset workflow end-to-end with read-only provenance", async () => {
    const loadDataset: DatasetLoader = async () =>
      createCommittedSemanticIndexedDataset();
    const originalClipboard = navigator.clipboard;
    const writeText = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText
      }
    });

    try {
      render(
        <DatasetShell
          datasetDescriptor={testDatasetDescriptor}
          loadDataset={loadDataset}
        />
      );

      expect(await screen.findByText("Ready")).toBeTruthy();
      expect(
        screen.getByText("Dataset provenance is informational and read-only in app UI.")
      ).toBeTruthy();
      expect(
        screen.getAllByText(
          "Candidate inventory is review-only and non-promoting; promotion authority remains outside app UI."
        ).length
      ).toBeGreaterThan(0);
      expect(screen.queryByRole("button", { name: /\bpromote\b/i })).toBeNull();

      fireEvent.click(
        screen.getByRole("button", {
          name: "Pro"
        })
      );
      fireEvent.click(
        screen.getByRole("button", {
          name: "Apply selected preset"
        })
      );
      fireEvent.click(
        screen.getByRole("button", {
          name: "Run query"
        })
      );

      expect(screen.getByLabelText("Pro candidate table")).toBeTruthy();
      expect(screen.getByText("Create assignment")).toBeTruthy();
      expect(
        screen.getByText(
          "Saving will create a new assignment at this modifier and direction."
        )
      ).toBeTruthy();

      fireEvent.click(
        await screen.findByRole("button", {
          name: /^(Save assignment to|Replace assignment for) Modifier 1 \/ [1-9]/
        })
      );

      expect(screen.getByText(/^Saved Modifier 1 \/ [1-9] - /)).toBeTruthy();
      expect(screen.getByLabelText("Export readiness summary").textContent).toContain(
        "App-owned neutral Profile JSON"
      );
      expect(screen.getByLabelText("Saved profile assignments")).toBeTruthy();
      const exportSummary = screen.getByLabelText("Profile export summary");
      expect(exportSummary.textContent).toMatch(/Assigned directions\s*[1-9]/);

      fireEvent.click(
        screen.getByRole("button", {
          name: "Run query"
        })
      );

      expect(screen.getByText("Replace existing assignment")).toBeTruthy();
      expect(
        screen.getByText(
          "Saving will replace the current assignment at this modifier and direction."
        )
      ).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", {
          name: /^(Save assignment to|Replace assignment for) Modifier 1 \/ [1-9]/
        })
      );
      expect(screen.getByText(/^Replaced Modifier 1 \/ [1-9] - /)).toBeTruthy();

      const assignmentPanel = screen.getByLabelText("Saved profile assignments");
      fireEvent.click(
        within(assignmentPanel).getByRole("button", {
          name: /^Edit Modifier 1 \/ [1-9] assignment$/
        })
      );
      expect(
        screen.getByText(
          /^Editing Modifier 1 \/ [1-9] - .* Apply a raw coordinate or save a candidate to replace it\.$/
        )
      ).toBeTruthy();

      fireEvent.click(
        within(assignmentPanel).getByRole("button", {
          name: "Clear assignments for Modifier 1"
        })
      );
      fireEvent.click(screen.getAllByRole("button", { name: "Confirm" })[0]!);
      expect(
        screen.getAllByText("Cleared all assignments for Modifier 1.").length
      ).toBeGreaterThan(0);
      expectEmptyAssignmentsState();

      fireEvent.click(
        screen.getByRole("button", {
          name: "Run query"
        })
      );
      fireEvent.click(
        await screen.findByRole("button", {
          name: /^(Save assignment to|Replace assignment for) Modifier 1 \/ [1-9]/
        })
      );

      const reassignedPanel = screen.getByLabelText("Saved profile assignments");
      fireEvent.click(
        within(reassignedPanel).getByRole("button", {
          name: /^Remove Modifier 1 \/ [1-9] assignment$/
        })
      );
      expect(screen.getByText(/^Removed Modifier 1 \/ [1-9] - /)).toBeTruthy();
      expectEmptyAssignmentsState();

      fireEvent.click(
        screen.getByRole("button", {
          name: "Run query"
        })
      );
      fireEvent.click(
        await screen.findByRole("button", {
          name: /^(Save assignment to|Replace assignment for) Modifier 1 \/ [1-9]/
        })
      );
      fireEvent.click(
        screen.getByRole("button", {
          name: "Copy neutral Profile JSON"
        })
      );

      await waitFor(() => {
        expect(writeText).toHaveBeenCalled();
      });

      const copiedJson = writeText.mock.calls.at(-1)?.[0];
      expect(typeof copiedJson).toBe("string");
      expect(copiedJson as string).not.toContain("semanticReview");
      expect(copiedJson as string).not.toContain("profileSemanticReview");
      expect(copiedJson as string).not.toContain("output_id");
      expect(copiedJson as string).not.toContain("effective");
      const parsed = profileSchema.parse(JSON.parse(copiedJson as string));
      expect(parsed.profile_format_version).toBe(1);
      expect(parsed.controller_family).toBe("rectangle");
      const activeModifier = parsed.modifiers.find(
        (modifier) => modifier.modifier_id === "modifier-1"
      );
      expect(activeModifier).toBeDefined();
      expect(Object.values(activeModifier?.outputs_by_direction ?? {}).length).toBe(1);
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
    }
  }, 30_000);

  it("keeps pro target and selected editor cell synchronized both ways", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: /5 Neutral/
      })
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );

    expect(screen.getByLabelText("Target direction")).toHaveProperty("value", "5");
    fireEvent.change(screen.getByLabelText("Target direction"), {
      target: {
        value: "9"
      }
    });

    expect(screen.getByText("Selected 9 - Up-right")).toBeTruthy();
    expect(
      screen
        .getByRole("button", {
          name: /9 Up-right/
        })
        .getAttribute("aria-pressed")
    ).toBe("true");
  });

  it("manually assigns, replaces, and clears the neutral direction", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: /5 Neutral/
      })
    );
    fireEvent.change(screen.getByLabelText("Manual raw X"), {
      target: {
        value: "0"
      }
    });
    fireEvent.change(screen.getByLabelText("Manual raw Y"), {
      target: {
        value: "0"
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Apply raw coordinate"
      })
    );

    expect(screen.getByText("Saved Modifier 1 / 5 - Neutral as (0, 0).")).toBeTruthy();
    expect(screen.getAllByText("left_stick:test").length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText("Manual raw X"), {
      target: {
        value: "300"
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Apply raw coordinate"
      })
    );

    expect(
      screen.getByText("Raw X must be a whole number from 0 to 255.")
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Manual raw X"), {
      target: {
        value: "1"
      }
    });
    fireEvent.change(screen.getByLabelText("Manual raw Y"), {
      target: {
        value: "2"
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Apply raw coordinate"
      })
    );

    expect(screen.getByText("Replaced Modifier 1 / 5 - Neutral as (1, 2).")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Clear assignment"
      })
    );

    expect(screen.getByText("Cleared Modifier 1 / 5 - Neutral.")).toBeTruthy();
  });

  it("manages saved assignments through edit/remove/clear actions and keeps export JSON neutral", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();
    const originalClipboard = navigator.clipboard;
    const writeText = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText
      }
    });

    try {
      render(
        <DatasetShell
          datasetDescriptor={testDatasetDescriptor}
          loadDataset={loadDataset}
        />
      );

      expect(await screen.findByText("Ready")).toBeTruthy();

      fireEvent.change(screen.getByLabelText("Import profile JSON"), {
        target: {
          value: JSON.stringify({
            profile_id: "editable-profile",
            profile_format_version: 1,
            controller_family: "rectangle",
            dataset_id: "test-left-stick",
            modifiers: [
              {
                modifier_id: "modifier-1",
                label: "Modifier 1",
                outputs_by_direction: {
                  "5": {
                    raw_x: 0,
                    raw_y: 0
                  },
                  "6": {
                    raw_x: 1,
                    raw_y: 2
                  }
                },
                symmetry_mode: "NONE"
              },
              {
                modifier_id: "modifier-2",
                label: "Modifier 2",
                outputs_by_direction: {
                  "9": {
                    raw_x: 10,
                    raw_y: 11
                  }
                },
                symmetry_mode: "NONE"
              }
            ]
          })
        }
      });
      fireEvent.click(
        screen.getByRole("button", {
          name: "Import JSON"
        })
      );
      fireEvent.click(screen.getAllByRole("button", { name: "Confirm" })[0]!);

      let assignmentPanel = screen.getByLabelText("Saved profile assignments");
      expect(within(assignmentPanel).getByText("Showing 3 of 3 assignments.")).toBeTruthy();

      fireEvent.click(
        within(assignmentPanel).getByRole("button", {
          name: "Remove Modifier 1 / 6 assignment"
        })
      );

      expect(screen.getByText("Removed Modifier 1 / 6 - Right.")).toBeTruthy();
      assignmentPanel = screen.getByLabelText("Saved profile assignments");
      expect(within(assignmentPanel).getByText("Showing 2 of 2 assignments.")).toBeTruthy();

      fireEvent.click(
        within(assignmentPanel).getByRole("button", {
          name: "Edit Modifier 1 / 5 assignment"
        })
      );

      expect(screen.getByText("Selected 5 - Neutral")).toBeTruthy();
      fireEvent.change(screen.getByLabelText("Manual raw X"), {
        target: {
          value: "7"
        }
      });
      fireEvent.change(screen.getByLabelText("Manual raw Y"), {
        target: {
          value: "8"
        }
      });
      fireEvent.click(
        screen.getByRole("button", {
          name: "Apply raw coordinate"
        })
      );

      expect(screen.getByText("Replaced Modifier 1 / 5 - Neutral as (7, 8).")).toBeTruthy();

      assignmentPanel = screen.getByLabelText("Saved profile assignments");
      fireEvent.click(
        within(assignmentPanel).getByRole("button", {
          name: "Clear assignments for Modifier 1"
        })
      );
      expect(within(assignmentPanel).getByText("Showing 2 of 2 assignments.")).toBeTruthy();
      await waitFor(() => {
        expect(document.activeElement).toBe(screen.getByRole("button", { name: "Confirm" }));
      });
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      await waitFor(() => {
        expect(document.activeElement).toBe(
          within(assignmentPanel).getByRole("button", { name: "Clear assignments for Modifier 1" })
        );
      });
      fireEvent.click(
        within(assignmentPanel).getByRole("button", {
          name: "Clear assignments for Modifier 1"
        })
      );
      fireEvent.keyDown(document, { key: "Escape" });
      await waitFor(() => {
        expect(document.activeElement).toBe(
          within(assignmentPanel).getByRole("button", { name: "Clear assignments for Modifier 1" })
        );
      });
      expect(document.getElementById("clear-modifier-assignments-modifier-1")).toBe(
        within(assignmentPanel).getByRole("button", {
          name: "Clear assignments for Modifier 1"
        })
      );
      fireEvent.click(
        within(assignmentPanel).getByRole("button", {
          name: "Clear assignments for Modifier 1"
        })
      );
      fireEvent.click(
        screen.getByRole("button", {
          name: /Modifier 2 modifier-2 1\/9 assigned/
        })
      );
      fireEvent.change(screen.getByLabelText("Manual raw X"), {
        target: { value: "21" }
      });
      fireEvent.change(screen.getByLabelText("Manual raw Y"), {
        target: { value: "22" }
      });
      fireEvent.click(screen.getByRole("button", { name: "Apply raw coordinate" }));
      expect(screen.getByText("Saved Modifier 2 / 5 - Neutral as (21, 22).")).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", {
          name: /Modifier 1 modifier-1 \d+\/9 assigned/
        })
      );
      const pendingClear = screen.getByRole("group", { name: "Confirm clearing Modifier 1" });
      fireEvent.click(within(pendingClear).getByRole("button", { name: "Confirm" }));
      await waitFor(() => {
        expect(document.activeElement).toBe(document.getElementById("material-action-status"));
      });
      expect(
        screen.getAllByText("Cleared all assignments for Modifier 1.").length
      ).toBeGreaterThan(0);
      assignmentPanel = screen.getByLabelText("Saved profile assignments");
      expect(within(assignmentPanel).getByText("Showing 2 of 2 assignments.")).toBeTruthy();

      fireEvent.click(
        within(assignmentPanel).getByRole("button", {
          name: "Clear assignments for Modifier 2"
        })
      );
      fireEvent.click(screen.getAllByRole("button", { name: "Confirm" })[0]!);
      expect(screen.getAllByText("Cleared all assignments for Modifier 2.").length).toBeGreaterThan(0);
      expectEmptyAssignmentsState();
      expect(
        screen.getByRole("button", {
          name: "Download neutral Profile JSON"
        })
      ).toHaveProperty("disabled", false);

      fireEvent.click(
        screen.getByRole("button", {
          name: "Copy neutral Profile JSON"
        })
      );

      await waitFor(() => {
        expect(writeText).toHaveBeenCalled();
      });

      const copiedJson = writeText.mock.calls.at(-1)?.[0];
      expect(typeof copiedJson).toBe("string");

      const parsed = profileSchema.parse(JSON.parse(copiedJson as string));
      expect(parsed.modifiers).toHaveLength(2);
      expect(parsed.modifiers.map((modifier) => modifier.outputs_by_direction)).toEqual([
        {},
        {}
      ]);
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
    }
  });

  it("mirrors, swaps, and copies paired directions from the modifier editor", async () => {
    const loadDataset: DatasetLoader = async () => createSymmetryFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    expect(screen.getAllByText("4 - Left").length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText("Manual raw X"), {
      target: {
        value: "200"
      }
    });
    fireEvent.change(screen.getByLabelText("Manual raw Y"), {
      target: {
        value: "128"
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Apply raw coordinate"
      })
    );

    expect(screen.getByText("Saved Modifier 1 / 6 - Right as (200, 128).")).toBeTruthy();
    expect(screen.getByText("(40, 128)")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Mirror to pair"
      })
    );

    expect(
      screen.getByText("Mirrored Modifier 1 / 6 - Right to 4 - Left as (40, 128).")
    ).toBeTruthy();
    expect(screen.getByText("Selected 4 - Left")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );
    expect(screen.getByLabelText("Target direction")).toHaveProperty("value", "4");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Swap pair"
      })
    );
    expect(
      await screen.findByText("Swapped Modifier 1 / 4 - Left and 6 - Right.")
    ).toBeTruthy();
    expect(screen.getByText("Selected 4 - Left")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Copy to pair"
      })
    );
    expect(
      await screen.findByText("Copied Modifier 1 / 4 - Left to 6 - Right.")
    ).toBeTruthy();
    expect(screen.getByText("Selected 6 - Right")).toBeTruthy();
  });

  it("locks an equivalent raw source from the advanced inspection panel", async () => {
    const loadDataset: DatasetLoader = async () => createSymmetryFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Run query"
      })
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: /\(40, 128\).*left_stick:left/s
      })
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "(41, 128)"
      })
    );

    expect(screen.getByText("Raw (41, 128)")).toBeTruthy();
    expect(screen.getAllByText("left_stick:left").length).toBeGreaterThan(0);
  });

  it("changes semantic map and outcome filter from inspection actions", async () => {
    const loadDataset: DatasetLoader = async () => createSemanticFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Run query"
      })
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: /\(200, 128\).*left_stick:right/s
      })
    );

    const semanticMatrix = screen.getByLabelText("Semantic outcome matrix");
    expect(within(semanticMatrix).getAllByRole("button", { name: "Show map" }).length).toBeGreaterThan(
      0
    );
    expect(
      within(semanticMatrix).getAllByRole("button", { name: "Filter outcome" }).length
    ).toBeGreaterThan(0);
    const attackOutcome = within(semanticMatrix).getByText("F-Tilt");
    const attackRow = attackOutcome.closest("article");
    expect(attackRow).toBeTruthy();
    expect(attackRow!.querySelector("details")).toBeNull();
    expect(within(attackRow!).getByText(/attack .*GROUNDED/)).toBeTruthy();

    fireEvent.click(
      within(attackRow as HTMLElement).getByRole("button", { name: "Show map" })
    );
    await waitFor(() => {
      expect(
        within(screen.getByLabelText("Viewer stack")).getByLabelText("Map")
      ).toHaveProperty("value", "attack.forward");
    });

    fireEvent.click(
      within(attackRow as HTMLElement).getByRole("button", {
        name: "Filter outcome"
      })
    );
    expect(screen.getByLabelText("F-Tilt")).toHaveProperty("checked", true);
    expect(screen.getByLabelText("Jab")).toHaveProperty("checked", false);
  });

  it("keeps the final semantic outcome selected and explains how to hide regions", async () => {
    const loadDataset: DatasetLoader = async () => createSemanticFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    const walk = screen.getByLabelText("Walk") as HTMLInputElement;
    const noAction = screen.getByLabelText("No Action") as HTMLInputElement;
    expect(walk.checked).toBe(true);
    expect(noAction.checked).toBe(true);

    fireEvent.click(walk);
    expect(walk.checked).toBe(false);
    expect(noAction.checked).toBe(true);

    const guidance =
      "Keep at least one outcome selected. To hide all regions, turn off Show regions.";
    expect(screen.getByText(guidance)).toBeTruthy();
    expect(noAction.getAttribute("aria-disabled")).toBe("true");
    expect(noAction.getAttribute("aria-describedby")).toBe(
      "semantic-filter-guidance"
    );
    expect(noAction.disabled).toBe(false);

    noAction.focus();
    expect(document.activeElement).toBe(noAction);
    const spaceEvent = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: " "
    });
    noAction.dispatchEvent(spaceEvent);
    expect(spaceEvent.defaultPrevented).toBe(true);
    fireEvent.keyUp(noAction, { key: " " });
    expect(noAction.checked).toBe(true);

    fireEvent.click(noAction);
    expect(noAction.checked).toBe(true);
    expect(walk.checked).toBe(false);

    fireEvent.click(screen.getByLabelText("Show regions"));
    expect(screen.getByLabelText("Show regions")).toHaveProperty(
      "checked",
      false
    );

    fireEvent.click(walk);
    expect(walk.checked).toBe(true);
    expect(noAction.checked).toBe(true);
    expect(screen.queryByText(guidance)).toBeNull();
  });

  it("pairs raw and effective counts with the outcome in one table", async () => {
    const loadDataset: DatasetLoader = async () => createSemanticFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );

    const viewerStack = screen.getByLabelText("Viewer stack");
    expect(within(viewerStack).getByLabelText("Walk")).toHaveProperty(
      "checked",
      true
    );
    const legend = within(viewerStack).getByLabelText("Semantic outcome legend");
    expect(legend.querySelector("details")).toBeNull();
    expect(within(legend).getByText("Raw coordinates")).toBeTruthy();
    expect(within(legend).getByText("Effective outputs")).toBeTruthy();
    const cells = within(legend).getByText("Walk").closest("tr")!.querySelectorAll("td");
    expect(cells).toHaveLength(2);
    for (const cell of cells) expect(cell.textContent).toMatch(/^[0-9,]+$/);
  });

  it("keeps neutral explicit and excludes it from pair actions", async () => {
    const loadDataset: DatasetLoader = async () => createSymmetryFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: /5 Neutral/
      })
    );

    expect(screen.getAllByText("Neutral has no mirrored direction.").length).toBeGreaterThan(0);
    expect(
      screen.getByText(
        "Neutral is a normal 9-way profile slot. It stores raw coordinates and has no horizontal mirror pair."
      )
    ).toBeTruthy();
    expect(screen.getByText("Neutral only")).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: "Mirror to pair"
      })
    ).toHaveProperty("disabled", true);
    expect(
      screen.getByRole("button", {
        name: "Copy to pair"
      })
    ).toHaveProperty("disabled", true);
    expect(
      screen.getByRole("button", {
        name: "Swap pair"
      })
    ).toHaveProperty("disabled", true);
  });

  it("runs the simplified preset flow and points users toward export", async () => {
    const loadDataset: DatasetLoader = async () => createPresetFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    expect(screen.getByText("Simplified mode")).toBeTruthy();
    expect(screen.getAllByText("Strong right modifier").length).toBeGreaterThan(0);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Run selected target"
      })
    );

    expect(await screen.findByText("Recommended coordinate")).toBeTruthy();
    expect(screen.getByText(/Top-ranked feasible candidate for Strong right\./)).toBeTruthy();
    expect(screen.getAllByText("Strong right modifier").length).toBeGreaterThan(0);
    expect(screen.getByText("Feasible matches: 2")).toBeTruthy();
    expect(screen.getAllByText("(200, 128)").length).toBeGreaterThan(0);
    expect(screen.getAllByText("(110, 0)").length).toBeGreaterThan(0);
    expect(
      screen.getAllByText("left_stick:right-strong").length
    ).toBeGreaterThan(0);
    expect(screen.getByText("Why this candidate matches")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Save assignment to Modifier 1 / 6 - Right"
      })
    );

    expect(screen.getByText("Saved Modifier 1 / 6 - Right as (200, 128).")).toBeTruthy();
    expect(screen.getByText("Saved raw (200, 128) to Modifier 1 / 6 - Right.")).toBeTruthy();
    expect(screen.getByText("Created assignment.")).toBeTruthy();
    expect(screen.getByLabelText("Current profile target").textContent).toContain(
      "(200, 128)"
    );
    expect(screen.getByLabelText("Profile review").textContent).toContain(
      "1 assignment saved as raw profile coordinates."
    );
    expect(
      screen.getAllByRole("link", {
        name: "Review/export profile"
      }).length
    ).toBeTruthy();
    expect(
      screen.getByRole("link", {
        name: "Choose another direction"
      })
    ).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: "Download neutral Profile JSON"
      })
    ).toBeTruthy();
  });

  it("runs the simplified source-backed happy path while keeping advanced disclosures collapsed", async () => {
    const loadDataset: DatasetLoader = async () =>
      createCommittedSemanticIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    expect(screen.getByText("Simplified mode")).toBeTruthy();

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    const advancedTools = screen.getByLabelText("Advanced inspection and maps");
    expect(advancedTools).toHaveProperty("open", false);
    expect(
      sourceBackedSection.compareDocumentPosition(advancedTools) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    const manualEditorDisclosure = screen.getByLabelText("Manual profile editor");
    expect(manualEditorDisclosure).toHaveProperty("open", false);

    fireEvent.click(
      within(sourceBackedSection).getByRole("button", {
        name: /No-smash: Grounded Attack Standing Neutral/
      })
    );
    const selectedSourceBackedSummary = screen.getByLabelText(
      "Selected source-backed target summary"
    );
    expect(
      within(selectedSourceBackedSummary).getByText(
        "No-smash: Grounded Attack Standing Neutral"
      )
    ).toBeTruthy();
    expect(within(selectedSourceBackedSummary).getByText("No-smash")).toBeTruthy();
    expect(
      selectedSourceBackedSummary.textContent
    ).toContain("Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK");

    const sourceBackedDetails = screen.getByLabelText(
      "Source-backed target details"
    );
    expect(sourceBackedDetails).toHaveProperty("open", false);
    fireEvent.click(within(sourceBackedDetails).getByText("Source and boundary details"));
    expect(sourceBackedDetails).toHaveProperty("open", true);
    expect(sourceBackedDetails.textContent).toContain(
      "No-smash remains scoped to Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK."
    );
    expect(sourceBackedDetails.textContent).toContain(
      "No source-backed target here is no-strong-input."
    );
    expect(sourceBackedDetails.textContent).not.toMatch(
      /blocked until rule-compiled exact clean validation|blocked because .*shadowed visual artifact/i
    );

    fireEvent.click(screen.getByRole("button", { name: "Run selected target" }));

    const recommendedPanel = await screen.findByLabelText("Recommended coordinate");
    expect(within(recommendedPanel).getByText("Run source-backed target")).toBeTruthy();
    expect(
      within(recommendedPanel).getByText(
        "No-smash: Grounded Attack Standing Neutral"
      )
    ).toBeTruthy();
    expect(within(recommendedPanel).getByText("Dataset output_id")).toBeTruthy();
    expect(within(recommendedPanel).getByText("Dataset effective X/Y")).toBeTruthy();
    expect(within(recommendedPanel).getByText("output_id equivalence")).toBeTruthy();
    expect(recommendedPanel.textContent).toContain(
      "Hard constraints, all mandatory:"
    );
    expect(recommendedPanel.textContent).toContain(
      "Soft objectives, ranking only:"
    );
    expect(recommendedPanel.textContent).toContain(
      "Source-backed hard requirements matched"
    );
    expect(recommendedPanel.textContent).toContain("Ranking objectives only:");
    expect(recommendedPanel.textContent).not.toMatch(
      /blocked until rule-compiled exact clean validation|blocked because .*shadowed visual artifact/i
    );
    const candidateList = screen.getByLabelText("Simplified candidate list");
    expect(within(candidateList).getAllByRole("button").length).toBeGreaterThan(0);
    expect(
      within(candidateList).getAllByText("Rank / raw coordinate").length
    ).toBeGreaterThan(
      0
    );
    expect(
      within(candidateList).getAllByText("Dataset output_id").length
    ).toBeGreaterThan(0);
    expect(
      within(candidateList).getAllByText("Dataset effective X/Y").length
    ).toBeGreaterThan(0);
    expect(
      within(candidateList).getAllByText("Ranking score").length
    ).toBeGreaterThan(0);
    expect(screen.getByText("Hard constraints (must pass)")).toBeTruthy();
    expect(screen.getByText("Soft objectives (ranking only)")).toBeTruthy();
    expect(
      screen.getByText("Source-backed semantic requirement status")
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Save assignment to Modifier 1 / 5 - Neutral"
      })
    );

    expect(screen.getByText(/^Saved Modifier 1 \/ 5 - Neutral as \(/)).toBeTruthy();
    expect(
      screen.getByText(/^Saved raw \([-0-9]+, [-0-9]+\) to Modifier 1 \/ 5 - Neutral\.$/)
    ).toBeTruthy();
    expect(screen.getByText("Created assignment.")).toBeTruthy();
    expect(screen.getByLabelText("Current profile target").textContent).toContain(
      "Modifier 1 / 5 - Neutral"
    );
    expect(screen.getByLabelText("Current profile target").textContent).not.toContain(
      "Unassigned"
    );
    expect(advancedTools).toHaveProperty("open", false);
    expect(
      screen.getByRole("button", {
        name: "Download neutral Profile JSON"
      })
    ).toHaveProperty("disabled", false);
    expect(
      screen.getByLabelText("Profile export summary").textContent
    ).toContain(
      "Download and copy use the existing app-owned neutral Profile JSON payload with raw coordinates only."
    );

    const assignmentPanel = screen.getByLabelText("Saved profile assignments");
    expect(within(assignmentPanel).getByText("Raw")).toBeTruthy();
    expect(within(assignmentPanel).getByText("Output")).toBeTruthy();
    expect(within(assignmentPanel).getByText("Effective")).toBeTruthy();
    fireEvent.click(within(assignmentPanel).getByText("Semantic review"));
    expect(within(assignmentPanel).getByText("Resolved output_id")).toBeTruthy();
    expect(
      within(assignmentPanel).getByText(
        "Source-backed memberships by promoted source context"
      )
    ).toBeTruthy();
    expect(assignmentPanel.textContent).toMatch(
      /Excluded by no-smash membership|No-smash source did not exclude this output_id/
    );
    expect(assignmentPanel.textContent).toContain(
      "Missing or not-matched entries do not reject raw coordinates or change the neutral Profile JSON export."
    );
    expect(assignmentPanel.textContent).not.toMatch(
      /blocked until rule-compiled exact clean validation|blocked because .*shadowed visual artifact/i
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );

    const developerReports = await screen.findByLabelText(
      "Developer/debug reports"
    );
    expect(developerReports).toHaveProperty("open", false);
  }, 15_000);

  it("locks the current no-smash single-slot save and neutral export shape", async () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const loadDataset: DatasetLoader = async () => dataset;
    const originalClipboard = navigator.clipboard;
    const writeText = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText
      }
    });

    try {
      render(
        <DatasetShell
          datasetDescriptor={testDatasetDescriptor}
          loadDataset={loadDataset}
        />
      );

      expect(await screen.findByText("Ready")).toBeTruthy();

      fireEvent.click(
        screen.getByRole("button", {
          name: /No-smash: Grounded Attack Standing Neutral/
        })
      );
      fireEvent.click(screen.getByRole("button", { name: "Run selected target" }));

      const recommendedPanel = await screen.findByLabelText("Recommended coordinate");
      expect(within(recommendedPanel).getAllByText("(0, 11)").length).toBeGreaterThan(
        0
      );

      fireEvent.click(
        screen.getByRole("button", {
          name: "Save assignment to Modifier 1 / 5 - Neutral"
        })
      );

      expect(screen.getByText("Saved Modifier 1 / 5 - Neutral as (0, 11).")).toBeTruthy();
      expect(
        screen.getByText("Saved raw (0, 11) to Modifier 1 / 5 - Neutral.")
      ).toBeTruthy();
      expect(screen.getByText("Created assignment.")).toBeTruthy();

      fireEvent.click(
        screen.getByRole("button", {
          name: "Copy neutral Profile JSON"
        })
      );

      await waitFor(() => {
        expect(writeText).toHaveBeenCalled();
      });

      const copiedJson = writeText.mock.calls.at(-1)?.[0];
      expect(copiedJson).toBe(`{
  "profile_id": "senscope-profile-${dataset.datasetId}",
  "profile_format_version": 1,
  "controller_family": "rectangle",
  "dataset_id": "${dataset.datasetId}",
  "modifiers": [
    {
      "modifier_id": "modifier-1",
      "label": "Modifier 1",
      "outputs_by_direction": {
        "5": {
          "raw_x": 0,
          "raw_y": 11
        }
      },
      "symmetry_mode": "NONE"
    }
  ],
  "notes": [
    "Neutral Senscope profile."
  ]
}
`);

      const parsed = profileSchema.parse(JSON.parse(copiedJson as string));
      expect(parsed).toEqual({
        profile_id: `senscope-profile-${dataset.datasetId}`,
        profile_format_version: 1,
        controller_family: "rectangle",
        dataset_id: dataset.datasetId,
        modifiers: [
          {
            modifier_id: "modifier-1",
            label: "Modifier 1",
            outputs_by_direction: {
              "5": {
                raw_x: 0,
                raw_y: 11
              }
            },
            symmetry_mode: "NONE"
          }
        ],
        notes: ["Neutral Senscope profile."]
      });
      expect(copiedJson as string).not.toContain("output_id");
      expect(copiedJson as string).not.toContain("effective_x");
      expect(copiedJson as string).not.toContain("solver_result");
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
    }
  });

  it("browses grouped simplified presets and saves the selected preset direction", async () => {
    const loadDataset: DatasetLoader = async () => createPresetFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Controlled" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: /Controlled up magnitude/
      })
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Run selected target"
      })
    );

    expect(await screen.findByText("Recommended coordinate")).toBeTruthy();
    expect(
      screen.getByText(
        (_content, element) =>
          element?.textContent === "Top-ranked feasible candidate for Up magnitude."
      )
    ).toBeTruthy();
    expect(screen.getByText("Feasible matches: 1")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Save assignment to Modifier 1 / 8 - Up"
      })
    );

    expect(screen.getByText("Saved Modifier 1 / 8 - Up as (128, 200).")).toBeTruthy();
  });

  it("imports profile JSON and flags dataset mismatches", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Import profile JSON"), {
      target: {
        value: JSON.stringify({
          profile_id: "imported-profile",
          profile_format_version: 1,
          controller_family: "rectangle",
          dataset_id: "other-dataset",
          modifiers: [
            {
              modifier_id: "modifier-1",
              label: "Modifier 1",
              outputs_by_direction: {
                "8": {
                  raw_x: 0,
                  raw_y: 0
                }
              },
              symmetry_mode: "NONE"
            }
          ]
        })
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Import JSON"
      })
    );
    expect(screen.queryByLabelText("Import report")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByLabelText("Import report")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Import JSON"
      })
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Confirm" })[0]!);

    expect(screen.getAllByText(/Profile JSON imported:/).length).toBeGreaterThan(0);
    const report = screen.getByLabelText("Import report");
    expectReportValue(report, "Profile ID", "imported-profile");
    expectReportValue(report, "Profile dataset", "other-dataset");
    expectReportValue(report, "Loaded dataset", "test-left-stick");
    expectReportValue(report, "Modifiers", "1");
    expectReportValue(report, "Assignments", "1");
    expectReportValue(
      report,
      "Dataset mismatch",
      "dataset-derived details unavailable; raw assignments preserved"
    );
    expect(
      screen.getAllByText(
        "Profile dataset other-dataset does not match loaded dataset test-left-stick."
      ).length
    ).toBeGreaterThan(0);
    expect(screen.getByLabelText("Profile review").textContent).toContain(
      "Dataset mismatch"
    );
    const importField = screen.getByLabelText("Import profile JSON");
    fireEvent.change(importField, {
      target: {
        value: JSON.stringify({
          profile_id: "stale-profile",
          profile_format_version: 1,
          controller_family: "rectangle",
          dataset_id: "other-dataset",
          modifiers: []
        })
      }
    });
    fireEvent.click(screen.getByRole("button", { name: "Import JSON" }));
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Confirm" }));
    });
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Import JSON" }));
    });
    fireEvent.change(importField, { target: { value: "{not json" } });
    fireEvent.click(screen.getByRole("button", { name: "Import JSON" }));
    expect(screen.getByLabelText("Import report").textContent).toContain("Profile IDimported-profile");
    expect(screen.getByLabelText("Profile summary").textContent).toContain("Dataset IDother-dataset");
    expect(
      screen.getByRole("button", {
        name: "Download neutral Profile JSON"
      })
    ).toHaveProperty("disabled", false);
    expect(screen.getAllByText("Unavailable").length).toBeGreaterThan(0);
  });

  it("reflects duplicate raw and same effective diagnostics in profile review", async () => {
    const loadDataset: DatasetLoader = async () => createSymmetryFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Import profile JSON"), {
      target: {
        value: JSON.stringify({
          profile_id: "duplicate-profile",
          profile_format_version: 1,
          controller_family: "rectangle",
          dataset_id: "test-left-stick",
          modifiers: [
            {
              modifier_id: "modifier-1",
              label: "Modifier 1",
              outputs_by_direction: {
                "4": {
                  raw_x: 40,
                  raw_y: 128
                },
                "5": {
                  raw_x: 200,
                  raw_y: 128
                }
              },
              symmetry_mode: "NONE"
            },
            {
              modifier_id: "modifier-2",
              label: "Modifier 2",
              outputs_by_direction: {
                "4": {
                  raw_x: 41,
                  raw_y: 128
                },
                "5": {
                  raw_x: 200,
                  raw_y: 128
                }
              },
              symmetry_mode: "NONE"
            }
          ]
        })
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Import JSON"
      })
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Confirm" })[0]!);

    const review = screen.getByLabelText("Profile review");
    expect(review.textContent).toContain("duplicate raw coordinate");
    expect(review.textContent).toContain("same effective output");
    expect(review.textContent).toContain("Review recommended");
    expect(screen.getByLabelText("Modifier comparison table").textContent).toContain(
      "Same effective output"
    );
  });

  it("renders assignment semantic inspection details in saved assignment review", async () => {
    const dataset = createCommittedSemanticDataset();
    const membership = dataset.getSemanticMembershipByMembershipId(
      "standing_grounded_movement_ground_tap_jump_off_left_stick.walk_output_ids.v1"
    );
    const outputId = membership?.output_ids[0];
    const rawCoord = outputId === undefined ? undefined : dataset.getRawSourcesForOutput(outputId)[0];

    expect(outputId).toBeDefined();
    expect(rawCoord).toBeDefined();
    const loadDataset: DatasetLoader = async () => dataset;

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Import profile JSON"), {
      target: {
        value: JSON.stringify({
          profile_id: "semantic-review-profile",
          profile_format_version: 1,
          controller_family: "rectangle",
          dataset_id: dataset.datasetId,
          modifiers: [
            {
              modifier_id: "modifier-1",
              label: "Modifier 1",
              outputs_by_direction: {
                "6": {
                  raw_x: rawCoord!.raw_x,
                  raw_y: rawCoord!.raw_y
                }
              },
              symmetry_mode: "NONE"
            }
          ]
        })
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Import JSON"
      })
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Confirm" })[0]!);

    expect(screen.getAllByText(/Profile JSON imported:/).length).toBeGreaterThan(0);
    const assignmentPanel = screen.getByLabelText("Saved profile assignments");
    fireEvent.click(within(assignmentPanel).getByText("Semantic review"));
    expect(assignmentPanel.textContent).toMatch(
      /Excluded by no-smash membership|No-smash source did not exclude this output_id/
    );
    const contexts = within(assignmentPanel).getByRole("group", {name:"Movement contexts"});
    fireEvent.click(within(contexts).getByRole("button", {name:/Standing .* Ground \(Tap Jump Off\)/}));
    expect(assignmentPanel.textContent).toContain(
      "standing_grounded_movement_ground_tap_jump_off_left_stick"
    );
    expect(assignmentPanel.textContent).toContain("Compound movement preset fit");

    expect(screen.getByLabelText("Profile review").textContent).toContain(
      "Semantic review uses source-backed output_id memberships to explain dataset-backed matches and gaps. It is not a legality check, no-strong-input verdict, or stateful movement judgment."
    );
    expect(
      screen.getByRole("button", {
        name: "Download neutral Profile JSON"
      })
    ).toHaveProperty("disabled", false);
  });

  it("degrades modifier comparison details on dataset mismatch", async () => {
    const loadDataset: DatasetLoader = async () => createSymmetryFriendlyDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Import profile JSON"), {
      target: {
        value: JSON.stringify({
          profile_id: "mismatch-comparison-profile",
          profile_format_version: 1,
          controller_family: "rectangle",
          dataset_id: "other-dataset",
          modifiers: [
            {
              modifier_id: "modifier-1",
              label: "Modifier 1",
              outputs_by_direction: {
                "6": {
                  raw_x: 200,
                  raw_y: 128
                }
              },
              symmetry_mode: "NONE"
            },
            {
              modifier_id: "modifier-2",
              label: "Modifier 2",
              outputs_by_direction: {
                "6": {
                  raw_x: 40,
                  raw_y: 128
                }
              },
              symmetry_mode: "NONE"
            }
          ]
        })
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Import JSON"
      })
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Confirm" })[0]!);

    expect(screen.getByLabelText("Modifier comparison table").textContent).toContain(
      "dataset mismatch; raw assignments preserved, effective comparison unavailable."
    );
  });

  it("imports multi-direction profile JSON into the modifier editor", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Import profile JSON"), {
      target: {
        value: JSON.stringify({
          profile_id: "imported-profile",
          profile_format_version: 1,
          controller_family: "rectangle",
          dataset_id: "test-left-stick",
          modifiers: [
            {
              modifier_id: "modifier-1",
              label: "Modifier 1",
              outputs_by_direction: {
                "5": {
                  raw_x: 0,
                  raw_y: 0
                },
                "9": {
                  raw_x: 0,
                  raw_y: 0
                }
              },
              symmetry_mode: "NONE"
            }
          ]
        })
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Import JSON"
      })
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Confirm" })[0]!);

    expect(screen.getAllByText(/Profile JSON imported:/).length).toBeGreaterThan(0);
    const report = screen.getByLabelText("Import report");
    expectReportValue(report, "Profile dataset", "test-left-stick");
    expectReportValue(report, "Modifiers", "1");
    expectReportValue(report, "Assignments", "2");
    fireEvent.click(
      screen.getByRole("button", {
        name: /9 Up-right/
      })
    );
    expect(screen.getByText("Selected 9 - Up-right")).toBeTruthy();
    expect(screen.getByLabelText("Current profile target").textContent).toContain(
      "Modifier 1 / 9 - Up-right"
    );
    expect(screen.getAllByText("left_stick:test").length).toBeGreaterThan(0);
  });

  it("reports zero-modifier import repair without changing the profile schema", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Import profile JSON"), {
      target: {
        value: JSON.stringify({
          profile_id: "empty-profile",
          profile_format_version: 1,
          controller_family: "rectangle",
          dataset_id: "test-left-stick",
          modifiers: []
        })
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Import JSON"
      })
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Confirm" })[0]!);

    const report = screen.getByLabelText("Import report");
    expectReportValue(report, "Profile ID", "empty-profile");
    expectReportValue(report, "Modifiers", "1");
    expectReportValue(report, "Assignments", "0");
    expectReportValue(report, "Repaired", "zero-modifier profile");
    expect(
      screen.getAllByText(/Repaired imported profile with a default modifier./)
    ).toBeTruthy();
  });

  it("shows copy JSON fallback when clipboard writing is unavailable", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();
    const originalClipboard = navigator.clipboard;

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined
    });

    try {
      render(
        <DatasetShell
          datasetDescriptor={testDatasetDescriptor}
          loadDataset={loadDataset}
        />
      );

      expect(await screen.findByText("Ready")).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", {
          name: "Copy neutral Profile JSON"
        })
      );

      expect(
        await screen.findByText(
          "Neutral Profile JSON copy unavailable in this browser. Use Download neutral Profile JSON instead."
        )
      ).toBeTruthy();
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
    }
  });

  it("shows copy JSON fallback when clipboard writing rejects", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();
    const originalClipboard = navigator.clipboard;
    const writeText = vi.fn().mockRejectedValue(new Error("clipboard write failed"));

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText }
    });

    try {
      render(
        <DatasetShell
          datasetDescriptor={testDatasetDescriptor}
          loadDataset={loadDataset}
        />
      );

      expect(await screen.findByText("Ready")).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", {
          name: "Copy neutral Profile JSON"
        })
      );

      expect(
        await screen.findByText(
          "Neutral Profile JSON copy failed. Use Download neutral Profile JSON instead."
        )
      ).toBeTruthy();
      expect(writeText).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
    }
  });

  it("keeps neutral profile export and copy actions working", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();
    const originalClipboard = navigator.clipboard;
    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    const createObjectURL = vi.fn((blob: Blob) => {
      void blob;
      return "blob:test-profile";
    });
    const revokeObjectURL = vi.fn();
    const writeText = vi.fn().mockResolvedValue(undefined);
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL
    });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText
      }
    });

    try {
      render(
        <DatasetShell
          datasetDescriptor={testDatasetDescriptor}
          loadDataset={loadDataset}
        />
      );

      expect(await screen.findByText("Ready")).toBeTruthy();
      fireEvent.click(screen.getByText("Preview current neutral Profile JSON"));
      expect(
        screen.getByText(
          "This preview matches the current neutral download: schema fields plus raw coordinates only."
        )
      ).toBeTruthy();
      expect(
        within(screen.getByLabelText("Profile export summary")).getAllByText(
          "senscope-profile-test-left-stick.json"
        ).length
      ).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", {
          name: "Download neutral Profile JSON"
        })
      );

      expect(
        await screen.findByText(
          "Downloaded app-owned neutral Profile JSON (0 assigned directions) as senscope-profile-test-left-stick.json."
        )
      ).toBeTruthy();
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      const downloadedBlob = createObjectURL.mock.calls[0]?.[0];
      expect(downloadedBlob).toBeInstanceOf(Blob);
      if (downloadedBlob === undefined) {
        throw new Error("expected profile export blob");
      }
      const expectedProfilePayload = {
        profile_id: "senscope-profile-test-left-stick",
        profile_format_version: 1,
        controller_family: "rectangle",
        dataset_id: "test-left-stick",
        modifiers: [
          {
            modifier_id: "modifier-1",
            label: "Modifier 1",
            outputs_by_direction: {},
            symmetry_mode: "NONE"
          }
        ],
        notes: ["Neutral Senscope profile."]
      };
      expect(downloadedBlob.size).toBe(
        new Blob([`${JSON.stringify(expectedProfilePayload, null, 2)}\n`], {
          type: "application/json"
        }).size
      );
      expect(anchorClick).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:test-profile");

      fireEvent.click(
        screen.getByRole("button", {
          name: "Copy neutral Profile JSON"
        })
      );

      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith(
          expect.stringContaining("\"profile_id\"")
        );
      });
      const copiedJson = writeText.mock.calls.at(-1)?.[0];
      expect(typeof copiedJson).toBe("string");
      const copiedProfile = profileSchema.parse(JSON.parse(copiedJson as string));
      expect(copiedProfile).toEqual(expectedProfilePayload);
      expect(Object.keys(JSON.parse(copiedJson as string))).toEqual([
        "profile_id",
        "profile_format_version",
        "controller_family",
        "dataset_id",
        "modifiers",
        "notes"
      ]);
      expect(copiedJson as string).not.toContain("semanticReview");
      expect(copiedJson as string).not.toContain("profileSemanticReview");
      expect(copiedJson as string).not.toContain("output_id");
      expect(
        await screen.findByText(
          "Copied app-owned neutral Profile JSON (0 assigned directions)."
        )
      ).toBeTruthy();
    } finally {
      anchorClick.mockRestore();
      Object.defineProperty(URL, "createObjectURL", {
        configurable: true,
        value: originalCreateObjectUrl
      });
      Object.defineProperty(URL, "revokeObjectURL", {
        configurable: true,
        value: originalRevokeObjectUrl
      });
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
    }
  });

  it("selects modifier and direction from inspection profile-impact rows", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Import profile JSON"), {
      target: {
        value: JSON.stringify({
          profile_id: "imported-profile",
          profile_format_version: 1,
          controller_family: "rectangle",
          dataset_id: "test-left-stick",
          modifiers: [
            {
              modifier_id: "modifier-1",
              label: "Modifier 1",
              outputs_by_direction: {
                "5": {
                  raw_x: 0,
                  raw_y: 0
                }
              },
              symmetry_mode: "NONE"
            },
            {
              modifier_id: "modifier-2",
              label: "Modifier 2",
              outputs_by_direction: {
                "9": {
                  raw_x: 0,
                  raw_y: 0
                }
              },
              symmetry_mode: "NONE"
            }
          ]
        })
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Import JSON"
      })
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Confirm" })[0]!);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Run query"
      })
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: /\(0, 0\).*left_stick:test/s
      })
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Modifier 2 / 9 - Up-right uses (0, 0)"
      })
    );

    expect(screen.getByText("Selected 9 - Up-right")).toBeTruthy();
    expect(
      screen
        .getByRole("button", {
          name: /Modifier 2 modifier-2 1\/9 assigned/
        })
        .getAttribute("aria-pressed")
    ).toBe("true");
  });

  it("reports invalid imported profile JSON", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Import profile JSON"), {
      target: {
        value: "{not json"
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Import JSON"
      })
    );

    expect(screen.getAllByText(/Profile import failed:/).length).toBeGreaterThan(0);
    expect(screen.getByRole("alert").textContent).toContain("Profile import failed:");
  });

  it("rejects restored app-local workspace state in the profile import flow", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Import profile JSON"), {
      target: {
        value: JSON.stringify({
          version: 1,
          dataset_id: "test-left-stick",
          profile: {
            profile_id: "saved-profile"
          }
        })
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Import JSON"
      })
    );

    expect(
      screen.getAllByText(
        /expected app-owned neutral Profile JSON, not restored app-local workspace state/i
      ).length
    ).toBeGreaterThan(0);
    expect(screen.getByRole("alert").textContent).toContain(
      "Use Copy neutral Profile JSON or Download neutral Profile JSON from Export actions."
    );
  });

  it("shows a no-feasible result state", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Run selected target"
      })
    );

    expect(await screen.findByText("Feasible matches: 0")).toBeTruthy();
    expect(
      screen.getByText(
        "No results: every evaluated raw coordinate failed at least one hard constraint for this target. Review the active query summary, choose another target, or switch to pro mode to relax constraints."
      )
    ).toBeTruthy();
    expect(screen.getByText("No candidate selected for explanation")).toBeTruthy();
  });

  it("shows an error state and retries with the same descriptor", async () => {
    let loadAttempt = 0;
    const loadDataset: DatasetLoader = vi.fn(
      async (_descriptor?: DatasetArtifactUrlDescriptor) => {
        loadAttempt += 1;

        if (loadAttempt === 1) {
          throw new Error("network down");
        }

        return createIndexedDataset();
      }
    );

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Load failed")).toBeTruthy();
    expect(screen.getByText("network down")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Retry"
      })
    );

    await waitFor(() => {
      expect(loadDataset).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText("Ready")).toBeTruthy();
    expect(loadDataset).toHaveBeenLastCalledWith(testDatasetDescriptor);
  });
});

function createPresetFriendlyDataset(): IndexedDataset {
  return loadIndexedDatasetBundle(
    createParsedDatasetBundle({
      manifest: {
        compiler: "test-compiler",
        compiler_version: "0.0.0",
        dataset_id: "test-left-stick",
        files: [],
        input_source: "LEFT_STICK",
        source: {
          file_count: 0,
          root: "data/source",
          total_size_bytes: 0
        },
        validation: {
          derived_metric_count: 11,
          effective_output_count: 3,
          fixture_result_count: 0,
          magnitude_mismatch_count: 0,
          raw_mapping_count: 3,
          raw_mapping_count_expected: 3
        }
      },
      effectiveOutputs: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_outputs: [
          makeOutput("left_stick:right-strong", 110, 0, 0, 110),
          makeOutput("left_stick:right-controlled", 100, 0, 0, 100),
          makeOutput("left_stick:up-strong", 0, 100, 90, 100)
        ]
      },
      rawToEffective: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        raw_to_effective: [
          makeMapping(200, 128, "left_stick:right-strong"),
          makeMapping(190, 128, "left_stick:right-controlled"),
          makeMapping(128, 200, "left_stick:up-strong")
        ]
      },
      effectiveEquivalence: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_equivalence: [
          makeEquivalence("left_stick:right-strong", 200, 128),
          makeEquivalence("left_stick:right-controlled", 190, 128),
          makeEquivalence("left_stick:up-strong", 128, 200)
        ]
      },
      derivedMetrics: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        metrics: [
          makeMetric(
            "left_stick:right-strong",
            "horizontal_component_magnitude",
            110
          ),
          makeMetric("left_stick:right-strong", "angle_from_horizontal_deg", 0),
          makeMetric("left_stick:right-strong", "capped_l2_output_magnitude", 120),
          makeMetric("left_stick:right-strong", "vertical_component_magnitude", 0),
          makeMetric(
            "left_stick:right-controlled",
            "horizontal_component_magnitude",
            100
          ),
          makeMetric("left_stick:right-controlled", "angle_from_horizontal_deg", 0),
          makeMetric("left_stick:right-controlled", "capped_l2_output_magnitude", 100),
          makeMetric(
            "left_stick:right-controlled",
            "vertical_component_magnitude",
            0
          ),
          makeMetric("left_stick:up-strong", "angle_from_horizontal_deg", 90),
          makeMetric("left_stick:up-strong", "capped_l2_output_magnitude", 100),
          makeMetric("left_stick:up-strong", "vertical_component_magnitude", 100)
        ],
        workbook_magnitude_verification: {
          row_count: 3,
          mismatch_count: 0,
          tolerance: 0.000001,
          mismatches: []
        }
      }
    })
  );
}

function createIndexedDatasetForId(datasetId: string): IndexedDataset {
  const bundle = createParsedDatasetBundle();
  const datasetScopedArtifacts = [
    bundle.manifest,
    bundle.effectiveOutputs,
    bundle.rawToEffective,
    bundle.effectiveEquivalence,
    bundle.derivedMetrics,
    bundle.fixtureResults
  ];

  datasetScopedArtifacts.forEach((artifact) => {
    (artifact as { dataset_id: string }).dataset_id = datasetId;
  });

  return loadIndexedDatasetBundle(bundle);
}

function expectReportValue(
  report: HTMLElement,
  label: string,
  value: string
): void {
  const labelElement = within(report).getByText(label);
  const item = labelElement.closest(".profile-summary-item");

  expect(item).not.toBeNull();
  expect(within(item as HTMLElement).getByText(value)).toBeTruthy();
}

function expectEmptyAssignmentsState(): void {
  const assignmentsSection = document.querySelector("#assignments-section");

  expect(assignmentsSection).toBeTruthy();
  expect(
    within(assignmentsSection as HTMLElement).getByText("No assignments saved yet.")
  ).toBeTruthy();
  expect(
    screen.getByText("Save a recommended coordinate first to make this profile useful.")
  ).toBeTruthy();
}

function createSymmetryFriendlyDataset(): IndexedDataset {
  return loadIndexedDatasetBundle(
    createParsedDatasetBundle({
      manifest: {
        compiler: "test-compiler",
        compiler_version: "0.0.0",
        dataset_id: "test-left-stick",
        files: [],
        input_source: "LEFT_STICK",
        source: {
          file_count: 0,
          root: "data/source",
          total_size_bytes: 0
        },
        validation: {
          derived_metric_count: 2,
          effective_output_count: 2,
          fixture_result_count: 0,
          magnitude_mismatch_count: 0,
          raw_mapping_count: 3,
          raw_mapping_count_expected: 3
        }
      },
      effectiveOutputs: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_outputs: [
          makeOutput("left_stick:right", 90, 0, 0, 90),
          makeOutput("left_stick:left", -90, 0, 180, 90)
        ]
      },
      rawToEffective: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        raw_to_effective: [
          makeMapping(200, 128, "left_stick:right"),
          makeMapping(41, 128, "left_stick:left"),
          makeMapping(40, 128, "left_stick:left")
        ]
      },
      effectiveEquivalence: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_equivalence: [
          makeEquivalence("left_stick:right", 200, 128),
          {
            output_id: "left_stick:left",
            raw_sources: [
              {
                raw_x: 41,
                raw_y: 128
              },
              {
                raw_x: 40,
                raw_y: 128
              }
            ],
            raw_source_count: 2
          }
        ]
      },
      derivedMetrics: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        metrics: [
          makeMetric("left_stick:right", "horizontal_component_magnitude", 90),
          makeMetric("left_stick:left", "horizontal_component_magnitude", 90)
        ],
        workbook_magnitude_verification: {
          row_count: 3,
          mismatch_count: 0,
          tolerance: 0.000001,
          mismatches: []
        }
      }
    })
  );
}

function createSemanticFriendlyDataset(): IndexedDataset {
  return loadIndexedDatasetBundle(
    createParsedDatasetBundle({
      manifest: {
        compiler: "test-compiler",
        compiler_version: "0.0.0",
        dataset_id: "test-left-stick",
        files: [],
        input_source: "LEFT_STICK",
        source: {
          file_count: 0,
          root: "data/source",
          total_size_bytes: 0
        },
        validation: {
          derived_metric_count: 1,
          effective_output_count: 2,
          fixture_result_count: 0,
          magnitude_mismatch_count: 0,
          raw_mapping_count: 2,
          raw_mapping_count_expected: 2
        }
      },
      effectiveOutputs: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_outputs: [
          makeOutput("left_stick:right", 100, 0, 0, 100),
          makeOutput("left_stick:neutral", 0, 0, 0, 0)
        ]
      },
      rawToEffective: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        raw_to_effective: [
          makeMapping(200, 128, "left_stick:right"),
          makeMapping(128, 128, "left_stick:neutral")
        ]
      },
      effectiveEquivalence: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_equivalence: [
          makeEquivalence("left_stick:right", 200, 128),
          makeEquivalence("left_stick:neutral", 128, 128)
        ]
      },
      derivedMetrics: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        metrics: [
          makeMetric("left_stick:right", "horizontal_component_magnitude", 100)
        ],
        workbook_magnitude_verification: {
          row_count: 2,
          mismatch_count: 0,
          tolerance: 0.000001,
          mismatches: []
        }
      },
      ruleLegends: {
        dataset_id: "test-left-stick",
        rule_legends: [
          makeLegend("movement", "Walk", "#00AA00"),
          makeLegend("movement", "No Action", "#777777"),
          makeLegend("attack", "F-Tilt", "#0000AA"),
          makeLegend("attack", "Jab", "#777777")
        ]
      },
      mapVariants: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        map_variants: [
          makeMapVariant("movement.ground", "movement", "Ground Movement"),
          makeMapVariant("attack.forward", "attack", "Forward Attack")
        ]
      },
      resolvedOutcomeLookups: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        resolved_outcome_lookups: [
          {
            map_variant_id: "movement.ground",
            input_source: "LEFT_STICK",
            strategy: "FIXTURE_EXTRACTED",
            outcomes_by_output_id: {
              "left_stick:right": "Walk",
              "left_stick:neutral": "No Action"
            },
            raw_overrides: []
          },
          {
            map_variant_id: "attack.forward",
            input_source: "LEFT_STICK",
            strategy: "FIXTURE_EXTRACTED",
            outcomes_by_output_id: {
              "left_stick:right": "F-Tilt",
              "left_stick:neutral": "Jab"
            },
            raw_overrides: []
          }
        ]
      },
      semanticFixtureResults: {
        dataset_id: "test-left-stick",
        semantic_fixture_results: []
      }
    })
  );
}

function createMovementOverlayFriendlyDataset(): IndexedDataset {
  return loadIndexedDatasetBundle(
    createParsedDatasetBundle({
      manifest: {
        compiler: "test-compiler",
        compiler_version: "0.0.0",
        dataset_id: "test-left-stick",
        files: [],
        input_source: "LEFT_STICK",
        source: {
          file_count: 0,
          root: "data/source",
          total_size_bytes: 0
        },
        validation: {
          derived_metric_count: 0,
          effective_output_count: 2,
          fixture_result_count: 0,
          magnitude_mismatch_count: 0,
          raw_mapping_count: 3,
          raw_mapping_count_expected: 3
        }
      },
      effectiveOutputs: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_outputs: [
          makeOutput("left_stick:dash", 100, 10, 6, 100),
          makeOutput("left_stick:walk", 75, 6, 4, 75)
        ]
      },
      rawToEffective: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        raw_to_effective: [
          makeMapping(195, 132, "left_stick:dash"),
          makeMapping(184, 130, "left_stick:walk"),
          makeMapping(183, 130, "left_stick:walk")
        ]
      },
      effectiveEquivalence: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_equivalence: [
          makeEquivalence("left_stick:dash", 195, 132),
          {
            output_id: "left_stick:walk",
            raw_sources: [
              { raw_x: 184, raw_y: 130 },
              { raw_x: 183, raw_y: 130 }
            ],
            raw_source_count: 2
          }
        ]
      },
      derivedMetrics: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        metrics: [],
        workbook_magnitude_verification: {
          row_count: 3,
          mismatch_count: 0,
          tolerance: 0.000001,
          mismatches: []
        }
      },
      ruleLegends: {
        dataset_id: "test-left-stick",
        rule_legends: [
          makeLegend("grounded_movements", "Dash", "#AA2200"),
          makeLegend("grounded_movements", "Walk", "#008844")
        ]
      },
      mapVariants: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        map_variants: [
          makeMapVariant(
            "grounded_movements.standing.ground.tap_jump_off",
            "grounded_movements",
            "Standing / 1 - Ground (Tap Jump Off)"
          )
        ]
      },
      resolvedOutcomeLookups: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        resolved_outcome_lookups: [
          {
            map_variant_id: "grounded_movements.standing.ground.tap_jump_off",
            input_source: "LEFT_STICK",
            strategy: "FIXTURE_EXTRACTED",
            outcomes_by_output_id: {
              "left_stick:dash": "Dash",
              "left_stick:walk": "Walk"
            },
            raw_overrides: []
          }
        ]
      },
      semanticFixtureResults: {
        dataset_id: "test-left-stick",
        semantic_fixture_results: []
      },
      semanticSources: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        semantic_sources: [
          {
            source_id:
              "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
            registry_id:
              "standing_grounded_movement_ground_tap_jump_off_left_stick",
            source_kind: "validated_resolved_outcome_membership",
            requirement_label:
              "Standing grounded movement outcome memberships — Ground (Tap Jump Off)",
            input_source: "LEFT_STICK",
            scope:
              "Grounded Movements / Standing / Ground (Tap Jump Off) / LEFT_STICK",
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
            limitations: ["Test fixture source."],
            validation_counts: {
              inspected_output_id_count: 3,
              matched_output_id_count: 3,
              mismatched_output_id_count: 0,
              deterministic_by_output_id: true,
              raw_override_count: 0
            },
            raw_override_summary: {
              raw_center_override: {
                raw_x: 128,
                raw_y: 128,
                effective_x: 0,
                effective_y: 0,
                override_source_label: "No Action",
                output_equivalence_majority_source_label: "Deadzone",
                note: "Test center override metadata."
              }
            }
          }
        ]
      },
      semanticMemberships: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        artifact_version: "m0.semantic_memberships.v1",
        semantic_memberships: [
          {
            membership_id:
              "standing_grounded_movement_ground_tap_jump_off_left_stick.dash_output_ids.v1",
            source_id:
              "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
            registry_id:
              "standing_grounded_movement_ground_tap_jump_off_left_stick",
            input_source: "LEFT_STICK",
            membership_kind: "output_id_set",
            membership_version: "v1",
            source_outcome_label: "Dash",
            output_ids: ["left_stick:dash"],
            output_id_count: 1,
            output_ids_sha256:
              "1111111111111111111111111111111111111111111111111111111111111111",
            source_artifact: {
              artifact: "semantic_sources.left_stick.json",
              source_id:
                "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
              registry_id:
                "standing_grounded_movement_ground_tap_jump_off_left_stick"
            },
            validation_counts: {
              inspected_output_id_count: 3,
              matched_output_id_count: 3,
              mismatched_output_id_count: 0,
              deterministic_by_output_id: true,
              raw_override_count: 0
            }
          },
          {
            membership_id:
              "standing_grounded_movement_ground_tap_jump_off_left_stick.walk_output_ids.v1",
            source_id:
              "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
            registry_id:
              "standing_grounded_movement_ground_tap_jump_off_left_stick",
            input_source: "LEFT_STICK",
            membership_kind: "output_id_set",
            membership_version: "v1",
            source_outcome_label: "Walk",
            output_ids: ["left_stick:walk"],
            output_id_count: 1,
            output_ids_sha256:
              "2222222222222222222222222222222222222222222222222222222222222222",
            source_artifact: {
              artifact: "semantic_sources.left_stick.json",
              source_id:
                "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
              registry_id:
                "standing_grounded_movement_ground_tap_jump_off_left_stick"
            },
            validation_counts: {
              inspected_output_id_count: 3,
              matched_output_id_count: 3,
              mismatched_output_id_count: 0,
              deterministic_by_output_id: true,
              raw_override_count: 0
            }
          }
        ]
      }
    })
  );
}

function createCommittedSemanticDataset(): IndexedDataset {
  return loadIndexedDatasetBundle({
    manifest: manifestArtifact,
    effectiveOutputs: effectiveOutputsArtifact,
    rawToEffective: rawToEffectiveArtifact,
    effectiveEquivalence: effectiveEquivalenceArtifact,
    derivedMetrics: derivedMetricsArtifact,
    fixtureResults: fixtureResultsArtifact,
    ruleLegends: ruleLegendsArtifact,
    mapVariants: mapVariantsArtifact,
    resolvedOutcomeLookups: resolvedOutcomeLookupsArtifact,
    semanticFixtureResults: semanticFixtureResultsArtifact,
    semanticSources: semanticSourcesArtifact,
    semanticMemberships: semanticMembershipsArtifact,
    sourceInventory: sourceInventoryArtifact
  });
}

function makeOutput(
  outputId: string,
  effectiveX: number,
  effectiveY: number,
  angleValue: number,
  radiusValue: number
) {
  return {
    output_id: outputId,
    input_source: "LEFT_STICK",
    effective_x: effectiveX,
    effective_y: effectiveY,
    angle_value: angleValue,
    radius_value: radiusValue,
    angle_source: "mapped",
    radius_source: "mapped",
    uniqueness: "unique"
  };
}

function makeMapping(rawX: number, rawY: number, outputId: string) {
  return {
    input_source: "LEFT_STICK",
    raw_x: rawX,
    raw_y: rawY,
    output_id: outputId
  };
}

function makeEquivalence(outputId: string, rawX: number, rawY: number) {
  return {
    output_id: outputId,
    raw_sources: [
      {
        raw_x: rawX,
        raw_y: rawY
      }
    ],
    raw_source_count: 1
  };
}

function makeMetric(outputId: string, metricId: string, value: number) {
  return {
    output_id: outputId,
    metric_id: metricId,
    value,
    source: "TEST",
    formula_id: "test"
  };
}

function makeLegend(mapFamilyId: string, label: string, colorRgb: string) {
  return {
    map_family_id: mapFamilyId,
    sheet_name: "Standing",
    row: 1,
    label,
    color_rgb: colorRgb
  };
}

function makeMapVariant(
  mapVariantId: string,
  mapFamilyId: string,
  label: string
) {
  return {
    map_variant_id: mapVariantId,
    dataset_id: "test-left-stick",
    label,
    map_family_id: mapFamilyId,
    input_source: "LEFT_STICK",
    context: {
      state_group: "GROUNDED"
    },
    workbook_path: "test.xlsx",
    sheet_name: "Standing",
    png_paths: ["test.png"],
    source_authority: "AUTHORITATIVE_WORKBOOK"
  };
}
