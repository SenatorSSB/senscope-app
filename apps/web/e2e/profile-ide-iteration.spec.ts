import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { glyphMk6Geometry, physicalButtonNumber } from "../src/builder/glyphMk6Geometry";
import { chooseNumericRange, chooseTaxonomyOption, forwardAttack, openNewModifierStudy, standingWalk } from "./fixtures/profile-ide-designer";

async function save(page: Page) {
  await page.getByRole("button", { name: "Save locally", exact: true }).click();
  await expect(page.locator(".ide-page-head [role=status]")).toHaveText("Saved locally");
}

async function newProfile(page: Page, name: string) {
  await page.goto("/");
  await page.getByRole("button", { name: /^(New profile|Create a profile offline)$/ }).click();
  await page.getByLabel("Start with button assignments").uncheck();
  await page.getByLabel("Profile name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Create profile", exact: true }).click();
  await page.getByRole("link", { name: "Controller", exact: true }).click();
}

async function capture(page: Page, info: TestInfo, name: string) {
  for (const [width,height] of [[1440,900],[1280,720]]) {
    await page.setViewportSize({width,height});
    const label=`v2-${name}-${width}x${height}`;
    const path=info.outputPath(label+".png");
    await page.evaluate(() => window.scrollTo({top:0,behavior:"instant"}));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({path});
    await info.attach(label,{path,contentType:"image/png"});
  }
}

async function direction(page: Page, value: number, x: number, y: number) {
  await page.getByRole("group", { name: "Input direction", exact: true })
    .getByRole("button", { name: new RegExp(`^${value} - `) }).click();
  await page.getByLabel("X offset",{exact:true}).fill(String(x));
  await page.getByLabel("Y offset",{exact:true}).fill(String(y));
  await page.getByRole("button",{name:new RegExp(`^Apply to .+ · ${value}$`)}).click();
}

async function plateButton(page: Page, input: string, section?: string) {
  const locator = section
    ? page.getByRole("region",{name:section}).getByRole("group",{name:"Everything plate buttons"})
    : page.getByRole("group",{name:"Everything plate buttons"});
  return locator.getByRole("button",{name:new RegExp(`^${input}(?:$| ·)`)});
}

const button = (page: Page, name: string) => page.getByRole("button", {name, exact:true});

async function addLayer(page: Page, from: string, name: string, held: string[]) {
  await button(page,"New sublayer from " + from).click();
  await page.getByLabel("Layer name",{exact:true}).fill(name);
  if (from !== "Base") await expect(button(page,"Require parent")).toHaveAttribute("aria-pressed","true");
  await button(page,"Create sublayer").click();
  for (const id of held) await (await plateButton(page,id)).click();
  await button(page,"Done choosing hold buttons").click();
  await expect(page.getByRole("group",{name:"Button layouts",exact:true})
    .getByRole("button",{name,exact:true})).toHaveAttribute("aria-pressed","true");
}

async function promote(page: Page, name: string) {
  await button(page,"Rules & conditions").click();
  await button(page,"Set sublayer priorities").click();
  const order = page.getByRole("table", {name:"Replacement order",exact:true});
  const first = order.locator("tbody tr").first();
  const moveUp = order.getByRole("button",{name:"Move " + name + " up",exact:true});
  // A nested hold starts above its parent. Exercise both priority changes.
  if (await moveUp.isDisabled()) await order.getByRole("button",{name:"Move " + name + " down",exact:true}).click();
  await expect(first).not.toContainText(name);
  await moveUp.click();
  await expect(first).toContainText(name);
}

function scenario(page: Page) {
  const panel = page.getByRole("region", {name:"Scenario inspector"});
  const output = panel.getByRole("region", {name:"Controller output"});
  return {
    toggle: (id:string) => panel.getByRole("group",{name:"Press or release a button",exact:true})
      .getByRole("button",{name:id,exact:true}).click(),
    row: (label:string) => output.getByRole("row",{name:new RegExp("^"+label)}).getByRole("cell"),
  };
}

