import { expect, test } from "@playwright/test";

test("About keeps developer support optional and separate from offline editing", async ({ page, context }) => {
  const external: string[] = [];
  await context.route(/^https:\/\/ko-fi\.com\//, async route => {
    external.push(route.request().url());
    await route.fulfill({ contentType: "text/html", body: "<title>Shop</title>" });
  });
  await page.goto("/");
  const about = page.getByRole("button", { name: "About", exact: true });
  const guide = page.getByRole("link", { name: "Support the developer on Ko-fi", exact: true });
  await expect(about).toBeVisible();
  await expect(guide).toBeHidden();
  await about.press("Enter");
  await expect(guide).toBeVisible();
  const compatibility = page.getByRole("dialog").locator("p").filter({ hasText: "Senscope v0.1.0-beta.1.1" });
  await expect(compatibility).toContainText("Glyph Ultimate Expanded Beta 1 or Beta 1, patch 1");
  await expect(compatibility).toContainText("L3, R3 and Reactive or Breathe lighting need the firmware patch");
  await expect(guide).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.getByRole("heading", { name: "Support the developer" })).toBeVisible();
  await expect(page.getByText(/free for everyone.*welcome to chip in/)).toBeVisible();
  await expect(page.getByRole("dialog").locator("p").filter({ hasText: /you’ll also receive the Ultimate Box Guide PDF when it’s ready/ })).toBeVisible();
  for (const handle of ["ikaboomTV", "Meshima_"]) {
    const link = page.getByRole("link", { name: "@" + handle, exact: true });
    await expect(link).toHaveAttribute("href", "https://x.com/" + handle);
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    await expect(link).toHaveAttribute("target", "_blank");
  }
  expect(external).toEqual([]);
  const opened = context.waitForEvent("page");
  await guide.click();
  const tab = await opened;
  await expect(tab).toHaveTitle("Shop");
  expect(external).toEqual(["https://ko-fi.com/s/b9df3185d7"]);
  expect(await tab.evaluate(() => window.opener === null && document.referrer === "")).toBe(true);
  await tab.close();
  await page.keyboard.press("Escape");
  await expect(about).toBeFocused();
  await expect(guide).toBeHidden();
  await page.getByRole("button", { name: "Create a profile offline" }).click();
  await expect(page.getByLabel("Profile name", { exact: true })).toBeVisible();
});

test("About sits beside Handbook and preserves a draft on small screens", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create a profile offline" }).click();
  const field = page.getByLabel("Profile name", { exact: true });
  await field.fill("Training");
  const about = page.getByRole("button", { name: "About", exact: true });
  for (const width of [320, 820, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    const book = await page.getByRole("link", { name: "Handbook" }).boundingBox();
    const box = await about.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(book!.x + book!.width);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    expect(Math.abs(box!.y - book!.y)).toBeLessThan(12);
    await about.click();
    await page.getByRole("dialog", { name: "About Senscope" }).getByRole("button", { name: "Close" }).click();
    await expect(field).toHaveValue("Training");
  }
});
