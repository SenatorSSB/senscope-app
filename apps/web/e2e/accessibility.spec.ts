import { authoringDiagnostics, openNewModifierStudy } from "./fixtures/profile-ide-designer";
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type { AxeResults, Result } from "axe-core";

const blockingImpacts = new Set(["serious", "critical"]);

function compareStrings(left: string, right: string): number {
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

function blockingViolations(results: AxeResults): Result[] {
  return results.violations
    .filter((violation) => blockingImpacts.has(violation.impact ?? ""))
    .sort((left, right) => compareStrings(left.id, right.id));
}

function formatViolation(violation: Result): string {
  const targets = violation.nodes
    .flatMap((node) => node.target.map((target) => target.toString()))
    .sort(compareStrings);
  return [
    `${violation.id} [${violation.impact ?? "unknown"}]`,
    violation.help,
    violation.helpUrl,
    `targets: ${targets.join(", ")}`
  ].join(" | ");
}

async function analyzePage(page: Page, attachmentName: string): Promise<AxeResults> {
  const results = await new AxeBuilder({ page }).analyze();
  await test.info().attach(attachmentName, {
    body: JSON.stringify(results, null, 2),
    contentType: "application/json"
  });
  return results;
}

function expectNoBlockingViolations(results: AxeResults, surface: string): void {
  const violations = blockingViolations(results);
  expect(
    violations,
    `${surface} serious/critical axe violations:\n${violations
      .map(formatViolation)
      .join("\n")}`
  ).toEqual([]);
}

test("scanner control catches an unnamed native button", async ({ page }) => {
  await page.setContent("<button></button>");
  const results = await analyzePage(page, "axe-scanner-control.json");
  const violations = blockingViolations(results);

  expect(violations.map((violation) => violation.id)).toContain("button-name");
  expect(violations.find((violation) => violation.id === "button-name")?.impact).toMatch(
    /serious|critical/
  );
});

test("production Simplified and Pro surfaces have no blocking axe violations", async ({
  page
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "My Profiles", exact: true })).toBeVisible();
  expectNoBlockingViolations(await analyzePage(page, "axe-profile-library.json"), "Profile library");
  await page.getByRole("button", { name: "Reusable modifiers", exact: true }).click();
  await page.getByRole("button", { name: "New reusable modifier design", exact: true }).click();
  await page.getByLabel("Modifier name", { exact: true }).fill("Tilt");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("region", { name: "Smash modifier Designer" })).toBeVisible();
  expectNoBlockingViolations(await analyzePage(page, "axe-profile-design.json"), "Profile Design");
  await page.goto(authoringDiagnostics);
  await expect(page.getByText("Ready", { exact: true })).toBeVisible();

  const simplifiedResults = await analyzePage(page, "axe-simplified.json");
  expectNoBlockingViolations(simplifiedResults, "Simplified surface");

  await page.getByRole("button", { name: "Pro", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Target requirement presets" })).toBeVisible();

  const proResults = await analyzePage(page, "axe-pro.json");
  expectNoBlockingViolations(proResults, "Pro surface");
});

