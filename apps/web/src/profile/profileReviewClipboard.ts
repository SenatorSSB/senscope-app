export type CopyResult = "copied" | "unavailable" | "failed";

export async function copyTextToClipboard(text: string): Promise<CopyResult> {
  if (navigator.clipboard?.writeText === undefined) {
    return "unavailable";
  }

  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}
