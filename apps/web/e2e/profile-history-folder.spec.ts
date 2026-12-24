import {expect,test} from '@playwright/test';
import {button,emulate,openSet,trace,transcript} from './fixtures/whole-glyph';

test('An ordinary download and export require no history setup or working folder',async({page})=>{
  await emulate(page,await transcript('download'));
  await page.addInitScript(()=>Object.defineProperty(window,'showDirectoryPicker',{value:undefined}));
  await openSet(page);
  await page.getByText('Profile sets · backups and agent tools').click();
  const file=page.waitForEvent('download');
  await button(page,'Export saved set').click();
  expect((await file).suggestedFilename()).toBe('glyph-set.json');
  expect((await trace(page)).requests).toEqual((await transcript('download')).map(f=>f.request_hex));
});

test('A Glyph already open in another tab cannot be taken over',async({page,context})=>{
  await emulate(page,await transcript('download'));
  await openSet(page);
  const next=await context.newPage();
  await emulate(next,await transcript('download'));
  await next.goto('/#/glyph');
  await button(next,'Download from Glyph').click();
  await expect(next.getByRole('alert')).toContainText('Disconnect Glyph in the other Senscope tab first');
  expect((await trace(next)).opened).toBe(0);
  await button(page,'Disconnect').click();
  await expect(button(page,'Disconnect')).toHaveCount(0);
  await button(next,'Download from Glyph').click();
  await expect(next.getByRole('table',{name:'Profile slots'})).toBeVisible();
});

for (const clearDefault of [false,true]) test(clearDefault
  ? 'Reviewing an agent set that only clears a startup default stages the exact result'
  : 'Folder sharing remains optional and returning a design cannot trigger a write',async({page})=>{
  const frames=await transcript('download');
  await emulate(page,frames);
  await page.addInitScript(()=>Object.defineProperty(window,'showDirectoryPicker',{value:()=>navigator.storage.getDirectory()}));
  await openSet(page);
  const panel=page.getByRole('region',{name:'Profile sets',exact:true});
  await panel.getByText('Profile sets · backups and agent tools').click();
  await button(page,'Share set with agent').click();
  const instructions=panel.getByLabel('Set instructions for your agent');
  await expect(instructions).toHaveValue(/set-finish/);
  const name=(await instructions.inputValue()).match(/glyph-[a-f0-9-]+\.json/)![0];
  const set=await page.evaluate(async name=>{
    const dir=await navigator.storage.getDirectory();
    return JSON.parse(await (await (await dir.getFileHandle(name)).getFile()).text());
  },name);
  expect(set.profiles.length).toBe(4);
  expect(set.profiles[0].package_settings.name).toBe('Starter Full');
  if (clearDefault) delete set.defaults.xinput;
  else set.profiles[0].package_settings.name='New name';
  await page.evaluate(async ({name,set})=>{
    const dir=await navigator.storage.getDirectory();
    const writer=await (await dir.getFileHandle(name.replace('.json','.ready.json'),{create:true})).createWritable();
    await writer.write(JSON.stringify(set));
    await writer.close();
  },{name,set});
  await expect(panel.getByText(clearDefault?'1 default changed':'1 edited')).toBeVisible();
  await expect(button(page,'Upload to Glyph')).toHaveCount(0);
  await button(page,'Review agent changes').click();
  if (clearDefault) {
    await expect(page.getByLabel('Saved default for XInput')).toHaveValue('');
    await expect(page.getByLabel('Saved default for DInput')).toHaveValue(set.defaults.dinput);
    await expect(page.getByRole('rowheader')).toHaveCount(4);
  } else await expect(button(page,'Edit New name')).toBeVisible();
  await expect(button(page,'Upload to Glyph')).toBeEnabled();
  await expect(button(page,'Allow one CLI apply')).toHaveCount(0);
  expect((await trace(page)).requests).toEqual(frames.map(f=>f.request_hex));
});
