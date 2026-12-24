import { loadIndexedDatasetBundle, type IndexedDataset } from "@senscope/dataset";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  createCommittedSemanticIndexedDataset,
  createParsedDatasetBundle,
  createIndexedDataset
} from "../test/datasetFixtures";
import {
  createDefaultProfile,
  upsertProfileAssignment
} from "../profile";
import {
  areSingleSlotQueriesEqual,
  SingleSlotSolverPanel,
  type SolverWorkflowMode
} from "./SingleSlotSolverPanel";
import type { SingleSlotQuery } from "@senscope/domain";

const runningEdgeCandidateMapVariantId =
  "grounded_movements.running.general.at_edge.tap_jump_on";
const dashingEdgeCandidateMapVariantId =
  "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on";
const dashToRunEdgeCandidateMapVariantId =
  "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on";

describe("SingleSlotSolverPanel", () => {
  it("compares complete query values independent of object key order while preserving optional fields and array order", () => {
    const query: SingleSlotQuery = {
      query_id: "query-a",
      dataset_id: "test-left-stick",
      controller_family: "GAMECUBE",
      input_source: "LEFT_STICK",
      target_direction_key: 6,
      hard_constraints: [
        { kind: "raw_range", constraint_id: "x", axis: "raw_x", range: { min: 1 } },
        { kind: "raw_range", constraint_id: "y", axis: "raw_y", range: { max: 2 } }
      ],
      soft_objectives: [],
      search_space: "ALL_RAW_COORDS"
    };
    const reorderedKeys: SingleSlotQuery = {
      search_space: "ALL_RAW_COORDS",
      soft_objectives: [],
      hard_constraints: [
        { range: { min: 1 }, axis: "raw_x", constraint_id: "x", kind: "raw_range" },
        { range: { max: 2 }, axis: "raw_y", constraint_id: "y", kind: "raw_range" }
      ],
      target_direction_key: 6,
      input_source: "LEFT_STICK",
      controller_family: "GAMECUBE",
      dataset_id: "test-left-stick",
      query_id: "query-a"
    };
    expect(areSingleSlotQueriesEqual(query, reorderedKeys)).toBe(true);
    expect(
      areSingleSlotQueriesEqual(query, { ...query, candidate_subset: undefined })
    ).toBe(false);
    expect(
      areSingleSlotQueriesEqual(query, {
        ...query,
        hard_constraints: [...query.hard_constraints].reverse()
      })
    ).toBe(false);
    expect(areSingleSlotQueriesEqual(query, { ...query, query_id: "query-b" })).toBe(false);
  });

  it("keeps Pro objective row identities unique after removing the middle row", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    renderSolverPanel({ workflowMode: "pro" });

    const addObjective = () =>
      fireEvent.click(screen.getByRole("button", { name: "Add objective" }));
    addObjective();
    addObjective();

    const objectiveRows = () =>
      document.querySelectorAll<HTMLElement>(".objective-row");
    expect(objectiveRows()).toHaveLength(3);

    const rowsBeforeRemoval = Array.from(objectiveRows());
    const weightInputs = rowsBeforeRemoval.map((row) =>
      within(row).getByPlaceholderText("Weight")
    );
    fireEvent.change(weightInputs[0]!, { target: { value: "2" } });
    fireEvent.change(weightInputs[1]!, { target: { value: "3" } });
    fireEvent.change(weightInputs[2]!, { target: { value: "4" } });

    fireEvent.click(within(rowsBeforeRemoval[1]!).getByRole("button", { name: "Remove" }));
    addObjective();

    const rowsAfterAdd = Array.from(objectiveRows());
    expect(rowsAfterAdd).toHaveLength(3);
    expect(
      (within(rowsAfterAdd[0]!).getByPlaceholderText("Weight") as HTMLInputElement).value
    ).toBe("2");
    expect(
      (within(rowsAfterAdd[1]!).getByPlaceholderText("Weight") as HTMLInputElement).value
    ).toBe("4");
    expect(
      (within(rowsAfterAdd[2]!).getByPlaceholderText("Weight") as HTMLInputElement).value
    ).toBe("1");
    expect(consoleError).not.toHaveBeenCalledWith(
      expect.stringContaining("Encountered two children with the same key")
    );
    consoleError.mockRestore();
  });

  it("renders no-query state and labeled controls", () => {
    renderSolverPanel({
      workflowMode: "pro"
    });

    expect(screen.getByText("No query has been run in this session.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Run query" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Target direction" })).toBeTruthy();
    expect(
      screen.getByText(
        "Select one target result for a single modifier direction, then run the solver for matching raw coordinates."
      )
    ).toBeTruthy();
    expect(screen.queryByText(/multi-slot/i)).toBeNull();
    expect(screen.queryByText(/global optimizer|global optimization/i)).toBeNull();
    expect(
      screen.queryByRole("button", { name: /optimize whole profile/i })
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: /optimize profile|run optimizer/i })
    ).toBeNull();
    expect(screen.getByText("Effective X")).toBeTruthy();
    expect(screen.getByText("Effective Y")).toBeTruthy();
    expect(screen.getByText("Angle")).toBeTruthy();
    expect(screen.getByText("Radius")).toBeTruthy();
    expect(screen.getByLabelText("Active solver query summary")).toBeTruthy();
  });

  it("keeps a Simplified run while pending targets change and clears the cue when restored or rerun", () => {
    const overlayChange = vi.fn();
    const dataset = createPresetFriendlyDataset();
    const args = {
      workflowMode: "simplified",
      dataset,
      onOverlayDataChange: overlayChange
    } as const;
    const rendered = renderSolverPanel(args);

    fireEvent.click(screen.getByRole("button", { name: "Run selected target" }));
    const firstRunQuery = overlayChange.mock.lastCall?.[0].currentQuery;
    expect(firstRunQuery).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Strong left/ }));

    expect(screen.getByText(/Results from a previous run\./).parentElement?.textContent).toContain(
      "Results from a previous run. Current controls have changed; run again to update these results."
    );
    expect(screen.getByText(/Results from a previous run\./).parentElement?.textContent).toContain(
      "Pending target: Strong left."
    );
    const previousSummary = screen.getByLabelText("Previous solver run query summary");
    expect(within(previousSummary).getByText("Ran target: Strong right")).toBeTruthy();
    expect(within(previousSummary).getByText("Previous run")).toBeTruthy();
    expect(screen.getByLabelText("Recommended coordinate")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Save/ })).toBeTruthy();
    expect(overlayChange.mock.lastCall?.[0].currentQuery).toEqual(firstRunQuery);

    fireEvent.click(screen.getByRole("button", { name: /Strong right/ }));
    expect(screen.queryByLabelText("Previous solver run query summary")).toBeNull();
    expect(screen.getByLabelText("Active solver query summary")).toBeTruthy();
    rendered.rerender(buildSolverPanel({ ...args, selectedProfileDirectionKey: 2 }));
    expect(rendered.container.querySelector(".solver-previous-run")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Strong left/ }));
    fireEvent.click(screen.getByRole("button", { name: "Run selected target" }));
    const activeSummary = screen.getByLabelText("Active solver query summary");
    expect(screen.queryByLabelText("Previous solver run query summary")).toBeNull();
    expect(within(activeSummary).getByText("Ran target: Strong left")).toBeTruthy();
  });

  it("marks changed and invalid Pro queries as previous while retaining the run", () => {
    renderSolverPanel({
      workflowMode: "pro",
      dataset: createPresetFriendlyDataset()
    });
    fireEvent.click(screen.getByRole("button", { name: "Run query" }));
    const oldRunQueryId = within(
      screen.getByLabelText("Active solver query summary")
    ).getByText("Query ID").nextElementSibling?.textContent;

    fireEvent.change(screen.getByLabelText("Target direction"), {
      target: { value: "4" }
    });
    expect(screen.getByLabelText("Previous solver run query summary")).toBeTruthy();
    expect(screen.getByText("Pending pro query is awaiting Run query.")).toBeTruthy();
    expect(
      within(screen.getByLabelText("Previous solver run query summary"))
        .getByText("Query ID").nextElementSibling?.textContent
    ).toBe(oldRunQueryId);

    fireEvent.change(screen.getByLabelText("Target direction"), {
      target: { value: "6" }
    });
    expect(screen.queryByLabelText("Previous solver run query summary")).toBeNull();
    fireEvent.change(screen.getByLabelText("Target direction"), {
      target: { value: "6" }
    });
    expect(screen.queryByLabelText("Previous solver run query summary")).toBeNull();
    fireEvent.change(screen.getByLabelText("Target direction"), {
      target: { value: "4" }
    });

    fireEvent.change(screen.getByLabelText("Effective X min"), {
      target: { value: "100" }
    });
    fireEvent.change(screen.getByLabelText("Effective X max"), {
      target: { value: "0" }
    });
    expect(
      screen.getByText("Pending pro query is unavailable. Fix its validation errors, then run query.")
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Run query" }));
    expect(screen.getByLabelText("Previous solver run query summary")).toBeTruthy();
    expect(screen.getByLabelText("Pro candidate table")).toBeTruthy();
    expect(screen.getByText("Ran pro query")).toBeTruthy();
  });

  it("keeps the retained run labeled when switching workflow modes", () => {
    const dataset = createPresetFriendlyDataset();
    const args = { workflowMode: "pro" as const, dataset };
    const rendered = renderSolverPanel(args);
    fireEvent.click(screen.getByRole("button", { name: "Run query" }));
    rendered.rerender(buildSolverPanel({ ...args, workflowMode: "simplified" }));

    expect(screen.getByLabelText("Previous solver run query summary")).toBeTruthy();
    expect(screen.getByText("Pending target: Strong right.")).toBeTruthy();
    expect(within(screen.getByLabelText("Previous solver run query summary")).getByText("Ran pro query")).toBeTruthy();
  });

  it("renders deterministic no-results messaging for simplified mode", () => {
    renderSolverPanel({
      workflowMode: "simplified"
    });

    fireEvent.click(screen.getByRole("button", { name: "Run selected target" }));

    expect(
      screen.getByText(
        "No results: every evaluated raw coordinate failed at least one hard constraint for this target. Review the active query summary, choose another target, or switch to pro mode to relax constraints."
      )
    ).toBeTruthy();
    expect(screen.queryByText(/Showing .* feasible matches\./)).toBeNull();
  });

  it("renders a source-backed target section in simplified mode", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    const filterGroup = within(sourceBackedSection).getByRole("group", {
      name: "Source-backed target groups"
    });
    expect(filterGroup.getAttribute("aria-describedby")).toBe(
      "source-backed-target-filter-summary"
    );
    expect(within(sourceBackedSection).getByRole("status").textContent).toBe(
      "Showing No-smash: 1 source-backed targets."
    );
    expect(
      within(sourceBackedSection).getByRole("heading", {
        name: "Source-backed targets"
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByText(
        "Choose a promoted semantic target, then run the solver for matching raw coordinates. Use the group filter to narrow the list; source and boundary details stay available below the selected target."
      )
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByLabelText(
        "Source-backed target browser boundaries"
      )
    ).toHaveProperty("open", false);
    expect(
      within(sourceBackedSection).getByText("Source-backed browser boundaries")
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByText(
        /Movement targets use promoted Standing, Walking, Crouching, Running, Dashing including Dashing \/ Dash, Dash-to-run, and edge-qualified Dashing source contexts, and Airborne movement memberships\./
      )
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByText(
        /Dash-to-run source maps stay within the named Dashing \/ Dash to Run source context, frame window, tap-jump setting, and edge qualifier only; they remain distinct from Dashing \/ Dash source maps\./
      )
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByText(
        "Run Off First 4F is not a separate movement state family."
      )
    ).toBeTruthy();
    const presetCategoryGroup = screen.getByRole("group", {
      name: "Preset categories"
    });
    expect(presetCategoryGroup.getAttribute("aria-describedby")).toBe(
      "simplified-preset-category-summary"
    );
    expect(within(presetCategoryGroup).getByRole("status").textContent).toMatch(
      /^Showing Cardinal: \d+ numeric presets\.$/
    );
  });

  it("shows no-smash, grounded attack, and promoted movement source-backed targets", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "All" })
    );
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /No-smash: Grounded Attack Standing Neutral/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Standing Ground \(Tap Jump Off\): Walk/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getAllByRole("button", {
        name: /^Crouching \/ General \(Tap Jump Off\): Crawl /
      }).length
    ).toBeGreaterThan(0);
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Crouching \/ General \(Tap Jump On\): Short Hop/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Aerial \/ General \(Tap Jump Off\): Fast Fall \/ Don't Catch Ledge/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Aerial \/ General: Aerial Jump/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Aerial \/ Run Off First 4F: Aerial Jump/
      })
    ).toBeTruthy();
    const runningRunCards = within(sourceBackedSection).getAllByRole("button", {
      name: /Running \/ General \(Tap Jump Off\): Run/
    });
    expect(
      runningRunCards.some((card) =>
        (card.textContent ?? "").includes(
          "Require Run in Grounded Movements / Running / General (Tap Jump Off) / LEFT_STICK."
        )
      )
    ).toBe(true);
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Running \/ General: Full Hop/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Running \/ General \(At The Edge\): Run-Turnaround/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Dashing \/ Dash \/ F15 \(Tap Jump Off\): Dash/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Dashing \/ Dash \/ F16 Onward: Short Hop/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Dashing \/ Dash \/ F15 \(At The Edge\): Full Hop/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Dashing \/ Dash \/ F16 Onward \(At The Edge\): Buffered Coyote Jump/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Walking \/ Ground \(Tap Jump Off\): Walk \/ Turnaround/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Walking \/ Ground - At The Edge: Walk \/ Turnaround/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Walking \/ Platform - At The Edge: Platform Drop/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Grounded attack \/ 6 - Forward: F-Smash/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("heading", { name: "No-smash" })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("heading", {
        name: "Grounded attack"
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("heading", {
        name: "Standing movement"
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("heading", {
        name: "Walking movement"
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("heading", {
        name: "Crouching movement"
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("heading", {
        name: "Running movement"
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("heading", {
        name: "Dashing movement"
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("heading", {
        name: "Aerial movement"
      })
    ).toBeTruthy();

    const sectionText = sourceBackedSection.textContent ?? "";
    expect(sectionText).not.toMatch(/manual/i);
    expect(sectionText).not.toMatch(/with restrictor gate|shadowed/i);
    expect(sectionText).toMatch(
      /Dashing edge targets stay within the named Dashing \/ Dash at-edge source context/i
    );
    expect(
      within(sourceBackedSection).getAllByRole("button", {
        name: /Dashing \/ Dash to Run/i
      }).length
    ).toBeGreaterThan(0);
    expect(sectionText).toContain("Running / General (At The Edge)");
    expect(sectionText).toMatch(
      /Walking source maps describe final resolved outcomes within the named Walking context/i
    );
    expect(sectionText).toMatch(
      /run off first 4f is not a separate movement state family/i
    );
  });

  it("renders simplified source-backed group filter controls", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    const filterTabs = within(sourceBackedSection).getByRole("group", {
      name: "Source-backed target groups"
    });

    expect(within(filterTabs).getByRole("button", { name: "All" })).toBeTruthy();
    expect(within(filterTabs).getByRole("button", { name: "No-smash" })).toBeTruthy();
    expect(
      within(filterTabs).getByRole("button", { name: "Grounded attack" })
    ).toBeTruthy();
    expect(
      within(filterTabs).getByRole("button", { name: "Standing movement" })
    ).toBeTruthy();
    expect(
      within(filterTabs).getByRole("button", { name: "Walking movement" })
    ).toBeTruthy();
    expect(
      within(filterTabs).getByRole("button", { name: "Crouching movement" })
    ).toBeTruthy();
    expect(
      within(filterTabs).getByRole("button", { name: "Running movement" })
    ).toBeTruthy();
    expect(
      within(filterTabs).getByRole("button", { name: "Dashing movement" })
    ).toBeTruthy();
    expect(
      within(filterTabs).getByRole("button", { name: "Aerial movement" })
    ).toBeTruthy();
  });

  it("keeps rendered source-backed group filters in promoted state order without split-out legacy movement tabs", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    const filterTabs = within(sourceBackedSection).getByRole("group", {
      name: "Source-backed target groups"
    });
    const filterLabels = within(filterTabs)
      .getAllByRole("button")
      .map((tab) => tab.querySelector("span")?.textContent?.trim() ?? "");

    expect(filterLabels).toEqual([
      "All",
      "No-smash",
      "Grounded attack",
      "Standing movement",
      "Walking movement",
      "Crouching movement",
      "Running movement",
      "Dashing movement",
      "Aerial movement",
      "Special attacks"
    ]);
    const countsByLabel = new Map(
      within(filterTabs)
        .getAllByRole("button")
        .map((tab) => {
          const label = tab.querySelector("span")?.textContent?.trim() ?? "";
          const count = tab.textContent?.match(/\((\d+) targets?\)/)?.[1];
          return [label, Number(count)] as const;
        })
    );
    expect(countsByLabel.size).toBe(10);
    expect(countsByLabel.get("Special attacks")).toBe(15);
    for (const label of filterLabels) {
      expect(countsByLabel.get(label)).toBeGreaterThanOrEqual(0);
    }
    expect(countsByLabel.get("All")).toBe(
      filterLabels
        .filter((label) => label !== "All")
        .reduce((total, label) => total + (countsByLabel.get(label) ?? 0), 0)
    );
    expect(
      within(filterTabs).queryByRole("button", { name: "Dash-to-run" })
    ).toBeNull();
    expect(
      within(filterTabs).queryByRole("button", { name: "Dashing edge" })
    ).toBeNull();
    expect(
      within(filterTabs).queryByRole("button", { name: "Run Off First 4F" })
    ).toBeNull();
    expect(sourceBackedSection.textContent ?? "").not.toMatch(/\bblocked\b/i);
  });

  it("starts simplified source-backed discovery on No-smash and keeps All explicit", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    const filterTabs = within(sourceBackedSection).getByRole("group", {
      name: "Source-backed target groups"
    });

    expect(
      within(filterTabs)
        .getByRole("button", { name: "No-smash" })
        .getAttribute("aria-pressed")
    ).toBe("true");
    expect(
      within(sourceBackedSection).getByRole("heading", { name: "No-smash" })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).queryByRole("heading", {
        name: "Grounded attack"
      })
    ).toBeNull();

    fireEvent.click(within(filterTabs).getByRole("button", { name: "All" }));
    expect(
      within(sourceBackedSection).getByRole("heading", {
        name: "Grounded attack"
      })
    ).toBeTruthy();
  });

  it("filters source-backed cards to aerial movement in simplified mode", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Aerial movement" })
    );

    expect(
      within(sourceBackedSection).getByRole("heading", { name: "Aerial movement" })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Aerial \/ General \(Tap Jump Off\): Fast Fall \/ Don't Catch Ledge/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Aerial \/ General: Aerial Jump/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Aerial \/ General: Go Through Platform/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /No-smash: Grounded Attack Standing Neutral/
      })
    ).toBeNull();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /Crouching \/ General/
      })
    ).toBeNull();
  });

  it("filters source-backed cards to crouching movement in simplified mode", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Crouching movement" })
    );

    expect(
      within(sourceBackedSection).getByRole("heading", {
        name: "Crouching movement"
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /^Crouching \/ General \(Tap Jump Off\): Crawl(?! max speed)/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /Aerial \/ General/
      })
    ).toBeNull();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /No-smash: Grounded Attack Standing Neutral/
      })
    ).toBeNull();
  });

  it("filters source-backed cards to Walking movement in simplified mode", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Walking movement" })
    );

    expect(
      within(sourceBackedSection).getByRole("heading", {
        name: "Walking movement"
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Walking \/ Ground \(Tap Jump Off\): Walk \/ Turnaround/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Walking \/ Platform: Platform Drop/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Walking \/ Ground - At The Edge: Walk \/ Turnaround/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Walking \/ Platform - At The Edge: Platform Drop/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /Walking .*: Walk(?! \/ Turnaround)/
      })
    ).toBeNull();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /Walking .*: Turnaround/
      })
    ).toBeNull();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /Running \/ General/
      })
    ).toBeNull();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /Crouching \/ General/
      })
    ).toBeNull();
  });

  it("shows Walking edge source-backed details with edge context boundary wording", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Walking movement" })
    );
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", {
        name: /Walking \/ Ground - At The Edge: Walk \/ Turnaround/
      })
    );

    const summary = within(sourceBackedSection).getByLabelText(
      "Selected source-backed target summary"
    );
    expect(within(summary).getByText("Walking movement")).toBeTruthy();
    expect(
      within(summary).getByText(
        "Grounded Movements / Walking / Ground - At The Edge / LEFT_STICK"
      )
    ).toBeTruthy();

    const details = within(sourceBackedSection)
      .getByText("Source and boundary details")
      .closest("details");
    expect(details).toBeTruthy();
    fireEvent.click(within(sourceBackedSection).getByText("Source and boundary details"));
    expect(within(details!).getAllByText(/edge_context: AT_EDGE/).length).toBeGreaterThan(0);
    expect(
      within(details!).getByText(
        "Edge context is part of the source qualifier, not a separate movement state."
      )
    ).toBeTruthy();
    expect(
      within(details!).getByText(
        /do not model ledge mechanics, generic edge eligibility, or Teeter behavior/
      )
    ).toBeTruthy();
    expect(within(details!).getAllByText("Edge",{selector:"dt"}).map(label=>label.nextElementSibling?.textContent)).toContain("AT_EDGE");
  });

  it("filters source-backed cards to running movement in simplified mode", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Running movement" })
    );

    expect(
      within(sourceBackedSection).getByRole("heading", {
        name: "Running movement"
      })
    ).toBeTruthy();
    const runningRunCards = within(sourceBackedSection).getAllByRole("button", {
      name: /Running \/ General \(Tap Jump Off\): Run/
    });
    expect(
      runningRunCards.some((card) =>
        (card.textContent ?? "").includes(
          "Require Run in Grounded Movements / Running / General (Tap Jump Off) / LEFT_STICK."
        )
      )
    ).toBe(true);
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Running \/ General: Full Hop/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Running \/ General \(At The Edge\): Run-Turnaround/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /Aerial \/ General/
      })
    ).toBeNull();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /Crouching \/ General/
      })
    ).toBeNull();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /No-smash: Grounded Attack Standing Neutral/
      })
    ).toBeNull();
  });

  it("filters source-backed cards to Dashing movement in simplified mode", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Dashing movement" })
    );

    expect(
      within(sourceBackedSection).getByRole("heading", {
        name: "Dashing movement"
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Dashing \/ Dash \/ F15 \(Tap Jump Off\): Dash/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Dashing \/ Dash \/ F16 Onward \(No Tap Jump\): No Action/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Dashing \/ Dash \/ F16 Onward: Short Hop/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /Running \/ General/
      })
    ).toBeNull();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /Aerial \/ General/
      })
    ).toBeNull();
    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /Dashing \/ Dash to Run \/ F2 to F6 \(At The Edge\): Dash to Run/
      })
    ).toBeTruthy();
  });

  it("shows Dashing Dash source-backed details with frame-window boundary wording", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Dashing movement" })
    );
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", {
        name: /Dashing \/ Dash \/ F15 \(Tap Jump Off\): Dash/
      })
    );

    const summary = within(sourceBackedSection).getByLabelText(
      "Selected source-backed target summary"
    );
    expect(within(summary).getByText("Dashing movement")).toBeTruthy();
    expect(
      within(summary).getByText(
        "Grounded Movements / Dashing / Dash / F15 (No Tap Jump) / LEFT_STICK"
      )
    ).toBeTruthy();

    const details = within(sourceBackedSection)
      .getByText("Source and boundary details")
      .closest("details");
    expect(details).toBeTruthy();
    fireEvent.click(within(sourceBackedSection).getByText("Source and boundary details"));
    expect(
      within(details!).getByText(
        "Dashing source maps describe final resolved outcomes within the named Dashing / Dash source context and frame window only."
      )
    ).toBeTruthy();
    expect(
      within(details!).getByText(
        "Dashing source maps do not model entering Dash state, generic Dash behavior across all frames, Dash-to-run transition behavior, run-entry history, ledge-grab behavior, generic edge-state behavior outside the named source context, or character-specific behavior."
      )
    ).toBeTruthy();
    expect(
      within(details!).getByText(
        "Non-edge Dashing targets remain distinct from the Dashing edge targets promoted for at-edge source contexts."
      )
    ).toBeTruthy();
    expect(within(details!).getByRole("heading",{name:"Advanced source references"})).toBeTruthy();
    expect(within(details!).getAllByText("Dash",{selector:"dt"}).map(label=>label.nextElementSibling?.textContent)).toContain("DASH");
    expect(within(details!).getAllByText("Frame window",{selector:"dt"}).map(label=>label.nextElementSibling?.textContent)).toContain("F15");
    expect(within(details!).getAllByText("Tap jump",{selector:"dt"}).map(label=>label.nextElementSibling?.textContent)).toContain("OFF");
    expect(details?.textContent).not.toMatch(/dash_to_run|At The Edge/);
  });

  it("shows Dashing edge source-backed details with edge context boundary wording", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Dashing movement" })
    );
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", {
        name: /Dashing \/ Dash \/ F16 Onward \(At The Edge\): Buffered Coyote Jump/
      })
    );

    const summary = within(sourceBackedSection).getByLabelText(
      "Selected source-backed target summary"
    );
    expect(within(summary).getByText("Dashing movement")).toBeTruthy();
    expect(
      within(summary).getByText(
        "Grounded Movements / Dashing / Dash / F16 Onward (At The Edge) / LEFT_STICK"
      )
    ).toBeTruthy();

    const details = within(sourceBackedSection)
      .getByText("Source and boundary details")
      .closest("details");
    expect(details).toBeTruthy();
    fireEvent.click(within(sourceBackedSection).getByText("Source and boundary details"));
    expect(within(details!).getAllByText(/edge_context: AT_EDGE/).length).toBeGreaterThan(0);
    expect(
      within(details!).getByText(
        "Dashing edge targets stay within the named Dashing / Dash at-edge source context and frame window only."
      )
    ).toBeTruthy();
    expect(
      within(details!).getByText(
        "Edge context is part of the source qualifier, not a separate movement state."
      )
    ).toBeTruthy();
    expect(within(details!).getAllByText("Dash",{selector:"dt"}).map(label=>label.nextElementSibling?.textContent)).toContain("DASH");
    expect(within(details!).getAllByText("Frame window",{selector:"dt"}).map(label=>label.nextElementSibling?.textContent)).toContain("F16_ONWARD");
    expect(within(details!).getAllByText("Tap jump",{selector:"dt"}).map(label=>label.nextElementSibling?.textContent)).toContain("ON");
    expect(within(details!).getAllByText("Edge",{selector:"dt"}).map(label=>label.nextElementSibling?.textContent)).toContain("AT_EDGE");
    expect(details?.textContent).toContain(dashingEdgeCandidateMapVariantId);
    expect(details?.textContent).not.toMatch(/dash_to_run|Run Off First 4F source/i);
  });

  it("shows Dash-to-run source-backed details under Dashing movement", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Dashing movement" })
    );
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", {
        name: /Dashing \/ Dash to Run \/ F2 to F6 \(At The Edge\): Dash to Run/
      })
    );

    const summary = within(sourceBackedSection).getByLabelText(
      "Selected source-backed target summary"
    );
    expect(within(summary).getByText("Dashing movement")).toBeTruthy();
    expect(
      within(summary).getByText(
        "Grounded Movements / Dashing / Dash to Run / F2 to F6 (At The Edge) / LEFT_STICK"
      )
    ).toBeTruthy();

    const details = within(sourceBackedSection)
      .getByText("Source and boundary details")
      .closest("details");
    expect(details).toBeTruthy();
    fireEvent.click(within(sourceBackedSection).getByText("Source and boundary details"));
    expect(
      within(details!).getByText(
        "Dash-to-run source maps describe final resolved outcomes within the named Dashing / Dash to Run source context, frame window, tap-jump setting, and edge qualifier only."
      )
    ).toBeTruthy();
    expect(
      within(details!).getByText(
        "Dash-to-run source maps remain distinct from Dashing / Dash source maps."
      )
    ).toBeTruthy();
    expect(within(details!).getAllByText("Dash",{selector:"dt"}).map(label=>label.nextElementSibling?.textContent)).toContain("DASH_TO_RUN");
    expect(within(details!).getAllByText("Frame window",{selector:"dt"}).map(label=>label.nextElementSibling?.textContent)).toContain("F2_TO_F6");
    expect(within(details!).getAllByText("Tap jump",{selector:"dt"}).map(label=>label.nextElementSibling?.textContent)).toContain("ON");
    expect(within(details!).getAllByText("Edge",{selector:"dt"}).map(label=>label.nextElementSibling?.textContent)).toContain("AT_EDGE");
    expect(details?.textContent).toContain(dashToRunEdgeCandidateMapVariantId);
    expect(details?.textContent).not.toMatch(/Run Off First 4F source/i);
  });

  it("shows Running edge source-backed details with edge context boundary wording", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Running movement" })
    );
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", {
        name: /Running \/ General \(At The Edge\): Run-Turnaround/
      })
    );

    const summary = within(sourceBackedSection).getByLabelText(
      "Selected source-backed target summary"
    );
    expect(within(summary).getByText("Running movement")).toBeTruthy();
    expect(
      within(summary).getByText(
        "Grounded Movements / Running / General (At The Edge) / LEFT_STICK"
      )
    ).toBeTruthy();

    const details = within(sourceBackedSection)
      .getByText("Source and boundary details")
      .closest("details");
    expect(details).toBeTruthy();
    fireEvent.click(within(sourceBackedSection).getByText("Source and boundary details"));
    expect(within(details!).getAllByText(/edge_context: AT_EDGE/).length).toBeGreaterThan(0);
    expect(
      within(details!).getByText(
        "Edge context is part of the source qualifier, not a separate movement state."
      )
    ).toBeTruthy();
    expect(
      within(details!).getByText(
        /do not model ledge-grab behavior, entering Running state, dash-to-run transition\/history, or generic edge-state behavior/
      )
    ).toBeTruthy();
    expect(within(details!).getAllByText("Edge",{selector:"dt"}).map(label=>label.nextElementSibling?.textContent)).toContain("AT_EDGE");
    expect(details?.textContent).not.toMatch(/Teeter|Dashing \/ Dash/i);
    expect(details?.textContent).toContain(runningEdgeCandidateMapVariantId);
  });

  it("filters source-backed cards to no-smash only in simplified mode", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(within(sourceBackedSection).getByRole("button", { name: "No-smash" }));

    expect(
      within(sourceBackedSection).getByRole("button", {
        name: /No-smash: Grounded Attack Standing Neutral/
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /Aerial \/ General/
      })
    ).toBeNull();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /Crouching \/ General/
      })
    ).toBeNull();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /Standing Ground/
      })
    ).toBeNull();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /Grounded attack \/ 6 - Forward:/
      })
    ).toBeNull();
  });

  it("filters source-backed cards to grounded attack targets only in simplified mode", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Grounded attack" })
    );

    expect(
      within(sourceBackedSection).getByRole("heading", {
        name: "Grounded attack"
      })
    ).toBeTruthy();
    expect(
      within(sourceBackedSection).getAllByRole("button", {
        name: /Grounded attack \/ 6 - Forward:/
      }).length
    ).toBeGreaterThan(0);
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /No-smash: Grounded Attack Standing Neutral/
      })
    ).toBeNull();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /Crouching \/ General/
      })
    ).toBeNull();
    expect(
      within(sourceBackedSection).queryByRole("button", {
        name: /Aerial \/ General/
      })
    ).toBeNull();
  });

  it("shows grounded attack source-backed details with forward scope and no-smash separation wording", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Grounded attack" })
    );
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", {
        name: /Grounded attack \/ 6 - Forward: F-Tilt/
      })
    );

    const summary = within(sourceBackedSection).getByLabelText(
      "Selected source-backed target summary"
    );
    expect(within(summary).getByText("Grounded attack")).toBeTruthy();
    expect(
      within(summary).getByText(
        "Grounded Attacks / Standing / 6 - Forward / LEFT_STICK"
      )
    ).toBeTruthy();

    const details = within(sourceBackedSection)
      .getByText("Source and boundary details")
      .closest("details");
    expect(details).toBeTruthy();
    fireEvent.click(within(sourceBackedSection).getByText("Source and boundary details"));
    expect(
      within(details!).getAllByText(
        /No-smash remains (separately scoped|scoped) to Grounded Attacks \/ Standing \/ 5 - Neutral \/ LEFT_STICK/
      ).length
    ).toBeGreaterThan(0);
    expect(within(details!).getAllByText(/no-strong-input/i).length).toBeGreaterThan(0);
  });

  it("preserves selected source-backed target details when hidden by a group filter", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", {
        name: /No-smash: Grounded Attack Standing Neutral/
      })
    );
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Aerial movement" })
    );

    expect(
      within(sourceBackedSection).getByText(
        /selected target remains active in No-smash even when hidden by this filter/i
      )
    ).toBeTruthy();

    const details = within(sourceBackedSection)
      .getByText("Source and boundary details")
      .closest("details");
    expect(details).toBeTruthy();
    fireEvent.click(within(sourceBackedSection).getByText("Source and boundary details"));
    expect(
      within(details!).getByText(/No-smash remains scoped to Grounded Attacks/)
    ).toBeTruthy();
  });

  it("shows compact selected source-backed summary details for aerial fused targets", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Aerial movement" })
    );
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", {
        name: /Aerial \/ General: Fast Fall \/ Don't Catch Ledge/
      })
    );

    const summary = within(sourceBackedSection).getByLabelText(
      "Selected source-backed target summary"
    );
    expect(within(summary).getByText("Source-backed semantic target")).toBeTruthy();
    expect(within(summary).getByText("Hard solver requirements")).toBeTruthy();
    expect(within(summary).getByText("1 mandatory requirement(s)")).toBeTruthy();
    expect(within(summary).getByText("Ranking objectives")).toBeTruthy();
    expect(within(summary).getByText("None configured")).toBeTruthy();
    expect(within(summary).getByText("Aerial movement")).toBeTruthy();
    expect(within(summary).getByText("Aerial Movements / General / LEFT_STICK")).toBeTruthy();
    expect(within(summary).getByText("Fast Fall / Don't Catch Ledge")).toBeTruthy();
    expect(within(summary).getByText("2 - Down")).toBeTruthy();
  });

  it("keeps Crawl max speed evidence wording behind simplified source details", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", {
        name: "Crouching movement"
      })
    );
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", {
        name: /Crouching \/ General \(Tap Jump On\): Crawl max speed/
      })
    );
    const details = within(sourceBackedSection)
      .getByText("Source and boundary details")
      .closest("details");
    expect(details).toBeTruthy();
    fireEvent.click(within(sourceBackedSection).getByText("Source and boundary details"));
    expect(
      within(details!).getByText(
        "Crawl max speed is a source outcome label from workbook/clean fixture normalization, not manual proof or speed verification."
      )
    ).toBeTruthy();
    expect(details!.textContent ?? "").not.toMatch(/manual tests prove/i);
    expect(details!.textContent ?? "").not.toMatch(/globally fastest/i);
  });

  it("runs a simplified source-backed target through the recommended coordinate panel", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: /No-smash: Grounded Attack Standing Neutral/
      })
    );
    fireEvent.click(screen.getByRole("button", { name: "Run selected target" }));

    const panel = screen.getByLabelText("Recommended coordinate");
    expect(panel).toBeTruthy();
    expect(within(panel).getByText("Run source-backed target")).toBeTruthy();
    expect(
      within(panel).getByText("No-smash: Grounded Attack Standing Neutral")
    ).toBeTruthy();
  });

  it("saves a source-backed simplified recommendation and shows confirmation", () => {
    const onSaveCandidate = vi.fn();
    const dataset = createCommittedSemanticIndexedDataset();
    render(
      <SingleSlotSolverPanel
        activeModifierId="modifier-1"
        activeModifierLabel="Modifier 1"
        dataset={dataset}
        profile={createDefaultProfile(dataset.datasetId)}
        selectedProfileDirectionKey={6}
        onProfileDirectionChange={vi.fn()}
        onSaveCandidate={onSaveCandidate}
        onSelectCandidate={vi.fn()}
        onOverlayDataChange={vi.fn()}
        profileAssignmentCount={0}
        workflowMode="simplified"
      />
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /No-smash: Grounded Attack Standing Neutral/
      })
    );
    fireEvent.click(screen.getByRole("button", { name: "Run selected target" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "Save assignment to Modifier 1 / 5 - Neutral"
      })
    );

    expect(onSaveCandidate).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText(/Saved raw \([-0-9]+, [-0-9]+\) to Modifier 1 \/ 5 - Neutral\./)
    ).toBeTruthy();
    expect(screen.getByText("Created assignment.")).toBeTruthy();
  });

  it("keeps long source detail strings behind disclosure in simplified source-backed targets", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    const details = within(sourceBackedSection)
      .getByText("Source and boundary details")
      .closest("details");

    expect(details).toBeTruthy();
    expect(details).toHaveProperty("open", false);
    fireEvent.click(within(sourceBackedSection).getByText("Source and boundary details"));
    expect(details).toHaveProperty("open", true);
    expect(details!.querySelector("details")).toBeNull();
    expect(within(details!).getByRole("heading",{name:"Advanced source IDs"})).toBeTruthy();
    expect(within(sourceBackedSection).getByText(/source_id /)).toBeTruthy();
  });

  it("keeps fused aerial source-outcome details in disclosure content only", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Aerial movement" })
    );
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", {
        name: /Aerial \/ General: Fast Fall \/ Don't Catch Ledge/
      })
    );

    const details = within(sourceBackedSection)
      .getByText("Source and boundary details")
      .closest("details");
    expect(details).toBeTruthy();
    expect(details).toHaveProperty("open", false);

    fireEvent.click(within(sourceBackedSection).getByText("Source and boundary details"));

    expect(
      within(details!).getByText(
        "Fast Fall / Don't Catch Ledge is a fused source outcome label for the shared Airborne #00FF00 threshold region."
      )
    ).toBeTruthy();
    expect(
      within(details!).getByText(
        "Run Off First 4F is part of the Airborne source qualifier, not a separate movement state family."
      )
    ).toBeTruthy();
    expect(
      within(details!).getByText(
        "Aerial movement target coverage here is not stateful or frame-specific semantics."
      )
    ).toBeTruthy();
  });

  it("shows Aerial Run Off First 4F air context in source details", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Aerial movement" })
    );
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", {
        name: /Aerial \/ Run Off First 4F: Aerial Jump/
      })
    );
    fireEvent.click(within(sourceBackedSection).getByText("Source and boundary details"));
    expect(within(sourceBackedSection).getByRole("heading",{name:"Advanced source IDs"})).toBeTruthy();

    const sectionText = sourceBackedSection.textContent ?? "";
    expect(sectionText).toContain("aerial_movements.airborne.run_off_first_4f");
    expect(sectionText).toContain("air_context RUN_OFF_FIRST_4F");
    expect(sectionText).toContain(
      "Run Off First 4F stays within the Airborne source-backed map"
    );
    expect(sectionText).not.toMatch(/dash_context RUN_OFF_FIRST_4F/i);
  });

  it("shows recommended coordinate details in simplified mode", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createPresetFriendlyDataset()
    });

    fireEvent.click(screen.getByRole("button", { name: "Run selected target" }));

    const panel = screen.getByLabelText("Recommended coordinate");
    expect(panel).toBeTruthy();
    expect(within(panel).getByText("Run preset")).toBeTruthy();
    expect(within(panel).getByText("Strong right modifier")).toBeTruthy();
    expect(within(panel).getByText("Target direction")).toBeTruthy();
    expect(within(panel).getByText("6 - Right")).toBeTruthy();
    expect(within(panel).getByText("Selected raw coordinate")).toBeTruthy();
    expect(within(panel).getByText("Dataset effective X/Y")).toBeTruthy();
    expect(within(panel).getAllByText("(110, 0)").length).toBeGreaterThan(0);
    expect(within(panel).getByText("Dataset output_id")).toBeTruthy();
    expect(
      within(panel).getAllByText("left_stick:right-strong").length
    ).toBeGreaterThan(0);
    expect(within(panel).getByText("output_id equivalence")).toBeTruthy();
    expect(
      within(panel).getByText("Why this candidate matches")
    ).toBeTruthy();
    expect(within(panel).getByText(/Hard constraints, all mandatory:/)).toBeTruthy();
    expect(within(panel).getByText(/Soft objectives, ranking only:/)).toBeTruthy();
    expect(
      within(panel).queryByLabelText("Source-backed target result explanation")
    ).toBeNull();
    const disclosure = screen.getByText(
      /^Showing (\d+) of (\d+) feasible matches\.$/
    );
    const disclosureMatch = disclosure.textContent!.match(
      /^Showing (\d+) of (\d+) feasible matches\.$/
    );
    expect(disclosureMatch?.[1]).toBe(disclosureMatch?.[2]);
  });

  it("shows source-backed result explanation for aerial fused-label targets", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const sourceBackedSection = screen.getByLabelText("Source-backed targets");
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", { name: "Aerial movement" })
    );
    fireEvent.click(
      within(sourceBackedSection).getByRole("button", {
        name: /Aerial \/ General: Fast Fall \/ Don't Catch Ledge/
      })
    );
    fireEvent.click(screen.getByRole("button", { name: "Run selected target" }));

    const panel = screen.getByLabelText("Recommended coordinate");
    const sourceBackedExplanation = within(panel).getByLabelText(
      "Source-backed target result explanation"
    );
    expect(
      within(sourceBackedExplanation).getByRole("heading", {
        name: "Why this source-backed candidate matches"
      })
    ).toBeTruthy();
    expect(within(sourceBackedExplanation).getByText(/Aerial movement/)).toBeTruthy();
    expect(
      within(sourceBackedExplanation).getByText(
        /Required source outcome label\(s\): Fast Fall \/ Don't Catch Ledge/
      )
    ).toBeTruthy();
    expect(
      within(sourceBackedExplanation).getByText(
        /Scope\/context: Aerial Movements \/ General \/ LEFT_STICK/
      )
    ).toBeTruthy();
    expect(
      within(sourceBackedExplanation).getByText(/Promoted source-backed reference\(s\):/)
    ).toBeTruthy();
    expect(
      within(sourceBackedExplanation).getByText(/aerial_movements\.general\./i)
    ).toBeTruthy();
    expect(
      within(sourceBackedExplanation).getByText(
        /Source-backed hard requirements matched: 1\/1/
      )
    ).toBeTruthy();
    expect(
      within(sourceBackedExplanation).getByText(/Ranking objectives only:/)
    ).toBeTruthy();
    const overlapSummary = within(sourceBackedExplanation).getByLabelText(
      "Source-backed candidate overlap summary"
    );
    expect(within(overlapSummary).getByText("Candidate semantic overlap")).toBeTruthy();
    expect(within(overlapSummary).getByText("No-smash overlap")).toBeTruthy();
    expect(within(overlapSummary).getByText("Matched promoted source contexts")).toBeTruthy();
    expect(
      within(overlapSummary).getByText("Equivalent raw coordinates for this output_id")
    ).toBeTruthy();
    expect(overlapSummary.textContent).toContain(
      "Airborne / 2 - General: Fast Fall / Don't Catch Ledge"
    );
    expect(overlapSummary.textContent).toContain(
      "No-smash overlap stays scoped to Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK only. It is not no-strong-input."
    );
  });

  it("keeps no-smash scope visible in source-backed result explanation", () => {
    renderSolverPanel({
      workflowMode: "simplified",
      dataset: createCommittedSemanticIndexedDataset()
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: /No-smash: Grounded Attack Standing Neutral/
      })
    );
    fireEvent.click(screen.getByRole("button", { name: "Run selected target" }));

    const panel = screen.getByLabelText("Recommended coordinate");
    const sourceBackedExplanation = within(panel).getByLabelText(
      "Source-backed target result explanation"
    );
    expect(
      within(sourceBackedExplanation).getAllByText(
        /Grounded Attacks \/ Standing \/ 5 - Neutral \/ LEFT_STICK/
      ).length
    ).toBeTruthy();
    expect(
      within(sourceBackedExplanation).getAllByText(/No-smash overlap/).length
    ).toBeGreaterThan(0);
  });

  it("shows save confirmation and next actions after saving in simplified mode", () => {
    const onSaveCandidate = vi.fn();
    const dataset = createPresetFriendlyDataset();
    render(
      <SingleSlotSolverPanel
        activeModifierId="modifier-1"
        activeModifierLabel="Modifier 1"
        dataset={dataset}
        profile={createDefaultProfile(dataset.datasetId)}
        selectedProfileDirectionKey={6}
        onProfileDirectionChange={vi.fn()}
        onSaveCandidate={onSaveCandidate}
        onSelectCandidate={vi.fn()}
        onOverlayDataChange={vi.fn()}
        profileAssignmentCount={0}
        workflowMode="simplified"
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Run selected target" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "Save assignment to Modifier 1 / 6 - Right"
      })
    );

    expect(onSaveCandidate).toHaveBeenCalledWith({
      modifierId: "modifier-1",
      directionKey: 6,
      rawCoord: {
        raw_x: 200,
        raw_y: 128
      }
    });
    expect(screen.getByText("Saved raw (200, 128) to Modifier 1 / 6 - Right.")).toBeTruthy();
    expect(screen.getByText("Created assignment.")).toBeTruthy();
    expect(
      screen.getByText("Saved to profile data only; export/device steps are separate.")
    ).toBeTruthy();
    expect(
      screen.getByRole("link", {
        name: "Choose another direction"
      })
    ).toBeTruthy();
  });

  it("shows replacement copy for simplified save action when assignment exists", () => {
    const dataset = createPresetFriendlyDataset();
    const profile = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      modifierId: "modifier-1",
      modifierLabel: "Modifier 1",
      directionKey: 6,
      rawCoord: {
        raw_x: 0,
        raw_y: 0
      }
    });
    renderSolverPanel({
      workflowMode: "simplified",
      dataset,
      profile
    });

    fireEvent.click(screen.getByRole("button", { name: "Run selected target" }));

    expect(
      screen.getByRole("button", {
        name: "Replace assignment for Modifier 1 / 6 - Right"
      })
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Saving will replace the current assignment at this modifier and direction."
      )
    ).toBeTruthy();
  });

  it("keeps selected rank and save confirmation tied to the current selection context", () => {
    const dataset = createPresetFriendlyDataset();
    const profile = createDefaultProfile(dataset.datasetId);
    const onSaveCandidate = vi.fn();
    const args = {
      workflowMode: "simplified" as const,
      dataset,
      profile,
      onSaveCandidate
    };
    const rendered = render(buildSolverPanel(args));

    fireEvent.click(screen.getByRole("button", { name: "Run selected target" }));
    const panel = screen.getByLabelText("Recommended coordinate");
    expect(within(panel).getByText("Top-ranked feasible candidate for Strong right.")).toBeTruthy();
    fireEvent.click(
      within(panel).getByRole("button", {
        name: "Save assignment to Modifier 1 / 6 - Right"
      })
    );
    expect(within(panel).getByLabelText("Save confirmation")).toBeTruthy();

    const secondCandidate = screen.getByRole("button", {
      name: /Rank \/ raw coordinate #2/
    });
    fireEvent.click(secondCandidate);
    expect(within(panel).getByText(/Selected candidate ranked #2 of/)).toBeTruthy();
    expect(within(panel).getByRole("heading", { name: "(190, 128)" })).toBeTruthy();
    expect(within(panel).queryByLabelText("Save confirmation")).toBeNull();
    expect(onSaveCandidate).toHaveBeenCalledTimes(1);

    const saved = onSaveCandidate.mock.calls[0]?.[0];
    expect(saved).toMatchObject({ modifierId: "modifier-1", directionKey: 6 });
    const updatedProfile = upsertProfileAssignment(profile, {
      modifierId: saved!.modifierId,
      modifierLabel: "Modifier 1",
      directionKey: saved!.directionKey,
      rawCoord: saved!.rawCoord
    });
    rendered.rerender(buildSolverPanel({ ...args, profile: updatedProfile }));
    expect(
      within(screen.getByLabelText("Recommended coordinate")).getByRole("button", {
        name: "Replace assignment for Modifier 1 / 6 - Right"
      })
    ).toBeTruthy();

    const activePanel = screen.getByLabelText("Recommended coordinate");
    fireEvent.click(
      within(activePanel).getByRole("button", {
        name: "Replace assignment for Modifier 1 / 6 - Right"
      })
    );
    expect(onSaveCandidate).toHaveBeenCalledTimes(2);
    expect(within(activePanel).getByLabelText("Save confirmation").textContent).toContain(
      "Saved raw (190, 128)"
    );

    rendered.rerender(
      buildSolverPanel({
        ...args,
        profile: updatedProfile,
        activeModifierId: "modifier-2",
        activeModifierLabel: "Modifier 2"
      })
    );
    expect(screen.queryByLabelText("Save confirmation")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Save assignment to Modifier 2 / 6 - Right"
      })
    );
    expect(screen.getByLabelText("Save confirmation")).toBeTruthy();
    rendered.rerender(
      buildSolverPanel({
        ...args,
        profile: updatedProfile,
        activeModifierId: "modifier-2",
        activeModifierLabel: "Modifier 2",
        selectedProfileDirectionKey: 4
      })
    );
    expect(screen.queryByLabelText("Save confirmation")).toBeNull();
    rendered.rerender(
      buildSolverPanel({
        ...args,
        profile: updatedProfile,
        activeModifierId: "modifier-2",
        activeModifierLabel: "Modifier 2",
        selectedProfileDirectionKey: 6
      })
    );
    fireEvent.click(screen.getByRole("button", { name: "Run selected target" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "Save assignment to Modifier 2 / 6 - Right"
      })
    );
    expect(screen.getByLabelText("Save confirmation")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Run selected target" }));
    expect(screen.queryByLabelText("Save confirmation")).toBeNull();
  });

  it("renders pro result table with an accessible name after running a query", () => {
    renderSolverPanel({
      workflowMode: "pro"
    });

    fireEvent.click(screen.getByRole("button", { name: "Run query" }));

    expect(screen.getByLabelText("Pro candidate table")).toBeTruthy();
    expect(
      screen.getAllByText(
        "Raw coordinates are canonical storage truth; effective outputs and output_id are dataset/runtime mappings."
      ).length
    ).toBeGreaterThan(0);
  });

  it("shows create intent before saving a candidate", () => {
    renderSolverPanel({
      workflowMode: "pro"
    });

    fireEvent.click(screen.getByRole("button", { name: "Run query" }));

    expect(screen.getByLabelText("Candidate save impact")).toBeTruthy();
    expect(screen.getByText("Create assignment")).toBeTruthy();
    expect(
      screen.getByText(
        "Saving will create a new assignment at this modifier and direction."
      )
    ).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: "Save assignment to Modifier 1 / 6 - Right"
      })
    ).toBeTruthy();
  });

  it("shows replacement comparison before saving over an assignment", () => {
    const dataset = createIndexedDataset();
    const profile = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      modifierId: "modifier-1",
      modifierLabel: "Modifier 1",
      directionKey: 6,
      rawCoord: {
        raw_x: 0,
        raw_y: 0
      }
    });

    renderSolverPanel({
      workflowMode: "pro",
      dataset,
      profile
    });

    fireEvent.click(screen.getByRole("button", { name: "Run query" }));

    const comparison = screen.getByLabelText(
      "Current and candidate assignment comparison"
    );
    expect(screen.getByText("Replace existing assignment")).toBeTruthy();
    expect(
      screen.getByText(
        "Saving will replace the current assignment at this modifier and direction."
      )
    ).toBeTruthy();
    expect(within(comparison).getByText("Current saved")).toBeTruthy();
    expect(within(comparison).getByText("Candidate")).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: "Replace assignment for Modifier 1 / 6 - Right"
      })
    ).toBeTruthy();
  });

  it("shows source-backed semantic requirement classification for promoted semantic presets", () => {
    renderSolverPanel({
      workflowMode: "pro",
      dataset: createCommittedSemanticIndexedDataset()
    });

    fireEvent.change(screen.getByLabelText("Preset seed"), {
      target: {
        value: "semantic-standing-ground-walk-not-dash-compound"
      }
    });
    fireEvent.click(screen.getByRole("button", { name: "Load preset into pro" }));

    const summaryPanel = screen.getByLabelText("Active solver query summary");
    expect(
      within(summaryPanel).getByRole("heading", {
        name: "Source-backed semantic requirements"
      })
    ).toBeTruthy();
    expect(
      within(summaryPanel).getByText(
        "No-smash semantic scope remains Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK."
      )
    ).toBeTruthy();
  });

  it("discloses the eight-row cap against the full feasible result count", () => {
    renderSolverPanel({
      workflowMode: "pro",
      dataset: createCommittedSemanticIndexedDataset()
    });

    fireEvent.click(screen.getByRole("button", { name: "Run query" }));

    const summary = screen.getByLabelText("Solver result summary");
    const feasibleCount = Number(
      summary.textContent?.match(/Feasible matches: ([\d,]+)/)?.[1]?.replaceAll(",", "")
    );
    expect(feasibleCount).toBeGreaterThan(8);
    expect(
      screen.getByText(`Showing 8 of ${feasibleCount.toLocaleString("en-US")} feasible matches.`)
    ).toBeTruthy();
    expect(screen.getByLabelText("Pro candidate table").querySelectorAll("button")).toHaveLength(8);
  });

  it("renders the target requirement preset panel with source-backed labels", () => {
    renderSolverPanel({
      workflowMode: "pro",
      dataset: createCommittedSemanticIndexedDataset()
    });

    const panel = screen.getByLabelText("Target requirement presets");
    const categoryGroup = within(panel).getByRole("group", {
      name: "Target preset categories"
    });
    expect(categoryGroup.getAttribute("aria-describedby")).toBe(
      "target-requirement-category-summary"
    );
    expect(within(panel).getByRole("status").textContent).toMatch(
      /^Showing Semantic: \d+ target presets\.$/
    );
    expect(within(panel).getByRole("heading", {
      name: "Target requirement presets"
    })).toBeTruthy();
    expect(within(panel).getByText("No-smash neutral")).toBeTruthy();
    expect(within(panel).getByRole("heading", { name: "No-smash" })).toBeTruthy();
    expect(
      within(panel).getByRole("heading", { name: "Grounded attack" })
    ).toBeTruthy();
    expect(
      within(panel).getByRole("heading", { name: "Standing movement" })
    ).toBeTruthy();
    expect(
      within(panel).getByRole("heading", { name: "Walking movement" })
    ).toBeTruthy();
    expect(
      within(panel).getByRole("heading", { name: "Crouching movement" })
    ).toBeTruthy();
    expect(
      within(panel).getByRole("heading", { name: "Running movement" })
    ).toBeTruthy();
    expect(
      within(panel).getByRole("heading", { name: "Dashing movement" })
    ).toBeTruthy();
    expect(
      within(panel).getByRole("heading", { name: "Aerial movement" })
    ).toBeTruthy();
    expect(
      within(panel).getByText(
        /no_smash_grounded_attacks_standing_neutral_left_stick: No-smash validated semantic exclusion/
      )
    ).toBeTruthy();
    const panelText = panel.textContent ?? "";
    expect(panelText).toContain("Ground - At The Edge");
    expect(panelText).toContain("Platform - At The Edge");
    expect(panelText).toContain(
      "Grounded Movements / Walking / Ground - At The Edge / LEFT_STICK"
    );
    expect(panelText).toContain(
      "Grounded Movements / Walking / Platform - At The Edge / LEFT_STICK"
    );
    expect(panelText).toContain(
      "Grounded Movements / Dashing / Dash / F15 (No Tap Jump) / LEFT_STICK"
    );
    expect(panelText).toContain(
      "Grounded Movements / Dashing / Dash / F16 Onward / LEFT_STICK"
    );
    expect(panelText).toContain(
      "Grounded Movements / Dashing / Dash to Run / F2 to F6 (At The Edge) / LEFT_STICK"
    );
  });

  it("applies a selected target preset into the active pro query", () => {
    renderSolverPanel({
      workflowMode: "pro",
      dataset: createCommittedSemanticIndexedDataset()
    });

    fireEvent.click(screen.getByRole("button", { name: "Numeric" }));
    fireEvent.click(screen.getByRole("button", { name: /Controlled right magnitude/ }));
    fireEvent.click(screen.getByRole("button", { name: "Apply selected preset" }));

    const summaryPanel = screen.getByLabelText("Active solver query summary");
    expect(
      within(summaryPanel).getByText("Angle From Horizontal Deg range")
    ).toBeTruthy();
    expect(
      within(summaryPanel).getByText("Capped L2 Output Magnitude range")
    ).toBeTruthy();
    expect(within(summaryPanel).getByText("Effective X range")).toBeTruthy();
    expect(
      within(summaryPanel).getByText("Target Capped L2 Output Magnitude")
    ).toBeTruthy();
  });

  it("runs the solver after applying a source-backed target preset", () => {
    renderSolverPanel({
      workflowMode: "pro",
      dataset: createCommittedSemanticIndexedDataset()
    });

    fireEvent.click(screen.getByRole("button", { name: "Apply selected preset" }));
    fireEvent.click(screen.getByRole("button", { name: "Run query" }));

    expect(screen.getByLabelText("Pro candidate table")).toBeTruthy();
    expect(
      screen.getByText(/No-smash excludes source-backed smash attack outcomes only/)
    ).toBeTruthy();
  });
});

