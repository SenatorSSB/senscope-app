import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { glyphMk6Geometry } from "../src/builder/glyphMk6Geometry";
import { addNamedModifier, chooseNumericRange, chooseTaxonomyOption, forwardAttack, openNewModifierStudy, standingWalk } from "./fixtures/profile-ide-designer";

async function capture(page: Page, info: TestInfo, surface: string) {
  for (const [width, height] of [[1440, 900], [1280, 720]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const name = `${surface}-${width}x${height}`;
    const path = info.outputPath(name + ".png");
    await page.screenshot({ path });
    await info.attach(name, { path, contentType: "image/png" });
  }
}

async function save(page: Page) {
  await page.getByRole("button", { name: "Save locally", exact: true }).click();
  await expect(page.locator(".ide-page-head [role=status]")).toHaveText("Saved locally");
}

async function newProfile(page: Page, name: string) {
  await page.goto("/");
  await page.getByRole("button", { name: /^(New profile|Create a profile offline)$/ }).click();
  await expect(page.getByRole("group", { name: "Ultimate format" })).toHaveCount(0);
  await page.getByLabel("Start with button assignments").uncheck();
  await page.getByLabel("Profile name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Create profile", exact: true }).click();
  await page.getByRole("link", { name: "Controller", exact: true }).click();
}

function inputButton(page: Page, id: string) {
  return page.getByRole("group", { name: "Everything plate buttons" }).getByRole("button", {
    name: new RegExp(`^${id}(?:$| ·)`),
  });
}

test("Standing attacks show the same signed angles as coordinate search", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openNewModifierStudy(page, "Side angles");
  await page.getByLabel("Edit all nine independently").check();
  const preview = page.locator(".design-point-outcome strong");
  const point = async (x: number, y: number, outcome: string) => {
    await page.getByLabel("X offset", { exact: true }).fill(String(x));
    await page.getByLabel("Y offset", { exact: true }).fill(String(y));
    await expect(preview).toContainText(outcome);
  };
  await point(53, -27, "Downward F-Tilt");
  await chooseTaxonomyOption(page, "Color map", ["Attacks", "Standing"], "source:grounded_attacks_standing_forward_left_stick");
  await expect(preview).toContainText("Downward F-Tilt");
  await point(-66, 30, "Upward S-Smash");
  await point(-66, -30, "Downward S-Smash");
  await chooseTaxonomyOption(page, "Goal", forwardAttack, "target-source-backed-grounded-attacks-standing-forward-left-stick-downward-f-tilt");
  await page.getByRole("button", { name: "Find coordinates", exact: true }).click();
  await expect(page.getByText(/5,?280 coordinates match this query/)).toBeVisible();
});

