import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  buildProfileViewModel,
  createDefaultProfile,
  upsertProfileAssignment
} from ".";
import { ProfileExportActions } from "./ProfileExportActions";
import {
  createProfileReviewViewModelFixture,
  loadDefaultProfileTestDatasetFixture
} from "./testProfileReviewFixtures";

describe("ProfileExportActions", () => {
  it("renders a neutral JSON preview and non-center neutral warning without changing payload shape", () => {
    const dataset = loadDefaultProfileTestDatasetFixture();
    const profile = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      directionKey: 5,
      rawCoord: {
        raw_x: 0,
        raw_y: 11
      }
    });
    const review = createProfileReviewViewModelFixture({
      dataset,
      profile
    });
    const viewModel = buildProfileViewModel(profile, dataset);

    render(
      <ProfileExportActions
        dataset={dataset}
        profile={profile}
        review={review}
        viewModel={viewModel}
        onExportMessage={vi.fn()}
      />
    );

    expect(
      screen.getByRole("heading", { name: "Neutral Profile JSON export" })
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Download neutral Profile JSON" })
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Copy neutral Profile JSON" })
    ).toBeTruthy();
    expect(
      screen.getByText(/This is not a vendor-private file and does not write to a controller/)
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Non-center Neutral 5 is present in 1 modifier. The neutral JSON artifact keeps those raw coordinates unchanged; some manual target adapters may still require extra setup."
      )
    ).toBeTruthy();
    expect(screen.queryByText(/multi-slot/i)).toBeNull();
    expect(screen.queryByText(/global optimizer|global optimization/i)).toBeNull();
    expect(
      screen.queryByRole("button", { name: /optimize whole profile|optimize profile|run optimizer/i })
    ).toBeNull();
    expect(screen.queryByText(/cloud sync|public sharing|share URL|sign in|account/i))
      .toBeNull();
    expect(
      screen.queryByRole("button", {
        name: /share|publish|sync|sign in|account/i
      })
    ).toBeNull();
    expect(
      screen.queryByRole("link", {
        name: /share|public|cloud|account/i
      })
    ).toBeNull();

    fireEvent.click(screen.getByText("Preview current neutral Profile JSON"));

    expect(
      screen.getByText(
        "This preview matches the current neutral download: schema fields plus raw coordinates only."
      )
    ).toBeTruthy();
    const preview = screen.getByLabelText("Neutral Profile JSON preview");
    fireEvent.click(within(preview).getByText("Exact JSON"));
    expect(
      within(preview).getByText(/"profile_id": "senscope-profile-test-left-stick"/)
    ).toBeTruthy();
    expect(within(preview).getByText(/"raw_x": 0/)).toBeTruthy();
    expect(within(preview).getByText(/"raw_y": 11/)).toBeTruthy();
  });
});
