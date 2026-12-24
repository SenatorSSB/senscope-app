import { fireEvent, render, screen, within } from "@testing-library/react";
import type { IndexedDataset } from "@senscope/dataset";
import { profileSchema, type Profile } from "@senscope/domain";
import { describe, expect, it, vi } from "vitest";
import { ProfileAssignmentsPanel } from "./ProfileAssignmentsPanel";
import { ProfileReviewPanel } from "./ProfileReviewPanel";
import {
  buildProfileViewModel,
  clearProfileModifierAssignments,
  exportProfileJson,
  removeProfileAssignment
} from ".";
import { buildProfileDiagnostics } from "./profileDiagnostics";
import {
  buildFilteredProfileSemanticReviewReportInput,
  buildProfileSemanticReviewJsonReport,
  profileSemanticReviewVisibleReportDownloadFilename
} from "./profileSemanticReviewReport";
import { buildProfileReviewViewModel } from "./profileReview";
import type { ProfileReviewViewModel } from "./profileReview";
import { createProfileReviewFixturePair } from "./testProfileReviewFixtures";

const defaultAssignmentPanelActions = {
  onEditAssignment: () => undefined,
  onRemoveAssignment: () => undefined,
  onClearModifierAssignments: () => undefined
};

describe("Profile review and assignments panel integration", () => {
  it("renders empty state with zero assignments and rerenders with assignments", () => {
    const emptyModel = createEmptyPanelModel();
    const populatedModel = createPanelModel();
    const rendered = render(
      <ProfileAssignmentsPanel
        viewModel={emptyModel.viewModel}
        review={emptyModel.review}
        {...defaultAssignmentPanelActions}
      />
    );

    expect(
      screen.getByText("No assignments saved yet.")
    ).toBeTruthy();

    rendered.rerender(
      <ProfileAssignmentsPanel
        viewModel={populatedModel.viewModel}
        review={populatedModel.review}
        {...defaultAssignmentPanelActions}
      />
    );

    const savedAssignments = screen.getByLabelText("Saved profile assignments");
    expect(
      (
        within(savedAssignments).getByRole("combobox", {
          name: "No-smash status"
        }) as HTMLSelectElement
      ).value
    ).toBe("all");
    expect(within(savedAssignments).getByText("Showing 2 of 2 assignments.")).toBeTruthy();
  });

  it("renders report actions and semantic boundary notes in profile review", () => {
    const model = createPanelModel();

    render(<ProfileReviewPanel review={model.review} />);

    expect(
      screen.getByRole("button", { name: "Copy semantic review report" })
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Download semantic review JSON" })
    ).toBeTruthy();
    expect(
      screen.getByText(
        "App-local review tooling only. Neutral Profile JSON export stays separate."
      )
    ).toBeTruthy();
    expect(
      screen.getByText(/Review items help you scan assignment coverage, dataset-derived warnings/)
    ).toBeTruthy();
    expect(screen.getByLabelText("Export readiness summary").textContent).toContain(
      "App-owned neutral Profile JSON"
    );
    expect(screen.getByLabelText("Actionable export readiness groups")).toBeTruthy();
    expect(
      screen.getAllByRole("link", { name: "Go to Export actions" })[0]
    ).toHaveProperty("hash", "#export-section");
    expect(screen.queryByText(/multi-slot/i)).toBeNull();
    expect(screen.queryByText(/global optimizer|global optimization/i)).toBeNull();
    expect(
      screen.queryByRole("button", { name: /optimize whole profile/i })
    ).toBeNull();
  });

  it("renders filters with all defaults and updates visible assignment rows", () => {
    const model = createPanelModel();

    render(
      <>
        <ProfileReviewPanel review={model.review} />
        <ProfileAssignmentsPanel
          viewModel={model.viewModel}
          review={model.review}
          {...defaultAssignmentPanelActions}
        />
      </>
    );

    const savedAssignments = screen.getByLabelText("Saved profile assignments");
    expect(
      (
        within(savedAssignments).getByRole("combobox", {
          name: "No-smash status"
        }) as HTMLSelectElement
      ).value
    ).toBe("all");
    expect(
      (
        within(savedAssignments).getByRole("combobox", {
          name: "Movement context status"
        }) as HTMLSelectElement
      ).value
    ).toBe("all");
    expect(
      (
        within(savedAssignments).getByRole("combobox", {
          name: "Compound preset status"
        }) as HTMLSelectElement
      ).value
    ).toBe("all");
    expect(
      (
        within(savedAssignments).getByRole("combobox", {
          name: "Sort"
        }) as HTMLSelectElement
      ).value
    ).toBe("profile_order");
    expect(within(savedAssignments).getByText("Showing 2 of 2 assignments.")).toBeTruthy();
    expect(within(savedAssignments).getAllByText("left_stick:test").length).toBeGreaterThan(0);

    fireEvent.change(
      within(savedAssignments).getByRole("combobox", {
        name: "No-smash status"
      }),
      {
        target: { value: "excluded" }
      }
    );

    expect(within(savedAssignments).getByText("Showing 0 of 2 assignments.")).toBeTruthy();
    expect(within(savedAssignments).queryAllByText("left_stick:test")).toHaveLength(0);
    expect(within(savedAssignments).queryAllByText("unresolved output_id")).toHaveLength(0);
    expect(screen.getByText("Assigned directions inspected")).toBeTruthy();
    expect(screen.getByText("2/2")).toBeTruthy();
  });

  it("shows deterministic filter option counts and supports reset to default filters", () => {
    const model = createPanelModel();

    render(
      <ProfileAssignmentsPanel
          viewModel={model.viewModel}
          review={model.review}
          {...defaultAssignmentPanelActions}
        />
    );

    const savedAssignments = screen.getByLabelText("Saved profile assignments");
    const noSmashSelect = within(savedAssignments).getByRole("combobox", {
      name: "No-smash status"
    });
    expect(
      within(noSmashSelect).getByRole("option", { name: "All (2)" })
    ).toBeTruthy();
    expect(
      within(noSmashSelect).getByRole("option", { name: "Excluded (0)" })
    ).toBeTruthy();
    expect(
      within(noSmashSelect).getByRole("option", { name: "Not excluded (0)" })
    ).toBeTruthy();
    expect(
      within(noSmashSelect).getByRole("option", {
        name: "Unavailable/unresolved (2)"
      })
    ).toBeTruthy();

    fireEvent.change(
      noSmashSelect,
      {
        target: { value: "excluded" }
      }
    );
    fireEvent.change(
      within(savedAssignments).getByRole("combobox", {
        name: "Sort"
      }),
      {
        target: { value: "direction_key" }
      }
    );
    expect(within(savedAssignments).getByText("Showing 0 of 2 assignments.")).toBeTruthy();

    fireEvent.click(
      within(savedAssignments).getByRole("button", { name: "Reset filters" })
    );
    expect(within(savedAssignments).getByText("Showing 2 of 2 assignments.")).toBeTruthy();
    expect(
      (
        within(savedAssignments).getByRole("combobox", {
          name: "No-smash status"
        }) as HTMLSelectElement
      ).value
    ).toBe("all");
    expect(
      (
        within(savedAssignments).getByRole("combobox", {
          name: "Movement context status"
        }) as HTMLSelectElement
      ).value
    ).toBe("all");
    expect(
      (
        within(savedAssignments).getByRole("combobox", {
          name: "Compound preset status"
        }) as HTMLSelectElement
      ).value
    ).toBe("all");
    expect(
      (
        within(savedAssignments).getByRole("combobox", {
          name: "Sort"
        }) as HTMLSelectElement
    ).value
    ).toBe("profile_order");
  });

  it("updates visible assignments after remove/clear mutations and keeps neutral export parseable", () => {
    const fixture = createProfileReviewFixturePair();
    const rendered = render(
      <ProfileAssignmentsPanel
        viewModel={fixture.viewModel}
        review={fixture.review}
        {...defaultAssignmentPanelActions}
      />
    );

    expect(screen.getByText("Showing 2 of 2 assignments.")).toBeTruthy();

    const removedDirection = removeProfileAssignment(fixture.profile, {
      modifierId: "modifier-1",
      directionKey: 6
    });
    const removedModel = buildModelFromProfile({
      dataset: fixture.dataset,
      profile: removedDirection
    });
    rendered.rerender(
      <ProfileAssignmentsPanel
        viewModel={removedModel.viewModel}
        review={removedModel.review}
        {...defaultAssignmentPanelActions}
      />
    );

    expect(screen.getByText("Showing 1 of 1 assignments.")).toBeTruthy();
    expect(
      screen.queryByRole("button", {
        name: "Remove Modifier 1 / 6 assignment"
      })
    ).toBeNull();
    const parsedRemovedProfile = profileSchema.parse(
      JSON.parse(exportProfileJson(removedDirection))
    );
    expect(parsedRemovedProfile.modifiers[0]?.outputs_by_direction["6"]).toBeUndefined();

    const clearedModifier = clearProfileModifierAssignments(removedDirection, "modifier-1");
    const clearedModel = buildModelFromProfile({
      dataset: fixture.dataset,
      profile: clearedModifier
    });
    rendered.rerender(
      <ProfileAssignmentsPanel
        viewModel={clearedModel.viewModel}
        review={clearedModel.review}
        {...defaultAssignmentPanelActions}
      />
    );

    expect(
      screen.getByText("No assignments saved yet.")
    ).toBeTruthy();
  });

  it("exposes assignment edit/remove and modifier-clear actions with explicit status feedback", () => {
    const model = createPanelModel();
    const onEditAssignment = vi.fn();
    const onRemoveAssignment = vi.fn();
    const onClearModifierAssignments = vi.fn();

    render(
      <ProfileAssignmentsPanel
        viewModel={model.viewModel}
        review={model.review}
        onEditAssignment={onEditAssignment}
        onRemoveAssignment={onRemoveAssignment}
        onClearModifierAssignments={onClearModifierAssignments}
      />
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Edit Modifier 1 / 5 assignment"
      })
    );
    expect(onEditAssignment).toHaveBeenCalledWith({
      modifierId: "modifier-1",
      directionKey: 5
    });
    expect(
      screen.getByRole("status", {
        name: "Saved assignment edit status"
      }).textContent
    ).toContain("Editing Modifier 1 / 5.");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Remove Modifier 1 / 6 assignment"
      })
    );
    expect(onRemoveAssignment).toHaveBeenCalledWith({
      modifierId: "modifier-1",
      directionKey: 6
    });
    expect(
      screen.getByRole("status", {
        name: "Saved assignment edit status"
      }).textContent
    ).toContain("Removed Modifier 1 / 6 assignment.");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Clear assignments for Modifier 1"
      })
    );
    expect(onClearModifierAssignments).toHaveBeenCalledWith("modifier-1");
    expect(
      screen.getByRole("status", {
        name: "Saved assignment edit status"
      }).textContent
    ).toContain("Cleared all assignments for Modifier 1.");
    expect(screen.getByText("Neutral assigned")).toBeTruthy();
  });

  it("shows visible semantic review copy unavailable status when clipboard is unavailable", async () => {
    const originalClipboard = navigator.clipboard;

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined
    });

    try {
      const model = createPanelModel();
      render(
        <ProfileAssignmentsPanel
          viewModel={model.viewModel}
          review={model.review}
          {...defaultAssignmentPanelActions}
        />
      );

      fireEvent.click(
        screen.getByRole("button", { name: "Copy visible semantic review report" })
      );

      expect(
        await screen.findByText("Visible semantic review copy unavailable in this browser.")
      ).toBeTruthy();
      expect(
        screen.getByRole("status", {
          name: "Saved assignment semantic report status"
        })
      ).toBeTruthy();
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
    }
  });

  it("downloads visible semantic review JSON using filtered-view scope and visible assignments only", async () => {
    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    const createObjectURL = vi.fn((blob: Blob) => {
      void blob;
      return "blob:visible-semantic-review";
    });
    const revokeObjectURL = vi.fn();
    let downloadedFilename = "";
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function onClick(this: HTMLAnchorElement) {
        downloadedFilename = this.download;
      });

    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL
    });

    try {
      const model = createPanelModel();
      render(
        <ProfileAssignmentsPanel
          viewModel={model.viewModel}
          review={model.review}
          {...defaultAssignmentPanelActions}
        />
      );

      const savedAssignments = screen.getByLabelText("Saved profile assignments");
      fireEvent.change(
        within(savedAssignments).getByRole("combobox", {
          name: "No-smash status"
        }),
        {
          target: { value: "excluded" }
        }
      );
      expect(within(savedAssignments).getByText("Showing 0 of 2 assignments.")).toBeTruthy();

      fireEvent.click(
        within(savedAssignments).getByRole("button", {
          name: "Download visible semantic review JSON"
        })
      );

      expect(createObjectURL).toHaveBeenCalledTimes(1);
      const blob = createObjectURL.mock.calls[0]?.[0];
      expect(blob).toBeInstanceOf(Blob);
      if (!(blob instanceof Blob)) {
        throw new Error("expected Blob");
      }

      const expectedFilteredJson = JSON.stringify(
        buildProfileSemanticReviewJsonReport(
          model.review,
          buildFilteredProfileSemanticReviewReportInput({
            review: model.review,
            assignmentIds: []
          })
        ),
        null,
        2
      );
      const expectedFullJson = JSON.stringify(
        buildProfileSemanticReviewJsonReport(model.review),
        null,
        2
      );
      expect(blob.size).toBe(
        new Blob([expectedFilteredJson], { type: "application/json" }).size
      );
      expect(blob.size).not.toBe(
        new Blob([expectedFullJson], { type: "application/json" }).size
      );
      expect(expectedFilteredJson).toContain("\"reportScope\": \"filtered_view\"");
      expect(expectedFilteredJson).not.toContain("\"profile_format_version\"");
      expect(anchorClick).toHaveBeenCalledTimes(1);
      expect(downloadedFilename).toBe(profileSemanticReviewVisibleReportDownloadFilename);
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:visible-semantic-review");
      expect(await screen.findByText("Visible semantic review JSON downloaded.")).toBeTruthy();
      expect(
        screen.getByRole("status", {
          name: "Saved assignment semantic report status"
        })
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
    }
  });

  it("shows visible semantic review JSON download failure status when browser download APIs fail", async () => {
    const originalCreateObjectUrl = URL.createObjectURL;

    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: () => {
        throw new Error("createObjectURL failed");
      }
    });

    try {
      const model = createPanelModel();
      render(
        <ProfileAssignmentsPanel
          viewModel={model.viewModel}
          review={model.review}
          {...defaultAssignmentPanelActions}
        />
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Download visible semantic review JSON" })
      );
      expect(
        await screen.findByText("Visible semantic review JSON download failed.")
      ).toBeTruthy();
      expect(
        screen.getByRole("status", {
          name: "Saved assignment semantic report status"
        })
      ).toBeTruthy();
    } finally {
      Object.defineProperty(URL, "createObjectURL", {
        configurable: true,
        value: originalCreateObjectUrl
      });
    }
  });

  it("renders a semantic diagnostics empty state when no diagnostics are present", () => {
    const model = createEmptyPanelModel();

    render(<ProfileReviewPanel review={model.review} />);

    expect(
      screen.getByText(
        "No semantic diagnostics are currently reported for this profile review."
      )
    ).toBeTruthy();
  });

  it("renders semantic diagnostics as separate readiness actions", () => {
    const model = createPanelModel();

    render(<ProfileReviewPanel review={model.review} />);

    const readinessGroups = screen.getByLabelText("Actionable export readiness groups");
    expect(
      within(readinessGroups).getAllByRole("link", {
        name: "Go to Semantic review"
      })[0]
    ).toHaveProperty("hash", "#semantic-review-section");
    expect(
      within(readinessGroups).getAllByText("Semantic diagnostic").length
    ).toBeGreaterThan(0);
    expect(
      within(readinessGroups).getByText(
        "Source-backed output_id review diagnostics kept separate from profile export; missing matches do not invalidate raw profile data."
      )
    ).toBeTruthy();
  });

  it("renders explicit diagnostic cap text when diagnostics are hidden", () => {
    const model = createPanelModel();
    const baseAssignment = model.review.semanticReview.assignments[0];
    if (baseAssignment === undefined) {
      throw new Error("expected assignment");
    }

    const assignments: ProfileReviewViewModel["semanticReview"]["assignments"] = Array.from(
      { length: 10 },
      (_, index) => ({
      ...baseAssignment,
      assignmentId: `${baseAssignment.assignmentId}-diag-${index}`,
      inspection: {
        ...baseAssignment.inspection,
        diagnostics: [
          {
            severity: "warning" as const,
            code: "assignment_output_id_missing" as const,
            message: `diagnostic ${index}`
          }
        ]
      }
      })
    );
    const reviewWithCappedDiagnostics: ProfileReviewViewModel = {
      ...model.review,
      semanticReview: {
        ...model.review.semanticReview,
        assignments,
        diagnostics: assignments.map(
          (assignment) =>
            `${assignment.modifierLabel} / ${assignment.directionKey}: ${assignment.inspection.diagnostics[0]?.message ?? "diagnostic"}`
        )
      }
    };

    render(<ProfileReviewPanel review={reviewWithCappedDiagnostics} />);

    expect(
      screen.getByText("Diagnostics are capped at 8; showing 8 of 10 with 2 hidden.")
    ).toBeTruthy();
  });
});

function createPanelModel() {
  const fixture = createProfileReviewFixturePair();
  return {
    review: fixture.review,
    viewModel: fixture.viewModel
  };
}

function createEmptyPanelModel() {
  const fixture = createProfileReviewFixturePair({
    includeKnownAssignment: false,
    includeUnresolvedAssignment: false
  });
  return {
    review: fixture.review,
    viewModel: fixture.viewModel
  };
}

function buildModelFromProfile(args: {
  dataset: IndexedDataset;
  profile: Profile;
}) {
  const diagnostics = buildProfileDiagnostics(args.profile, args.dataset);

  return {
    viewModel: buildProfileViewModel(args.profile, args.dataset),
    review: buildProfileReviewViewModel({
      dataset: args.dataset,
      profile: args.profile,
      diagnostics
    })
  };
}
