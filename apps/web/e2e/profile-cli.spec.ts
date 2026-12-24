import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";

const tool = fileURLToPath(new URL("../../../tools/profile/", import.meta.url));
async function run(...args: string[]) {
  const { stdout } = await promisify(execFile)(process.execPath, ["cli.mjs", ...args], { cwd: tool });
  const result = JSON.parse(stdout);
  expect(result.ok).toBe(true);
  return result;
}

test("A CLI profile stays editable and matches its scenarios after a browser round trip", async ({ page }, info) => {
  const profile = info.outputPath("practice.json");
  const backup = info.outputPath("saved.json");
  const initial = await run("create", "--name", "Practice", "--recipe", "examples/practice.recipe.json", "--out", profile);
  await page.goto("/");
  await page.getByRole("button", {name:"Open or import a file"}).click();
  await page.getByLabel("Choose file", {exact:true}).setInputFiles(profile);
  await page.getByRole("button", {name:"Open inspected project"}).click();
  await page.getByRole("link", {name:"Controller", exact:true}).click();
  await expect(page.getByRole("group",{name:"Button layouts"}).getByRole("button", {name:"Thumb X"})).toBeVisible();
  await page.getByRole("button", {name:"Try holds", exact:true}).click();
  const plate = page.getByRole("group", {name:/plate buttons$/});
  const outputs = page.getByRole("region", {name:"Controller output"}).getByRole("row",{name:/^Game buttons/});
  for (const [id, label] of [["RF1","Digital A"],["LT3","Digital X"],["LT3","Digital A"]] as const) {
    await plate.getByRole("button", {name:new RegExp("^" + id + "(?: ·|$)")}).click();
    await expect(outputs).toContainText(label);
  }
  await page.getByRole("button", {name:"Back to editing"}).click();
  await page.getByRole("button", {name:"Save locally", exact:true}).click();
  await expect(page.getByText("Saved locally", {exact:true}).first()).toBeVisible();
  await page.getByRole("link", {name:"File / Share"}).click();
  const started = page.waitForEvent("download");
  await page.getByRole("button", {name:"Export project backup"}).click();
  await (await started).saveAs(backup);
  expect(await readFile(backup)).toEqual(await readFile(profile));
  const checked = await run("test", backup, "examples/practice.tests.json");
  expect(checked.packageSha256).toBe(initial.packageSha256);
});

// Give the picker a private Chromium directory. The page uses real file handles,
// while the agent runs in its own Node process against a separate working copy.
async function startHandoff(page: import("@playwright/test").Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, "showDirectoryPicker", {value:async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle("Practice", {create:true})});
  });
  await page.goto("/");
  await page.getByRole("button", {name:"Create a profile offline"}).click();
  await page.getByLabel("Start with button assignments").uncheck();
  await page.getByLabel("Profile name",{exact:true}).fill("My draft");
  await page.getByRole("button", {name:"Create profile", exact:true}).click();
  const controller = page.getByRole("link",{name:"Controller",exact:true});
  await controller.click();
  const key = (id: string) => page.getByRole("group",{name:/plate buttons$/})
    .getByRole("button",{name:new RegExp("^" + id + "(?: ·|$)")});
  const digital = (label: string) => page.getByRole("button",{name:"Digital " + label,exact:true});
  await key("RF1").click();
  await digital("A").click();
  await page.getByRole("link",{name:"File / Share"}).click();
  await page.getByRole("button",{name:"Choose working folder"}).click();
  const instructions = page.getByLabel("Instructions for your agent");
  await expect(instructions).toBeVisible();
  await expect(instructions).toHaveValue(/verify-goals.*--goals/);
  const name = (await instructions.inputValue()).match(/senscope-[0-9a-f-]+\.json/)![0];
  const snapshot = await page.evaluate(async name => {
    const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle("Practice");
    return (await (await folder.getFileHandle(name)).getFile()).text();
  },name);
  const deliver = async (result:string) => page.evaluate(async ({name, result}) => {
    const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle("Practice");
    const file = await folder.getFileHandle(name.replace(/\.json$/, ".ready.json"), {create:true});
    const writer = await file.createWritable();
    await writer.write(result);
    await writer.close();
  },{name,result});
  return {key, digital, name, snapshot, controller, deliver};
}