test("Browse map and goal taxonomy and compare complete goal sets", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openNewModifierStudy(page, "Tilt");
  const category = page.getByRole("group", { name: "Goal category", exact: true });
  await expect(category.getByRole("button", { name: "Attacks", exact: true })).toBeVisible();
  await expect(category.getByRole("button", { name: "Upward F-Tilt", exact: true })).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Color map", exact: true })
    .getByRole("button", { name: "Neutral stick", exact: true })).toHaveAttribute("aria-pressed", "true");
  await chooseTaxonomyOption(page, "Goal", forwardAttack, "target-source-backed-grounded-attacks-standing-forward-left-stick-upward-f-tilt");
  await page.getByRole("button", { name: "Add goal", exact: true }).click();
  await chooseTaxonomyOption(page, "Goal 2", standingWalk, "target-semantic-standing-ground-walk");

  const legend = page.locator(".design-outcome-legend");
  await expect(legend.getByRole("list",{name:"Map legend"})).toBeVisible();
  await expect(legend).toContainText("Upward F-Tilt only");
  await expect(legend).toContainText("Walk only");
  await expect(legend).toContainText("All displayed goals match");
  await page.getByRole("button", { name: "Find coordinates", exact: true }).click();
  await expect(page.getByText(/coordinates match this query/)).toBeVisible();
  await page.getByRole("button", { name: "Pin for comparison", exact: true }).click();
  await expect(page.getByRole("heading",{name:"Comparison pins (1)"})).toBeVisible();
  const pin = page.locator(".design-pin");
  await expect(pin).toContainText("Upward F-Tilt · Matches");
  await expect(pin).toContainText("Walk · Matches");

  await chooseTaxonomyOption(page, "Color map", ["Attacks", "Standing"], "source:grounded_attacks_standing_forward_left_stick");
  await expect(legend.getByRole("list",{name:"Map legend"})).toBeVisible();
  await expect(legend.getByRole("listitem").filter({ hasText: /^Upward F-Tilt$/ })).toBeVisible();
  const rawPlot = page.getByRole("group", { name: "Raw controller space", exact: true });
  const effectivePlot = page.getByRole("group", { name: "Reachable effective output", exact: true });
  const slider = page.getByRole("slider", { name: "Map size" });
  await expect(slider).toHaveValue("130");
  const defaultMapWidth = await rawPlot.evaluate(node => node.clientWidth);
  await slider.fill("105");
  await expect(slider).toHaveValue("105");
  await expect.poll(() => rawPlot.evaluate(node => node.clientWidth)).toBeLessThan(defaultMapWidth);
  await slider.fill("130");
  await page.getByRole("button", { name: "Show effective output", exact: true }).click();
  await expect(rawPlot).toBeVisible();
  await expect(effectivePlot).toBeVisible();
  await expect(legend.getByText("Depends on raw offset", { exact: true })).toBeVisible();
  const comparisonMapWidth = await rawPlot.evaluate(node => node.clientWidth);
  await slider.fill("180");
  await expect.poll(() => rawPlot.evaluate(node => node.clientWidth)).toBeGreaterThan(comparisonMapWidth);
  const rawBounds = await rawPlot.boundingBox();
  const effectiveBounds = await effectivePlot.boundingBox();
  expect(rawBounds!.x + rawBounds!.width).toBeLessThan(effectiveBounds!.x);
  expect(rawBounds!.width).toBeCloseTo(effectiveBounds!.width, 0);
  await slider.fill("130");
  await capture(page, info, "design-map");
  await page.getByRole("button",{name:"8 - Up",exact:true}).click();
  await expect(effectivePlot).toBeVisible();
  await expect(page.getByRole("group",{name:"Color map",exact:true}).getByRole("button",{name:"6 - Forward",exact:true})).toHaveAttribute("aria-pressed","true");
  await chooseTaxonomyOption(page, "Color map", ["Aerial movement"], "");
  const airborne = page.getByRole("group", { name: "Color map context", exact: true })
    .getByRole("button", { name: "Airborne", exact: true });
  const aerialMaps = page.getByRole("group", { name: "Color map", exact: true });
  await expect(airborne).toHaveAttribute("aria-pressed", "true");
  await expect(aerialMaps.getByRole("button")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "This context", exact: true })).toHaveCount(0);
  for (const id of [
    "aerial_movement_airborne_run_off_first_4f_left_stick",
    "aerial_movement_general_tap_jump_off_left_stick",
  ]) {
    const map = aerialMaps.locator(`button[value="source:${id}"]`);
    await map.click();
    await expect(map).toHaveAttribute("aria-pressed", "true");
    await expect(airborne).toHaveAttribute("aria-pressed", "true");
    await expect(aerialMaps.getByRole("button")).toHaveCount(2);
  }
  await page.getByRole("checkbox", {name:"Tap Jump"}).check();
  await expect(aerialMaps.getByRole("button")).toHaveCount(2);
  await expect(aerialMaps.locator('button[value="source:aerial_movement_general_tap_jump_on_left_stick"]')).toHaveAttribute("aria-pressed","true");
});

test("Keep map and point outcome dimensions stable on hover", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openNewModifierStudy(page, "Tilt");
  await page.getByRole("button", { name: "6 - Right", exact: true }).click();
  const maps = page.locator(".design-maps");
  const pointOutcome = maps.locator(".design-point-outcome");
  await expect(pointOutcome).toHaveText("Point outcome —");
  const size = () => maps.evaluate(node => [node.clientWidth, node.clientHeight]);
  const idleSize = await size();
  await page.getByLabel("Raw controller coordinate map", { exact: true }).hover({ position: { x: 36, y: 70 } });
  await expect(pointOutcome).not.toHaveText("Point outcome —");
  expect(await size()).toEqual(idleSize);
  await page.getByRole("heading", { name: "Selected offset", exact: true }).hover();
  await expect(pointOutcome).toHaveText("Point outcome —");
  expect(await size()).toEqual(idleSize);
});

