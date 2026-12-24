import { authoringDiagnostics } from "./fixtures/profile-ide-designer";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

// Independent ASCII-fixture oracle for the accepted revision identity domains.
function canonicalAscii(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalAscii).join(",")}]`;
  if (value !== null && typeof value === "object") return `{${Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([key, item]) => `${JSON.stringify(key)}:${canonicalAscii(item)}`).join(",")}}`;
  if (typeof value === "string" && /[^ -~]/.test(value)) throw new Error("Oracle fixture must remain ASCII");
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw new Error("Oracle fixture cannot contain undefined");
  return encoded;
}
const independentDigest = (domain: string, value: unknown) => createHash("sha256").update(domain + String.fromCharCode(0) + canonicalAscii(value), "utf8").digest("hex");

const dbName = "senscope-glyph-builder";
const viewports = [{ width: 1280, height: 720 }, { width: 1440, height: 900 }, { width: 390, height: 844 }];
const authored = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [String(i + 1), { raw_x: 13 + i * 19, raw_y: 31 + i * 11 }]));
const capturedDiagnostics = new WeakMap<Page, string[]>();
function diagnostics(page: Page) {
  const existing = capturedDiagnostics.get(page);
  if (existing) return existing;
  const errors: string[] = [];
  capturedDiagnostics.set(page, errors);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => { if (e.type() === "error") errors.push(e.text()); });
  page.on("request", (r) => { if (new URL(r.url()).origin !== (process.env.SENSCOPE_TEST_ORIGIN ?? "http://127.0.0.1:4173")) errors.push(`external request ${r.url()}`); });
  return errors;
}
test.beforeEach(async ({ context, page }) => {
  diagnostics(page);
  context.on("page", diagnostics);
});
test.afterEach(async ({ context }) => {
  for (const page of context.pages()) expect(capturedDiagnostics.get(page) ?? [], "unexpected console/page/network evidence").toEqual([]);
});

async function openDesigner(page: Page) {
  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();
  await page.locator('details[aria-label="Manual profile editor"] > summary').click();
  await expect(page.getByRole("button", { name: "Create new reusable lineage" })).toBeEnabled();
}
async function importIntent(page: Page, options: { label?: string; partial?: boolean; notes?: string[]; id?: string } = { notes: [] }) {
  const modifier = { modifier_id: options.id ?? "synthetic-reused-profile-id", label: options.label ?? "SYNTHETIC QA A2", symmetry_mode: "MIRROR_HORIZONTAL", outputs_by_direction: options.partial ? { "5": { raw_x: 137, raw_y: 119 } } : authored, ...(options.notes === undefined ? {} : { notes: options.notes }) };
  await page.getByLabel("Import profile JSON").fill(JSON.stringify({ profile_format_version: 1, profile_id: "SYNTHETIC-QA-A2", controller_family: "rectangle", dataset_id: "ssbu-13.0.1-gc-left-stick", modifiers: [modifier] }));
  await page.getByRole("button", { name: "Import JSON", exact: true }).click();
  await page.getByRole("group", { name: "Confirm profile import" }).getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByLabel("Active modifier name")).toHaveValue(modifier.label);
  return modifier;
}
async function revision(region: Locator) {
  const disclosure = region.locator("details");
  if (await disclosure.getAttribute("open") === null) await disclosure.locator("summary").click();
  return JSON.parse(await region.getByRole("textbox").inputValue());
}
async function capture(page: Page) {
  const button = page.getByRole("button", { name: "Create new reusable lineage" });
  await button.click();
  await expect(page.getByText(/Stored immutable revision captured from/)).toBeVisible();
  await expect(button).toBeEnabled();
  return revision(page.getByRole("region", { name: "Inspected immutable revision" }));
}
async function storedRows(page: Page) {
  return page.evaluate(async (name) => new Promise<unknown[]>((resolve, reject) => {
    const request = indexedDB.open(name);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("revisions", "readonly");
      const rows = tx.objectStore("revisions").getAll();
      tx.oncomplete = () => { db.close(); resolve(rows.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }), dbName);
}
async function contained(page: Page) {
  expect(await page.evaluate(() => ({ width: document.documentElement.scrollWidth, viewport: innerWidth }))).toEqual(expect.objectContaining({ width: expect.any(Number), viewport: expect.any(Number) }));
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

for (const viewport of viewports) {
  test(`explicit immutable Designer revisions ${viewport.width}x${viewport.height}`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    const errors = diagnostics(page);
    await openDesigner(page);
    const input = await importIntent(page);
    await expect(page.getByRole("button", { name: "Publish immutable revision" })).toBeDisabled();
    await page.getByRole("button", { name: "Create new reusable lineage" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText(/Stored immutable revision captured from/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Create new reusable lineage" })).toBeEnabled();
    const inspected = page.getByRole("region", { name: "Inspected immutable revision" });
    const first = await revision(inspected);
    expect(first.content).toEqual({ content_version: 1, label: input.label, outputs_by_direction: authored, symmetry_mode: "MIRROR_HORIZONTAL", notes: [] });
    expect(first.content_sha256).toBe(independentDigest("Senscope.ModifierRevision.v1", { content_version: 1, label: input.label, outputs_by_direction: authored, symmetry_mode: "MIRROR_HORIZONTAL", notes: [] }));
    expect(first.raw_projection_sha256).toBe(independentDigest("Senscope.ModifierRawProjection.v1", { projection_version: 1, outputs_by_direction: authored }));
    expect(first.lineage_id).not.toBe(input.modifier_id);
    await expect(page.getByLabel("Existing reusable lineage")).toHaveValue("");
    await expect(page.getByLabel("Predecessor reusable revision")).toHaveValue("");
    await page.getByRole("heading", { name: "Reusable modifier revisions", exact: true }).scrollIntoViewIfNeeded();
    await contained(page);
    await page.screenshot({ path: info.outputPath("revision-controls.png") });
    await inspected.getByRole("heading").scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath("revision-identity.png") });
    await page.getByLabel("Active modifier name").fill("SYNTHETIC label-only update");
    await page.getByRole("button", { name: "Rename active" }).click();
    await page.getByLabel("Existing reusable lineage").selectOption(first.lineage_id);
    await expect(page.getByRole("button", { name: "Publish immutable revision" })).toBeDisabled();
    await page.getByLabel("Predecessor reusable revision").selectOption(first.revision_id);
    await page.getByRole("button", { name: "Publish immutable revision" }).click();
    await expect(page.getByText(/Stored immutable revision captured from SYNTHETIC label-only/)).toBeVisible();
    const second = await revision(inspected);
    expect(second.lineage_id).toBe(first.lineage_id);
    expect(second.predecessor_revision_id).toBe(first.revision_id);
    expect(second.content_sha256).not.toBe(first.content_sha256);
    expect(second.raw_projection_sha256).toBe(first.raw_projection_sha256);
    await page.getByLabel("Inspect locally known revision").selectOption(JSON.stringify([first.lineage_id, first.revision_id]));
    expect(await revision(inspected)).toEqual(first);
    await expect(inspected).toContainText("UPDATE_AVAILABLE");
    await page.getByRole("button", { name: /5 Neutral .*raw coordinate slot/ }).click();
    await page.getByLabel("Manual raw X", { exact: true }).fill("139");
    await page.getByLabel("Manual raw Y", { exact: true }).fill("117");
    await page.getByRole("button", { name: "Apply raw coordinate" }).click();
    await page.getByLabel("Predecessor reusable revision").selectOption(second.revision_id);
    await page.getByRole("button", { name: "Publish immutable revision" }).click();
    await expect(page.getByRole("button", { name: "Create new reusable lineage" })).toBeEnabled();
    const third = await revision(inspected);
    expect(third.raw_projection_sha256).not.toBe(second.raw_projection_sha256);
    expect(third.content.outputs_by_direction).toEqual({ ...authored, "5": { raw_x: 139, raw_y: 117 } });
    await page.getByRole("button", { name: "Pro", exact: true }).click();
    await page.getByRole("button", { name: "Simplified", exact: true }).click();
    await page.locator('details[aria-label="Manual profile editor"] > summary').click();
    expect(await revision(inspected)).toEqual(third);
    await page.reload();
    await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();
    await page.locator('details[aria-label="Manual profile editor"] > summary').click();
    await expect(page.getByLabel("Inspect locally known revision")).toContainText(first.revision_id);
    await page.getByLabel("Inspect locally known revision").selectOption(JSON.stringify([first.lineage_id, first.revision_id]));
    expect(await revision(page.getByRole("region", { name: "Inspected immutable revision" }))).toEqual(first);
    await importIntent(page, { label: "SYNTHETIC incomplete", partial: true });
    const incomplete = await capture(page);
    expect(incomplete.lineage_id).not.toBe(first.lineage_id);
    expect(incomplete.content.outputs_by_direction).toEqual({ "5": { raw_x: 137, raw_y: 119 } });
    expect(incomplete.content).not.toHaveProperty("notes");
    expect(incomplete.content_sha256).toBe(independentDigest("Senscope.ModifierRevision.v1", { content_version: 1, label: "SYNTHETIC incomplete", symmetry_mode: "MIRROR_HORIZONTAL", outputs_by_direction: { "5": { raw_x: 137, raw_y: 119 } } }));
    await expect(inspected).toContainText("Incomplete; missing directions 1, 2, 3, 4, 6, 7, 8, 9");
    await inspected.getByRole("heading").scrollIntoViewIfNeeded();
    await contained(page);
    await page.screenshot({ path: info.outputPath("revision-incomplete.png") });
    expect((await storedRows(page)).length).toBe(4);
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download neutral Profile JSON" }).click();
    const neutral = JSON.parse(await readFile((await (await download).path())!, "utf8"));
    expect(neutral.modifiers[0]).toEqual({ modifier_id: input.modifier_id, label: "SYNTHETIC incomplete", symmetry_mode: "MIRROR_HORIZONTAL", outputs_by_direction: { "5": { raw_x: 137, raw_y: 119 } } });
    expect(JSON.stringify(neutral)).not.toContain("revision_id");
    expect(errors).toEqual([]);
  });

  test(`unavailable custody retains exportable revision ${viewport.width}x${viewport.height}`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    const errors = diagnostics(page);
    await page.addInitScript(() => Object.defineProperty(window, "indexedDB", { configurable: true, get() { throw new DOMException("SYNTHETIC unavailable custody", "SecurityError"); } }));
    await openDesigner(page);
    await importIntent(page, { label: "SYNTHETIC storage failure", partial: true });
    await expect(page.getByText("Known revision history is unavailable.")).toBeVisible();
    await page.getByRole("button", { name: "Create new reusable lineage" }).click();
    await expect(page.getByRole("alert")).toContainText("Revision was not stored");
    const pending = page.getByRole("region", { name: "Unstored revision" });
    const candidate = await revision(pending);
    expect(candidate.content.outputs_by_direction).toEqual({ "5": { raw_x: 137, raw_y: 119 } });
    await page.getByRole("button", { name: "Pro", exact: true }).click();
    expect(await revision(pending)).toEqual(candidate);
    await page.getByRole("button", { name: "Simplified", exact: true }).click();
    expect(await revision(pending)).toEqual(candidate);
    await pending.getByRole("heading").scrollIntoViewIfNeeded();
    await contained(page);
    await page.screenshot({ path: info.outputPath("revision-storage-failure.png") });
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download unstored revision" }).click();
    const exported = JSON.parse(await readFile((await (await download).path())!, "utf8"));
    expect(exported).toEqual(candidate);
    await page.getByRole("button", { name: "Retry same revision" }).click();
    await expect(page.getByRole("alert")).toContainText("Revision was not stored");
    expect(await revision(pending)).toEqual(candidate);
    expect(errors).toEqual([]);
  });
}

test("transaction abort after request success retains prior custody and retries the exact candidate", async ({ page }) => {
  await page.addInitScript(() => {
    let adds = 0;
    const original = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (...args) {
      const request = Reflect.apply(original, this, args);
      if (this.name === "revisions" && ++adds === 2) request.addEventListener("success", () => this.transaction.abort());
      return request;
    };
  });
  await openDesigner(page);
  const first = await capture(page);
  await page.getByRole("button", { name: "Create new reusable lineage" }).click();
  await expect(page.getByRole("alert")).toContainText("Revision was not stored");
  const pending = page.getByRole("region", { name: "Unstored revision" });
  const candidate = await revision(pending);
  expect(await revision(page.getByRole("region", { name: "Inspected immutable revision" }))).toEqual(first);
  expect((await storedRows(page)).length).toBe(1);
  await page.getByRole("button", { name: "Retry same revision" }).click();
  await expect(page.getByRole("button", { name: "Create new reusable lineage" })).toBeEnabled();
  expect(await revision(page.getByRole("region", { name: "Inspected immutable revision" }))).toEqual(candidate);
  expect((await storedRows(page)).length).toBe(2);
});

for (const viewport of viewports) {
test(`delayed hashing preserves captured source ${viewport.width}x${viewport.height}`, async ({ page }, info) => {
  await page.setViewportSize(viewport);
  await page.addInitScript(() => {
    const original = crypto.subtle.digest.bind(crypto.subtle);
    crypto.subtle.digest = async (...args) => { await new Promise((resolve) => setTimeout(resolve, 300)); return original(...args); };
  });
  await openDesigner(page);
  await page.getByLabel("Active modifier name").fill("SYNTHETIC frozen source");
  await page.getByRole("button", { name: "Rename active" }).click();
  await page.getByRole("button", { name: "Create new reusable lineage" }).click();
  await expect(page.getByRole("region", { name: "Unstored revision" })).toBeVisible();
  await page.getByRole("region", { name: "Unstored revision" }).getByRole("heading", { name: "Capture held in memory" }).scrollIntoViewIfNeeded();
  await contained(page);
  await page.screenshot({ path: info.outputPath("revision-publishing.png") });
  await page.getByRole("button", { name: "Pro", exact: true }).click();
  await page.getByRole("button", { name: "Add modifier", exact: true }).click();
  await page.getByRole("button", { name: "Simplified", exact: true }).click();
  await page.locator('details[aria-label="Manual profile editor"] > summary').click();
  await expect(page.getByLabel("Active modifier name")).toHaveValue("Modifier 2");
  await expect(page.getByLabel("Existing reusable lineage")).toBeDisabled();
  await expect(page.getByText(/Stored immutable revision captured from SYNTHETIC frozen source/)).toBeVisible();
  expect((await revision(page.getByRole("region", { name: "Inspected immutable revision" }))).content.label).toBe("SYNTHETIC frozen source");
  await expect(page.getByLabel("Active modifier name")).toHaveValue("Modifier 2");
});

}

for (const sameIdentity of [false, true]) {
  test(`two tabs fail closed on ${sameIdentity ? "conflicting identity" : "benign concurrent insertion"}`, async ({ context, page }) => {
    await context.addInitScript((same) => {
      if (!crypto.subtle) return; // about:blank has no secure-context digest API.
      let hashes = 0;
      const digest = crypto.subtle.digest.bind(crypto.subtle);
      crypto.subtle.digest = async (...args) => { if (++hashes === 5) await new Promise((resolve) => setTimeout(resolve, 700)); return digest(...args); };
      if (same) { let ids = 0; crypto.randomUUID = () => (++ids % 2 ? "SYNTHETIC-L" : "SYNTHETIC-R") as `${string}-${string}-${string}-${string}-${string}`; }
    }, sameIdentity);
    const other = await context.newPage();
    await openDesigner(page);
    await openDesigner(other);
    if (sameIdentity) { await other.getByLabel("Active modifier name").fill("SYNTHETIC competing content"); await other.getByRole("button", { name: "Rename active" }).click(); }
    await Promise.all([page.getByRole("button", { name: "Create new reusable lineage" }).click(), other.getByRole("button", { name: "Create new reusable lineage" }).click()]);
    await expect.poll(async () => await page.getByRole("alert").count() + await other.getByRole("alert").count()).toBe(1);
    const rejected = await page.getByRole("alert").count() ? page : other;
    await expect(rejected.getByRole("alert")).toContainText("REGISTRY_CHANGED");
    const candidate = await revision(rejected.getByRole("region", { name: "Unstored revision" }));
    const before = await storedRows(page);
    expect(before).toHaveLength(1);
    await rejected.getByRole("button", { name: "Retry same revision" }).click();
    if (sameIdentity) {
      await expect(rejected.getByRole("alert")).toContainText("same lineage/revision identity conflicts");
      expect(await storedRows(page)).toEqual(before);
      expect(await revision(rejected.getByRole("region", { name: "Unstored revision" }))).toEqual(candidate);
    } else {
      await expect(rejected.getByRole("button", { name: "Create new reusable lineage" })).toBeEnabled();
      expect(await revision(rejected.getByRole("region", { name: "Inspected immutable revision" }))).toEqual(candidate);
      expect(await storedRows(page)).toHaveLength(2);
    }
  });
}

test("identical readmission retains original custody and origin metadata", async ({ page }) => {
  await page.addInitScript(() => { let id = 0; crypto.randomUUID = () => (++id % 2 ? "SYNTHETIC-same-L" : "SYNTHETIC-same-R") as `${string}-${string}-${string}-${string}-${string}`; });
  await openDesigner(page);
  await importIntent(page, { label: "SYNTHETIC identical", partial: true, id: "synthetic-origin-A" });
  const first = await capture(page);
  const before = await storedRows(page);
  await importIntent(page, { label: "SYNTHETIC identical", partial: true, id: "synthetic-origin-B" });
  expect(await capture(page)).toEqual(first);
  expect(await storedRows(page)).toEqual(before);
  expect(before).toMatchObject([{ origin: { profile_modifier_id: "synthetic-origin-A" } }]);
  await expect(page.getByRole("region", { name: "Inspected immutable revision" })).toContainText("synthetic-origin-A");
});

test("new identity cannot invalidate an existing unresolved predecessor", async ({ page }) => {
  await page.addInitScript(() => {
    const sequence = ["SYNTHETIC-first-L", "SYNTHETIC-first-R", "SYNTHETIC-other-L", "SYNTHETIC-future-R"];
    let id = 0;
    crypto.randomUUID = () => sequence[id++]! as `${string}-${string}-${string}-${string}-${string}`;
  });
  await openDesigner(page);
  const first = await capture(page);
  await page.evaluate(async (name) => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open(name);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result; const tx = db.transaction("revisions", "readwrite"); const store = tx.objectStore("revisions"); const rows = store.getAll();
      rows.onsuccess = () => { const orphan = rows.result[0]; orphan.revision.lineage_id = "SYNTHETIC-orphan-L"; orphan.revision.revision_id = "SYNTHETIC-orphan-X"; orphan.revision.predecessor_revision_id = "SYNTHETIC-future-R"; store.add(orphan); };
      tx.oncomplete = () => { db.close(); resolve(); }; tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }), dbName);
  const before = await storedRows(page);
  await page.getByRole("button", { name: "Create new reusable lineage" }).click();
  await expect(page.getByRole("alert")).toContainText("predecessor belongs to a different lineage");
  expect(await storedRows(page)).toEqual(before);
  expect(await revision(page.getByRole("region", { name: "Inspected immutable revision" }))).toEqual(first);
  expect((await revision(page.getByRole("region", { name: "Unstored revision" }))).revision_id).toBe("SYNTHETIC-future-R");
});

for (const corruption of ["envelope", "revision-root", "version", "digest"]) {
  test(`untrusted ${corruption} remains untouched with prior UI and pending export`, async ({ page }) => {
    await openDesigner(page);
    const first = await capture(page);
    await page.evaluate(async ({ name, corruption }) => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open(name);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result; const tx = db.transaction("revisions", "readwrite"); const store = tx.objectStore("revisions"); const rows = store.getAll();
        rows.onsuccess = () => {
          const row = rows.result[0];
          if (corruption === "envelope") row.future_envelope = { preserve: "SYNTHETIC future payload" };
          if (corruption === "revision-root") row.revision.future_revision = { preserve: "SYNTHETIC future payload" };
          if (corruption === "version") row.record_version = 2;
          if (corruption === "digest") row.revision.content_sha256 = "0".repeat(64);
          store.put(row);
        };
        tx.oncomplete = () => { db.close(); resolve(); }; tx.onabort = () => { db.close(); reject(tx.error); };
      };
    }), { name: dbName, corruption });
    const original = await storedRows(page);
    await page.getByRole("button", { name: "Refresh local revisions" }).click();
    await expect(page.getByText(/Local revision registry unavailable:/)).toBeVisible();
    await expect(page.getByRole("region", { name: "Inspected immutable revision" })).toContainText("UNKNOWN (registry correspondence unavailable)");
    expect(await revision(page.getByRole("region", { name: "Inspected immutable revision" }))).toEqual(first);
    await page.getByRole("button", { name: "Create new reusable lineage" }).click();
    await expect(page.getByRole("alert")).toContainText("Revision was not stored");
    await expect(page.getByRole("button", { name: "Download unstored revision" })).toBeVisible();
    expect(await storedRows(page)).toEqual(original);
  });
}

test("read failure retains the previously accepted registry and revision", async ({ page }) => {
  await page.addInitScript(() => {
    let reads = 0; const original = IDBObjectStore.prototype.getAll;
    IDBObjectStore.prototype.getAll = function (...args) {
      if (this.name === "revisions" && ++reads === 4) throw new DOMException("SYNTHETIC read failure", "UnknownError");
      return Reflect.apply(original, this, args);
    };
  });
  await openDesigner(page);
  const first = await capture(page);
  await page.getByRole("button", { name: "Refresh local revisions" }).click();
  await expect(page.getByText(/Local revision registry unavailable:/)).toContainText("SYNTHETIC read failure");
  expect(await revision(page.getByRole("region", { name: "Inspected immutable revision" }))).toEqual(first);
  expect(await storedRows(page)).toHaveLength(1);
  await expect(page.getByRole("region", { name: "Inspected immutable revision" })).toContainText("UNKNOWN (registry correspondence unavailable)");
  await page.getByRole("button", { name: "Refresh local revisions" }).click();
  await expect(page.getByRole("region", { name: "Inspected immutable revision" })).toContainText("UP_TO_DATE");
});

for (const version of [1, 2]) {
  test(`unknown database ${version === 1 ? "schema" : "version"} is preserved without migration`, async ({ page }) => {
    await page.route("**/__synthetic_a2_setup", (route) => route.fulfill({ contentType: "text/html", body: "<title>SYNTHETIC A2 storage setup</title>" }));
    await page.goto("/__synthetic_a2_setup");
    await page.evaluate(async ({ name, version }) => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open(name, version);
      open.onupgradeneeded = () => { open.result.createObjectStore("future-custody"); };
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result; const tx = db.transaction("future-custody", "readwrite"); tx.objectStore("future-custody").add({ raw: [1, 2, 3], unknown: "SYNTHETIC untouched future data" }, "retained");
        tx.oncomplete = () => { db.close(); resolve(); }; tx.onabort = () => { db.close(); reject(tx.error); };
      };
    }), { name: dbName, version });
    await openDesigner(page);
    await expect(page.getByText("Known revision history is unavailable.")).toBeVisible();
    await page.getByRole("button", { name: "Create new reusable lineage" }).click();
    await expect(page.getByRole("alert")).toContainText("Revision was not stored");
    const retained = await page.evaluate(async (name) => new Promise((resolve, reject) => {
      const open = indexedDB.open(name);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => { const db = open.result; const tx = db.transaction("future-custody", "readonly"); const row = tx.objectStore("future-custody").get("retained"); tx.oncomplete = () => { const result = { version: db.version, stores: [...db.objectStoreNames], raw: row.result }; db.close(); resolve(result); }; };
    }), dbName);
    expect(retained).toEqual({ version, stores: ["future-custody"], raw: { raw: [1, 2, 3], unknown: "SYNTHETIC untouched future data" } });
  });
}

test("blocked opening aborts late upgrade without publishing custody", async ({ page }) => {
  await page.addInitScript(() => {
    const original = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (...args) {
      const request = Reflect.apply(original, this, args);
      queueMicrotask(() => request.dispatchEvent(new Event("blocked")));
      return request;
    };
  });
  await openDesigner(page);
  await expect(page.getByText(/Local revision registry unavailable:/)).toContainText("STORAGE_BLOCKED");
  await page.getByRole("button", { name: "Create new reusable lineage" }).click();
  await expect(page.getByRole("alert")).toContainText("Revision was not stored");
  await expect(page.getByRole("button", { name: "Download unstored revision" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => indexedDB.databases())).toEqual([]);
});

test("Profile modifier deletion and ID reuse never retarget an immutable lineage", async ({ page }) => {
  await openDesigner(page);
  const first = await capture(page);
  await page.getByRole("button", { name: "Add modifier", exact: true }).click();
  await page.getByRole("button", { name: /Modifier 1 modifier-1 0\/9 assigned/ }).click();
  await page.getByRole("button", { name: "Delete active", exact: true }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await page.getByRole("button", { name: "Add modifier", exact: true }).click();
  const reused = await capture(page);
  expect(reused.lineage_id).not.toBe(first.lineage_id);
  const rows = await storedRows(page) as Array<{ revision: { lineage_id: string }; origin: { profile_modifier_id: string } }>;
  expect(rows).toHaveLength(2);
  expect(rows.map((row) => row.origin.profile_modifier_id)).toEqual(["modifier-1", "modifier-1"]);
  await page.getByLabel("Inspect locally known revision").selectOption(JSON.stringify([first.lineage_id, first.revision_id]));
  expect(await revision(page.getByRole("region", { name: "Inspected immutable revision" }))).toEqual(first);
});
