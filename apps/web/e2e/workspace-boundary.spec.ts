import { expect, test, type Page } from "@playwright/test";
import { addNamedModifier, chooseTaxonomyOption, standingWalk } from "./fixtures/profile-ide-designer";

const viewports = [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

async function openProfile(page: Page) {
  const errors: string[] = [];
  const external: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("request", request => {
    if (new URL(request.url()).origin !== (process.env.SENSCOPE_TEST_ORIGIN ?? "http://127.0.0.1:4173")) external.push(request.url());
  });
  await page.goto("/");
  await page.getByRole("button", { name: /^(New profile|Create a profile offline)$/ }).click();
  await page.getByLabel("Start with button assignments").uncheck();
  await page.getByLabel("Profile name", { exact: true }).fill("Tournament");
  await page.getByRole("button", { name: "Create profile" }).click();
  await expect(page.getByRole("heading", { name: "Tournament — Overview" })).toBeVisible();
  await expect(page.locator(".ide-profile-metadata")).toContainText("Glyph Ultimate ABI3");
  const nav = page.getByRole("navigation", { name: "Workspaces" });
  await nav.getByRole("link", { name: "Design", exact: true }).click();
  return { errors, external };
}

async function switchWorkspace(page: Page, name: "Controller" | "Design") {
  const link = page.getByRole("navigation", { name: "Workspaces" }).getByRole("link", { name, exact: true });
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Tournament — " + name })).toBeFocused();
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

for (const viewport of viewports) {
  test(`workspace state and focus boundary ${viewport.width}x${viewport.height}`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    const { errors, external } = await openProfile(page);
    await addNamedModifier(page, "Tilt");
    await page.getByRole("button", { name: "Save locally", exact: true }).click();
    await expect(page.locator(".ide-page-head [role=status]")).toHaveText("Saved locally");
    await chooseTaxonomyOption(page, "Goal", standingWalk, "target-semantic-standing-ground-walk");
    await page.getByRole("button", { name: "Find coordinates", exact: true }).click();
    const result = page.getByText(/coordinates match this query/);
    await expect(result).toBeVisible();
    const priorResult = await result.innerText();
    const offsetX = page.getByRole("textbox", { name: "X offset", exact: true });
    const offsetY = page.getByRole("textbox", { name: "Y offset", exact: true });
    await offsetX.fill("9");
    await offsetY.fill("-9");
    await switchWorkspace(page, "Controller");
    await expect(offsetX).toHaveCount(0);
    await expect(page.locator("[hidden][inert]").filter({ has: page.locator(".design-readouts") })).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("heading", { name: "Tournament — Controller" })).toBeFocused();
    await page.screenshot({ path: info.outputPath("controller-empty.png") });
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest("[hidden],[inert]"))).toBe(false);

    await switchWorkspace(page, "Design");
    await expect(offsetX).toHaveValue("9");
    await expect(offsetY).toHaveValue("-9");
    await expect(page.getByRole("button", { name: "5 - Neutral", exact: true })).toHaveAttribute("aria-pressed", "true");
    const activeModifier = page.getByRole("heading", { name: "Tilt · 5 / Neutral", exact: true });
    await expect(activeModifier).toBeVisible();
    if (viewport.width === 390) {
      await expect(page.getByRole("combobox", { name: "Modifier", exact: true }).locator("option:checked")).toHaveText("Tilt");
    } else {
      await expect(page.getByRole("button", { name: "Tilt", exact: true })).toHaveAttribute("aria-pressed", "true");
    }
    await expect(result).toHaveText(priorResult, { useInnerText: true });
    await page.screenshot({ path: info.outputPath("designer-retained.png") });

    await page.getByLabel("Manage Tilt", { exact: true }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    const confirm = page.getByRole("button", { name: "Confirm deletion", exact: true });
    await page.keyboard.press("Tab");
    await expect(confirm).toBeFocused();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await switchWorkspace(page, "Controller");
    await expect(confirm).toHaveCount(0);
    await switchWorkspace(page, "Design");
    await expect(confirm).toHaveCount(0);
    await expect(activeModifier).toBeVisible();
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test(`Controller stays editable during dataset loading, failure and retry ${viewport.width}x${viewport.height}`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await page.route(url => url.pathname.includes("raw_to_effective.left_stick"), async route => {
      await held;
      await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    }, { times: 1 });
    const { errors, external } = await openProfile(page);
    try {
      await expect(page.getByText("Loading the Smash left-stick dataset…")).toBeVisible();
      await page.screenshot({ path: info.outputPath("designer-loading.png") });
      await addNamedModifier(page, "Travel");
      await switchWorkspace(page, "Controller");
      const plate = page.getByRole("group", { name: "Everything plate buttons" });
      await plate.getByRole("button", { name: "RF1", exact: true }).click();
      await page.getByRole("button", { name: "Digital A", exact: true }).click();
      await expect(plate.getByRole("button", { name: "RF1 · A", exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "Digital A", exact: true })).toBeFocused();
    } finally {
      release();
    }
    await expect(page.locator("[hidden][inert]").getByText("Design data could not be loaded")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Digital A", exact: true })).toBeFocused();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await page.screenshot({ path: info.outputPath("controller-dataset-failed.png") });
    await switchWorkspace(page, "Design");
    await expect(page.getByRole("alert")).toContainText("You can still edit and save stick offsets.");
    const retry = page.getByRole("button", { name: "Retry dataset load" });
    await expect(retry).toBeEnabled();
    await page.screenshot({ path: info.outputPath("designer-failed.png") });
    const offsetX = page.getByLabel("X offset", { exact: true });
    await offsetX.fill("29");
    await page.getByRole("button", { name: "Apply to Travel · 5", exact: true }).click();
    await page.getByRole("button", { name: "Save locally", exact: true }).click();
    await expect(page.locator(".ide-page-head [role=status]")).toHaveText("Saved locally");
    await retry.click();
    await expect(page.getByLabel("Raw controller coordinate map", { exact: true })).toBeVisible();
    await expect(retry).toHaveCount(0);
    await expect(offsetX).toHaveValue("29");
    await switchWorkspace(page, "Controller");
    await expect(page.getByRole("button", { name: "RF1 · A", exact: true })).toBeVisible();
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });
}
