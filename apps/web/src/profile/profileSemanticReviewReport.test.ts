import { profileSchema } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import { createDefaultProfile, exportProfileJson, upsertProfileAssignment } from ".";
import {
  createDefaultProfileWithKnownAndUnresolvedAssignments,
  createProfileReviewViewModelFixture,
  loadCommittedSemanticDatasetFixture
} from "./testProfileReviewFixtures";
import type { ProfileReviewViewModel } from "./profileReview";
import {
  buildFilteredProfileSemanticReviewReportInput,
  buildProfileSemanticReviewJsonReport,
  buildProfileSemanticReviewTextReport,
  isProfileSemanticReviewReportV1,
  validateProfileSemanticReviewReportV1
} from "./profileSemanticReviewReport";

describe("profile semantic review report", () => {
  it("includes the authority boundary note in the text report", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const report = buildProfileSemanticReviewTextReport(review);

    expect(report).toContain("Semantic review is informational and source-backed");
    expect(report).toContain(
      "neutral Profile JSON export remains raw-coordinate profile data"
    );
  });

  it("includes no-smash scope and movement boundary in the text report", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const report = buildProfileSemanticReviewTextReport(review);

    expect(report).toContain(
      "No-smash scope: Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK"
    );
    expect(report).toContain(
      "Movement review includes promoted Standing including Teeter-qualified Standing, Walking, Crouching, Running, Dashing including Dashing / Dash and Dash-to-run source contexts, and Airborne movement source-backed memberships including Run Off First 4F only within the Airborne source-backed map"
    );
    expect(report).toContain(
      "Dashing edge source maps stay within the named Dashing / Dash at-edge source context and frame window only and do not model entering Dash state, generic Dash behavior across all frames, Dash-to-run transition behavior, run-entry history, ledge-grab behavior, generic edge-state behavior outside the named source context, or character-specific behavior"
    );
    expect(report).toContain(
      "Dash-to-run source maps stay within the named Dashing / Dash to Run source context"
    );
    expect(report).toContain(
      "Walk / Walk - Teeter / Turnaround is an approved Teeter-only fused label for same-color Standing source rows"
    );
    expect(report).toContain(
      "Run Off First 4F uses air_context: RUN_OFF_FIRST_4F as a source qualifier under Aerial movement"
    );
    expect(report).not.toContain("grounded movement only");
  });

  it("includes fused aerial source-outcome wording when matched in assignment details", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const report = buildProfileSemanticReviewTextReport(review);

    expect(report).toContain("Fast Fall / Don't Catch Ledge");
    expect(report).toContain(
      "Run Off First 4F uses air_context: RUN_OFF_FIRST_4F as a source qualifier under Aerial movement"
    );
  });

  it("keeps deterministic summary counts and promoted movement ordering in JSON", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const report = buildProfileSemanticReviewJsonReport(review);

    expect(report.summary.assignedDirectionsInspectedCount).toBe(
      review.semanticReview.inspectedAssignmentCount
    );
    expect(report.summary.totalAssignedDirectionsCount).toBe(
      review.semanticReview.totalAssignedDirections
    );
    expect(report.summary.knownOutputIdCount).toBe(
      review.semanticReview.assignmentsWithKnownOutputId
    );
    expect(report.summary.noSmashExcludedCount).toBe(
      review.semanticReview.groupedSummary.noSmash.excludedCount
    );
    expect(report.summary.semanticDiagnosticsCount).toBe(
      review.semanticReview.groupedSummary.warnings.assignmentDiagnosticCount
    );
    expect(report.summary.movementContextSummaries.map((summary) => summary.registryId)).toEqual(
      [
        "standing_grounded_movement_ground_tap_jump_off_left_stick",
        "standing_grounded_movement_platform_tap_jump_off_left_stick",
        "standing_grounded_movement_teeter_tap_jump_off_left_stick",
        "standing_grounded_movement_ground_tap_jump_on_left_stick",
        "standing_grounded_movement_platform_tap_jump_on_left_stick",
        "standing_grounded_movement_teeter_tap_jump_on_left_stick",
        "walking_grounded_movement_ground_tap_jump_off_left_stick",
        "walking_grounded_movement_platform_tap_jump_off_left_stick",
        "walking_grounded_movement_ground_tap_jump_on_left_stick",
        "walking_grounded_movement_ground_at_edge_left_stick",
        "walking_grounded_movement_platform_tap_jump_on_left_stick",
        "walking_grounded_movement_platform_at_edge_left_stick",
        "crouching_grounded_movement_general_tap_jump_off_left_stick",
        "crouching_grounded_movement_general_tap_jump_on_left_stick",
        "running_grounded_movement_general_tap_jump_off_left_stick",
        "running_grounded_movement_general_tap_jump_on_left_stick",
        "running_grounded_movement_general_at_edge_left_stick",
        "dashing_grounded_movement_dash_f15_tap_jump_off_left_stick",
        "dashing_grounded_movement_dash_f16_onward_tap_jump_off_left_stick",
        "dashing_grounded_movement_dash_f15_tap_jump_on_left_stick",
        "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick",
        "dashing_grounded_movement_dash_f16_onward_tap_jump_on_left_stick",
        "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick",
        "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_off_left_stick",
        "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_off_left_stick",
        "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_off_left_stick",
        "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_on_left_stick",
        "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick",
        "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_on_left_stick",
        "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_at_edge_tap_jump_on_left_stick",
        "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_on_left_stick",
        "dashing_grounded_movement_dash_to_run_run_transition_at_edge_tap_jump_on_left_stick",
        "aerial_movement_general_tap_jump_off_left_stick",
        "aerial_movement_general_tap_jump_on_left_stick",
        "aerial_movement_airborne_run_off_first_4f_left_stick"
      ]
    );
    expect(report.summary.movementContextSummaries.map((summary) => summary.sourceState)).toEqual(
      [
        "Standing",
        "Standing",
        "Standing",
        "Standing",
        "Standing",
        "Standing",
        "Walking",
        "Walking",
        "Walking",
        "Walking",
        "Walking",
        "Walking",
        "Crouching",
        "Crouching",
        "Running",
        "Running",
        "Running",
        "Dashing",
        "Dashing",
        "Dashing",
        "Dashing",
        "Dashing",
        "Dashing",
        "Dashing",
        "Dashing",
        "Dashing",
        "Dashing",
        "Dashing",
        "Dashing",
        "Dashing",
        "Dashing",
        "Dashing",
        "Airborne",
        "Airborne",
        "Airborne"
      ]
    );
    expect(report.metadata.profileDatasetId).toBe(review.profileDatasetId);
    expect(report.metadata.loadedDatasetId).toBe(review.loadedDatasetId);
    expect(report.metadata.datasetIdsMatch).toBe(review.datasetIdsMatch);
    expect(report.metadata.reviewAvailable).toBe(review.semanticReview.available);
    expect(report.metadata.reportScope).toBe("full_profile");
    expect(report.metadata.assignmentCountInReport).toBe(
      report.summary.assignedDirectionsInspectedCount
    );
    expect(report.metadata.totalAssignedDirectionsCount).toBe(
      review.semanticReview.totalAssignedDirections
    );
    expect(report.metadata.semanticReviewNote).toBe(review.semanticReview.note);
  });

  it("keeps unresolved output_id assignments explicit in the JSON report", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const report = buildProfileSemanticReviewJsonReport(review);
    const unresolvedAssignment = report.assignments.find(
      (assignment) => assignment.outputIdStatus === "unresolved_output_id"
    );

    expect(unresolvedAssignment).toBeDefined();
    expect(unresolvedAssignment?.outputId).toBeNull();
    expect(unresolvedAssignment?.outputIdLabel).toBe(
      "unresolved_output_id (unavailable)"
    );
  });

  it("renders missing labels using unknown or unavailable wording", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const firstAssignment = review.semanticReview.assignments[0];
    if (firstAssignment === undefined) {
      throw new Error("expected assignment");
    }

    const reviewWithMissingLabels: ProfileReviewViewModel = {
      ...review,
      semanticReview: {
        ...review.semanticReview,
        assignments: [
          {
            ...firstAssignment,
            modifierLabel: "",
            inspection: {
              ...firstAssignment.inspection,
              movementOutcomes: firstAssignment.inspection.movementOutcomes.map(
                (movement, index) =>
                  index === 0
                    ? {
                        ...movement,
                        mapVariantLabel: "  "
                      }
                    : movement
              )
            }
          },
          ...review.semanticReview.assignments.slice(1)
        ]
      }
    };

    const report = buildProfileSemanticReviewJsonReport(reviewWithMissingLabels);

    expect(report.assignments[0]?.modifierLabel).toBe(
      "Unknown modifier label (unavailable)"
    );
    expect(
      report.assignments[0]?.movementContexts.some(
        (context) => context.mapVariantLabel === "Unknown source context"
      )
    ).toBe(true);
  });

  it("keeps not-matched movement contexts as empty arrays with none summaries", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const mutated = withMutatedKnownMovementContext(review, (movement) => ({
      ...movement,
      matchedOutcomeLabels: [],
      matchedMembershipIds: []
    }));
    const report = buildProfileSemanticReviewJsonReport(mutated);
    const serialized = report.assignments[0];
    const notMatchedContext = serialized?.movementContexts.find(
      (context) => context.status === "not_matched"
    );

    expect(notMatchedContext).toBeDefined();
    expect(notMatchedContext?.matchedOutcomeLabels).toEqual([]);
    expect(notMatchedContext?.matchedMembershipIds).toEqual([]);
    expect(notMatchedContext?.matchedOutcomeSummaryLabel).toBe("none");
    expect(notMatchedContext?.matchedMembershipSummaryLabel).toBe("none");
  });

  it("uses unavailable display summaries when movement semantic data is unavailable", () => {
    const review = withMutatedKnownMovementContext(
      createReviewWithKnownAndUnresolvedAssignments(),
      (movement) => ({
        ...movement,
        membershipCount: 0,
        matchedOutcomeLabels: [],
        matchedMembershipIds: []
      })
    );
    const report = buildProfileSemanticReviewJsonReport(review);
    const unavailable = report.assignments
      .flatMap((assignment) => assignment.movementContexts)
      .find((context) => context.status === "no_semantic_data");

    expect(unavailable).toBeDefined();
    expect(unavailable?.matchedOutcomeLabels).toEqual([]);
    expect(unavailable?.matchedMembershipIds).toEqual([]);
    expect(unavailable?.matchedOutcomeSummaryLabel).toBe("unavailable");
    expect(unavailable?.matchedMembershipSummaryLabel).toBe("unavailable");
  });

  it("keeps no-semantic-data contexts distinct from not-matched in summaries", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const knownAssignment = review.semanticReview.assignments.find(
      (candidate) => candidate.inspection.outputId !== undefined
    );
    if (knownAssignment === undefined) {
      throw new Error("expected known assignment");
    }

    const contextToClear = knownAssignment.inspection.movementOutcomes[0];
    if (contextToClear === undefined) {
      throw new Error("expected movement context");
    }

    const mutated = {
      ...review,
      semanticReview: {
        ...review.semanticReview,
        assignments: review.semanticReview.assignments.map((assignment) =>
          assignment.assignmentId !== knownAssignment.assignmentId
            ? assignment
            : {
                ...assignment,
                inspection: {
                  ...assignment.inspection,
                  movementOutcomes: assignment.inspection.movementOutcomes.map((movement) =>
                    movement.registryId !== contextToClear.registryId
                      ? movement
                      : {
                          ...movement,
                          membershipCount: 0,
                          matchedOutcomeLabels: [],
                          matchedMembershipIds: []
                        }
                  )
                }
              }
        )
      }
    } satisfies ProfileReviewViewModel;
    const report = buildProfileSemanticReviewJsonReport(mutated);
    const noSemanticDataContext = report.assignments
      .flatMap((assignment) => assignment.movementContexts)
      .find((context) => context.status === "no_semantic_data");

    expect(noSemanticDataContext).toBeDefined();
    expect(noSemanticDataContext?.status).toBe("no_semantic_data");
    expect(noSemanticDataContext?.matchedOutcomeSummaryLabel).toBe("unavailable");
  });

  it("distinguishes outcomes none versus unavailable in text output", () => {
    const review = withMutatedKnownMovementContext(
      createReviewWithKnownAndUnresolvedAssignments(),
      (movement) => ({
        ...movement,
        matchedOutcomeLabels: [],
        matchedMembershipIds: []
      })
    );
    const report = buildProfileSemanticReviewTextReport(review);

    expect(report).toContain("outcomes none; memberships none");
    expect(report).toContain("outcomes unknown/unavailable; memberships unknown/unavailable");
  });

  it("includes source state labels in movement report sections", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const report = buildProfileSemanticReviewTextReport(review);

    expect(report).toContain("Standing / 1 - Ground (Tap Jump Off)");
    expect(report).toContain("Walking / 1 - Ground (Tap Jump Off)");
    expect(report).toContain("Crouching / 1 - General (Tap Jump Off)");
    expect(report).toContain("Running / 1 - General (Tap Jump Off)");
    expect(report).toContain("Airborne / 1 - General (Tap Jump Off)");
  });

  it("serializes Dash-to-run movement matches in reports", () => {
    const review = withMutatedKnownMovementContext(
      createReviewWithKnownAndUnresolvedAssignments(),
      (movement) => ({
        ...movement,
        registryId:
          "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick",
        sourceId:
          "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f2_to_f6_at_edge_tap_jump_on_v0",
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
      })
    );

    const jsonReport = buildProfileSemanticReviewJsonReport(review);
    const textReport = buildProfileSemanticReviewTextReport(review);
    const serializedContext = jsonReport.assignments
      .flatMap((assignment) => assignment.movementContexts)
      .find(
        (context) =>
          context.registryId ===
          "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick"
      );

    expect(serializedContext).toMatchObject({
      sourceState: "Dashing",
      mapVariantId:
        "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on",
      matchedOutcomeLabels: ["Dash to Run"],
      matchedOutcomeSummaryLabel: "Dash to Run"
    });
    expect(serializedContext?.explanation).toContain(
      "Dash-to-run source maps describe final resolved outcomes within the named Dashing / Dash to Run source context"
    );
    expect(textReport).toContain("Dashing / Dash to Run / 5 - F2 to F6");
    expect(textReport).toContain("Dash to Run");
  });

  it("supports filtered-view report scope with selected assignment ids only", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const selectedAssignmentId = review.semanticReview.assignments[0]?.assignmentId;
    if (selectedAssignmentId === undefined) {
      throw new Error("expected assignment id");
    }

    const report = buildProfileSemanticReviewJsonReport(
      review,
      buildFilteredProfileSemanticReviewReportInput({
        review,
        assignmentIds: [selectedAssignmentId]
      })
    );

    expect(report.reportScope).toBe("filtered_view");
    expect(report.metadata.reportScope).toBe("filtered_view");
    expect(report.assignments).toHaveLength(1);
    expect(report.metadata.assignmentCountInReport).toBe(1);
    expect(report.metadata.totalAssignedDirectionsCount).toBe(
      review.semanticReview.totalAssignedDirections
    );
    expect(report.assignments[0]?.assignmentId).toBe(selectedAssignmentId);
    expect(report.boundaries.neutralExportBoundary).toContain("app-local review/report tooling");
    expect(JSON.stringify(report)).not.toContain("\"profile_format_version\"");
  });

  it("keeps full-profile scope as the default and includes all assignments", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const report = buildProfileSemanticReviewJsonReport(review);

    expect(report.reportScope).toBe("full_profile");
    expect(report.metadata.reportScope).toBe("full_profile");
    expect(report.metadata.assignmentCountInReport).toBe(
      review.semanticReview.assignments.length
    );
    expect(report.assignments).toHaveLength(review.semanticReview.assignments.length);
  });

  it("uses the semantic review report artifact kind and keeps export-only profile fields out", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const report = buildProfileSemanticReviewJsonReport(review);
    const serialized = JSON.stringify(report);

    expect(report.kind).toBe("senscope.profile_semantic_review_report.v1");
    expect(serialized).not.toContain("\"profile_format_version\"");
    expect(serialized).not.toContain("\"modifiers\"");
  });

  it("keeps deterministic metadata without runtime time/random fields", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const report = buildProfileSemanticReviewJsonReport(review);
    const serialized = JSON.stringify(report);

    expect(report).not.toHaveProperty("timestamp");
    expect(report).not.toHaveProperty("generatedAt");
    expect(report.metadata).not.toHaveProperty("timestamp");
    expect(report.metadata).not.toHaveProperty("generatedAt");
    expect(report.metadata).not.toHaveProperty("random");
    expect(serialized).not.toContain("Date(");
    expect(serialized).not.toContain("Math.random");
  });

  it("keeps metadata scope and assignment counts distinct for full and filtered reports", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const selectedAssignmentId = review.semanticReview.assignments[0]?.assignmentId;
    if (selectedAssignmentId === undefined) {
      throw new Error("expected assignment id");
    }

    const fullReport = buildProfileSemanticReviewJsonReport(review);
    const filteredReport = buildProfileSemanticReviewJsonReport(
      review,
      buildFilteredProfileSemanticReviewReportInput({
        review,
        assignmentIds: [selectedAssignmentId]
      })
    );

    expect(fullReport.metadata.reportScope).toBe("full_profile");
    expect(filteredReport.metadata.reportScope).toBe("filtered_view");
    expect(fullReport.metadata.assignmentCountInReport).toBeGreaterThan(
      filteredReport.metadata.assignmentCountInReport
    );
  });

  it("does not mutate review assignments while generating filtered-view reports", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const selectedAssignmentId = review.semanticReview.assignments[0]?.assignmentId;
    if (selectedAssignmentId === undefined) {
      throw new Error("expected assignment id");
    }
    const beforeAssignments = review.semanticReview.assignments.map((assignment) => ({
      assignmentId: assignment.assignmentId,
      diagnosticsCount: assignment.inspection.diagnostics.length
    }));

    const report = buildProfileSemanticReviewJsonReport(
      review,
      buildFilteredProfileSemanticReviewReportInput({
        review,
        assignmentIds: [selectedAssignmentId]
      })
    );

    expect(report.assignments).toHaveLength(1);
    expect(review.semanticReview.assignments.map((assignment) => ({
      assignmentId: assignment.assignmentId,
      diagnosticsCount: assignment.inspection.diagnostics.length
    }))).toEqual(beforeAssignments);
  });

  it("keeps neutral Profile JSON export parseable via profile schema", () => {
    const dataset = loadCommittedSemanticDatasetFixture();
    const profile = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      directionKey: 5,
      rawCoord: {
        raw_x: 0,
        raw_y: 0
      }
    });
    const exported = exportProfileJson(profile);

    expect(() => profileSchema.parse(JSON.parse(exported))).not.toThrow();
  });

  it("validates generated full reports against semantic review report contract", () => {
    const report = buildProfileSemanticReviewJsonReport(
      createReviewWithKnownAndUnresolvedAssignments()
    );
    const validation = validateProfileSemanticReviewReportV1(report);

    expect(validation.ok).toBe(true);
    expect(validation.diagnostics).toEqual([]);
    expect(isProfileSemanticReviewReportV1(report)).toBe(true);
  });

  it("validates generated filtered reports against semantic review report contract", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const selectedAssignmentId = review.semanticReview.assignments[0]?.assignmentId;
    if (selectedAssignmentId === undefined) {
      throw new Error("expected assignment id");
    }

    const report = buildProfileSemanticReviewJsonReport(
      review,
      buildFilteredProfileSemanticReviewReportInput({
        review,
        assignmentIds: [selectedAssignmentId]
      })
    );

    const validation = validateProfileSemanticReviewReportV1(report);
    expect(validation.ok).toBe(true);
    expect(isProfileSemanticReviewReportV1(report)).toBe(true);
  });

  it("rejects report values with wrong kind or wrong version", () => {
    const baseReport = buildProfileSemanticReviewJsonReport(
      createReviewWithKnownAndUnresolvedAssignments()
    );

    expect(
      validateProfileSemanticReviewReportV1({
        ...baseReport,
        kind: "senscope.profile_semantic_review_report.v0"
      }).ok
    ).toBe(false);
    expect(
      validateProfileSemanticReviewReportV1({
        ...baseReport,
        version: 2
      }).ok
    ).toBe(false);
  });

  it("rejects report values with missing metadata or malformed assignments", () => {
    const baseReport = buildProfileSemanticReviewJsonReport(
      createReviewWithKnownAndUnresolvedAssignments()
    );

    expect(
      validateProfileSemanticReviewReportV1({
        ...baseReport,
        metadata: undefined
      }).ok
    ).toBe(false);
    expect(
      validateProfileSemanticReviewReportV1({
        ...baseReport,
        assignments: [
          {
            assignmentId: "modifier-1:5"
          }
        ]
      }).ok
    ).toBe(false);
  });

  it("roundtrips full report JSON and keeps report/profile contract boundaries", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const report = buildProfileSemanticReviewJsonReport(review);
    const parsed = JSON.parse(
      JSON.stringify(report)
    ) as unknown;
    const validation = validateProfileSemanticReviewReportV1(parsed);

    expect(validation.ok).toBe(true);
    if (!isProfileSemanticReviewReportV1(parsed)) {
      throw new Error("expected validated report");
    }

    expect(parsed.metadata.profileDatasetId).toBe(report.metadata.profileDatasetId);
    expect(parsed.metadata.reportScope).toBe("full_profile");
    expect(() => profileSchema.parse(parsed)).toThrow();

    const neutralProfile = JSON.parse(
      exportProfileJson(createDefaultProfile(review.loadedDatasetId))
    );
    expect(isProfileSemanticReviewReportV1(neutralProfile)).toBe(false);
  });

  it("roundtrips filtered report JSON and keeps key metadata", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const selectedAssignmentId = review.semanticReview.assignments[0]?.assignmentId;
    if (selectedAssignmentId === undefined) {
      throw new Error("expected assignment id");
    }

    const report = buildProfileSemanticReviewJsonReport(
      review,
      buildFilteredProfileSemanticReviewReportInput({
        review,
        assignmentIds: [selectedAssignmentId]
      })
    );
    const parsed = JSON.parse(
      JSON.stringify(report)
    ) as unknown;
    const validation = validateProfileSemanticReviewReportV1(parsed);

    expect(validation.ok).toBe(true);
    if (!isProfileSemanticReviewReportV1(parsed)) {
      throw new Error("expected validated report");
    }

    expect(parsed.metadata.reportScope).toBe("filtered_view");
    expect(parsed.metadata.assignmentCountInReport).toBe(1);
    expect(() => profileSchema.parse(parsed)).toThrow();
  });

  it("builds filtered-view reports with zero assignments for empty assignment ids", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const report = buildProfileSemanticReviewJsonReport(
      review,
      buildFilteredProfileSemanticReviewReportInput({
        review,
        assignmentIds: []
      })
    );

    expect(report.reportScope).toBe("filtered_view");
    expect(report.assignments).toEqual([]);
    expect(report.summary.assignedDirectionsInspectedCount).toBe(0);
    expect(report.summary.totalAssignedDirectionsCount).toBe(
      review.semanticReview.totalAssignedDirections
    );
    expect(report.metadata.assignmentCountInReport).toBe(0);
  });

  it("ignores unknown filtered assignment ids and keeps deterministic assignment ordering", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const selectedAssignmentId = review.semanticReview.assignments[1]?.assignmentId;
    if (selectedAssignmentId === undefined) {
      throw new Error("expected assignment id");
    }

    const report = buildProfileSemanticReviewJsonReport(
      review,
      buildFilteredProfileSemanticReviewReportInput({
        review,
        assignmentIds: ["assignment:unknown", selectedAssignmentId, "assignment:missing"]
      })
    );

    expect(report.assignments.map((assignment) => assignment.assignmentId)).toEqual([
      selectedAssignmentId
    ]);
  });

  it("deduplicates filtered assignment ids and derives summary counts from included rows only", () => {
    const review = createReviewWithKnownAndUnresolvedAssignments();
    const firstAssignmentId = review.semanticReview.assignments[0]?.assignmentId;
    if (firstAssignmentId === undefined) {
      throw new Error("expected assignment id");
    }

    const filteredReport = buildProfileSemanticReviewJsonReport(
      review,
      buildFilteredProfileSemanticReviewReportInput({
        review,
        assignmentIds: [firstAssignmentId, firstAssignmentId]
      })
    );

    expect(filteredReport.assignments).toHaveLength(1);
    expect(filteredReport.assignments[0]?.assignmentId).toBe(firstAssignmentId);
    expect(filteredReport.summary.assignedDirectionsInspectedCount).toBe(1);
    expect(filteredReport.summary.totalAssignedDirectionsCount).toBe(
      review.semanticReview.totalAssignedDirections
    );

    const includedAssignments = filteredReport.assignments;
    expect(filteredReport.summary.knownOutputIdCount).toBe(
      includedAssignments.filter((assignment) => assignment.outputIdStatus === "resolved").length
    );
    expect(filteredReport.summary.noSmashExcludedCount).toBe(
      includedAssignments.filter((assignment) => assignment.noSmash.status === "excluded").length
    );
    expect(filteredReport.summary.noSmashNotExcludedCount).toBe(
      includedAssignments.filter((assignment) => assignment.noSmash.status === "not_excluded").length
    );
    expect(filteredReport.summary.noSmashUnavailableCount).toBe(
      includedAssignments.filter((assignment) => assignment.noSmash.status === "unavailable").length
    );
    expect(filteredReport.summary.noSmashUnresolvedOutputIdCount).toBe(
      includedAssignments.filter(
        (assignment) => assignment.noSmash.status === "unresolved_output_id"
      ).length
    );
  });
});

