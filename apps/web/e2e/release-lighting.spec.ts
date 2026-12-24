import { expect, test, type Locator, type Page } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1512, height: 905 });
  await page.goto("/");
  await page.getByRole("button", { name: /^(New profile|Create a profile offline)$/ }).click();
  await page.getByLabel("Start with button assignments").uncheck();
  await page.getByLabel("Profile name", { exact: true }).fill("Lighting");
  await button(page, "Create profile").click();
  await page.getByRole("link", { name: "Controller", exact: true }).click();
  await button(page, "RF5").click();
});

async function saveAndReopen(page: Page) {
  await button(page, "Save locally").click();
  await expect(page.getByText("Saved locally", { exact: true }).first()).toBeVisible();
  await page.reload();
  await button(page, "RF5").click();
}

// Start away from either end. An edit that disables a slider on its first
// change strands it near the press point, far short of the release position.
async function dragToEnd(page: Page, slider: Locator, cancel = false) {
  await expect(slider).toBeEnabled();
  await slider.scrollIntoViewIfNeeded();
  const box = await slider.boundingBox();
  if (!box) throw new Error("Slider is missing");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 4, y);
  await page.mouse.down();
  try {
    await page.mouse.move(box.x + box.width + 5, y, { steps: 12 });
    if (cancel) await page.keyboard.press("Escape");
  } finally {
    await page.mouse.up();
  }
}

test("Typed RGB, keyboard changes and a color drag agree after reopening", async ({ page }) => {
  const hex = page.getByLabel("Button color", { exact: true });
  const hue = page.getByRole("slider", { name: "Hue" });
  await hex.fill("#00ff00");
  await button(page, "Choose color").click();
  await expect(hue).toHaveValue("120");
  await expect(page.getByRole("slider", { name: "Saturation" })).toHaveValue("100");
  await expect(page.getByRole("slider", { name: "Value" })).toHaveValue("100");
  await hue.press("ArrowRight");
  await expect(hex).toHaveValue("#00ff04");
  await dragToEnd(page, hue, true);
  await expect(hue).toHaveCount(0);
  await expect(hex).toHaveValue("#00ff04");
  await button(page, "Choose color").click();
  await dragToEnd(page, hue);
  await expect(hue).toHaveValue("359");
  await button(page, "Done").click();
  await expect(hex).toHaveValue("#ff0004");
  await button(page, "Undo button lighting").click();
  await expect(hex).toHaveValue("#00ff04");
  await button(page, "Redo button lighting").click();
  await expect(hex).toHaveValue("#ff0004");
  await saveAndReopen(page);
  await expect(hex).toHaveValue("#ff0004");
});

test("A rainbow speed drag saves its final value in one undo step", async ({ page }) => {
  await button(page, "Rainbow wave").click();
  const speed = page.getByRole("slider", { name: /Animation speed/ });
  await expect(speed).toHaveValue("0");
  await dragToEnd(page, speed);
  await expect(speed).toHaveValue("255");
  await button(page, "Undo button lighting").click();
  await expect(speed).toHaveValue("0");
  await button(page, "Redo button lighting").click();
  await expect(speed).toHaveValue("255");
  await saveAndReopen(page);
  await expect(speed).toHaveValue("255");
});