test("Show each observed combination when a third goal is added", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openNewModifierStudy(page, "Down tilt");
  await chooseTaxonomyOption(page, "Goal", forwardAttack, "target-source-backed-grounded-attacks-standing-forward-left-stick-d-tilt");
  await page.getByRole("button", { name: "Add goal", exact: true }).click();
  await page.getByRole("checkbox", {name:"Tap Jump"}).check();
  await chooseTaxonomyOption(page, "Goal 2", ["Grounded movement", "Crouching", "General"], "target-crouching-general-tap-jump-on-crawl");
  await page.getByRole("button", { name: "Add goal", exact: true }).click();
  await chooseNumericRange(page, "Goal 3", "Vertical (Y)", "-127", "-80");
  const legend = page.locator(".design-legend-colors");
  for (const goal of ["D-Tilt", "Crawl", "Effective Y -127 to -80"]) await expect(legend).toContainText(goal);
  await expect(legend).toContainText("All displayed goals match");
  await expect(legend).not.toContainText("Some goals match");
});

test("Recommend the forward side for the up-right Short Hop and Upward F-Tilt query", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openNewModifierStudy(page, "Forward tilt");
  const designer = page.getByRole("region", { name: "Smash modifier Designer" });
  await designer.getByRole("button", { name: /^9 - / }).click();
  await page.getByRole("checkbox", {name:"Tap Jump"}).check();
  await chooseTaxonomyOption(page, "Goal", ["Grounded movement", "Dashing", "Dash to Run", "F7 to Run Transition-1"], "");
  await page.getByRole("group", { name: "Goal", exact: true }).getByRole("button", { name: "Short Hop", exact: true }).click();
  await page.getByRole("button", { name: "Add goal", exact: true }).click();
  await chooseTaxonomyOption(page, "Goal 2", forwardAttack, "target-source-backed-grounded-attacks-standing-forward-left-stick-upward-f-tilt");
  await page.getByRole("button", { name: "Find coordinates", exact: true }).click();
  await expect(page.getByText("614 coordinates match this query.", { exact: true })).toBeVisible();
  await expect(page.getByLabel("X offset", { exact: true })).toHaveValue("52");
  await expect(page.getByLabel("Y offset", { exact: true })).toHaveValue("52");
});

