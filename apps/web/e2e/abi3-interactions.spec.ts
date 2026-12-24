import { expect,test } from "@playwright/test";

test("Explore an overlap, check every subset, and inspect the same simultaneous result", async ({page})=>{
  const button = (name:string)=>page.getByRole("button",{name,exact:true});
  await page.goto("/");
  await page.getByRole("button",{name:/^(New profile|Create a profile offline)$/}).click();
  await page.getByLabel("Start with button assignments").uncheck();
  await page.getByLabel("Profile name",{exact:true}).fill("Overlaps");
  await button("Create profile").click();
  await page.getByRole("link",{name:"Controller",exact:true}).click();
  const plate = page.getByRole("group",{name:/plate buttons$/}).first();
  for (const [id,label,offset] of [["LT3","Tilt","45"],["RF3","Mode","65"]] as const) {
    await plate.getByRole("button",{name:new RegExp("^"+id+"(?: ·|$)")}).click();
    await button("New modifier").click();
    await page.getByLabel("Modifier name",{exact:true}).fill(label);
    await page.getByLabel("X offset for direction 5",{exact:true}).fill(offset);
    await button("Create and assign to "+id).click();
  }
  await button("Try holds").click();
  await button("Explore combinations").click();
  await button("Compare all 4 holds").click();
  const table = page.getByRole("table",{name:"Simultaneous button combinations"});
  await expect(table.locator("tbody tr")).toHaveCount(4);
  await page.getByLabel("Only overlaps").check();
  await expect(table.locator("tbody tr")).toHaveCount(1);
  const x = await table.locator("tbody td:nth-child(3) strong").innerText();
  await table.getByRole("button",{name:"Try RF3 + LT3"}).click();
  const live = page.getByRole("region",{name:"Controller output"});
  await expect(live.getByRole("row",{name:/^Held on Glyph/})).toContainText("RF3, LT3");
  await expect(live.getByRole("row",{name:/^Left stick/})).toContainText("Right "+x.match(/45|65/)![0]);
  await button("Explore combinations").click();
  await expect(table.locator("tbody tr")).toHaveCount(1);
  await page.getByLabel("Only overlaps").uncheck();
  const picker = page.getByRole("group",{name:"Choose buttons to compare"});
  for(const key of ["LF1","LF2","LF3","LF4"]) await picker.getByRole("button",{name:key,exact:true}).click();
  await expect(table.locator("tbody tr")).toHaveCount(64);
  await expect(picker.getByRole("button",{name:"LT4",exact:true})).toBeDisabled();
  await expect(picker.getByRole("button",{name:"MB1",exact:true})).toBeDisabled();
});
