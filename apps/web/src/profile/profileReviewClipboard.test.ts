import { describe, expect, it, vi } from "vitest";
import { copyTextToClipboard } from "./profileReviewClipboard";

describe("profileReviewClipboard", () => {
  it("returns copied when clipboard write succeeds", async () => {
    const originalClipboard = navigator.clipboard;
    const writeText = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText
      }
    });

    try {
      await expect(copyTextToClipboard("semantic review")).resolves.toBe("copied");
      expect(writeText).toHaveBeenCalledWith("semantic review");
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
    }
  });

  it("returns unavailable when clipboard API is unavailable", async () => {
    const originalClipboard = navigator.clipboard;

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined
    });

    try {
      await expect(copyTextToClipboard("semantic review")).resolves.toBe("unavailable");
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
    }
  });

  it("returns failed when clipboard write rejects", async () => {
    const originalClipboard = navigator.clipboard;
    const writeText = vi.fn().mockRejectedValue(new Error("clipboard write failed"));

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText
      }
    });

    try {
      await expect(copyTextToClipboard("semantic review")).resolves.toBe("failed");
      expect(writeText).toHaveBeenCalledWith("semantic review");
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
    }
  });
});
