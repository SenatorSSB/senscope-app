import {expect,test} from '@playwright/test';
import {emulate,openSet,button,trace,transcript} from './fixtures/whole-glyph';

for (const pid of [0x000a,0x1092]) test('Read the full library and release the selected Glyph · '+pid,async({page})=>{
  const frames=await transcript('download');
  await emulate(page,frames,{pid});
  await openSet(page);
  await expect(page.getByRole('rowheader')).toHaveCount(4);
  await expect(page.getByLabel('Saved default for XInput')).toHaveValue(/^glyph-.*-1$/);
  expect(await trace(page)).toMatchObject({requests:frames.map(f=>f.request_hex),selected:1,opened:1});
  await button(page,'Disconnect').click();
  await expect.poll(async()=>(await trace(page)).closed).toBe(1);
  await expect(button(page,'Delete Starter Plat')).toBeDisabled();
});
test('Refuse a mismatched USB selection before opening or writing',async({page})=>{
  await emulate(page,[],{pid:123});
  await page.goto('/#/glyph');
  await button(page,'Download from Glyph').click();
  await expect(page.getByRole('alert')).toContainText('Configurator');
  expect(await trace(page)).toMatchObject({opened:0,selected:1,requests:[]});
});
test('An interrupted download cannot expose a partial editable set or export',async({page})=>{
  await emulate(page,await transcript('download'),{cut:6});
  await page.goto('/#/glyph');
  await button(page,'Download from Glyph').click();
  await expect(page.getByRole('alert')).toContainText('disconnected');
  await expect(page.getByRole('table',{name:'Profile slots'})).toHaveCount(0);
  await expect(button(page,'Export saved set')).toHaveCount(0);
  await expect(button(page,'Upload to Glyph')).toHaveCount(0);
});
