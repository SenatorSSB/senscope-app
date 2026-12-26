import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { chooseNumericRange } from "./fixtures/profile-ide-designer";

async function chooseScenarioInputs(page:Page, inputs:string[]) {
  const picker = page.getByRole("group", {name:"Scenario inputs",exact:true});
  const selected = await picker.getByRole("button", {pressed:true}).evaluateAll(buttons =>
    buttons.map(button => button.getAttribute("aria-label") ?? button.textContent ?? ""));
  for (const id of new Set([...selected, ...inputs])) {
    if (selected.includes(id) !== inputs.includes(id)) await picker.getByRole("button", {name:id, exact:true}).click();
  }
}

async function create(page: Page, name: string, starter = false) {
  await page.goto("/");
  await page.getByRole("button", { name: /^(New profile|Create a profile offline)$/ }).click();
  await expect(page.getByText("Advanced setup",{exact:true})).toBeVisible();
  await expect(page.getByRole("group",{name:"Ultimate format"})).toBeHidden();
  if (!starter) await page.getByLabel("Start with button assignments").uncheck();
  await page.getByLabel("Profile name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Create profile", exact: true }).click();
  await expect(page.getByRole("heading", { name: name + " — Overview" })).toBeVisible();
}

test("A new Ultimate profile can move both sticks with its starter buttons", async ({page}) => {
  await create(page, "Starter", true);
  await page.getByRole("link", {name:"Review", exact:true}).click();
  const plate = page.getByRole("group", {name:/plate buttons$/});
  await plate.getByRole("button", {name:"LF1", exact:true}).click();
  await plate.getByRole("button", {name:"RT5", exact:true}).click();
  await plate.getByRole("button", {name:"RF1", exact:true}).click();
  const outputs = page.getByRole("region", {name:"Controller output"});
  await expect(outputs.getByRole("row",{name:"Left stick Right 67",exact:true})).toBeVisible();
  await expect(outputs.getByRole("row",{name:"Right stick Up 100",exact:true})).toBeVisible();
  await expect(outputs.getByRole("row",{name:"Game buttons Digital A",exact:true})).toBeVisible();
  await plate.getByRole("button", {name:"LT1", exact:true}).click();
  await plate.getByRole("button", {name:"RF6", exact:true}).click();
  await page.getByText("Step-by-step diagnostics", {exact:true}).click();
  await expect(page.getByRole("row", {name:"Analog trigger bytes L 254 · R 254",exact:true})).toBeVisible();
});