test("production workflow states have no blocking axe violations", async ({ page }) => {
  await page.goto(authoringDiagnostics);
  await expect(page.getByText("Ready", { exact: true })).toBeVisible();

  const target = page.getByRole("button", {
    name: /No-smash: Grounded Attack Standing Neutral/
  });
  await expect(target).toHaveCount(1);
  await target.click();
  await page.getByRole("button", { name: "Run selected target" }).click();
  await expect(page.getByLabel("Solver result summary")).toBeVisible();
  await expect(page.getByLabel("Recommended coordinate")).toBeVisible();
  const sourceBackedResult = await analyzePage(page, "axe-source-backed-result.json");
  expectNoBlockingViolations(sourceBackedResult, "source-backed result");

  await page
    .getByRole("button", { name: "Save assignment to Modifier 1 / 5 - Neutral" })
    .click();
  await expect(page.getByRole("region", { name: "Save confirmation" })).toContainText(
    "Saved raw"
  );
  const profileReview = page.getByRole("region", { name: "Profile review" });
  await expect(profileReview).toBeVisible();
  const profileDetails = profileReview.locator("details").filter({
    has: page.getByText("Source-backed profile details", { exact: true })
  });
  await expect(profileDetails).toHaveCount(1);
  await profileDetails.locator("summary").click();
  await expect(page.getByLabel("Profile semantic review counts")).toBeVisible();
  const savedProfileDetails = await analyzePage(page, "axe-saved-profile-details.json");
  expectNoBlockingViolations(savedProfileDetails, "saved profile details");

  await page.getByRole("button", { name: "Clear assignments for Modifier 1" }).click();
  const clearConfirmation = page.getByRole("group", { name: "Confirm clearing Modifier 1" });
  await expect(clearConfirmation).toBeVisible();
  const confirmClear = clearConfirmation.getByRole("button", { name: "Confirm" });
  await expect(confirmClear).toBeVisible();
  await expect(confirmClear).toBeEnabled();
  await confirmClear.focus();
  await expect(confirmClear).toBeFocused();
  const clearConfirmationResults = await analyzePage(page, "axe-clear-confirmation.json");
  expectNoBlockingViolations(clearConfirmationResults, "clear confirmation");

  await clearConfirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(clearConfirmation).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "Modifier 1 / 5 - Neutral", exact: true })
  ).toBeVisible();
  const library = page.locator('details[aria-label="Local browser library"]');
  await library.locator("summary").click();
  await library.getByRole("button", { name: "Save current profile" }).click();
  await expect(library).toContainText("1 profile saved locally");
  await expect(library.getByRole("list", { name: "Saved local profiles" })).toBeVisible();
  const populatedLibrary = await analyzePage(page, "axe-populated-local-library.json");
  expectNoBlockingViolations(populatedLibrary, "populated local library");
});

test("production Load failed Retry state has no blocking axe violations", async ({ page }) => {
  await page.route(
    (url) => url.toString().includes("raw_to_effective.left_stick"),
    (route) => route.abort()
  );
  await openNewModifierStudy(page);
  await expect(page.getByRole("heading", { name: "Design data could not be loaded" })).toBeVisible();
  const retry = page.getByRole("button", { name: "Retry dataset load" });
  await expect(retry).toBeVisible();
  await retry.focus();
  await expect(retry).toBeFocused();
  const loadFailedRetry = await analyzePage(page, "axe-load-failed-retry.json");
  expectNoBlockingViolations(loadFailedRetry, "Load failed Retry");
});

test("the dark workspace supports reduced motion, keyboard navigation and a narrow screen", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.setViewportSize({width: 360, height: 800});
  await page.goto("/");
  const skip = page.getByRole("link", {name: "Skip to workspace"});
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  const create = page.getByRole("button", {name: "Create a profile offline"});
  await expect(create).toHaveCSS("transition-duration", "0s");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await create.click();
  const plate = page.getByRole("group", {name: "Layout plate", exact: true});
  await plate.getByRole("button",{name:"FGC",exact:true}).click();
  await expect(page.getByText("Glyph · FGC plate", {exact:true})).toBeVisible();
  await page.getByRole("textbox", {name: "Profile name"}).fill("Layout check");
  await page.getByRole("button", {name:"Create profile", exact:true}).click();
  await page.getByRole("button", {name:"Edit controller inputs"}).click();
  await expect(page.getByRole("group", {name:"FGC plate buttons"})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expectNoBlockingViolations(await analyzePage(page, "axe-narrow-controller.json"), "Narrow controller");
  await page.setViewportSize({width: 320, height: 800});
  for (const name of ["Review", "File / Share"]) {
    await page.getByRole("link", {name, exact: true}).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name).toBe(true);
  }
});
