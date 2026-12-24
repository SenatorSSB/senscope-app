import {readFile} from 'node:fs/promises';
import {expect,type Page} from '@playwright/test';

/** Ordinary Profile IDE controls. No project or device service is called from the test page. */
export const productButton=(page:Page,name:string)=>page.getByRole('button',{name,exact:true});
export function openWorkspace(page:Page,name:string) {return page.getByRole('link',{name,exact:true}).click();}
export async function saveCurrent(page:Page) {
  await productButton(page,'Save locally').click();
  await expect(page.locator('.ide-page-head [role=status]')).toHaveText('Saved locally');
}
export async function fileDownload(page:Page,name:string) {
  const promise=page.waitForEvent('download');
  await productButton(page,name).click();
  const file=await promise;
  const path=await file.path();
  if (!path) throw new Error('Download unavailable: '+file.suggestedFilename());
  return {name:file.suggestedFilename(),bytes:await readFile(path)};
}
export async function projectBackup(page:Page) {
  await openWorkspace(page,'File / Share');
  return (await fileDownload(page,'Export project backup')).bytes.toString('utf8');
}
