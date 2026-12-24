// @ts-nocheck
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const forbiddenImports = [
  ["apps", "web"].join("/"),
  ["@senscope", "realization-solvers"].join("/"),
  ["@senscope", "export-adapters"].join("/"),
  ["tools", "dataset-compiler"].join("/"),
  ["data", "source"].join("/"),
  ["data", "compiled"].join("/"),
  ["@senscope", "controller-targets"].join("/"),
  `from "${["rea", "ct"].join("")}"`,
  `from "${["rea", "ct-dom"].join("")}"`,
  `from "${["vi", "te"].join("")}"`,
  `import("${["rea", "ct"].join("")}")`,
  `import("${["rea", "ct-dom"].join("")}")`,
  `import("${["vi", "te"].join("")}")`
];

describe("target generator import boundaries", () => {
  it("does not import app, realization, export, compiler, data, controller, React, or Vite boundaries", () => {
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