function createReviewWithKnownAndUnresolvedAssignments(): ProfileReviewViewModel {
  const dataset = loadCommittedSemanticDatasetFixture();
  const profile = createDefaultProfileWithKnownAndUnresolvedAssignments(dataset);

  return createProfileReviewViewModelFixture({
    dataset,
    profile
  });
}

function withMutatedKnownMovementContext(
  review: ProfileReviewViewModel,
  transform: (
    movement: ProfileReviewViewModel["semanticReview"]["assignments"][number]["inspection"]["movementOutcomes"][number]
  ) => ProfileReviewViewModel["semanticReview"]["assignments"][number]["inspection"]["movementOutcomes"][number]
): ProfileReviewViewModel {
  const knownAssignment = review.semanticReview.assignments.find(
    (assignment) => assignment.inspection.outputId !== undefined
  );
  if (knownAssignment === undefined) {
    throw new Error("expected known assignment");
  }

  return {
    ...review,
    semanticReview: {
      ...review.semanticReview,
      assignments: review.semanticReview.assignments.map((assignment) =>
        assignment.assignmentId !== knownAssignment.assignmentId
          ? assignment
          : {
              ...assignment,
              inspection: {
                ...assignment.inspection,
                movementOutcomes: assignment.inspection.movementOutcomes.map((movement, index) =>
                  index === 0 ? transform(movement) : movement
                )
              }
            }
      )
    }
  };
}