function renderSolverPanel(args: {
  workflowMode: SolverWorkflowMode;
  dataset?: IndexedDataset;
  profile?: ReturnType<typeof createDefaultProfile>;
  onOverlayDataChange?: ReturnType<typeof vi.fn>;
  selectedProfileDirectionKey?: number;
}): ReturnType<typeof render> {
  return render(buildSolverPanel(args));
}

function buildSolverPanel(args: {
  workflowMode: SolverWorkflowMode;
  dataset?: IndexedDataset;
  profile?: ReturnType<typeof createDefaultProfile>;
  onOverlayDataChange?: ReturnType<typeof vi.fn>;
  selectedProfileDirectionKey?: number;
  activeModifierId?: string;
  activeModifierLabel?: string;
  onSaveCandidate?: ReturnType<typeof vi.fn>;
}): React.ReactElement {
  const dataset = args.dataset ?? createIndexedDataset();
  return (
    <SingleSlotSolverPanel
      activeModifierId={args.activeModifierId ?? "modifier-1"}
      activeModifierLabel={args.activeModifierLabel ?? "Modifier 1"}
      dataset={dataset}
      profile={args.profile ?? createDefaultProfile(dataset.datasetId)}
      selectedProfileDirectionKey={
        (args.selectedProfileDirectionKey ?? 6) as 2 | 4 | 5 | 6 | 8
      }
      onProfileDirectionChange={vi.fn()}
      onSaveCandidate={args.onSaveCandidate ?? vi.fn()}
      onSelectCandidate={vi.fn()}
      onOverlayDataChange={args.onOverlayDataChange ?? vi.fn()}
      profileAssignmentCount={0}
      workflowMode={args.workflowMode}
    />
  );
}

