import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProfileSemanticReviewReportActions } from "./ProfileSemanticReviewReportActions";
import {
  buildProfileSemanticReviewJsonReport,
  profileSemanticReviewReportDownloadFilename
} from "./profileSemanticReviewReport";
import { createProfileReviewFixturePair } from "./testProfileReviewFixtures";

describe("ProfileSemanticReviewReportActions", () => {
  it("copies the generated semantic review text report when clipboard is available", async () => {
    const originalClipboard = navigator.clipboard;
    const writeText = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText
      }
    });

    try {
      render(<ProfileSemanticReviewReportActions review={createReviewViewModel()} />);
      fireEvent.click(screen.getByRole("button", { name: "Copy semantic review report" }));

      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith(
          expect.stringContaining("Profile Semantic Review Report (v1)")
        );
      });
      expect(await screen.findByText("Semantic review report copied.")).toBeTruthy();
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
    }
  });

  it("shows an explicit status when clipboard is unavailable", async () => {
    const originalClipboard = navigator.clipboard;

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined
    });

    try {
      render(<ProfileSemanticReviewReportActions review={createReviewViewModel()} />);
      fireEvent.click(screen.getByRole("button", { name: "Copy semantic review report" }));
      expect(
        await screen.findByText("Semantic review copy unavailable in this browser.")
      ).toBeTruthy();
      expect(
        screen.getByRole("status", {
          name: "Semantic review report status"
        })
      ).toBeTruthy();
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
    }
  });

  it("shows an explicit status when clipboard write fails", async () => {
    const originalClipboard = navigator.clipboard;
    const writeText = vi.fn().mockRejectedValue(new Error("clipboard failed"));

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText
      }
    });

    try {
      render(<ProfileSemanticReviewReportActions review={createReviewViewModel()} />);
      fireEvent.click(screen.getByRole("button", { name: "Copy semantic review report" }));
      expect(await screen.findByText("Semantic review copy failed.")).toBeTruthy();
      expect(
        screen.getByRole("status", {
          name: "Semantic review report status"
        })
      ).toBeTruthy();
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard
      });
    }
  });

  it("downloads a JSON review artifact without using neutral profile export payload", async () => {
    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    const createObjectURL = vi.fn((blob: Blob) => {
      void blob;
      return "blob:semantic-review";
    });
    const revokeObjectURL = vi.fn();
    let downloadedFilename = "";
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function onClick(this: HTMLAnchorElement) {
        downloadedFilename = this.download;
      });

    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL
    });

    try {
      const review = createReviewViewModel();
      const expectedJson = JSON.stringify(
        buildProfileSemanticReviewJsonReport(review),
        null,
        2
      );
      render(<ProfileSemanticReviewReportActions review={review} />);
      fireEvent.click(screen.getByRole("button", { name: "Download semantic review JSON" }));

      expect(createObjectURL).toHaveBeenCalledTimes(1);
      const blob = createObjectURL.mock.calls[0]?.[0];
      expect(blob).toBeDefined();
      if (blob === undefined) {
        throw new Error("expected Blob argument");
      }
      expect(blob).toBeInstanceOf(Blob);
      expect(blob.type).toBe("application/json");
      expect(blob.size).toBe(
        new Blob([expectedJson], { type: "application/json" }).size
      );
      expect(expectedJson).toContain("\"kind\": \"senscope.profile_semantic_review_report.v1\"");
      expect(expectedJson).toContain("\"reportScope\": \"full_profile\"");
      expect(expectedJson).not.toContain("\"profile_format_version\"");
      expect(anchorClick).toHaveBeenCalledTimes(1);
      expect(downloadedFilename).toBe(profileSemanticReviewReportDownloadFilename);
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:semantic-review");
      expect(await screen.findByText("Semantic review JSON downloaded.")).toBeTruthy();
      expect(
        screen.getByRole("status", {
          name: "Semantic review report status"
        })
      ).toBeTruthy();
    } finally {
      anchorClick.mockRestore();
      Object.defineProperty(URL, "createObjectURL", {
        configurable: true,
        value: originalCreateObjectUrl
      });
      Object.defineProperty(URL, "revokeObjectURL", {
        configurable: true,
        value: originalRevokeObjectUrl
      });
    }
  });

  it("shows an explicit status when semantic review JSON download fails", async () => {
    const originalCreateObjectUrl = URL.createObjectURL;

    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: () => {
        throw new Error("createObjectURL failed");
      }
    });

    try {
      render(<ProfileSemanticReviewReportActions review={createReviewViewModel()} />);
      fireEvent.click(screen.getByRole("button", { name: "Download semantic review JSON" }));
      expect(await screen.findByText("Semantic review JSON download failed.")).toBeTruthy();
      expect(
        screen.getByRole("status", {
          name: "Semantic review report status"
        })
      ).toBeTruthy();
    } finally {
      Object.defineProperty(URL, "createObjectURL", {
        configurable: true,
        value: originalCreateObjectUrl
      });
    }
  });
});

function createReviewViewModel() {
  return createProfileReviewFixturePair().review;
}
