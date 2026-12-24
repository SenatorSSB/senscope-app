import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppShell } from "./AppShell";
import { createIndexedDataset, testDatasetDescriptor } from "../test/datasetFixtures";

describe("AppShell workspace boundary", () => {
  it.each(["loading", "failed"])("keeps My Profiles accessible with a %s Designer dataset", async (state) => {
    await act(async () => { render(<AppShell datasetDescriptor={testDatasetDescriptor} loadDataset={state === "loading" ? () => new Promise(() => undefined) : async () => { throw new Error("synthetic dataset failure"); }} />); });
    if (state === "failed") await screen.findByText("synthetic dataset failure");
    expect(screen.queryByRole("button", { name: "Builder" })).toBeNull();
    expect(screen.getByRole("link", {name: "My Profiles"}).getAttribute("href")).toBe("./");
  });

  it("keeps studies separate from the profile editor", async () => {
    const loadDataset = vi.fn(async () => createIndexedDataset());
    await act(async () => { render(<AppShell datasetDescriptor={testDatasetDescriptor} loadDataset={loadDataset} />); });
    await screen.findByLabelText("Active modifier name");
    fireEvent.change(screen.getByLabelText("Active modifier name"), { target: { value: "Retained draft" } });
    fireEvent.click(screen.getByRole("button", { name: /5 Neutral Unassigned raw coordinate slot/ }));
    fireEvent.change(screen.getByLabelText("Manual raw X"), { target: { value: "137" } });
    expect(screen.getByRole("link", {name: "My Profiles"}).getAttribute("target")).toBe("_blank");
    expect((screen.getByLabelText("Active modifier name") as HTMLInputElement).value).toBe("Retained draft");
    expect((screen.getByLabelText("Manual raw X") as HTMLInputElement).value).toBe("137");
    expect(screen.getByRole("button", { name: /5 Neutral Unassigned raw coordinate slot/ }).getAttribute("aria-pressed")).toBe("true");
    expect(loadDataset).toHaveBeenCalledTimes(1);
  });

  it("Escape cancels a modifier deletion", async () => {
    await act(async () => { render(<AppShell datasetDescriptor={testDatasetDescriptor} loadDataset={async () => createIndexedDataset()} />); });
    await screen.findByLabelText("Active modifier name");
    fireEvent.click(screen.getByRole("button", { name: "Duplicate active" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete active" }));
    expect(screen.getByRole("button", { name: "Confirm" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("button", { name: "Confirm" })).toBeNull();
    expect(screen.getByRole("button", { name: /Modifier 1 copy/ })).toBeTruthy();
  });
});
