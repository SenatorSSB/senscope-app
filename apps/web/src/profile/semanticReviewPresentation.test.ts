import type { AssignmentSemanticInspection } from "../realization/semanticAssignmentInspection";
import { describe, expect, it } from "vitest";
import {
  buildMovementOutcomeContextPresentations,
  buildNoSmashAssignmentExplanation,
  classifyCompoundPresetFit,
  getNoSmashAssignmentStatus
} from "./semanticReviewPresentation";

describe("semanticReviewPresentation", () => {
  it("classifies compound preset fit states including not evaluable", () => {
    expect(
      classifyCompoundPresetFit({
        presetId: "preset-full",
        label: "Full",
        satisfied: true,
        evaluatedRequirementCount: 2,
        satisfiedRequirementCount: 2,
        failedRequirementCount: 0,
        diagnostics: []
      })
    ).toBe("fully_matched");

    expect(
      classifyCompoundPresetFit({
        presetId: "preset-partial",
        label: "Partial",
        satisfied: false,
        evaluatedRequirementCount: 2,
        satisfiedRequirementCount: 1,
        failedRequirementCount: 1,
        diagnostics: []
      })
    ).toBe("partially_matched");

    expect(
      classifyCompoundPresetFit({
        presetId: "preset-none",
        label: "None",
        satisfied: false,
        evaluatedRequirementCount: 2,
        satisfiedRequirementCount: 0,
        failedRequirementCount: 2,
        diagnostics: [
          {
            severity: "error",
            code: "in_requirement_not_satisfied",
            message: "not matched"
          }
        ]
      })
    ).toBe("not_matched");

    expect(
      classifyCompoundPresetFit({
        presetId: "preset-missing",
        label: "Missing",
        satisfied: false,
        evaluatedRequirementCount: 2,
        satisfiedRequirementCount: 0,
        failedRequirementCount: 2,
        diagnostics: [
          {
            severity: "error",
            code: "output_id_missing",
            message: "output required"
          }
        ]
      })
    ).toBe("not_evaluable");
  });

  it("builds no-smash explanation chain from raw to membership outcome", () => {
    const inspection = createInspection({
      outputId: "left_stick:test-output",
      noSmash: {
        available: true,
        excludedByNoSmash: true,
        membershipId: "no_smash_grounded_attacks_standing_neutral_left_stick.v1",
        registryId: "no_smash_grounded_attacks_standing_neutral_left_stick",
        contextLabel: "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK"
      }
    });

    expect(getNoSmashAssignmentStatus(inspection)).toBe("excluded");
    expect(buildNoSmashAssignmentExplanation(inspection)).toContain(
      "raw (128, 128) -> output_id left_stick:test-output"
    );
    expect(buildNoSmashAssignmentExplanation(inspection)).toContain(
      "membership_id no_smash_grounded_attacks_standing_neutral_left_stick.v1"
    );
    expect(buildNoSmashAssignmentExplanation(inspection)).toContain(
      "excluded by no-smash"
    );
  });

  it("keeps promoted movement contexts separate", () => {
    const inspection = createInspection({
      outputId: "left_stick:dash",
      movementOutcomes: [
        {
          registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
          sourceId: "source-1",
          sourceKind: "validated_resolved_outcome_membership",
          sourceState: "Standing",
          mapVariantId: "grounded_movements.standing.ground.tap_jump_off",
          mapVariantLabel: "Standing / 1 - Ground (Tap Jump Off)",
          membershipCount: 3,
          matchedOutcomeLabels: ["Walk"],
          matchedMembershipIds: ["membership.walk"]
        },
        {
          registryId: "standing_grounded_movement_platform_tap_jump_off_left_stick",
          sourceId: "source-2",
          sourceKind: "validated_resolved_outcome_membership",
          sourceState: "Standing",
          mapVariantId: "grounded_movements.standing.platform.tap_jump_off",
          mapVariantLabel: "Standing / 2 - Platform (Tap Jump Off)",
          membershipCount: 4,
          matchedOutcomeLabels: [],
          matchedMembershipIds: []
        },
        {
          registryId: "standing_grounded_movement_ground_tap_jump_on_left_stick",
          sourceId: "source-3",
          sourceKind: "validated_resolved_outcome_membership",
          sourceState: "Standing",
          mapVariantId: "grounded_movements.standing.ground.tap_jump_on",
          mapVariantLabel: "Standing / 3 - Ground",
          membershipCount: 0,
          matchedOutcomeLabels: [],
          matchedMembershipIds: []
        }
      ]
    });

    const contexts = buildMovementOutcomeContextPresentations(inspection);

    expect(contexts).toHaveLength(3);
    const byRegistry = new Map(contexts.map((context) => [context.registryId, context]));
    expect(
      byRegistry.get("standing_grounded_movement_ground_tap_jump_off_left_stick")
        ?.status
    ).toBe("matched");
    expect(
      byRegistry.get("standing_grounded_movement_platform_tap_jump_off_left_stick")
        ?.status
    ).toBe("not_matched");
    expect(
      byRegistry.get("standing_grounded_movement_ground_tap_jump_on_left_stick")
        ?.status
    ).toBe("no_semantic_data");
  });

  it("reports unresolved output_id for each available movement context", () => {
    const inspection = createInspection({
      movementOutcomes: [
        {
          registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
          sourceId: "source-1",
          sourceKind: "validated_resolved_outcome_membership",
          sourceState: "Standing",
          mapVariantId: "grounded_movements.standing.ground.tap_jump_off",
          mapVariantLabel: "Standing / 1 - Ground (Tap Jump Off)",
          membershipCount: 3,
          matchedOutcomeLabels: [],
          matchedMembershipIds: []
        }
      ]
    });

    const contexts = buildMovementOutcomeContextPresentations(inspection);
    const groundOff = contexts.find(
      (context) =>
        context.registryId ===
        "standing_grounded_movement_ground_tap_jump_off_left_stick"
    );

    expect(groundOff?.status).toBe("unresolved_output_id");
    expect(groundOff?.explanation).toContain("output_id unresolved");
  });

  it("keeps crouching source state context when promoted crouching data is present", () => {
    const inspection = createInspection({
      outputId: "left_stick:crouch-crawl",
      movementOutcomes: [
        {
          registryId: "crouching_grounded_movement_general_tap_jump_off_left_stick",
          sourceId: "source-crouch-1",
          sourceKind: "validated_resolved_outcome_membership",
          sourceState: "Crouching",
          mapVariantId: "grounded_movements.crouching.general.tap_jump_off",
          mapVariantLabel: "Crouching / 1 - General (Tap Jump Off)",
          membershipCount: 2,
          matchedOutcomeLabels: ["Crawl"],
          matchedMembershipIds: ["membership.crouch.crawl"]
        }
      ]
    });

    const contexts = buildMovementOutcomeContextPresentations(inspection);
    expect(contexts).toHaveLength(1);
    expect(contexts[0]?.sourceState).toBe("Crouching");
    expect(contexts[0]?.mapVariantLabel).toBe(
      "Crouching / 1 - General (Tap Jump Off)"
    );
  });

  it("keeps Walking source state context with fused-label boundary wording", () => {
    const inspection = createInspection({
      outputId: "left_stick:walking-turnaround",
      movementOutcomes: [
        {
          registryId: "walking_grounded_movement_ground_tap_jump_off_left_stick",
          sourceId:
            "ssbu_left_stick_grounded_movement_walking_ground_tap_jump_off_v0",
          sourceKind: "validated_resolved_outcome_membership",
          sourceState: "Walking",
          mapVariantId: "grounded_movements.walking.ground.tap_jump_off",
          mapVariantLabel: "Walking / 1 - Ground (Tap Jump Off)",
          membershipCount: 5,
          matchedOutcomeLabels: ["Walk / Turnaround"],
          matchedMembershipIds: [
            "walking_grounded_movement_ground_tap_jump_off_left_stick.walk_/_turnaround_output_ids.v1"
          ]
        }
      ]
    });

    const contexts = buildMovementOutcomeContextPresentations(inspection);
    expect(contexts).toHaveLength(1);
    expect(contexts[0]?.sourceState).toBe("Walking");
    expect(contexts[0]?.matchedOutcomeLabels).toEqual(["Walk / Turnaround"]);
    expect(contexts[0]?.matchedOutcomeLabels).not.toContain("Walk");
    expect(contexts[0]?.matchedOutcomeLabels).not.toContain("Turnaround");
    expect(contexts[0]?.explanation).toContain(
      "Grounded Movements / Walking / LEFT_STICK"
    );
    expect(contexts[0]?.explanation).toContain(
      "Walking source maps describe final resolved outcomes within the named Walking context; they do not model entering Walking state."
    );
    expect(contexts[0]?.explanation).toContain(
      "Walk / Turnaround is an approved Walking-only fused source outcome label for same-color source rows."
    );
  });

  it("keeps Walking edge context as an at-edge source qualifier in presentation wording", () => {
    const inspection = createInspection({
      outputId: "left_stick:walking-edge-turnaround",
      movementOutcomes: [
        {
          registryId: "walking_grounded_movement_ground_at_edge_left_stick",
          sourceId:
            "ssbu_left_stick_grounded_movement_walking_ground_at_edge_v0",
          sourceKind: "validated_resolved_outcome_membership",
          sourceState: "Walking",
          edgeContext: "AT_EDGE",
          mapVariantId: "grounded_movements.walking.ground.at_edge.tap_jump_on",
          mapVariantLabel: "Walking / 4 - Ground - At The Edge",
          membershipCount: 8,
          matchedOutcomeLabels: ["Walk / Turnaround"],
          matchedMembershipIds: [
            "walking_grounded_movement_ground_at_edge_left_stick.walk_/_turnaround_output_ids.v1"
          ]
        }
      ]
    });

    const contexts = buildMovementOutcomeContextPresentations(inspection);
    expect(contexts).toHaveLength(1);
    expect(contexts[0]?.sourceState).toBe("Walking");
    expect(contexts[0]?.edgeContext).toBe("AT_EDGE");
    expect(contexts[0]?.explanation).toContain(
      "Grounded Movements / Walking / Ground - At The Edge / LEFT_STICK"
    );
    expect(contexts[0]?.explanation).toContain(
      "Walking edge source maps describe final resolved outcomes within the named Walking edge context"
    );
    expect(contexts[0]?.explanation).toContain("edge_context: AT_EDGE");
    expect(contexts[0]?.explanation).toContain(
      "not a separate movement state"
    );
    expect(contexts[0]?.explanation).toContain("ledge grab behavior");
    expect(contexts[0]?.explanation).toContain("Teeter behavior");
    expect(contexts[0]?.explanation).toContain(
      "generic edge-state behavior outside the named source context"
    );
  });

  it("keeps airborne source state context and fused aerial outcome labels", () => {
    const inspection = createInspection({
      outputId: "left_stick:aerial-fast-fall-ledgehop",
      movementOutcomes: [
        {
          registryId: "aerial_movement_general_tap_jump_on_left_stick",
          sourceId: "source-airborne-1",
          sourceKind: "validated_resolved_outcome_membership",
          sourceState: "Airborne",
          mapVariantId: "aerial_movements.general.tap_jump_on",
          mapVariantLabel: "Airborne / 2 - General",
          membershipCount: 2,
          matchedOutcomeLabels: ["Fast Fall / Don't Catch Ledge"],
          matchedMembershipIds: ["membership.aerial.fast_fall_dont_catch_ledge"]
        }
      ]
    });

    const contexts = buildMovementOutcomeContextPresentations(inspection);
    expect(contexts).toHaveLength(1);
    expect(contexts[0]?.sourceState).toBe("Airborne");
    expect(contexts[0]?.matchedOutcomeLabels).toEqual([
      "Fast Fall / Don't Catch Ledge"
    ]);
    expect(contexts[0]?.explanation).toContain("Aerial Movements / General / LEFT_STICK");
    expect(contexts[0]?.explanation).toContain(
      "Fast Fall / Don't Catch Ledge is a fused source outcome label for the shared Airborne #00FF00 threshold region."
    );
    expect(contexts[0]?.matchedOutcomeLabels).not.toContain("Fast Fall");
    expect(contexts[0]?.matchedOutcomeLabels).not.toContain("Don't Catch Ledge");
  });

  it("keeps Aerial Run Off First 4F as an air-context source qualifier", () => {
    const inspection = createInspection({
      outputId: "left_stick:aerial-run-off-jump",
      movementOutcomes: [
        {
          registryId: "aerial_movement_airborne_run_off_first_4f_left_stick",
          sourceId: "ssbu_left_stick_aerial_movement_airborne_run_off_first_4f_v0",
          sourceKind: "validated_resolved_outcome_membership",
          sourceState: "Airborne",
          airContext: "RUN_OFF_FIRST_4F",
          mapVariantId: "aerial_movements.airborne.run_off_first_4f",
          mapVariantLabel: "Airborne / 3 - Run Off First 4F",
          membershipCount: 1,
          matchedOutcomeLabels: ["Aerial Jump"],
          matchedMembershipIds: [
            "aerial_movement_airborne_run_off_first_4f_left_stick.aerial_jump_output_ids.v1"
          ]
        }
      ]
    });

    const contexts = buildMovementOutcomeContextPresentations(inspection);

    expect(contexts).toHaveLength(1);
    expect(contexts[0]?.airContext).toBe("RUN_OFF_FIRST_4F");
    expect(contexts[0]?.explanation).toContain(
      "Aerial Movements / Airborne / 3 - Run Off First 4F / LEFT_STICK"
    );
    expect(contexts[0]?.explanation).toContain(
      "air_context: RUN_OFF_FIRST_4F is a source qualifier under Aerial movement, not a separate movement state."
    );
    expect(contexts[0]?.explanation).toContain(
      "does not model Dashing, Dash-to-run transition timing/history"
    );
  });

  it("keeps running source state context with explicit non-transition boundary wording", () => {
    const inspection = createInspection({
      outputId: "left_stick:running-turnaround",
      movementOutcomes: [
        {
          registryId: "running_grounded_movement_general_tap_jump_on_left_stick",
          sourceId: "source-running-1",
          sourceKind: "validated_resolved_outcome_membership",
          sourceState: "Running",
          mapVariantId: "grounded_movements.running.general.tap_jump_on",
          mapVariantLabel: "Running / 2 - General",
          membershipCount: 2,
          matchedOutcomeLabels: ["Run-Turnaround"],
          matchedMembershipIds: ["membership.running.run_turnaround"]
        }
      ]
    });

    const contexts = buildMovementOutcomeContextPresentations(inspection);
    expect(contexts).toHaveLength(1);
    expect(contexts[0]?.sourceState).toBe("Running");
    expect(contexts[0]?.explanation).toContain(
      "Grounded Movements / Running / General / LEFT_STICK"
    );
    expect(contexts[0]?.explanation).toContain(
      "do not model entering Running state"
    );
    expect(contexts[0]?.explanation).toContain(
      "dash-to-run transition, run-entry history, or frame-specific behavior"
    );
    expect(contexts[0]?.explanation).not.toContain("Running edge contexts are excluded");
  });

  it("keeps Dashing Dash frame-window metadata and boundary wording in presentation context", () => {
    const inspection = createInspection({
      outputId: "left_stick:dashing-dash",
      movementOutcomes: [
        {
          registryId: "dashing_grounded_movement_dash_f15_tap_jump_off_left_stick",
          sourceId:
            "ssbu_left_stick_grounded_movement_dashing_dash_f15_tap_jump_off_v0",
          sourceKind: "validated_resolved_outcome_membership",
          sourceState: "Dashing",
          dashContext: "DASH",
          frameWindow: "F15",
          tapJump: "OFF",
          mapVariantId: "grounded_movements.dashing.dash.f15.tap_jump_off",
          mapVariantLabel: "Dashing / Dash / 1 - F15 (Tap Jump Off)",
          membershipCount: 3,
          matchedOutcomeLabels: ["Dash"],
          matchedMembershipIds: [
            "dashing_grounded_movement_dash_f15_tap_jump_off_left_stick.dash_output_ids.v1"
          ]
        }
      ]
    });

    const contexts = buildMovementOutcomeContextPresentations(inspection);
    expect(contexts).toHaveLength(1);
    expect(contexts[0]).toMatchObject({
      sourceState: "Dashing",
      dashContext: "DASH",
      frameWindow: "F15",
      tapJump: "OFF"
    });
    expect(contexts[0]?.explanation).toContain(
      "Grounded Movements / Dashing / Dash / F15 (No Tap Jump) / LEFT_STICK"
    );
    expect(contexts[0]?.explanation).toContain(
      "Dashing source maps describe final resolved outcomes within the named Dashing / Dash source context and frame window only"
    );
    expect(contexts[0]?.explanation).toContain(
      "do not model entering Dash state, generic Dash behavior across all frames, Dash-to-run transition behavior, run-entry history, ledge-grab behavior, generic edge-state behavior outside the named source context, or character-specific behavior"
    );
    expect(contexts[0]?.explanation).toContain(
      "Non-edge Dashing source maps remain distinct from the Dashing edge source maps promoted for at-edge contexts."
    );
  });

  it("keeps Dashing edge context as an at-edge source qualifier in presentation wording", () => {
    const inspection = createInspection({
      outputId: "left_stick:dashing-edge-full-hop",
      movementOutcomes: [
        {
          registryId:
            "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick",
          sourceId:
            "ssbu_left_stick_grounded_movement_dashing_dash_f15_at_edge_tap_jump_on_v0",
          sourceKind: "validated_resolved_outcome_membership",
          sourceState: "Dashing",
          dashContext: "DASH",
          edgeContext: "AT_EDGE",
          frameWindow: "F15",
          tapJump: "ON",
          mapVariantId: "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on",
          mapVariantLabel: "Dashing / Dash / 4 - F15 (At The Edge)",
          membershipCount: 5,
          matchedOutcomeLabels: ["Full Hop"],
          matchedMembershipIds: [
            "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick.full_hop_output_ids.v1"
          ]
        }
      ]
    });

    const contexts = buildMovementOutcomeContextPresentations(inspection);
    expect(contexts).toHaveLength(1);
    expect(contexts[0]).toMatchObject({
      sourceState: "Dashing",
      dashContext: "DASH",
      edgeContext: "AT_EDGE",
      frameWindow: "F15",
      tapJump: "ON"
    });
    expect(contexts[0]?.explanation).toContain(
      "Grounded Movements / Dashing / Dash / F15 (At The Edge) / LEFT_STICK"
    );
    expect(contexts[0]?.explanation).toContain(
      "Dashing edge source maps describe final resolved outcomes within the named Dashing / Dash at-edge source context and frame window only"
    );
    expect(contexts[0]?.explanation).toContain("edge_context: AT_EDGE");
    expect(contexts[0]?.explanation).toContain("not a separate movement state");
    expect(contexts[0]?.explanation).toContain("ledge-grab behavior");
    expect(contexts[0]?.explanation).toContain(
      "generic edge-state behavior outside the named source context"
    );
    expect(contexts[0]?.explanation).toContain("Dash-to-run transition behavior");
    expect(contexts[0]?.explanation).not.toContain("Dash-to-run is included");
  });

  it("keeps Dash-to-run metadata and boundary wording in presentation context", () => {
    const inspection = createInspection({
      outputId: "left_stick:dash-to-run",
      movementOutcomes: [
        {
          registryId:
            "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick",
          sourceId:
            "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f2_to_f6_at_edge_tap_jump_on_v0",
          sourceKind: "validated_resolved_outcome_membership",
          sourceState: "Dashing",
          dashContext: "DASH_TO_RUN",
          edgeContext: "AT_EDGE",
          frameWindow: "F2_TO_F6",
          tapJump: "ON",
          mapVariantId:
            "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on",
          mapVariantLabel: "Dashing / Dash to Run / 5 - F2 to F6 (At The Edge)",
          membershipCount: 7,
          matchedOutcomeLabels: ["Dash to Run"],
          matchedMembershipIds: [
            "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick.dash_to_run_output_ids.v1"
          ]
        }
      ]
    });

    const contexts = buildMovementOutcomeContextPresentations(inspection);
    expect(contexts).toHaveLength(1);
    expect(contexts[0]).toMatchObject({
      sourceState: "Dashing",
      dashContext: "DASH_TO_RUN",
      edgeContext: "AT_EDGE",
      frameWindow: "F2_TO_F6",
      tapJump: "ON"
    });
    expect(contexts[0]?.explanation).toContain(
      "Grounded Movements / Dashing / Dash to Run / F2 to F6 (At The Edge) / LEFT_STICK"
    );
    expect(contexts[0]?.explanation).toContain(
      "Dash-to-run source maps describe final resolved outcomes within the named Dashing / Dash to Run source context"
    );
    expect(contexts[0]?.explanation).toContain(
      "remain distinct from Dashing / Dash source maps"
    );
    expect(contexts[0]?.explanation).toContain("edge_context: AT_EDGE");
    expect(contexts[0]?.explanation).toContain("not a separate movement state");
  });

  it("keeps Running edge context as an at-edge source qualifier in presentation wording", () => {
    const inspection = createInspection({
      outputId: "left_stick:running-edge-turnaround",
      movementOutcomes: [
        {
          registryId: "running_grounded_movement_general_at_edge_left_stick",
          sourceId:
            "ssbu_left_stick_grounded_movement_running_general_at_edge_v0",
          sourceKind: "validated_resolved_outcome_membership",
          sourceState: "Running",
          edgeContext: "AT_EDGE",
          mapVariantId: "grounded_movements.running.general.at_edge.tap_jump_on",
          mapVariantLabel: "Running / 3 - General (At The Edge)",
          membershipCount: 7,
          matchedOutcomeLabels: ["Run-Turnaround"],
          matchedMembershipIds: [
            "running_grounded_movement_general_at_edge_left_stick.run_turnaround_output_ids.v1"
          ]
        }
      ]
    });

    const contexts = buildMovementOutcomeContextPresentations(inspection);
    expect(contexts).toHaveLength(1);
    expect(contexts[0]?.sourceState).toBe("Running");
    expect(contexts[0]?.edgeContext).toBe("AT_EDGE");
    expect(contexts[0]?.explanation).toContain(
      "Grounded Movements / Running / General (At The Edge) / LEFT_STICK"
    );
    expect(contexts[0]?.explanation).toContain(
      "Running edge source maps describe final resolved outcomes within the Running / General (At The Edge) source context"
    );
    expect(contexts[0]?.explanation).toContain("edge_context: AT_EDGE");
    expect(contexts[0]?.explanation).toContain("not a separate movement state");
    expect(contexts[0]?.explanation).toContain("ledge-grab behavior");
    expect(contexts[0]?.explanation).toContain("dash-to-run transition/history");
    expect(contexts[0]?.explanation).toContain("generic edge-state behavior");
    expect(contexts[0]?.explanation).not.toContain("Teeter behavior");
  });

  it("uses explicit unknown/source-unavailable labels for missing context fields", () => {
    const inspection = createInspection({
      outputId: "left_stick:dash",
      noSmash: {
        available: true,
        excludedByNoSmash: false,
        registryId: "no_smash_grounded_attacks_standing_neutral_left_stick"
      },
      movementOutcomes: [
        {
          registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
          sourceId: "source-1",
          sourceKind: "validated_resolved_outcome_membership",
          sourceState: "Standing",
          mapVariantId: "grounded_movements.standing.ground.tap_jump_off",
          mapVariantLabel: "   ",
          membershipCount: 1,
          matchedOutcomeLabels: ["Walk"],
          matchedMembershipIds: ["membership.walk"]
        }
      ]
    });

    const contexts = buildMovementOutcomeContextPresentations(inspection);
    const groundOff = contexts.find(
      (context) =>
        context.registryId ===
        "standing_grounded_movement_ground_tap_jump_off_left_stick"
    );

    expect(groundOff?.mapVariantLabel).toBe("Unknown source context");
    expect(groundOff?.explanation).toContain("included outcomes: Walk");
  });

  it("marks missing no-smash membership id as unavailable instead of inventing a label", () => {
    const inspection = createInspection({
      outputId: "left_stick:test-output",
      noSmash: {
        available: true,
        excludedByNoSmash: false,
        registryId: "no_smash_grounded_attacks_standing_neutral_left_stick",
        contextLabel: "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK"
      }
    });

    expect(buildNoSmashAssignmentExplanation(inspection)).toContain(
      "membership_id unavailable (source-backed no-smash lookup)"
    );
  });
});

function createInspection(
  overrides: Partial<AssignmentSemanticInspection>
): AssignmentSemanticInspection {
  return {
    rawCoord: {
      raw_x: 128,
      raw_y: 128
    },
    noSmash: {
      available: true,
      excludedByNoSmash: false,
      registryId: "no_smash_grounded_attacks_standing_neutral_left_stick"
    },
    movementOutcomes: [],
    compoundMovementPresetFits: [],
    diagnostics: [],
    limitations: [],
    ...overrides
  };
}
