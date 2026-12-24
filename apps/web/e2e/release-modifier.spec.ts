import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const group = (page: Page, name: string) => page.getByRole("group", { name, exact: true });
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true });

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1540, height: 1040 });
  await page.goto("/");
  await button(page, "Create a profile offline").click();
  await field(page, "Profile name").fill("Modifier checks");
  await button(page, "Create profile").click();
  await page.getByRole("link", { name: "Design", exact: true }).click();
});

async function add(page: Page, name: string) {
  await field(page, "Modifier name").fill(name);
  await button(page, "Add").click();
}

async function save(page: Page) {
  await button(page, "Save locally").click();
  await expect(page.locator(".ide-page-head [role=status]")).toHaveText("Saved locally");
}

test("A new modifier retains the chosen preview and assignment sticks through save and rename", async ({ page }) => {
  await add(page, "Twist");
  await field(page, "X offset").fill("21");
  await button(page, "Apply to Twist · 5").click();
  const rightPreview = group(page, "Preview stick").getByRole("button", { name: "Right stick" });
  const rightAssignment = group(page, "Assign to stick").getByRole("button", { name: "Right stick" });
  await rightPreview.click();
  await rightAssignment.click();
  await save(page);
  await expect(rightPreview).toHaveAttribute("aria-pressed", "true");
  await expect(rightAssignment).toHaveAttribute("aria-pressed", "true");
  await button(page, "Manage Twist").click();
  await button(page, "Rename").click();
  await field(page, "New modifier name").fill("Angle");
  await button(page, "Save name").click();
  await save(page);
  await expect(rightPreview).toHaveAttribute("aria-pressed", "true");
  await expect(rightAssignment).toHaveAttribute("aria-pressed", "true");
  await button(page, "Assign to a button").click();
  const thumb = page.getByRole("group", { name: /plate buttons$/ }).getByRole("button", { name: "LT5", exact: true });
  await thumb.click();
  await expect(page.getByText("Output · Right stick", { exact: true })).toBeVisible();
  await button(page, "Assign Angle to LT5").click();
  await page.getByRole("link", { name: "Review", exact: true }).click();
  await thumb.click();
  const outputs = page.getByRole("region", { name: "Controller output" });
  await expect(outputs.getByRole("row", { name: "Right stick Right 21", exact: true })).toBeVisible();
  await expect(outputs.getByRole("row", { name: "Left stick Centered", exact: true })).toBeVisible();
});

test("Save preserves an independent direction and its search, changing mirror mode clears the old count", async ({ page }) => {
  await add(page, "Reach");
  await button(page, "6 - Right").click();
  const independent = field(page, "Edit all nine independently");
  await independent.check();
  await group(page, "Goal category").getByRole("button", { name: "Shield" }).click();
  await group(page, "Goal").getByRole("button", { name: "Roll", exact: true }).click();
  await button(page, "Find coordinates").click();
  const results = field(page, "Compare candidates");
  await expect(results).toHaveValue("0");
  const preview = await group(page, "Preview").innerText();
  await save(page);
  await expect(independent).toBeChecked();
  await expect(results).toHaveValue("0");
  expect(await group(page, "Preview").innerText()).toBe(preview);
  await expect(page.getByText("27,447 coordinates match this query.", { exact: true })).toBeVisible();
  await independent.uncheck();
  await expect(results).toHaveCount(0);
  await expect(page.getByText(/coordinates match this query/)).toHaveCount(0);
  await button(page, "Find coordinates").click();
  await expect(page.getByText("27,208 coordinates match this query.", { exact: true })).toBeVisible();
});

test("Undo and reset remove obsolete offsets before editing just one axis", async ({ page }) => {
  await button(page, "6 - Right").click();
  const x = field(page, "X offset");
  const y = field(page, "Y offset");
  const apply = button(page, "Apply to Base left stick · 6");
  await x.fill("21");
  await y.fill("33");
  await apply.click();
  await button(page, "Undo edit Base left stick").click();
  await expect(x).toHaveValue("67");
  await expect(y).toHaveValue("0");
  await x.fill("42");
  await apply.click();
  await expect(group(page, "Assigned")).toContainText("X +42, Y 0");
  await page.getByText("Direction tools", { exact: true }).click();
  await button(page, "Reset Base left stick · 6 and 4").click();
  await expect(x).toHaveValue("0");
  await expect(y).toHaveValue("0");
  await expect(group(page, "Preview")).toContainText("No selection");
});

test("Duplicate names are caught before adding a suffix or shadowing a base stick", async ({ page }) => {
  const name = "a".repeat(43);
  await add(page, name);
  await button(page, "Add modifier").click();
  await field(page, "Modifier name").fill(name);
  await expect(button(page, "Add")).toBeDisabled();
  await expect(page.getByText(/This modifier already exists/)).toBeVisible();
  await button(page, "Cancel").click();
  await button(page, "Manage " + name).click();
  await button(page, "Rename").click();
  await field(page, "New modifier name").fill(" Base left stick ");
  await expect(button(page, "Save name")).toBeDisabled();
  await expect(page.getByText(/This modifier already exists/)).toBeVisible();
  await field(page, "New modifier name").fill("Reach");
  await button(page, "Save name").click();
  await save(page);
  await expect(button(page, "Reach")).toBeVisible();
});
