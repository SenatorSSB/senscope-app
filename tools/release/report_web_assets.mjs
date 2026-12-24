import { createGzip } from "node:zlib";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function gzipBytes(bytes) {
  return new Promise((resolve, reject) => {
    const compressor = createGzip({ level: 9, mtime: 0 });
    const chunks = [];
    compressor.on("data", (chunk) => chunks.push(chunk));
    compressor.on("end", () => resolve(Buffer.concat(chunks)));
    compressor.on("error", reject);
    compressor.end(bytes);
  });
}

export async function regularFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await regularFiles(entryPath)));
    } else if (entry.isFile()) {
      files.push(entryPath);
    }
  }
  return files;
}

export async function buildReport({ buildRoot, reportRoot = process.cwd() }) {
  const files = [];
  for (const filePath of await regularFiles(buildRoot)) {
    const bytes = await readFile(filePath);
    const compressed = await gzipBytes(bytes);
    files.push({
      path: path.relative(reportRoot, filePath).split(path.sep).join("/"),
      raw_bytes: bytes.byteLength,
      gzip_9_bytes: compressed.byteLength
    });
  }

  files.sort((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0));
  const totals = files.reduce(
    (summary, file) => ({
      file_count: summary.file_count + 1,
      raw_bytes: summary.raw_bytes + file.raw_bytes,
      gzip_9_bytes: summary.gzip_9_bytes + file.gzip_9_bytes
    }),
    { file_count: 0, raw_bytes: 0, gzip_9_bytes: 0 }
  );

  return {
    schema_version: 1,
    build_root: "apps/web/dist",
    files,
    totals
  };
}

export function formatReport(report) {
  return `${JSON.stringify(report, null, 2)}\n`;
}

async function main() {
  const report = await buildReport({
    buildRoot: path.resolve("apps/web/dist"),
    reportRoot: process.cwd()
  });
  process.stdout.write(formatReport(report));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
