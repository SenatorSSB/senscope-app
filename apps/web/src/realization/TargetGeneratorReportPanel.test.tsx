import type { IndexedDataset } from "@senscope/dataset";
import type {
  EffectiveOutput,
  MapVariant,
  ResolvedOutcomeLookup,
  SemanticFixtureResult
} from "@senscope/domain";
import { useState, type ReactElement } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TargetGeneratorReportPanel } from "./TargetGeneratorReportPanel";
import {
  buildTargetGeneratorDevReport,
  type TargetGeneratorDevReport
} from "./targetGeneratorReport";

describe("TargetGeneratorReportPanel", () => {
  it("renders report status and experimental dev-pro label", () => {
    renderPanel();

    expect(screen.getByText("Experimental target-generator report")).toBeTruthy();
    expect(screen.getByText("Target generation / dev-pro")).toBeTruthy();
    expect(screen.getByText("Warning")).toBeTruthy();
    expect(screen.getByText("Experimental dev/pro workflow.")).toBeTruthy();
  });

  it("renders fixture validation summary", () => {
    renderPanel();

    expect(screen.getByText("manual-special-left-stick-v0")).toBeTruthy();
    expect(screen.getByText("Valid")).toBeTruthy();
    expect(screen.getByText("3 situation(s)")).toBeTruthy();
    expect(screen.getByText("3 resolver(s)")).toBeTruthy();
  });

  it("renders candidate-set counts", () => {
    renderPanel();
    const panel = screen.getByLabelText("Target-generator dev/pro report");

    expect(within(panel).getByText("Scenario selector")).toBeTruthy();
    expect(within(panel).getAllByText("Standing weak Side-B").length).toBeGreaterThan(
      0
    );
    expect(within(panel).getAllByText("1 candidate(s)").length).toBeGreaterThan(0);
    expect(
      within(panel).getAllByText("standing: SPECIAL/SIDE/weak").length
    ).toBeGreaterThan(0);
  });

  it("changes selection and updates report summaries", () => {
    render(<TargetGeneratorPanelHarness />);
    const panel = screen.getByLabelText("Target-generator dev/pro report");
    const selector = within(panel).getByLabelText("Target-generator scenario");

    expect(within(panel).getByText("standing-side-b-weak")).toBeTruthy();

    fireEvent.change(selector, { target: { value: "airborne-down-b" } });

    expect(within(panel).getByText("airborne-down-b")).toBeTruthy();
    expect(within(panel).getAllByText("airborne: SPECIAL/DOWN").length).toBeGreaterThan(
      0
    );
    expect(
      within(panel).getByText("candidate set: target-generator-realization:airborne-down-b")
    ).toBeTruthy();
    expect(within(panel).getByText("1 adapted target(s)")).toBeTruthy();
  });

  it("marks negative scenarios as diagnostic controls", () => {
    render(
      <TargetGeneratorReportPanel
        report={buildTargetGeneratorDevReport({
          dataset: mockDataset(),
          selectedScenarioId: "standing-down-b-negative"
        })}
      />
    );
    const panel = screen.getByLabelText("Target-generator dev/pro report");

    expect(
      within(panel).getAllByText("Standing Down-B negative control").length
    ).toBeGreaterThan(0);
    expect(
      within(panel).getByText("Diagnostic control; expect no generated candidate.")
    ).toBeTruthy();
    expect(within(panel).getAllByText("0 candidate(s)").length).toBeGreaterThan(0);
    expect(within(panel).getByText("realization handoff: blocked")).toBeTruthy();
  });

  it("renders realization workflow adaptation-only status", () => {
    renderPanel();
    const panel = screen.getByLabelText("Target-generator dev/pro report");

    expect(within(panel).getByText("Realization workflow")).toBeTruthy();
    expect(within(panel).getByText("standing-side-b-weak")).toBeTruthy();
    expect(
      within(panel).getByText(
        "candidate set: target-generator-realization:standing-side-b-weak"
      )
    ).toBeTruthy();
    expect(within(panel).getByText("1 adapted target(s)")).toBeTruthy();
    expect(within(panel).getByText("realization config: not provided")).toBeTruthy();
    expect(within(panel).getByText("bridge: not run")).toBeTruthy();
    expect(
      within(panel).getByText(
        "app info: realization_config_not_provided (1)"
      )
    ).toBeTruthy();
  });

  it("renders membership summaries", () => {
    renderPanel();

    expect(screen.getByText("Known manual SPECIAL output_id seed")).toBeTruthy();
    expect(screen.getByText("1 output_id(s)")).toBeTruthy();
    expect(
      screen.getByText(
        "authority: manual_evidence_only; validation: not_validated_semantic_outcome; source authority: manual_evidence"
      )
    ).toBeTruthy();
    expect(
      screen.getByText("Manual-only evidence is not authoritative semantic truth.")
    ).toBeTruthy();
    expect(screen.getAllByText("sample output_id: left_stick:09580").length).toBeGreaterThan(
      0
    );
  });

  it("renders standing grounded movement membership inspection summaries", () => {
    render(
      <TargetGeneratorReportPanel
        report={{
          ...buildTargetGeneratorDevReport({ dataset: mockDataset() }),
          movementOutcomeMembershipSummaries: [
            {
              registryId:
                "standing_grounded_movement_ground_tap_jump_off_left_stick",
              sourceId:
                "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
              sourceKind: "validated_resolved_outcome_membership",
              requirementLabel:
                "Standing grounded movement outcome memberships — Ground (Tap Jump Off)",
              scope:
                "Grounded Movements / Standing / Ground (Tap Jump Off) / LEFT_STICK",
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
                  matchedRawCoordCount: 1,
                  sampleMatchedRawCoords: [{ raw_x: 100, raw_y: 101 }],
                  diagnostics: []
                },
                {
                  membershipId:
                    "standing_grounded_movement_ground_tap_jump_off_left_stick.walk_output_ids.v1",
                  sourceOutcomeLabel: "Walk",
                  outputIdCount: 1,
                  matchedRawCoordCount: 2,
                  sampleMatchedRawCoords: [{ raw_x: 102, raw_y: 103 }],
                  diagnostics: []
                }
              ],
              rawMappingBasisNote:
                "Raw-coordinate coverage is computed from canonical raw -> output_id mapping, then matched against membership output_id sets.",
              note:
                "Source-backed final resolved outcome memberships over output_id only; not a stateful movement ontology."
            }
          ]
        }}
      />
    );
    const panel = screen.getByLabelText("Target-generator dev/pro report");

    expect(
      within(panel).getByText("Standing grounded movement memberships")
    ).toBeTruthy();
    expect(
      within(panel).getByText(
        "registry_id: standing_grounded_movement_ground_tap_jump_off_left_stick"
      )
    ).toBeTruthy();
    expect(
      within(panel).getByText(
        "outcomes: Dash (1 output_id / 1 raw), Walk (1 output_id / 2 raw)"
      )
    ).toBeTruthy();
    expect(
      within(panel).getByText(
        "sample raw coords: Dash (100, 101), Walk (102, 103)"
      )
    ).toBeTruthy();
    expect(
      within(panel).getByText(
        "Raw-coordinate coverage is computed from canonical raw -> output_id mapping, then matched against membership output_id sets."
      )
    ).toBeTruthy();
    expect(
      within(panel).getByText(
        "Source-backed final resolved outcome memberships over output_id only; not a stateful movement ontology."
      )
    ).toBeTruthy();
  });

  it("renders compound movement preset summaries with overlap counts", () => {
    render(
      <TargetGeneratorReportPanel
        report={{
          ...buildTargetGeneratorDevReport({ dataset: mockDataset() }),
          movementCompoundPresetSummaries: [
            {
              presetId: "semantic-standing-ground-walk-not-dash-compound",
              label: "Ground (Tap Jump Off): Walk and not Dash",
              childRequirementCount: 2,
              childRequirements: [
                {
                  requirementId: "preset-standing-ground-tap-jump-off-walk-in",
                  label: "Standing Ground / Tap Jump Off resolves to Walk",
                  registryId:
                    "standing_grounded_movement_ground_tap_jump_off_left_stick",
                  sourceOutcomeLabel: "Walk",
                  operator: "IN"
                },
                {
                  requirementId: "preset-standing-ground-tap-jump-off-dash-not-in",
                  label:
                    "Standing Ground / Tap Jump Off not in Dash membership for this source",
                  registryId:
                    "standing_grounded_movement_ground_tap_jump_off_left_stick",
                  sourceOutcomeLabel: "Dash",
                  operator: "NOT_IN"
                }
              ],
              intersectionOutputIdCount: 1,
              unionOutputIdCount: 2,
              sampleIntersectionOutputIds: ["left_stick:77777"],
              sampleUnionOutputIds: ["left_stick:00000", "left_stick:77777"],
              rawIntersectionMatchedCount: 0,
              sampleIntersectionRawCoords: [],
              diagnostics: ["warning:raw_mapping_unavailable"],
              limitations: [
                "Compound movement summary is a source-backed output_id set operation; not stateful movement ontology."
              ]
            }
          ]
        }}
      />
    );
    const panel = screen.getByLabelText("Target-generator dev/pro report");

    expect(
      within(panel).getByText("Compound movement preset summaries")
    ).toBeTruthy();
    expect(
      within(panel).getByText(
        "child requirement count: 2"
      )
    ).toBeTruthy();
    expect(
      within(panel).getByText("intersection output_id count: 1")
    ).toBeTruthy();
    expect(
      within(panel).getByText(
        "Compound movement summary is a source-backed output_id set operation; not stateful movement ontology."
      )
    ).toBeTruthy();
  });

  it("renders diagnostic groups", () => {
    render(
      <TargetGeneratorReportPanel
        report={buildTargetGeneratorDevReport({
          dataset: mockDataset(),
          selectedScenarioId: "standing-down-b-negative"
        })}
      />
    );

    expect(screen.getByText("warning")).toBeTruthy();
    expect(screen.getByText("no_params_resolver_candidates: 2")).toBeTruthy();
  });

  it("renders limitations", () => {
    renderPanel();

    expect(
      screen.getByText(
        "Manual SPECIAL evidence remains an app-local experimental seed, not canonical generated semantic truth."
      )
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Report generation does not run realization-solvers or require realization config."
      )
    ).toBeTruthy();
  });

  it("renders scalar-derived general control preset section", () => {
    renderPanel();
    const panel = screen.getByLabelText("Target-generator dev/pro report");

    expect(within(panel).getByText("General control presets")).toBeTruthy();
    expect(
      within(panel).getAllByText("Horizontal control distance").length
    ).toBeGreaterThan(0);
    expect(
      within(panel).getAllByText("Vertical control distance").length
    ).toBeGreaterThan(0);
    expect(within(panel).getByText("General stick distance")).toBeTruthy();
    expect(
      within(panel).getAllByText("horizontal_component_magnitude").length
    ).toBeGreaterThan(0);
  });

  it("renders scalar-derived general angle-window preset section", () => {
    renderPanel();
    const panel = screen.getByLabelText("Target-generator dev/pro report");

    expect(within(panel).getByText("General angle-window presets")).toBeTruthy();
    expect(within(panel).getAllByText("General stick angle").length).toBeGreaterThan(
      0
    );
    expect(within(panel).getAllByText("15° to 30°").length).toBeGreaterThan(0);
    expect(within(panel).getAllByText("35° to 55°").length).toBeGreaterThan(0);
    expect(within(panel).getAllByText("60° to 75°").length).toBeGreaterThan(0);
    expect(within(panel).queryByText("8 - Up")).toBeNull();
  });

  it("renders SPECIAL move vector presets separately and collapsed", () => {
    renderPanel();
    const panel = screen.getByLabelText("Target-generator dev/pro report");
    fireEvent.click(within(panel).getByRole("button", {name:"Preset library"}));
    const specialSummary = within(panel).getByText("Special move vector presets");
    const specialSection = within(panel).getByLabelText("Special move vector presets");

    expect(specialSection).toBeTruthy();
    expect(specialSection.hidden).toBe(true);

    fireEvent.click(specialSummary);

    expect(specialSection.hidden).toBe(false);
    expect(
      within(specialSection as HTMLElement).getAllByText("Special move angle").length
    ).toBeGreaterThan(0);
    expect(
      within(specialSection as HTMLElement).getAllByText("Special move distance").length
    ).toBeTruthy();
    expect(
      within(specialSection as HTMLElement).getAllByText(
        "special_capped_l2_vector_magnitude"
      ).length
    ).toBeGreaterThan(0);
    expect(
      within(specialSection as HTMLElement).getAllByText(
        "visibility: simple, pro, dev_pro, special_overlay_only"
      ).length
    ).toBeGreaterThan(0);
  });

  it("uses Special move distance rather than Special move strength", () => {
    renderPanel();
    const panel = screen.getByLabelText("Target-generator dev/pro report");

    expect(within(panel).getAllByText("Special move distance").length).toBeGreaterThan(0);
    expect(within(panel).queryByText("Special move strength")).toBeNull();
  });

  it("shows scalar presets as candidate_seed filters with selected summary", () => {
    renderPanel();
    const panel = screen.getByLabelText("Target-generator dev/pro report");

    expect(
      within(panel).getAllByText(
        "candidate_seed; candidate seed/start point, not final semantic outcome."
      ).length
    ).toBeGreaterThan(0);
    expect(
      within(panel).getByText("Selected preset candidate generation")
    ).toBeTruthy();
    expect(within(panel).getByText("diagnostics: none")).toBeTruthy();
  });

  it("defaults selected scalar preset generation to Horizontal control distance", () => {
    renderPanel();
    const panel = screen.getByLabelText("Target-generator dev/pro report");
    const selectedSummary = screen.getByLabelText(
      "Selected scalar preset candidate generation"
    );

    expect(
      within(panel).getByLabelText("Scalar-derived preset")
    ).toHaveProperty("value", "horizontal-control-distance-over-60");
    expect(within(selectedSummary).getByText("Horizontal control distance")).toBeTruthy();
    expect(
      within(selectedSummary).getByText("horizontal_component_magnitude")
    ).toBeTruthy();
    expect(within(selectedSummary).getByText("> 60")).toBeTruthy();
    expect(within(selectedSummary).getByText("2 candidate(s)")).toBeTruthy();
    expect(
      within(selectedSummary).getByText(
        "sample output_id: left_stick:09580, left_stick:77777"
      )
    ).toBeTruthy();
  });

  it("updates selected scalar preset generation when another preset is selected", () => {
    render(<TargetGeneratorPanelHarness />);
    const panel = screen.getByLabelText("Target-generator dev/pro report");
    const selector = within(panel).getByLabelText("Scalar-derived preset");

    fireEvent.change(selector, {
      target: { value: "vertical-control-distance-120" }
    });

    const selectedSummary = screen.getByLabelText(
      "Selected scalar preset candidate generation"
    );
    expect(within(selectedSummary).getByText("Vertical control distance")).toBeTruthy();
    expect(
      within(selectedSummary).getByText("vertical_component_magnitude")
    ).toBeTruthy();
    expect(
      within(selectedSummary).getByText("sample output_id: left_stick:09580")
    ).toBeTruthy();
  });

  it("keeps SPECIAL move selected preset caution wording", () => {
    render(<TargetGeneratorPanelHarness />);
    const panel = screen.getByLabelText("Target-generator dev/pro report");
    const selector = within(panel).getByLabelText("Scalar-derived preset");

    fireEvent.change(selector, {
      target: { value: "special-move-distance-over-60-to-70" }
    });

    const selectedSummary = screen.getByLabelText(
      "Selected scalar preset candidate generation"
    );
    expect(within(selectedSummary).getByText("Special move distance")).toBeTruthy();
    expect(
      within(selectedSummary).getByText("special_capped_l2_vector_magnitude")
    ).toBeTruthy();
    expect(
      within(selectedSummary).getByText(
        "Special move presets use SPECIAL-specific truncated vector metrics, not the general stick angle or distance metrics."
      )
    ).toBeTruthy();
  });

  it("does not render full selected scalar candidate export or exact-60 preset", () => {
    renderPanel();
    const panel = screen.getByLabelText("Target-generator dev/pro report");

    expect(
      within(panel).queryByText(/target-generator-report:scalar-derived/)
    ).toBeNull();
    expect(within(panel).queryByText(/exact-60 preset/i)).toBeNull();
  });

  it("renders generic requirement query summary", () => {
    renderPanel();
    const section = screen.getByLabelText("Requirement query summary");

    expect(within(section).getByText("Requirement query summary")).toBeTruthy();
    expect(
      within(section).getByText(
        "Horizontal control distance plus no-strong-input"
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        "query: selected-scalar-preset:horizontal-control-distance-over-60:no-strong-input"
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        "seed: Horizontal control distance (scalar_preset_candidate_seed)"
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        /seed authority: candidate_seed; validation: seed_only; source authority: user_seed/
      )
    ).toBeTruthy();
    expect(within(section).getByText("2 seeded output_id(s)")).toBeTruthy();
    expect(within(section).getByText("1 included output_id(s)")).toBeTruthy();
    expect(within(section).getByText("1 excluded output_id(s)")).toBeTruthy();
    expect(
      within(section).getByText(/includes: .*No-strong-input effective-output bounds/)
    ).toBeTruthy();
    expect(
      within(section).getByText(
        /include authority: .*Selected scalar preset output_id set \[candidate_seed; seed_only; user_seed\].*No-strong-input effective-output bounds \[threshold_catalog_predicate; conservative_threshold_model; params_threshold_catalog\]/
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        /include authority detail: .*candidate_seed \/ seed_only.*threshold_catalog_predicate \/ conservative_threshold_model/
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        /conservative threshold\/catalog predicate, not no-smash/
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(/excludes: .*Dev\/pro example output_id exclude set/)
    ).toBeTruthy();
    expect(
      within(section).getByText(
        /exclude authority: .*Dev\/pro example output_id exclude set \[candidate_seed; seed_only; user_seed\]/
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        /exclude authority detail: .*candidate_seed \/ seed_only.*candidate seed only, not a final semantic outcome/
      )
    ).toBeTruthy();
    expect(within(section).getByText("objectives: none")).toBeTruthy();
    expect(
      within(section).getByText("ranked sample output_id: left_stick:77777")
    ).toBeTruthy();
    expect(within(section).getByText("requirement diagnostics: none")).toBeTruthy();
  });

  it("updates generic requirement query summary with selected scalar preset", () => {
    render(<TargetGeneratorPanelHarness />);
    const panel = screen.getByLabelText("Target-generator dev/pro report");
    const selector = within(panel).getByLabelText("Scalar-derived preset");

    fireEvent.change(selector, {
      target: { value: "vertical-control-distance-120" }
    });

    const section = screen.getByLabelText("Requirement query summary");
    expect(
      within(section).getByText("Vertical control distance plus no-strong-input")
    ).toBeTruthy();
    expect(
      within(section).getByText(
        "seed: Vertical control distance (scalar_preset_candidate_seed)"
      )
    ).toBeTruthy();
    expect(within(section).getByText("0 included output_id(s)")).toBeTruthy();
    expect(within(section).getByText("1 excluded output_id(s)")).toBeTruthy();
    expect(within(section).getByText("ranked sample output_id: none")).toBeTruthy();
  });

  it("renders blocked unknown requirement authority as unavailable", () => {
    const base = buildTargetGeneratorDevReport({ dataset: mockDataset() });
    const report = {
      ...base,
      selectedScalarPresetCandidateSummary: {
        ...base.selectedScalarPresetCandidateSummary,
        requirementQuerySummary: {
          ...base.selectedScalarPresetCandidateSummary.requirementQuerySummary,
          candidateSeedAuthority: {
            ...base.selectedScalarPresetCandidateSummary.requirementQuerySummary
              .candidateSeedAuthority,
            authorityKind: "blocked_unknown_source",
            validationStatus: "blocked_unknown_source",
            sourceAuthority: "unknown"
          },
          includePredicateAuthorities: [
            {
              label: "Unavailable requirement include predicate",
              authorityKind: "blocked_unknown_source",
              validationStatus: "blocked_unknown_source",
              sourceAuthority: "unknown",
              displayText:
                "Unavailable requirement include predicate: blocked_unknown_source / blocked_unknown_source; blocked or unknown source unavailable."
            }
          ],
          includePredicateAuthorityLabels: [
            "Unavailable requirement include predicate: blocked_unknown_source / blocked_unknown_source; blocked or unknown source unavailable."
          ]
        }
      }
    } satisfies TargetGeneratorDevReport;

    render(<TargetGeneratorReportPanel report={report} />);
    const section = screen.getByLabelText("Requirement query summary");

    expect(
      within(section).getByText(
        /seed authority: blocked_unknown_source; validation: blocked_unknown_source; source authority: unknown/
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        /blocked or unknown source unavailable/
      )
    ).toBeTruthy();
    expect(within(section).queryByText(/usable as validated/i)).toBeNull();
  });

  it("renders output_id-set predicate workflow summaries without full set exports", () => {
    renderPanel();
    const section = screen.getByLabelText("Requirement query summary");

    expect(
      within(section).getAllByText(/Selected scalar preset output_id set/).length
    ).toBeGreaterThan(0);
    expect(within(section).getByText(/output_id_set include/)).toBeTruthy();
    expect(within(section).getByText(/size 2/)).toBeTruthy();
    expect(
      within(section).getAllByText(/Dev\/pro example output_id exclude set/).length
    ).toBeGreaterThan(0);
    expect(
      within(section).getAllByText(/output_id_set exclude/).length
    ).toBeTruthy();
    expect(
      within(section).getByText(/source: app_local_dev_pro_example_output_id_set/)
    ).toBeTruthy();
    expect(
      within(section).getAllByText(/not a semantic outcome source/).length
    ).toBeGreaterThan(0);
    expect(within(section).queryByText("outputIds")).toBeNull();
    expect(within(section).queryByText(/final_outcome/i)).toBeNull();
  });

  it("renders closest-angle objective summaries without direction-button names", () => {
    render(<TargetGeneratorPanelHarness />);
    const panel = screen.getByLabelText("Target-generator dev/pro report");
    const selector = within(panel).getByLabelText("Scalar-derived preset");

    fireEvent.change(selector, {
      target: { value: "general-stick-angle-35-to-55" }
    });

    const section = screen.getByLabelText("Requirement query summary");
    expect(
      within(section).getByText(
        "objectives: General stick angle closest to 45° (angle_from_horizontal_deg, 45°, distance ascending, output_id tie-break)"
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        /objective authority: scalar_metric_objective \/ not_validated_semantic_outcome: scalar ranking objective only; not a hard semantic exclusion\./
      )
    ).toBeTruthy();
    expect(within(section).queryByText(/8 - Up|Up-right|final_outcome/i)).toBeNull();
  });

  it("keeps requirement query panel wording backend-neutral", () => {
    renderPanel();
    const section = screen.getByLabelText("Requirement query summary");

    expect(within(section).queryByText(/Smash Box|Designer|HayBox|Glyph/i)).toBeNull();
    expect(within(section).queryByText(/final_outcome/)).toBeNull();
  });

  it("renders no-smash section with source id, context, and map variant", () => {
    renderPanel();
    fireEvent.click(screen.getByRole("button", {name:"No-smash"}));
    const section = screen.getByLabelText("No-smash smash outcome exclusion");

    expect(
      within(section).getByRole("heading", {
        name: "No-smash validated semantic exclusion"
      })
    ).toBeTruthy();
    expect(
      within(section).getByText(
        "source: ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0"
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        "map variant: grounded_attacks.standing.neutral (Standing / 5 - Neutral)"
      )
    ).toBeTruthy();
    expect(
      within(section).getByText("context: standing_neutral_grounded_attack")
    ).toBeTruthy();
  });

  it("renders no-smash user-facing and source label distinctions", () => {
    renderPanel();
    const section = screen.getByLabelText("No-smash smash outcome exclusion");

    expect(
      within(section).getByText(
        /user-facing labels: .*Up-angled F-Smash.*Down-angled F-Smash/
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        /source labels: .*Upward S-Smash.*Downward S-Smash/
      )
    ).toBeTruthy();
  });

  it("renders no-smash exclusion counts/samples and distinction wording", () => {
    renderPanel();
    const section = screen.getByLabelText("No-smash smash outcome exclusion");

    expect(within(section).getByText("excluded smash outcomes: 1 output_id(s)")).toBeTruthy();
    expect(within(section).getByText("candidates before/after exclusion: 2/1")).toBeTruthy();
    expect(
      within(section).getByText(
        "kept sample output_id: left_stick:77777"
      )
    ).toBeTruthy();
    expect(
      within(section).getByText("removed sample output_id: left_stick:09580")
    ).toBeTruthy();
    expect(
      within(section).getByText(
        /No-smash here is a validated rule-compiled semantic exclusion lookup/
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        /separate from no-strong-input, which is a conservative threshold envelope/
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        /Scope caveat: this no-smash provenance applies only to Grounded Attacks \/ Standing \/ 5 - Neutral \/ LEFT_STICK/
      )
    ).toBeTruthy();
    expect(
      within(section).getAllByText(
        /does not generalize to all contexts, states, or controllers/
      ).length
    ).toBeGreaterThan(0);
    expect(
      within(section).getByText(
        /Excluded smash outcomes \(user-facing\): F-Smash, Up-angled F-Smash, Down-angled F-Smash, Up-Smash, Down-Smash/
      )
    ).toBeTruthy();
  });

  it("renders no-smash rule-compiled exact-clean caveat", () => {
    renderPanel();
    const section = screen.getByLabelText("No-smash smash outcome exclusion");

    expect(
      within(section).getAllByText(/source authority: workbook_rules_and_labels/)
        .length
    ).toBeGreaterThan(0);
    expect(
      within(section).getByText(
        /authority: rule_compiled_semantic_lookup; validation: exact_clean_fixture_match/
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(/extraction: rule_compiled;.*rule-compiled: complete/)
    ).toBeTruthy();
    expect(
      within(section).getByText(
        /source workbook\/sheet\/variant: Grounded Attacks \/ Values & Maps.xlsx \/ Standing \/ 5 - Neutral/
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        /^fixture path: Grounded Attacks \/ Maps \/ Without Restrictor Gate \/ Standing \/ 5 - Neutral.png$/
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(/deterministic_by_output_id: true; raw_override_count: 1/)
    ).toBeTruthy();
    expect(
      within(section).getByText(/strategy: RULE_COMPILED/)
    ).toBeTruthy();
    expect(
      within(section).getAllByText(/rule-compiled/).length
    ).toBeGreaterThan(0);
    expect(
      within(section).getByText(
        /No-smash is rule-compiled from workbook rules and labels, exactly matched against the clean Without Restrictor Gate semantic fixture/
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        /exclude authority: .*No-smash smash attack outcome exclude set \[rule_compiled_semantic_lookup; exact_clean_fixture_match; workbook_rules_and_labels\]/
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        /exclude authority detail: .*rule_compiled_semantic_lookup \/ exact_clean_fixture_match.*validated semantic exclusion, scope Grounded Attacks \/ Standing \/ 5 - Neutral \/ LEFT_STICK only/
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(/validation counts - inspected: 10241, matched: 10241, mismatched: 0/)
    ).toBeTruthy();
    expect(
      within(section).getByText(/raw center override preserved: raw \(128,128\)/)
    ).toBeTruthy();
    expect(
      within(section).getByText(/warning: missing_source_labels_for_map_variant/)
    ).toBeTruthy();
    expect(within(section).queryByText(/safe from all strong inputs/i)).toBeNull();
    expect(within(section).queryByText(/Smash Box|HayBox|Glyph/i)).toBeNull();
  });

  it("does not render stale blocked no-smash promotion wording in promoted flow", () => {
    renderPanel();
    const section = screen.getByLabelText("No-smash smash outcome exclusion");

    expect(
      within(section).queryByText(/blocked until rule-compiled exact clean validation/i)
    ).toBeNull();
    expect(
      within(section).queryByText(/blocked because .*shadowed visual artifact/i)
    ).toBeNull();
    expect(within(section).queryByText(/promotion_deferred_pending_clean_validation/i)).toBeNull();
  });

  it("renders no-strong-input section with exact bounds", () => {
    renderPanel();
    const section = screen.getByLabelText("Conservative no-strong-input envelope");

    expect(within(section).getByText("Conservative no-strong-input envelope")).toBeTruthy();
    expect(within(section).getByText("Avoids selected strong-input thresholds.")).toBeTruthy();
    expect(
      within(section).getByText(
        "Conservative threshold/envelope predicate, not exact semantic-final-outcome truth."
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        "threshold_catalog_predicate; conservative_threshold_model; source authority: params_threshold_catalog"
      )
    ).toBeTruthy();
    expect(within(section).getByText("x [-84, 84]")).toBeTruthy();
    expect(within(section).getByText("y [-84, 86]")).toBeTruthy();
  });

  it("renders no-strong-input covered families and counts", () => {
    renderPanel();
    const section = screen.getByLabelText("Conservative no-strong-input envelope");

    expect(
      within(section).getByText(
        "Side smash, Up smash, Down smash, Shield roll, Shield spotdodge, Strong Side Special"
      )
    ).toBeTruthy();
    expect(within(section).getByText("2 allowed output_id(s)")).toBeTruthy();
    expect(within(section).getByText("1 forbidden output_id(s)")).toBeTruthy();
    expect(
      within(section).getByText(
        "allowed sample output_id: left_stick:00000, left_stick:77777"
      )
    ).toBeTruthy();
    expect(
      within(section).getByText("forbidden sample output_id: left_stick:09580")
    ).toBeTruthy();
  });

  it("renders no-strong-input provenance and limitations", () => {
    renderPanel();
    const section = screen.getByLabelText("Conservative no-strong-input envelope");

    expect(
      within(section).getByText(
        "Params-derived threshold interpretation aligned to dataset effective outputs and output_id summaries."
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        "Conservative avoidance envelope / eligibility bound; not an action label or gameplay action guarantee."
      )
    ).toBeTruthy();
    expect(
      within(section).getByText(
        "No-strong-input output_id summaries are candidate eligibility summaries over dataset effective outputs."
      )
    ).toBeTruthy();
  });

  it("does not render no-strong-input map overlay controls or full export data", () => {
    renderPanel();
    const section = screen.getByLabelText("Conservative no-strong-input envelope");

    expect(within(section).queryByText(/map overlay/i)).toBeNull();
    expect(within(section).queryByText(/coloring/i)).toBeNull();
    expect(within(section).queryByText("allowedOutputIds")).toBeNull();
    expect(within(section).queryByText("forbiddenOutputIds")).toBeNull();
  });

  it("renders selected scalar preset no-strong-input filter summary", () => {
    renderPanel();
    const filterSection = screen.getByLabelText(
      "Selected scalar preset no-strong-input filter"
    );

    expect(
      within(filterSection).getByText("Selected preset no-strong-input filter")
    ).toBeTruthy();
    expect(within(filterSection).getByText("Horizontal control distance")).toBeTruthy();
    expect(within(filterSection).getByText("2 original candidate(s)")).toBeTruthy();
    expect(within(filterSection).getByText("1 kept candidate(s)")).toBeTruthy();
    expect(within(filterSection).getByText("1 removed candidate(s)")).toBeTruthy();
    expect(
      within(filterSection).getByText("kept sample output_id: left_stick:77777")
    ).toBeTruthy();
    expect(
      within(filterSection).getByText("removed sample output_id: left_stick:09580")
    ).toBeTruthy();
  });

  it("updates selected scalar preset no-strong-input filter and handles zero kept", () => {
    render(<TargetGeneratorPanelHarness />);
    const panel = screen.getByLabelText("Target-generator dev/pro report");
    const selector = within(panel).getByLabelText("Scalar-derived preset");

    fireEvent.change(selector, {
      target: { value: "vertical-control-distance-120" }
    });

    const filterSection = screen.getByLabelText(
      "Selected scalar preset no-strong-input filter"
    );
    expect(within(filterSection).getByText("Vertical control distance")).toBeTruthy();
    expect(within(filterSection).getByText("1 original candidate(s)")).toBeTruthy();
    expect(within(filterSection).getByText("0 kept candidate(s)")).toBeTruthy();
    expect(within(filterSection).getByText("1 removed candidate(s)")).toBeTruthy();
    expect(within(filterSection).getByText("kept sample output_id: none")).toBeTruthy();
  });

  it("does not render full filtered scalar candidate export data", () => {
    renderPanel();
    const filterSection = screen.getByLabelText(
      "Selected scalar preset no-strong-input filter"
    );

    expect(within(filterSection).queryByText("keptOutputIds")).toBeNull();
    expect(within(filterSection).queryByText("removedOutputIds")).toBeNull();
    expect(within(filterSection).queryByText("candidateSet")).toBeNull();
  });

  it("renders strongest horizontal within no-strong-input ranking summary", () => {
    renderPanel();
    const section = screen.getByLabelText(
      "Strongest horizontal within no-strong-input envelope"
    );

    expect(
      within(section).getAllByText("Strongest horizontal within envelope").length
    ).toBeGreaterThan(0);
    expect(
      within(section).getByText("metric: horizontal_component_magnitude")
    ).toBeTruthy();
    expect(within(section).getByText("2 ranked output_id(s)")).toBeTruthy();
    expect(within(section).getByText("left_stick:77777: 70")).toBeTruthy();
    expect(within(section).getByText("left_stick:00000: 10")).toBeTruthy();
  });

  it("renders ranking warning without final-outcome or global-optimization wording", () => {
    renderPanel();
    const section = screen.getByLabelText(
      "Strongest horizontal within no-strong-input envelope"
    );

    expect(
      within(section).getByText(
        /Scalar ranking inside a conservative no-strong-input envelope/
      )
    ).toBeTruthy();
    expect(within(section).queryByText(/final_outcome/)).toBeNull();
    expect(within(section).queryByText(/multi-slot|global optimization/i)).toBeNull();
  });

  it("handles missing or empty sections without crashing", () => {
    const report = {
      ...buildTargetGeneratorDevReport({ dataset: mockDataset() }),
      membershipSummaries: [],
      candidateSetSummaries: [],
      explanationSummaries: [],
      scalarPresetSections: [],
      scalarExamples: [],
      diagnosticGroups: [],
      limitations: []
    } satisfies TargetGeneratorDevReport;

    render(<TargetGeneratorReportPanel report={report} />);

    expect(screen.getByText("No membership summaries.")).toBeTruthy();
    expect(screen.getByText("No candidate-set summaries.")).toBeTruthy();
    expect(screen.getByText("No explanation summaries.")).toBeTruthy();
    expect(screen.getByText("No scalar preset summaries.")).toBeTruthy();
    expect(screen.getByText("No diagnostics.")).toBeTruthy();
    expect(screen.getByText("No limitations.")).toBeTruthy();
  });

  it("does not render realization pipeline output", () => {
    renderPanel();

    expect(screen.queryByText("Role plan")).toBeNull();
    expect(screen.queryByText("Restricted-field realization")).toBeNull();
  });
});

function renderPanel(): void {
  render(
    <TargetGeneratorReportPanel
      report={buildTargetGeneratorDevReport({ dataset: mockDataset() })}
    />
  );
}

function TargetGeneratorPanelHarness(): ReactElement {
  const [selectedScenarioId, setSelectedScenarioId] = useState(
    "standing-side-b-weak"
  );
  const [selectedScalarPresetId, setSelectedScalarPresetId] = useState(
    "horizontal-control-distance-over-60"
  );

  return (
    <TargetGeneratorReportPanel
      report={buildTargetGeneratorDevReport({
        dataset: mockDataset(),
        selectedScenarioId,
        selectedScalarPresetId
      })}
      onSelectedScenarioIdChange={setSelectedScenarioId}
      onSelectedScalarPresetIdChange={setSelectedScalarPresetId}
    />
  );
}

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
