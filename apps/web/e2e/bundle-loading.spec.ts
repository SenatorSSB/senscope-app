import { expect, test } from "@playwright/test";

test("the library stays light and only loads the editors and Glyph when needed", async ({ page }) => {
  const scripts: string[] = [];
  page.on("request", request => {
    if (request.resourceType() === "script") scripts.push(new URL(request.url()).pathname);
  });
  await page.goto("/");
  const create = page.getByRole("button", { name: "Create a profile offline" });
  await expect(create).toBeVisible();
  // Count every JavaScript dependency, including preloads, not just the entry file.
  const bytes = await page.evaluate(() => performance.getEntriesByType("resource")
    .filter(r => new URL(r.name).pathname.endsWith(".js"))
    .reduce((sum, r) => sum + (r as PerformanceResourceTiming).decodedBodySize, 0));
  expect(bytes).toBeGreaterThan(0);
  expect(bytes).toBeLessThan(800_000);
  expect(scripts.join(" ")).not.toMatch(/AppShell-|Handbook-|ProfileDesigner-|Abi3VisualController-|builderDeviceTools-|ProfileGlyphWorkspace-/);

  await create.click();
  await page.getByLabel("Profile name", { exact: true }).fill("Local profile");
  await page.getByRole("button", { name: "Create profile", exact: true }).click();
  await page.getByRole("button", { name: "Save locally" }).click();
  await expect(page.getByText("Saved locally", { exact: true }).first()).toBeVisible();
  await page.getByRole("link", { name: "Controller", exact: true }).click();
  await expect(page.getByRole("region", { name: "Selected physical input" })).toBeVisible();
  expect(scripts.join(" ")).toContain("Abi3VisualController-");
  await page.getByRole("link", { name: "Design", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Selected offset" })).toBeVisible();
  expect(scripts.join(" ")).toContain("ProfileDesigner-");
  expect(scripts.join(" ")).not.toMatch(/AppShell-|builderDeviceTools-|ProfileGlyphWorkspace-/);
  const glyph = page.getByRole("link", { name: "Glyph", exact: true });
  await glyph.click();
  const heading = page.locator("#profile-ide-glyph-heading");
  await expect(heading).toBeFocused();
  await page.getByRole("link", { name: "My Profiles", exact: true }).click();
  await expect(heading).toBeAttached();
  await expect(heading).toBeHidden();
  await glyph.click();
  await expect(heading).toBeFocused();
  expect(scripts.filter(url => url.includes("builderDeviceTools-"))).toHaveLength(1);
});

test("a failed editor download keeps the unsaved profile available to save", async ({ page }) => {
  await page.route("**/Abi3VisualController-*.js", route => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Create a profile offline" }).click();
  await page.getByLabel("Profile name", { exact: true }).fill("Recoverable");
  await page.getByRole("button", { name: "Create profile", exact: true }).click();
  await page.getByRole("link", { name: "Controller", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Couldn’t load Controller" })).toBeVisible();
  await page.getByRole("button", { name: "Save locally" }).click();
  await expect(page.getByText("Saved locally", { exact: true }).first()).toBeVisible();
  await page.unroute("**/Abi3VisualController-*.js");
  await page.reload();
  await expect(page.getByRole("region", { name: "Selected physical input" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Recoverable/ })).toBeVisible();
});

test("leaving Glyph while it loads does not redirect the library or steal focus", async ({ page }) => {
  let resume!: () => void;
  const paused = new Promise<void>(resolve => { resume = resolve; });
  await page.route("**/builderDeviceTools-*.js", async route => {
    await paused;
    await route.continue();
  });
  await page.goto("/");
  const glyph = page.getByRole("link", { name: "Glyph", exact: true });
  await glyph.click();
  try {
    await expect(page.getByText("Opening Glyph…")).toBeVisible();
    await page.getByRole("link", { name: "My Profiles", exact: true }).click();
    await expect(page.getByRole("button", { name: "Create a profile offline" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "My Profiles", exact: true })).toBeFocused();
    await glyph.focus();
  } finally {
    resume();
  }
  await expect(page.locator("#profile-ide-glyph-heading")).toBeAttached();
  await expect(glyph).toBeFocused();
  await glyph.click();
  await expect(page.locator("#profile-ide-glyph-heading")).toBeFocused();
});

test("a stalled Prepare download unlocks saving and never resumes preparation on its own", async ({ page }) => {
  let resume!: () => void;
  const paused = new Promise<void>(resolve => { resume = resolve; });
  await page.route("**/builderDeviceTools-*.js", async route => {
    await paused;
    await route.continue();
  });
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "Create a profile offline" }).click();
  await page.getByLabel("Profile name", { exact: true }).fill("Still editing");
  await page.getByRole("button", { name: "Create profile", exact: true }).click();
  const prepare = page.getByRole("button", { name: "Prepare for Glyph", exact: true });
  const requested = page.waitForRequest("**/builderDeviceTools-*.js");
  try {
    await prepare.click();
    await requested;
    await page.clock.fastForward(16_000);
    await expect(page.getByText(/Couldn’t load the Glyph tools/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Save locally" })).toBeEnabled();
    await page.getByRole("link", { name: "Controller", exact: true }).click();
  } finally {
    resume();
  }
  await expect(page.locator("#profile-ide-glyph-heading")).toBeAttached();
  await expect(page.getByRole("region", { name: "Selected physical input" })).toBeVisible();
  await prepare.click();
  await expect(page.locator("#profile-ide-glyph-heading")).toBeVisible();
});

test("a failed Glyph download leaves local work accessible and a reload opens Glyph", async ({ page }) => {
  await page.route("**/builderDeviceTools-*.js", route => route.abort(), { times: 1 });
  await page.goto("/");
  const glyph = page.getByRole("link", { name: "Glyph", exact: true });
  await glyph.click();
  await expect(page.getByRole("alert").filter({ hasText: "Couldn’t load the Glyph tools" })).toBeVisible();
  await page.getByRole("link", { name: "My Profiles", exact: true }).click();
  await expect(page.getByRole("button", { name: "Create a profile offline" })).toBeVisible();
  await glyph.click();
  await page.reload();
  await expect(page.locator("#profile-ide-glyph-heading")).toBeVisible();
});

test("the first Tab and Enter work before the library JavaScript arrives", async ({ page }) => {
  let resume!: () => void;
  const paused = new Promise<void>(resolve => { resume = resolve; });
  await page.route("**/ProfileIde-*.js", async route => {
    await paused;
    await route.continue();
  });
  try {
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to workspace" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toHaveCount(0);
  } finally {
    resume();
  }
  await expect(page.getByRole("main")).toBeFocused();
});

test("opening Glyph as the workspace mounts reaches the requested page", async ({ page }) => {
  await page.addInitScript(() => {
    // Hit the exact gap between the first render and history subscription.
    // A real hash navigation here used to leave the URL and view out of sync.
    const listen = window.addEventListener;
    window.addEventListener = new Proxy(listen, {
      apply(target, receiver, args) {
        if (args[0] === "popstate") {
          window.addEventListener = listen;
          window.location.hash = "/glyph";
        }
        return Reflect.apply(target, receiver, args);
      },
    });
  });
  await page.goto("/");
  await expect(page.locator("#profile-ide-glyph-heading")).toBeVisible();
  await expect(page.getByRole("button", { name: "Download from Glyph", exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("button", { name: "Create a profile offline" })).toBeVisible();
});

test("Back from Glyph to the root library keeps the Forward entry", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Glyph", exact: true }).click();
  const heading = page.locator("#profile-ide-glyph-heading");
  await expect(heading).toBeFocused();
  for (let visit = 0; visit < 2; visit++) {
    await page.goBack();
    await expect(page.getByRole("button", { name: "Create a profile offline" })).toBeVisible();
    await page.goForward();
    await expect(page).toHaveURL(/#\/glyph$/);
    await expect(heading).toBeFocused();
  }
});