test("Agent finishes an unsaved Inputs draft, updates the open layout and keeps local undo and redo", async ({page},info) => {
  const {writeFile} = await import("node:fs/promises");
  const {name, snapshot, key, controller, deliver} = await startHandoff(page);
  const start = info.outputPath(name), draft = info.outputPath("draft.json"), tests = info.outputPath("checks.json");
  await writeFile(start, snapshot);
  await run("inspect", start, "--out", draft);
  const edit = JSON.parse(await readFile(draft, "utf8"));
  const first = edit.source.groups.find((row:{physical:string}) => row.physical === "RF1");
  expect(first.base.digital).toEqual(["buttonA"]);
  edit.source.groups.push({...first, physical:"RF2", base:{...first.base, digital:["buttonX"]}});
  await writeFile(draft, JSON.stringify(edit));
  await writeFile(tests, JSON.stringify({scenarios:[{name:"Keep A and add X", steps:[
    {held:["RF1"], expect:{buttons:["buttonA"]}},
    {held:["RF2"], expect:{buttons:["buttonX"]}},
    {held:[], expect:{buttons:[]}},
  ]}]}));
  const result = await run("finish",draft,"--from",start,"--tests",tests);
  await controller.click();
  await expect(key("RF1")).toHaveAccessibleName("RF1 · A");
  await deliver(await readFile(result.file, "utf8"));
  await expect(key("RF2")).toHaveAccessibleName("RF2 · X");
  await expect(page.getByText(/Agent changes loaded.*RF2/)).toBeVisible();
  await page.getByRole("button",{name:"Undo agent changes"}).click();
  await expect(key("RF2")).not.toHaveAccessibleName("RF2 · X");
  await expect(key("RF1")).toHaveAccessibleName("RF1 · A");
  await page.getByRole("button",{name:"Redo agent changes"}).click();
  await expect(key("RF2")).toHaveAccessibleName("RF2 · X");
  await page.getByRole("button",{name:"Save locally",exact:true}).click();
  await expect(page.locator(".ide-page-head [role=status]")).toHaveText("Saved locally");
  await page.reload();
  await expect(key("RF2")).toHaveAccessibleName("RF2 · X");
  await expect(key("RF1")).toHaveAccessibleName("RF1 · A");
});

test("Saving the same draft while waiting still accepts the result", async ({page}) => {
  const {snapshot, controller, key, deliver} = await startHandoff(page);
  await page.getByRole("button",{name:"Save locally", exact:true}).click();
  await expect(page.locator(".ide-page-head [role=status]")).toHaveText("Saved locally");
  await controller.click();
  const project = JSON.parse(snapshot);
  const source = JSON.parse(project.native_source_text);
  source.groups.find((row:{physical:string}) => row.physical === "RF1").base.digital = ["buttonB"];
  await deliver(JSON.stringify({...project, native_source_text:JSON.stringify(source)}));
  await expect(key("RF1")).toHaveAccessibleName("RF1 · B");
  await page.getByRole("button",{name:"Undo agent changes"}).click();
  await expect(key("RF1")).toHaveAccessibleName("RF1 · A");
  await expect(page.locator(".ide-page-head [role=status]")).toHaveText("Saved locally");
});

test("Agent result cannot replace newer edits or an unrelated project", async ({page}) => {
  const {snapshot, controller, key, digital, deliver} = await startHandoff(page);
  const old = JSON.parse(snapshot);
  await deliver(JSON.stringify({...old, project_id:"someone-else"}));
  await expect(page.getByRole("alert")).toContainText("different profile");
  await controller.click();
  await key("RF3").click();
  await digital("B").click();
  await deliver(snapshot);
  await page.getByRole("button", {name:"Check again"}).click();
  await expect(page.getByText(/Automatic loading stopped/)).toBeVisible();
  await expect(key("RF3")).toHaveAccessibleName("RF3 · B");
  await expect(key("RF1")).toHaveAccessibleName("RF1 · A");
  await page.getByRole("button",{name:"Stop watching"}).click();
  await expect(page.getByText(/Stopped watching/)).toBeVisible();
});

test("Solved gameplay offsets survive Design and a project backup", async ({page},info) => {
  const profile = info.outputPath("travel.json");
  const checks = "examples/travel.checks.json";
  const created = await run("create", "--name", "Travel", "--backends", "gamecube",
    "--recipe", "examples/travel.recipe.json", "--goals", checks, "--out", profile);
  expect(created.gameplay.checks).toBe(6);
  await page.goto("/");
  await page.getByRole("button", {name:"Open or import a file"}).click();
  await page.getByLabel("Choose file", {exact:true}).setInputFiles(profile);
  await page.getByRole("button", {name:"Open inspected project"}).click();
  await page.getByRole("link", {name:"Design",exact:true}).click();
  await page.getByRole("button",{name:"Travel",exact:true}).click();
  await page.getByRole("button",{name:/^9 - /}).click();
  await expect(page.getByLabel("X offset",{exact:true})).toHaveValue("46");
  await expect(page.getByLabel("Y offset",{exact:true})).toHaveValue("52");
  await page.getByRole("link", {name:"File / Share"}).click();
  const started = page.waitForEvent("download");
  await page.getByRole("button", {name:"Export project backup"}).click();
  const backup = info.outputPath("backup.json");
  await (await started).saveAs(backup);
  const reopened = await run("verify-goals", backup, checks);
  expect(reopened.packageSha256).toBe(created.packageSha256);
});
