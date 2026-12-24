import {test, expect, type Page} from "@playwright/test";
import {inspectCompletePackageBytes} from "@senscope/glyph-protocol/complete-package";
import {fileDownload, openWorkspace, productButton, saveCurrent} from "./fixtures/profile-product-helpers";
async function serialAccesses(page: Page) {
  return page.evaluate(() => (window as Window & {serialAccesses?:number}).serialAccesses ?? 0);
}

const choices = new Map([[1,"DInput"], [2,"XInput"], [3,"GameCube"], [7,"Nintendo Switch USB"]]);

async function compile(page: Page) {
  await openWorkspace(page,"File / Share");
  await page.getByText("Download a compiled profile file",{exact:true}).click();
  await productButton(page,"Compile complete profile").click();
  return (await fileDownload(page,"Download compiled package")).bytes;
}

for (const viewport of [{width:1280,height:720},{width:1440,height:900},{width:390,height:844}]) {
  test("ABI3 connection choices survive exact compilation, save, reopen and backup " + viewport.width, async ({context,page}) => {
    await page.setViewportSize(viewport);
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "serial", {get() {
        const scope = window as Window & {serialAccesses?:number};
        scope.serialAccesses = (scope.serialAccesses ?? 0) + 1;
        throw new Error("Offline profile editing must not access the controller");
      }});
    });
    await page.goto("/");
    for (const backends of [[1], [1,2,3,7], [2,3,7], [3,7]]) {
      const name = "USB " + backends.join("-");
      await page.getByRole("button",{name:/^(New profile|Create a profile offline)$/}).click();
      await page.getByLabel("Profile name",{exact:true}).fill(name);
      const connections = page.getByRole("group",{name:"Where you’ll play"});
      for (const label of choices.values()) await connections.getByLabel(label,{exact:true}).uncheck();
      await expect(productButton(page,"Create profile")).toBeDisabled();
      for (const id of backends) await connections.getByLabel(choices.get(id)!,{exact:true}).check();
      await productButton(page,"Create profile").click();
      await saveCurrent(page);
      const bytes = await compile(page);
      expect(inspectCompletePackageBytes(bytes).backends).toEqual(backends);
      const backup = (await fileDownload(page,"Export project backup")).bytes;
      expect(JSON.parse(backup.toString()).package_settings.backends).toEqual(backends);
      expect(await serialAccesses(page)).toBe(0);
      await openWorkspace(page,"My Profiles");
      await page.reload();
      const row = page.getByRole("row").filter({hasText:name});
      await row.getByRole("button",{name:"Open profile"}).click();
      expect(await compile(page)).toEqual(bytes);
      await openWorkspace(page,"My Profiles");
      await productButton(page,"Open / Import").click();
      await page.getByLabel("Choose file",{exact:true}).setInputFiles({name:"backup.json",mimeType:"application/json",buffer:backup});
      await productButton(page,"Open inspected project").click();
      expect(await compile(page)).toEqual(bytes);
      await saveCurrent(page);
      await openWorkspace(page,"My Profiles");
      expect(await serialAccesses(page)).toBe(0);
    }
  });
}
