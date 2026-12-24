import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createGzip } from "node:zlib";
import { mkdir, mkdtemp, utimes, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  buildReport,
  formatReport,
  gzipBytes,
  regularFiles
} from "./report_web_assets.mjs";

const execFileAsync = promisify(execFile);

async function fixtureTree() {
  const directory = await mkdtemp(path.join(os.tmpdir(), "senscope-report-"));
  await mkdir(path.join(directory, "nested", "deeper"), { recursive: true });
  await writeFile(path.join(directory, "z.txt"), "zeta\n");
  await writeFile(path.join(directory, "nested", "a.txt"), "alpha");
  await writeFile(path.join(directory, "nested", "deeper", "m.bin"), Buffer.from([0, 1, 2, 255]));
  return directory;
}

function independentGzip(bytes) {
  return new Promise((resolve, reject) => {
    const gzip = createGzip({ level: 9, mtime: 0 });
    const chunks = [];
    gzip.on("data", (chunk) => chunks.push(chunk));
    gzip.on("end", () => resolve(Buffer.concat(chunks)));
    gzip.on("error", reject);
    gzip.end(bytes);
  });
}

test("discovers only regular files recursively", async () => {
  const root = await fixtureTree();
  const files = await regularFiles(root);
  assert.equal(files.length, 3);
  assert.deepEqual(files.map((file) => path.relative(root, file).split(path.sep).join("/")).sort(), [
    "nested/a.txt",
    "nested/deeper/m.bin",
    "z.txt"
  ]);
});

test("reports exact bytes, totals, and lexical slash paths", async () => {
  const root = await fixtureTree();
  const reportRoot = path.dirname(root);
  const report = await buildReport({ buildRoot: root, reportRoot });
  const rootPrefix = `${path.basename(root)}/`;
  const expected = [];
  for (const [relative, bytes] of [
    ["nested/a.txt", Buffer.from("alpha")],
    ["nested/deeper/m.bin", Buffer.from([0, 1, 2, 255])],
    ["z.txt", Buffer.from("zeta\n")]
  ]) {
    expected.push({
      path: `${rootPrefix}${relative}`,
      raw_bytes: bytes.byteLength,
      gzip_9_bytes: (await independentGzip(bytes)).byteLength
    });
  }
  assert.deepEqual(report.files, expected);
  assert.deepEqual(report.totals, {
    file_count: 3,
    raw_bytes: expected.reduce((sum, file) => sum + file.raw_bytes, 0),
    gzip_9_bytes: expected.reduce((sum, file) => sum + file.gzip_9_bytes, 0)
  });
  assert.equal(report.schema_version, 1);
  assert.equal(report.build_root, "apps/web/dist");
});

test("gzip helper matches level 9 with zero mtime", async () => {
  const bytes = Buffer.from("repeatable fixture");
  assert.deepEqual(await gzipBytes(bytes), await independentGzip(bytes));
});

test("formatted output is stable when source mtimes change", async () => {
  const root = await fixtureTree();
  const first = formatReport(await buildReport({ buildRoot: root, reportRoot: root }));
  const timestamp = new Date("2020-01-01T00:00:00Z");
  await utimes(path.join(root, "nested", "a.txt"), timestamp, timestamp);
  await utimes(path.join(root, "z.txt"), timestamp, timestamp);
  const second = formatReport(await buildReport({ buildRoot: root, reportRoot: root }));
  assert.equal(second, first);
  assert.equal(second.endsWith("\n"), true);
});

test("preserves field order and two-space formatting", async () => {
  const root = await fixtureTree();
  const output = formatReport(await buildReport({ buildRoot: root, reportRoot: root }));
  assert.equal(output.startsWith('{\n  "schema_version": 1,\n  "build_root": "apps/web/dist",\n'), true);
  assert.equal(output.includes("\n      \"path\": \"nested/a.txt\""), true);
  assert.equal(output.indexOf('"path"') < output.indexOf('"raw_bytes"'), true);
  assert.equal(output.indexOf('"raw_bytes"') < output.indexOf('"gzip_9_bytes"'), true);
  assert.equal(output.indexOf('"files"') < output.indexOf('"totals"'), true);
  assert.equal(output.indexOf('"file_count"') < output.indexOf('"raw_bytes"', output.indexOf('"totals"')), true);
  assert.equal(output.indexOf('"raw_bytes"', output.indexOf('"totals"')) < output.indexOf('"gzip_9_bytes"', output.indexOf('"totals"')), true);
  assert.equal(output.endsWith("\n"), true);
});

test("missing build root fails with ENOENT before producing a report", async () => {
  const cwd = await mkdtemp(path.join(os.tmpdir(), "senscope-missing-cwd-"));
  const missing = path.join(cwd, "dist");
  await assert.rejects(
    buildReport({ buildRoot: missing, reportRoot: os.tmpdir() }),
    (error) => error.code === "ENOENT"
  );
  await assert.rejects(
    execFileAsync(process.execPath, [path.resolve("tools/release/report_web_assets.mjs")], {
      cwd,
      encoding: "utf8"
    }),
    (error) => error.code === 1 && error.stdout === "" && error.stderr.includes("ENOENT")
  );
});
