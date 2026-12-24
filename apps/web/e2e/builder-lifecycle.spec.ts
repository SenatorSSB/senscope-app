import { expect, test, type Page } from "@playwright/test";
import {
  productButton,
  projectBackup,
  saveCurrent,
} from "./fixtures/profile-product-helpers";

const dbName = "senscope-glyph-builder";
const allDiagnostics = new Map<Page, string[]>();
function watch(page: Page): string[] {
  const known = allDiagnostics.get(page);
  if (known) return known;
  const errors: string[] = [];
  allDiagnostics.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("request", (request) => {
    if (
      new URL(request.url()).origin !==
      (process.env.SENSCOPE_TEST_ORIGIN ?? "http://127.0.0.1:4173")
    )
      errors.push(`external ${request.url()}`);
  });
  return errors;
}
test.beforeEach(async ({ context, page }) => {
  allDiagnostics.clear();
  watch(page);
  context.on("page", watch);
});
test.afterEach(() => {
  for (const errors of allDiagnostics.values()) expect(errors).toEqual([]);
});
async function stored(page: Page, name: string) {
  return page.evaluate(
    async ({ dbName, name }) =>
      new Promise<unknown[]>((resolve, reject) => {
        const request = indexedDB.open(dbName);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result,
            tx = db.transaction(name, "readonly"),
            rows = tx.objectStore(name).getAll();
          tx.oncomplete = () => {
            db.close();
            resolve(rows.result);
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
        };
      }),
    { dbName, name },
  );
}

async function create(page: Page, name: string) {
  await page.goto("/");
  await page
    .getByRole("button", { name: /^(New profile|Create a profile offline)$/ })
    .click();
  await page.getByLabel("Profile name", { exact: true }).fill(name);
  await productButton(page, "Create profile").click();
  await expect(
    page.getByRole("heading", { name: name + " — Overview", exact: true }),
  ).toBeVisible();
  return projectBackup(page);
}

test("a complete ABI3 backup survives a failed local index update and can be reopened", async ({
  context,
  page,
}) => {
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.put;
    let aborted = false;
    IDBObjectStore.prototype.put = function (...args) {
      const request = Reflect.apply(original, this, args);
      if (this.name === "projects" && !aborted) {
        aborted = true;
        request.addEventListener("success", () => this.transaction.abort());
      }
      return request;
    };
  });
  const before = await create(page, "Retained");
  await productButton(page, "Save locally").click();
  await expect(page.getByRole("alert").first()).toContainText(
    "Prior current is unchanged",
  );
  expect(await stored(page, "projects")).toHaveLength(0);
  expect(await stored(page, "bundles")).toHaveLength(1);
  expect(await projectBackup(page)).toBe(before);
  await page.close();
  const next = await context.newPage();
  await next.goto("/");
  await productButton(next, "Open or import a file").click();
  await next.getByText(/Previous local saves/).click();
  await next.getByRole("button", { name: /^Inspect Retained/ }).click();
  await expect(
    next.getByRole("heading", { name: /^Retained —/ }),
  ).toBeVisible();
  expect(await projectBackup(next)).toBe(before);
  await saveCurrent(next);
  expect(await stored(next, "projects")).toHaveLength(1);
});

test("typed byte substitution during publication reread aborts instead of publishing corrupt custody", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.getAll;
    let swapped = false;
    IDBObjectStore.prototype.getAll = function (...args) {
      const request = Reflect.apply(original, this, args);
      const store = this;
      if (
        !swapped &&
        this.name === "bundles" &&
        this.transaction.mode === "readwrite" &&
        this.transaction.objectStoreNames.contains("projects")
      )
        request.addEventListener("success", () => {
          const rows = request.result as Array<{ bytes: Uint8Array | unknown }>;
          if (rows[0]) {
            swapped = true;
            const raw = rows[0].bytes as Uint8Array;
            rows[0].bytes = { custody_u8: [...raw] };
            store.put(rows[0]);
          }
        });
      return request;
    };
  });
  const before = await create(page, "Guarded");
  await productButton(page, "Save locally").click();
  await expect(page.getByRole("alert").first()).toContainText(
    "Local custody changed during validation",
  );
  expect((await stored(page, "projects")).length).toBe(0);
  expect(
    await page.evaluate(
      async (name) =>
        new Promise<boolean>((resolve, reject) => {
          const request = indexedDB.open(name);
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const db = request.result,
              tx = db.transaction("bundles", "readonly"),
              rows = tx.objectStore("bundles").getAll();
            tx.oncomplete = () => {
              resolve(rows.result[0].bytes instanceof Uint8Array);
              db.close();
            };
          };
        }),
      dbName,
    ),
  ).toBe(true);
  expect(await projectBackup(page)).toBe(before);
  await saveCurrent(page);
});

