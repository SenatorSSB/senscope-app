import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  createCommittedSemanticIndexedDataset,
  createIndexedDataset
} from "../test/datasetFixtures";
import { DatasetProvenancePanel } from "./DatasetProvenancePanel";

describe("DatasetProvenancePanel", () => {
  it("renders dataset identity, baseline counts, and review-only candidate status", () => {
    render(<DatasetProvenancePanel dataset={createCommittedSemanticIndexedDataset()} />);

    expect(
      screen.getByRole("heading", {
        name: "Dataset provenance and semantic boundaries"
      })
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Dataset loaded. These details are read-only and do not perform semantic source promotion."
      )
    ).toBeTruthy();
    expect(screen.getByLabelText("Default dataset provenance status").textContent).toContain(
      "Semantic sources40 promoted"
    );
    const artifactDetails = screen.getByText("Dataset artifact details").closest("details");
    expect(artifactDetails).toHaveProperty("open", false);
    expect(screen.getByText("ssbu-13.0.1-gc-left-stick")).toBeTruthy();
    expect(screen.getAllByText("3,538").length).toBeGreaterThan(0);
    const semanticSourceDetails = screen
      .getByText("Semantic source details")
      .closest("details");
    expect(semanticSourceDetails).toHaveProperty("open", false);
    fireEvent.click(screen.getByText("Semantic source details"));
    expect(semanticSourceDetails?.textContent).toContain("Promoted semantic sources");
    expect(semanticSourceDetails?.textContent).toContain("40");
    expect(semanticSourceDetails?.textContent).toContain(
      "Promoted semantic memberships"
    );
    expect(semanticSourceDetails?.textContent).toContain("227");
    fireEvent.click(screen.getByText("Candidate inventory details"));
    const candidateInventoryDetails = screen
      .getByLabelText("Candidate inventory status")
      .textContent;
    expect(candidateInventoryDetails).toContain("Candidate count40");
    expect(candidateInventoryDetails).toContain("currently_promoted_reference: 40");
    expect(candidateInventoryDetails).not.toContain("not_promoted: 1");
    expect(candidateInventoryDetails).not.toContain(
      "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on"
    );
    expect(candidateInventoryDetails).not.toContain(
      "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on"
    );
    expect(candidateInventoryDetails).not.toContain("grounded_movements.walking");
    expect(candidateInventoryDetails).not.toMatch(/teeter/i);
    expect(candidateInventoryDetails).toContain("Unpromoted map_variant_id");
    expect(candidateInventoryDetails).toContain("none");
    expect(candidateInventoryDetails).not.toContain(
      "aerial_movements.airborne.run_off_first_4f"
    );
    const boundaryDetails = screen.getByText("Debug/provenance details").closest("details");
    expect(boundaryDetails).toHaveProperty("open", false);
    fireEvent.click(screen.getByText("Debug/provenance details"));
    const coverage = screen.getByRole("table", {name:"Movement contexts in the dataset"});
    const search = screen.getByRole("searchbox", {name:"Filter movement contexts"});
    const allContexts = coverage.querySelectorAll("tbody tr").length;
    fireEvent.change(search, {target:{value:"Walking"}});
    expect(coverage.textContent).toContain("Walking");
    expect(coverage.textContent).not.toContain("Dashing");
    expect(coverage.querySelectorAll("tbody tr").length).toBeLessThan(allContexts);
    fireEvent.change(search, {target:{value:""}});
    expect(coverage.querySelectorAll("tbody tr").length).toBe(allContexts);
    expect(
      screen.getByText(
        "No-smash scope remains Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK."
      )
    ).toBeTruthy();
    expect(
      screen.getAllByText(
        "Candidate inventory is review-only and non-promoting; promotion authority remains outside app UI."
      ).length
    ).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /promote/i })).toBeNull();
  });

  it("renders unavailable warnings when optional semantic artifacts are missing", () => {
    render(<DatasetProvenancePanel dataset={createIndexedDataset()} />);

    expect(
      screen.getByText("Semantic audit artifact is unavailable in runtime dataset.")
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Candidate inventory artifact is unavailable in runtime dataset."
      )
    ).toBeTruthy();
    expect(screen.getByText("Debug/provenance details")).toBeTruthy();
  });
});