test("Expose 15 Specials outcomes, three combined Side-B goals and three maps in Profile IDE Design", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openNewModifierStudy(page, "B specials");
  const situations = ["Standing", "Crouching", "Airborne"];
  const outcomes = ["Down-B", "Neutral-B", "Strong Side-B", "Up-B", "Weak Side-B"];

  for (const situation of situations) {
    await chooseTaxonomyOption(page, "Color map", ["Special attacks", situation], "");
    await expect(page.getByRole("group", { name: "Color map context", exact: true })
      .getByRole("button", { name: situation, exact: true })).toHaveAttribute("aria-pressed", "true");
    const legend = page.locator(".design-outcome-legend");
    await expect(legend.getByRole("list",{name:"Map legend"})).toBeVisible();
    for (const outcome of outcomes) {
      await expect(legend.getByText(outcome, { exact: true })).toBeVisible();
    }
    const weakSideB = legend.getByRole("listitem").filter({ hasText: /^Weak Side-B$/ });
    await expect(weakSideB.locator(".design-zone-swatch")).toHaveCSS("background-color", "rgb(241, 162, 218)");
  }

  const goalCategory = page.getByRole("group", { name: "Goal category", exact: true });
  await goalCategory.getByRole("button", { name: "Special attacks", exact: true }).click();
  const context = page.getByRole("group", { name: "Goal context", exact: true });
  await expect(context.getByRole("button")).toHaveCount(3);
  const goals = page.getByRole("group", { name: "Goal", exact: true });
  const presetIds = new Set<string>();
  for (const situation of situations) {
    await context.getByRole("button", { name: situation, exact: true }).click();
    await expect(goals.getByRole("button")).toHaveCount(6);
    await expect(goals.getByRole("button", {name:"Side-B (either strength)"})).toBeVisible();
    for (const outcome of outcomes) {
      const goal = goals.getByRole("button", { name: outcome, exact: true });
      const id = await goal.getAttribute("value");
      expect(id).toContain(`special-action-selection-${situation.toLowerCase()}-frame-one`);
      presetIds.add(id!);
      await goal.click();
      await expect(goal).toHaveAttribute("aria-pressed", "true");
    }
  }
  expect(presetIds.size).toBe(15);

  await context.getByRole("button", { name: "Crouching", exact: true }).click();
  await goals.getByRole("button", { name: "Weak Side-B", exact: true }).click();
  await page.getByText("Goal requirements and sources", { exact: true }).click();
  const source = page.locator(".design-req").filter({ hasText: "Crouching: Weak Side-B" });
  await expect(source).toContainText("Uses the approved B-special rules and measured left-stick outputs.");
  await expect(page.getByText(/\bframe[ -](?:one|1)\b/i)).toHaveCount(0);
  const downloadEvent = page.waitForEvent("download");
  await source.getByRole("link", { name: "Download source details" }).click();
  const download = await downloadEvent;
  const provenance = JSON.parse(await readFile((await download.path())!, "utf8"));
  expect(provenance).toMatchObject({
    reference: {
      registryId: "special_action_selection_crouching_frame_one_left_stick",
      mapVariantId: "special_action_selection.crouching.frame_one",
    },
    scope: "Special attacks / Crouching / Frame one / LEFT_STICK",
    rule_provenance: { input_frame: 1, owner_decision_path: expect.stringContaining("SPECIAL_ACTION_SELECTION_FRAME_ONE_APPROVAL_2026-11-29.md") },
  });

  const find = page.getByRole("button", { name: "Find coordinates", exact: true });
  await find.click();
  await expect(page.getByText("2,348 coordinates match this query.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add goal", exact: true }).click();
  await page.getByRole("group", { name: "Goal 2 category", exact: true })
    .getByRole("button", { name: "Special attacks", exact: true }).click();
  await page.getByRole("group", { name: "Goal 2 context", exact: true })
    .getByRole("button", { name: "Airborne", exact: true }).click();
  await page.getByRole("group", { name: "Goal 2", exact: true })
    .getByRole("button", { name: "Down-B", exact: true }).click();
  await find.click();
  await expect(page.getByText("242 coordinates match this query.", { exact: true })).toBeVisible();
  await chooseTaxonomyOption(page, "Color map", ["Selected goals"], "together");
  await expect(page.locator(".design-legend-colors")).toContainText("All displayed goals match");
});

test("Select offsets and manage named modifiers from Design", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openNewModifierStudy(page, null);
  await expect(page.getByRole("heading", { name: "Design a modifier" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Modifier 1", exact: true })).toHaveCount(0);
  await addNamedModifier(page, "Tilt");
  const selected = page.getByRole("region", { name: "Selected offset", exact: true });
  await expect(selected.getByLabel("X offset")).toHaveValue("0");
  await selected.getByLabel("X offset").fill("40");
  await selected.getByLabel("Y offset").fill("45");
  await selected.getByRole("button", { name: "Apply to Tilt · 5" }).click();

  await page.getByLabel("Manage Tilt", { exact: true }).click();
  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await page.getByLabel("New modifier name").fill("Forward tilt");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Forward tilt · 5 / Neutral" })).toBeVisible();
  await save(page);
  await page.reload();
  await expect(selected.getByLabel("X offset")).toHaveValue("40");
  await capture(page, info, "design-offset");

  await page.getByLabel("Manage Forward tilt", { exact: true }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Confirm deletion", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Design a modifier" })).toBeVisible();
  await save(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Design a modifier" })).toBeVisible();
});

test("New profiles with assigned buttons also start with reactivating 2IP", async ({page}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^(New profile|Create a profile offline)$/ }).click();
  await page.getByLabel("Start with button assignments").check();
  await page.getByLabel("Profile name", { exact: true }).fill("Assigned axes");
  await page.getByRole("button", { name: "Create profile", exact: true }).click();
  await page.getByRole("link", { name: "Controller", exact: true }).click();
  await page.getByRole("button", { name: "Opposite directions (SOCD)", exact: true }).click();
  for (const axis of ["Left stick X", "Left stick Y", "Right stick X", "Right stick Y"]) {
    await expect(page.getByRole("group", { name: axis, exact: true })
      .getByRole("button", { name: "Second input priority (2IP)", exact: true })).toHaveAttribute("aria-pressed", "true");
  }
});