test("a stale tab keeps both complete ABI3 backups and cannot replace a newer save", async ({
  context,
  page,
}) => {
  const original = await create(page, "Concurrent");
  const second = await context.newPage();
  await second.goto("/");
  await productButton(second, "Open or import a file").click();
  const draft = JSON.parse(original);
  draft.package_settings.name = "Other tab";
  await second.getByLabel("Choose file", { exact: true }).setInputFiles({
    name: "other.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(draft)),
  });
  await productButton(second, "Open inspected project").click();
  await expect(
    second.getByRole("heading", { name: /^Other tab —/ }),
  ).toBeVisible();
  await saveCurrent(page);
  const current = await stored(page, "projects");
  await productButton(second, "Save locally").click();
  await expect(second.getByText(/Another save changed/).first()).toBeVisible();
  expect(await stored(second, "projects")).toEqual(current);
  expect(await stored(second, "bundles")).toHaveLength(2);
  expect(JSON.parse(await projectBackup(second))).toEqual(draft);
  expect(await projectBackup(page)).toEqual(original);
});

test("independent concurrent ABI3 saves keep separate current revisions after any explicit retry", async ({
  context,
  page,
}) => {
  const second = await context.newPage();
  const a = await create(page, "First");
  const b = await create(second, "Second");
  await Promise.all(
    [page, second].map((tab) => productButton(tab, "Save locally").click()),
  );
  for (const tab of [page, second]) {
    const status = tab.locator(".ide-page-head [role=status]");
    await expect(
      status
        .filter({ hasText: "Saved locally" })
        .or(tab.getByRole("alert"))
        .first(),
    ).toBeVisible();
    if (await tab.getByRole("alert").count()) await saveCurrent(tab);
  }
  const rows = (await stored(page, "projects")) as {
    project_id: string;
    current_handle: string;
  }[];
  expect(rows.map((row) => row.project_id).sort()).toEqual(
    [JSON.parse(a).project_id, JSON.parse(b).project_id].sort(),
  );
  expect(new Set(rows.map((row) => row.current_handle)).size).toBe(2);
  expect(await projectBackup(page)).toBe(a);
  expect(await projectBackup(second)).toBe(b);
});

test("wrong-project current handle remains unavailable and never falls back", async ({
  context,
  page,
}) => {
  const id = JSON.parse(await create(page, "First")).project_id;
  await saveCurrent(page);
  const second = await context.newPage();
  await create(second, "Second");
  await saveCurrent(second);
  await page.evaluate(
    async ({ dbName, id }) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open(dbName);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result,
            tx = db.transaction("projects", "readwrite"),
            store = tx.objectStore("projects"),
            rows = store.getAll();
          rows.onsuccess = () => {
            const current = rows.result.find((row) => row.project_id === id),
              other = rows.result.find((row) => row.project_id !== id);
            store.put({ ...current, current_handle: other.current_handle });
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
        };
      }),
    { dbName, id },
  );
  const corrupt = await stored(page, "projects");
  await page.goto("/");
  await expect(
    page.getByText(/Current bundle is missing or belongs to another project/),
  ).toBeVisible();
  await expect(productButton(page, "Open profile")).toHaveCount(0);
  expect(await stored(page, "projects")).toEqual(corrupt);
});

test("unknown stored bundle versions remain untouched and unavailable", async ({
  page,
}) => {
  await create(page, "Preserved");
  await saveCurrent(page);
  await page.evaluate(
    async (name) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open(name);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result,
            tx = db.transaction("bundles", "readwrite"),
            store = tx.objectStore("bundles"),
            rows = store.getAll();
          rows.onsuccess = () =>
            store.put({
              ...rows.result[0],
              record_version: 2,
              future: "SYNTHETIC retain",
            });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
        };
      }),
    dbName,
  );
  const rows = await stored(page, "bundles");
  await page.goto("/");
  await expect(
    page.getByText(/unknown envelope retained untouched/),
  ).toBeVisible();
  await expect(productButton(page, "Open profile")).toHaveCount(0);
  expect(await stored(page, "bundles")).toEqual(rows);
});
