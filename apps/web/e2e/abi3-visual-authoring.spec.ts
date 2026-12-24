import { test, expect, type Page } from "@playwright/test";

const action=(page:Page,name:string)=>page.getByRole("button",{name,exact:true});
const key=(page:Page,id:string)=>page.getByRole("group",{name:/plate buttons$/}).first()
  .getByRole("button",{name:new RegExp("^"+id+"(?: ·|$)")});

test.beforeEach(async({page})=>{
  await page.goto("/");
  await page.getByRole("button",{name:/^(New profile|Create a profile offline)$/}).click();
  await page.getByLabel("Start with button assignments").uncheck();
  await page.getByLabel("Profile name",{exact:true}).fill("From scratch");
  await action(page,"Create profile").click();
  await page.getByRole("link",{name:"Controller",exact:true}).click();
});

test("Make a shared modifier directly on a button and split it only for a sublayer",async({page})=>{
  await key(page,"LT5").click();
  await action(page,"New modifier").click();
  await page.getByLabel("Modifier name",{exact:true}).fill("X1");
  await page.getByLabel("X offset for direction 6",{exact:true}).fill("35");
  await action(page,"Create and assign to LT5").click();
  await expect(key(page,"LT5")).toHaveAccessibleName("LT5 · X1");
  await action(page,"New sublayer from Base").click();
  await page.getByLabel("Layer name",{exact:true}).fill("Extra");
  await action(page,"Create sublayer").click();
  await key(page,"LT3").click();
  await action(page,"Done choosing hold buttons").click();
  await key(page,"LT5").click();
  await expect(page.getByText("Shares rules and combinations with LT5 in Base.")).toBeVisible();
  await action(page,"Use coordinates only · separate rules").click();
  await expect(key(page,"LT5")).toHaveAccessibleName("LT5 · X1 #2");
  await action(page,"Base").click();
  await expect(key(page,"LT5")).toHaveAccessibleName("LT5 · X1 #1");
  await key(page,"MB2").click();
  const picker=page.getByLabel("Use modifier",{exact:true});
  await picker.selectOption({label:"X1 #1 · left stick · LT5"});
  await expect(key(page,"MB2")).toHaveAccessibleName("MB2 · X1 #1");
  await page.getByText("Profile capacity",{exact:true}).click();
  await expect(page.getByRole("meter",{name:"Modifier assignments"})).toHaveAttribute("value","2");
});