test("Scenario outputs stay beside the plate and keep their positions as held inputs change", async ({page}) => {
  await page.setViewportSize({width:1600,height:950});
  await create(page,"Output layout",true);
  await page.getByRole("link",{name:"Controller",exact:true}).click();
  await page.getByRole("button",{name:"Rules & conditions",exact:true}).click();
  await page.getByText("Test these rules",{exact:true}).click();
  const inspector = page.getByRole("region",{name:"Scenario inspector"});
  const plate = inspector.getByRole("group",{name:"Press or release a button",exact:true});
  const table = inspector.getByRole("table",{name:"What Glyph would send",exact:true});
  const plateBox = await plate.boundingBox();
  const tableBox = await table.boundingBox();
  expect(plateBox && tableBox && tableBox.x >= plateBox.x + plateBox.width - 1).toBe(true);
  const rowOffsets = () => table.getByRole("row").evaluateAll(rows => rows.map(row =>
    Math.round(row.getBoundingClientRect().top - row.closest("table")!.getBoundingClientRect().top)));
  const before = await rowOffsets();
  for (const id of ["RF1","RF2","RF3","RF4","RF5","RF6","RF7","RF8","RF11","RF12","RF13","RF14","RF15"]) {
    await plate.getByRole("button",{name:id,exact:true}).click();
  }
  await expect(table.getByRole("row",{name:/^Held on Glyph/})).toContainText("RF15");
  expect(await rowOffsets()).toEqual(before);
  await page.setViewportSize({width:390,height:844});
  const narrowPlate = await plate.boundingBox();
  const narrowTable = await table.boundingBox();
  expect(narrowPlate && narrowTable && narrowTable.y >= narrowPlate.y + narrowPlate.height - 1).toBe(true);
  expect(await inspector.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
});

test("A D-pad hold can be assigned, tested and removed from the button layout", async ({page}) => {
  await create(page, "D-pad hold", true);
  const plate = page.getByRole("group", {name: /plate buttons$/});
  const tile = page.getByRole("button", {name: "Left stick → D-pad", exact: true});
  await page.getByRole("link", {name: "Controller", exact: true}).click();
  await plate.getByRole("button", {name: "RF13", exact: true}).click();
  await tile.click();
  await expect(tile).toHaveAttribute("aria-pressed", "true");
  await expect(plate.getByRole("button", {name: "RF13 · D-pad", exact: true})).toBeVisible();
  await expect(page.getByRole("combobox",{name:"Use modifier",exact:true})).toHaveCount(0);
  await save(page);

  await page.getByRole("link", {name: "Review", exact: true}).click();
  const outputs = page.getByRole("region", {name: "Controller output"});
  const dpadButton = plate.getByRole("button", {name: "RF13", exact: true});
  await plate.getByRole("button", {name: "LF1", exact: true}).click();
  await expect(outputs.getByRole("row",{name:"Left stick Right 67",exact:true})).toBeVisible();
  await dpadButton.click();
  await expect(outputs.getByRole("row",{name:"D-pad Right",exact:true})).toBeVisible();
  await expect(outputs.getByRole("row",{name:"Left stick Centered",exact:true})).toBeVisible();
  await dpadButton.click();
  await expect(outputs.getByRole("row",{name:"Left stick Right 67",exact:true})).toBeVisible();

  await page.getByRole("link", {name: "Controller", exact: true}).click();
  await plate.getByRole("button", {name: "RF13 · D-pad", exact: true}).click();
  await tile.click();
  await expect(plate.getByRole("button", {name: "RF13", exact: true})).toBeVisible();
  await expect(tile).toHaveAttribute("aria-pressed", "false");
});

test("A blocked RF13 D-pad hold can be simplified, reordered and reassigned from Inputs", async ({page}) => {
  await create(page,"Conditional D-pad",true);
  await advancedController(page);
  await page.getByText("Native authoring source",{exact:true}).click();
  const field = page.getByRole("textbox",{name:"ABI3 source",exact:true});
  const source = JSON.parse(await field.inputValue());
  source.predicates.push({name:"DpadHold",all:["original:RF13"],any:[],none:["original:RF7"]});
  source.gates.dpad = "condition:DpadHold";
  source.dpad = {routeToDpad:true,bypassLeftStick:true,suppressLeftStickDigital:true};
  source.assets.Command = [[173,80]];
  source.assets.Rest = [[128,128]];
  source.effects.push(
    {target:"leftStick",priority:4,asset:"Command",when:"original:RF7",xSource:"neutralX",ySource:"neutralY",modifiers:[]},
    {target:"leftStick",priority:18,asset:"Rest",when:"original:RF13",xSource:"neutralX",ySource:"neutralY",modifiers:[]},
  );
  await field.fill(JSON.stringify(source));
  await page.getByRole("button",{name:"Apply source"}).click();
  await expect(page.getByRole("button",{name:"Apply source"})).toBeDisabled();
  await page.getByRole("button",{name:"Inputs",exact:true}).click();
  const layout = page.getByRole("group",{name:/plate buttons$/});
  await layout.getByRole("button",{name:/^RF13 · D-pad$/}).click();
  await page.getByText("D-pad routing condition",{exact:true}).click();
  await page.getByRole("button",{name:"Open D-pad rules",exact:true}).click();
  await expect(page.getByRole("button",{name:"dpad gate",exact:true})).toHaveAccessibleDescription("DpadHold");
  await expect(page.getByText("Digital gates, triggers and D-pad",{exact:true})).toBeFocused();
  await page.getByRole("button",{name:"Inputs",exact:true}).click();
  await page.getByRole("button",{name:"Use RF13 alone for D-pad"}).click();
  const tile = page.getByRole("button",{name:"Left stick → D-pad",exact:true});
  await expect(tile).toBeEnabled();
  await expect(tile).toHaveAttribute("aria-pressed","true");
  const tooltip = "Left stick → D-pad applies in Base and every sublayer. You can assign it to one button per profile.";
  await expect(tile).toHaveAttribute("title",tooltip);
  await expect(tile).toHaveAccessibleDescription(tooltip);
  await page.getByText("Which stick effect wins?",{exact:true}).click();
  await page.getByRole("button",{name:/Move Center left stick for D-pad rule \d+ earlier/}).click();
  await layout.getByRole("button",{name:/^RF14(?: ·|$)/}).click();
  await expect(tile).toHaveAttribute("title",tooltip);
  await tile.click();
  await expect(tile).toHaveAccessibleDescription(tooltip);
  await expect(layout.getByRole("button",{name:/^RF14 .*D-pad/})).toBeVisible();
  await save(page);
  await page.getByRole("link",{name:"Review",exact:true}).click();
  const scenario = page.getByRole("group",{name:"Press or release a button",exact:true});
  for (const id of ["LF1","RF7","RF14"]) await scenario.getByRole("button",{name:id,exact:true}).click();
  const outputs = page.getByRole("region",{name:"Controller output"});
  await expect(outputs.getByRole("row",{name:"D-pad Right",exact:true})).toBeVisible();
  await expect(outputs.getByRole("row",{name:"Left stick Centered",exact:true})).toBeVisible();
});

test("Advanced remaps select physical and logical inputs on the controller plate", async ({page}) => {
  await create(page,"Remap layout");
  await advancedController(page);
  await page.getByText("Input signal remaps",{exact:true}).click();
  const physical = page.getByRole("group",{name:"Remap physical input",exact:true});
  await physical.getByRole("button",{name:"RF14",exact:true}).click();
  await expect(page.getByRole("group",{name:"Remapped signal",exact:true})).toBeVisible();
  await page.getByRole("group",{name:"Remapped signal",exact:true}).getByRole("button",{name:"LF1",exact:true}).click();
  const table = page.getByRole("table",{name:"Configured remaps"});
  await expect(table.getByRole("row",{name:"RF14 LF1 Edit RF14"})).toBeVisible();
  await physical.getByRole("button",{name:"RF15",exact:true}).click();
  await table.getByRole("button",{name:"Edit RF14"}).click();
  await expect(physical.getByRole("button",{name:"RF14",exact:true})).toHaveAttribute("aria-pressed","true");
  await page.getByRole("button",{name:"Use input ID",exact:true}).click();
  await expect(table).toHaveCount(0);
});

test("Guided trigger assignments follow the active sublayer and other held buttons", async ({page}) => {
  await create(page, "Trigger layers");
  await page.getByRole("link", {name: "Controller", exact: true}).click();
  const plate = page.getByRole("group", {name: /plate buttons$/});
  const tile = (trigger: "L" | "R", shoulder: "ZL" | "ZR") => page.getByRole("group", {name: "Game button assignments"})
    .getByRole("button", {name: `GameCube ${trigger} / Switch ${shoulder}`, exact: true});
  for (const id of ["RF1", "RF2"]) {
    await plate.getByRole("button", {name: id, exact: true}).click();
    await tile("L", "ZL").click();
  }
  await page.getByRole("button", {name: "New sublayer from Base", exact: true}).click();
  await page.getByLabel("Layer name", {exact: true}).fill("Right trigger");
  await page.getByRole("button", {name: "Create sublayer", exact: true}).click();
  await plate.getByRole("button", {name: "LT3", exact: true}).click();
  await page.getByRole("button", {name: "Done choosing hold buttons", exact: true}).click();
  await plate.getByRole("button", {name: "RF1 · L", exact: true}).click();
  await tile("L", "ZL").click();
  await tile("R", "ZR").click();
  await save(page);

  await page.getByRole("link", {name: "Review", exact: true}).click();
  await page.getByText("Step-by-step diagnostics", {exact: true}).click();
  const toggle = (id: string) => page.getByRole("group",{name:"Press or release a button",exact:true}).getByRole("button", {name: id, exact: true}).click();
  const report = (l: number, r: number) => expect(page.getByRole("row",{name:`Analog trigger bytes L ${l} · R ${r}`,exact:true})).toBeVisible();
  await toggle("RF1");
  await report(254, 0);
  await toggle("LT3");
  await report(0, 254);
  await toggle("RF2");
  await report(254, 254);
  await toggle("RF1");
  await report(254, 0);

  await page.getByRole("link", {name: "Controller", exact: true}).click();
  await page.getByRole("button", {name: "Remove sublayer", exact: true}).click();
  await expect(page.getByText("Remove this layer’s assignments on RF1.", {exact: true})).toBeVisible();
  await page.getByRole("button", {name: "Confirm removal", exact: true}).click();
  await expect(page.getByRole("group", {name: "Button layouts"}).getByRole("button", {name: "Right trigger", exact: true})).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("Layout blockers and reusable conditions can be authored and tested from the editor", async ({page}) => {
  await create(page, "Alternate hold", true);
  await page.getByRole("link", {name: "Controller", exact: true}).click();
  const plate = page.getByRole("group", {name: /plate buttons$/});
  const button = (name: string) => plate.getByRole("button", {name, exact: true});
  await page.getByRole("button", {name: "New sublayer from Base", exact: true}).click();
  await page.getByLabel("Layer name", {exact: true}).fill("Alternate");
  await page.getByRole("button", {name: "Create sublayer", exact: true}).click();
  await button("RF8").click();
  await button("RF5").click();
  await page.getByRole("button", {name: "Done choosing hold buttons", exact: true}).click();
  const activation = page.getByRole("region",{name:"Selected sublayer activation"});
  const holdRow = activation.locator("dl > div").filter({hasText:"Hold together"});
  const blockerRow = activation.locator("dl > div").filter({hasText:"Blocked by"});
  await expect(holdRow.locator("kbd")).toHaveText(["RF8","RF5"]);
  await expect(blockerRow).toContainText("None");
  await blockerRow.getByRole("button", {name: "Edit blockers", exact: true}).click();
  await button("RF6 · R").click();
  await expect(button("RF6 · R")).toHaveAttribute("aria-pressed", "true");
  await expect(button("RF6 · R")).toHaveCSS("box-shadow", /inset/);
  await expect(button("RF6 · R")).toHaveCSS("color", "rgb(54, 245, 219)");
  await expect(button("RF8")).toHaveAttribute("aria-pressed", "false");
  await expect(button("RF8")).not.toHaveCSS("color", "rgb(54, 245, 219)");
  await page.getByRole("button", {name: "Done choosing blocker buttons", exact: true}).click();
  await expect(blockerRow.locator("kbd")).toHaveText("RF6");
  await button("RF2 · B").click();
  const game = page.getByRole("group", {name: "Game button assignments"});
  await game.getByRole("button", {name: "Digital B", exact: true}).click();
  await game.getByRole("button", {name: "Digital A", exact: true}).click();
  await expect(activation.locator("dl > div").filter({hasText:"Replaces"}).locator("kbd")).toHaveText("RF2");
  await activation.getByRole("button", {name: "Edit in Conditions", exact: true}).click();

  await page.getByRole("button",{name:"Sublayers",exact:true}).click();
  const layerRule = page.getByRole("table", {name: "Sublayer rules"}).getByRole("row", {name: /^Alternate/});
  await expect(layerRule).toContainText(/Hold RF[58] \+ RF[58]/);
  await expect(layerRule).toContainText("Blocked while holding RF6");
  await expect(layerRule).toContainText("RF2");
  await expect(page.getByRole("region", {name: "Priority on shared buttons"})).toHaveCount(0);
  await page.getByRole("button",{name:"Reusable conditions"}).click();
  const editor = page.getByRole("region", {name: "Conditions editor"});
  await expect(editor.getByLabel("Condition to edit")).toHaveValue(/^Layout_/);
  await editor.getByRole("button", {name: "New condition", exact: true}).click();
  await editor.getByLabel("Condition name", {exact: true}).fill("Partner held");
  await editor.getByRole("button", {name: "Create condition", exact: true}).click();
  await editor.getByRole("button", {name:"Choose buttons for Require at least one", exact:true}).click();
  const partners = editor.getByRole("group",{name:"Require at least one layout",exact:true});
  await partners.getByRole("button",{name:"RF5",exact:true}).click();
  await partners.getByRole("button",{name:"RF15",exact:true}).click();
  await editor.getByLabel("Condition to edit").selectOption({label:"Alternate"});
  await editor.getByRole("button", {name: "Remove RF5 held from Require all", exact: true}).click();
  await editor.getByRole("button", {name:"Choose buttons for Require all",exact:true}).click();
  await editor.getByLabel("Add condition to Require all").selectOption({label: "Partner held"});
  await editor.getByLabel("Condition to edit").selectOption({label: "Partner held"});
  await editor.getByRole("button", {name: "Remove condition", exact: true}).click();
  await expect(editor.getByRole("button", {name: "Confirm condition removal", exact: true})).toBeDisabled();
  await editor.getByRole("button", {name: "Alternate", exact: true}).click();
  await expect(editor.getByLabel("Condition to edit")).toHaveValue(/^Layout_/);
  await page.getByRole("button",{name:"Sublayers",exact:true}).click();
  await expect(layerRule).toContainText("All required");
  await expect(layerRule).toContainText("RF8 held + Partner held active");
  await expect(layerRule).toContainText("Blocked by");
  await expect(layerRule).toContainText("RF6 held");

  await page.getByText("Test these rules",{exact:true}).click();
  const outputs = page.getByRole("region", {name: "Controller output"});
  const scenarioButton = (id: string) => page.getByRole("group", {name: "Press or release a button", exact: true})
    .getByRole("button", {name: id, exact: true});
  for (const id of ["RF2","RF8","RF15"]) await scenarioButton(id).click();
  await expect(outputs.getByRole("row",{name:"Watched condition Alternate · Active",exact:true})).toBeVisible();
  await expect(outputs.getByRole("row",{name:"Game buttons Digital A",exact:true})).toBeVisible();
  await scenarioButton("RF6").click();
  await expect(outputs.getByRole("row",{name:"Watched condition Alternate · Inactive",exact:true})).toBeVisible();
  await expect(outputs.getByRole("row", {name:/^Game buttons Digital B/})).toBeVisible();
  await save(page);
  await page.getByRole("link", {name: "Review", exact: true}).click();
  await outputs.getByRole("combobox", {name: "Watch a condition", exact: true}).selectOption({label: "Alternate"});
  for (const id of ["RF2","RF8","RF15"]) await scenarioButton(id).click();
  await expect(outputs.getByRole("row",{name:"Watched condition Alternate · Active",exact:true})).toBeVisible();
});

test("Modifier shortcuts, priority, and cross-stick input save through the visual editors", async ({page}) => {
  await page.setViewportSize({width: 1600, height: 1000});
  await create(page, "Stick maps");
  await page.getByRole("link", {name: "Design", exact: true}).click();
  async function submitMapName(name: string) {
    await page.getByLabel("Modifier name", {exact: true}).fill(name);
    await page.getByRole("button", {name: "Add", exact: true}).click();
  }
  async function pickPoint(x: string, y: string) {
    await page.getByLabel("X offset", {exact: true}).fill(x);
    await page.getByLabel("Y offset", {exact: true}).fill(y);
  }
  await submitMapName("Up map");
  await page.getByRole("button", {name: "8 - Up", exact: true}).click();
  await pickPoint("0", "70");
  await page.getByRole("button", {name: "Apply to Up map · 8", exact: true}).click();
  await page.getByText("Direction tools", {exact: true}).click();
  await expect(page.getByText("Files and sources", {exact:true})).toHaveCount(0);
  const preview = page.getByRole("table", {name: "Outputs after ignoring vertical input"});
  await expect(preview.getByRole("row").nth(2)).toContainText("X 0, Y +70");
  await page.getByRole("group",{name:"Copy applied offsets from"}).getByRole("button",{name:"Down"}).click();
  await expect(preview.getByRole("row").nth(2)).toContainText("2 ↓ Down");
  await page.getByRole("group",{name:"Copy applied offsets from"}).getByRole("button",{name:"Up"}).click();
  await page.getByRole("button", {name: "Use these three offsets for all 9 inputs", exact: true}).click();
  await page.getByRole("button", {name: "Add modifier", exact: true}).click();
  await submitMapName("Fixed map");
  await pickPoint("12", "44");
  const fill = page.getByRole("button", {name: "Set all 9 inputs to this position", exact: true});
  if (!await fill.isVisible()) await page.getByText("Direction tools", {exact: true}).click();
  await fill.click();

  await page.getByRole("link", {name: "Controller", exact: true}).click();
  const plate = page.getByRole("group", {name: /plate buttons$/});
  const maps = page.getByLabel("Use modifier", {exact: true});
  await plate.getByRole("button", {name: "RF6", exact: true}).click();
  await maps.selectOption({label: "Up map"});
  await expect(page.getByText("Which stick effect wins?", {exact: true})).toHaveCount(0);
  await plate.getByRole("button", {name: "RF7", exact: true}).click();
  await maps.selectOption({label: "Fixed map"});
  await page.getByText("Use another stick’s X or Y", {exact: true}).click();
  await page.getByRole("group",{name:"Horizontal input"}).getByRole("button",{name:"Right stick X"}).click();
  await page.getByText("Which stick effect wins?", {exact: true}).click();
  await page.getByRole("button", {name: "Move Fixed map rule 2 earlier", exact: true}).click();
  await expect(page.getByRole("button", {name: "Move Fixed map rule 1 earlier", exact: true})).toBeDisabled();
  await page.getByRole("button", {name: "Rules & conditions", exact: true}).click();
  await page.getByText("Reusable conditions",{exact:true}).click();
  await page.getByRole("button", {name: "New condition", exact: true}).click();
  await page.getByLabel("Condition name", {exact: true}).fill("Shift");
  await page.getByRole("button", {name: "Create condition", exact: true}).click();
  await page.getByRole("button", {name: "Choose buttons for Require all",exact:true}).click();
  await page.getByRole("group", {name:"Require all layout",exact:true}).getByRole("button",{name:"RF8",exact:true}).click();
  await page.getByRole("button", {name: "Inputs", exact: true}).click();
  await page.getByText("When this effect applies", {exact: true}).click();
  const conditions = page.getByRole("group", {name: "Stick effect conditions"});
  await conditions.getByRole("combobox", {name: "Also require a condition", exact: true}).selectOption({label:"Shift"});
  await conditions.getByRole("group",{name:"Left stick X condition"}).getByRole("button",{name:"Must be active"}).click();
  await conditions.getByRole("group",{name:"Right stick X condition"}).getByRole("button",{name:"Must be centered"}).click();
  await save(page);
  await page.getByRole("link", {name: "File / Share"}).click();
  const project = JSON.parse((await download(page, "Export project backup")).toString());
  const source = JSON.parse(project.native_source_text);
  const up = source.effects.find((effect: {priority: number}) => effect.priority === 1);
  const fixed = source.effects.find((effect: {priority: number}) => effect.priority === 0);
  expect([1, 4, 7].map(index => source.assets[up.asset][index])).toEqual([[128,198],[128,198],[128,198]]);
  expect(source.assets[fixed.asset]).toEqual(Array.from({length: 9}, () => [140,172]));
  expect(fixed.xSource).toBe("rsX");
  expect(fixed.when).toBe("condition:" + source.predicates.find((row: {all: string[]}) => row.all.includes("original:RF8")).name);
  expect(fixed.requireAxes).toEqual(["lsHorizontal"]);
  expect(fixed.neutralAxes).toEqual(["rsHorizontal"]);
});

async function advancedController(page: Page) {
  await page.getByRole("link", { name: "Controller", exact: true }).click();
  await page.getByRole("button", { name: "Advanced authoring", exact: true }).click();
}

async function save(page: Page) {
  await page.getByRole("button", { name: "Save locally", exact: true }).click();
  await expect(page.locator(".ide-page-head [role=status]")).toHaveText("Saved locally");
}

async function download(page: Page, button: string) {
  if (button === "Download original bytes") await page.getByText("Original imported files",{exact:true}).click();
  const started = page.waitForEvent("download");
  await page.getByRole("button", { name: button, exact: true }).click();
  return readFile((await (await started).path())!);
}

test("Save and reopen a portable ABI3 project with all nine raw slots", async ({page}) => {
  await create(page, "Nine slots");
  await advancedController(page);
  await page.getByText("Native authoring source", {exact:true}).click();
  const field = page.getByRole("textbox", { name: "ABI3 source", exact: true });
  const source = JSON.parse(await field.inputValue());
  const points = Array.from({length: 9}, (_, i) => [93 + i * 7, 177 - i * 3]);
  source.assets.Asymmetric = points;
  Object.assign(source.effects[0], {asset: "Asymmetric", xSource: "lsX", ySource: "lsY"});
  await field.fill(JSON.stringify(source));
  await page.getByRole("button", { name: "Apply source" }).click();
  await expect(page.getByRole("button", { name: "Apply source" })).toBeDisabled();
  await page.getByText("Coordinate assets", {exact:true}).click();
  await page.getByLabel("Edit asset", {exact:true}).selectOption("Asymmetric");
  points[4] = [143, 111];
  await page.getByLabel("Slot 5 raw X", {exact:true}).fill("143");
  await page.getByLabel("Slot 5 raw Y", {exact:true}).fill("111");
  await expect(page.getByRole("cell", {name:"15, -17", exact:true})).toBeVisible();
  await page.getByRole("button", { name: "Apply source" }).click();
  await expect(page.getByRole("button", { name: "Apply source" })).toBeDisabled();
  await save(page);
  await page.getByRole("link", { name: "File / Share" }).click();
  const bytes = await download(page, "Export project backup");
  const project = JSON.parse(bytes.toString());
  expect(JSON.parse(project.native_source_text).assets.Asymmetric).toEqual(points);
  await page.getByRole("link", { name: "My Profiles", exact: true }).click();
  await page.reload();
  const row = page.getByRole("row", { name: /Nine slots/ });
  await expect(row).toContainText("Ultimate");
  await row.getByRole("button", {name: "Open profile"}).click();
  await advancedController(page);
  await page.getByText("Native authoring source", {exact:true}).click();
  expect(JSON.parse(await field.inputValue()).assets.Asymmetric).toEqual(points);
  await page.getByRole("link", { name: "My Profiles", exact: true }).click();
  await page.getByRole("button", { name: "Open / Import", exact: true }).click();
  const original = Buffer.concat([Buffer.from(" \n"), bytes]);
  await expect(page.getByRole("group",{name:"File type"})).toBeHidden();
  await page.getByLabel("Choose file", {exact:true}).setInputFiles({name:"nine.bin",mimeType:"application/octet-stream",buffer:original});
  const inspected = page.getByRole("region", {name:"Inspected ABI3 project",exact:true});
  await expect(inspected.getByRole("heading", {name:"Nine slots",exact:true})).toBeVisible();
  await inspected.getByRole("button", {name:"Open inspected project",exact:true}).click();
  await page.getByRole("link", { name: "File / Share" }).click();
  expect(await download(page, "Download original bytes")).toEqual(original);
  expect(JSON.parse((await download(page, "Export project backup")).toString())).toEqual(project);
});

test("Opening an ABI3 backup converts only No cleaning axes and preserves the original", async ({page}) => {
  await create(page, "SOCD import");
  await save(page);
  await page.getByRole("link", {name: "File / Share"}).click();
  const project = JSON.parse((await download(page, "Export project backup")).toString());
  const source = JSON.parse(project.native_source_text);
  source.axisPolicies = {lsHorizontal: "off", lsVertical: "last", rsHorizontal: "off", rsVertical: "preferNegative"};
  project.native_source_text = JSON.stringify(source);
  const original = Buffer.from(JSON.stringify(project));
  await page.getByLabel("Choose file", {exact: true}).setInputFiles({name: "socd.json", mimeType: "application/json", buffer: original});
  await page.getByRole("button", {name: "Open inspected project", exact: true}).click();
  await expect(page.getByRole("status").filter({hasText: "Changed “No cleaning” to “Neutral” for Left stick X, Right stick X."})).toBeVisible();

  await page.getByRole("link", {name: "Controller", exact: true}).click();
  await page.getByRole("button", {name: "Opposite directions (SOCD)", exact: true}).click();
  await expect(page.getByRole("group",{name:"Left stick X",exact:true}).getByRole("button",{name:"Neutral",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(page.getByRole("group",{name:"Left stick Y",exact:true}).getByRole("button",{name:"Second input priority (2IP)",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(page.getByRole("group",{name:"Right stick X",exact:true}).getByRole("button",{name:"Neutral",exact:true})).toHaveAttribute("aria-pressed","true");
  const rightY = page.getByRole("group",{name:"Right stick Y",exact:true});
  await expect(rightY.getByRole("button",{name:"Down wins"})).toHaveAttribute("aria-pressed","true");
  await expect(rightY.getByRole("button",{name:"Off",exact:true})).toHaveCount(0);
  await rightY.getByRole("button",{name:"Up wins"}).click();
  await save(page);
  await page.getByRole("link", {name: "File / Share"}).click();
  expect(await download(page, "Download original bytes")).toEqual(original);
  const exported = JSON.parse((await download(page, "Export project backup")).toString());
  expect(JSON.parse(exported.native_source_text).axisPolicies).toEqual({
    lsHorizontal: "neutral", lsVertical: "last", rsHorizontal: "neutral", rsVertical: "preferPositive",
  });
});

test("The output stick chosen during Design assignment follows the destination button", async ({page}) => {
  await create(page,"From Design");
  await page.getByRole("link",{name:"Design",exact:true}).click();
  await page.getByLabel("Modifier name",{exact:true}).fill("Angle");
  await page.getByRole("button",{name:"Add",exact:true}).click();
  await page.getByRole("button",{name:"Assign to a button",exact:true}).click();
  const plate = page.getByRole("group",{name:/plate buttons$/});
  await plate.getByRole("button",{name:"RF6",exact:true}).click();
  const sticks = page.getByRole("group",{name:"Choose a modifier for"});
  await sticks.getByRole("button",{name:"Right stick"}).click();
  await plate.getByRole("button",{name:"RF7",exact:true}).click();
  await expect(page.getByText("Output · Right stick",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Assign Angle to RF7",exact:true}).click();
  await expect(sticks.getByRole("button",{name:"Right stick"})).toHaveAttribute("aria-pressed","true");
  await save(page);
  await page.getByRole("link",{name:"File / Share"}).click();
  const project = JSON.parse((await download(page, "Export project backup")).toString());
  const source = JSON.parse(project.native_source_text);
  const modifier = source.groups.find((group:{physical:string})=>group.physical==="RF7").base.modifier;
  expect(source.effects.find((effect:{modifiers:string[]})=>effect.modifiers.includes(modifier))).toMatchObject({
    target:"rightStick", xSource:"rsX", ySource:"rsY",
  });
});

test("Browsing the other stick keeps the current modifier until a replacement is picked", async ({page}) => {
  await create(page,"Output sticks");
  await page.getByRole("link",{name:"Design",exact:true}).click();
  await page.getByLabel("Modifier name",{exact:true}).fill("Mod3");
  await page.getByRole("button",{name:"Add",exact:true}).click();
  await page.getByRole("link",{name:"Controller",exact:true}).click();
  const plate = page.getByRole("group",{name:/plate buttons$/});
  const pick = (key:string) => plate.getByRole("button",{name:new RegExp("^"+key+"(?: ·|$)")}).click();
  const held = page.getByRole("group",{name:"While held",exact:true});
  const modifier = held.getByLabel("Use modifier",{exact:true});
  const left = held.getByRole("button",{name:"Left stick",exact:true});
  const right = held.getByRole("button",{name:"Right stick",exact:true});
  await pick("RF6");
  await modifier.selectOption({label:"Mod3"});
  await pick("RF7");
  await modifier.selectOption({label:"Mod3"});
  await save(page);
  await right.click();
  await expect(held.getByRole("status")).toContainText("RF7 still uses Mod3 on the left stick");
  await expect(modifier.locator("option:checked")).toHaveText("Choose a right stick modifier");
  await expect(modifier.getByRole("option",{name:/Mod3/})).toHaveCount(1);
  await expect(page.locator(".ide-page-head [role=status]")).toHaveText("Saved locally");
  for (const width of [1440,1024,720]) {
    await page.setViewportSize({width,height:900});
    const gaps = await held.evaluate(field => {
      const blocks = [...field.children].filter(child => child.tagName!=="LEGEND").map(child=>child.getBoundingClientRect());
      return blocks.slice(1).map((current,i)=>current.top-blocks[i]!.bottom);
    });
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(6);
  }
  await modifier.selectOption({label:"Mod3"});
  await expect(held.getByRole("status")).toHaveCount(0);
  await expect(right).toHaveAttribute("aria-pressed","true");
  await pick("RF6");
  await expect(left).toHaveAttribute("aria-pressed","true");
  await pick("RF7");
  await expect(right).toHaveAttribute("aria-pressed","true");
  await save(page);
  await page.getByRole("link",{name:"File / Share"}).click();
  const project = JSON.parse((await download(page, "Export project backup")).toString());
  const source = JSON.parse(project.native_source_text);
  function assigned(key:string) {
    const role = source.groups.find((group:{physical:string})=>group.physical===key).base.modifier;
    return source.effects.find((effect:{modifiers:string[]})=>effect.modifiers.includes(role));
  }
  expect(assigned("RF6")).toMatchObject({target:"leftStick",xSource:"lsX",ySource:"lsY"});
  expect(assigned("RF7")).toMatchObject({target:"rightStick",xSource:"rsX",ySource:"rsY",asset:assigned("RF6").asset});
});

test("A native map can be assigned from Inputs when all sixteen modifier roles are occupied", async ({page}) => {
  await create(page, "16 roles");
  await save(page);
  await page.getByRole("link", {name: "File / Share"}).click();
  const project = JSON.parse((await download(page, "Export project backup")).toString());
  const source = JSON.parse(project.native_source_text);
  source.modifiers = Array.from({length: 16}, (_, index) => "m" + (index + 1));
  source.assets.point1 = [[128, 51]];
  source.effects.push({target: "leftStick", priority: 16, when: "true", modifiers: ["m16"],
    asset: "point1", xSource: "neutralX", ySource: "neutralY"});
  source.groups.push({physical: "RF7", base: {directions: [], digital: [], modifier: "m16"}, overrides: []});
  project.native_source_text = JSON.stringify(source);
  await page.getByLabel("Choose file", {exact: true}).setInputFiles({
    name: "full.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project)),
  });
  await page.getByRole("button", {name: "Open inspected project", exact: true}).click();
  await page.getByRole("link", {name: "Controller", exact: true}).click();
  const plate = page.getByRole("group", {name: /plate buttons$/});
  const map = page.getByLabel("Use modifier", {exact: true});
  const rf7 = plate.getByRole("button", {name: "RF7 · point1", exact: true});
  await expect(rf7).toHaveAccessibleDescription(/Left stick down \(X 0, Y -77\)/);
  await rf7.click();
  await expect(map).toHaveValue("design:point1");
  await plate.getByRole("button", {name: /^RF8(?: ·|$)/}).click();
  await map.selectOption("design:point1");
  await expect(map).toHaveValue("design:point1");
  await save(page);
  await page.getByRole("link", {name: "File / Share"}).click();
  const saved = JSON.parse((await download(page, "Export project backup")).toString());
  const savedSource = JSON.parse(saved.native_source_text);
  expect(savedSource.modifiers).toEqual(source.modifiers);
  expect(savedSource.effects).toEqual(source.effects);
  for (const id of ["RF7", "RF8"]) {
    expect(savedSource.groups.find((group: {physical: string}) => group.physical === id).base.modifier).toBe("m16");
  }
});

test("Inputs compares winning assignments while held and fits D-pad routing in the game button grid", async ({page}) => {
  await create(page,"Hold comparison");
  await save(page);
  await page.getByRole("link",{name:"File / Share"}).click();
  const project = JSON.parse((await download(page,"Export project backup")).toString());
  const source = JSON.parse(project.native_source_text);
  source.predicates = [
    {name:"p1", all:["original:LF4"], any:[], none:[]},
    {name:"p2", all:["condition:p1"], any:[], none:["original:RT3"]},
    {name:"p3", all:[], any:[], none:["original:RT3"]},
    {name:"Pair", all:["original:LF8","original:LF7"], any:[], none:[]},
  ];
  const bundle = (button?:string) => ({digital:button ? [button] : [],directions:[],modifier:null});
  source.groups = [
    {physical:"LF4",base:bundle("buttonB"),overrides:[]},
    {physical:"RF2",base:bundle("buttonB"),overrides:[
      {predicate:"p2",priority:0,bundle:bundle("buttonX")}, {predicate:"p1",priority:1,bundle:bundle()},
    ]},
    {physical:"RF3",base:bundle(),overrides:[{predicate:"p1",priority:0,bundle:bundle("buttonA")}]},
    {physical:"RF4",base:bundle(),overrides:[{predicate:"p3",priority:0,bundle:bundle("buttonY")}]},
  ];
  source.assets.PairCorner = [[195,51]];
  source.effects.push({target:"leftStick",priority:0,asset:"PairCorner",when:"condition:Pair",modifiers:[],xSource:"neutralX",ySource:"neutralY"});
  project.native_source_text = JSON.stringify(source);
  await page.getByLabel("Choose file",{exact:true}).setInputFiles({
    name:"holds.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(project)),
  });
  await page.getByRole("button",{name:"Open inspected project",exact:true}).click();
  await page.getByRole("link",{name:"Controller",exact:true}).click();
  const plate = page.getByRole("group",{name:/plate buttons$/});
  const input = page.getByRole("region",{name:"Selected physical input"});
  await plate.getByRole("button",{name:/^LF4(?: ·|$)/}).click();
  const results = input.getByRole("table",{name:"Results while holding LF4"});
  const heldBehavior = input.getByRole("button",{name:"Preview holds",exact:true});
  await expect(input.getByRole("group",{name:"Game button assignments"})).toBeVisible();
  await expect(results).not.toBeVisible();
  await heldBehavior.click();
  await expect(results).toContainText("RF2 · B → X");
  await expect(results).not.toContainText("p2");
  await expect(input.locator("details details")).toHaveCount(0);
  await page.setViewportSize({width:1512,height:940});
  await heldBehavior.evaluate(element=>element.scrollIntoView({block:"start"}));
  await expect(plate).toBeInViewport({ratio:0.98});
  await expect(results.getByRole("button",{name:/Edit/})).toHaveCount(0);
  await expect(input.locator("select")).toHaveCount(0);
  await input.getByRole("button",{name:"Edit rules",exact:true}).click();
  await expect(input.getByRole("button",{name:/^Test /})).toHaveCount(0);
  await input.getByRole("button",{name:"Edit RF2 in the active sublayer for LF4 + RF2",exact:true}).click();
  await expect(input.getByRole("heading",{name:"Input · RF2"})).toBeFocused();
  await heldBehavior.click();
  await input.getByRole("button",{name:/^Test RF2(?:$|:)/}).click();
  const simulator = page.getByRole("region",{name:"Try holds on the button layout"});
  await expect(simulator).toContainText("Simulation only");
  await expect(simulator.getByRole("button",{name:/^Edit |Explore combinations/})).toHaveCount(0);
  await expect(page.getByRole("region",{name:"Controller output"}).getByRole("row",{name:/^Game buttons/})).toContainText("Digital X");
  await page.getByRole("button",{name:"Back to preview"}).click();
  const layouts = page.getByRole("group",{name:"Button layouts"});
  await input.getByRole("button",{name:"Assignment",exact:true}).click();
  await layouts.getByRole("button",{name:"LF4 · p1",exact:true}).click();
  await plate.getByRole("button",{name:"RF2",exact:true}).click();
  await expect(input.getByText("This button sends nothing when this sublayer wins.")).toBeVisible();
  await expect(input.getByText("Inherited assignment · B")).toBeVisible();
  await expect(input.getByRole("button",{name:"Disable in this sublayer"})).toHaveCount(0);
  await input.getByText("Which sublayer wins on RF2?",{exact:true}).click();
  const order = input.getByRole("table",{name:"Replacement order"});
  await expect(order.getByRole("row").nth(1)).toContainText("X");
  await expect(order.getByRole("row").nth(2)).toContainText("Disabled");
  await input.getByRole("button",{name:"Remove override and inherit"}).click();
  await expect(plate.getByRole("button",{name:"RF2 · B",exact:true})).toBeVisible();
  await input.getByRole("button",{name:"Disable in this sublayer"}).click();
  await expect(input.getByText("This button sends nothing when this sublayer wins.")).toBeVisible();

  const layeredPair = plate.getByRole("button",{name:"LF8 · Stick combination",exact:true});
  await expect(layeredPair.locator(".controller-plate-combo")).toBeVisible();
  await expect(layeredPair).toHaveCSS("background-image","none");
  await layeredPair.click();
  await heldBehavior.click();
  await expect(input.getByText("Example with LF4 already held.")).toBeVisible();
  await input.getByRole("button",{name:/Test LF8 then LF7: Left stick down-right/}).click();
  const output = page.getByRole("region",{name:"Controller output"});
  await expect(output.getByRole("row",{name:/^Left stick/})).toContainText("Right 67 · Down 77");
  await expect(output.getByRole("row",{name:/^Held on Glyph/})).toContainText("LF4");
  await page.getByRole("button",{name:"Back to preview"}).click();
  await layouts.getByRole("button",{name:"Base",exact:true}).click();
  const pairedButton = plate.getByRole("button",{name:/^LF8 · Stick combination/});
  await expect(pairedButton.locator(".controller-plate-combo")).toBeVisible();
  await pairedButton.click();
  await heldBehavior.click();
  const stickTable = input.getByRole("table",{name:"Results while holding LF8"});
  await stickTable.getByRole("button",{name:/Test LF8 then LF7: Left stick down-right/}).click();
  await expect(page.getByRole("region",{name:"Controller output"}).getByRole("row",{name:/^Left stick/})).toContainText("Right 67 · Down 77");
  await page.getByRole("button",{name:"Back to preview"}).click();
  await plate.getByRole("button",{name:/^RT3(?: ·|$)/}).click();
  await heldBehavior.click();
  const blocked = input.getByRole("table",{name:"Results while holding RT3"});
  await expect(blocked).toContainText("RF4 · Y → Unassigned");
  await expect(blocked.getByRole("button",{name:/Edit/})).toHaveCount(0);
  await input.getByRole("button",{name:"Assignment",exact:true}).click();
  const games = input.getByRole("group",{name:"Game button assignments"});
  const dpad = games.getByRole("button",{name:"Left stick → D-pad",exact:true});
  await expect(dpad.locator("svg")).toBeVisible();
  const tooltip = await dpad.getAttribute("title");
  expect(tooltip).toContain("one button per profile");
  await expect(input.getByRole("group",{name:"Game buttons",exact:true})).not.toContainText("every sublayer");
  await expect(games.getByRole("button",{name:"Digital B",exact:true}).locator("svg circle")).toBeAttached();
  const bIcon = plate.getByRole("button",{name:"LF4 · B",exact:true}).locator(".game-control-icon");
  await expect(bIcon).toBeVisible();
  await expect(bIcon.locator("circle, rect")).toHaveCount(0);
  for (const width of [1630,1300,390]) {
    await page.setViewportSize({width,height:900});
    const sizes = await games.getByRole("button").evaluateAll(tiles=>tiles.map(tile=>tile.getBoundingClientRect().height));
    expect(new Set(sizes).size).toBe(1);
    expect(sizes[0]).toBeLessThan(50);
    expect(await games.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await dpad.click();
  await expect(dpad).toHaveAttribute("aria-pressed","true");
  await expect(dpad).toHaveAttribute("title",tooltip!);
  await expect(plate.getByRole("button",{name:/^RT3 · D-pad/}).locator(".game-control-icon")).toBeVisible();
});

test("A migrated Mode modifier uses one name and keeps combination output off the layout", async ({page}) => {
  await create(page, "Mode output");
  await save(page);
  await page.getByRole("link", {name: "File / Share"}).click();
  const project = JSON.parse((await download(page, "Export project backup")).toString());
  const source = JSON.parse(project.native_source_text);
  source.modifiers = ["Mode", "X1"];
  source.assets.ModeDefault = source.assets.BaseLeft.map((point: number[], index: number) => index === 4 ? [128, 169] : point);
  source.assets.MX1 = [[170, 169]];
  source.effects.push(
    {target: "leftStick", priority: 1, when: "true", modifiers: ["Mode", "X1"], asset: "MX1", xSource: "neutralX", ySource: "neutralY"},
    {target: "leftStick", priority: 2, when: "true", modifiers: ["Mode"], asset: "ModeDefault", xSource: "lsX", ySource: "lsY"},
  );
  source.groups.push(
    {physical: "RF8", base: {directions: [], digital: [], modifier: "Mode"}, overrides: []},
    {physical: "LT5", base: {directions: [], digital: [], modifier: "X1"}, overrides: []},
  );
  project.native_source_text = JSON.stringify(source);
  await page.getByLabel("Choose file", {exact: true}).setInputFiles({
    name: "mode-output.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project)),
  });
  await page.getByRole("button", {name: "Open inspected project", exact: true}).click();
  await page.getByRole("link", {name: "Controller", exact: true}).click();
  const plate = page.getByRole("group", {name: /plate buttons$/});
  const rf8 = plate.getByRole("button", {name: "RF8 · Mode", exact: true});
  await expect(rf8.locator(".controller-plate-assignment")).toHaveText("Mode");
  await expect(plate.getByRole("button", {name: "LT5 · X1", exact: true})
    .locator(".controller-plate-assignment")).toHaveText("X1");
  await expect(plate).not.toContainText("MX1");
  await rf8.click();
  const input = page.getByRole("region", {name: "Selected physical input"});
  await expect(input.getByRole("button", {name: "Left stick up", exact: true})).toHaveAttribute("aria-pressed", "false");
  await expect(input.getByLabel("Use modifier")).toHaveValue("design:ModeDefault");
  await expect(input.getByLabel("Use modifier").getByRole("option", {name: "Mode", exact: true})).toHaveCount(1);
  const output = input.getByRole("region", {name: "Stick output when held alone"});
  await expect(output).toContainText("X 0, Y 41");
  await expect(output).toContainText("Mode · Neutral slot (5)");
  await expect(output.getByRole("button")).toHaveCount(0);
  await input.getByRole("button",{name:"Preview holds",exact:true}).click();
  const results = input.getByRole("table",{name:"Results while holding RF8"});
  await expect(results.getByRole("row").filter({hasText:"LT5"})).toContainText("MX1");
  await input.getByRole("button",{name:"Assignment",exact:true}).click();
  await input.getByRole("button", {name: "Edit combinations for Mode", exact: true}).click();
  const combinations = page.getByRole("table", {name: "Modifier combination rules"});
  const row = combinations.getByRole("row", {name: /Mode · RF8 \+ X1 · LT5/});
  await expect(row.getByRole("cell").first()).toHaveText(/^MX1/);
  await page.getByRole("link", {name: "Design", exact: true}).click();
  await expect(page.getByRole("group", {name: "Select modifier", exact: true})
    .getByRole("button", {name: "Mode", exact: true})).toBeVisible();
  await page.getByRole("link", {name: "File / Share", exact: true}).click();
  const saved = JSON.parse((await download(page, "Export project backup")).toString());
  expect(JSON.parse(saved.native_source_text)).toEqual(source);
});

test("Imported stance buttons reveal stick effects and nested layer assignments in Inputs", async ({page}) => {
  await create(page, "Imported stances");
  await save(page);
  await page.getByRole("link", {name: "File / Share"}).click();
  const project = JSON.parse((await download(page, "Export project backup")).toString());
  const source = JSON.parse(project.native_source_text);
  source.predicates = [
    {name: "p1", all: ["original:RF6"], any: [], none: []},
    {name: "p2", all: ["condition:p1", "original:RT1"], any: [], none: ["original:RF8", "original:RT4"]},
    {name: "p3", all: ["original:LF6"], any: [], none: ["original:RF6", "original:RF7", "original:RF8"]},
  ];
  source.gates.dpad = "condition:p3";
  source.dpad.routeToDpad = true;
  source.dpad.bypassLeftStick = true;
  source.assets.point0 = [[128, 205]];
  source.effects.push(
    {target: "leftStick", priority: 5, when: "condition:p1", modifiers: [], asset: "point0", xSource: "neutralX", ySource: "neutralY", skipWhenDpadBypass: true},
    {target: "leftStick", priority: 6, when: "original:RF7", modifiers: [], asset: "BaseLeft", xSource: "lsX", ySource: "neutralY"},
    {target: "leftStick", priority: 7, when: "original:RF8", modifiers: [], asset: "BaseLeft", xSource: "lsX", ySource: "lsY"},
  );
  source.groups.push({physical: "RF1", base: {directions: [], digital: ["buttonA"], modifier: null},
    overrides: [{predicate: "p2", priority: 0, bundle: {directions: [], digital: ["buttonB"], modifier: null}}]});
  project.native_source_text = JSON.stringify(source);
  await page.getByLabel("Choose file", {exact: true}).setInputFiles({
    name: "stances.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project)),
  });
  await page.getByRole("button", {name: "Open inspected project", exact: true}).click();
  await page.getByRole("link", {name: "Controller", exact: true}).click();

  const plate = page.getByRole("group", {name: /plate buttons$/});
  const rules = page.getByRole("region", {name: "Button behavior"});
  await expect(plate.locator("[data-plate-marker]")).toHaveCount(0);
  const rf6 = plate.getByRole("button", {name: "RF6 · L↑",exact:true});
  await expect(rf6).toHaveAccessibleDescription(/Pressed alone · Left stick up \(X 0, Y 77\)/);
  for (const id of ["RF7", "RF8"]) {
    await expect(plate.getByRole("button", {name: id, exact: true})).toHaveAccessibleDescription("Has conditional behavior");
    await expect(plate.getByRole("button", {name: id, exact: true})).toHaveAttribute("data-conditional-only", "true");
  }
  for (const id of ["RF5", "RT4"]) {
    await expect(plate.getByRole("button", {name: id, exact: true})).not.toHaveAttribute("aria-description");
  }
  const customDpad = plate.getByRole("button", {name: "LF6 · D-pad", exact: true});
  await expect(customDpad).toHaveAccessibleDescription("Has conditional behavior");
  await customDpad.click();
  const dpadTile = page.getByRole("button", {name: "Left stick → D-pad", exact: true});
  await expect(dpadTile).toHaveAttribute("aria-pressed", "true");
  await expect(dpadTile).toBeDisabled();
  await page.getByText("D-pad routing condition",{exact:true}).click();
  await expect(page.getByText("Condition · LF6 held and none of (RF6 held, RF7 held, RF8 held)", {exact: true})).toBeVisible();
  await rf6.click();
  await page.getByRole("button",{name:"Edit rules",exact:true}).click();
  await page.getByRole("button",{name:"Browse all rules for RF6"}).click();
  await expect(rules.getByText(/D-pad/)).toHaveCount(0);
  await expect(rules.locator("details")).toHaveCount(0);
  await rules.getByText(/Left stick changes/).click();
  await expect(rules.getByText("Fixed position (0, 77)", {exact: true})).toBeVisible();
  await expect(rules.getByText(/D-pad/)).toHaveCount(0);
  await expect(rules.getByText("Condition · RF6 held", {exact: true})).toBeVisible();
  await rules.getByText(/Related layer rules/).click();
  await expect(rules.getByText("Hold RF6 + RT1 · Release RF8, RT4", {exact:true})).toBeVisible();
  await expect(rules.getByRole("table",{name:"Referenced conditions"})).toBeVisible();
  await expect(rules.getByText("RF6 held", {exact: true})).toBeVisible();
  await rules.getByRole("button", {name: "B — edit RF1 in RF1 assignment · p2", exact: true}).click();
  await expect(page.getByRole("group", {name: "Button layouts"}).getByRole("button", {name: "RF1 assignment · p2", exact: true})).toHaveAttribute("aria-pressed", "true");
  await expect(plate.getByRole("button", {name: "RF1 · B", exact: true})).toBeVisible();
  await plate.getByRole("button", {name: "RF7", exact: true}).click();
  await page.getByRole("button",{name:"Edit rules",exact:true}).click();
  await page.getByRole("button",{name:"Browse all rules for RF7"}).click();
  await rules.getByText(/Left stick changes/).click();
  await expect(rules.getByText("Base left stick uses left stick X and neutral Y", {exact: true})).toBeVisible();
  await expect(rules.getByRole("group",{name:"Stick effect conditions"})).toBeVisible();
  await rules.getByRole("group",{name:"Left stick X condition"}).getByRole("button",{name:"Must be active"}).click();
  await expect(rules.getByText("Active axes required · Left stick X", {exact: true})).toBeVisible();
  await rules.getByRole("button", {name: "Open stick priorities", exact: true}).click();
  await expect(page.getByRole("group",{name:"Show effects for"}).getByRole("button",{name:"Left stick"})).toHaveAttribute("aria-pressed","true");
});

test("Only ABI3 backups can replace an open project, including after a valid inspection", async ({page}) => {
  await create(page, "Keep this profile");
  await page.getByText("File / Share", {exact:true}).click();
  const original = await download(page,"Export project backup");
  const file = page.getByLabel("Choose file", {exact:true});
  await file.setInputFiles({name:"good.json",mimeType:"application/json",buffer:original});
  await expect(page.getByRole("button",{name:"Open inspected project"})).toBeVisible();
  for (const data of [
    {...JSON.parse(original.toString()), format_version:99},
    {...JSON.parse(original.toString()), native_format_version:99},
    JSON.parse(JSON.parse(original.toString()).native_source_text),
    {format:"senscope-glyph-profile-set"}
  ]) {
    await file.setInputFiles({name:"profile.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});
    await expect(page.getByRole("alert").filter({hasText:"Choose an Ultimate ABI3 project backup"}).first()).toBeVisible();
    await expect(page.getByRole("button",{name:"Open inspected project"})).toHaveCount(0);
    expect(await download(page,"Export project backup")).toEqual(original);
  }
  await expect(page.getByText(/Import Profile Set|Legacy profile|File type options/)).toHaveCount(0);
});

test("Create a modern Ultimate profile and edit conditional contribution bundles", async ({page}) => {
  await create(page, "Layered");
  await advancedController(page);
  await page.getByText("Ordered predicates and roles", {exact:true}).click();
  await page.getByLabel("Predicate name", {exact:true}).fill("Mode");
  await page.getByRole("button", {name:"Add predicate"}).click();
  await page.getByRole("button",{name:"Mode all",exact:true}).click();
  await page.getByRole("group",{name:"Mode all layout",exact:true}).getByRole("button",{name:"LT3",exact:true}).click();
  await page.getByLabel("Role name", {exact:true}).fill("Tilt");
  await page.getByRole("button", {name:"Define role"}).click();
  await page.getByRole("group", {name:"Physical input",exact:true}).getByRole("button",{name:"RF1",exact:true}).click();
  await page.getByRole("button", {name:"Assign input"}).click();
  const base = page.getByRole("group", {name:"Base bundle", exact:true});
  await base.getByRole("button",{name:"Digital A",exact:true}).click();
  await base.getByRole("button",{name:"Digital B",exact:true}).click();
  await page.getByRole("button", {name:"Add replacement bundle"}).click();
  const replacement = page.getByRole("group", {name:"Replacement priority 0", exact:true});
  await replacement.getByRole("button",{name:"Left stick up",exact:true}).click();
  await replacement.getByRole("button",{name:"Right stick left",exact:true}).click();
  await replacement.getByRole("button",{name:"Left stick down",exact:true}).click();
  await page.getByRole("button", {name:"Apply source"}).click();
  await expect(page.getByRole("alert")).toContainText("opposite directions");
  await replacement.getByRole("button",{name:"Left stick down",exact:true}).click();
  await replacement.getByLabel("Modifier role", {exact:true}).selectOption("Tilt");
  await page.getByRole("button", {name:"Apply source"}).click();
  await save(page);
  await page.getByRole("link", {name:"Review", exact:true}).click();
  await page.getByText("Step-by-step diagnostics", {exact:true}).click();
  await chooseScenarioInputs(page,["RF1","LT3"]);
  await page.getByRole("button", {name:"Press together"}).click();
  await expect(page.getByRole("table", {name:"Selected bundles"}).getByRole("row", {name:/RF1 Mode · priority 0/})).toContainText("leftStickUp, rightStickLeft, buttonA, buttonB, Tilt");
  await expect(page.getByRole("row", {name:"Active roles Tilt",exact:true})).toBeVisible();
  await page.getByRole("link",{name:"File / Share",exact:true}).click();
  await page.getByText("Download a compiled profile file",{exact:true}).click();
  await page.getByRole("button",{name:"Compile complete profile",exact:true}).click();
  await expect(page.getByRole("button",{name:"Download compiled package"})).toBeEnabled();
  await page.getByRole("link",{name:"Profile settings",exact:true}).click();
  await expect(page.getByLabel("Profile name",{exact:true})).toBeVisible();
  await expect(page.getByRole("group",{name:/Where you’ll play/})).toBeVisible();
  await expect(page.getByRole("spinbutton",{name:"Display rank"})).not.toBeVisible();
  await page.getByText("Advanced settings",{exact:true}).click();
  await expect(page.getByRole("button",{name:"Edit exact name as JSON"})).toBeVisible();
  await page.getByRole("spinbutton",{name:"Display rank"}).fill("22");
  await page.getByRole("link",{name:"File / Share",exact:true}).click();
  await page.getByText("Download a compiled profile file",{exact:true}).click();
  await expect(page.getByRole("button",{name:"Compile complete profile",exact:true})).toBeDisabled();
  await expect(page.getByRole("button",{name:"Download compiled package",disabled:false})).toHaveCount(0);
});

async function loadScenarioSource(page:Page, fixture:string) {
  const bytes = await readFile(new URL("../../../packages/glyph-native/test/fixtures/abi3/" + fixture + ".json", import.meta.url));
  await advancedController(page);
  await page.getByText("Native authoring source", {exact:true}).click();
  await page.getByRole("textbox", {name:"ABI3 source", exact:true}).fill(bytes.toString());
  await page.getByRole("button", {name:"Apply source"}).click();
  await expect(page.getByRole("button", {name:"Apply source"})).toBeDisabled();
}

test("Edit four axis policies and inspect ordered alias handoffs", async ({page}) => {
  await create(page, "Alias order");
  await loadScenarioSource(page, "nr");
  await page.getByText("Axis policies", {exact:true}).click();
  for (const [label, policy] of [["LS horizontal","Last without reactivation"],["LS vertical","Prefer Up"],["RS horizontal","Prefer Left"],["RS vertical","Off"]]) {
    await page.getByRole("group",{name:label!,exact:true}).getByRole("button",{name:policy!,exact:true}).click();
  }
  await expect(page.getByText(/Senscope changes Off to Neutral/)).toBeVisible();
  await save(page);
  await page.getByRole("link", {name:"Review",exact:true}).click();
  await page.getByText("Step-by-step diagnostics", {exact:true}).click();
  async function step(input:string[], action:string) {
    await chooseScenarioInputs(page,input);
    await page.getByRole("button", {name:action,exact:true}).click();
  }
  await step(["RF1","LT3"],"Press together");
  await step(["RF2","LT3"],"Set all held inputs in one step");
  await expect(page.getByRole("row", {name:"Aggregate rising edges None",exact:true})).toBeVisible();
  await expect(page.getByRole("row", {name:"Aggregate falling edges None",exact:true})).toBeVisible();
  await step(["LF3"],"Press together");
  await step(["LF3"],"Release together");
  await expect(page.getByRole("row",{name:/lsHorizontal/})).toContainText("None");
  await expect(page.getByRole("row",{name:/lsHorizontal/}).getByRole("cell").last()).toHaveText("leftStickRight");
  await step(["RF2"],"Release together");
  await step(["RF2"],"Press together");
  await expect(page.getByRole("row",{name:/lsHorizontal/}).getByRole("cell").nth(2)).toHaveText("leftStickRight");
});

test("Trace independent stick effects and mixed coordinate selectors", async ({page}) => {
  await create(page, "Mixed lookup");
  await loadScenarioSource(page,"sparse");
  await page.getByRole("button",{name:"Priorities",exact:true}).click();
  const effects = page.getByRole("region",{name:"Priorities",exact:true});
  const right = effects.getByRole("button",{name:"Right stick",exact:true});
  await right.click();
  await expect(effects.getByText("Usual output",{exact:true})).toBeVisible();
  await expect(effects.getByRole("spinbutton")).toHaveCount(0);
  await expect(effects.getByRole("heading",{name:"Override order"})).toBeVisible();
  const rules = effects.getByRole("table",{name:"Stick override order"});
  const first = rules.locator("tbody tr").first();
  await expect(first).toContainText("Hold Dual (RF4)");
  await expect(first).toContainText("Uses left stick X and right stick Y");
  await first.getByRole("button",{name:/^Move rule 1 down/}).click();
  await expect(first).toContainText("Hold Mixed (RF3)");
  await first.getByRole("button",{name:/^Move rule 1 down/}).click();
  await expect(first).toContainText("Hold Dual (RF4)");
  await rules.getByRole("button",{name:"Edit RF3 in Inputs",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Input · RF3",exact:true})).toBeFocused();
  await page.getByRole("button",{name:"Priorities",exact:true}).click();
  await effects.getByRole("button",{name:"Edit advanced stick rules",exact:true}).click();
  await expect(page.getByRole("region",{name:"Advanced authoring"}).getByText("Stick effects",{exact:true})).toBeFocused();
  await page.getByRole("group",{name:"Effect stick"}).getByRole("button",{name:"Right stick"}).click();
  const mixed = page.getByRole("group", {name:"rightStick · Priority 15",exact:true});
  await mixed.getByLabel("Forbidden roles").selectOption("Empty");
  await mixed.getByLabel("Required active axes").selectOption("rsVertical");
  await mixed.getByRole("group",{name:"Cleaned X selector"}).getByRole("button",{name:"Ignore horizontal"}).click();
  await mixed.getByRole("group",{name:"Cleaned X selector"}).getByRole("button",{name:"Left stick X"}).click();
  await page.getByRole("button", {name:"Apply source"}).click();
  await expect(page.getByRole("button", {name:"Apply source"})).toBeDisabled();
  await page.getByRole("link", {name:"Review",exact:true}).click();
  await page.getByText("Step-by-step diagnostics", {exact:true}).click();
  const winners = page.getByRole("table", {name:"Winning stick effects"});
  const rightWinner = winners.getByRole("row", {name:/^Right stick /});
  const leftWinner = winners.getByRole("row", {name:/^Left stick /});
  await chooseScenarioInputs(page,["LF1","LF5","RT5","RF3"]);
  await page.getByRole("button",{name:"Press together"}).click();
  await expect(rightWinner.getByRole("cell")).toHaveText(["Mixed","15","9","lsX / rsY","(161, 165)","(33, 37)"]);
  await chooseScenarioInputs(page,["LF1"]);
  await page.getByRole("button",{name:"Release together"}).click();
  await expect(rightWinner.getByRole("cell").nth(2)).toHaveText("8");
  await chooseScenarioInputs(page,["LF3"]);
  await page.getByRole("button",{name:"Press together"}).click();
  await expect(rightWinner.getByRole("cell").nth(2)).toHaveText("7");
  await chooseScenarioInputs(page,["RF2"]);
  await page.getByRole("button",{name:"Press together"}).click();
  await expect(rightWinner.getByRole("cell").first()).toHaveText("Grid");
  await page.getByRole("button",{name:"Reset scenario"}).click();
  await chooseScenarioInputs(page,["RF1","RF3","RF4"]);
  await page.getByRole("button",{name:"Press together"}).click();
  await expect(leftWinner.getByRole("cell").nth(1)).toHaveText("1");
  await expect(rightWinner.getByRole("cell").nth(1)).toHaveText("5");
});

test("Inputs edits modifier combinations and previews their automatic priority", async ({page}) => {
  await create(page,"Combination edits");
  await loadScenarioSource(page,"sparse");
  await page.getByRole("button",{name:"Inputs",exact:true}).click();
  await page.getByText("Modifier combinations",{exact:true}).click();
  const combinations = page.getByRole("region",{name:"Modifier combinations"});
  const preview = combinations.getByRole("region",{name:"Combination preview"});
  await combinations.getByRole("button",{name:"Edit combination Low + Dual for Mixed",exact:true}).click();
  await expect(preview.getByRole("status")).toContainText("This combination wins · Mixed");

  const plate = page.getByRole("group",{name:/plate buttons$/}).first();
  await plate.getByRole("button",{name:/^RF3 · Mix/}).click();
  await page.getByRole("button",{name:"Edit combinations for Mixed",exact:true}).click();
  await expect(page.getByRole("group",{name:"Combination output stick"}).getByRole("button",{name:"Right stick"}))
    .toHaveAttribute("aria-pressed","true");
  await combinations.getByRole("button",{name:"Add combination",exact:true}).click();
  const picks = combinations.getByRole("group",{name:"Hold together",exact:true});
  await expect(picks.getByRole("button",{name:"Mixed · RF3",exact:true})).toHaveAttribute("aria-pressed","true");
  await picks.getByRole("button",{name:"Dual · RF4",exact:true}).click();
  const output = combinations.getByRole("group",{name:"Output modifier"});
  await combinations.getByRole("button",{name:"New output modifier",exact:true}).click();
  await expect(output.getByRole("button",{name:"Mod1",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(preview.getByRole("status")).toContainText("This combination wins · Mod1");
  await expect(preview.locator("details")).toHaveCount(0);
  const physical = preview.getByRole("group",{name:"Combination preview buttons"});
  await physical.getByRole("button",{name:"RF4",exact:true}).click();
  await expect(preview.getByRole("status")).toContainText("Another rule wins · Mixed");
  await preview.getByRole("button",{name:"Use example holds",exact:true}).click();
  await combinations.getByRole("button",{name:"Apply combination",exact:true}).click();
  await expect(combinations.getByRole("table",{name:"Modifier combination rules"})).toContainText("Mod1");
  await save(page);
  await page.getByRole("link",{name:"File / Share",exact:true}).click();
  const saved = JSON.parse((await download(page,"Export project backup")).toString());
  const source = JSON.parse(saved.native_source_text);
  const rules = source.effects.filter((effect: {target:string}) => effect.target === "rightStick");
  const newAsset = Object.keys(source.assets).find(key => key.startsWith("Map_") && key.endsWith(Buffer.from("Mod1").toString("base64url")));
  expect(newAsset).toBeDefined();
  expect(source.assets[newAsset!]).toEqual(source.assets.Grid);
  expect(rules.find((effect:{modifiers:string[]}) => effect.modifiers.length === 2)).toMatchObject({
    priority:0, asset:newAsset, modifiers:["Mix","Dual"],
  });
  expect(rules.filter((effect:{modifiers:string[]}) => effect.modifiers.length === 1)
    .map((effect:{priority:number}) => effect.priority).sort((a:number,b:number) => a-b)).toEqual([5,15]);
});

test("Design keeps raw offsets editable when the dataset fetch fails and is retried", async ({page}) => {
  let unavailable = true;
  await page.route(url => /\/manifest(?:-[^/]+)?\.json$/.test(url.pathname),route => unavailable ? route.abort() : route.continue());
  await create(page,"Design recovery");
  await page.getByRole("link",{name:"Design",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Design data could not be loaded"})).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("You can still edit and save stick offsets.");
  await expect(page.getByText(/Failed to fetch manifest artifact/)).not.toBeVisible();
  await page.getByRole("button",{name:"8 - Up",exact:true}).click();
  await page.getByLabel("X offset",{exact:true}).fill("17");
  await page.getByLabel("Y offset",{exact:true}).fill("38");
  await page.getByRole("button",{name:"Apply to Base left stick · 8",exact:true}).click();
  await save(page);
  unavailable = false;
  await page.getByRole("button",{name:"Retry dataset load",exact:true}).click();
  await expect(page.getByText("Raw controller space",{exact:true})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Design data could not be loaded"})).toHaveCount(0);
  await expect(page.getByText("X +17, Y +38",{exact:true}).first()).toBeVisible();
});

// Whole-library device journeys are covered by profile-ide-{guarded-,}management.spec.ts.

test("Edit both ABI3 base sticks directly in Designer", async ({page}) => {
  const geometryRequests: string[] = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname.endsWith("/ssbu-13.0.1-gc-right-stick/geometry.v1.json")) geometryRequests.push(request.url());
  });
  await page.setViewportSize({width:1440,height:940});
  await create(page,"Base sticks");
  await page.getByRole("link",{name:"Design",exact:true}).click();
  const choices = page.getByRole("group",{name:"Select modifier",exact:true});
  await expect(page.getByRole("complementary",{name:"Workspace navigation"}).getByRole("group",{name:"Select modifier"})).toBeVisible();
  await choices.getByRole("button",{name:"Base left stick",exact:true}).click();
  await expect(page.getByRole("region",{name:"Smash goals",exact:true})).toBeVisible();
  const maps = page.getByRole("group",{name:"Color map",exact:true});
  await expect(maps.getByRole("button",{name:"Neutral stick",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(page.locator(".design-point-outcome")).toHaveText("Point outcome No Attack");
  await expect(page.locator(".design-outcome-legend")).toContainText("Jab");
  await expect(maps.getByRole("button",{name:"6 - Forward",exact:true})).toHaveAttribute("aria-pressed","false");
  const directions = page.getByRole("group",{name:"Input direction",exact:true});
  await expect(directions.getByRole("button",{name:"5 - Neutral",exact:true})).toHaveAttribute("data-assigned","true");
  await expect(directions.getByRole("button",{name:"6 - Right",exact:true})).toHaveAttribute("aria-description","Coordinate set");
  await page.getByRole("button",{name:"6 - Right",exact:true}).click();
  const readPixel = (x:number, y:number) => page.getByLabel("Raw controller coordinate map",{exact:true})
    .evaluate((canvas, {x,y}) => [...(canvas as HTMLCanvasElement).getContext("2d")!.getImageData(x,y,1,1).data], {x,y});
  const underlyingPixel = await readPixel(218,127);
  await page.getByLabel("X offset",{exact:true}).fill("90");
  await page.getByRole("button",{name:"Apply to Base left stick · 6",exact:true}).click();
  await expect.poll(() => readPixel(222,127)).toEqual([255,255,255,255]);
  expect(await readPixel(218,127)).toEqual(underlyingPixel);
  await choices.getByRole("button",{name:"Base right stick",exact:true}).click();
  await expect(page.getByText(/^Projection of left-stick rules\./)).toBeVisible();
  await expect(page.getByRole("group",{name:"Raw controller space",exact:true})).toBeVisible();
  await expect(page.getByRole("region",{name:"Smash goals",exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Hide effective output",exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Save as reusable modifier",exact:true})).toHaveCount(0);
  await expect(directions.getByRole("button",{name:"6 - Right",exact:true})).toHaveAttribute("aria-description","Coordinate set");
  const neutral = directions.getByRole("button",{name:"5 - Neutral",exact:true});
  await neutral.click();
  await expect(page.getByLabel("X offset",{exact:true})).toHaveValue("0");
  await expect(page.getByLabel("Y offset",{exact:true})).toHaveValue("0");
  await expect(page.getByRole("button",{name:"Apply to Base right stick · 5",exact:true})).toBeDisabled();
  await expect(neutral).toHaveAttribute("data-assigned","true");
  expect(await neutral.evaluate(button => getComputedStyle(button, "::after").content)).toBe("none");
  await page.getByRole("button",{name:"8 - Up",exact:true}).click();
  await page.getByLabel("Y offset",{exact:true}).fill("60");
  const setting = page.getByRole("group",{name:"In-game right-stick setting",exact:true});
  const preview = page.locator(".design-readouts > div").filter({has:page.getByText("Preview", {exact:true})});
  await expect(page.getByRole("group",{name:"Reachable right-stick effective output",exact:true})).toBeVisible();
  await expect(page.getByText("561 reachable outputs",{exact:true})).toBeVisible();
  await expect(preview.getByText("Effective (0, 71)",{exact:true})).toBeVisible();
  await expect(preview.getByText("Angle 90°",{exact:true})).toBeVisible();
  await expect(preview.getByText("Magnitude 71",{exact:true})).toBeVisible();
  await setting.getByRole("button",{name:"Smash",exact:true}).click();
  await expect(page.getByText("741 reachable outputs",{exact:true})).toBeVisible();
  await expect(preview.getByText("Effective (0, 100)",{exact:true})).toBeVisible();
  await expect(preview.getByText("Angle 90°",{exact:true})).toBeVisible();
  await expect(preview.getByText("Magnitude 100",{exact:true})).toBeVisible();
  const outcome = page.locator(".design-point-outcome");
  await expect(outcome).toHaveText("Gameplay outcome Up Smash");
  const rightRawMap = page.locator("canvas[aria-label='Raw controller coordinate map']");
  await expect.poll(() => rightRawMap.evaluate(canvas =>
    Array.from((canvas as HTMLCanvasElement).getContext("2d")!.getImageData(128, 0, 1, 1).data)
  )).toEqual([0, 0, 153, 255]);
  await setting.getByRole("button",{name:"Special",exact:true}).click();
  await expect(page.getByText("741 reachable outputs · Uses the Smash conversion",{exact:true})).toBeVisible();
  await expect(preview.getByText("Effective (0, 100)",{exact:true})).toBeVisible();
  await expect(maps.getByRole("button",{name:"Mario C-Smash gameplay",exact:true})).toHaveCount(0);
  await expect(outcome).toContainText("Projected outcome");
  const categories = page.getByRole("group",{name:"Color map category",exact:true});
  const contexts = page.getByRole("group",{name:"Color map context",exact:true});
  await categories.getByRole("button",{name:"Special attacks",exact:true}).click();
  await contexts.getByRole("button",{name:"Crouching",exact:true}).click();
  await expect(outcome).toHaveText("Projected outcome Up-B");
  const specialLegend = page.locator(".design-legend-colors li");
  const readSpecialColors = () => specialLegend.evaluateAll(items => items.map(item => ({
    label: item.textContent?.trim(),
    color: getComputedStyle(item.querySelector(".design-zone-swatch")!).backgroundColor,
  })));
  const crouchingColors = await readSpecialColors();
  expect(crouchingColors).toHaveLength(4);
  expect(crouchingColors.find(({label}) => label === "Weak Side-B")?.color).toBe("rgb(242, 165, 189)");
  for (const stick of ["Special", "Smash"]) {
    await setting.getByRole("button",{name:stick,exact:true}).click();
    for (const context of ["Standing", "Crouching", "Airborne"]) {
      await contexts.getByRole("button",{name:context,exact:true}).click();
      await expect(outcome).toHaveText("Projected outcome Up-B");
      expect(await readSpecialColors()).toEqual(crouchingColors);
    }
  }
  await setting.getByRole("button",{name:"Special",exact:true}).click();
  await categories.getByRole("button",{name:"Aerial attacks",exact:true}).click();
  await contexts.getByRole("button",{name:"Richter",exact:true}).click();
  await expect(outcome).toHaveText("Projected outcome Up Air");
  await page.getByText("Color map source",{exact:true}).click();
  await expect(page.getByText("Richter’s angled aerial band uses inferred boundaries.",{exact:true})).toBeVisible();
  await categories.getByRole("button",{name:"Grounded movement",exact:true}).click();
  await page.getByRole("group",{name:"Color map context 2",exact:true}).getByRole("button",{name:"Ground",exact:true}).click();
  await page.getByRole("checkbox", {name:"Tap Jump"}).check();
  await expect(outcome).toHaveText("Projected outcome Full Hop");
  await categories.getByRole("button",{name:"Aerial movement",exact:true}).click();
  await expect(outcome).toHaveText("Matching thresholds Aerial Jump");
  expect(geometryRequests).toHaveLength(1);
  await page.getByRole("button",{name:"Apply to Base right stick · 8",exact:true}).click();
  await save(page);
  await page.reload();
  await expect(page.getByRole("heading",{name:"Base right stick · 8 / Up",exact:true})).toBeVisible();
  await expect(page.getByLabel("Y offset",{exact:true})).toHaveValue("60");
  await expect(neutral).toHaveAttribute("data-assigned","true");
  await expect(directions.getByRole("button",{name:"8 - Up",exact:true})).toHaveAttribute("data-assigned","true");
  await expect(directions.getByRole("button",{name:"6 - Right",exact:true})).toHaveAttribute("aria-description","Coordinate set");
  await page.getByRole("link",{name:"File / Share",exact:true}).click();
  const project = JSON.parse((await download(page,"Export project backup")).toString());
  const source = JSON.parse(project.native_source_text);
  const [left,right] = source.effects;
  expect(left).toMatchObject({target:"leftStick",priority:255,xSource:"lsX",ySource:"lsY",modifiers:[]});
  expect(right).toMatchObject({target:"rightStick",priority:255,xSource:"rsX",ySource:"rsY",modifiers:[]});
  expect(source.assets[left.asset][5]).toEqual([218,128]);
  expect(source.assets[right.asset][7]).toEqual([128,188]);
  expect(source.assets[left.asset][7]).toEqual([128,205]);
  expect(source.assets[right.asset][5]).toEqual([228,128]);
});

test("Right-stick goals explain incompatible outcomes and preview a change without applying it", async ({page}) => {
  await page.setViewportSize({width:1440,height:940});
  await create(page,"C-Stick overlap");
  await page.getByRole("link",{name:"Design",exact:true}).click();
  await page.getByRole("button",{name:"Base right stick",exact:true}).click();
  await page.getByRole("group",{name:"In-game right-stick setting",exact:true}).getByRole("button",{name:"Smash",exact:true}).click();
  const group = (name: string) => page.getByRole("group",{name,exact:true});
  await group("Goal category").getByRole("button",{name:"Grounded attacks",exact:true}).click();
  await group("Goal context 2").getByRole("button",{name:"Mario C-Smash gameplay",exact:true}).click();
  await group("Goal").getByRole("button",{name:"Up Smash",exact:true}).click();
  await page.getByRole("button",{name:"Add goal",exact:true}).click();
  await group("Goal 2 category").getByRole("button",{name:"Special attacks",exact:true}).click();
  await group("Goal 2 context").getByRole("button",{name:"Standing",exact:true}).click();
  const down = group("Goal 2").getByRole("button",{name:"Down-B",exact:true});
  await down.click();
  const assigned = await group("Assigned").or(group("Default")).innerText();
  await page.getByRole("button",{name:"Find coordinates",exact:true}).click();
  await expect(page.getByText("At most 1 of 2 requirements match at one offset.",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:/^Preview without Down-B/}).click();
  await expect(page.getByLabel("Map legend").getByText("Up Smash",{exact:true})).toBeVisible();
  await expect(group("Reachable right-stick effective output")).toBeVisible();
  await expect(down).toHaveAttribute("aria-pressed","true");
  expect(await group("Assigned").or(group("Default")).innerText()).toBe(assigned);
  await page.getByRole("button",{name:"Return to previous map",exact:true}).click();
  await expect(page.getByText("No offset matches all displayed goals.",{exact:true})).toBeVisible();
});

test("Right-stick goals find, compare and save coordinates for the base stick and a modifier", async ({page}) => {
  await page.setViewportSize({width:1440,height:940});
  await create(page,"Right goals");
  await page.getByRole("link",{name:"Design",exact:true}).click();
  await page.getByRole("button",{name:"Base right stick",exact:true}).click();
  const setting = page.getByRole("group",{name:"In-game right-stick setting",exact:true});
  const effective = page.getByRole("group",{name:"Reachable right-stick effective output",exact:true});
  const map = page.getByLabel("Raw controller coordinate map",{exact:true});
  const size = page.getByRole("slider",{name:"Map size",exact:true});
  const find = page.getByRole("button",{name:"Find coordinates",exact:true});
  const candidates = page.getByRole("combobox",{name:"Compare candidates",exact:true});
  const context = (goal: string, level: string) => page.getByRole("group",{name:`${goal} ${level}`,exact:true});
  await setting.getByRole("button",{name:"Smash",exact:true}).click();
  await expect(page.getByText(/^Gameplay map for the stated setup\./)).toBeVisible();
  await page.getByRole("button",{name:"Hide effective output",exact:true}).click();
  await expect(effective).toHaveCount(0);
  const initialWidth = (await map.boundingBox())!.width;
  await size.press("Home");
  await expect.poll(async () => (await map.boundingBox())!.width).toBeLessThan(initialWidth);
  await page.getByRole("button",{name:"Show effective output",exact:true}).click();
  await expect(effective).toBeVisible();
  await effective.press("ArrowUp");
  const preview = page.getByRole("group",{name:"Preview",exact:true});
  await expect(page.getByRole("combobox",{name:"Choose an exact stick position",exact:true})).toBeVisible();
  const firstOutput = await preview.getByText(/^Effective \(-?\d+, -?\d+\)$/).textContent();
  await effective.press("ArrowUp");
  await expect(preview.getByText(/^Effective \(-?\d+, -?\d+\)$/)).not.toHaveText(firstOutput!);

  await context("Goal","category").getByRole("button",{name:"Grounded attacks",exact:true}).click();
  await context("Goal","context 2").getByRole("button",{name:"Mario C-Smash gameplay",exact:true}).click();
  await page.getByRole("group",{name:"Goal",exact:true}).getByRole("button",{name:"Up Smash",exact:true}).click();
  await page.getByRole("button",{name:"Add goal",exact:true}).click();
  await context("Goal 2","category").getByRole("button",{name:"Special attacks",exact:true}).click();
  await context("Goal 2","context").getByRole("button",{name:"Standing",exact:true}).click();
  await page.getByRole("group",{name:"Goal 2",exact:true}).getByRole("button",{name:"Up-B",exact:true}).click();
  await find.click();
  await expect(page.getByText("9,854 coordinates match this query.",{exact:true})).toBeVisible();
  await expect(page.getByText("All displayed goals match",{exact:true})).toBeVisible();
  await expect(candidates).toHaveValue("0");
  await page.getByRole("button",{name:"Pin for comparison",exact:true}).click();
  await expect(page.getByText("Comparison pins (1)",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Apply to Base right stick · 5",exact:true}).click();
  await setting.getByRole("button",{name:"Special",exact:true}).click();
  await expect(candidates).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Up Smash",exact:true})).toHaveCount(0);
  await expect(page.getByRole("group",{name:"Goal",exact:true}).getByRole("button",{name:"Up-B",exact:true})).toHaveAttribute("aria-pressed","true");

  await page.getByLabel("Modifier name",{exact:true}).fill("Right jump");
  await page.getByRole("button",{name:"Add",exact:true}).click();
  const previewStick = page.getByRole("group",{name:"Preview stick",exact:true});
  await previewStick.getByRole("button",{name:"Right stick",exact:true}).click();
  await context("Goal","category").getByRole("button",{name:"Aerial movement",exact:true}).click();
  await page.getByRole("checkbox", {name:"Tap Jump"}).check();
  await page.getByRole("group",{name:"Goal",exact:true}).getByRole("button",{name:"Aerial Jump",exact:true}).click();
  await find.click();
  await expect(candidates).toHaveValue("0");
  await page.getByRole("button",{name:"Apply to Right jump · 5",exact:true}).click();
  await save(page);
  await page.getByRole("link",{name:"Controller",exact:true}).click();
  const plate = page.getByRole("group",{name:/plate buttons$/});
  await plate.getByRole("button",{name:"RF6",exact:true}).click();
  await page.getByRole("group",{name:"Choose a modifier for"}).getByRole("button",{name:"Right stick"}).click();
  await page.getByLabel("Use modifier",{exact:true}).selectOption({label:"Right jump"});
  await save(page);
  await page.getByRole("link",{name:"Design",exact:true}).click();
  await page.getByRole("group",{name:"Select modifier",exact:true}).getByRole("button",{name:"Right jump",exact:true}).click();
  await expect(previewStick.getByRole("button",{name:"Right stick",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(page.getByRole("region",{name:"Smash goals",exact:true})).toBeVisible();
});

test("Map hover reads live coordinates without changing or resizing the selected readouts", async ({page}) => {
  await page.setViewportSize({width:1440,height:940});
  await create(page,"Map hover");
  await page.getByRole("link",{name:"Design",exact:true}).click();
  const choices = page.getByRole("group",{name:"Select modifier",exact:true});
  const rawMap = page.getByLabel("Raw controller coordinate map",{exact:true});
  const effectiveMap = page.getByLabel("Effective output space map",{exact:true});
  const hover = page.getByRole("group",{name:"Hover",exact:true});
  const preview = page.getByRole("group",{name:"Preview",exact:true});
  const readouts = page.locator(".design-readouts");
  const angle = /^Angle -?\d+(?:\.\d+)?°$/;
  const magnitude = /^Magnitude \d+(?:\.\d+)?$/;
  const offsetX = page.getByLabel("X offset",{exact:true});
  const offsetY = page.getByLabel("Y offset",{exact:true});
  for (const name of ["Base left stick", "Base right stick"]) {
    await choices.getByRole("button",{name,exact:true}).click();
    if (name === "Base left stick") await page.getByRole("button",{name:"Show effective output",exact:true}).click();
    else await expect(page.getByText(/^Projection of left-stick rules\./)).toBeVisible();
    await expect(effectiveMap).toBeVisible();
    await offsetX.fill("20");
    await offsetY.fill("60");
    await expect(preview.getByText("Raw (148, 188)",{exact:true})).toBeVisible();
    for (const column of [readouts.getByRole("group").first(), preview]) {
      await expect(column.getByText(angle)).toBeVisible();
      await expect(column.getByText(magnitude)).toBeVisible();
    }
    await expect(hover.getByText("Effective —",{exact:true})).toBeVisible();
    await expect(hover.getByText("Angle —",{exact:true})).toBeVisible();
    await expect(hover.getByText("Magnitude —",{exact:true})).toBeVisible();
    const before = await readouts.boundingBox();
    const previewBefore = await preview.textContent();
    const raw = (await rawMap.boundingBox())!;
    await rawMap.hover({position:{x:raw.width / 4,y:raw.height / 4}});
    await expect(hover.getByText(/^Raw \(\d+, \d+\)$/)).toBeVisible();
    await expect(hover.getByText(/^Effective \(-?\d+, -?\d+\)$/)).toBeVisible();
    await expect(hover.getByText(angle)).toBeVisible();
    await expect(hover.getByText(magnitude)).toBeVisible();
    const upperLeft = await hover.textContent();
    await rawMap.hover({position:{x:raw.width * 3 / 4,y:raw.height * 3 / 4}});
    expect(await hover.textContent()).not.toBe(upperLeft);
    const effective = (await effectiveMap.boundingBox())!;
    await effectiveMap.hover({position:{x:effective.width / 2,y:effective.height / 2}});
    await expect(hover.getByText("Raw —",{exact:true})).toBeVisible();
    await expect(hover.getByText(/^Effective \(-?\d+, -?\d+\)$/)).toBeVisible();
    const hoveredAngle = await hover.getByText(angle).innerText();
    const hoveredMagnitude = await hover.getByText(magnitude).innerText();
    expect(await preview.textContent()).toBe(previewBefore);
    expect((await readouts.boundingBox())?.height).toBe(before?.height);
    expect((await readouts.boundingBox())?.width).toBe(before?.width);
    await expect(offsetX).toHaveValue("20");
    await expect(offsetY).toHaveValue("60");
    // The preview also reads an effective-space selection before choosing a raw offset.
    await effectiveMap.click({position:{x:effective.width / 2,y:effective.height / 2}});
    await expect(preview.getByText("Raw —",{exact:true})).toBeVisible();
    await expect(preview.getByText(hoveredAngle,{exact:true})).toBeVisible();
    await expect(preview.getByText(hoveredMagnitude,{exact:true})).toBeVisible();
    await page.getByRole("slider",{name:"Map size",exact:true}).hover();
    await expect(hover.getByText("Effective —",{exact:true})).toBeVisible();
    await expect(hover.getByText("Angle —",{exact:true})).toBeVisible();
    await expect(hover.getByText("Magnitude —",{exact:true})).toBeVisible();
  }
});

test("Browse the approved aerial maps and solve goals across both fighters", async ({page}) => {
  await page.setViewportSize({width:1440,height:940});
  await create(page,"Aerial design");
  await page.getByRole("link",{name:"Design",exact:true}).click();
  const choose = (group:string, option:string) =>
    page.getByRole("group",{name:group,exact:true}).getByRole("button",{name:option,exact:true});
  await choose("Color map category","Aerial attacks").click();
  await choose("Color map context","Mario").click();
  const legend = page.locator(".design-outcome-legend");
  await expect(legend.getByRole("listitem")).toHaveCount(4);
  await expect(legend).toContainText("Fair/Bair");
  await expect(page.locator(".design-point-outcome")).toHaveText("Point outcome Nair");
  await choose("Color map context","Richter").click();
  await expect(legend.getByRole("listitem")).toHaveCount(5);
  await expect(legend).toContainText("Angled Fair/Bair");
  await expect(legend).toContainText("Straight Fair/Bair");

  await choose("Goal category","Aerial attacks").click();
  await choose("Goal context","Mario").click();
  const goals = page.getByRole("group",{name:"Goal",exact:true});
  await expect(goals.getByRole("button")).toHaveCount(4);
  for (const move of ["Nair","Fair/Bair","Up Air","Dair"])
    await expect(goals.getByRole("button",{name:move,exact:true})).toBeVisible();
  await goals.getByRole("button",{name:"Nair",exact:true}).click();

  await page.getByRole("button",{name:"Add goal",exact:true}).click();
  await choose("Goal 2 category","Aerial attacks").click();
  await choose("Goal 2 context","Richter").click();
  const second = page.getByRole("group",{name:"Goal 2",exact:true});
  await expect(second.getByRole("button")).toHaveCount(5);
  for (const move of ["Nair","Straight Fair/Bair","Angled Fair/Bair","Up Air","Dair"])
    await expect(second.getByRole("button",{name:move,exact:true})).toBeVisible();
  await second.getByRole("button",{name:"Nair",exact:true}).click();
  await page.getByRole("button",{name:"Find coordinates",exact:true}).click();
  await expect(page.getByText("5,041 coordinates match this query.",{exact:true})).toBeVisible();
  await page.getByText("Goal requirements and sources",{exact:true}).click();
  await expect(page.getByText("Richter’s angle cutoffs are inferred.",{exact:true})).toBeVisible();
  await expect(page.getByRole("link",{name:"Download source details",exact:true}).last()).toHaveAttribute("download","aerial-source.json");
});

test("Rank Dair and Standing Down-B matches by an effective axis without adding a zone", async ({page}) => {
  await create(page, "Axis ranking");
  await page.getByRole("link", {name: "Design", exact: true}).click();
  await page.getByRole("button", {name: "3 - Down-right", exact: true}).click();

  const choose = (group: string, name: string) =>
    page.getByRole("group", {name: group, exact: true}).getByRole("button", {name, exact: true}).click();
  const addGoal = page.getByRole("button", {name: "Add goal", exact: true});
  const find = page.getByRole("button", {name: "Find coordinates", exact: true});
  const matches = page.getByText("11,014 coordinates match this query.", {exact: true});
  const colorMaps = page.getByRole("group", {name: "Color map", exact: true});
  const legend = page.getByRole("list", {name: "Map legend"});
  const preview = page.locator(".design-readouts > div").filter({has: page.getByText("Preview", {exact: true})});

  await choose("Goal category", "Aerial attacks");
  await choose("Goal context", "Mario");
  await choose("Goal", "Dair");
  await addGoal.click();
  await choose("Goal 2 category", "Special attacks");
  await choose("Goal 2 context", "Standing");
  await choose("Goal 2", "Down-B");
  await find.click();
  await expect(matches).toBeVisible();
  const originalZones = await legend.getByRole("listitem").allTextContents();
  const originalMaps = await colorMaps.getByRole("button").allTextContents();

  await addGoal.click();
  await choose("Goal 3 category", "Numeric targets");
  const numeric = page.getByRole("region", {name: "Goal 3 numeric target", exact: true});
  await expect(numeric.getByRole("button", {name: "Maximize", exact: true})).toHaveAttribute("aria-pressed", "true");
  await find.click();
  await expect(matches).toBeVisible();
  await expect(legend.getByRole("listitem")).toHaveText(originalZones);
  await expect(colorMaps.getByRole("button")).toHaveText(originalMaps);
  await expect(preview.getByText(/^Effective \(71, -\d+\)$/)).toBeVisible();

  await numeric.getByRole("button", {name: "Vertical (Y)", exact: true}).click();
  await numeric.getByRole("button", {name: "Minimize", exact: true}).click();
  await find.click();
  await expect(matches).toBeVisible();
  await expect(legend.getByRole("listitem")).toHaveText(originalZones);
  await expect(preview.getByText(/^Effective \(-?\d+, -120\)$/)).toBeVisible();
  await addGoal.click();
  await chooseNumericRange(page, "Goal 4", "Horizontal (X)", "66", "71");
  await expect(colorMaps.getByRole("button", {name:"Effective X 66 to 71", exact:true})).toBeVisible();
  await find.click();
  await expect(preview.getByText(/^Effective \((66|67|68|69|70|71), -\d+\)$/)).toBeVisible();
  await expect(matches).toHaveCount(0);
  const values = page.getByLabel("Candidate numeric values");
  await expect(values).toContainText("Effective X");
  await expect(values).toContainText("Effective Y");
});

test("Right-stick numeric targets use the selected conversion and support custom ranges", async ({page}) => {
  await page.route("**/parameter-projections.v1.json", route => route.abort());
  await create(page, "Right range");
  await page.getByRole("link", {name: "Design", exact: true}).click();
  await page.getByRole("button", {name: "Base right stick", exact: true}).click();
  await page.getByRole("group", {name:"In-game right-stick setting", exact:true}).getByRole("button", {name:"Special", exact:true}).click();
  await chooseNumericRange(page, "Goal", "Angle", "-20.5", "-10.5");
  const numeric = page.getByRole("region", {name:"Goal numeric target",exact:true});
  const find = page.getByRole("button", {name:"Find coordinates", exact:true});
  await expect(find).toBeEnabled();
  await numeric.getByLabel("Lower bound (°)").fill("0");
  await expect(find).toBeDisabled();
  await numeric.getByLabel("Lower bound (°)").fill("-20.5");
  await page.getByRole("button", {name:"Add goal",exact:true}).click();
  await page.getByRole("group", {name:"Goal 2 category",exact:true}).getByRole("button", {name:"Numeric targets",exact:true}).click();
  const rank = page.getByRole("region", {name:"Goal 2 numeric target",exact:true});
  await rank.getByRole("button", {name:"Magnitude",exact:true}).click();
  await find.click();
  const values = page.getByLabel("Candidate numeric values");
  await expect(values).toContainText("Magnitude");
  const angle = await values.getByText("Angle", {exact:true}).locator("..").locator("dd").innerText();
  expect(parseFloat(angle)).toBeGreaterThanOrEqual(-20.5);
  expect(parseFloat(angle)).toBeLessThanOrEqual(-10.5);
});

test("ABI3 Design starts with neutral assigned, keeps custom neutral and resets it to zero", async ({page}) => {
  page.setDefaultTimeout(7500);
  await page.setViewportSize({width:1440,height:940});
  await create(page,"Marked angles");
  await page.getByRole("link",{name:"Design",exact:true}).click();
  const name = page.getByLabel("Modifier name",{exact:true});
  await expect(name).toHaveValue("Mod1");
  await page.getByRole("button",{name:"Add",exact:true}).click();
  await page.getByRole("button",{name:"Add modifier",exact:true}).click();
  await expect(name).toHaveValue("Mod2");
  await page.getByRole("radio", {name: "Start centered", exact: true}).check();
  await page.getByRole("button",{name:"Add",exact:true}).click();
  const directions = page.getByRole("group",{name:"Input direction",exact:true});
  const neutral = directions.getByRole("button",{name:"5 - Neutral",exact:true});
  const right = directions.getByRole("button",{name:"6 - Right",exact:true});
  const left = directions.getByRole("button",{name:"4 - Left",exact:true});
  await expect(neutral).toHaveAttribute("data-assigned","true");
  await expect(right).toHaveAttribute("aria-description","Centered · X 0, Y 0");
  await save(page);

  await page.getByLabel("Y offset",{exact:true}).fill("41");
  await page.getByRole("button",{name:"Apply to Mod2 · 5",exact:true}).click();
  await expect(neutral).toHaveAttribute("data-assigned","true");

  await right.click();
  await page.getByLabel("X offset",{exact:true}).fill("60");
  await page.getByLabel("Y offset",{exact:true}).fill("0");
  await page.getByRole("button",{name:"Apply to Mod2 · 6",exact:true}).click();
  await expect(right).toHaveAttribute("data-assigned","true");
  await page.getByRole("checkbox",{name:"Edit all nine independently"}).check();
  await expect(left).toHaveAttribute("data-assigned","true");
  await save(page);
  await page.reload();
  const modifiers = page.getByRole("group",{name:"Select modifier"});
  await expect(modifiers.getByRole("button",{name:"Mod1",exact:true})).toBeVisible();
  await modifiers.getByRole("button",{name:"Mod2",exact:true}).click();
  await expect(neutral).toHaveAttribute("data-assigned","true");
  await expect(right).toHaveAttribute("data-assigned","true");

  await neutral.click();
  await page.getByText("Direction tools",{exact:true}).click();
  await expect(page.getByLabel("Y offset",{exact:true})).toHaveValue("41");
  await page.getByRole("button",{name:"Reset Mod2 · 5",exact:true}).click();
  await expect(page.getByLabel("Y offset",{exact:true})).toHaveValue("0");
  await expect(neutral).toHaveAttribute("data-assigned","true");
  await expect(right).toHaveAttribute("data-assigned","true");
});

test("Profile undo restores a removed sublayer and its settings from either section", async ({page}) => {
  await create(page, "Undo layout");
  const button = (name:string) => page.getByRole("button", {name, exact:true});
  await page.getByRole("link", {name:"Controller", exact:true}).click();
  await button("New sublayer from Base").click();
  await page.getByLabel("Layer name", {exact:true}).fill("Traversal");
  await button("Create sublayer").click();
  const plate = page.getByRole("group", {name:/plate buttons$/});
  await plate.getByRole("button", {name:"LT3", exact:true}).click();
  await button("Done choosing hold buttons").click();
  await plate.getByRole("button", {name:"RF1", exact:true}).click();
  await button("Digital A").click();
  await save(page);
  await button("Remove sublayer").click();
  await button("Confirm removal").click();
  await expect(button("Traversal")).toHaveCount(0);

  await page.getByRole("link", {name:"Profile settings", exact:true}).click();
  await page.getByText("Advanced settings", {exact:true}).click();
  const rank = page.getByRole("spinbutton", {name:"Display rank"});
  const initialRank = await rank.inputValue();
  await rank.fill("23");
  await expect(button("Undo remove layer Traversal")).toBeDisabled();
  await button("Apply package settings").click();
  await button("Undo profile settings").click();
  await expect(rank).toHaveValue(initialRank);
  await button("Undo remove layer Traversal").click();
  await page.getByRole("link", {name:"Controller", exact:true}).click();
  await button("Traversal").click();
  await expect(plate.getByRole("button", {name:"RF1 · A", exact:true})).toBeVisible();
  await button("Digital B").click();
  await expect(button("Redo")).toBeDisabled();
});

test("Profile undo follows pending Design edits into Inputs and restores assignments", async ({page}) => {
  await page.setViewportSize({width:1440, height:940});
  await create(page, "Undo buttons");
  await save(page);
  const action = (name:string) => page.getByRole("button", {name, exact:true});
  await page.getByRole("link", {name:"Design", exact:true}).click();
  await page.getByLabel("Modifier name", {exact:true}).fill("Traversal");
  await action("Add").click();
  await action("Undo add Traversal").click();
  await expect(action("Traversal")).toHaveCount(0);
  await action("Redo add Traversal").click();
  await expect(action("Traversal")).toBeVisible();

  await page.getByRole("link", {name:"Controller", exact:true}).click();
  const plate = page.getByRole("group", {name:/plate buttons$/});
  await plate.getByRole("button", {name:"RF1", exact:true}).click();
  await page.getByLabel("Use modifier").selectOption({label:"Traversal"});
  await expect(plate.getByRole("button", {name:"RF1 · Traversal", exact:true})).toBeVisible();
  await page.getByRole("link", {name:"Design", exact:true}).click();
  await page.getByLabel("Manage Traversal", {exact:true}).click();
  await action("Delete").click();
  await action("Unassign and delete").click();
  await page.getByRole("link", {name:"Controller", exact:true}).click();
  await expect(plate.getByRole("button", {name:"RF1", exact:true})).toBeVisible();
  await action("Undo remove Traversal").click();
  await expect(plate.getByRole("button", {name:"RF1 · Traversal", exact:true})).toBeVisible();
  await action("Redo remove Traversal").click();
  await expect(plate.getByRole("button", {name:"RF1", exact:true})).toBeVisible();
  await save(page);
  await action("Undo remove Traversal").click();
  await expect(plate.getByRole("button", {name:"RF1 · Traversal", exact:true})).toBeVisible();
  await expect(page.locator(".ide-page-head [role=status]")).toHaveText("Unsaved edits");
  await action("Redo remove Traversal").click();
  await expect(page.locator(".ide-page-head [role=status]")).toHaveText("Saved locally");
});

test("Modifier actions fit beside a short list and its last row without scrolling to find the menu", async ({page}) => {
  await page.setViewportSize({width: 1512, height: 982});
  await create(page, "Modifier actions", true);
  await page.getByRole("link", {name: "Design", exact: true}).click();
  await page.getByLabel("Modifier name", {exact: true}).fill("Tilt");
  const action = (name: string) => page.getByRole("button", {name, exact: true});
  await action("Add").click();
  const list = page.getByRole("group", {name: "Select modifier", exact: true});
  await expect(action("Manage Tilt")).toBeVisible();
  expect(await list.evaluate(el => el.clientHeight)).toBeGreaterThan(300);
  for (const [width, height] of [[1512,982], [1280,720], [1024,650], [390,844]] as const) {
    await page.setViewportSize({width, height});
    const manage = action("Manage Tilt");
    await manage.click();
    await expect(action("Rename")).toBeInViewport({ratio: 1});
    await expect(action("Delete")).toBeInViewport({ratio: 1});
    await action("Rename").click();
    await expect(page.getByLabel("New modifier name")).toBeInViewport({ratio: 1});
    await expect(action("Cancel")).toBeInViewport({ratio: 1});
    await page.keyboard.press("Escape");
    await expect(action("Cancel")).toBeHidden();
    await expect(manage).toBeFocused();
    await manage.click();
    await action("Delete").click();
    await expect(action("Confirm deletion")).toBeInViewport({ratio: 1});
    await page.keyboard.press("Escape");
    if (width > 950) expect(await list.evaluate(el => [el.scrollTop, el.scrollLeft])).toEqual([0, 0]);
  }
  await page.setViewportSize({width: 1280, height: 720});
  for (let i=0; i<6; i++) {
    await list.getByRole("button", {name: /^Manage /}).last().click();
    await action("Duplicate").click();
    await expect(action("Duplicate")).toBeHidden();
  }
  await list.getByRole("button", {name: /^Manage /}).last().click();
  await expect(action("Rename")).toBeInViewport({ratio: 1});
  await expect(action("Delete")).toBeInViewport({ratio: 1});
  await page.getByRole("heading", {name:"Modifiers", exact:true}).click();
  await expect(action("Delete")).toBeHidden();
});

test("ABI3 visual Design solves Specials and binds a saved nine-slot modifier", async ({page}) => {
  page.setDefaultTimeout(7500);
  await page.setViewportSize({width:1440,height:940});
  await create(page,"Visual Design");
  await page.getByRole("link",{name:"Design",exact:true}).click();
  await page.getByLabel("Modifier name",{exact:true}).fill("Crouching special");
  await page.getByRole("button",{name:"Add",exact:true}).click();
  await expect(page.getByText("Advanced query editor",{exact:true})).toHaveCount(0);
  await expect(page.getByRole("region",{name:"Selected offset",exact:true})).toBeVisible();
  const goal = (name:string) => page.getByRole("group",{name,exact:true});
  await goal("Goal category").getByRole("button",{name:"Special attacks",exact:true}).click();
  await goal("Goal context").getByRole("button",{name:"Crouching",exact:true}).click();
  await goal("Goal").getByRole("button",{name:"Weak Side-B",exact:true}).click();
  await page.getByRole("button",{name:"Find coordinates",exact:true}).click();
  await expect(page.getByText("2,348 coordinates match this query.",{exact:true})).toBeVisible();
  await expect(page.getByText(/\bframe[ -](?:one|1)\b/i)).toHaveCount(0);
  await page.getByRole("button",{name:"Apply to Crouching special · 5",exact:true}).click();
  await page.getByRole("button",{name:"Save as reusable modifier",exact:true}).click();
  await expect(page.getByText(/available under Saved reusable modifier/)).toBeVisible();
  await page.getByRole("button",{name:"Assign to a button",exact:true}).click();
  const plate = page.getByRole("group", {name:/plate buttons$/});
  await plate.getByRole("button",{name:"RF1",exact:true}).click();
  await expect(page.getByLabel("Use modifier").getByRole("option",{name:"Crouching special",exact:true})).toHaveCount(1);
  await page.getByRole("button",{name:"Assign Crouching special to RF1",exact:true}).click();
  await expect(plate.getByRole("button",{name:"RF1 · Crouching special",exact:true})).toBeVisible();
  await save(page);
  await page.getByRole("link",{name:"File / Share",exact:true}).click();
  const project = JSON.parse((await download(page,"Export project backup")).toString());
  const source = JSON.parse(project.native_source_text);
  const design = source.effects.find((effect:{priority:number}) => effect.priority < 255);
  expect(source.assets[design.asset]).toHaveLength(9);
  expect(source.assets[design.asset][4]).not.toEqual([128,128]);
  expect(source.groups.find((group:{physical:string}) => group.physical === "RF1").base.modifier).toBe(design.modifiers[0]);

  await page.getByRole("link",{name:"Design",exact:true}).click();
  await page.getByRole("button",{name:"Save as reusable modifier",exact:true}).click();
  await expect(page.getByText(/available under Saved reusable modifier/)).toBeVisible();
  await page.getByLabel("Manage Crouching special",{exact:true}).click();
  await page.getByRole("button",{name:"Rename",exact:true}).click();
  await page.getByLabel("New modifier name",{exact:true}).fill("Low special");
  await page.getByRole("button",{name:"Save name",exact:true}).click();
  await page.getByRole("link",{name:"Controller",exact:true}).click();
  await expect(plate.getByRole("button",{name:"RF1 · Low special",exact:true})).toBeVisible();
  await save(page);
  await page.getByRole("link",{name:"Design",exact:true}).click();
  await page.getByLabel("Manage Low special",{exact:true}).click();
  await page.getByRole("button",{name:"Delete",exact:true}).click();
  await expect(page.getByText("RF1 · Base",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Unassign and delete",exact:true}).click();
  await page.getByRole("link",{name:"Controller",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Visual Design — Controller",exact:true})).toBeVisible();
  await expect(plate.getByRole("button",{name:"RF1",exact:true})).toBeVisible();
  await expect(page.getByLabel("Use modifier").getByRole("option",{name:"Low special",exact:true})).toHaveCount(0);
  await save(page);
  await page.getByRole("link",{name:"My Profiles",exact:true}).click();
  await page.getByRole("button",{name:"Reusable modifiers",exact:true}).click();
  await expect(page.getByRole("row",{name:/Crouching special/})).toHaveCount(1);
});

test("Local profiles can be deleted from My Profiles after confirmation", async ({page}) => {
    await create(page, "Local removal");
    await save(page);
    await page.getByRole("link", {name: "My Profiles", exact: true}).click();
    const row = page.getByRole("row", {name: /Local removal/});
    const dialog = page.getByRole("dialog", {name: "Delete local copy?"});
    await row.getByRole("button", {name: "Delete local copy"}).click();
    await dialog.getByRole("button", {name: "Cancel"}).click();
    await expect(row).toBeVisible();
    await row.getByRole("button", {name: "Delete local copy"}).click();
    await dialog.getByRole("button", {name: "Delete local copy"}).click();
    await expect(row).toHaveCount(0);
    await expect(page.getByText("Local removal removed from My Profiles.", {exact: true})).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", {name: "Create your first profile", exact: true})).toBeVisible();
    await expect(row).toHaveCount(0);
});

test("An archived reusable design disappears from the picker and its existing binding keeps working", async ({page, context}) => {
  await page.setViewportSize({width: 1440, height: 940});
  await create(page, "Archive reusable");
  await page.getByRole("link", {name: "Design", exact: true}).click();
  await page.getByLabel("Modifier name", {exact: true}).fill("Retained map");
  await page.getByRole("button", {name: "Add", exact: true}).click();
  await page.getByRole("button", {name: "Save as reusable modifier", exact: true}).click();
  await expect(page.getByText(/available under Saved reusable modifier/)).toBeVisible();
  await page.getByRole("button", {name: "Assign to a button", exact: true}).click();
  const plate = page.getByRole("group", {name: /plate buttons$/});
  await plate.getByRole("button", {name: "RF1", exact: true}).click();
  await page.getByRole("button", {name: "Assign Retained map to RF1", exact: true}).click();
  await save(page);
  await page.getByText("Use a saved modifier design", {exact: true}).click();
  const saved = page.getByLabel("Saved reusable modifier", {exact: true});
  await expect(saved.locator("option", {hasText: "Retained map"})).toHaveCount(1);
  const secondTab = await context.newPage();
  await secondTab.goto(page.url());
  await secondTab.getByText("Use a saved modifier design", {exact: true}).click();
  const secondPicker = secondTab.getByLabel("Saved reusable modifier", {exact: true});
  await expect(secondPicker.locator("option", {hasText: "Retained map"})).toHaveCount(1);
  const secondPlate = secondTab.getByRole("group", {name: /plate buttons$/});
  await secondPlate.getByRole("button", {name: "RF2", exact: true}).click();
  await secondPicker.selectOption({label: "Retained map"});
  await expect(secondPlate.getByRole("button", {name: "RF2 · Retained map", exact: true})).toBeVisible();

  await page.getByRole("link", {name: "My Profiles", exact: true}).click();
  await page.getByRole("button", {name: "Reusable modifiers", exact: true}).click();
  const design = page.getByRole("row", {name: /Retained map/});
  await design.getByRole("button", {name: "Archive design"}).click();
  await page.getByRole("dialog", {name: "Archive reusable design?"}).getByRole("button", {name: "Archive design"}).click();
  await expect(design).toHaveCount(0);
  await expect(secondPicker.locator("option", {hasText: "Retained map"})).toHaveCount(0);
  await secondTab.close();
  await page.getByRole("button", {name: "All profiles", exact: true}).click();
  await page.getByRole("row", {name: /Archive reusable/}).getByRole("button", {name: "Open profile"}).click();
  await expect(plate.getByRole("button", {name: "RF1 · Retained map", exact: true})).toBeVisible();
  await expect(page.getByText("Use a saved modifier design", {exact: true})).toHaveCount(0);

  await plate.getByRole("button", {name: "RF1 · Retained map", exact: true}).click();
  await page.getByLabel("Use modifier").selectOption({label: "No modifier"});
  await page.getByRole("link", {name: "Design", exact: true}).click();
  await page.getByLabel("Manage Retained map", {exact: true}).click();
  await page.getByRole("button", {name: "Delete", exact: true}).click();
  await page.getByRole("button", {name: "Confirm deletion", exact: true}).click();
  await save(page);
  await expect(page.getByRole("button", {name: "Retained map", exact: true})).toHaveCount(0);
});

test("ABI3 visual sublayers bind directions and lights, and independent holds reach SOCD", async ({page}) => {
  page.setDefaultTimeout(7500);
  await page.setViewportSize({width:1440,height:940});
  await create(page,"Visual Layers");
  await page.getByRole("link",{name:"Controller",exact:true}).click();
  const plate = page.getByRole("group", {name:/plate buttons$/});
  const tile = (name:string) => page.getByRole("region",{name:"Selected physical input"}).getByRole("button",{name,exact:true});
  async function layer(name:string, hold:string) {
    await page.getByRole("button",{name:"New sublayer from Base",exact:true}).click();
    await page.getByLabel("Layer name",{exact:true}).fill(name);
    await page.getByRole("button",{name:"Create sublayer",exact:true}).click();
    await plate.getByRole("button",{name:new RegExp("^"+hold+"(?:$| ·)")}).click();
    await page.getByRole("button",{name:"Done choosing hold buttons",exact:true}).click();
  }
  await plate.getByRole("button",{name:"LF4",exact:true}).click();
  await tile("Digital Y").click();
  await layer("Right group","LT3");
  await plate.getByRole("button",{name:"LF4 · Y",exact:true}).click();
  await tile("Digital Y").click();
  await plate.getByRole("button",{name:"RF1",exact:true}).click();
  const cleared = plate.getByRole("button",{name:"LF4",exact:true});
  await expect(cleared).toBeVisible();
  await expect(cleared).not.toHaveAttribute("data-changed");
  await expect(cleared).not.toHaveAttribute("data-conditional-only");
  await tile("Left stick right").click();
  await tile("Right stick up").click();
  await tile("Digital A").click();
  await expect(plate.getByRole("button",{name:/^RF1 · A/})).toContainText("R↑");
  await page.getByRole("button",{name:"Base",exact:true}).click();
  await expect(plate.getByRole("button",{name:"LF4 · Y",exact:true})).toBeVisible();
  await expect(plate.getByRole("button",{name:"RF1",exact:true})).toBeVisible();
  await layer("Left group","RT3");
  await plate.getByRole("button",{name:"LF1",exact:true}).click();
  await tile("Left stick left").click();
  await tile("Digital B").click();
  const lighting = page.getByRole("region",{name:"Button lighting",exact:true});
  const modes = lighting.getByRole("group",{name:"Lighting mode"});
  for (const name of ["Reactive", "Breathe"]) {
    const mode = modes.getByRole("button",{name,exact:true});
    await mode.click();
    await expect(mode).toHaveAttribute("aria-pressed","true");
    await expect(lighting.getByText(/Requires the lighting update/)).toBeVisible();
    await expect(lighting.getByLabel("Lighting button",{exact:true})).toBeVisible();
  }
  await modes.getByRole("button",{name:"Rainbow shift"}).click();
  await expect(plate.getByRole("button",{name:"MB2",exact:true})).toBeEnabled();
  await lighting.getByRole("button",{name:"Edit lights on layout"}).click();
  await expect(plate.getByRole("button",{name:"MB2",exact:true})).toBeDisabled();
  const rainbowKey = plate.getByRole("button",{name:/^LF1 · B/});
  await rainbowKey.click();
  await expect(rainbowKey).toHaveAttribute("aria-pressed","true");
  const ring = () => rainbowKey.evaluate(node => getComputedStyle(node, "::before").borderTopColor);
  const enabledColor = await ring();
  expect(enabledColor).not.toBe("rgba(0, 0, 0, 0)");
  await page.emulateMedia({forcedColors: "active"});
  await expect.poll(ring).toBe(enabledColor);
  await page.emulateMedia({forcedColors: "none"});
  await page.getByRole("button",{name:"Opposite directions (SOCD)",exact:true}).click();
  const neutral = page.getByRole("group",{name:"Left stick X",exact:true}).getByRole("button",{name:"Neutral",exact:true});
  await expect(neutral).toBeEnabled();
  await neutral.click();
  await page.getByRole("link",{name:"Profile settings",exact:true}).click();
  await page.getByText("Advanced settings",{exact:true}).click();
  await page.getByRole("spinbutton",{name:"Display rank"}).fill("22");
  await page.getByRole("button",{name:"Apply package settings"}).click();
  await expect(page.getByRole("button",{name:"Apply package settings"})).toBeDisabled();
  await save(page);
  await page.getByRole("link",{name:"Review",exact:true}).click();
  const scenario = page.getByRole("region",{name:"Scenario inspector"});
  await scenario.getByText("Step-by-step diagnostics", {exact:true}).click();
  await chooseScenarioInputs(page,["LT3","RT3","LF1","RF1"]);
  await scenario.getByRole("button",{name:"Press together",exact:true}).click();
  await expect(scenario.getByRole("table", {name:"Controller report"}).getByRole("row", {name:"Buttons buttonA, buttonB",exact:true})).toBeVisible();
  const axis = scenario.getByRole("row",{name:/lsHorizontal/});
  await expect(axis.getByRole("cell").nth(1)).toHaveText("leftStickLeft, leftStickRight");
  await expect(axis.getByRole("cell").nth(2)).toHaveText("None");
  await expect(scenario.getByRole("row",{name:/rsVertical/}).getByRole("cell").nth(2)).toHaveText("rightStickUp");
});

test("Build alternatives and exceptions on an empty plate, edit the rule from Priorities and undo removal",async({page})=>{
  await create(page,"Held outputs");
  await page.getByRole("link",{name:"Controller",exact:true}).click();
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  await expect(page.getByText(/mashing row|button groups/i)).toHaveCount(0);
  await button("Stick rules").click();
  const result=page.getByRole("table",{name:"Stick results"}).getByRole("row",{name:/^Left stick/});
  await page.getByRole("group",{name:"Stick position"}).getByRole("button",{name:"Down-right"}).click();
  await button("LF8").click();
  await button("LF7").click();
  await button("Add alternative hold").click();
  await button("RF3").click();
  await button("Add exception").click();
  await button("LT2").click();
  await button("Try these holds").click();
  await expect(result).toContainText("X +67, Y -77");
  await button("LF8 + LF7 + LT2").click();
  await expect(result).toContainText("X 0, Y 0");
  await page.locator(".gameplay-test-options").getByRole("button",{name:"RF3"}).click();
  await expect(result).toContainText("X +67, Y -77");
  await button("Add hold rule").click();
  const savedHolds=page.getByRole("table",{name:"Saved holds"});
  await expect(savedHolds.getByRole("button",{name:"Edit LF8 + LF7 or RF3 · unless LT2"})).toBeVisible();
  await button("LF8").click();
  await button("LF7").click();
  await expect(savedHolds.getByRole("row",{name:/Down-right/})).toHaveAttribute("aria-current","true");
  await button("LT2").click();
  await expect(savedHolds.getByRole("row",{name:/Down-right/})).toHaveAttribute("aria-current","false");
  await button("New rule from held buttons").click();
  const hold=page.locator(".gameplay-clause").first();
  for(const key of ["LF8","LF7","LT2"]) await expect(hold).toContainText(key);
  await button("Back to saved holds").click();
  await expect(savedHolds.getByRole("row")).toHaveCount(2);
  await save(page);
  await button("Priorities").click();
  await button("Edit hold").click();
  await page.getByLabel("X offset").fill("60");
  await expect(result).toContainText("X +60, Y -77");
  await button("Save rule changes").click();
  await button("Edit LF8 + LF7 or RF3 · unless LT2").click();
  await button("Remove rule").click();
  await button("Confirm removal").click();
  await expect(button("Add hold rule")).toBeDisabled();
  await page.getByRole("button",{name:/^Undo /}).click();
  await expect(page.getByRole("table",{name:"Saved holds"})).toContainText("60, -77");
});

for (const neutral of [false,true]) test("Compare an angled Up with Up-right before SOCD, then test cross-stick lookup · "+(neutral?"explicit Neutral":"default 2IP"),async({page})=>{
  await create(page,"Angles",true);
  await page.getByRole("link",{name:"Controller",exact:true}).click();
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  if (neutral) {
    await button("Opposite directions (SOCD)").click();
    await page.getByRole("group",{name:"Right stick X",exact:true}).getByRole("button",{name:"Neutral",exact:true}).click();
    await button("Inputs").click();
  }
  await button("New stick rule").click();
  await button("Change a button while holding others").click();
  await button("RT5").click();
  await page.getByRole("group",{name:"Left stick shortcut"}).getByRole("button",{name:"Down-left"}).click();
  await page.getByRole("group",{name:"Desired output"}).getByRole("button",{name:"Up-right"}).click();
  const right=page.getByRole("table",{name:"Stick results"}).getByRole("row",{name:/^Right stick/});
  const slot=right.getByRole("cell").nth(2);
  await expect(slot).toHaveText("8 ↑");
  await expect(right).toContainText("X +100, Y +100");
  await button("Press directions").click();
  await expect(slot).toHaveText("9 ↗");
  // RT5 is already contributing Up-right. RT3 adds Left in a later sample.
  await button("RT3").click();
  await expect(slot).toHaveText(neutral?"8 ↑":"7 ↖");
  await button("RT3").click();
  await expect(slot).toHaveText("9 ↗");
  await button("RT3").click();
  await expect(slot).toHaveText(neutral?"8 ↑":"7 ↖");
  await button("Change coordinate").click();
  await expect(slot).toHaveText("7 ↖");
  await button("Try rule").click();
  await page.getByLabel("X offset").fill("33");
  await button("Check priorities · Right stick").click();
  await expect(page.getByRole("table",{name:"Preview order"}).locator('tr[aria-current="true"]')).toContainText("RT5");
  await button("Hide priorities · Right stick").click();
  await expect(right).toContainText("X +33, Y +100");
  await button("Add sublayer to Inputs").click();
  await expect(page.getByRole("heading",{name:"Input · RT5",exact:true})).toBeVisible();
  await button("Remove sublayer").click();
  await page.getByLabel(/Also remove RT5/).check();
  await button("Confirm removal").click();
  await button("Stick rules").click();
  await button("Combine both sticks").click();
  await button("Require a button").click();
  await button("RF3").click();
  await expect(slot).toHaveText("9 ↗");
  await button("Add combination").click();
  await save(page);
  await button("Stick rules").click();
  await expect(button("Hold RF3")).toBeVisible();
  await button("RF3").click();
  await expect(slot).toHaveText("8 ↑");
  await button("Remove combination").click();
  await button("Confirm removal").click();
  await expect(button("Add combination")).toBeVisible();
});

test("Build a hold from empty assignments with only the plate and direction buttons",async({page})=>{
  await create(page,"Empty holds");
  await page.getByRole("link",{name:"Controller",exact:true}).click();
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  await button("Stick rules").click();
  await button("Change a button while holding others").click();
  const preview=page.getByRole("region",{name:"Rule preview"});
  await expect(button("Add sublayer to Inputs")).toBeDisabled();
  await preview.getByRole("button",{name:"RT5",exact:true}).click();
  await expect(preview.getByRole("button",{name:"RT5",exact:true})).toBeDisabled();
  await button("LF5").click();
  await button("LF3").click();
  await button("Done choosing · Try holds").click();
  await page.getByRole("group",{name:"Desired output"}).getByRole("button",{name:"Up-right"}).click();
  const right=preview.getByRole("row",{name:/^Right stick/});
  await expect(right).toContainText("X +100, Y +100");
  await button("RT5 alone").click();
  await expect(right).toContainText("X 0, Y 0");
  await button("Try rule").click();
  await expect(right).toContainText("X +100, Y +100");
  await button("Add sublayer to Inputs").click();
  await expect(page.getByRole("heading",{name:"Input · RT5",exact:true})).toBeVisible();
  await save(page);
});

test("Undo cannot turn the open modifier editor into a different rule", async ({page}) => {
  await create(page,"Rule undo");
  const button = (name:string|RegExp) => page.getByRole("button",{name,exact:typeof name === "string"});
  await page.getByRole("link",{name:"Controller",exact:true}).click();
  const plate = page.getByRole("group",{name:/plate buttons$/});
  await plate.getByRole("button",{name:"LT3",exact:true}).click();
  await button("New modifier").click();
  await page.getByLabel("Modifier name",{exact:true}).fill("ModA");
  await button("Create and assign to LT3").click();
  await button("Stick rules").click();
  await plate.getByRole("button",{name:/^RF5(?: ·|$)/}).click();
  await button("Try these holds").click();
  await button("Add hold rule").click();
  await button("Priorities").click();
  await button(/^Move rule 2 up/).click();
  await button(/^Edit rule 1/).click();
  await button(/^Undo /).click();
  const panel = page.getByRole("region",{name:"Modifier combinations",exact:true});
  await expect(panel.getByRole("alert")).toContainText("This rule changed");
  await expect(button("Apply modifier rule")).toHaveCount(0);
  await button("Close editor").click();
  await expect(panel.getByRole("alert")).toHaveCount(0);
  await expect(button("Add modifier rule")).toBeEnabled();
});

test("Changing a solved goal checks the visible coordinate instead of a previous map click", async ({page}) => {
  await create(page,"Goal preview");
  await page.getByRole("link",{name:"Design",exact:true}).click();
  const button = (name:string) => page.getByRole("button",{name,exact:true});
  await page.getByLabel("Modifier name",{exact:true}).fill("Drift");
  await page.getByLabel("Start centered",{exact:true}).check();
  await button("Add").click();
  await button("6 - Right").click();
  const canvas = page.getByLabel("Raw controller coordinate map",{exact:true});
  await expect(canvas).toBeVisible();
  const size = (await canvas.boundingBox())!;
  await canvas.click({position:{x:size.width*.93,y:size.height*.5}});
  await page.getByRole("group",{name:"Goal category",exact:true}).getByRole("button",{name:"Shield"}).click();
  await button("Avoid both").click();
  await button("Find coordinates").click();
  await expect(page.getByLabel("Compare candidates",{exact:true})).toBeVisible();
  await button("Roll").click();
  await expect(page.getByRole("group",{name:"Preview",exact:true})).toContainText("No selection");
  await expect(page.getByRole("list",{name:"Point matches"})).toContainText("Outside zone");
  await button("Apply to Drift · 6").click();
  await expect(page.getByRole("list",{name:"Point matches"})).toContainText("Outside zone");
});

test("Movement details respect exact center and arrow navigation begins at the assignment", async ({page}) => {
  await create(page,"Center");
  await page.getByRole("link",{name:"Design",exact:true}).click();
  const button = (name:string) => page.getByRole("button",{name,exact:true});
  const group = (name:string) => page.getByRole("group",{name,exact:true});
  await group("Color map category").getByRole("button",{name:"Grounded movement"}).click();
  await group("Color map context").getByRole("button",{name:"Standing"}).click();
  await group("Color map").getByRole("button",{name:"Ground",exact:true}).click();
  await page.getByText("Coordinate details",{exact:true}).click();
  await expect(page.locator(".design-point-outcome")).toContainText("No Action");
  const first = page.locator(".design-evidence-table tbody tr").first();
  await expect(first).toContainText("No Action");
  await button("Show effective output").click();
  await group("Reachable effective output").press("ArrowUp");
  await expect(group("Preview")).toContainText(/Effective \(0, [1-9]/);
  await button("6 - Right").click();
  await group("Reachable effective output").press("ArrowLeft");
  await expect(group("Preview")).toContainText(/Effective \(1[01]\d, 0\)/);
});
