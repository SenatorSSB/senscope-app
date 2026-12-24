import type { IndexedDataset } from "@senscope/dataset";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { manualSpecialResolverFixtureSeed } from "./manualSpecialResolverFixtureSeed";
import { runManualSpecialResolverFixtureSmoke } from "./manualSpecialResolverPipelineSmoke";
import { buildManualSpecialResolverReport } from "./manualSpecialResolverReport";
import { ManualSpecialResolverReportPanel } from "./ManualSpecialResolverReportPanel";

describe("ManualSpecialResolverReportPanel", () => {
  it("renders fixture id and version", () => {
    renderPanel();

    expect(screen.getByText("manual-special-left-stick-v0")).toBeTruthy();
    expect(screen.getByText("1")).toBeTruthy();
  });

  it("renders standing and crouching weak Side-B", () => {
    renderPanel();
    const panel = screen.getByLabelText("Manual SPECIAL resolver report");

    expect(within(panel).getByText("standing: Weak Side-B")).toBeTruthy();
    expect(within(panel).getByText("crouching: Weak Side-B")).toBeTruthy();
  });

  it("renders airborne Down-B", () => {
    renderPanel();

    expect(screen.getByText("airborne: Down-B")).toBeTruthy();
  });

  it("renders the single output_id limitation and unresolved region note", () => {
    renderPanel();

    expect(screen.getByText("Known output_id: left_stick:09580.")).toBeTruthy();
    expect(
      screen.getAllByText("Broader overlap-region membership unresolved.").length
    ).toBeGreaterThanOrEqual(1);
  });

  it("renders the experimental source-data disclaimer", () => {
    renderPanel();

    expect(
      screen.getByText("Experimental params-derived SPECIAL resolver seed")
    ).toBeTruthy();
    expect(
      screen.getByText("Manual source fixture, not generated semantic map.")
    ).toBeTruthy();
    expect(
      screen.getByText("No app-side effective output recomputation.")
    ).toBeTruthy();
    expect(
      screen.getByText("No generated artifacts / no compiler changes.")
    ).toBeTruthy();
  });
});

function renderPanel(): void {
  const smokeResult = runManualSpecialResolverFixtureSmoke({
    fixture: manualSpecialResolverFixtureSeed,
    dataset: mockDataset()
  });
  render(
    <ManualSpecialResolverReportPanel
      report={buildManualSpecialResolverReport({
        fixture: manualSpecialResolverFixtureSeed,
        smokeResult
      })}
    />
  );
}

function mockDataset(): IndexedDataset {
  return {
    datasetId: "mock-left-stick",
    effectiveOutputs: [{ output_id: "left_stick:09580" }]
  } as unknown as IndexedDataset;
}
