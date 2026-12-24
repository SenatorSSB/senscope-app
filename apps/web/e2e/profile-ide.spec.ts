import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { solveAndApplyModifierCoordinate } from "./fixtures/profile-ide-designer";

async function create(page: Page, name: string) {
  await page.getByRole("button", { name: /^(New profile|Create a profile offline)$/ }).click();
  await page.getByLabel("Start with button assignments").uncheck();
  await page
    .getByRole("textbox", { name: "Profile name", exact: true })
    .fill(name);
  await page
    .getByRole("button", { name: "Create profile", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: name + " — Overview", exact: true }),
  ).toBeVisible();
}
async function save(page: Page) {
  await page.getByRole("button", { name: "Save locally", exact: true }).click();
  await expect(page.locator(".ide-page-head [role=status]")).toHaveText(
    "Saved locally",
  );
}
async function capture(page: Page, info: TestInfo, name: string) {
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
  ] as const) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const file = name + "-" + width + "x" + height + ".png",
      path = info.outputPath(file);
    await page.screenshot({ path, animations: "disabled" });
    await info.attach(file, { path, contentType: "image/png" });
  }
}

test("New profile and explicit local save", async ({ page }, info) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Create your first profile" }),
  ).toBeVisible();
  await capture(page, info, "A01-empty");
  await create(page, "Falcon");
  await expect(
    page.getByText("Unsaved edits", { exact: true }).first(),
  ).toBeVisible();
  await save(page);
  await capture(page, info, "A02-overview");
  await page.getByRole("link", { name: "My Profiles", exact: true }).click();
  await expect(page.getByRole("row", { name: /Falcon/ })).toContainText(
    "Saved locally",
  );
  await capture(page, info, "A01-library");
  await page.reload();
  await page
    .getByRole("row", { name: /Falcon/ })
    .getByRole("button",{name:"Open profile"})
    .click();
  await expect(
    page.getByRole("heading", { name: "Falcon — Overview" }),
  ).toBeVisible();
});

