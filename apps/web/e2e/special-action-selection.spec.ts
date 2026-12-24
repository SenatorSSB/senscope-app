import { expect, test } from "@playwright/test";
import { authoringDiagnostics } from "./fixtures/profile-ide-designer";

test("Designer solves a frame-one special goal and shows its source", async ({ page }) => {
  await page.goto(authoringDiagnostics);
  await expect(page.locator("header").getByText("Ready", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: /^Special attacks/ }).click();
  const specials = page.getByRole("region", { name: "Special attacks targets" });
  await expect(specials.getByRole("button")).toHaveCount(15);
  await specials.getByRole("button", { name: /^Crouching: Weak Side-B/ }).click();

  const summary = page.getByRole("region", { name: "Selected source-backed target summary" });
  await expect(summary).toContainText("Special attacks / Crouching / Frame one / LEFT_STICK");
  await page.getByText("Source and boundary details", { exact: true }).click();
  await expect(page.getByText(
    "Derived from the owner-approved frame-one rules and the measured LEFT_STICK lookup."
  )).toBeVisible();
  await expect(page.getByRole("heading", { name: "Advanced source references" })).toBeVisible();
  const references = page.getByLabel("Advanced source-backed references");
  await expect(references).toContainText("special_action_selection_crouching_frame_one_left_stick");
  await expect(references).toContainText("special_action_selection.crouching.frame_one");
  await page.getByRole("button", { name: "Run selected target" }).click();
  await expect(page.getByLabel("Solver result summary")).toContainText("Feasible matches: 2,348");
});
