import { expect, test, type Page } from "@playwright/test";
import { chooseTaxonomyOption, neutralAttack, openNewModifierStudy, standingWalk } from "./fixtures/profile-ide-designer";

async function chooseGoal(page: Page, row: string, context: readonly string[], label: string) {
  await chooseTaxonomyOption(page, row, context, "");
  await page.getByRole("group", {name: row, exact:true}).getByRole("button", {name:label, exact:true}).click();
}

test("Inspect shield equality on each axis and combine two exclusions with separate grounded uses", async ({page}) => {
  await page.setViewportSize({width: 1490, height: 980});
  await openNewModifierStudy(page, "Shield checks");
  await chooseTaxonomyOption(page, "Color map", ["Shield"], "");
  const legend = page.getByRole("list", {name:"Map legend"});
  await expect(legend.getByRole("listitem")).toHaveCount(4);
  await expect(legend.locator(".design-zone-swatch")).toHaveCount(4);
  await expect(legend.getByRole("listitem")).toHaveText(["Neither", "Roll", "Spot dodge", "Spot dodge and roll"]);
  await expect(page.getByText("Spot dodge wins over roll when both are available.", {exact: true})).toBeVisible();
  await expect(page.locator(".design-maps")).not.toContainText(/Pikachu|threshold|left_stick:/);
  const readouts = page.locator(".design-readouts");
  const height = await readouts.evaluate(node => node.clientHeight);
  const canvas = page.getByLabel("Raw controller coordinate map", {exact:true});
  const size = await canvas.boundingBox();
  await canvas.hover({position:{x: size!.width * .9, y: size!.height * .9}});
  await expect(page.getByRole("group", {name:"Hover", exact:true})).toContainText("Spot dodge and roll");
  expect(await readouts.evaluate(node => node.clientHeight)).toBe(height);
  const preview = page.getByRole("group", {name:"Preview", exact:true});
  for (const [x,y,effective] of [["54","-60","(84, -97)"],["60","-54","(97, -84)"]] as const) {
    await page.getByLabel("X offset", {exact:true}).fill(x!);
    await page.getByLabel("Y offset", {exact:true}).fill(y!);
    await expect(preview).toContainText("Spot dodge and roll");
    await expect(preview).toContainText("Effective " + effective);
  }
  await page.getByRole("button", {name:"Show effective output"}).click();
  await expect(page.getByRole("group", {name:"Reachable effective output"})).toBeVisible();
  await page.getByRole("button", {name:"Hide effective output"}).click();
  await chooseGoal(page, "Goal", ["Shield"], "No roll");
  await expect(page.locator(".design-goal-row")).toContainText("Spot dodges are still allowed.");
  const add = page.getByRole("button", {name:"Add goal",exact:true});
  await add.click();
  await chooseGoal(page, "Goal 2", ["Shield"], "No spot dodge");
  await expect(page.locator(".design-goal-row").nth(1)).toContainText("Rolls are still allowed.");
  const find = page.getByRole("button",{name:"Find coordinates",exact:true});
  await find.click();
  await expect(page.getByText("22,563 coordinates match this query.", {exact:true})).toBeVisible();
  await page.getByRole("button", {name:"Show effective output"}).click();
  await page.getByRole("group", {name:"Reachable effective output"}).press("ArrowUp");
  const checks = page.getByRole("list", {name:"Point matches"});
  await expect(checks.getByText(/^(Matches|Outside zone)$/)).toHaveCount(2);
  await page.getByRole("button", {name:"Hide effective output"}).click();
  await add.click();
  await chooseGoal(page, "Goal 3", standingWalk, "Walk");
  await add.click();
  await chooseGoal(page, "Goal 4", neutralAttack, "F-Tilt");
  await find.click();
  await expect(page.getByText("2,448 coordinates match this query.", {exact:true})).toBeVisible();
  await chooseGoal(page, "Goal 2", ["Shield"], "Roll");
  await find.click();
  await expect(page.getByText("No coordinate meets every goal.", {exact:true})).toBeVisible();
  await page.setViewportSize({width: 430, height: 880});
  await chooseTaxonomyOption(page, "Color map", ["Shield"], "");
  await expect(legend).toContainText("Spot dodge and roll");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(430);
});

