import {expect,test,type Page,type TestInfo} from '@playwright/test';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {installGlyphFake,type FakeOptions} from './g4-device-fake';
const diagnostics=new Map<Page,string[]>();
function watch(page:Page){const rows:string[]=[];diagnostics.set(page,rows);page.on('pageerror',e=>rows.push(e.message));page.on('console',e=>rows.push(e.type()+': '+e.text()));page.on('request',r=>{if(new URL(r.url()).origin!==(process.env.SENSCOPE_TEST_ORIGIN ?? 'http://127.0.0.1:4173'))rows.push('external '+r.url());});}
test.beforeEach(({page,context})=>{diagnostics.clear();watch(page);context.on('page',watch);});test.afterEach(()=>{for(const rows of diagnostics.values())expect(rows).toEqual([]);});
const panel=(page:Page)=>page.getByRole('region',{name:'Glyph read-only device inspection',exact:true});
async function expectProfile(page:Page) {
  await expect(panel(page).getByRole('region',{name:'Captured device profile'})).toBeVisible();
}
async function openInspection(page:Page){await page.goto('/#/glyph');await page.getByRole('button',{name:'Advanced device tools',exact:true}).click();await expect(panel(page)).toBeVisible();}
async function button(page:Page,name:string){const control=panel(page).getByRole('button',{name,exact:true});await control.focus();await expect(control).toBeFocused();await page.keyboard.press('Enter');}
async function ready(page:Page){await button(page,'Connect Glyph');await expect(panel(page).getByText('Identity captured',{exact:true})).toBeVisible();await button(page,'Read ProfileStore status');await expect(panel(page).getByRole('region',{name:'Captured ProfileStore status'})).toBeVisible();}
async function listed(page:Page){await ready(page);await button(page,'Refresh stored profiles');await expect(panel(page).getByRole('region',{name:'Stored Glyph profiles'})).toBeVisible();}
async function selected(page:Page){await listed(page);await panel(page).getByLabel('Stored Glyph profile',{exact:true}).selectOption('1');await button(page,'Inspect selected profile');}
async function capture(page:Page,info:TestInfo,label='result'){
 const p=panel(page),summary=p.getByText('Local evidence capture',{exact:true});if(await summary.locator('..').getAttribute('open')===null)await summary.click();const downloading=page.waitForEvent('download');await button(page,'Download read-only inspection capture');const text=(await readFile((await (await downloading).path())!)).toString(),value=JSON.parse(text);
 const rows=await page.evaluate(()=>(window as unknown as {__g4Fake:{rows:Record<string,unknown>[]}}).__g4Fake.rows);
 const raw=rows.filter(r=>r.kind==='rawWrite'),tx=rows.filter(r=>r.kind==='tx'),rx=rows.filter(r=>r.kind==='rx');expect(raw).toHaveLength(tx.length);expect(value.session.requests).toHaveLength(tx.length);
 const asHex=(data:number[])=>data.map(v=>v.toString(16).padStart(2,'0')).join('');
 for(let i=0;i<tx.length;++i){const request=value.session.requests[i],sent=tx[i]!;expect(asHex(request.request.frame)).toBe(raw[i]!.frame);expect(request.request.token).toBe(sent.token);expect(request.request.operation.toLowerCase()).toBe(sent.operation);const emitted=rx.filter(row=>row.token===sent.token).map(row=>row.frame).join('');expect(request.rxChunks.map(asHex).join('')).toBe(emitted);const byId=value.session.transportRxChunks.filter((row:{requestId:string})=>row.requestId===request.id);expect(byId.map((row:{chunk:number[]})=>asHex(row.chunk)).join('')).toBe(emitted);expect([9,10]).toContain(sent.command);expect(['identity','status','list','read']).toContain(sent.operation);}
 if(value.inspection){expect(value.inspection.wrapperSha256).toBe(createHash('sha256').update(Uint8Array.from(value.inspection.profile.wrapper)).digest('hex'));if(Array.isArray(value.inspection.profile.body))expect(value.inspection.bodySha256).toBe(createHash('sha256').update(Uint8Array.from(value.inspection.profile.body)).digest('hex'));}
 const snapshot=await page.evaluate(()=>(window as unknown as {__g4Fake:{snapshot:()=>unknown}}).__g4Fake.snapshot());
 await writeFile(info.outputPath(label+'-capture.json'),text);await writeFile(info.outputPath(label+'-wire.json'),JSON.stringify({classification:'SYNTHETIC_NO_DEVICE',rows,snapshot,browser:page.context().browser()!.version()},null,2)+'\n');return value;
}
async function close(page:Page){if(await panel(page).getByRole('button',{name:'Disconnect Glyph',exact:true}).isEnabled())await button(page,'Disconnect Glyph');await expect(panel(page).getByLabel('Device connection status')).toHaveText('Disconnected');await expect.poll(()=>page.evaluate(()=>(window as unknown as {__g4Fake:{snapshot:()=>unknown}}).__g4Fake.snapshot())).toMatchObject({opened:false,listeners:0,readLocked:false,writeLocked:false});}
const cases:{name:string;options:FakeOptions;phase:'connect'|'status'|'list'|'read';code:string;detail?:string}[]=[
 {name:'identity wrong-magic',options:{vector:'identity-wrong-magic'},phase:'connect',code:'MALFORMED_RESPONSE'},
 {name:'identity wrong-kind',options:{vector:'identity-wrong-kind'},phase:'connect',code:'MALFORMED_RESPONSE'},
 {name:'identity wrong-length',options:{vector:'identity-wrong-length'},phase:'connect',code:'MALFORMED_RESPONSE'},
 {name:'identity wrong-status',options:{vector:'identity-wrong-status'},phase:'connect',code:'WRONG_IDENTITY'},
 {name:'identity wrong-backend',options:{vector:'identity-wrong-backend'},phase:'connect',code:'WRONG_IDENTITY'},
 {name:'identity wrong-row',options:{vector:'identity-wrong-row'},phase:'connect',code:'WRONG_IDENTITY'},
 {name:'identity wrong-reference',options:{vector:'identity-wrong-reference'},phase:'connect',code:'WRONG_IDENTITY'},
 {name:'identity wrong-persistent',options:{vector:'identity-wrong-persistent'},phase:'connect',code:'WRONG_IDENTITY'},
 {name:'identity truncated',options:{vector:'identity-truncated'},phase:'connect',code:'MALFORMED_RESPONSE'},
 {name:'list bad-empty-nonterminal',options:{vector:'list-bad-empty-nonterminal'},phase:'list',code:'MALFORMED_RESPONSE'},
 {name:'list bad-duplicate',options:{vector:'list-bad-duplicate'},phase:'list',code:'MALFORMED_RESPONSE'},
 {name:'list bad-candidate-health',options:{vector:'list-bad-candidate-health'},phase:'list',code:'MALFORMED_RESPONSE'},
 {name:'chooser cancellation',options:{mode:'chooser-cancel'},phase:'connect',code:'CHOOSER_CANCELLED'},
 {name:'permission denial',options:{mode:'permission-denied'},phase:'connect',code:'PERMISSION_DENIED'},
 {name:'open failure',options:{mode:'open-failure'},phase:'connect',code:'OPEN_FAILED'},
 {name:'signals failure',options:{mode:'signals-failure'},phase:'connect',code:'SIGNALS_FAILED'},
 {name:'insecure context',options:{mode:'insecure'},phase:'connect',code:'INSECURE'},
 {name:'policy blocked',options:{mode:'policy-blocked'},phase:'connect',code:'POLICY_BLOCKED'},
 {name:'origin locking unavailable',options:{mode:'no-locks'},phase:'connect',code:'LOCK_UNAVAILABLE'},
 {name:'identity wrong command source variant',options:{variant:'identity-wrong-command'},phase:'connect',code:'WRONG_COMMAND'},
 {name:'identity wrong token source variant',options:{variant:'identity-wrong-token'},phase:'connect',code:'WRONG_TOKEN'},
 {name:'identity unsupported version',options:{variant:'identity-version'},phase:'connect',code:'UNSUPPORTED_PROTOCOL'},
 {name:'status wrong token source variant',options:{variant:'status-wrong-token'},phase:'status',code:'WRONG_TOKEN'},
 {name:'status unsupported version',options:{variant:'status-version'},phase:'status',code:'UNSUPPORTED_PROTOCOL'},
 {name:'status candidate capability',options:{variant:'status-candidate'},phase:'status',code:'INCOMPATIBLE_RESPONSE'},
 {name:'wrong mutation version',options:{vector:'status-wrong-mutation-version'},phase:'status',code:'INCOMPATIBLE_RESPONSE'},
 {name:'retired candidate telemetry',options:{vector:'status-wrong-candidate-telemetry'},phase:'status',code:'INCOMPATIBLE_RESPONSE'},
 {name:'transaction shape',options:{vector:'status-wrong-transaction-shape'},phase:'status',code:'INCOMPATIBLE_RESPONSE'},
 {name:'status duplicate singular',options:{vector:'status-wire-duplicate'},phase:'status',code:'MALFORMED_RESPONSE',detail:'Duplicate singular'},
 {name:'status unknown field',options:{vector:'status-wire-unknown'},phase:'status',code:'INCOMPATIBLE_RESPONSE',detail:'Unknown protobuf field'},
 {name:'status wrong wire type',options:{vector:'status-wire-wrong-type'},phase:'status',code:'MALFORMED_RESPONSE',detail:'Wrong wire type'},
 {name:'status truncated protobuf tail',options:{vector:'status-wire-truncated'},phase:'status',code:'MALFORMED_RESPONSE',detail:'Truncated protobuf'},
 {name:'absent scalar uint64 overflow',options:{mode:'uint64-overflow',operation:'status'},phase:'status',code:'MALFORMED_RESPONSE',detail:'uint64 overflow'},
 {name:'status diagnostic byte bound',options:{vector:'status-diagnostic-97'},phase:'status',code:'MALFORMED_RESPONSE',detail:'source byte bound'},
 {name:'malformed COBS',options:{mode:'malformed'},phase:'connect',code:'MALFORMED_RESPONSE',detail:'COBS'},
 {name:'encoded overflow',options:{mode:'overflow'},phase:'connect',code:'MALFORMED_RESPONSE',detail:'bound'},
 {name:'empty decoded frame',options:{mode:'empty-frame'},phase:'connect',code:'MALFORMED_RESPONSE'},
 {name:'combined complete responses',options:{mode:'extra-complete'},phase:'connect',code:'EXTRA_RESPONSE'},
 {name:'valid plus partial extra',options:{mode:'partial-extra'},phase:'connect',code:'EXTRA_RESPONSE'},
 {name:'uncorrelated command5',options:{mode:'command-error'},phase:'connect',code:'UNCORRELATED_ERROR'},
 {name:'partial EOF',options:{mode:'partial-eof'},phase:'connect',code:'DISCONNECTED'},
 {name:'partial timeout',options:{mode:'partial'},phase:'connect',code:'TIMEOUT'},
 {name:'no response timeout',options:{mode:'no-response'},phase:'connect',code:'TIMEOUT'},
 {name:'list wrong token',options:{mode:'wrong-token',operation:'list'},phase:'list',code:'WRONG_TOKEN'},
 {name:'list malformed cursor',options:{variant:'list-cursor',scenario:'count-9'},phase:'list',code:'MALFORMED_RESPONSE'},
 {name:'list cursor cycle',options:{mode:'cursor-cycle',operation:'list',scenario:'count-9'},phase:'list',code:'MALFORMED_RESPONSE'},
 {name:'list duplicate across pages',options:{variant:'list-duplicate-pages',scenario:'count-9'},phase:'list',code:'MALFORMED_DIRECTORY'},
 {name:'list store generation drift',options:{variant:'list-generation'},phase:'list',code:'STALE_SNAPSHOT'},
 {name:'list Config generation drift',options:{variant:'list-config-generation'},phase:'list',code:'STALE_SNAPSHOT'},
 {name:'list incarnation drift',options:{variant:'list-incarnation'},phase:'list',code:'STALE_SNAPSHOT'},
 {name:'list recovery flags',options:{variant:'list-recovery'},phase:'list',code:'RECOVERY_REPORTED'},
 {name:'list device error',options:{variant:'list-error'},phase:'list',code:'DEVICE_REPORTED_ERROR'},
 {name:'list more than8 entries',options:{vector:'list-bad-nine-entries'},phase:'list',code:'MALFORMED_RESPONSE',detail:'Repeated field'},
 {name:'list invalid UTF8 name',options:{vector:'list-bad-bad-name'},phase:'list',code:'MALFORMED_RESPONSE'},
 {name:'read wrong token',options:{mode:'wrong-token',operation:'read'},phase:'read',code:'WRONG_TOKEN'},
 {name:'read wrong stableID',options:{variant:'read-wrong-id'},phase:'read',code:'MALFORMED_RESPONSE'},
 {name:'read stale revision',options:{variant:'read-revision'},phase:'read',code:'STALE_SNAPSHOT'},
 {name:'read stale schema',options:{variant:'read-schema'},phase:'read',code:'STALE_SNAPSHOT'},
 {name:'read stale store generation',options:{variant:'read-generation'},phase:'read',code:'STALE_SNAPSHOT'},
 {name:'read stale Config generation',options:{variant:'read-config-generation'},phase:'read',code:'STALE_SNAPSHOT'},
 {name:'read stale incarnation',options:{variant:'read-incarnation'},phase:'read',code:'STALE_SNAPSHOT'},
 {name:'read recovery flags',options:{variant:'read-recovery'},phase:'read',code:'RECOVERY_REPORTED'},
 {name:'read not found no wrapper',options:{variant:'read-not-found'},phase:'read',code:'DEVICE_REPORTED_ERROR'},
 {name:'read truncated wrapper envelope',options:{mode:'malformed-profile',operation:'read'},phase:'read',code:'MALFORMED_RESPONSE'},
 {name:'disconnect during active read',options:{mode:'disconnect-active',operation:'read'},phase:'read',code:'DISCONNECTED'}
];
for(const row of cases)test('A5 rejection '+row.name,async({page,context},info)=>{
 if(row.code==='TIMEOUT')await page.clock.install();
 await installGlyphFake(context,row.options);await openInspection(page);
 if(row.phase==='connect')await button(page,'Connect Glyph');else if(row.phase==='status'){await button(page,'Connect Glyph');await expect(panel(page).getByText('Identity captured',{exact:true})).toBeVisible();await button(page,'Read ProfileStore status');}else if(row.phase==='list'){await ready(page);await button(page,'Refresh stored profiles');}else await selected(page);
 if(row.code==='TIMEOUT'){
  await expect(panel(page).getByLabel('Device connection status')).toContainText('Read request active');
  await expect.poll(()=>page.evaluate(()=>(window as unknown as {__g4Fake:{snapshot:()=>{writes:number}}}).__g4Fake.snapshot().writes)).toBe(1);
  await page.clock.fastForward(10001);
 }
 await expect(panel(page).getByRole('alert')).toContainText(row.code);if(row.detail)await expect(panel(page).getByRole('alert')).toContainText(row.detail);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);const value=await capture(page,info);expect(value.session.current.directory).toBeNull();expect(value.session.current.profile).toBeNull();if(value.session.requests.length)expect(value.session.requests.at(-1).methodOutcome).toBe('rejected');const before=value.session.requests.length;await page.waitForTimeout(40);expect(await page.evaluate(()=>(window as unknown as {__g4Fake:{snapshot:()=>{writes:number}}}).__g4Fake.snapshot().writes)).toBe(before);await close(page);
});
for(const count of [0,1,8,9,64])test('A5 complete directory '+count,async({page,context},info)=>{
 await installGlyphFake(context,{scenario:'count-'+count,mode:'split-delimiter'});await openInspection(page);await listed(page);await expect(panel(page)).toContainText(count+' profiles in this complete captured directory');if(count){await panel(page).getByLabel('Stored Glyph profile',{exact:true}).selectOption('1');await button(page,'Inspect selected profile');await expectProfile(page);}const value=await capture(page,info);expect(value.session.current.directory.entries).toHaveLength(count);const pages=value.session.requests.filter((r:{operation:string})=>r.operation==='LIST');expect(pages).toHaveLength(Math.max(1,Math.ceil(count/8)));expect(pages.every((r:{wireResult:{entries:unknown[]}})=>r.wireResult.entries.length<=8)).toBe(true);if(count===64){await panel(page).getByRole('heading',{name:'Stored profiles',exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('directory64.png')});}await close(page);
});
for (const scenario of ['zero-generation','unavailable-capacity','zero-measured-capacity','bom-name']) {
  test('A5 source-specific '+scenario, async ({page,context},info)=>{
    await installGlyphFake(context,{scenario,mode:'empty-delimiters'});
    await openInspection(page);
    await selected(page);
    await expectProfile(page);
    const value=await capture(page,info);
    expect(value.session.captureComplete).toBe(true);
    if (scenario==='zero-generation') {
      expect(value.session.current.status.storeGeneration).toBe('0');
      expect(value.session.current.status.configGeneration).toBe('0');
    }
    await close(page);
  });
}
for (const options of [{scenario:'unknown-schema'},{variant:'read-malformed-native'}]) {
  test('A5 refuses incompatible profile '+(options.scenario??options.variant),async({page,context},info)=>{
    await installGlyphFake(context,options);
    await openInspection(page);
    await selected(page);
    await expect(panel(page).getByRole('alert')).toContainText('INCOMPATIBLE_RESPONSE');
    await expect(panel(page).getByRole('region',{name:'Captured device profile'})).toHaveCount(0);
    const value=await capture(page,info);
    expect(value.inspection).toBeNull();
    expect(value.session.captureComplete).toBe(true);
    await close(page);
  });
}
test('A5 captures reordered wrapper without a validation claim',async({page,context},info)=>{
  await installGlyphFake(context,{variant:'read-reordered-wrapper'});
  await openInspection(page);
  await selected(page);
  await expectProfile(page);
  const value=await capture(page,info);
  expect(value.inspection.profile.native.body).toBe('unavailable');
  expect(value.inspection.profile.native.wrapper).toBe('unavailable');
  expect(value.inspection.profile.wrapper.length).toBeGreaterThan(0);
  await close(page);
});
test('A5 full uint64 max and descending non-mutation tokens',async({page,context},info)=>{await installGlyphFake(context,{mode:'max-token'});await openInspection(page);await selected(page);await expectProfile(page);const value=await capture(page,info);expect(value.session.requests.map((r:{token:string})=>r.token)).toEqual(['18446744073709551615','18446744073709551614','18446744073709551613','18446744073709551612']);await close(page);});

