import { describe, expect, it } from "vitest";
import { createCommittedSemanticIndexedDataset } from "../test/datasetFixtures";
import { buildTargetRequirementPresetViewModels } from "./targetRequirementPresetViewModel";
import { getTargetRequirementPreset } from "./targetRequirementPresets";
import { buildSourceBackedTargetExplanation } from "./sourceBackedTargetExplanation";

const runningEdgeCandidateMapVariantId =
  "grounded_movements.running.general.at_edge.tap_jump_on";
const dashToRunEdgeCandidateMapVariantId =
  "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on";
const aerialRunOffFirst4fCandidateMapVariantId =
  "aerial_movements.airborne.run_off_first_4f";

describe("source-backed target explanation", () => {
  it("builds no-smash target summary with no-smash group and scope", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const explanation = buildSourceBackedTargetExplanation({
      dataset,
      preset: getTargetRequirementPreset(
        "target-no-smash-grounded-attack-standing-neutral"
      )
    });

    expect(explanation.sourceBacked).toBe(true);
    expect(explanation.groupId).toBe("no-smash");
    expect(explanation.groupLabel).toBe("No-smash");
    expect(explanation.scopeLabels).toContain(
      "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK"
    );
    expect(explanation.requiredSourceOutcomeLabels).toHaveLength(5);
    expect(explanation.boundaryNotes).toContain(
      "No source-backed target here is no-strong-input."
    );
  });

  it("includes Crawl max speed source-label warning for crouching target", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const explanation = buildSourceBackedTargetExplanation({
      dataset,
      preset: getTargetRequirementPreset(
        "target-crouching-general-tap-jump-on-crawl-max-speed"
      )
    });

    expect(explanation.sourceBacked).toBe(true);
    expect(explanation.groupId).toBe("crouching-movement");
    expect(explanation.requiredSourceOutcomeLabels).toContain("Crawl max speed");
    expect(explanation.familyNotes).toContain(
      "Crawl max speed is a source outcome label from workbook/clean fixture normalization, not manual proof or speed verification."
    );
  });

  it("includes overlapping aerial label and Aerial movement boundary notes", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const explanation = buildSourceBackedTargetExplanation({
      dataset,
      preset: getTargetRequirementPreset(
        "target-aerial-general-tap-jump-on-fast-fall-eligible"
      )
    });

    expect(explanation.sourceBacked).toBe(true);
    expect(explanation.groupId).toBe("aerial-movement");
    expect(explanation.scopeLabels).toContain("Aerial Movements / General / LEFT_STICK");
    expect(explanation.requiredSourceOutcomeLabels).toContain(
      "Fast fall eligible"
    );
    expect(explanation.familyNotes).toContain(
      "Platform fallthrough and ledge avoidance depend on holding down. Fast fall also requires a quick downward input while falling."
    );
    expect(explanation.familyNotes.join(" ")).not.toMatch(/air_context: RUN_OFF_FIRST_4F/);
  });

  it("includes Aerial Run Off First 4F source references with air context", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const runOffPreset = buildTargetRequirementPresetViewModels({ dataset }).find(
      (candidate) =>
        candidate.queryPreview.hard_constraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id === aerialRunOffFirst4fCandidateMapVariantId &&
            constraint.outcome_label === "Aerial Jump"
        )
    );
    if (runOffPreset === undefined) {
      throw new Error("Expected promoted Aerial Run Off First 4F target preset.");
    }

    const explanation = buildSourceBackedTargetExplanation({
      dataset,
      preset: runOffPreset
    });

    expect(explanation.sourceBacked).toBe(true);
    expect(explanation.groupId).toBe("aerial-movement");
    expect(explanation.scopeLabels).toContain(
      "Aerial Movements / Airborne / 3 - Run Off First 4F / LEFT_STICK"
    );
    expect(explanation.requiredSourceOutcomeLabels).toContain("Aerial Jump");
    expect(explanation.sourceReferences[0]).toMatchObject({
      airContext: "RUN_OFF_FIRST_4F",
      mapVariantId: aerialRunOffFirst4fCandidateMapVariantId,
      registryId: "aerial_movement_airborne_run_off_first_4f_left_stick",
      sourceId: "ssbu_left_stick_aerial_movement_airborne_run_off_first_4f_v0"
    });
    expect(explanation.familyNotes).toContain("air_context: RUN_OFF_FIRST_4F");
    expect(explanation.familyNotes.join(" ")).toContain(
      "does not model Dashing, Dash-to-run transition timing/history"
    );
  });

  it("classifies running movement presets and keeps running-state boundary notes explicit", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const runningPreset = buildTargetRequirementPresetViewModels({ dataset }).find(
      (candidate) =>
        candidate.queryPreview.hard_constraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id ===
              "grounded_movements.running.general.tap_jump_on" &&
            constraint.outcome_label === "Run"
        )
    );
    if (runningPreset === undefined) {
      throw new Error("Expected promoted running movement target preset.");
    }

    const explanation = buildSourceBackedTargetExplanation({
      dataset,
      preset: runningPreset
    });

    expect(explanation.sourceBacked).toBe(true);
    expect(explanation.groupId).toBe("running-movement");
    expect(explanation.groupLabel).toBe("Running movement");
    expect(explanation.scopeLabels).toContain(
      "Grounded Movements / Running / General / LEFT_STICK"
    );
    expect(explanation.familyNotes).toContain(
      "Running source maps describe final resolved outcomes within the Running context; they do not model entering Running state."
    );
    expect(explanation.familyNotes).toContain(
      "Running source-backed targets do not model dash-to-run transition, run-entry history, or frame-specific behavior."
    );
    expect(explanation.familyNotes).not.toContain("Running edge contexts are excluded.");
    expect(explanation.sourceReferences[0]?.edgeContext).toBeUndefined();
  });

  it("classifies Running edge movement presets with edge context boundary notes", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const runningEdgePreset = buildTargetRequirementPresetViewModels({ dataset }).find(
      (candidate) =>
        candidate.queryPreview.hard_constraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id === runningEdgeCandidateMapVariantId &&
            constraint.outcome_label === "Run-Turnaround"
        )
    );
    if (runningEdgePreset === undefined) {
      throw new Error("Expected promoted Running edge movement target preset.");
    }

    const explanation = buildSourceBackedTargetExplanation({
      dataset,
      preset: runningEdgePreset
    });

    expect(explanation.sourceBacked).toBe(true);
    expect(explanation.groupId).toBe("running-movement");
    expect(explanation.groupLabel).toBe("Running movement");
    expect(explanation.scopeLabels).toContain(
      "Grounded Movements / Running / General (At The Edge) / LEFT_STICK"
    );
    expect(explanation.requiredSourceOutcomeLabels).toContain("Run-Turnaround");
    expect(explanation.sourceReferences[0]?.edgeContext).toBe("AT_EDGE");
    expect(explanation.familyNotes).toContain(
      "Running edge targets stay within the Running / General (At The Edge) source context and do not model ledge-grab behavior, entering Running state, dash-to-run transition/history, or generic edge-state behavior."
    );
    expect(explanation.familyNotes).toContain("edge_context: AT_EDGE");
    expect(explanation.familyNotes).toContain(
      "Edge context is part of the source qualifier, not a separate movement state."
    );
  });

  it("classifies Dashing Dash movement presets with frame-window boundary notes", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const dashingPreset = buildTargetRequirementPresetViewModels({ dataset }).find(
      (candidate) =>
        candidate.queryPreview.hard_constraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id ===
              "grounded_movements.dashing.dash.f15.tap_jump_off" &&
            constraint.outcome_label === "Dash"
        )
    );
    if (dashingPreset === undefined) {
      throw new Error("Expected promoted Dashing Dash movement target preset.");
    }

    const explanation = buildSourceBackedTargetExplanation({
      dataset,
      preset: dashingPreset
    });

    expect(explanation.sourceBacked).toBe(true);
    expect(explanation.groupId).toBe("dashing-movement");
    expect(explanation.groupLabel).toBe("Dashing movement");
    expect(explanation.scopeLabels).toContain(
      "Grounded Movements / Dashing / Dash / F15 (No Tap Jump) / LEFT_STICK"
    );
    expect(explanation.requiredSourceOutcomeLabels).toContain("Dash");
    expect(explanation.sourceReferences[0]).toMatchObject({
      dashContext: "DASH",
      frameWindow: "F15",
      tapJump: "OFF"
    });
    expect(explanation.familyNotes).toContain(
      "Dashing source maps describe final resolved outcomes within the named Dashing / Dash source context and frame window only."
    );
    expect(explanation.familyNotes).toContain(
      "Dashing source maps do not model entering Dash state, generic Dash behavior across all frames, Dash-to-run transition behavior, run-entry history, ledge-grab behavior, generic edge-state behavior outside the named source context, or character-specific behavior."
    );
    expect(explanation.familyNotes).toContain(
      "Non-edge Dashing targets remain distinct from the Dashing edge targets promoted for at-edge source contexts."
    );
    expect(explanation.familyNotes).toContain("dash_context: DASH");
    expect(explanation.familyNotes).toContain("frame_window: F15");
    expect(explanation.familyNotes).toContain("tap_jump: OFF");
  });

  it("classifies Dashing edge movement presets with at-edge metadata", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const dashingEdgePreset = buildTargetRequirementPresetViewModels({ dataset }).find(
      (candidate) =>
        candidate.queryPreview.hard_constraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id ===
              "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on" &&
            constraint.outcome_label === "Buffered Coyote Jump"
        )
    );
    if (dashingEdgePreset === undefined) {
      throw new Error("Expected promoted Dashing edge movement target preset.");
    }

    const explanation = buildSourceBackedTargetExplanation({
      dataset,
      preset: dashingEdgePreset
    });

    expect(explanation.sourceBacked).toBe(true);
    expect(explanation.groupId).toBe("dashing-movement");
    expect(explanation.groupLabel).toBe("Dashing movement");
    expect(explanation.scopeLabels).toContain(
      "Grounded Movements / Dashing / Dash / F16 Onward (At The Edge) / LEFT_STICK"
    );
    expect(explanation.requiredSourceOutcomeLabels).toContain(
      "Buffered Coyote Jump"
    );
    expect(explanation.sourceReferences[0]).toMatchObject({
      dashContext: "DASH",
      edgeContext: "AT_EDGE",
      frameWindow: "F16_ONWARD",
      tapJump: "ON"
    });
    expect(explanation.familyNotes).toContain(
      "Dashing edge targets stay within the named Dashing / Dash at-edge source context and frame window only."
    );
    expect(explanation.familyNotes).toContain("edge_context: AT_EDGE");
    expect(explanation.familyNotes).toContain(
      "Edge context is part of the source qualifier, not a separate movement state."
    );
  });

  it("classifies Dash-to-run movement presets under Dashing with transition metadata", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const dashToRunPreset = buildTargetRequirementPresetViewModels({ dataset }).find(
      (candidate) =>
        candidate.queryPreview.hard_constraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id === dashToRunEdgeCandidateMapVariantId &&
            constraint.outcome_label === "Dash to Run"
        )
    );
    if (dashToRunPreset === undefined) {
      throw new Error("Expected promoted Dash-to-run movement target preset.");
    }

    const explanation = buildSourceBackedTargetExplanation({
      dataset,
      preset: dashToRunPreset
    });

    expect(explanation.sourceBacked).toBe(true);
    expect(explanation.groupId).toBe("dashing-movement");
    expect(explanation.groupLabel).toBe("Dashing movement");
    expect(explanation.scopeLabels).toContain(
      "Grounded Movements / Dashing / Dash to Run / F2 to F6 (At The Edge) / LEFT_STICK"
    );
    expect(explanation.requiredSourceOutcomeLabels).toContain("Dash to Run");
    expect(explanation.sourceReferences[0]).toMatchObject({
      dashContext: "DASH_TO_RUN",
      edgeContext: "AT_EDGE",
      frameWindow: "F2_TO_F6",
      tapJump: "ON"
    });
    expect(explanation.familyNotes).toContain(
      "Dash-to-run source maps describe final resolved outcomes within the named Dashing / Dash to Run source context, frame window, tap-jump setting, and edge qualifier only."
    );
    expect(explanation.familyNotes).toContain(
      "Dash-to-run source maps remain distinct from Dashing / Dash source maps."
    );
    expect(explanation.familyNotes).toContain("dash_context: DASH_TO_RUN");
    expect(explanation.familyNotes).toContain("frame_window: F2_TO_F6");
    expect(explanation.familyNotes).toContain("tap_jump: ON");
    expect(explanation.familyNotes).toContain("edge_context: AT_EDGE");
  });

  it("classifies promoted standing-forward grounded attack targets separately from no-smash", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const forwardPreset = buildTargetRequirementPresetViewModels({ dataset }).find(
      (candidate) =>
        candidate.queryPreview.hard_constraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id === "grounded_attacks.standing.forward"
        )
    );
    if (forwardPreset === undefined) {
      throw new Error("Expected promoted grounded attack forward target preset.");
    }

    const explanation = buildSourceBackedTargetExplanation({
      dataset,
      preset: forwardPreset
    });

    expect(explanation.sourceBacked).toBe(true);
    expect(explanation.groupId).toBe("grounded-attack");
    expect(explanation.groupLabel).toBe("Grounded attack");
    expect(explanation.scopeLabels).toContain(
      "Grounded Attacks / Standing / 6 - Forward / LEFT_STICK"
    );
    expect(explanation.scopeLabels).not.toContain(
      "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK"
    );
    expect(explanation.familyNotes).toContain(
      "No-smash remains scoped to Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK."
    );
    expect(explanation.authorityNotes).toContain(
      "No source-backed target here is no-strong-input."
    );
  });

  it("classifies standing movement presets as standing-movement", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const explanation = buildSourceBackedTargetExplanation({
      dataset,
      preset: getTargetRequirementPreset("target-semantic-standing-ground-walk")
    });

    expect(explanation.sourceBacked).toBe(true);
    expect(explanation.groupId).toBe("standing-movement");
    expect(explanation.groupLabel).toBe("Standing movement");
    expect(explanation.scopeLabels).toContain(
      "Grounded Movements / Standing / Ground (Tap Jump Off) / LEFT_STICK"
    );
  });

  it("classifies Walking movement presets with fused-label notes", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const walkingPreset = buildTargetRequirementPresetViewModels({ dataset }).find(
      (candidate) =>
        candidate.queryPreview.hard_constraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id ===
              "grounded_movements.walking.ground.tap_jump_off" &&
            constraint.outcome_label === "Walk / Turnaround"
        )
    );
    if (walkingPreset === undefined) {
      throw new Error("Expected promoted Walking movement target preset.");
    }

    const explanation = buildSourceBackedTargetExplanation({
      dataset,
      preset: walkingPreset
    });

    expect(explanation.sourceBacked).toBe(true);
    expect(explanation.groupId).toBe("walking-movement");
    expect(explanation.groupLabel).toBe("Walking movement");
    expect(explanation.scopeLabels).toContain(
      "Grounded Movements / Walking / Ground (Tap Jump Off) / LEFT_STICK"
    );
    expect(explanation.requiredSourceOutcomeLabels).toContain(
      "Walk / Turnaround"
    );
    expect(explanation.familyNotes).toContain(
      "Walking source maps describe final resolved outcomes within the named Walking context; they do not model entering Walking state."
    );
    expect(explanation.familyNotes).toContain(
      "Walking edge targets stay scoped to edge-marked Walking source maps only; they do not model ledge mechanics, generic edge eligibility, or Teeter behavior."
    );
    expect(explanation.familyNotes).toContain(
      "Walk / Turnaround is an approved Walking-only fused source outcome label for same-color source rows."
    );
  });

  it("classifies Walking edge movement presets with edge context boundary notes", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const walkingEdgePreset = buildTargetRequirementPresetViewModels({ dataset }).find(
      (candidate) =>
        candidate.queryPreview.hard_constraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id ===
              "grounded_movements.walking.ground.at_edge.tap_jump_on" &&
            constraint.outcome_label === "Walk / Turnaround"
        )
    );
    if (walkingEdgePreset === undefined) {
      throw new Error("Expected promoted Walking edge movement target preset.");
    }

    const explanation = buildSourceBackedTargetExplanation({
      dataset,
      preset: walkingEdgePreset
    });

    expect(explanation.sourceBacked).toBe(true);
    expect(explanation.groupId).toBe("walking-movement");
    expect(explanation.groupLabel).toBe("Walking movement");
    expect(explanation.scopeLabels).toContain(
      "Grounded Movements / Walking / Ground - At The Edge / LEFT_STICK"
    );
    expect(explanation.requiredSourceOutcomeLabels).toContain(
      "Walk / Turnaround"
    );
    expect(explanation.sourceReferences[0]?.edgeContext).toBe("AT_EDGE");
    expect(explanation.familyNotes).toContain(
      "Walking source maps describe final resolved outcomes within the named Walking context; they do not model entering Walking state."
    );
    expect(explanation.familyNotes).toContain(
      "Walking edge targets stay scoped to edge-marked Walking source maps only; they do not model ledge mechanics, generic edge eligibility, or Teeter behavior."
    );
    expect(explanation.familyNotes).toContain("edge_context: AT_EDGE");
    expect(explanation.familyNotes).toContain(
      "Edge context is part of the source qualifier, not a separate movement state."
    );
  });

  it("falls back unknown promoted inclusion map variants to other source-backed", () => {
    const explanation = buildSourceBackedTargetExplanation({
      preset: {
        id: "target-source-backed-unknown-test",
        label: "Source-backed / Experimental: Test",
        shortLabel: "Experimental Test",
        categoryId: "source-backed-semantic",
        description: "Require Test in Experimental / Test / LEFT_STICK.",
        targetDirectionKey: 5,
        hardConstraints: [
          {
            kind: "resolved_outcome",
            constraint_id: "target-source-backed-unknown-test-in",
            label: "Experimental Test membership",
            map_variant_id: "experimental.semantic.test",
            outcome_label: "Test",
            operator: "EQUALS"
          }
        ],
        softObjectives: [],
        sourceReferences: [
          {
            registryId: "experimental_semantic_test_left_stick",
            sourceId: "ssbu_left_stick_experimental_semantic_test_v0",
            mapVariantId: "experimental.semantic.test",
            sourceOutcomeLabel: "Test"
          }
        ],
        boundaryNotes: [],
        safeReason:
          "Derived from promoted validated resolved-outcome memberships for source-backed inclusion targets."
      }
    });

    expect(explanation.sourceBacked).toBe(true);
    expect(explanation.groupId).toBe("other-source-backed");
    expect(explanation.groupLabel).toBe("Other source-backed");
    expect(explanation.scopeLabels).toContain("experimental.semantic.test / LEFT_STICK");
  });

  it("keeps blocked movement contexts absent while exposing Teeter and Dashing edge source-backed explanation references", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const explanations = buildTargetRequirementPresetViewModels({ dataset }).map(
      (preset) =>
        buildSourceBackedTargetExplanation({
          dataset,
          preset
        })
    );
    const sourceReferenceText = explanations
      .flatMap((explanation) =>
        explanation.sourceReferences.flatMap((reference) => [
          reference.registryId ?? "",
          reference.sourceId ?? "",
          reference.mapVariantId ?? "",
          reference.scope ?? "",
          reference.airContext === undefined
            ? ""
            : `air_context: ${reference.airContext}`
        ])
      )
      .join("\n");

    expect(sourceReferenceText).toContain(
      "grounded_movements.walking.ground.at_edge.tap_jump_on"
    );
    expect(sourceReferenceText).toContain(
      "Grounded Movements / Walking / Ground - At The Edge / LEFT_STICK"
    );
    expect(sourceReferenceText).toContain(runningEdgeCandidateMapVariantId);
    expect(sourceReferenceText).toContain(
      "Grounded Movements / Running / General (At The Edge) / LEFT_STICK"
    );
    expect(sourceReferenceText).toContain(
      "grounded_movements.standing.teeter.tap_jump_off"
    );
    expect(sourceReferenceText).toContain(
      "Grounded Movements / Standing / Teeter (Tap Jump Off) / LEFT_STICK"
    );
    expect(sourceReferenceText).toContain(
      "grounded_movements.standing.teeter.tap_jump_on"
    );
    expect(sourceReferenceText).toContain(
      "Grounded Movements / Standing / Teeter / LEFT_STICK"
    );
    expect(sourceReferenceText).toContain(
      "grounded_movements.dashing.dash.f15.tap_jump_off"
    );
    expect(sourceReferenceText).toContain(
      "Grounded Movements / Dashing / Dash / F15 (No Tap Jump) / LEFT_STICK"
    );
    expect(sourceReferenceText).toContain(
      "grounded_movements.dashing.dash.f16_onward.tap_jump_on"
    );
    expect(sourceReferenceText).toContain(
      "Grounded Movements / Dashing / Dash / F16 Onward / LEFT_STICK"
    );
    expect(sourceReferenceText).toContain(
      "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on"
    );
    expect(sourceReferenceText).toContain(
      "Grounded Movements / Dashing / Dash / F15 (At The Edge) / LEFT_STICK"
    );
    expect(sourceReferenceText).toContain(
      "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on"
    );
    expect(sourceReferenceText).toContain(
      "Grounded Movements / Dashing / Dash / F16 Onward (At The Edge) / LEFT_STICK"
    );
    expect(sourceReferenceText).toContain(dashToRunEdgeCandidateMapVariantId);
    expect(sourceReferenceText).toContain(
      "Grounded Movements / Dashing / Dash to Run / F2 to F6 (At The Edge) / LEFT_STICK"
    );
    expect(sourceReferenceText).toContain(aerialRunOffFirst4fCandidateMapVariantId);
    expect(sourceReferenceText).toContain(
      "Aerial Movements / Airborne / 3 - Run Off First 4F / LEFT_STICK"
    );
    expect(sourceReferenceText).toContain("air_context: RUN_OFF_FIRST_4F");
    expect(sourceReferenceText).not.toMatch(/dash_context: RUN_OFF_FIRST_4F/i);
    expect(sourceReferenceText).not.toMatch(/\bblocked\b/i);
  });

  it("does not treat numeric presets as source-backed", () => {
    const explanation = buildSourceBackedTargetExplanation({
      preset: getTargetRequirementPreset("target-controlled-right-radius")
    });

    expect(explanation.sourceBacked).toBe(false);
    expect(explanation.groupId).toBeUndefined();
    expect(explanation.requiredSourceOutcomeLabels).toEqual([]);
    expect(explanation.scopeLabels).toEqual([]);
  });
});