test("Five directions retain authoritative mirrors and offsets", async ({page}, info) => {
  await page.setViewportSize({width:1440,height:900});
  await openNewModifierStudy(page);
  const directions = page.getByRole("group", { name: "Input direction", exact: true });
  await expect(directions.getByRole("button",{name:/^4 -/})).toHaveCount(0);
  await expect(page.getByLabel("X offset",{exact:true})).toHaveValue("0");
  await directions.getByRole("button",{name:"6 - Right",exact:true}).click();
  await page.getByLabel("X offset",{exact:true}).fill("-128");
  await page.getByLabel("Y offset",{exact:true}).fill("0");
  await expect(page.getByRole("button",{name:/^Apply to .+ · 6$/})).toBeDisabled();
  await direction(page,3,35,-45);
  await direction(page,9,35,45);
  await direction(page,6,40,45);
  await expect(page.locator(".design-readouts > div").first()).toContainText("X +40, Y +45");
  await page.getByLabel("Edit all nine independently").check();
  for (const target of [1,7]) {
    await directions.getByRole("button",{name:new RegExp(`^${target} - `)}).click();
    await expect(page.getByLabel("X offset",{exact:true})).toHaveValue("-35");
    await expect(page.getByLabel("Y offset",{exact:true})).toHaveValue(target === 1 ? "-45" : "45");
  }
  await directions.getByRole("button",{name:"4 - Left",exact:true}).click();
  await expect(page.getByLabel("X offset",{exact:true})).toHaveValue("-40");
  await expect(page.getByLabel("Y offset",{exact:true})).toHaveValue("45");
  await direction(page,4,-31,45);
  await page.getByLabel("Edit all nine independently").uncheck();
  await expect(page.getByLabel("X offset",{exact:true})).toHaveValue("40");
  await page.getByLabel("Edit all nine independently").check();
  await directions.getByRole("button",{name:"4 - Left",exact:true}).click();
  await expect(page.getByLabel("X offset",{exact:true})).toHaveValue("-31");
  await save(page);
  await capture(page,info,"mirrors");
});

