import { describe, expect, it, vi } from "vitest";
import { downloadJsonArtifact } from "./profileReportDownload";

describe("profileReportDownload", () => {
  it("returns downloaded and revokes object URL when browser download APIs are available", () => {
    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    const createObjectURL = vi.fn((blob: Blob) => {
      void blob;
      return "blob:semantic-review";
    });
    const revokeObjectURL = vi.fn();
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL
    });

    try {
      const result = downloadJsonArtifact({
        filename: "semantic-review.json",
        value: {
          kind: "senscope.profile_semantic_review_report.v1"
        }
      });

      expect(result).toBe("downloaded");
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      const blob = createObjectURL.mock.calls[0]?.[0];
      expect(blob).toBeInstanceOf(Blob);
      if (!(blob instanceof Blob)) {
        throw new Error("expected Blob");
      }
      expect(blob.type).toBe("application/json");
      expect(anchorClick).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:semantic-review");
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

  it("returns unavailable when createObjectURL is not available", () => {
    const originalCreateObjectUrl = URL.createObjectURL;

    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: undefined
    });

    try {
      expect(
        downloadJsonArtifact({
          filename: "semantic-review.json",
          value: {
            value: "report"
          }
        })
      ).toBe("unavailable");
    } finally {
      Object.defineProperty(URL, "createObjectURL", {
        configurable: true,
        value: originalCreateObjectUrl
      });
    }
  });

  it("returns failed when object URL creation throws", () => {
    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    const revokeObjectURL = vi.fn();

    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: () => {
        throw new Error("createObjectURL failed");
      }
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL
    });

    try {
      expect(
        downloadJsonArtifact({
          filename: "semantic-review.json",
          value: {
            value: "report"
          }
        })
      ).toBe("failed");
      expect(revokeObjectURL).not.toHaveBeenCalled();
    } finally {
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
});
