import { expect, test } from "@playwright/test";

test.describe("Senscope handbook", () => {
  test.setTimeout(30000);

  test("opens beside an unsaved profile without intercepting edits or losing the draft", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Create a profile offline" }).click();
    await page.getByLabel("Profile name", { exact: true }).fill("Reader test");
    await page.getByRole("button", { name: "Create profile", exact: true }).click();
    await page.getByRole("link", { name: "Controller", exact: true }).click();
    await page
      .getByRole("group", { name: /plate buttons$/ })
      .getByRole("button", { name: /^LT6/ })
      .click();
    const key = page
      .getByRole("region", { name: "Selected physical input" })
      .getByRole("button", { name: "Digital A", exact: true });
    await key.click();
    await expect(key).toHaveAttribute("aria-pressed", "true");
    const before = page.url();
    const trigger = page.getByRole("link", { name: "Handbook" });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Senscope handbook" });
    await expect(dialog.getByRole("heading", { level: 1 })).toHaveText("Buttons, sticks and lighting");
    await page.keyboard.press("Control+z");
    await dialog
      .getByRole("button", { name: /Enlarge image/ })
      .first()
      .click();
    await expect(page.getByRole("dialog", { name: "Enlarged illustration" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Enlarged illustration" })).toHaveCount(0);
    await expect(dialog).toBeVisible();
    const search = dialog.getByRole("searchbox");
    await search.fill("2IP");
    await search.press("Enter");
    await expect(dialog.getByRole("heading", { name: "Choose how opposites work" })).toBeInViewport();
    await search.fill("Weak Side-B");
    await search.press("Enter");
    await expect(dialog.getByRole("heading", { name: "Find a Crouching Weak Side-B" })).toBeFocused();
    const [separate] = await Promise.all([
      page.waitForEvent("popup"),
      dialog.getByRole("link", { name: /Open in new tab/ }).click(),
    ]);
    await expect(separate).toHaveURL(/\?handbook=05-goals#find-a-crouching-weak-side-b$/);
    await expect(separate.getByRole("heading", { name: "Find a Crouching Weak Side-B" })).toBeFocused();
    await expect(separate.getByRole("heading", { level: 1 })).toHaveText("Find a position for a Smash goal");
    await separate.close();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect(page).toHaveURL(before);
    await expect(key).toHaveAttribute("aria-pressed", "true");
    await trigger.click();
    await expect(dialog.getByRole("heading", { level: 1 })).toHaveText("Find a position for a Smash goal");
    await expect(dialog.getByRole("heading", { name: "Find a Crouching Weak Side-B" })).toBeInViewport();
    await dialog.getByRole("button", { name: "Close handbook" }).click();
    await expect(key).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Opposite directions (SOCD)", exact: true }).click();
    await trigger.click();
    await expect(dialog.getByRole("heading", { name: "Choose how opposites work" })).toBeFocused();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Stick rules", exact: true }).click();
    await trigger.click();
    await expect(dialog.getByRole("heading", { level: 1 })).toHaveText("Control stick outputs with rules");
  });

  test("a failed handbook download leaves the open draft usable", async ({ page }) => {
    await page.route("**/assets/Handbook-*.js", (route) => route.abort());
    await page.goto("/");
    await page.getByRole("button", { name: "Create a profile offline" }).click();
    const name = page.getByLabel("Profile name", { exact: true });
    await name.fill("Keep me");
    await page.getByRole("link", { name: "Handbook" }).click();
    await expect(page.getByRole("alert")).toContainText("Your work is still open");
    await page.getByRole("button", { name: "Dismiss", exact: true }).click();
    await expect(name).toHaveValue("Keep me");
    await page.getByRole("button", { name: "Create profile", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Keep me — Overview" })).toBeVisible();
  });

  test("reads every chapter and illustration in the standalone book", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/?handbook=01-start");
    const contents = page.getByRole("navigation", { name: "Handbook contents" });
    await expect(contents.getByRole("button")).toHaveCount(12);
    const article = page.getByRole("article");
    for (const chapter of await contents.getByRole("button").all()) {
      await chapter.click();
      await expect(chapter).toHaveAttribute("aria-current", "page");
      await expect(article.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(article).not.toContainText(/\*\*|\]\(|^##/m);
      await article
        .locator("figure button img")
        .evaluateAll((images) => Promise.all(images.map((image) => (image as HTMLImageElement).decode())));
      expect(await article.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    }
    await expect(page).toHaveURL(/\?handbook=12-workbench$/);
    await page.getByRole("button", { name: /Previous/ }).click();
    await expect(page).toHaveURL(/\?handbook=11-assistant$/);
    expect(errors).toEqual([]);
  });

  test("small screens can switch between search, reading and the profile library", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("link", { name: "Handbook" }).click();
    const book = page.getByRole("dialog", { name: "Senscope handbook" });
    await book.getByRole("button", { name: "Contents", exact: true }).click();
    const search = book.getByRole("searchbox");
    await search.fill("delete a profile");
    await book.getByRole("button", { name: /Rename or remove an installed profile/ }).click();
    const section = book.getByRole("heading", { name: "Rename or remove an installed profile" });
    await expect(section).toBeInViewport();
    await expect(search).toBeHidden();
    expect(
      await book.locator("article").evaluate((element) => element.scrollWidth <= element.clientWidth),
    ).toBe(true);
    await book.getByRole("button", { name: "Close handbook" }).click();
    await expect(page.getByRole("button", { name: "Create a profile offline" })).toBeVisible();
  });
});
