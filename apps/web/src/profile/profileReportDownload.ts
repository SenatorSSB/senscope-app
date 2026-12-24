export type DownloadJsonArtifactResult = "downloaded" | "unavailable" | "failed";

export function downloadJsonArtifact(args: {
  filename: string;
  value: unknown;
}): DownloadJsonArtifactResult {
  const createObjectURL = URL.createObjectURL;
  if (typeof createObjectURL !== "function") {
    return "unavailable";
  }

  let objectUrl: string | undefined;
  try {
    const blob = new Blob([JSON.stringify(args.value, null, 2)], {
      type: "application/json"
    });
    objectUrl = createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = args.filename;
    link.click();
    return "downloaded";
  } catch {
    return "failed";
  } finally {
    if (objectUrl !== undefined) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
