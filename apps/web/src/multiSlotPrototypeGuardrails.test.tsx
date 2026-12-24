import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DatasetShell } from "./App";
import type { DatasetLoader } from "./dataset/loadDataset";
import {
  createIndexedDataset,
  testDatasetDescriptor
} from "./test/datasetFixtures";

const productionSourceFiles = Object.entries(
  import.meta.glob("./**/*.{ts,tsx}", {
    query: "?raw",
    import: "default",
    eager: true
  })
).filter(([sourceFile]) => {
  return (
    !sourceFile.includes(".test.") &&
    !sourceFile.startsWith("./test/") &&
    sourceFile !== "./vite-env.d.ts"
  );
}) as [string, string][];

describe("multi-slot prototype production guardrails", () => {
  it("keeps the app workflow scoped to the current profile slot with no production prototype controls", async () => {
    const loadDataset: DatasetLoader = async () => createIndexedDataset();

    render(
      <DatasetShell
        datasetDescriptor={testDatasetDescriptor}
        loadDataset={loadDataset}
      />
    );

    expect(await screen.findByText("Ready")).toBeTruthy();
    expect(screen.getByLabelText("Current profile target")).toBeTruthy();
    expect(screen.getByText("Current profile slot")).toBeTruthy();
    expect(
      screen.getByText("Start with a target, then save a candidate")
    ).toBeTruthy();
    expect(
      screen.getByText("Store the coordinate in the active modifier slot.")
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Use safe presets over the current single-slot solver, then save and export the result."
      )
    ).toBeTruthy();
    expect(screen.queryByText(/multi-slot/i)).toBeNull();
    expect(screen.queryByText(/global optimizer/i)).toBeNull();
    expect(screen.queryByText(/global optimization/i)).toBeNull();
    expect(
      screen.queryByRole("button", { name: /optimize whole profile/i })
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: /optimize profile/i })
    ).toBeNull();
    expect(screen.queryByRole("button", { name: /run optimizer/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Pro" }));

    expect(
      screen.getByText(
        "Use explicit single-slot controls with the same solver, viewer, explanation, and profile state."
      )
    ).toBeTruthy();
    expect(screen.getByText("Current profile slot")).toBeTruthy();
    expect(screen.queryByText(/multi-slot/i)).toBeNull();
    expect(screen.queryByText(/global optimizer/i)).toBeNull();
    expect(
      screen.queryByRole("button", { name: /optimize whole profile/i })
    ).toBeNull();
  });

  it("keeps production app source free of experimental prototype imports", () => {
    const forbiddenSnippets = [
      "@senscope/realization-solvers/experimental",
      "runExperimentalMultiSlotCandidatePrototype",
      "ExperimentalMultiSlot",
      "multiSlotCandidatePrototype"
    ];

    for (const [sourceFile, sourceText] of productionSourceFiles) {
      for (const forbiddenSnippet of forbiddenSnippets) {
        expect(
          sourceText,
          `${sourceFile} should not reference ${forbiddenSnippet}`
        ).not.toContain(forbiddenSnippet);
      }
    }
  });
});
