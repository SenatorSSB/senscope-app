import {expect,test} from '@playwright/test';
import {emulate,openSet,button,trace,transcript,changeSet} from './fixtures/whole-glyph';

// The fixture contains exact COBS frames from the host firmware harness.
// No echoing writes, browser-injected success values or physical devices.
test('A single upload replaces the entire set and verifies every profile and startup selection',async({page})=>{
  const before=await transcript('download'), upload=await transcript('upload');
  await emulate(page,[...before,...upload]);
  await openSet(page);
  await changeSet(page);
  expect((await trace(page)).requests).toEqual(before.map(f=>f.request_hex));
  await expect(page.getByRole('group',{name:'Glyph upload'})).toContainText('Removes 1 profile');
  await button(page,'Upload to Glyph').click();
  await expect(page.getByRole('heading',{name:'Saved to Glyph'})).toBeVisible({timeout:20000});
  expect(await trace(page)).toMatchObject({requests:[...before,...upload].map(f=>f.request_hex),selected:1,error:''});
  await expect(page.getByRole('rowheader')).toHaveCount(3);
  await expect(page.getByRole('rowheader').nth(1)).toContainText('Omega');
  await expect(page.getByLabel('Saved default for XInput').locator('option:checked')).toHaveText('1 · Starter Plat');
  await expect(button(page,'Upload to Glyph')).toHaveCount(0);
  await page.reload();
  await expect(button(page,'Download from Glyph')).toBeVisible();
  await expect(button(page,'Download retained copy')).toHaveCount(0);
});

for (const lostFinalReply of [false,true]) test('Reopen the retained whole set after '+
  (lostFinalReply?'a lost final reply without resending':'interruption, then explicitly retry through recovery'),async({page,context})=>{
  const first=await transcript('download'),upload=await transcript('upload');
  await emulate(page,[...first,...upload],{cut:first.length+(lostFinalReply?8:5)});
  await openSet(page);
  await changeSet(page);
  await button(page,'Upload to Glyph').click();
  await expect(button(page,'Download retained copy')).toBeVisible({timeout:15000});
  expect((await trace(page)).error).toBe('');
  await expect(button(page,'Upload again')).toHaveCount(0);
  await page.close();
  const next=await context.newPage();
  const restart=lostFinalReply ? upload.slice(9) : await transcript('recovery');
  const retry=lostFinalReply ? [] : await transcript('retry');
  await emulate(next,[...restart,...retry]);
  await next.goto('/#/glyph');
  await expect(button(next,'Download retained copy')).toBeVisible();
  expect((await trace(next)).requests).toHaveLength(0);
  await button(next,'Download from Glyph').click();
  if (lostFinalReply) {
    await expect(next.getByText('The saved set matches your previous upload. No changes were sent.')).toBeVisible();
  } else {
    await button(next,'Review retained set').click();
    await expect(next.getByRole('rowheader')).toHaveCount(3);
    await expect(next.getByRole('rowheader').nth(1)).toContainText('Omega');
    expect((await trace(next)).requests).toHaveLength(restart.length);
    await button(next,'Upload again').click();
  }
  await expect(next.getByRole('heading',{name:'Saved to Glyph'})).toBeVisible({timeout:15000});
  await expect(button(next,'Download retained copy')).toHaveCount(0);
  expect(await trace(next)).toMatchObject({requests:[...restart,...retry].map(f=>f.request_hex),error:''});
});
test('Stale download refuses upload before the first write and keeps the local copy',async({page})=>{
  const before=await transcript('download'),saved=(await transcript('upload')).slice(9,13);
  await emulate(page,[...before,...saved]);
  await openSet(page);
  await changeSet(page);
  await button(page,'Upload to Glyph').click();
  await expect(page.getByRole('alert')).toContainText('Glyph changed');
  await expect(button(page,'Download retained copy')).toBeVisible();
  expect((await trace(page)).requests).toEqual([...before,...saved].map(f=>f.request_hex));
});
test('A refused write to browser storage cannot begin an upload',async({page})=>{
  await emulate(page,await transcript('download'));
  await page.addInitScript(()=>{
    const add=IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add=function(value,key) {
      if (this.name==='upload') throw Error('Storage unavailable');
      return add.call(this,value,key);
    };
  });
  await openSet(page);
  await changeSet(page);
  await button(page,'Upload to Glyph').click();
  await expect(page.getByRole('alert')).toContainText('Storage unavailable');
  await expect(button(page,'Download working copy')).toBeEnabled();
  expect((await trace(page)).requests).toEqual((await transcript('download')).map(f=>f.request_hex));
});
test('Replace a slot with an edited local copy and send it together with order and default changes',async({page})=>{
  const frames=[...await transcript('download'),...await transcript('upload')];
  await emulate(page,frames);
  await openSet(page);
  await button(page,'Edit Starter Full').click();
  await button(page,'Prepare for Glyph').click();
  await button(page,'Replace Starter Full').click();
  await changeSet(page);
  await button(page,'Upload to Glyph').click();
  await expect(page.getByRole('heading',{name:'Saved to Glyph'})).toBeVisible({timeout:15000});
  expect((await trace(page)).requests).toEqual(frames.map(f=>f.request_hex));
  await expect(button(page,'Download retained copy')).toHaveCount(0);
});