const control=async(page:Page,kind:string)=>page.evaluate(kind=>(window as unknown as {__g4Fake:{release:(kind:string)=>void}}).__g4Fake.release(kind),kind);
const configure=async(page:Page,patch:FakeOptions)=>page.evaluate(patch=>(window as unknown as {__g4Fake:{configure:(patch:FakeOptions)=>void}}).__g4Fake.configure(patch),patch);
test('A5 explicitly granted port skips chooser',async({page,context},info)=>{await installGlyphFake(context);await openInspection(page);await panel(page).getByText('Use a previously granted port',{exact:true}).click();await button(page,'Connect granted Glyph port');await expect(panel(page).getByText('Identity captured',{exact:true})).toBeVisible();const value=await capture(page,info);expect(value.session.requests).toHaveLength(1);const rows=await page.evaluate(()=>(window as unknown as {__g4Fake:{rows:{kind:string}[]}}).__g4Fake.rows);expect(rows.filter(row=>row.kind==='granted')).toHaveLength(1);expect(rows.filter(row=>row.kind==='chooser')).toHaveLength(0);await close(page);});
test('A5 actual origin lock excludes another tab until confirmed disconnect',async({page,context},info)=>{await installGlyphFake(context);await openInspection(page);await button(page,'Connect Glyph');await expect(panel(page).getByText('Identity captured',{exact:true})).toBeVisible();const second=await context.newPage();await openInspection(second);await button(second,'Connect Glyph');await expect(panel(second).getByRole('alert')).toContainText('BUSY');const blocked=await capture(second,info,'contender');expect(blocked.session.requests).toHaveLength(0);expect(await second.evaluate(()=>(window as unknown as {__g4Fake:{rows:{kind:string}[]}}).__g4Fake.rows.filter(row=>row.kind==='chooser'))).toHaveLength(0);await capture(page,info,'owner');await close(page);await button(second,'Connect Glyph');await expect(panel(second).getByText('Identity captured',{exact:true})).toBeVisible();await capture(second,info,'successor');await close(second);});
for(const mode of ['pending-write','stuck-close','open-pending'])test('A5 quarantines late '+mode+' until exact cleanup settles',async({page,context},info)=>{
 await page.setViewportSize({width:390,height:844});await page.clock.install();await installGlyphFake(context,{mode});await openInspection(page);
 if(mode==='stuck-close'){await button(page,'Connect Glyph');await expect(panel(page).getByText('Identity captured',{exact:true})).toBeVisible();await button(page,'Disconnect Glyph');}
 else await button(page,'Connect Glyph');
 await expect.poll(()=>page.evaluate(kind=>(window as unknown as {__g4Fake:{rows:{kind:string}[]}}).__g4Fake.rows.some(row=>row.kind===kind),mode==='pending-write'?'rawWrite':mode==='stuck-close'?'close-call':'open')).toBe(true);
 if(mode==='pending-write'){await expect(panel(page).getByLabel('Device connection status')).toContainText('Read request active');await page.clock.fastForward(10001);await expect(panel(page).getByRole('alert')).toContainText('TIMEOUT');await page.clock.fastForward(5001);}
 else await page.clock.fastForward(5001);
 await expect(panel(page).getByRole('alert')).toContainText('CLEANUP_QUARANTINED');await expect(panel(page).getByRole('button',{name:'Connect Glyph',exact:true})).toBeDisabled();await panel(page).getByRole('alert').scrollIntoViewIfNeeded();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:info.outputPath('quarantined.png')});await capture(page,info,'quarantined');
 await configure(page,{mode:'normal'});await control(page,mode==='pending-write'?'write':mode==='open-pending'?'open':'close');await expect(panel(page).getByRole('button',{name:'Connect Glyph',exact:true})).toBeEnabled();const settled=await capture(page,info,'settled');if(mode==='pending-write'){expect(settled.session.requests).toHaveLength(1);expect(settled.session.requests[0].methodOutcome).toBe('rejected');expect(settled.session.requests[0].txEvents.at(-1).phase).toBe('write_resolved');}await close(page);
});
test('A5 cancel has no hidden retry and explicit reconnect allocates a new request',async({page,context},info)=>{await installGlyphFake(context,{mode:'no-response'});await openInspection(page);await button(page,'Connect Glyph');await expect(panel(page).getByLabel('Device connection status')).toContainText('Read request active');await button(page,'Cancel device request');await expect(panel(page).getByRole('alert')).toContainText('CANCELLED');await close(page);const before=await capture(page,info,'cancelled');expect(before.session.requests).toHaveLength(1);await configure(page,{mode:'normal'});await button(page,'Connect Glyph');await expect(panel(page).getByText('Identity captured',{exact:true})).toBeVisible();const after=await capture(page,info,'explicit-retry');expect(after.session.requests).toHaveLength(2);expect(after.session.requests[0].token).not.toBe(after.session.requests[1].token);await close(page);});
test('A5 idle partial input invalidates captured directory',async({page,context},info)=>{await installGlyphFake(context);await openInspection(page);await listed(page);await page.evaluate(()=>(window as unknown as {__g4Fake:{push:(hex:string)=>void}}).__g4Fake.push('02'));await expect(panel(page).getByRole('alert')).toContainText('EXTRA_RESPONSE');const value=await capture(page,info);expect(value.session.current.directory).toBeNull();expect(value.session.transportRxChunks.at(-1).requestId).toBeNull();expect(value.session.transportRxChunks.at(-1).chunk).toEqual([2]);await close(page);});
test('A5 explicit STATUS and LIST refresh after drift',async({page,context},info)=>{await installGlyphFake(context,{scenario:'refresh-after-drift'});await openInspection(page);await ready(page);await button(page,'Refresh stored profiles');await expect(panel(page).getByRole('alert')).toContainText('STALE_SNAPSHOT');await button(page,'Read ProfileStore status');await expect(panel(page).getByRole('button',{name:'Refresh stored profiles',exact:true})).toBeEnabled();await button(page,'Refresh stored profiles');await panel(page).getByLabel('Stored Glyph profile',{exact:true}).selectOption('1');await button(page,'Inspect selected profile');await expectProfile(page);const value=await capture(page,info);expect(value.session.current.directory.storeGeneration).toBe('161');expect(value.session.requests.map((r:{operation:string})=>r.operation)).toEqual(['IDENTITY','STATUS','LIST','STATUS','LIST','READ']);await close(page);});
test('A5 hash failure capture is explicit',async({page,context},info)=>{await installGlyphFake(context);await openInspection(page);await listed(page);await panel(page).getByLabel('Stored Glyph profile',{exact:true}).selectOption('1');await page.evaluate(()=>{const original=crypto.subtle.digest.bind(crypto.subtle);let failed=false;crypto.subtle.digest=((...args:Parameters<SubtleCrypto['digest']>)=>{if(!failed){failed=true;return Promise.reject(Error('SYNTHETIC read hash unavailable'));}return original(...args);}) as SubtleCrypto['digest'];});await button(page,'Inspect selected profile');await expect(panel(page).getByRole('alert')).toContainText('SYNTHETIC read hash unavailable');const failed=await capture(page,info,'hash-failed');expect(failed.session.captureComplete).toBe(true);expect(failed.inspection).toBeNull();expect(failed.facade.inspectionUnavailableReason).toContain('SYNTHETIC read hash unavailable');expect(failed.facade.errorHistory).toHaveLength(1);await button(page,'Inspect selected profile');await expectProfile(page);await expect(panel(page).getByRole('button',{name:'Compare with current compiled artifact',exact:true})).toHaveCount(0);const current=await capture(page,info,'hash-retried');expect(current.inspection).not.toBeNull();await close(page);});
test('A5 selected A B A during delayed hash never revives old READ',async({page,context},info)=>{await installGlyphFake(context,{scenario:'count-9'});await openInspection(page);await listed(page);const select=panel(page).getByLabel('Stored Glyph profile',{exact:true});await select.selectOption('1');await page.evaluate(()=>{const original=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=((...args:Parameters<SubtleCrypto['digest']>)=>new Promise<ArrayBuffer>((resolve,reject)=>{setTimeout(()=>{original(...args).then(resolve,reject);},800);})) as SubtleCrypto['digest'];});await button(page,'Inspect selected profile');await select.selectOption('2');await select.selectOption('1');await page.waitForTimeout(1100);await expect(panel(page).getByRole('region',{name:'Captured device profile'})).toHaveCount(0);const value=await capture(page,info);expect(value.inspection).toBeNull();expect(value.facade.inspectionUnavailableReason).toContain('No current selected READ');await close(page);});