test("Short modifier names fit the narrower Try holds buttons", async ({page}) => {
  await page.setViewportSize({width:1512, height:905});
  for (const [id, name] of [["RF8", "Mode"], ["RT1", "Tilt2"]] as const) {
    await key(page,id).click();
    await action(page,"New modifier").click();
    await page.getByLabel("Modifier name",{exact:true}).fill(name);
    await action(page,"Create and assign to "+id).click();
  }
  await action(page,"Try holds").click();
  const plate = page.getByRole("group",{name:"Press or release a button"});
  for (const width of [1512, 1280]) {
    await page.setViewportSize({width,height:905});
    for (const name of ["Mode", "Tilt2"]) {
      const face = plate.getByText(name,{exact:true});
      await expect(face).toBeVisible();
      expect(await face.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
  }
});

test("Remember a linked trigger strength while unassigned and keep both digital direction settings",async({page})=>{
  const tile=action(page,"GameCube L / Switch ZL");
  await key(page,"LT1").click();
  await tile.click();
  await action(page,"Output settings").click();
  for(const stick of ["Left","Right"]) await page.getByLabel(stick+" stick digital directions").check();
  const strength=page.getByLabel("L press value");
  await expect(strength).toHaveValue("254");
  await strength.fill("140");
  await action(page,"Set L value").click();
  await action(page,"Inputs").click();
  await key(page,"LT1").click();
  await tile.click();
  await action(page,"Output settings").click();
  await expect(strength).toHaveCount(0);
  await expect(page.getByText(/saved strength of 140/)).toBeVisible();
  await action(page,"Inputs").click();
  await key(page,"LT4").click();
  await tile.click();
  await action(page,"Output settings").click();
  await expect(strength).toHaveValue("140");
  await action(page,"Save locally").click();
  await expect(page.getByText("Saved locally",{exact:true}).first()).toBeVisible();
  await page.getByRole("link",{name:"File / Share"}).click();
  const [backup]=await Promise.all([page.waitForEvent("download"),action(page,"Export project backup").click()]);
  const {readFile}=await import("node:fs/promises");
  const source=JSON.parse(JSON.parse(await readFile(await backup.path(),"utf8")).native_source_text);
  expect(source.gates).toMatchObject({leftStickDigital:"true",rightStickDigital:"true"});
  expect(source.triggers).toContainEqual({target:"triggerL",priority:0,when:"original:LT4",value:140});
});

test("An inline modifier keeps a pending hold, previews its winning priority and saves a check",async({page})=>{
  await action(page,"Stick rules").click();
  await key(page,"RF9").click();
  await action(page,"Try these holds").click();
  await action(page,"Use modifier coordinates").click();
  await action(page,"Design a left stick modifier").click();
  await page.getByLabel("Modifier name",{exact:true}).fill("Center");
  await action(page,"Always center").click();
  await action(page,"Create and use").click();
  const preview=page.getByRole("region",{name:"Rule preview"});
  await expect(preview.getByText("Preview · RF9")).toBeVisible();
  await expect(preview.getByRole("row",{name:/^Left stick/})).toContainText("Center");
  await action(page,"Also change right stick").click();
  await action(page,"New reusable condition").click();
  const condition=page.getByRole("dialog",{name:"New reusable condition"});
  await condition.getByLabel("Condition name").fill("Unless right hand");
  await condition.getByRole("button",{name:"Block if active"}).click();
  await condition.getByRole("button",{name:"Hold any"}).click();
  for (const id of ["RF7","RF8"]) await condition.getByRole("button",{name:id,exact:true}).click();
  await action(page,"Create and use condition").click();
  await expect(page.getByRole("button",{name:/^Block if Unless right hand/})).toBeVisible();
  await expect(preview.getByText("Preview · RF9")).toBeVisible();
  await preview.getByRole("button",{name:"RF8",exact:true}).click();
  await expect(preview.getByRole("row",{name:/^Left stick/})).toContainText("Usual output");
  await action(page,"Try rule").click();
  await action(page,"Save preview as a check").click();
  await action(page,"Save check").click();
  await action(page,"Add hold rule").click();
  await page.getByRole("link",{name:"Review",exact:true}).click();
  const checks=page.getByRole("region",{name:"Saved checks"});
  await expect(checks).toContainText("RF9 · Passed");
  await action(page,"Replay check").click();
  const results=page.getByRole("region",{name:"Controller output"});
  await expect(results.getByRole("row",{name:/^Winner · Left stick/})).toContainText("Center · Priority 1 · Fixed");
  await expect(results.getByRole("row",{name:/^Winner · Right stick/})).toContainText("Priority 1 · Fixed");
});

test("Base, inherited, changed and disabled assignments keep both panels and the controls aligned",async({page})=>{
  await page.setViewportSize({width:1512,height:905});
  await key(page,"RF5").click();
  await action(page,"Digital A").click();
  await action(page,"New modifier").click();
  await action(page,"Create and assign to RF5").click();
  const layer = "Hold for another assignment";
  await action(page,"New sublayer from Base").click();
  await page.getByLabel("Layer name",{exact:true}).fill(layer);
  await action(page,"Create sublayer").click();
  await key(page,"LT3").click();
  await action(page,"Done choosing hold buttons").click();
  await key(page,"RF5").click();
  const panel=page.getByRole("region",{name:"Selected physical input"});
  const layouts=page.getByRole("group",{name:"Button layouts"});
  const bounds = () => Promise.all([
    page.getByRole("group",{name:/plate buttons$/}).first(), layouts, panel,
    panel.getByRole("group",{name:"Game button assignments"}),
    panel.getByRole("group",{name:"Left stick", exact:true}),
    panel.getByRole("group",{name:"While held",exact:true}),
    panel.getByLabel("Use modifier",{exact:true}),
    page.getByText("Button lighting",{exact:true}).first(),
  ].map(locator=>locator.boundingBox()));
  for (const [width,height] of [[1512,905],[1280,800],[1920,1080]] as const) {
    await page.setViewportSize({width,height});
    await layouts.getByRole("button",{name:"Base",exact:true}).click();
    // Inline modifier creation can scroll both the page and the sidebar.
    // Compare the visible controls without a browser scroll to an offscreen target.
    await page.evaluate(()=>{window.scrollTo(0,0); return document.fonts.ready;});
    await panel.evaluate(el=>el.scrollTop=0);
    const base=await bounds();
    expect(base.every(Boolean)).toBe(true);
    await layouts.getByRole("button",{name:layer,exact:true}).click();
    await expect(panel.getByText("Inherited",{exact:true})).toBeVisible();
    expect(await bounds()).toEqual(base);
    await action(page,"Digital B").click();
    await expect(panel.getByText("Override",{exact:true})).toBeVisible();
    expect(await bounds()).toEqual(base);
    await action(page,"Disable in this sublayer").click();
    await expect(panel.getByText("Disabled",{exact:true})).toBeVisible();
    expect(await bounds()).toEqual(base);
    await action(page,"Remove override and inherit").click();
    expect(await bounds()).toEqual(base);
  }
});

test("Dismissing undo and redo notifications leaves both the layout and edit history intact",async({page})=>{
  await page.setViewportSize({width:1512,height:905});
  await key(page,"RF2").click();
  await action(page,"Digital A").click();
  const plate=page.getByRole("group",{name:/plate buttons$/}).first();
  const bounds=await plate.boundingBox();
  for (const [verb,past,pressed] of [["Undo","Undone","false"],["Redo","Redone","true"],["Undo","Undone","false"]]) {
    await page.getByRole("button",{name:verb+" RF2 assignments"}).click();
    const status=page.getByRole("status").filter({hasText:past+" · RF2 assignments"});
    await expect(status).toBeVisible();
    expect(await plate.boundingBox()).toEqual(bounds);
    await action(page,"Dismiss notification").click();
    await expect(status).toHaveCount(0);
    await expect(action(page,"Digital A")).toHaveAttribute("aria-pressed",pressed!);
    expect(await plate.boundingBox()).toEqual(bounds);
  }
});

test("Full assignment list explains reuse and lets the user locate and free an unattached slot",async({page})=>{
  for (const id of ["LF1","LF2","LF3","LF4","LF5","LF6","LF7","LF8","RF1","RF2","RF3","RF4","RF5","RF6","RF7","RF8"]) {
    await key(page,id).click();
    await action(page,"New modifier").click();
    await action(page,"Create and assign to "+id).click();
  }
  await action(page,"Manage assignments").click();
  const slots = page.getByRole("table",{name:"Modifier slots"});
  await expect(slots.getByRole("row")).toHaveCount(17);
  await slots.getByRole("button",{name:"RF6 · Base"}).click();
  await expect(page.getByRole("heading",{name:"Input · RF6"})).toBeFocused();
  await page.getByLabel("Use modifier",{exact:true}).selectOption({label:"No modifier"});
  await action(page,"Manage assignments").click();
  await slots.getByRole("button",{name:/^Free Mod/}).click();
  await expect(page.getByRole("meter",{name:"Modifier assignments"})).toHaveAttribute("value","15");
  await expect(action(page,"New modifier")).toBeEnabled();
});

test("An undone inline modifier does not strand a pending direction copy",async({page})=>{
  await action(page,"Stick rules").click();
  await action(page,"Combine both sticks").click();
  await action(page,"Left stick only").click();
  await action(page,"Design a right stick modifier").click();
  await page.getByLabel("Modifier name",{exact:true}).fill("Inline");
  await action(page,"Create and use").click();
  await action(page,"Down-left input").click();
  await action(page,"Up-right offset").click();
  await page.getByRole("button",{name:/^Undo /}).click();
  await expect(page.getByRole("alert")).toContainText("original modifier is no longer available");
  await expect(action(page,"Add combination")).toBeDisabled();
  await action(page,"Discard copy").click();
  await expect(action(page,"Add combination")).toBeEnabled();
  await expect(action(page,"Down-left input")).toBeEnabled();
});