test("Apply an input immediately alongside staged profile settings", async ({ page }, info) => {
  await page.goto("/");
  await create(page, "Input study");
  await save(page);
  await page
    .getByRole("link", { name: "Profile settings", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Profile name", exact: true })
    .fill("Staged name");
  await page.getByRole("link", { name: "Controller", exact: true }).click();
  const key = page.getByRole("group",{name:/plate buttons$/}).getByRole("button", {name:/^LF8(?: ·|$)/});
  await key.click();
  await page.getByRole("button", { name: "Digital A", exact: true }).click();
  await expect(page.getByRole("button", { name: "Digital A", exact: true })).toHaveAttribute("aria-pressed", "true");
  await capture(page, info, "A04-controller");
  await page.getByRole("link", { name: "Review", exact: true }).click();
  await page.getByRole("link", { name: "Controller", exact: true }).click();
  await page
    .getByRole("link", { name: "Profile settings", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Profile name", exact: true }),
  ).toHaveValue("Staged name");
  await page.getByRole("button", { name: "Discard staged settings" }).click();
  await page.getByRole("link", { name: "Controller", exact: true }).click();
  await save(page);
  await page.reload();
  await expect(key).toHaveAccessibleName("LF8 · A");
  await key.click();
  await expect(
    page.getByRole("button", { name: "Digital A", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("Review and return to an editing object", async ({ page }, info) => {
  await page.goto("/");
  await create(page, "Blank");
  await page.getByRole("link", { name: "Review", exact: true }).click();
  const output = page.getByRole("region", {name:"Controller output"});
  const press = page.getByRole("group", {name:"Press or release a button",exact:true});
  await press.getByRole("button",{name:"RF1",exact:true}).click();
  await expect(output.getByRole("row",{name:"Game buttons None",exact:true})).toBeVisible();
  await page.getByRole("link",{name:"Controller",exact:true}).click();
  await page.getByRole("group",{name:/plate buttons$/}).getByRole("button",{name:/^RF1(?: ·|$)/}).click();
  await page.getByRole("button",{name:"Digital A",exact:true}).click();
  await page.getByRole("link",{name:"Review",exact:true}).click();
  await press.getByRole("button",{name:"RF1",exact:true}).click();
  await expect(output.getByRole("row",{name:"Game buttons Digital A",exact:true})).toBeVisible();
  await expect(page.locator(".ide-page-head [role=status]")).toHaveText(
    "Unsaved edits",
  );
  await capture(page, info, "A05-review");
  await page.getByRole("link",{name:"File / Share"}).click();
  await expect(page.getByRole("button",{name:"Export project backup"})).toBeDisabled();
  await expect(page.getByText(/Choose Save locally to include/)).toBeVisible();
  await save(page);
  await expect(page.getByRole("button",{name:"Export project backup"})).toBeEnabled();
  await page.getByText("Download a compiled profile file",{exact:true}).click();
  await page.getByRole("button",{name:"Compile complete profile"}).click();
  await expect(page.getByRole("button",{name:"Download compiled package"})).toBeVisible();
});

test("Inspect an external edit, save and switch, then keep both revisions of the same project", async ({page},info) => {
  await page.goto("/");
  await create(page, "Shared");
  await save(page);
  const original = new URL(page.url()).hash.split("/")[2];
  await page.getByRole("link", { name: "File / Share", exact: true }).click();
  await page.getByLabel("Choose file", { exact: true }).setInputFiles({
    name: "malformed.json",
    mimeType: "application/json",
    buffer: Buffer.from("{"),
  });
  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Inspected ABI3 project" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Shared — File / Share" }),
  ).toBeVisible();
  const d = page.waitForEvent("download");
  await page.getByRole("button", {name:"Export project backup"}).click();
  const project = JSON.parse((await readFile(await (await d).path()!, "utf8")));
  expect(project.project_id).toBe(original);
  await page.getByRole("link",{name:"Controller",exact:true}).click();
  await page.getByRole("group",{name:/plate buttons$/}).getByRole("button",{name:/^RF1(?: ·|$)/}).click();
  await page.getByRole("button",{name:"Digital A",exact:true}).click();
  await page.getByRole("link",{name:"File / Share"}).click();
  project.package_settings.name = "External revision";
  await page.getByLabel("Choose file", {exact:true}).setInputFiles({
    name:"revision.json", mimeType:"application/json", buffer:Buffer.from(JSON.stringify(project)),
  });
  await expect(page.getByRole("region",{name:"Inspected ABI3 project"})).toContainText("External revision");
  await capture(page,info,"A12-files");
  await page.getByRole("button",{name:"Open inspected project"}).click();
  await page.getByRole("button",{name:"Save and switch"}).click();
  await expect(page.getByRole("heading",{name:/^External revision —/})).toBeVisible();
  expect(new URL(page.url()).hash.split("/")[2]).toBe(original);
  await save(page);
  await page.getByRole("link",{name:"File / Share"}).click();
  await page.getByText(/Previous local saves/).click();
  await expect(page.getByRole("button",{name:/^Inspect Shared/})).toHaveCount(2);
  await page.getByRole("link",{name:"My Profiles",exact:true}).click();
  await expect(page.getByRole("row",{name:/External revision/})).toHaveCount(1);
  await expect(page.getByRole("row",{name:/Shared/})).toHaveCount(0);
});

test("Dirty profile navigation protects local work", async ({ page }) => {
  await page.goto("/");
  await create(page, "Keep me");
  await page.getByRole("link", { name: "My Profiles", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Leave this profile?" });
  await expect(dialog.getByRole("heading")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("link", { name: "My Profiles", exact: true }),
  ).toBeFocused();
  await page.getByRole("link", { name: "My Profiles", exact: true }).click();
  await dialog.getByRole("button", { name: "Stay", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Keep me — Overview" }),
  ).toBeVisible();
  await page.goBack();
  await page.evaluate(() => {
    const original = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (
      ...args: Parameters<typeof original>
    ) {
      if (args[1] === "readwrite") {
        IDBDatabase.prototype.transaction = original;
        throw new DOMException(
          "Simulated local storage failure",
          "QuotaExceededError",
        );
      }
      return original.apply(this, args);
    };
  });
  await dialog.getByRole("button", { name: "Save and switch" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Save and switch" }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("link", { name: "My Profiles", exact: true }).click();
  await expect(page.getByRole("row", { name: /Keep me/ })).toBeVisible();
  const keepRow = page.getByRole("row", { name: /Keep me/ });
  await keepRow.getByRole("button",{name:"Open profile"}).click();
  await expect(
    page.getByRole("heading", { name: "Keep me — Overview" }),
  ).toBeVisible();
  const keepUrl = page.url();
  await page.getByRole("link", { name: "My Profiles", exact: true }).click();
  await create(page, "Discard me");
  await page.getByRole("link", { name: "My Profiles", exact: true }).click();
  await dialog.getByRole("button", { name: "Discard and switch" }).click();
  await expect(page.getByRole("row", { name: /Discard me/ })).toHaveCount(0);
  await create(page, "Wait for switch");
  await page.evaluate((url) => {
    location.hash = new URL(url).hash;
  }, keepUrl);
  // Hold a real IndexedDB writer while the switch reads the selected revision.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const request = indexedDB.open("senscope-glyph-builder");
        request.onsuccess = () => {
          const db = request.result,
            tx = db.transaction("projects", "readwrite");
          const store = tx.objectStore("projects");
          let hold = true;
          window.addEventListener(
            "release-test-save",
            () => {
              hold = false;
            },
            { once: true },
          );
          tx.oncomplete = () => db.close();
          const keep = () => {
            if (hold) store.get("test-hold").onsuccess = keep;
          };
          keep();
          resolve();
        };
      }),
  );
  await dialog.getByRole("button", { name: "Discard and switch" }).click();
  await expect(
    dialog.getByRole("button", { name: "Stay", exact: true }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await page.evaluate(() =>
    window.dispatchEvent(new Event("release-test-save")),
  );
  await expect(
    page.getByRole("heading", { name: "Keep me — Overview" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "My Profiles", exact: true }).click();
  await create(page, "Switch from me");
  await page.evaluate((url) => {
    window.location.hash = new URL(url).hash;
  }, keepUrl);
  await dialog.getByRole("button", { name: "Save and switch" }).click();
  await expect(
    page.getByRole("heading", { name: "Keep me — Overview" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "My Profiles", exact: true }).click();
  await expect(page.getByRole("row", { name: /Switch from me/ })).toBeVisible();
});

test("Solve and apply a modifier coordinate", async ({ page }, info) =>
  solveAndApplyModifierCoordinate(page, info));
// Whole-library device journeys are covered by profile-ide-{guarded-,}management.spec.ts.

test("A reusable study stays independent after a saved profile and a history return", async ({page}) => {
  await page.goto("/");
  await create(page, "Original");
  await save(page);
  const link = (name:string) => page.getByRole("link", {name, exact:true});
  const button = (name:string) => page.getByRole("button", {name, exact:true});
  await link("Design").click();
  const url = page.url();
  await link("My Profiles").click();
  await button("Reusable modifiers").click();
  await button("New reusable modifier design").click();
  await page.getByLabel("Modifier name", {exact:true}).fill("Study only");
  await button("Add").click();
  await expect(button("Manage Study only")).toBeVisible();
  await expect(button("Assign to a button")).toHaveCount(0);
  await save(page);
  await page.goto(url);
  await expect(page.getByRole("heading", {name:"Original — Design", exact:true})).toBeVisible();
  await expect(button("Base left stick")).toBeVisible();
  await expect(button("Manage Study only")).toHaveCount(0);
});

test("Modifier names must fit before adding or renaming in a profile", async ({page}) => {
  await page.goto("/");
  await create(page, "Check names");
  await page.getByRole("link", {name:"Design", exact:true}).click();
  const button = (name:string) => page.getByRole("button", {name, exact:true});
  const name = page.getByLabel("Modifier name", {exact:true});
  await name.fill("a".repeat(45));
  await expect(button("Add")).toBeDisabled();
  await expect(page.getByText(/This name is too long/)).toBeVisible();
  await name.fill("Short name");
  await button("Add").click();
  await button("Manage Short name").click();
  await button("Rename").click();
  const rename = page.getByLabel("New modifier name", {exact:true});
  await rename.fill("🟢".repeat(12));
  await expect(button("Save name")).toBeDisabled();
  await rename.fill("Ready");
  await button("Save name").click();
  await page.getByRole("link",{name:"File / Share", exact:true}).click();
  await save(page);
  await page.reload();
  await page.getByRole("link",{name:"Design", exact:true}).click();
  await expect(button("Manage Ready")).toBeVisible();
});

test("A failed Design handoff cannot export older controller data", async ({page}) => {
  await page.goto("/");
  await create(page, "Repair");
  await save(page);
  const link = (name:string) => page.getByRole("link",{name,exact:true});
  const button = (name:string) => page.getByRole("button",{name,exact:true});
  await link("Controller").click();
  await button("Advanced authoring").click();
  await page.getByText("Native authoring source",{exact:true}).click();
  const source = page.getByRole("textbox",{name:"ABI3 source",exact:true});
  await source.fill("{");
  await link("Design").click();
  await page.getByLabel("Modifier name",{exact:true}).fill("Pending");
  await button("Add").click();
  await link("File / Share").click();
  await expect(button("Discard pending design changes")).toBeVisible();
  await expect(button("Export project backup")).toHaveCount(0);
  await button("Discard pending design changes").click();
  await link("Controller").click();
  await expect(button("Advanced authoring")).toBeVisible();
});