test("Shield has one set of direct goals with no intermediate categories", async ({page}) => {
  await openNewModifierStudy(page);
  await chooseTaxonomyOption(page, "Goal", ["Shield"], "");
  const goals = page.getByRole("group", {name: "Goal", exact: true});
  await expect(page.getByRole("group", {name: "Goal context"})).toHaveCount(0);
  const counts = [
    ["Roll", "27,447"], ["Spot dodge", "12,177"], ["Spot dodge and roll", "3,349"],
    ["No roll", "34,740"], ["No spot dodge", "50,010"], ["Avoid both", "22,563"],
  ] as const;
  await expect(goals.getByRole("button")).toHaveText(counts.map(([label]) => label));
  for (const [label, count] of counts) {
    await goals.getByRole("button", {name: label, exact: true}).click();
    await expect(page.locator(".design-goal-row")).not.toContainText(/threshold|≥|≤|Pikachu/i);
    await page.getByRole("button", {name: "Find coordinates", exact: true}).click();
    await expect(page.getByText(count + " coordinates match this query.", {exact: true})).toBeVisible();
  }
});

test("The rest of Design stays usable when a shield asset fails verification", async ({page}) => {
  await page.route(/shield\.left\.v1.*json/, route => route.fulfill({body:"{}"}), {times:1});
  await openNewModifierStudy(page);
  await expect(page.getByText(/Shield data unavailable/)).toBeVisible();
  await expect(page.getByRole("group",{name:"Raw controller space"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Shield",exact:true})).toHaveCount(0);
  await page.getByRole("button",{name:"Retry shield data"}).click();
  await chooseTaxonomyOption(page, "Color map", ["Shield"], "");
  await expect(page.locator(".design-map-title")).toHaveText("Shield");
});

test("Find an edge jump exclusion, a dash exclusion and a combined Side-B", async ({page}) => {
  await openNewModifierStudy(page);
  await page.getByRole("checkbox", {name:"Tap Jump"}).check();
  for (const [context,label,count] of [
    [["Grounded movement","Running","General · Edge"],"No coyote jump","64,243"],
    [["Grounded movement","Standing","Ground"],"No jump","50,266"],
    [["Grounded movement","Dashing","Dash","F15 · Edge"],"No coyote jump","64,243"],
    [["Grounded movement","Dashing","Dash","F16 Onward · Edge"],"No coyote jump","64,243"],
    [["Aerial movement","Airborne","3 - Run Off First 4F"],"No coyote jump","62,174"],
    [standingWalk,"No dash","44,513"],
    [["Special attacks","Standing"],"Side-B (either strength)","26,749"],
  ] as const) {
    await chooseGoal(page,"Goal",context,label);
    await page.getByRole("button",{name:"Find coordinates",exact:true}).click();
    await expect(page.getByText(count + " coordinates match this query.", {exact:true})).toBeVisible();
  }
});

test("Platform fallthrough shares the deeper band with fast fall and ledge avoidance", async ({page}) => {
  await openNewModifierStudy(page);
  const air = ["Aerial movement","Airborne","General"];
  const button = (name: string) => page.getByRole("button", {name,exact:true});
  async function check(count: string) {
    await button("Find coordinates").click();
    await expect(page.getByText(count + " coordinates match this query.", {exact:true})).toBeVisible();
  }
  await chooseGoal(page, "Color map", ["Aerial movement","Airborne"], "General");
  const legend = page.getByRole("list", {name:"Map legend"});
  await expect(legend).toContainText("Platform fallthrough + Don't catch ledge + Fast fall eligible");
  await chooseGoal(page, "Goal", air, "Platform fallthrough");
  await check("18,888");
  await button("Add goal").click();
  await chooseGoal(page, "Goal 2", air, "Allow ledge grab");
  await check("2,402");
  await chooseGoal(page, "Goal 2", air, "Fast fall eligible");
  await check("16,486");
  await chooseGoal(page, "Goal 2", ["Grounded movement","Standing","Platform"], "No platform drop");
  await check("3,061");
  await page.setViewportSize({width:430, height:880});
  await chooseGoal(page, "Goal 2", ["Grounded movement","Standing","Platform"], "Platform drop");
  await check("15,827");
});

test("A setting change cannot silently drop a right-stick exclusion from the goal colors", async ({page}) => {
  await page.goto("/");
  const button = (name:string) => page.getByRole("button",{name,exact:true});
  await button("Create a profile offline").click();
  await page.getByLabel("Profile name", {exact:true}).fill("Right stick goals");
  await button("Create profile").click();
  await page.getByRole("link",{name:"Design",exact:true}).click();
  await button("Base right stick").click();
  const setting = page.getByRole("group",{name:"In-game right-stick setting"});
  await setting.getByRole("button",{name:"Smash",exact:true}).click();
  await chooseTaxonomyOption(page, "Color map", ["Grounded movement"], "");
  await chooseGoal(page,"Goal",["Special attacks","Standing"],"Side-B (either strength)");
  await expect(button("Selected goals")).toHaveAttribute("aria-pressed","true");
  await button("Add goal").click();
  await page.getByRole("checkbox", {name:"Tap Jump"}).check();
  await chooseGoal(page,"Goal 2",["Grounded movement","Standing","Ground"],"No jump");
  await expect(button("Shield")).toHaveCount(0);
  const tap = page.getByRole("checkbox", {name:"Tap Jump"});
  await tap.uncheck();
  await expect(button("No jump")).toHaveCount(0);
  await expect(button("Find coordinates")).toBeDisabled();
  await expect(page.getByText(/needs Tap Jump off/)).toHaveCount(0);
  await expect(page.getByText(/needs Tap Jump on for this goal/)).toBeVisible();
  await tap.check();
  await expect(button("No jump")).toHaveAttribute("aria-pressed","true");
  await expect(button("Find coordinates")).toBeEnabled();
  await setting.getByRole("button",{name:"Tilt",exact:true}).click();
  await expect(page.getByText(/^Goal colors are paused/)).toBeVisible();
  await expect(page.getByText("Selected goals together", {exact:true})).toHaveCount(0);
  await expect(button("Find coordinates")).toBeDisabled();
  await setting.getByRole("button",{name:"Special",exact:true}).click();
  await expect(page.getByText(/^Goal colors are paused/)).toHaveCount(0);
  await button("Find coordinates").click();
  await expect(page.getByText(/coordinates match this query\./)).toBeVisible();
});

test("Remove first, unfinished, last and numeric goals without losing a neighboring draft", async ({page}) => {
  await openNewModifierStudy(page);
  const button = (name:string) => page.getByRole("button", {name, exact:true});
  const first = button("Remove goal 1");
  const find = button("Find coordinates");
  const categories = page.getByRole("group",{name:"Goal category",exact:true});
  await chooseTaxonomyOption(page, "Color map", ["Shield"], "");
  await chooseTaxonomyOption(page, "Goal", ["Attacks"], "");
  await first.click();
  await expect(categories.locator('[aria-pressed=true]')).toHaveCount(0);
  const mapCategory = page.getByRole("group",{name:"Color map category",exact:true});
  await chooseTaxonomyOption(page, "Color map", ["Aerial movement"], "");
  await chooseGoal(page, "Goal", ["Shield"], "No roll");
  await expect(button("Selected goals")).toHaveAttribute("aria-pressed","true");
  await find.click();
  await expect(page.getByRole("combobox",{name:"Compare candidates"})).toBeVisible();
  await chooseTaxonomyOption(page, "Color map", ["Grounded movement"], "");
  await first.click();
  await expect(mapCategory.getByRole("button",{name:"Shield",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(page.getByRole("combobox",{name:"Compare candidates"})).toHaveCount(0);
  await expect(button("Selected goals")).toHaveCount(0);
  await expect(page.locator(".design-map-title")).toHaveText("Shield");
  await expect(find).toBeDisabled();
  await chooseGoal(page, "Goal", ["Shield"], "No spot dodge");
  await button("Add goal").click();
  await button("Remove goal 2").click();
  await expect(find).toBeEnabled();
  await button("Add goal").click();
  await chooseTaxonomyOption(page,"Goal 2",["Special attacks","Standing"],"");
  await first.click();
  await expect(categories.getByRole("button",{name:"Special attacks"})).toHaveAttribute("aria-pressed","true");
  await expect(find).toBeDisabled();
  await chooseGoal(page,"Goal",["Special attacks","Standing"],"Down-B");
  await button("Add goal").click();
  await chooseTaxonomyOption(page,"Goal 2",["Numeric targets"],"");
  await first.click();
  await expect(page.getByRole("region",{name:"Goal numeric target"})).toBeVisible();
  await first.click();
  await expect(categories.locator('[aria-pressed=true]')).toHaveCount(0);
  await expect(find).toBeDisabled();
});

test("Tap Jump changes the map and compatible goals together and keeps edge-only requirements explicit", async ({page}) => {
  await openNewModifierStudy(page);
  const tap = page.getByRole("checkbox",{name:"Tap Jump",exact:true});
  const button = (name:string) => page.getByRole("button", {name, exact:true});
  const find = button("Find coordinates");
  await expect(tap).not.toBeChecked();
  await chooseGoal(page,"Goal",standingWalk,"Walk");
  await find.click();
  await expect(page.getByRole("combobox",{name:"Compare candidates"})).toBeVisible();
  await chooseTaxonomyOption(page,"Color map",["Grounded movement","Standing"],"");
  const map = page.getByRole("group",{name:"Color map",exact:true});
  await map.getByRole("button",{name:"Ground",exact:true}).click();
  const walk = page.getByRole("group",{name:"Goal",exact:true}).getByRole("button",{name:"Walk",exact:true});
  await expect(button("No jump")).toHaveCount(0);
  await tap.check();
  await expect(walk).toHaveAttribute("aria-pressed","true");
  await expect(walk).not.toHaveAttribute("value", "target-semantic-standing-ground-walk");
  await expect(map.locator('[aria-pressed=true]')).toHaveAttribute("value", /tap_jump_on/);
  await expect(page.getByRole("combobox",{name:"Compare candidates"})).toHaveCount(0);
  await expect(button("No jump")).toBeVisible();
  await chooseTaxonomyOption(page, "Color map", ["Grounded movement","Running"], "");
  await map.getByRole("button", {name:"General · Edge", exact:true}).click();
  await tap.uncheck();
  await expect(page.getByText(/General · Edge needs Tap Jump on/)).toBeVisible();
  await expect(button("General · Edge")).toHaveCount(0);
  await tap.check();
  await expect(map.getByRole("button", {name:"General · Edge", exact:true})).toHaveAttribute("aria-pressed","true");
  await button("Add goal").click();
  await chooseGoal(page,"Goal 2",["Grounded movement","Running","General · Edge"],"No coyote jump");
  await expect(find).toBeEnabled();
  await tap.uncheck();
  await expect(walk).toHaveAttribute("value", "target-semantic-standing-ground-walk");
  await expect(walk).toHaveAttribute("aria-pressed","true");
  await expect(page.getByText(/needs Tap Jump on for this goal/)).toBeVisible();
  await expect(button("Selected goals")).toHaveCount(0);
  await expect(find).toBeDisabled();
  await tap.check();
  await expect(button("No coyote jump")).toHaveAttribute("aria-pressed","true");
  await expect(find).toBeEnabled();
  await tap.uncheck();
  await button("Remove goal 2").click();
  await expect(find).toBeEnabled();
  await find.click();
  await expect(page.getByRole("combobox",{name:"Compare candidates"})).toBeVisible();
});
