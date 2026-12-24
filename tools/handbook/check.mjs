// The same check works in a working tree, a shallow checkout and a source archive.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { strict as assert } from "node:assert";

const root = fileURLToPath(new URL("../../", import.meta.url));
const book = root + "docs/handbook/";
const read = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
const contents = read(book + "README.md");
const chapters = readdirSync(book)
  .filter((name) => /^\d\d-[\w-]+\.md$/.test(name))
  .sort();
const images = new Set(readdirSync(book + "images").filter((name) => name.endsWith(".png")));
const used = new Set();
assert(chapters.length > 0 && images.size > 0, "Handbook chapters or illustrations missing");
for (const [i, file] of chapters.entries()) {
  const text = read(book + file).trim();
  assert(file.startsWith(String(i + 1).padStart(2, "0") + "-"), "Check chapter order at " + file);
  assert(contents.includes("](" + file + ")"), "Link from the handbook contents to " + file);
  assert(/^# [^\n]+\n\n[^\n]+\n\n## /.test(text), "Expected title, introduction and sections in " + file);
  for (const block of text.split(/\n\s*\n/)) {
    if (block.startsWith("![")) {
      const match = /^!\[([^\]]+)\]\(images\/([\w-]+\.png)\)$/.exec(block);
      assert(match && images.has(match[2]), "Check figure and caption in " + file + " " + block);
      used.add(match[2]);
    }
    if (block.startsWith("|")) {
      const rows = block.split("\n");
      assert(
        rows.length >= 3 &&
          rows.every(
            (row) =>
              row.startsWith("|") && row.endsWith("|") && row.split("|").length === rows[0].split("|").length,
          ),
        "Check table in " + file + " " + block,
      );
    }
    for (const [, target] of block.matchAll(/(?<!!)\[[^\]]+\]\(([^)]+)\)/g)) {
      assert(chapters.includes(target), "Unknown chapter link in " + file + " " + target);
    }
  }
}
for (const image of images) assert(used.has(image), "Unused handbook picture " + image);
console.log(chapters.length + " chapters and " + used.size + " illustrations checked.");

// Flag changes to the UI and its runtime dependencies. A person still needs to
// decide what changed for the player, including when no text needs changing.
function fingerprint(directory) {
  const hash = createHash("sha256");
  const files = readdirSync(root + directory, { recursive: true })
    .map((name) => name.replaceAll("\\", "/"))
    .filter(
      (name) =>
        /\.(?:[mc]?[jt]sx?|css|json)$/.test(name) &&
        !/(^|\/)(?:__tests__|test|tests|test-fixtures)\/|\.(test|spec|fixtures)\./.test(name),
    )
    .sort();
  for (const name of files)
    hash
      .update(name)
      .update("\0")
      .update(read(root + directory + "/" + name))
      .update("\0");
  return hash.digest("hex");
}
const sources = [
  "apps/web/src",
  ...readdirSync(root + "packages")
    .map((name) => "packages/" + name + "/src")
    .filter((path) => existsSync(root + path)),
];
const current = Object.fromEntries(sources.map((path) => [path, fingerprint(path)]));
const record = book + "review.json";
const previous = existsSync(record) ? JSON.parse(read(record)) : {};
const changed = Object.keys({ ...previous.sources, ...current }).filter(
  (key) => previous.sources?.[key] !== current[key],
);
if (process.argv[2] === "--review") {
  const note = process.argv.slice(3).join(" ").trim();
  assert(note, "Describe the user journeys checked and any guidance updated or confirmed.");
  writeFileSync(record, JSON.stringify({ note, sources: current }, null, 2) + "\n");
  console.log("Recorded handbook review. Include docs/handbook/review.json with this change.");
} else if (changed.length) {
  console.error(
    "Handbook review needed for " +
      changed.join(", ") +
      '. Check affected journeys and screenshots, then record your findings with npm run handbook:review -- "your review note". See docs/handbook/MAINTENANCE.md.',
  );
  process.exitCode = 1;
} else {
  console.log("Handbook review matches current app sources.");
}
