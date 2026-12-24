import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DatasetShell } from "./App";
import {
  createCommittedSemanticIndexedDataset,
  testDatasetDescriptor
} from "./test/datasetFixtures";
import type { DatasetLoader } from "./dataset/loadDataset";

async function renderCommittedSemanticApp(): Promise<void> {
  const loadDataset: DatasetLoader = async () => createCommittedSemanticIndexedDataset();

  render(
    <DatasetShell
      datasetDescriptor={testDatasetDescriptor}
      loadDataset={loadDataset}
    />
  );

  expect(await screen.findByText("Ready")).toBeTruthy();
}

function selectOptionByText(
  select: HTMLElement,
  optionName: string
): HTMLOptionElement {
  const option = within(select).getByRole("option", {
    name: optionName
  }) as HTMLOptionElement;

  fireEvent.change(select, {
    target: {
      value: option.value
    }
  });

  return option;
}

describe("visualization overlay QA automation", () => {
  it(
    "renders Dashing overlay source details while keeping overlay layers separate",
    async () => {
      await renderCommittedSemanticApp();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );

    const mapOverlayLayers = screen.getByLabelText("Map overlay layers");
    expect(mapOverlayLayers.className).toContain("overlay-toggle-group");
    expect(within(mapOverlayLayers).getByText("Profile")).toBeTruthy();
    expect(within(mapOverlayLayers).getByText("Selected")).toBeTruthy();
    expect(within(mapOverlayLayers).getByText("Active candidate")).toBeTruthy();
    expect(within(mapOverlayLayers).getByText("Feasible candidates")).toBeTruthy();

    const movementPanel = await screen.findByLabelText(
      "Movement outcome overlay panel"
    );
    const sourceSelector = within(movementPanel).getByLabelText(
      "Movement source context"
    ) as HTMLSelectElement;

    selectOptionByText(sourceSelector, "1 - F15 (Tap Jump Off)");

    const summary = within(movementPanel).getByLabelText("Movement overlay summary");
    expect(summary.className).toContain("semantic-filter");
    const membershipLegend = within(movementPanel).getByLabelText(
      "Movement overlay membership legend"
    );
    expect(membershipLegend.className).toContain(
      "movement-overlay-membership-summary"
    );
    expect(within(movementPanel).getByText("Membership output_id coverage")).toBeTruthy();
    expect(within(movementPanel).getByText("Shaded raw coordinates")).toBeTruthy();
    expect(summary.textContent).toContain(
      "Equivalent raw coordinates can share one output_id/effective output"
    );
    expect(summary.textContent).toContain("F15 (Tap Jump Off)");
    expect(summary.textContent).toContain("Dashing");

    const sourceDetails = within(movementPanel).getByLabelText(
      "Movement overlay source details"
    );
    const fact = (name:string) => within(sourceDetails).getByText(name).nextElementSibling?.textContent;
    expect(fact("Source state")).toBe("Dashing");
    expect(fact("Scope")).toBe("Grounded Movements / Dashing / Dash / F15 (No Tap Jump) / LEFT_STICK");
    expect(sourceDetails.textContent).toContain("Mapping basis");
    expect(sourceDetails.textContent).not.toMatch(
      /blocked until rule-compiled exact clean validation|blocked because .*shadowed visual artifact/i
    );
      expect(movementPanel.textContent).not.toContain("Feasible candidates");
    },
    15_000
  );

  it(
    "renders Aerial Run Off First 4F target and overlay details without split-out legacy filters",
    async () => {
      await renderCommittedSemanticApp();

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    const filterTabs = within(sourceBackedSection).getByRole("group", {
      name: "Source-backed target groups"
    });
    expect(filterTabs.className).toContain("source-backed-target-filter-tabs");
    expect(
      within(filterTabs).queryByRole("button", {
        name: "Run Off First 4F"
      })
    ).toBeNull();
    expect(
      within(filterTabs).queryByRole("button", {
        name: "Dashing edge"
      })
    ).toBeNull();

    fireEvent.click(
      within(sourceBackedSection).getByRole("button", {
        name: "Aerial movement"
      })
    );
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", {
        name: /Aerial \/ Run Off First 4F: Aerial Jump/
      })
    );

    const selectedSummary = screen.getByLabelText(
      "Selected source-backed target summary"
    );
    expect(selectedSummary.textContent).toContain("Aerial movement");
    expect(selectedSummary.textContent).toContain("Aerial Jump");
    expect(selectedSummary.textContent).toContain(
      "Aerial Movements / Airborne / 3 - Run Off First 4F / LEFT_STICK"
    );

    const sourceBackedDetails = screen.getByLabelText("Source-backed target details");
    fireEvent.click(within(sourceBackedDetails).getByText("Source and boundary details"));
    expect(sourceBackedDetails.textContent).toContain(
      "Run Off First 4F is part of the Airborne source qualifier, not a separate movement state family."
    );
    expect(sourceBackedDetails.textContent).toContain(
      "Run Off First 4F stays within the Airborne source-backed map and does not model Dashing, Dash-to-run transition timing/history"
    );
    expect(sourceBackedDetails.textContent).not.toMatch(
      /blocked until rule-compiled exact clean validation|blocked because .*shadowed visual artifact/i
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Pro"
      })
    );

    const movementPanel = await screen.findByLabelText(
      "Movement outcome overlay panel"
    );
    const sourceSelector = within(movementPanel).getByLabelText(
      "Movement source context"
    ) as HTMLSelectElement;
    const optgroupLabels = Array.from(sourceSelector.querySelectorAll("optgroup")).map(
      (group) => group.getAttribute("label")
    );
    expect(optgroupLabels).toContain("Airborne movement");
    expect(optgroupLabels).not.toContain("Run Off First 4F movement");

    selectOptionByText(sourceSelector, "3 - Run Off First 4F");

    expect(within(movementPanel).getByText("Airborne / 3 - Run Off First 4F")).toBeTruthy();
    const sourceDetails = within(movementPanel).getByLabelText(
      "Movement overlay source details"
    );
    const fact = (name:string) => within(sourceDetails).getByText(name).nextElementSibling?.textContent;
    expect(fact("Source state")).toBe("Airborne");
    expect(fact("Scope")).toBe("Aerial Movements / Airborne / 3 - Run Off First 4F / LEFT_STICK");
    expect(within(sourceDetails).queryByText("Dashing")).toBeNull();
      expect(sourceDetails.textContent).not.toMatch(
        /blocked until rule-compiled exact clean validation|blocked because .*shadowed visual artifact/i
      );
    },
    15_000
  );
});
