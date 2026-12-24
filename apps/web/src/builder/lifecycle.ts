export const errorDetail = (error: unknown): string => error instanceof Error ? error.message : String(error);
export function downloadBuilderBytes(filename: string, input: Uint8Array, contentType = "application/json"): boolean {
  let url: string | undefined;
  try {
    const bytes = new Uint8Array(input);
    url = URL.createObjectURL(new Blob([bytes.buffer], { type: contentType }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = filename; document.body.append(anchor); anchor.click(); anchor.remove(); return true;
  } catch { return false; }
  finally { if (url) URL.revokeObjectURL(url); }
}
