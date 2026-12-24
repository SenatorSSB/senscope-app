import {expect,test,type Page} from '@playwright/test';
import {readFile,writeFile} from 'node:fs/promises';
import {installGlyphFake} from './g4-device-fake';
const viewports=[{width:1280,height:720},{width:1440,height:900},{width:390,height:844}];
const errors=new Map<Page,string[]>();
function watch(page:Page){const rows:string[]=[];errors.set(page,rows);page.on('pageerror',e=>rows.push(e.message));page.on('console',e=>{rows.push(e.type()+': '+e.text());});page.on('request',r=>{if(new URL(r.url()).origin!==(process.env.SENSCOPE_TEST_ORIGIN ?? 'http://127.0.0.1:4173'))rows.push(r.url());});}
test.beforeEach(({page,context})=>{errors.clear();watch(page);context.on('page',watch);});test.afterEach(()=>{for(const rows of errors.values())expect(rows).toEqual([]);});
const panel=(page:Page)=>page.getByRole('region',{name:'Glyph read-only device inspection',exact:true});
async function enter(page:Page,name:string){const button=panel(page).getByRole('button',{name,exact:true});await button.focus();await expect(button).toBeFocused();await page.keyboard.press('Enter');}
async function expectProfile(page:Page) {
  await expect(panel(page).getByRole('region',{name:'Captured device profile'})).toBeVisible();
}
async function openInspection(page:Page){await page.goto('/#/glyph');await page.getByRole('button',{name:'Advanced device tools',exact:true}).click();await expect(panel(page)).toBeVisible();}
async function ready(page:Page){await enter(page,'Connect Glyph');await expect(panel(page).getByText('Identity captured',{exact:true})).toBeVisible();await enter(page,'Read ProfileStore status');await expect(panel(page).getByRole('region',{name:'Captured ProfileStore status'})).toBeVisible();await enter(page,'Refresh stored profiles');await expect(panel(page).getByRole('region',{name:'Stored Glyph profiles'})).toBeVisible();}
async function read(page:Page){await panel(page).getByLabel('Stored Glyph profile',{exact:true}).selectOption('1');await enter(page,'Inspect selected profile');await expectProfile(page);}
async function contained(page:Page){expect(await page.getByRole('main').count()).toBe(1);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
for(const viewport of viewports){
 test(`read-only production flow ABI3 slot and capture ${viewport.width}x${viewport.height}`,async({page,context},info)=>{
  await page.setViewportSize(viewport);await installGlyphFake(context,{mode:'fragmented'});await openInspection(page);const p=panel(page);await p.getByRole('heading',{name:'Inspect a Glyph'}).scrollIntoViewIfNeeded();await contained(page);await page.screenshot({path:info.outputPath('disconnected-disclosure.png')});await expect(p).toContainText('unchanged persistent storage cannot be guaranteed');await ready(page);await read(page);await contained(page);await p.getByText('Device profile snapshot').scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('profile-snapshot.png')});
  await p.getByText('Local evidence capture',{exact:true}).click();const pending=page.waitForEvent('download');await enter(page,'Download read-only inspection capture');const captureBytes=await readFile((await (await pending).path())!);await writeFile(info.outputPath('read-only-capture.json'),captureBytes);const capture=JSON.parse(captureBytes.toString());expect(capture.inspection.bodySha256).toBe('1cc5479facc53f2ebf5e7fe68fc67c584a3979617fef8b99b31604476525b92f');expect(capture.session.captureComplete).toBe(true);expect(capture.session.requests.map((r:{request:{operation:string}})=>r.request.operation)).toEqual(['IDENTITY','STATUS','LIST','READ']);for(const request of capture.session.requests){expect(request.methodOutcome).toBe('returned');expect(request.rxChunks.length).toBeGreaterThan(0);expect(request.txEvents.map((e:{phase:string})=>e.phase)).toEqual(['write_invoked','write_resolved']);}const fake=await page.evaluate(()=>(window as unknown as {__g4Fake:{rows:{kind:string;operation:string}[]}}).__g4Fake.rows);expect(fake.filter(r=>r.kind==='rawWrite')).toHaveLength(4);expect(fake.filter(r=>r.kind==='tx').map(r=>r.operation)).toEqual(['identity','status','list','read']);await writeFile(info.outputPath('read-only-wire.json'),JSON.stringify({classification:'SYNTHETIC_NO_DEVICE',rows:fake},null,2)+'\n');
  await enter(page,'Disconnect Glyph');await expect(p.getByLabel('Device connection status')).toHaveText('Disconnected');await expect(p.getByRole('region',{name:'Captured device profile'})).toHaveCount(0);await expect(p.getByText('Device profile snapshot')).toHaveCount(0);await expect.poll(()=>page.evaluate(()=>(window as unknown as {__g4Fake:{snapshot:()=>unknown}}).__g4Fake.snapshot())).toEqual({opened:false,writes:4,listeners:0,readLocked:false,writeLocked:false});
 });
 test(`unsupported and malformed usable ${viewport.width}x${viewport.height}`,async({page,context},info)=>{
  await page.setViewportSize(viewport);await installGlyphFake(context,{mode:'unsupported'});await openInspection(page);await enter(page,'Connect Glyph');await expect(panel(page).getByRole('alert')).toContainText('UNSUPPORTED');await panel(page).getByRole('alert').scrollIntoViewIfNeeded();await contained(page);await page.screenshot({path:info.outputPath('unsupported.png')});
  await page.getByRole('link', {name:'My Profiles', exact:true}).click();
  await page.getByRole('button',{name:'Create a profile offline',exact:true}).click();
  await page.getByLabel('Profile name',{exact:true}).fill('Offline');
  await page.getByRole('button',{name:'Create profile',exact:true}).click();
  await page.getByRole('button',{name:'Save locally',exact:true}).click();
  await expect(page.locator('.ide-page-head [role=status]')).toHaveText('Saved locally');
  await page.getByRole('link',{name:'File / Share',exact:true}).click();
  await page.getByText('Download a compiled profile file',{exact:true}).click();
  await page.getByRole('button',{name:'Compile complete profile',exact:true}).click();
  await expect(page.getByRole('button',{name:'Download compiled package'})).toBeEnabled();
  const other=await context.browser()!.newContext({viewport});await installGlyphFake(other,{mode:'malformed'});const failed=await other.newPage();watch(failed);await openInspection(failed);await enter(failed,'Connect Glyph');await expect(panel(failed).getByRole('alert')).toContainText('MALFORMED_RESPONSE');await panel(failed).getByRole('alert').scrollIntoViewIfNeeded();await contained(failed);await failed.screenshot({path:info.outputPath('malformed.png')});await other.close();
 });
}

