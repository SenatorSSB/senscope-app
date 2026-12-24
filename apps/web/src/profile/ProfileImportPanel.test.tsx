import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { createIndexedDataset } from "../test/datasetFixtures";
import {
  createDefaultProfile,
  ensureProfileHasModifier,
  exportProfileJson,
  upsertProfileAssignment
} from ".";
import { ProfileImportPanel } from "./ProfileImportPanel";
import type { MaterialActionControls, PendingMaterialAction } from "./materialAction";

function GuardedProfileImportHarness({ onImportProfile }: { onImportProfile: ReturnType<typeof vi.fn> }) {
  const [pendingAction, setPendingAction] = useState<PendingMaterialAction>();
  const controls: MaterialActionControls = {
    pendingAction,
    requestAction: setPendingAction,
    cancelAction: () => setPendingAction(undefined),
    confirmAction: () => {
      const result = pendingAction?.execute();
      if (result !== undefined) {
        setPendingAction(undefined);
      }
    }
  };

  return (
    <ProfileImportPanel
      dataset={createIndexedDataset()}
      onExportMessage={vi.fn()}
      onImportProfile={onImportProfile}
      materialActionControls={controls}
    />
  );
}

describe("ProfileImportPanel", () => {
  it("publishes only the last confirmed report and preserves it across rejected attempts", () => {
    const onImportProfile = vi.fn();
    const zeroModifierProfile = {
      ...createDefaultProfile("test-left-stick"),
      modifiers: []
    };
    const repairedProfile = ensureProfileHasModifier(zeroModifierProfile);
    const firstProfile = exportProfileJson(zeroModifierProfile);
    const secondProfile = firstProfile.replace("senscope-profile-test-left-stick", "second-profile");

    render(<GuardedProfileImportHarness onImportProfile={onImportProfile} />);

    const importField = screen.getByLabelText("Import profile JSON");
    fireEvent.change(importField, { target: { value: firstProfile } });
    fireEvent.click(screen.getByRole("button", { name: "Import JSON" }));
    expect(screen.queryByLabelText("Import report")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByLabelText("Import report")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Import JSON" }));
    fireEvent.change(importField, { target: { value: secondProfile } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(screen.queryByLabelText("Import report")).toBeNull();
    expect(onImportProfile).not.toHaveBeenCalled();

    fireEvent.change(importField, { target: { value: firstProfile } });
    fireEvent.click(screen.getByRole("button", { name: "Import JSON" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onImportProfile).toHaveBeenCalledTimes(1);
    expect(onImportProfile).toHaveBeenCalledWith(
      repairedProfile,
      "Profile JSON imported: senscope-profile-test-left-stick; profile dataset test-left-stick; app-owned neutral format v1; dataset matches; 1 modifier; 0 assignments. Repaired imported profile with a default modifier."
    );
    expect(screen.getByLabelText("Import report").textContent).toContain(
      "Profile IDsenscope-profile-test-left-stick"
    );

    fireEvent.change(importField, { target: { value: secondProfile } });
    fireEvent.click(screen.getByRole("button", { name: "Import JSON" }));
    fireEvent.change(importField, { target: { value: firstProfile } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onImportProfile).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Import report").textContent).toContain(
      "Profile IDsenscope-profile-test-left-stick"
    );

    fireEvent.change(importField, { target: { value: "{not json" } });
    fireEvent.click(screen.getByRole("button", { name: "Import JSON" }));
    expect(screen.getByLabelText("Import report").textContent).toContain(
      "Profile IDsenscope-profile-test-left-stick"
    );
  });

  it("shows the neutral-format boundary note and renders a detailed import report", () => {
    const onImportProfile = vi.fn();
    const onExportMessage = vi.fn();

    render(
      <ProfileImportPanel
        dataset={createIndexedDataset()}
        onExportMessage={onExportMessage}
        onImportProfile={onImportProfile}
      />
    );

    expect(
      screen.getByText(
        "Loads app-owned neutral Profile JSON only. Vendor-private or device-specific files do not load here. Restored app-local workspace state stays separate."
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

    fireEvent.change(screen.getByLabelText("Import profile JSON"), {
      target: {
        value: JSON.stringify({
          profile_id: "empty-profile",
          profile_format_version: 1,
          controller_family: "rectangle",
          dataset_id: "test-left-stick",
          modifiers: []
        })
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Import JSON"
      })
    );

    const report = screen.getByLabelText("Import report");
    expect(report.textContent).toContain("Profile IDempty-profile");
    expect(report.textContent).toContain("Formatv1");
    expect(report.textContent).toContain("Modifiers1");
    expect(report.textContent).toContain("Assignments0");
    expect(report.textContent).toContain("Repairedzero-modifier profile");
    expect(onExportMessage).not.toHaveBeenCalled();
    expect(onImportProfile).toHaveBeenCalledTimes(1);
  });

  it("shows an inline error when app-local workspace state is pasted", () => {
    const onImportProfile = vi.fn();
    const onExportMessage = vi.fn();

    render(
      <ProfileImportPanel
        dataset={createIndexedDataset()}
        onExportMessage={onExportMessage}
        onImportProfile={onImportProfile}
      />
    );

    fireEvent.change(screen.getByLabelText("Import profile JSON"), {
      target: {
        value: JSON.stringify({
          version: 1,
          dataset_id: "test-left-stick",
          profile: {
            profile_id: "saved-profile"
          }
        })
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Import JSON"
      })
    );

    const error = screen.getByRole("alert");
    expect(error.textContent).toContain(
      "expected app-owned neutral Profile JSON, not restored app-local workspace state"
    );
    expect(error.textContent).toContain(
      "Use Copy neutral Profile JSON or Download neutral Profile JSON from Export actions."
    );
    expect(onExportMessage).toHaveBeenCalledWith(error.textContent);
    expect(onImportProfile).not.toHaveBeenCalled();
  });

  it("imports the current neutral Profile JSON payload shape", () => {
    const dataset = createIndexedDataset();
    const onImportProfile = vi.fn();
    const onExportMessage = vi.fn();
    const profileJson = exportProfileJson(
      upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
        modifierId: "modifier-1",
        directionKey: 5,
        rawCoord: {
          raw_x: 0,
          raw_y: 11
        }
      })
    );

    render(
      <ProfileImportPanel
        dataset={dataset}
        onExportMessage={onExportMessage}
        onImportProfile={onImportProfile}
      />
    );

    fireEvent.change(screen.getByLabelText("Import profile JSON"), {
      target: {
        value: profileJson
      }
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Import JSON"
      })
    );

    const report = screen.getByLabelText("Import report");
    expect(report.textContent).toContain("Profile IDsenscope-profile-test-left-stick");
    expect(report.textContent).toContain("Formatv1");
    expect(report.textContent).toContain("Modifiers1");
    expect(report.textContent).toContain("Assignments1");
    expect(report.textContent).not.toContain("Dataset mismatch");
    expect(onExportMessage).not.toHaveBeenCalled();
    expect(onImportProfile).toHaveBeenCalledTimes(1);
    expect(onImportProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        profile_id: "senscope-profile-test-left-stick",
        dataset_id: "test-left-stick",
        modifiers: [
          expect.objectContaining({
            modifier_id: "modifier-1",
            outputs_by_direction: {
              "5": {
                raw_x: 0,
                raw_y: 11
              }
            }
          })
        ]
      }),
      "Profile JSON imported: senscope-profile-test-left-stick; profile dataset test-left-stick; app-owned neutral format v1; dataset matches; 1 modifier; 1 assignment."
    );
  });
});
