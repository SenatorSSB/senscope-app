import { expect, type Page, type TestInfo } from "@playwright/test";

// The previous standalone authoring tools remain an explicit diagnostic surface.
// Tests for its guarded exchange, persisted state and revision custody use this entry.
export const authoringDiagnostics = "/?glyphDiagnostics=authoring";

export async function addNamedModifier(page: Page, name: string) {
  await page.getByLabel("Modifier name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Add", exact: true }).click();
}

export async function openNewModifierStudy(page: Page, initial: string | null = "Modifier 1") {
  await page.goto("/");
  await page.getByRole("button", { name: "Reusable modifiers", exact: true }).click();
  await page.getByRole("button", { name: "New reusable modifier design", exact: true }).click();
  if (initial === null) return;
  const name = page.getByLabel("Modifier name", { exact: true });
  const failed = page.getByRole("heading", { name: "Design data could not be loaded" });
  await expect(name.or(failed)).toBeVisible();
  if (await name.isVisible()) await addNamedModifier(page, initial);
}

export async function chooseTaxonomyOption(page: Page, label: string, path: readonly string[], value: string) {
  for (const [index, context] of path.entries()) {
    const level = index === 0 ? "category" : index === 1 ? "context" : `context ${index}`;
    await page.getByRole("group", { name: label + " " + level, exact: true })
      .getByRole("button", { name: context, exact: true }).click();
  }
  if (value) await page.getByRole("group", { name: label, exact: true }).locator(`button[value="${value}"]`).click();
}

export const forwardAttack = ["Attacks", "Standing", "6 - Forward"] as const;
export const standingWalk = ["Grounded movement", "Standing", "Ground"] as const;
export const neutralAttack = ["Attacks", "Standing", "Neutral stick"] as const;

export async function chooseNumericRange(page: Page, goal: string, measure: string, lower: string, upper: string) {
  await chooseTaxonomyOption(page, goal, ["Numeric targets"], "");
  const numeric = page.getByRole("region", {name: `${goal} numeric target`, exact: true});
  await numeric.getByRole("button", {name: measure, exact: true}).click();
  await numeric.getByRole("button", {name: "Within a range", exact: true}).click();
  await numeric.getByLabel(/^Lower bound/).fill(lower);
  await numeric.getByLabel(/^Upper bound/).fill(upper);
}

export async function solveAndApplyModifierCoordinate(
  page: Page,
  info: TestInfo,
) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openNewModifierStudy(page);
  const designer = page.getByRole("region", {
    name: "Smash modifier Designer",
  });
  await page
    .getByRole("button", { name: "Add modifier", exact: true })
    .click();
  await page.getByLabel("Modifier name", { exact: true }).fill("Tilt");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await designer
    .getByRole("button", { name: "6 - Right", exact: true })
    .click();
  const apply = designer.getByRole("button", {
    name: "Apply to Tilt · 6",
    exact: true,
  });
  await expect(apply).toBeDisabled();
  await chooseTaxonomyOption(page, "Goal", standingWalk, "target-semantic-standing-ground-walk");
  await designer.getByRole("button", { name: "Find coordinates" }).click();
  await expect(
    designer.getByText(/coordinates match this query/),
  ).toBeVisible();
  const candidates = designer.getByRole("combobox", {
    name: "Compare candidates",
  });
  await expect(candidates).toHaveValue("0");
  await designer.getByRole("button", { name: "Pin for comparison" }).click();
  await expect(
    designer.getByText("Comparison pins (1)", { exact: true }),
  ).toBeVisible();
  await candidates.selectOption("1");
  const rawX = await designer.getByLabel("X offset", { exact: true }).inputValue();
  const rawY = await designer.getByLabel("Y offset", { exact: true }).inputValue();
  const selected = `(${Number(rawX)+128}, ${Number(rawY)+128})`;
  expect(rawX).toMatch(/^-?\d+$/);
  expect(rawY).toMatch(/^-?\d+$/);
  await expect(designer.getByLabel("Assigned", { exact: true }).getByText("Unassigned", { exact: true })).toBeVisible();
  await expect(designer.getByRole("group", { name: "Raw controller space", exact: true })).toBeVisible();
  await expect(designer.getByRole("group", { name: "Reachable effective output", exact: true })).toHaveCount(0);
  await expect(apply).toBeEnabled();
  const desktop = info.outputPath("A03-designer-1440x900.png");
  await page.screenshot({ path: desktop });
  await info.attach("A03-designer-1440x900", {
    path: desktop,
    contentType: "image/png",
  });

  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(
    designer.getByRole("group",{name:"Input direction"}).getByRole("button",{name:/^6/}),
  ).toHaveAttribute("aria-pressed","true");
  const comparison = designer.getByRole("button", { name: "Show effective output", exact: true });
  await comparison.focus();
  await page.keyboard.press("Space");
  await expect(designer.getByRole("button", { name: "Hide effective output", exact: true })).toBeFocused();
  await expect(designer.getByRole("group", { name: "Reachable effective output", exact: true })).toBeVisible();
  await expect(designer.getByRole("group", { name: "Raw controller space", exact: true })).toBeVisible();
  await expect(
    designer.getByText(`Raw ${selected}`, { exact: true }),
  ).toBeVisible();
  await expect(
    designer.locator(".design-readouts").getByText(/^Effective \(-?\d+, -?\d+\)$/),
  ).toBeVisible();
  await expect(apply).toBeEnabled();
  const compact = info.outputPath("A13-designer-1280x720.png");
  await page.screenshot({ path: compact });
  await info.attach("A13-designer-1280x720", {
    path: compact,
    contentType: "image/png",
  });
  await apply.click();
  await expect(
    designer
      .getByRole("status")
      .filter({ hasText: `Applied to Tilt` }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save locally", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: /^Saved locally$/ }),
  ).toBeVisible();

  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "My Profiles" })
    .click();
  await page.getByRole("button", { name: "Reusable modifiers", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: /^Saved locally · 4 assignments?$/ }),
  ).toHaveCount(1);
  await page.reload();
  await page.getByRole("button", { name: "Reusable modifiers", exact: true }).click();
  await page.getByRole("button", { name: "Open Design", exact: true }).click();
  await page.getByRole("group", { name: "Select modifier" }).getByRole("button", { name: "Tilt", exact: true }).click();
  const direction = (n:number) => designer.getByRole("group",{name:"Input direction"}).getByRole("button",{name:new RegExp("^"+n)});
  await direction(6).click();
  await expect(
    designer.getByText(`Raw ${selected}`, { exact: true }),
  ).toBeVisible();
  await direction(5).click();
  await expect(designer.getByText("Raw (128, 128)", { exact: true })).toBeVisible();
  const originalStudy=page.url();
  await designer.getByLabel("X offset",{exact:true}).fill("13");
  await designer.getByLabel("Y offset",{exact:true}).fill("4");
  await designer.getByRole("button",{name:"Apply to Tilt · 5",exact:true}).click();
  await page.keyboard.press("Control+s");
  await expect.poll(()=>page.url()).not.toEqual(originalStudy);
  await page.reload();
  await expect(direction(5)).toHaveAttribute("aria-pressed","true");
  await expect(designer.getByText("Raw (141, 132)",{exact:true})).toBeVisible();
  await page.goto(originalStudy);
  await expect(designer.getByText("Raw (128, 128)",{exact:true})).toBeVisible();
}
