import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {emulate,openSet,button,trace,transcript,changeSet} from './fixtures/whole-glyph';

test('Reorder, rename, delete, choose a default and undo each locally',async({page})=>{
  const frames=await transcript('download');
  await emulate(page,frames);
  await openSet(page);
  await changeSet(page);
  await expect(page.locator('[data-change="Renamed"]')).toHaveCount(1);
  await expect(page.locator('[data-change="Removed"]')).toHaveCount(1);
  for (let i=0;i<4;i++) await button(page,'Undo last change').click();
  await expect(button(page,'Upload to Glyph')).toHaveCount(0);
  await expect(button(page,'Edit Starter Full')).toBeVisible();
  await expect(page.getByRole('rowheader')).toHaveCount(4);
  expect((await trace(page)).requests).toEqual(frames.map(f=>f.request_hex));
});
test('Removing a startup destination requires new choices, and an empty set is blocked',async({page})=>{
  await emulate(page,await transcript('download'));
  await openSet(page);
  await button(page,'Delete Starter Full').click();
  await expect(button(page,'Upload to Glyph')).toBeDisabled();
  for (const route of ['DInput','XInput','GameCube','Nintendo Switch USB'])
    await page.getByLabel('Saved default for '+route,{exact:true}).selectOption('');
  await expect(button(page,'Upload to Glyph')).toBeEnabled();
  for (const name of ['Plat','FGC','Split']) await button(page,'Delete Starter '+name).click();
  await expect(button(page,'Upload to Glyph')).toBeDisabled();
});
test('Rename honors the 17-byte UTF-8 limit and deleting only affects the working copy',async({page})=>{
  await emulate(page,await transcript('download'));
  await openSet(page);
  await button(page,'Rename Starter Full').click();
  const field=page.getByLabel('New name for Starter Full',{exact:true});
  await field.fill('🙂'.repeat(5));
  await expect(button(page,'Stage rename')).toBeDisabled();
  await field.fill('🙂'.repeat(4)+'a');
  await button(page,'Stage rename').click();
  await button(page,'Delete Starter FGC').click();
  await button(page,'Discard pending changes').click();
  await expect(button(page,'Edit Starter FGC')).toBeVisible();
  await expect(button(page,'Edit Starter Full')).toBeVisible();
  await expect(button(page,'Upload to Glyph')).toHaveCount(0);
});
test('Open and edit a downloaded starter with a separate local identity and replace its slot',async({page})=>{
  const frames=await transcript('download');
  await emulate(page,frames);
  await openSet(page);
  await button(page,'Edit Starter Full').click();
  await expect(page.getByRole('heading',{name:'Starter Full — Overview'})).toBeVisible();
  await button(page,'Save locally').click();
  await expect(page.locator('.ide-page-head [role=status]')).toHaveText('Saved locally');
  await button(page,'Prepare for Glyph').click();
  await button(page,'Replace Starter Full').click();
  await expect(button(page,'Upload to Glyph')).toBeEnabled();
  expect((await trace(page)).requests).toEqual(frames.map(f=>f.request_hex));
});
test('Partial set imports retain omitted slots, complete replacement is explicit and supports all 30 slots',async({page})=>{
  const frames=await transcript('download');
  await emulate(page,frames);
  await openSet(page);
  const panel=page.getByRole('region',{name:'Profile sets',exact:true});
  await panel.getByText('Profile sets · backups and agent tools').click();
  const file=page.waitForEvent('download');
  await button(page,'Export saved set').click();
  const original=JSON.parse((await readFile(await (await file).path())).toString());
  expect(original.profiles).toHaveLength(4);
  const input=(profiles:unknown[])=>({name:'set.json',mimeType:'application/json',
    buffer:Buffer.from(JSON.stringify({...original,profiles,defaults:{}}))});
  const first=original.profiles[0];
  const renamed={...first,package_settings:{...first.package_settings,name:'Renamed'}};
  await page.getByLabel('Open profile set',{exact:true}).setInputFiles(input([renamed]));
  await expect(button(page,'Edit Renamed')).toBeVisible();
  await expect(page.getByLabel('Saved default for XInput')).toHaveValue(original.defaults.xinput);
  await expect(button(page,'Edit Starter FGC')).toBeVisible();
  await button(page,'Discard pending changes').click();
  await panel.getByText('Profile sets · backups and agent tools').click();
  const profiles=Array.from({length:31},(_,i)=>({...first,project_id:'project-'+i}));
  const replace=page.getByLabel('Replace entire set from file',{exact:true});
  await replace.setInputFiles(input(profiles));
  await expect(panel).toContainText('up to 30 profiles');
  await replace.setInputFiles(input(profiles.slice(0,30)));
  await expect(page.getByRole('rowheader')).toHaveCount(30,{timeout:15000});
  await expect(button(page,'Upload to Glyph')).toBeEnabled();
  expect((await trace(page)).requests).toEqual(frames.map(f=>f.request_hex));
});
