import { expect, test } from "@playwright/test";

test("Moving L while GameCube is off keeps the saved analog strength with its new button", async ({page}) => {
  const button = (name: string) => page.getByRole("button", {name, exact: true});
  const open = (name: string) => page.getByRole("link", {name, exact: true}).click();
  const plate = page.getByRole("group", {name: /plate buttons$/});
  const pick = (id: string) => plate.getByRole("button", {name: new RegExp("^" + id + "(?: ·|$)")}).click();
  const saveAndReopen = async () => {
    await button("Save locally").click();
    await expect(page.locator(".ide-page-head [role=status]")).toHaveText("Saved locally");
    await page.reload();
    await expect(plate).toBeVisible();
  };
  const setGameCube = async (enabled: boolean) => {
    await open("Profile settings");
    await page.getByRole("checkbox", {name: /GameCube/}).setChecked(enabled);
    await button("Apply package settings").click();
    await expect(button("Discard staged settings")).toHaveCount(0);
    await open("Controller");
    await expect(plate).toBeVisible();
  };

  await page.goto("/");
  await page.getByRole("button", {name: /^(New profile|Create a profile offline)$/}).click();
  await page.getByLabel("Start with button assignments").uncheck();
  await page.getByLabel("Profile name", {exact: true}).fill("Moving L");
  await button("Create profile").click();
  await open("Controller");
  await pick("LT1");
  await button("GameCube L / Switch ZL").click();
  await button("Output settings").click();
  await page.getByLabel("L press value", {exact: true}).fill("140");
  await button("Set L value").click();
  await saveAndReopen();

  await setGameCube(false);
  await pick("LT1");
  await button("Digital L trigger").click();
  await pick("LT4");
  await button("Digital L trigger").click();
  await setGameCube(true);
  await saveAndReopen();

  await button("Try holds").click();
  await page.getByText("Step-by-step diagnostics", {exact: true}).click();
  const press = (id: string) => page.getByRole("group", {name: "Press or release a button", exact: true})
    .getByRole("button", {name: id, exact: true}).click();
  const output = page.getByRole("region", {name: "Controller output"});
  await press("LT1");
  await expect(output.getByRole("row", {name: "Held on Glyph LT1", exact: true})).toBeVisible();
  await expect(output.getByRole("row", {name: "Game buttons None", exact: true})).toBeVisible();
  await expect(page.getByRole("row", {name: "Analog trigger bytes L 0 · R 0", exact: true})).toBeVisible();
  await press("LT1");
  await press("LT4");
  await expect(output.getByRole("row", {name: "Game buttons GameCube L / Switch ZL", exact: true})).toBeVisible();
  await expect(page.getByRole("row", {name: "Analog trigger bytes L 140 · R 0", exact: true})).toBeVisible();
});
