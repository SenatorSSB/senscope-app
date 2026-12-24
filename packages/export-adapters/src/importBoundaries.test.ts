// @ts-nocheck
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const forbiddenImports = [
  ["tools", "dataset-compiler"],
  ["data", "source"],
  ["data", "compiled"],
  ["apps", "web"]
].map((parts) => parts.join("/"));

describe("export adapter import boundaries", () => {
  it("does not import compiler internals, source data, compiled file paths, or app code", () => {
    const sourceFiles = listSourceFiles(fileURLToPath(new URL(".", import.meta.url)));

    for (const sourceFile of sourceFiles) {
      const sourceText = readFileSync(sourceFile, "utf8");

      for (const forbiddenImport of forbiddenImports) {
        expect(sourceText, `${sourceFile} should not reference ${forbiddenImport}`).not.toContain(
          forbiddenImport
        );
      }
    }
  });
});

function listSourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const entryPath = join(directory, entry);
    const stat = statSync(entryPath);

    if (stat.isDirectory()) {
      return listSourceFiles(entryPath);
    }

    return entryPath.endsWith(".ts") ? [entryPath] : [];
  });
}
