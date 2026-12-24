import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModifierRevisionPanel } from "./ModifierRevisionPanel";
import { constructPublication, preparePublication, type ModifierCaptureSource } from "./publication";
import type { RevisionRecord, RevisionRegistry } from "./registry";

beforeEach(async () => {
  const { webcrypto } = await vi.importActual<{ webcrypto: Crypto }>("node:crypto");
  vi.stubGlobal("crypto", webcrypto);
});
afterEach(() => vi.unstubAllGlobals());
const modifier = (label = "Synthetic input"): ModifierCaptureSource => ({ modifier_id: "profile-local", label, symmetry_mode: "NONE", outputs_by_direction: { "5": { raw_x: 137, raw_y: 119 } } });
const start = () => fireEvent.click(screen.getByRole("button", { name: "Create new reusable lineage" }));

describe("immutable publication product controller", () => {
  it("retains prior UI and the exact failed immutable revision, then retries without new identities", async () => {
    let records: readonly RevisionRecord[] = [];
    let fail = false;
    const admit = vi.fn(async (record: RevisionRecord) => { if (fail) throw new Error("synthetic write failure"); records = [...records, record]; return records; });
    const registry: RevisionRegistry = { load: async () => records, admit };
    const view = render(<ModifierRevisionPanel modifier={modifier()} registry={registry} />);
    await screen.findByText("Local revision registry available");
    start();
    const current = await screen.findByRole("region", { name: "Inspected immutable revision" });
    const first = admit.mock.calls[0]![0];
    expect(within(current).getByText(first.revision.revision_id)).toBeTruthy();
    fail = true;
    view.rerender(<ModifierRevisionPanel modifier={modifier("Changed intent")} registry={registry} />);
    start();
    await screen.findByRole("alert");
    const pending = screen.getByRole("region", { name: "Unstored revision" });
    const rejected = admit.mock.calls[1]![0];
    expect(within(current).getByText(first.revision.revision_id)).toBeTruthy();
    expect(within(pending).getByText(rejected.revision.revision_id)).toBeTruthy();
    expect((within(pending).getByRole("textbox") as HTMLTextAreaElement).value).toBe(JSON.stringify(rejected.revision, null, 2));
    expect(records).toEqual([first]);
    expect(current.textContent).toContain("UNKNOWN (registry correspondence unavailable)");
    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Retry same revision" }));
    await waitFor(() => expect(screen.queryByRole("region", { name: "Unstored revision" })).toBeNull());
    expect(admit.mock.calls[2]![0]).toBe(rejected);
    expect(records).toEqual([first, rejected]);
    expect(current.textContent).toContain("UP_TO_DATE");
  });
  it("keeps unknown history/usages explicit when custody is unavailable and still captures for export", async () => {
    const registry: RevisionRegistry = { load: async () => { throw new Error("synthetic unavailable"); }, admit: async () => { throw new Error("synthetic unavailable"); } };
    render(<ModifierRevisionPanel modifier={modifier()} registry={registry} />);
    await screen.findByText("Known revision history is unavailable.");
    expect(screen.getByText(/external usages are unknown/)).toBeTruthy();
    start();
    await screen.findByRole("alert");
    expect(screen.getByRole("button", { name: "Download unstored revision" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Inspected immutable revision" })).toBeNull();
  });
  it("ignores late loads and labels late publications with the frozen source, not later Designer edits", async () => {
    let releaseLoad!: (records: readonly RevisionRecord[]) => void;
    const slow: RevisionRegistry = { load: () => new Promise((resolve) => { releaseLoad = resolve; }), admit: async () => [] };
    const known = await constructPublication(preparePublication(modifier("Known"), undefined, (() => { let i = 0; return () => `known-${++i}`; })()));
    let releaseSave!: () => void;
    const registry: RevisionRegistry = { load: async () => [known], admit: async (record) => { await new Promise<void>((resolve) => { releaseSave = resolve; }); return [known, record]; } };
    const view = render(<ModifierRevisionPanel modifier={modifier()} registry={slow} />);
    view.rerender(<ModifierRevisionPanel modifier={modifier()} registry={registry} />);
    await screen.findByText("Local revision registry available");
    releaseLoad([]);
    await waitFor(() => expect(screen.getByLabelText(/Inspect locally known revision/).textContent).toContain("Known"));
    start();
    await waitFor(() => expect(releaseSave).toBeDefined());
    view.rerender(<ModifierRevisionPanel modifier={modifier("Later Designer edit")} registry={registry} />);
    expect(screen.getByLabelText("Existing reusable lineage").closest("fieldset")).toHaveProperty("disabled", true);
    releaseSave();
    await screen.findByText(/Stored immutable revision captured from Synthetic input/);
    expect(screen.getByText("Later Designer edit", { selector: "strong" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Inspected immutable revision" }).textContent).toContain("profile-local");
  });
});
