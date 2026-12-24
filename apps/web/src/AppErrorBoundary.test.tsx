import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppErrorBoundary } from "./AppErrorBoundary";

describe("AppErrorBoundary", () => {
  it("shows an accessible, data-safe recovery screen for descendant render errors", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    render(
      <AppErrorBoundary>
        <ThrowingChild />
      </AppErrorBoundary>
    );

    expect(
      screen.getByRole("alert", {
        name: "Senscope couldn't display this workspace"
      })
    ).toBeTruthy();
    expect(screen.getByText("Senscope")).toBeTruthy();
    expect(
      screen.getByText(
        "Reload the page to try again. This recovery screen does not modify profile or local-library data."
      )
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reload Senscope" })).toBeTruthy();
    expect(screen.queryByText("workspace data")).toBeNull();
    expect(screen.queryByText("technical failure details")).toBeNull();

    consoleError.mockRestore();
  });

  it("reloads only after the user activates the recovery action", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const reload = vi.fn();

    render(
      <AppErrorBoundary reload={reload}>
        <ThrowingChild />
      </AppErrorBoundary>
    );

    expect(reload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Reload Senscope" }));
    expect(reload).toHaveBeenCalledTimes(1);

    consoleError.mockRestore();
  });
});

function ThrowingChild(): never {
  throw new Error("technical failure details");
}
