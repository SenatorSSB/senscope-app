import { fireEvent, render, screen, within } from "@testing-library/react";
import type { Profile } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import { createIndexedDataset } from "../test/datasetFixtures";
import { ExportAdapterPanel } from "./ExportAdapterPanel";

describe("manual guide dataset compatibility in the adapter panel", () => {
  it.each([false, true])("shows the matching or foreign guide identity (foreign=%s)", (foreign) => {
    const dataset = createIndexedDataset();
    const profile: Profile = {
      profile_id: "guide-preview",
      profile_format_version: 1,
      controller_family: "rectangle",
      dataset_id: foreign ? "foreign-dataset" : dataset.datasetId,
      modifiers: [{
        modifier_id: "main",
        label: "Main modifier",
        outputs_by_direction: { "5": { raw_x: 0, raw_y: 0 } },
        symmetry_mode: "NONE"
      }]
    };
    render(<ExportAdapterPanel dataset={dataset} profile={profile} />);
    const report = within(screen.getByRole("article", {
      name: "Smash Box manual-entry guide adapter report"
    }));
    fireEvent.click(report.getByText("Preview artifacts", { exact: true }));
    const preview = report.getByRole("article", {
      name: "Smash Box manual-entry guide preview artifact"
    }).querySelector("pre")!.textContent!;
    expect(preview).toContain("This guide does not generate a Smash Box Designer import file.");
    fireEvent.click(report.getByText("Diagnostics", { exact: true }));
    expect(report.getByText("non_center_neutral_requires_manual_validation")).toBeTruthy();
    expect(report.getByText("Modifier main · Direction 5 · Raw (0, 0)")).toBeTruthy();

    if (foreign) {
      expect(preview).toContain("Profile dataset: foreign-dataset");
      expect(preview).toContain(`Loaded dataset: ${dataset.datasetId}`);
      expect(preview).toContain("Effective/game output: Unavailable (dataset mismatch).");
      expect(report.getByText("dataset_mismatch")).toBeTruthy();
      expect(report.getByText(/Raw coordinates are preserved; effective\/game output details are unavailable/)).toBeTruthy();
      fireEvent.click(report.getByText("Capability details", { exact: true }));
      expect(within(report.getByRole("region", { name: "Unsupported adapter capabilities" }))
        .getByText("Dataset effective preview")).toBeTruthy();
      expect(within(report.getByRole("region", { name: "Supported adapter capabilities" }))
        .queryByText("Dataset effective preview")).toBeNull();
    } else {
      expect(preview).toContain(`Dataset: ${dataset.datasetId}`);
      expect(preview).not.toContain("Unavailable (dataset mismatch)");
      expect(report.queryByText("dataset_mismatch")).toBeNull();
    }
  });
});
