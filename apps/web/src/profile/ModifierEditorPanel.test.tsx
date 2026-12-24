import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { createIndexedDataset } from "../test/datasetFixtures";
import { ModifierEditorPanel } from "./ModifierEditorPanel";
import { immediateMaterialActionControls } from "./materialAction";

function createProps(): ComponentProps<typeof ModifierEditorPanel> {
  const dataset = createIndexedDataset();
  return {
    dataset,
    profile: {
      profile_id: "draft-isolation",
      profile_format_version: 1,
      controller_family: "rectangle",
      dataset_id: dataset.datasetId,
      modifiers: ["a", "b"].map((id) => ({
        modifier_id: id,
        label: id.toUpperCase(),
        outputs_by_direction: {},
        symmetry_mode: "NONE"
      }))
    },
    activeModifierId: "a",
    selectedDirectionKey: 5,
    onActiveModifierChange: vi.fn(),
    onModifierCreate: vi.fn(),
    onModifierRename: vi.fn(),
    onModifierDuplicate: vi.fn(),
    onModifierDelete: vi.fn(),
    materialActionControls: immediateMaterialActionControls,
    onSelectedDirectionChange: vi.fn(),
    onApplyManualAssignment: vi.fn(),
    onClearAssignment: vi.fn(),
    onSymmetryAction: vi.fn()
  };
}

function rawInput(axis: "X" | "Y"): HTMLInputElement {
  return screen.getByLabelText(`Manual raw ${axis}`) as HTMLInputElement;
}

function enterDraft(x: string, y: string): void {
  fireEvent.change(rawInput("X"), { target: { value: x } });
  fireEvent.change(rawInput("Y"), { target: { value: y } });
}

describe("Modifier editor draft ownership", () => {
  it("clears an unsaved neutral draft when switching to another empty modifier", () => {
    const props = createProps();
    const rendered = render(<ModifierEditorPanel {...props} />);
    enterDraft("140", "170");

    rendered.rerender(<ModifierEditorPanel {...props} activeModifierId="b" />);

    expect(screen.getByRole("heading", { name: "Edit B" })).toBeTruthy();
    expect(rawInput("X").value).toBe("");
    expect(rawInput("Y").value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Apply raw coordinate" }));
    expect(props.onApplyManualAssignment).not.toHaveBeenCalled();
    expect(props.profile.modifiers.every(
      (modifier) => Object.keys(modifier.outputs_by_direction).length === 0
    )).toBe(true);
  });

  it("clears the previous modifier's validation error on selection change", () => {
    const props = createProps();
    const rendered = render(<ModifierEditorPanel {...props} />);
    enterDraft("999", "170");
    fireEvent.click(screen.getByRole("button", { name: "Apply raw coordinate" }));
    expect(screen.getByRole("alert").textContent).toContain("Raw X");

    rendered.rerender(<ModifierEditorPanel {...props} activeModifierId="b" />);

    expect(screen.queryByRole("alert")).toBeNull();
    expect(rawInput("X").value).toBe("");
    expect(rawInput("Y").value).toBe("");
  });

  it("preserves a draft on same-modifier rerender and loads another modifier's saved neutral", () => {
    const props = createProps();
    props.profile.modifiers[1]!.outputs_by_direction["5"] = {
      raw_x: 90,
      raw_y: 150
    };
    const rendered = render(<ModifierEditorPanel {...props} />);
    enterDraft("140", "170");

    rendered.rerender(<ModifierEditorPanel {...props} />);
    expect(rawInput("X").value).toBe("140");
    expect(rawInput("Y").value).toBe("170");

    rendered.rerender(<ModifierEditorPanel {...props} activeModifierId="b" />);
    expect(rawInput("X").value).toBe("90");
    expect(rawInput("Y").value).toBe("150");
    fireEvent.click(screen.getByRole("button", { name: "Apply raw coordinate" }));
    expect(props.onApplyManualAssignment).toHaveBeenCalledWith({
      directionKey: 5,
      rawCoord: { raw_x: 90, raw_y: 150 }
    });
  });
});
