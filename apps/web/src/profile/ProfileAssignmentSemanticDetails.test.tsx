import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProfileAssignmentSemanticDetails } from "./ProfileAssignmentSemanticDetails";
import {
  createProfileReviewFixturePair,
  loadCommittedSemanticDatasetFixture
} from "./testProfileReviewFixtures";

describe("ProfileAssignmentSemanticDetails", () => {
  it("renders missing-inspection fallback text when inspection is unavailable", () => {
    const fixture = createProfileReviewFixturePair();
    const assignment = fixture.viewModel.assignments[0];
    if (assignment === undefined) {
      throw new Error("expected assignment fixture");
    }

    render(
      <ProfileAssignmentSemanticDetails
        assignment={assignment}
        inspection={undefined}
        semanticReviewAvailable={true}
      />
    );

    expect(
      screen.getByText("Semantic review data is unavailable for this assignment.")
    ).toBeTruthy();
  });

  it("renders matched movement context details for known assignments", () => {
    const fixture = createProfileReviewFixturePair({
      dataset: loadCommittedSemanticDatasetFixture()
    });
    const knownReviewAssignment = fixture.review.semanticReview.assignments.find(
      (candidate) => candidate.inspection.outputId !== undefined
    );
    if (knownReviewAssignment === undefined) {
      throw new Error("expected known assignment");
    }
    const assignment = fixture.viewModel.assignments.find(
      (candidate) => candidate.id === knownReviewAssignment.assignmentId
    );
    if (assignment === undefined) {
      throw new Error("expected matching view assignment");
    }
    const firstMovement = knownReviewAssignment.inspection.movementOutcomes[0];
    if (firstMovement === undefined) {
      throw new Error("expected movement context fixture");
    }

    render(
      <ProfileAssignmentSemanticDetails
        assignment={assignment}
        inspection={{
          ...knownReviewAssignment.inspection,
          movementOutcomes: knownReviewAssignment.inspection.movementOutcomes.map(
            (movement, index) =>
              index !== 0
                ? movement
                : {
                    ...movement,
                    membershipCount: Math.max(1, movement.membershipCount),
                    matchedOutcomeLabels: ["Walk"],
                    matchedMembershipIds: ["membership.walk"]
                  }
          )
        }}
        semanticReviewAvailable={true}
      />
    );

    expect(
      screen.getByText("Source-backed memberships by promoted source context")
    ).toBeTruthy();
    expect(screen.getByText("Source-backed overlap summary")).toBeTruthy();
    expect(screen.getByText("Matched membership_id values")).toBeTruthy();
    expect(
      screen.getByText(
        /Equivalent raw coordinates that resolve to .* share the promoted memberships below/
      )
    ).toBeTruthy();
    expect(
      screen.getByText(/No-smash overlap stays scoped to Grounded Attacks \/ Standing \/ 5 - Neutral \/ LEFT_STICK only\. It is not no-strong-input\./)
    ).toBeTruthy();
    expect(
      screen.getByText("Standing / 1 - Ground (Tap Jump Off): Walk")
    ).toBeTruthy();
    expect(screen.getByText(/Movement contexts:/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:/Standing \/ 1 - Ground \(Tap Jump Off\)/}));
    expect(screen.getAllByText(firstMovement.mapVariantLabel).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Scope: .*LEFT_STICK/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Matched membership_id\(s\): membership\.walk/)).toBeTruthy();
    expect(screen.getByText(/included outcomes: Walk/)).toBeTruthy();
  });

  it("renders airborne movement scope and overlap wording", () => {
    const fixture = createProfileReviewFixturePair({
      dataset: loadCommittedSemanticDatasetFixture()
    });
    const knownReviewAssignment = fixture.review.semanticReview.assignments.find(
      (candidate) => candidate.inspection.outputId !== undefined
    );
    if (knownReviewAssignment === undefined) {
      throw new Error("expected known assignment");
    }
    const assignment = fixture.viewModel.assignments.find(
      (candidate) => candidate.id === knownReviewAssignment.assignmentId
    );
    if (assignment === undefined) {
      throw new Error("expected matching view assignment");
    }

    render(
      <ProfileAssignmentSemanticDetails
        assignment={assignment}
        inspection={{
          ...knownReviewAssignment.inspection,
          movementOutcomes: [
            {
              registryId: "aerial_movement_general_tap_jump_on_left_stick",
              sourceId: "source-airborne-1",
              sourceKind: "validated_resolved_outcome_membership",
              sourceState: "Airborne",
              mapVariantId: "aerial_movements.general.tap_jump_on",
              mapVariantLabel: "Airborne / 2 - General",
              membershipCount: 6,
              matchedOutcomeLabels: ["Don't catch ledge", "Fast fall eligible", "Platform fallthrough"],
              matchedMembershipIds: ["membership.aerial.ledge", "membership.aerial.fast_fall", "membership.aerial.fallthrough"]
            }
          ]
        }}
        semanticReviewAvailable={true}
      />
    );

    expect(screen.getByText("Airborne / 2 - General")).toBeTruthy();
    expect(
      screen.getByText("Scope: Aerial Movements / General / LEFT_STICK")
    ).toBeTruthy();
    expect(
      screen.getByText(
        /Boundary: Platform fallthrough and ledge avoidance depend on holding down/
      )
    ).toBeTruthy();
  });

  it("renders Aerial Run Off First 4F air context and boundary wording", () => {
    const fixture = createProfileReviewFixturePair({
      dataset: loadCommittedSemanticDatasetFixture()
    });
    const knownReviewAssignment = fixture.review.semanticReview.assignments.find(
      (candidate) => candidate.inspection.outputId !== undefined
    );
    if (knownReviewAssignment === undefined) {
      throw new Error("expected known assignment");
    }
    const assignment = fixture.viewModel.assignments.find(
      (candidate) => candidate.id === knownReviewAssignment.assignmentId
    );
    if (assignment === undefined) {
      throw new Error("expected matching view assignment");
    }

    render(
      <ProfileAssignmentSemanticDetails
        assignment={assignment}
        inspection={{
          ...knownReviewAssignment.inspection,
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
        }}
        semanticReviewAvailable={true}
      />
    );

    expect(screen.getByText("Airborne / 3 - Run Off First 4F")).toBeTruthy();
    expect(
      screen.getByText(
        "Scope: Aerial Movements / Airborne / 3 - Run Off First 4F / LEFT_STICK"
      )
    ).toBeTruthy();
    expect(screen.getByText("air_context: RUN_OFF_FIRST_4F")).toBeTruthy();
    expect(
      screen.getByText(
        /Boundary: Run Off First 4F stays within the Airborne source-backed map/
      )
    ).toBeTruthy();
  });

  it("renders Dashing Dash metadata and frame-window boundary wording", () => {
    const fixture = createProfileReviewFixturePair({
      dataset: loadCommittedSemanticDatasetFixture()
    });
    const knownReviewAssignment = fixture.review.semanticReview.assignments.find(
      (candidate) => candidate.inspection.outputId !== undefined
    );
    if (knownReviewAssignment === undefined) {
      throw new Error("expected known assignment");
    }
    const assignment = fixture.viewModel.assignments.find(
      (candidate) => candidate.id === knownReviewAssignment.assignmentId
    );
    if (assignment === undefined) {
      throw new Error("expected matching view assignment");
    }

    render(
      <ProfileAssignmentSemanticDetails
        assignment={assignment}
        inspection={{
          ...knownReviewAssignment.inspection,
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
        }}
        semanticReviewAvailable={true}
      />
    );

    expect(screen.getByText("Dashing / Dash / 1 - F15 (Tap Jump Off)")).toBeTruthy();
    expect(
      screen.getByText(
        "Scope: Grounded Movements / Dashing / Dash / F15 (No Tap Jump) / LEFT_STICK"
      )
    ).toBeTruthy();
    expect(screen.getByText("dash_context: DASH")).toBeTruthy();
    expect(screen.getByText("frame_window: F15")).toBeTruthy();
    expect(screen.getByText("tap_jump: OFF")).toBeTruthy();
    expect(
      screen.getByText(
        /do not model entering Dash state, generic Dash behavior across all frames/
      )
    ).toBeTruthy();
  });

  it("renders Dash-to-run metadata and source scope wording", () => {
    const fixture = createProfileReviewFixturePair({
      dataset: loadCommittedSemanticDatasetFixture()
    });
    const knownReviewAssignment = fixture.review.semanticReview.assignments.find(
      (candidate) => candidate.inspection.outputId !== undefined
    );
    if (knownReviewAssignment === undefined) {
      throw new Error("expected known assignment");
    }
    const assignment = fixture.viewModel.assignments.find(
      (candidate) => candidate.id === knownReviewAssignment.assignmentId
    );
    if (assignment === undefined) {
      throw new Error("expected matching view assignment");
    }

    render(
      <ProfileAssignmentSemanticDetails
        assignment={assignment}
        inspection={{
          ...knownReviewAssignment.inspection,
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
        }}
        semanticReviewAvailable={true}
      />
    );

    expect(
      screen.getByText("Dashing / Dash to Run / 5 - F2 to F6 (At The Edge)")
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Scope: Grounded Movements / Dashing / Dash to Run / F2 to F6 (At The Edge) / LEFT_STICK"
      )
    ).toBeTruthy();
    expect(screen.getByText("edge_context: AT_EDGE")).toBeTruthy();
    expect(screen.getByText("dash_context: DASH_TO_RUN")).toBeTruthy();
    expect(screen.getByText("frame_window: F2_TO_F6")).toBeTruthy();
    expect(screen.getByText("tap_jump: ON")).toBeTruthy();
  });

  it("keeps unresolved output_id display explicit for unresolved assignments", () => {
    const fixture = createProfileReviewFixturePair({
      dataset: loadCommittedSemanticDatasetFixture()
    });
    const unresolvedReviewAssignment = fixture.review.semanticReview.assignments.find(
      (candidate) => candidate.inspection.outputId === undefined
    );
    if (unresolvedReviewAssignment === undefined) {
      throw new Error("expected unresolved assignment");
    }
    const assignment = fixture.viewModel.assignments.find(
      (candidate) => candidate.id === unresolvedReviewAssignment.assignmentId
    );
    if (assignment === undefined) {
      throw new Error("expected matching view assignment");
    }

    render(
      <ProfileAssignmentSemanticDetails
        assignment={assignment}
        inspection={unresolvedReviewAssignment.inspection}
        semanticReviewAvailable={true}
      />
    );

    expect(screen.getByText("Resolved output_id")).toBeTruthy();
    expect(screen.getAllByText("Unresolved output_id").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Missing").length).toBeGreaterThan(1);
    expect(
      screen.getByText(
        /Missing or not-matched entries do not reject raw coordinates or change the neutral Profile JSON export/
      )
    ).toBeTruthy();
    expect(screen.getByText(/Presets not evaluable:/)).toBeTruthy();
  });
});
