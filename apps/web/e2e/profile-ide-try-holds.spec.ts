import { test, expect } from "@playwright/test";

test("Try an imported hold and open the winning assignment when two layout rules overlap", async ({page}) => {
  await page.goto("/");
  await page.getByRole("button", {name:/^(New profile|Create a profile offline)$/}).click();
  await page.getByLabel("Start with button assignments").uncheck();
  await page.getByLabel("Profile name", {exact:true}).fill("Overlapping holds");
  await page.getByRole("button", {name:"Create profile", exact:true}).click();
  await page.getByRole("link", {name:"Controller", exact:true}).click();
  await page.getByRole("button", {name:"Advanced authoring",exact:true}).click();
  await page.getByText("Native authoring source",{exact:true}).click();
  const field = page.getByRole("textbox", {name:"ABI3 source",exact:true});
  const source = JSON.parse(await field.inputValue());
  source.predicates.push(
    {name:"p1",all:["original:LT3","original:RF3"],any:[],none:["original:LF4"]},
    {name:"p2",all:["condition:p1"],any:[],none:[]});
  const empty = {directions:[],digital:[],modifier:null};
  source.groups.push({physical:"RF1",base:{...empty,digital:["buttonA"]},overrides:[
    {predicate:"p2",priority:0,bundle:{...empty,digital:["buttonX"]}},
    {predicate:"p1",priority:1,bundle:empty}
  ]});
  await field.fill(JSON.stringify(source));
  await page.getByRole("button", {name:"Apply source"}).click();
  await expect(page.getByRole("button", {name:"Apply source"})).toBeDisabled();
  await page.getByRole("button", {name:"Inputs",exact:true}).click();
  const layouts = page.getByRole("group",{name:"Button layouts"});
  const diagram = page.getByRole("group",{name:/plate buttons$/});
  await layouts.getByRole("button",{name:"Base",exact:true}).scrollIntoViewIfNeeded();
  const diagramInDocument = () => diagram.evaluate(node => {
    const {x, y, width, height} = node.getBoundingClientRect();
    return {x:x + window.scrollX, y:y + window.scrollY, width, height};
  });
  const baseBounds = await diagramInDocument();
  expect((await layouts.getByRole("button",{name:"Base",exact:true}).boundingBox())?.height).toBeLessThan(32);
  await layouts.getByRole("button",{name:"LT3 + RF3 · p1"}).click();
  const activation = page.getByRole("region",{name:"Selected sublayer activation"});
  await expect(page.getByRole("complementary",{name:"Workspace navigation"}).getByRole("navigation",{name:"Profile structure"})).toBeVisible();
  expect(await diagramInDocument()).toEqual(baseBounds);
  await expect(activation.getByRole("button",{name:"Edit holds",exact:true})).toBeVisible();
  await expect(activation.locator("dl > div").filter({hasText:"Blocked by"}).locator("kbd")).toHaveText("LF4");
  await page.getByRole("button",{name:"Try this rule with other holds"}).click();
  const output = page.getByRole("region",{name:"Controller output"});
  await expect(output.getByRole("row",{name:/^Held on Glyph/})).toContainText(/RF3.*LT3|LT3.*RF3/);
  const winner = page.getByRole("table",{name:"Which assignment wins?"}).getByRole("row",{name:/^RF1 /});
  await expect(winner).toContainText("Empty");
  await expect(winner.getByRole("cell",{name:"X",exact:true})).toBeVisible();
  await winner.getByRole("button",{name:"RF1 assignment · p2"}).click();
  await expect(layouts.getByRole("button",{name:"RF1 assignment · p2"})).toHaveAttribute("aria-pressed","true");
  await expect(page.getByRole("heading",{name:"Input · RF1"})).toBeFocused();
});

test("Select a button, try ordered holds, and replay a saved check after a layout change", async ({page}) => {
  await page.goto("/");
  await page.getByRole("button", {name:/^(New profile|Create a profile offline)$/}).click();
  await page.getByLabel("Profile name", {exact:true}).fill("Layout checks");
  await page.getByRole("button", {name:"Create profile", exact:true}).click();
  await page.getByRole("link", {name:"Controller", exact:true}).click();
  const plate = page.getByRole("group", {name:/plate buttons$/});
  await plate.getByRole("button", {name:/^LF2 ·/}).click();
  await expect(page.getByRole("heading", {name:"Input · LF2"})).toBeVisible();
  await expect(page.getByRole("region", {name:"Button lighting",exact:true})).toBeVisible();
  await page.getByRole("button", {name:"Try holds", exact:true}).click();
  await plate.getByRole("button", {name:"LF1", exact:true}).click();
  await plate.getByRole("button", {name:"RF1", exact:true}).click();
  const output = page.getByRole("region", {name:"Controller output"});
  await expect(output.getByRole("row", {name:"Left stick Right 67",exact:true})).toBeVisible();
  await expect(output.getByRole("row", {name:"Game buttons Digital A",exact:true})).toBeVisible();
  await page.getByRole("button", {name:"Release all", exact:true}).click();
  await expect(output.getByRole("row", {name:"Game buttons None",exact:true})).toBeVisible();
  await page.getByRole("button", {name:"Save sequence as a check"}).click();
  await page.getByLabel("Check name").fill("Run and attack");
  await page.getByRole("button", {name:"Save check", exact:true}).click();
  await expect(page.getByRole("region", {name:"Saved checks"})).toContainText("Run and attack · Passed");
  await plate.getByRole("button", {name:"RF1", exact:true}).click();
  await page.getByText("Why this output?", {exact:true}).click();
  await page.getByRole("button", {name:"Edit RF1 in Base"}).click();
  await expect(page.getByRole("heading", {name:"Input · RF1"})).toBeFocused();
  await page.getByRole("button", {name:"Digital A", exact:true}).click();
  await page.getByRole("button", {name:"Try holds", exact:true}).click();
  await expect(plate.getByRole("button", {name:"RF1", exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(output.getByRole("row", {name:"Game buttons None",exact:true})).toBeVisible();
  await page.getByRole("button", {name:"Back to editing"}).click();
  await page.getByRole("button", {name:"Save locally", exact:true}).click();
  await page.getByRole("link", {name:"Review", exact:true}).click();
  await page.reload();
  const checks = page.getByRole("region", {name:"Saved checks"});
  await expect(checks).toContainText("Run and attack · Changed at step 2");
  await expect(checks).toContainText("expected Digital A · now No buttons");
  await checks.getByRole("button", {name:"Inspect changed step"}).click();
  await expect(plate.getByRole("button", {name:"RF1", exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(plate.getByRole("button", {name:"LF1", exact:true})).toHaveAttribute("aria-pressed","true");
  await checks.getByRole("button", {name:"Remove check Run and attack"}).click();
  await expect(checks).not.toContainText("Changed at step");
});