test('blocked identity and STATUS guide only admitted next steps',async({browser})=>{
 for(const variant of ['identity-recovery','status-recovery']){
  const context=await browser.newContext();await installGlyphFake(context,{variant});const page=await context.newPage();watch(page);await openInspection(page);await enter(page,'Connect Glyph');const p=panel(page);
  if(variant==='identity-recovery'){await expect(p.getByRole('alert')).toContainText('RECOVERY_CONTEXT');await expect(p).toContainText('Recovery identity captured. Read continuation is blocked');await expect(p.getByRole('button',{name:'Read ProfileStore status',exact:true})).toBeDisabled();}
  else{await expect(p.getByText('Identity captured',{exact:true})).toBeVisible();await enter(page,'Read ProfileStore status');await expect(p.getByRole('alert')).toContainText('RECOVERY_REPORTED');await expect(p).toContainText('Status captured but read continuation is blocked');await expect(p.getByRole('button',{name:'Refresh stored profiles',exact:true})).toBeDisabled();await expect(p.getByRole('button',{name:'Read ProfileStore status',exact:true})).toBeEnabled();await expect(p.getByRole('button',{name:'Connect Glyph',exact:true})).toBeDisabled();}
  await enter(page,'Disconnect Glyph');await expect(p.getByLabel('Device connection status')).toHaveText('Disconnected');await context.close();
 }
});