function createPresetFriendlyDataset(): IndexedDataset {
  return loadIndexedDatasetBundle(
    createParsedDatasetBundle({
      manifest: {
        compiler: "test-compiler",
        compiler_version: "0.0.0",
        dataset_id: "test-left-stick",
        files: [],
        input_source: "LEFT_STICK",
        source: {
          file_count: 0,
          root: "data/source",
          total_size_bytes: 0
        },
        validation: {
          derived_metric_count: 5,
          effective_output_count: 3,
          fixture_result_count: 0,
          magnitude_mismatch_count: 0,
          raw_mapping_count: 3,
          raw_mapping_count_expected: 3
        }
      },
      effectiveOutputs: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_outputs: [
          makeOutput("left_stick:right-strong", 110, 0, 0, 110),
          makeOutput("left_stick:right-controlled", 100, 0, 0, 100),
          makeOutput("left_stick:up-strong", 0, 100, 90, 100)
        ]
      },
      rawToEffective: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        raw_to_effective: [
          makeMapping(200, 128, "left_stick:right-strong"),
          makeMapping(190, 128, "left_stick:right-controlled"),
          makeMapping(128, 200, "left_stick:up-strong")
        ]
      },
      effectiveEquivalence: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        effective_equivalence: [
          makeEquivalence("left_stick:right-strong", 200, 128),
          makeEquivalence("left_stick:right-controlled", 190, 128),
          makeEquivalence("left_stick:up-strong", 128, 200)
        ]
      },
      derivedMetrics: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        metrics: [
          makeMetric(
            "left_stick:right-strong",
            "horizontal_component_magnitude",
            110
          ),
          makeMetric("left_stick:right-strong", "vertical_component_magnitude", 0),
          makeMetric(
            "left_stick:right-controlled",
            "horizontal_component_magnitude",
            100
          ),
          makeMetric(
            "left_stick:right-controlled",
            "vertical_component_magnitude",
            0
          ),
          makeMetric("left_stick:up-strong", "vertical_component_magnitude", 100)
        ],
        workbook_magnitude_verification: {
          row_count: 3,
          mismatch_count: 0,
          tolerance: 0.000001,
          mismatches: []
        }
      }
    })
  );
}

function makeOutput(
  outputId: string,
  effectiveX: number,
  effectiveY: number,
  angleValue: number,
  radiusValue: number
) {
  return {
    output_id: outputId,
    input_source: "LEFT_STICK",
    effective_x: effectiveX,
    effective_y: effectiveY,
    angle_value: angleValue,
    radius_value: radiusValue,
    angle_source: "mapped",
    radius_source: "mapped",
    uniqueness: "unique"
  };
}

function makeMapping(rawX: number, rawY: number, outputId: string) {
  return {
    input_source: "LEFT_STICK",
    raw_x: rawX,
    raw_y: rawY,
    output_id: outputId
  };
}

function makeEquivalence(outputId: string, rawX: number, rawY: number) {
  return {
    output_id: outputId,
    raw_sources: [
      {
        raw_x: rawX,
        raw_y: rawY
      }
    ],
    raw_source_count: 1
  };
}

function makeMetric(outputId: string, metricId: string, value: number) {
  return {
    output_id: outputId,
    metric_id: metricId,
    value,
    source: "TEST",
    formula_id: "test"
  };
}
