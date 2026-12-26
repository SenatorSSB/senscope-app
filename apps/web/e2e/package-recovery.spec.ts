import {expect, test} from '@playwright/test';
import {emulate,trace,button,transcript} from './fixtures/whole-glyph';

test('An old private recovery URL offers no device actions or private approval form',async({page})=>{
  await emulate(page,[]);
  await page.goto('/#r4-host-custody-closure');
  await expect(page.getByRole('link',{name:'Glyph',exact:true})).toBeVisible();
  await expect(page.getByLabel('Owner approval phrase')).toHaveCount(0);
  await expect(button(page,'Apply approved recovery')).toHaveCount(0);
  expect((await trace(page)).selected).toBe(0);
});

test('A Glyph needing recovery can accept a complete file even without a retained upload',async({page})=>{
  await emulate(page,await transcript('recovery'));
  await page.goto('/#/glyph');
  await button(page,'Download from Glyph').click();
  await expect(page.getByRole('heading',{name:'Glyph needs a complete upload'})).toBeVisible();
  const recovery=page.getByRole('region',{name:'Upload recovery'});
  await expect(recovery).toContainText('using its Update UF2');
  await expect(recovery).toContainText('Fresh Install erases all profiles and settings');
  await page.getByText('Profile sets · backups and agent tools').click();
  await expect(button(page,'Export saved set')).toHaveCount(0);
  await expect(button(page,'Replace entire set from file')).toBeEnabled();
  await expect(button(page,'Upload again')).toHaveCount(0);
  expect((await trace(page)).requests).toEqual((await transcript('recovery')).map(f=>f.request_hex));
});