test("Edit controller actions and inspect SOCD by axis", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await newProfile(page, "Axis settings");
  await expect(page.getByRole("region", {name: "Button lighting"})).toBeVisible();
  await inputButton(page, "MB1").click();
  await expect(inputButton(page, "MB1").locator(".controller-plate-assignment")).toHaveText("≡");
  await expect(page.getByText("Menu button", { exact: true })).toBeVisible();
  await expect(page.getByRole("group", { name: "Game buttons", exact: true })).toHaveCount(0);
  await page.getByText("Button lighting", { exact: true }).click();
  await expect(inputButton(page, "MB1")).toBeDisabled();
  await inputButton(page, "LF4").click();
  await expect(page.getByRole("button", { name: "New modifier", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Digital B", exact: true }).click();
  await expect(inputButton(page, "LF4")).toHaveAccessibleName("LF4 · B");
  await inputButton(page, "LF8").click();
  await page.getByRole("button", { name: "Digital A", exact: true }).click();
  await expect(inputButton(page, "LF8")).toHaveAccessibleName("LF8 · A");

  await page.getByRole("button", { name: "Opposite directions (SOCD)", exact: true }).click();
  const socd = page.getByRole("region", { name: "Opposite directions (SOCD)", exact: true });
  const policy = (axis: string, name: string) => socd.getByRole("group", { name: axis, exact: true })
    .getByRole("button", { name, exact: true });
  for (const axis of ["Left stick X", "Left stick Y", "Right stick X", "Right stick Y"]) {
    await expect(policy(axis, "Second input priority (2IP)")).toHaveAttribute("aria-pressed", "true");
    await expect(policy(axis, "No cleaning")).toHaveCount(0);
    await expect(policy(axis, "Second input priority (2IP)")).toBeEnabled();
    await expect(policy(axis, "Second input priority without reactivation")).toBeEnabled();
  }
  await expect(socd.getByRole("button", { name: "Add opposite pair" })).toHaveCount(0);
  await expect(socd.getByRole("combobox", { name: "First logical input" })).toHaveCount(0);
  await policy("Right stick X", "Right wins").click();
  await expect(policy("Right stick X", "Right wins")).toHaveAttribute("aria-pressed", "true");
  await save(page);
  await page.reload();
  const pane = (name: string) => page.getByRole("navigation", { name: "Profile structure" })
    .getByRole("button", { name, exact: true });
  await pane("Opposite directions (SOCD)").click();
  await expect(policy("Right stick X", "Right wins")).toHaveAttribute("aria-pressed", "true");
  await pane("Inputs").click();
  await inputButton(page, "LF4").click();
  await page.getByRole("button", { name: "Digital B", exact: true }).click();
  await expect(inputButton(page, "LF4")).toHaveAccessibleName("LF4");
  const tile = (name: string) => page.getByRole("region", { name: "Selected physical input" })
    .getByRole("button", { name, exact: true });
  for (const [id, direction] of [["LF3", "Right stick left"], ["LF1", "Right stick right"]] as const) {
    await inputButton(page, id).click();
    await tile(direction).click();
  }
  await inputButton(page, "LF3").click();
  await tile("Digital A").click();
  await tile("Left stick up").click();
  await expect(tile("Right stick right")).toBeDisabled();
  await save(page);
  await page.reload();
  await pane("Opposite directions (SOCD)").click();
  await expect(policy("Right stick X", "Right wins")).toHaveAttribute("aria-pressed", "true");
  await expect(policy("Left stick Y", "Second input priority (2IP)")).toHaveAttribute("aria-pressed", "true");
  await capture(page, info, "controller-socd");

  // Axis policies resolve directions from the current assignments. Other outputs survive cleaning.
  const checkPolicy = async (choice: string, together: string, afterRelease: string) => {
    await policy("Right stick X", choice).click();
    await pane("Inputs").click();
    await page.getByRole("button", { name: "Try holds", exact: true }).click();
    const inspector = page.getByRole("region", { name: "Try holds on the button layout" });
    await inspector.getByRole("button", { name: "Reset scenario" }).click();
    const press = (id: string) => inspector.getByRole("group", { name: "Press or release a button", exact: true })
      .getByRole("button", { name: id, exact: true }).click();
    const output = inspector.getByRole("region", { name: "Controller output" });
    const right = output.getByRole("row", { name: /^Right stick / });
    await press("LF3");
    await expect(right).toContainText("Left 100");
    await press("LF1");
    await expect(right).toContainText(together);
    await expect(output.getByRole("row", { name: "Game buttons Digital A", exact: true })).toBeVisible();
    await expect(output.getByRole("row", { name: "Left stick Up 77", exact: true })).toBeVisible();
    await press("LF1");
    await expect(right).toContainText(afterRelease);
    await inspector.getByRole("button", { name: "Back to editing" }).click();
    await pane("Opposite directions (SOCD)").click();
    await expect(policy("Right stick X", choice)).toHaveAttribute("aria-pressed", "true");
  };
  await checkPolicy("Right wins", "Right 100", "Left 100");
  await checkPolicy("Left wins", "Left 100", "Left 100");
  await checkPolicy("Neutral", "Centered", "Left 100");
  await checkPolicy("Second input priority (2IP)", "Right 100", "Left 100");
  await checkPolicy("Second input priority without reactivation", "Right 100", "Centered");
  await pane("Inputs").click();
  await inputButton(page, "LF3").click();
  await tile("Right stick left").click();
  await expect(tile("Right stick left")).toHaveAttribute("aria-pressed", "false");
  await inputButton(page, "LF2").click();
  await tile("Right stick left").click();
  await pane("Opposite directions (SOCD)").click();
  await expect(policy("Right stick X", "Second input priority without reactivation")).toHaveAttribute("aria-pressed", "true");
});

test("Apply multiple game buttons and independent stick directions together", async ({ page }, info) => {
  await newProfile(page, "Multi-output");
  await inputButton(page, "LF4").click();
  const action = (name: string) => page.getByRole("button", { name, exact: true });
  await action("Digital B").click();
  await expect(page.getByLabel("Button color", { exact: true })).toBeEnabled();
  await page.getByLabel("Button color", { exact: true }).fill("#14b8a6");
  await action("Digital Y").click();
  await action("Left stick left").click();
  await expect(action("Left stick right")).toBeDisabled();
  await action("Left stick up").click();
  await action("Right stick left").click();
  await save(page);
  await page.reload();
  await inputButton(page, "LF4").click();
  for (const name of ["Digital B", "Digital Y", "Left stick left", "Left stick up", "Right stick left"]) {
    await expect(action(name)).toHaveAttribute("aria-pressed", "true");
  }
  const button = inputButton(page, "LF4");
  const assignment = button.locator(".controller-plate-assignment");
  const id = button.locator(".controller-plate-id");
  await expect(button).toHaveAccessibleName("LF4 · B+Y · L←↑ · R←");
  const icons = assignment.locator(".controller-plate-game-icons svg");
  await expect(icons).toHaveCount(2);
  for (const [index, name] of ["Digital B", "Digital Y"].entries()) {
    await expect(icons.nth(index).locator("path")).toHaveAttribute("d", (await action(name).locator("path").getAttribute("d"))!);
  }
  await expect(assignment.locator("span")).toHaveText(["", "L←↑", "R←"]);
  await expect(id).toHaveText("LF4");
  const bounds = (await button.boundingBox())!;
  const assignmentBounds = (await assignment.boundingBox())!;
  expect(bounds.width).toBeCloseTo(bounds.height, 0);
  expect(assignmentBounds.y).toBeGreaterThan(bounds.y);
  expect(assignmentBounds.y + assignmentBounds.height).toBeLessThan(bounds.y + bounds.height);
  expect((await id.boundingBox())!.y).toBeGreaterThan(bounds.y + bounds.height);
  await expect(inputButton(page, "LT2").locator(".controller-plate-assignment")).toHaveCount(0);
  await expect.poll(() => button.evaluate(node => getComputedStyle(node, "::before").borderTopColor)).toBe("rgb(20, 184, 166)");
  await capture(page, info, "controller-assignments");
  await page.getByRole("checkbox", { name: "Show button IDs", exact: true }).uncheck();
  await expect(id).toHaveCount(0);
  await expect(button).toHaveAccessibleName("LF4 · B+Y · L←↑ · R←");
  await expect(icons).toHaveCount(2);
});

test("Toggle rainbow lighting on the plate and reopen the profile", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await newProfile(page, "Lighting");
  await inputButton(page, "LF1").click();
  const chooser = page.getByRole("button", { name: "Choose color", exact: true });
  await chooser.click();
  await expect(page.getByRole("region", { name: "Color picker" })).toBeVisible();
  await page.locator(".controller-color-plane").click({ position: { x: 40, y: 30 } });
  await expect.poll(() => inputButton(page, "LF1").evaluate(node =>
    getComputedStyle(node, "::before").borderTopColor)).not.toBe("rgba(0, 0, 0, 0)");
  await page.getByRole("heading", { name: "Button layout", exact: true }).click();
  await expect(page.getByRole("region", { name: "Color picker" })).toHaveCount(0);
  await chooser.click();
  await page.keyboard.press("Escape");
  await expect(chooser).toHaveAttribute("aria-expanded", "false");

  await page.getByRole("group",{name:"Lighting mode"}).getByRole("button",{name:"Rainbow wave"}).click();
  const editing = page.getByRole("button", { name: "Edit lights on layout", exact: true });
  await expect(editing).toHaveAttribute("aria-pressed", "false");
  await expect(inputButton(page, "MB2")).toBeEnabled();
  await editing.click();
  await expect(page.getByText(/Click a button with a light/)).toBeVisible();
  await expect(inputButton(page, "MB1")).toBeEnabled();
  for (const id of ["MB2", "MB3", "MB4", "MB5", "MB6", "MB7"]) {
    await expect(inputButton(page, id)).toBeDisabled();
  }
  await inputButton(page, "LF1").click();
  await inputButton(page, "RF1").click();
  await expect(inputButton(page, "LF1")).toHaveAttribute("aria-pressed", "true");
  await expect(inputButton(page, "RF1")).toHaveAttribute("aria-pressed", "true");
  await save(page);
  await page.reload();
  await expect(editing).toHaveAttribute("aria-pressed", "false");
  await editing.click();
  await expect(inputButton(page, "LF1")).toHaveAttribute("aria-pressed", "true");
  await expect(inputButton(page, "RF1")).toHaveAttribute("aria-pressed", "true");
  await expect(inputButton(page, "LF3")).toHaveAttribute("aria-pressed", "false");
  await inputButton(page, "LF1").click();
  await expect(inputButton(page, "LF1")).toHaveAttribute("aria-pressed", "false");
  await editing.click();
  await expect(inputButton(page, "MB2")).toBeEnabled();
  await inputButton(page, "MB2").click();
  await expect(page.getByRole("heading", { name: "Input · MB2", exact: true })).toBeVisible();
  await capture(page, info, "controller-rgb");
});

test("Keep Glyph IDs closest to their own buttons and clear of other controls", async ({ page }) => {
  await newProfile(page, "Plate spacing");
  await inputButton(page, "LT1").click();
  await page.getByLabel("Button color", { exact: true }).fill("#ee2222");
  await page.getByRole("button", { name: "Apply color to all supported lights", exact: true }).click();
  const thumb = inputButton(page, "LT1");
  await expect(thumb).toHaveAttribute("data-selected", "true");
  await expect.poll(() => thumb.evaluate(node => getComputedStyle(node, "::before").borderTopColor)).toBe("rgb(238, 34, 34)");
  await expect.poll(() => inputButton(page, "MB1").evaluate(node =>
    getComputedStyle(node, "::before").borderTopColor)).toBe("rgb(238, 34, 34)");
  const rings = await thumb.evaluate(node => {
    const light = getComputedStyle(node, "::before");
    const selection = getComputedStyle(node, "::after");
    return {
      light: Number.parseFloat(light.top),
      selection: Number.parseFloat(selection.top),
      color: selection.borderTopColor,
    };
  });
  expect(rings.selection).toBeGreaterThan(rings.light);
  expect(rings.color).toBe("rgb(54, 245, 219)");

  const plate = page.getByRole("group", { name: "Everything plate buttons" });
  for (const width of [3000, 2560, 1920, 1600, 1440, 1280, 1152, 1024, 900]) {
    await page.setViewportSize({ width, height: 900 });
    const result = await plate.evaluate((node, geometry) => {
      const width = node.clientWidth;
      const pxPerUnit = width / geometry.width;
      const buttons = Array.from(node.querySelectorAll("button")).map(button => {
        const bounds = button.getBoundingClientRect();
        const label = button.querySelector(".controller-plate-id")!;
        const light = getComputedStyle(button, "::before");
        const radius = bounds.width / 2 - Number.parseFloat(light.top)
          - Number.parseFloat(getComputedStyle(button).borderTopWidth);
        return {
          id: label.textContent,
          label: label.getBoundingClientRect(),
          x: bounds.x + bounds.width / 2,
          y: bounds.y + bounds.height / 2,
          width: bounds.width,
          radius,
          visibleRadius: light.borderTopColor === "rgba(0, 0, 0, 0)" ? bounds.width / 2 : radius,
        };
      });
      const centers = geometry.centers;
      const origin = buttons[0]!;
      const [originX, originY] = centers[origin.id as keyof typeof centers];
      const centerErrors = buttons.flatMap(({ id, x, y }) => {
        const [expectedX, expectedY] = centers[id as keyof typeof centers];
        return Math.abs(x - origin.x - (expectedX - originX) * pxPerUnit) > 1 ||
          Math.abs(y - origin.y - (expectedY - originY) * pxPerUnit) > 1 ? [id] : [];
      });
      const collisions = buttons.flatMap(({ id, label }, index) => [
        ...buttons.filter(button => {
          const dx = Math.max(label.left - button.x, 0, button.x - label.right);
          const dy = Math.max(label.top - button.y, 0, button.y - label.bottom);
          return Math.hypot(dx, dy) <= button.radius;
        }).map(button => `${id} overlaps ${button.id} ring`),
        ...buttons.slice(index + 1).filter(({ label: other }) =>
          label.left < other.right && label.right > other.left && label.top < other.bottom && label.bottom > other.top)
          .map(other => `${id} overlaps ${other.id} label`),
      ]);
      const distance = (button: typeof buttons[number], label: DOMRect) => Math.hypot(
        button.x - (label.left + label.width / 2), button.y - (label.top + label.height / 2),
      );
      const gameplay = buttons.filter(({ id }) => !id?.startsWith("MB"));
      const misleadingLabels = gameplay.flatMap(button => {
        const own = distance(button, button.label);
        return buttons.filter(other => other !== button).flatMap(other => [
          ...(distance(other, button.label) <= own ? [`${button.id} label nearer ${other.id} button`] : []),
          ...(distance(button, other.label) <= own ? [`${button.id} button nearer ${other.id} label`] : []),
        ]);
      });
      const display = node.querySelector(".controller-plate-display")!.getBoundingClientRect();
      for (const { id, label } of buttons) {
        if (label.left < display.right + 2 && label.right > display.left - 2 &&
            label.top < display.bottom + 2 && label.bottom > display.top - 2) {
          collisions.push(`${id} overlaps the display`);
        }
      }
      return {
        collisions, centerErrors, misleadingLabels,
        lt6Scale: buttons.find(button => button.id === "LT6")!.width / buttons.find(button => button.id === "LT3")!.width,
        misplacedMenuLabels: buttons.filter(({ id, label, y, radius }) =>
          id?.startsWith("MB") && label.bottom >= y - radius).map(({ id }) => id),
        smallerButtons: buttons.filter(button => {
          const capFraction = button.id?.startsWith("MB") ? 0.043 : width >= 640 ? 0.05 : 0.045;
          return button.width / width < capFraction;
        }).map(({ id }) => id),
        ringHits: buttons.flatMap((button, index) => buttons.slice(index + 1)
          .filter(other => Math.hypot(button.x - other.x, button.y - other.y) < button.visibleRadius + other.visibleRadius)
          .map(other => `${button.id} overlaps ${other.id}`)),
      };
    }, glyphMk6Geometry);
    expect(result.lt6Scale, `LT6 arcade cap at ${width}px`).toBeCloseTo(1.25, 2);
    expect(result.collisions, `ID clearance at ${width}px`).toEqual([]);
    expect(result.centerErrors, `physical proportions at ${width}px`).toEqual([]);
    expect(result.misleadingLabels, `nearest labels and buttons at ${width}px`).toEqual([]);
    expect(result.misplacedMenuLabels, `menu IDs above the rings at ${width}px`).toEqual([]);
    expect(result.smallerButtons, `larger button diameters at ${width}px`).toEqual([]);
    expect(result.ringHits, `visible rings separated at ${width}px`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