test("Multiple goals find and map promoted attacks", async ({page}, info) => {
  await page.setViewportSize({width:1440,height:900});
  await openNewModifierStudy(page);
  await chooseTaxonomyOption(page, "Goal", forwardAttack, "target-source-backed-grounded-attacks-standing-forward-left-stick-upward-f-tilt");
  await page.getByRole("button",{name:"Add goal",exact:true}).click();
  await chooseTaxonomyOption(page, "Goal 2", standingWalk, "target-semantic-standing-ground-walk");
  await page.getByRole("button",{name:"Find coordinates"}).click();
  await expect(page.getByText(/coordinates match this query/)).toBeVisible();
  const pointMatches = page.getByRole("list", { name: "Point matches", exact: true });
  const pointResult = (label: string) => pointMatches.getByRole("listitem").filter({ hasText: label });
  await expect(pointResult("Upward F-Tilt")).toContainText("Matches");
  await expect(pointResult("Walk")).toContainText("Matches");
  const map = page.getByRole("group", {name:"Color map",exact:true});
  await expect(map.getByRole("button", { name: "Selected goals together", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Stick geometry", exact: true })).toHaveCount(0);
  await chooseTaxonomyOption(page, "Color map", ["Attacks", "Standing"], "source:grounded_attacks_standing_forward_left_stick");
  await expect(page.getByText("Upward F-Tilt", { exact:true }).first()).toBeVisible();
  await chooseTaxonomyOption(page, "Color map", ["Selected goals"], "together");
  await capture(page,info,"goal-overlay");
  await chooseTaxonomyOption(page, "Goal 2", forwardAttack, "target-source-backed-grounded-attacks-standing-forward-left-stick-d-tilt");
  await page.getByRole("button",{name:"Find coordinates"}).click();
  await expect(page.getByText("No coordinate meets every goal.")).toBeVisible();
  await chooseNumericRange(page, "Goal 2", "Horizontal (X)", "80", "127");
  await expect(map.getByRole("button",{name:"Effective X 80 to 127", exact:true})).toHaveCount(1);
  await page.getByLabel("X offset",{exact:true}).fill("0");
  await page.getByLabel("Y offset",{exact:true}).fill("0");
  await expect(pointResult("Effective X 80 to 127")).toContainText("Outside zone");
});

test("Verified plate controls bind modifiers and configure SOCD", async ({page},info) => {
  const accepted = resolve("contracts/glyph-package-v1");
  const mk6 = resolve(accepted,"wire/glyph/config/glyph/glyph_mk6/include");
  const viewer = readFileSync(resolve(mk6,"button_positions.hpp"),"utf8");
  const matrix = readFileSync(resolve(mk6,"matrix_definition.hpp"),"utf8");
  const config = readFileSync(resolve(accepted,"resource/accepted-config.proto"),"utf8");
  for (const [plate,symbol] of [["Everything","full_layout"],["FGC","fgc"],["Split FGC","split_fgc"],
    ["Platform Fighter","platform_fighter"]] as const) {
    const table = viewer.match(new RegExp(`^InputViewerButton ${symbol}_buttons\\[\\] = \\{([\\s\\S]*?)^\\};`, "m"))?.[1] ?? "";
    expect(glyphMk6Geometry.plates[plate]).toEqual(Array.from(table.matchAll(/BTN_(\w+)/g),match => match[1]));
  }
  for (const input of Object.keys(glyphMk6Geometry.centers) as (keyof typeof glyphMk6Geometry.centers)[]) {
    expect(matrix).toMatch(new RegExp(`\\bBTN_${input}\\b`));
    expect(config).toMatch(new RegExp(`BTN_${input} = ${physicalButtonNumber(input)};`));
  }
  await page.setViewportSize({width:1440,height:900});
  await newProfile(page,"Plate and SOCD");
  const layouts = page.getByRole("group", {name:"Button layouts",exact:true});
  const layout = (name: string) => layouts.getByRole("button",{name,exact:true});
  const output = (name: string) => page.getByRole("group",{name:"Game button assignments",exact:true})
    .getByRole("button",{name,exact:true});
  const rf1 = await plateButton(page,"RF1");
  const rf2 = await plateButton(page,"RF2");
  await rf1.click();
  await output("Digital B").click();
  await expect(rf1).toHaveAccessibleName("RF1 · B");
  await rf2.click();
  await output("Digital X").click();
  await expect(rf2).toHaveAccessibleName("RF2 · X");
  await addLayer(page,"Base","LT3 layout",["LT3"]);
  await expect(rf2).toHaveAccessibleName("RF2 · X");
  await rf1.click();
  await output("Digital B").click();
  await output("GameCube Z / Switch R").click();
  await expect(rf1).toHaveAccessibleName("RF1 · Z");
  await addLayer(page,"LT3 layout","Followup",["RF3"]);
  await expect(rf2).toHaveAccessibleName("RF2 · X");
  await expect(rf1).toHaveAccessibleName("RF1 · Z");
  await rf1.click();
  await output("Digital A").click();
  await expect(rf1).toHaveAccessibleName("RF1 · Z+A");
  await button(page,"Rename sublayer").click();
  await page.getByLabel("Layer name",{exact:true}).fill("LT3 + RF3 layout");
  await button(page,"Save layer name").click();
  await expect(layout("LT3 + RF3 layout")).toHaveAttribute("aria-pressed","true");
  await layout("Base").click();
  await expect(rf1).toHaveAccessibleName("RF1 · B");
  await page.getByText("Profile capacity",{exact:true}).click();
  await expect(page.getByRole("meter",{name:"Button replacements"})).toHaveAttribute("value","2");
  await expect(page.getByRole("meter",{name:"Button replacements"})).toHaveAttribute("max","128");
  await page.getByText("Profile capacity",{exact:true}).click();
  await promote(page,"LT3 + RF3 layout");
  await button(page,"Rules & conditions").click();
  const rules = page.getByRole("table",{name:"Sublayer rules"});
  const child = rules.getByRole("row").filter({hasText:"LT3 + RF3 layout"});
  await expect(child).toContainText("Hold RF3");
  await expect(child).toContainText("While LT3 layout is active");
  await button(page,"Test these rules").click();
  const {toggle,row} = scenario(page);
  await toggle("RF3");
  await toggle("RF1");
  await expect(row("Active sublayers")).toHaveText("Base only");
  await expect(row("Game buttons")).toHaveText("Digital B");
  await toggle("LT3");
  await expect(row("Active sublayers")).toContainText("LT3 + RF3 layout");
  await expect(row("Game buttons")).toContainText("Digital A");
  await expect(row("Game buttons")).toContainText("GameCube Z");
  await capture(page,info,"rules");
  await toggle("RF3");
  await expect(row("Active sublayers")).toHaveText("LT3 layout");
  await expect(row("Game buttons")).toHaveText("GameCube Z / Switch R");
  await button(page,"Sublayers").click();
  await button(page,"Edit layout for LT3 + RF3 layout").click();
  await expect(layout("LT3 + RF3 layout")).toHaveAttribute("aria-pressed","true");
  await expect(rf1).toHaveAccessibleName("RF1 · Z+A");
  await layout("Base").click();
  for (const [id, direction] of [["LF3", "Right stick left"], ["LF1", "Right stick right"]] as const) {
    await (await plateButton(page,id)).click();
    await button(page,direction).click();
  }
  await button(page,"Opposite directions (SOCD)").click();
  const policy=page.getByRole("group",{name:"Right stick X",exact:true}).getByRole("button",{name:"Second input priority (2IP)",exact:true});
  await policy.click();
  await expect(policy).toHaveAttribute("aria-pressed","true");
  await capture(page,info,"socd");
  await save(page);
  await page.getByRole("link",{name:"Review",exact:true}).click();
  await toggle("LF3");
  await expect(row("Right stick")).toHaveText("Left 100");
  await toggle("LF1");
  await expect(row("Right stick")).toHaveText("Right 100");
  await toggle("LF1");
  await expect(row("Right stick")).toHaveText("Left 100");
});

test("Profile RGB and rules survive explicit save and reopen", async ({page},info) => {
  await page.setViewportSize({width:1440,height:900});
  await newProfile(page,"Lighted buttons");
  await (await plateButton(page,"MB2")).click();
  await expect(page.getByText("MB2 has no per-button light.", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Button color",{exact:true})).toHaveCount(0);
  await (await plateButton(page,"MB1")).click();
  await expect(page.getByRole("combobox",{name:"Lighting button",exact:true})).toHaveValue("MB1");
  await expect(page.getByText("Menu button", {exact:true})).toBeVisible();
  await (await plateButton(page,"LF1")).click();
  const light = await plateButton(page,"LF1");
  await page.getByLabel("Button color",{exact:true}).fill("#14b8a6");
  await page.mouse.move(0, 0);
  await expect.poll(() => light.evaluate(node => getComputedStyle(node, "::before").borderTopColor)).toBe("rgb(20, 184, 166)");
  await expect(light).toHaveCSS("border-top-color", "rgb(101, 112, 121)");
  await expect(light).toHaveCSS("background-color", "rgb(37, 43, 48)");
  await expect(page.getByLabel("Button color",{exact:true})).toHaveValue("#14b8a6");
  await capture(page,info,"rgb");
  await page.getByRole("button",{name:"Digital B",exact:true}).click();
  await expect(light).toHaveAccessibleName("LF1 · B");
  await save(page);
  await page.getByRole("link",{name:"My Profiles",exact:true}).click();
  await expect(page.getByText("Lighted buttons",{exact:true})).toBeVisible();
  const row=page.getByRole("row").filter({hasText:"Lighted buttons"});
  await row.getByRole("button",{name:"Open profile",exact:true}).click();
  await page.getByRole("link",{name:"Controller",exact:true}).click();
  await (await plateButton(page,"LF1")).click();
  await expect(page.getByLabel("Button color",{exact:true})).toHaveValue("#14b8a6");
  await page.getByRole("button",{name:"No light",exact:true}).click();
  await expect(page.getByLabel("Button color",{exact:true})).toHaveValue("#000000");
  await expect.poll(() => light.evaluate(node => getComputedStyle(node, "::before").borderTopColor)).toBe("rgba(0, 0, 0, 0)");
  await expect(light).toHaveAccessibleName("LF1 · B");
});

test("Independent game-button groups keep separate priority and activate together", async ({page}) => {
  await newProfile(page, "Two groups");
  for (const [input, output] of [["LF4", "Digital A"], ["RF1", "Digital X"]]) {
    await (await plateButton(page,input!)).click();
    await page.getByRole("button", {name:output!, exact:true}).click();
  }
  const output = (name:string) => page.getByRole("group",{name:"Game button assignments",exact:true})
    .getByRole("button",{name:"Digital "+name,exact:true});
  const replace = async (id:string,before:string,after:string) => {
    await (await plateButton(page,id)).click();
    await output(before).click();
    await output(after).click();
    await expect(await plateButton(page,id)).toHaveAccessibleName(id+" · "+after);
  };
  await addLayer(page,"Base","Left actions",["LT1"]);
  await replace("LF4","A","B");
  await addLayer(page,"Left actions","Left followup",["LT2"]);
  await replace("LF4","B","Y");
  await button(page,"Base").click();
  await addLayer(page,"Base","Right actions",["RT1"]);
  await replace("RF1","X","A");
  await expect(await plateButton(page,"LF4")).toHaveAccessibleName("LF4 · A");
  await promote(page,"Left followup");
  await save(page);
  await page.reload();
  await page.getByRole("link",{name:"Review",exact:true}).click();
  const {toggle,row} = scenario(page);
  for (const id of ["LT1","LT2","RT1","LF4","RF1"]) await toggle(id);
  await expect(row("Active sublayers")).toContainText("Left followup");
  await expect(row("Active sublayers")).toContainText("Right actions");
  await expect(row("Game buttons")).toContainText("Digital Y");
  await expect(row("Game buttons")).toContainText("Digital A");
  await toggle("LT2");
  await expect(row("Game buttons")).toContainText("Digital B");
  await expect(row("Game buttons")).toContainText("Digital A");
  await expect(row("Game buttons")).not.toContainText("Digital Y");
  await toggle("RT1");
  await expect(row("Game buttons")).toContainText("Digital X");
  await expect(row("Game buttons")).toContainText("Digital B");
  await expect(row("Game buttons")).not.toContainText("Digital A");
});

test("A saved stick modifier changes button actions without adding a layout", async ({page}, info) => {
  await page.setViewportSize({width:1440,height:900});
  await openNewModifierStudy(page, "Tilt");
  for (const [value,x,y] of [[2,0,-38],[3,36,-34],[6,40,0],[9,36,34],[8,0,38]]) {
    await direction(page,value!,x!,y!);
  }
  await save(page);
  await newProfile(page,"Stick functions");
  const layouts = page.getByRole("group", {name:"Button layouts",exact:true});
  const button = await plateButton(page,"LF4");
  await button.click();
  await page.getByRole("button", {name:"Digital A",exact:true}).click();
  await page.getByText("Use a saved modifier design",{exact:true}).click();
  const modifier = page.getByLabel("Saved reusable modifier",{exact:true});
  await modifier.selectOption({label:"Tilt"});
  await expect(button).toHaveAccessibleName("LF4 · A · Tilt");
  await expect(layouts.getByRole("button")).toHaveText(["Base"]);
  await expect(page.getByRole("button",{name:"Left stick left",exact:true})).toBeEnabled();
  await addLayer(page,"Base","Alt layout",["LT3"]);
  await button.click();
  await expect(layouts.getByRole("button",{name:"Alt layout",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(button).toHaveAccessibleName("LF4 · A · Tilt");
  await expect(page.getByRole("region",{name:"Selected sublayer activation"}).locator("kbd")).toContainText(["LT3"]);
  await capture(page,info,"separate-modifier-and-sublayer");
  await page.getByLabel("Use modifier",{exact:true}).selectOption({label:"No modifier"});
  await expect(button).toHaveAccessibleName("LF4 · A");
  await layouts.getByRole("button",{name:"Base",exact:true}).click();
  await expect(button).toHaveAccessibleName("LF4 · A · Tilt");
  await expect(layouts.getByRole("button")).toHaveText(["Base","Alt layout"]);
});
