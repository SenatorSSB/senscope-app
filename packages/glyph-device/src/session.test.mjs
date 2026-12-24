import { describe,it,expect } from 'vitest';
import { createGlyphReadOnlySession } from './index.js';
import { encodeFrame } from '../../glyph-protocol/src/framing.js';
import { scalar, blob } from '../../glyph-protocol/src/package-fields.js';
import { fixture,ready,listed,close,oracle,raw,flush,deferred,watch } from '../test-fixtures/harness.mjs';
const hex=value=>Buffer.from(value).toString('hex');
describe('finite immutable read-only session with source-reference fake wire',()=>{
 it.each(['configurator', 'recovery'])('classifies PID 000a from the transmitted Runtime Identity exchange: %s', async context => {
  const f = fixture('count-1', context === 'recovery' ? {variants: {0: 'identity-recovery'}} : {});
  f.port.getInfo = () => ({usbVendorId: 0x2e8a, usbProductId: 0x000a});

  try {
   await f.api.connect();
   expect(f.port.opened).toBe(true);
   expect(f.writes).toEqual([]);
   const identity = await f.api.getRuntimeIdentity();

   expect(f.writes.map(hex)).toEqual([f.steps[0].request_hex]);
   expect(identity.context).toBe(context);
   if (context === 'recovery') {
    expect(f.api.getSnapshot().diagnostic?.code).toBe('RECOVERY_CONTEXT');
    await expect(f.api.getProfileStoreStatus()).rejects.toMatchObject({code: 'IDENTITY_REQUIRED'});
    expect(f.writes).toHaveLength(1);
   } else {
    expect((await f.api.getProfileStoreStatus()).ready).toBe(true);
    expect(f.writes.map(hex)).toEqual(f.steps.slice(0, 2).map(step => step.request_hex));
   }
  } finally {
   await close(f);
  }
 });
 for(const count of [0,1,8,9,64])it('complete independent directory '+count+' and exact selected READ',async()=>{const f=fixture('count-'+count),directory=await listed(f);expect(directory.entries).toHaveLength(count);expect(f.api.getSnapshot().phase).toBe('ready_read_only');if(count){const profile=await f.api.readProfile(1);expect(profile.native.wrapper).toBe('unavailable');expect(profile.native.body).toBe('unavailable');expect(hex(profile.wrapper)).toBe(oracle.native_wrapper_hex);expect(hex(profile.body)).toBe(oracle.native_body_hex);}expect(f.index).toBe(f.steps.length);await close(f);});
 it('factory is lazy, frozen and exposes only finite capability names',()=>{const api=createGlyphReadOnlySession();expect(Object.isFrozen(api)).toBe(true);expect(Object.keys(api).sort()).toEqual(['cancel','connect','disconnect','getCapture','getCompletePackageStatus','getProfileStoreStatus','getRuntimeIdentity','getSnapshot','listAllProfiles','listProfiles','readInstalledConfiguration','readInstalledProfile','readProfile','readRichProfile','reconnectSelected','subscribe'].sort());expect(api.getSnapshot().phase).toBe('disconnected');expect(api.exchange).toBeUndefined();expect(api.transport).toBeUndefined();});
 it('reading startup defaults requires a current directory and sends nothing before it is listed',async()=>{
   const f = fixture('count-1');
   try {
     await ready(f);
     const requests = f.writes.length;
     await expect(f.api.readInstalledConfiguration()).rejects.toMatchObject({code:'DIRECTORY_REQUIRED'});
     expect(f.writes).toHaveLength(requests);
   } finally { await close(f); }
 });
 it('starts fresh validation and sends no implicit requests when reopening the selected port', async () => {
  const f = fixture('count-1');
  await listed(f);
  const previous = f.api.getSnapshot().epoch;
  const writes = f.writes.length;
  await close(f);
  f.env.serial.requestPort = async () => { throw Error('A repeated chooser is unexpected.'); };
  await f.api.reconnectSelected();
  expect(f.api.getSnapshot()).toMatchObject({phase: 'connected_unverified', directory: undefined});
  expect(f.api.getSnapshot().epoch).toBeGreaterThan(previous);
  await expect(f.api.readProfile(1)).rejects.toMatchObject({code: 'IDENTITY_REQUIRED'});
  expect(f.writes).toHaveLength(writes);
  await close(f);
 });
 it('single page never authorizes arbitrary READ or a partial directory',async()=>{const f=fixture();await ready(f);await f.api.listProfiles();expect(f.api.getSnapshot().directory).toBeUndefined();await expect(f.api.readProfile(1)).rejects.toMatchObject({code:'DIRECTORY_REQUIRED'});expect(f.writes).toHaveLength(3);await close(f);});
 it('requires identity and STATUS in order without hidden requests',async()=>{const f=fixture();await f.api.connect();await expect(f.api.getProfileStoreStatus()).rejects.toMatchObject({code:'IDENTITY_REQUIRED'});await expect(f.api.listAllProfiles()).rejects.toMatchObject({code:'IDENTITY_REQUIRED'});expect(f.writes).toHaveLength(0);await f.api.getRuntimeIdentity();await expect(f.api.listAllProfiles()).rejects.toMatchObject({code:'STATUS_REQUIRED'});expect(f.writes).toHaveLength(1);await close(f);});
 it('only IDs selected from a complete current directory can be sent',async()=>{const f=fixture();await listed(f);await expect(f.api.readProfile(99)).rejects.toMatchObject({code:'PROFILE_NOT_LISTED'});expect(f.writes).toHaveLength(3);await f.api.readProfile(1);expect(f.writes).toHaveLength(4);await close(f);});
 for(const name of ['zero-generation','unavailable-capacity','zero-measured-capacity','bom-name'])it('source-specific availability/name '+name,async()=>{const f=fixture(name),directory=await listed(f);if(name==='zero-generation'){expect(directory.storeGeneration).toBe(0n);expect(directory.configGeneration).toBe(0n);}if(name==='bom-name')expect(directory.entries[0].name).toBe('\ufeffGlyph é1');const s=f.api.getSnapshot().status;if(name==='unavailable-capacity')expect(s.capacity.geometryAvailable).toBe(false);if(name==='zero-measured-capacity'){expect(s.capacity.geometryAvailable).toBe(true);expect(s.capacity.totalBytes).toBe(0n);}await f.api.readProfile(1);await close(f);});
 it('rejects unsupported profile bytes without exposing a valid profile', async () => {
    const f=fixture('unknown-schema');
    try {
      await listed(f);
      await expect(f.api.readProfile(1)).rejects.toMatchObject({code:'INCOMPATIBLE_RESPONSE'});
      expect(f.api.getSnapshot().profile).toBeUndefined();
    } finally {await close(f);}
 });
 for(const [variant,code] of [['identity-wrong-command','WRONG_COMMAND'],['identity-wrong-token','WRONG_TOKEN'],['identity-version','UNSUPPORTED_PROTOCOL'],['status-wrong-token','WRONG_TOKEN'],['status-version','UNSUPPORTED_PROTOCOL'],['status-candidate','INCOMPATIBLE_RESPONSE'],['list-generation','STALE_SNAPSHOT'],['list-config-generation','STALE_SNAPSHOT'],['list-incarnation','STALE_SNAPSHOT'],['list-recovery','RECOVERY_REPORTED'],['list-cursor','MALFORMED_RESPONSE'],['list-duplicate-pages','MALFORMED_DIRECTORY'],['list-error','DEVICE_REPORTED_ERROR'],['read-wrong-id','MALFORMED_RESPONSE'],['read-revision','STALE_SNAPSHOT'],['read-generation','STALE_SNAPSHOT'],['read-config-generation','STALE_SNAPSHOT'],['read-incarnation','STALE_SNAPSHOT'],['read-recovery','RECOVERY_REPORTED'],['read-not-found','DEVICE_REPORTED_ERROR'],['read-schema','STALE_SNAPSHOT']])it('rejects '+variant+' with exact typed diagnosis and no retry',async()=>{const at=oracle.variants[variant].step_index,f=fixture('count-9',{variants:{[at]:variant}});await f.api.connect();const tasks=[()=>f.api.getRuntimeIdentity(),()=>f.api.getProfileStoreStatus(),()=>f.api.listAllProfiles(),()=>f.api.readProfile(1)];let rejected;for(const task of tasks){try{await task();}catch(cause){rejected=cause;break;}}expect(rejected?.code).toBe(code);await flush();expect(f.api.getSnapshot().diagnostic.code).toBe(code);expect(f.api.getSnapshot().directory).toBeUndefined();expect(f.api.getSnapshot().profile).toBeUndefined();expect(f.writes).toHaveLength(at+1);const capture=f.api.getCapture();expect(capture.requests.at(-1).rxChunks.length).toBeGreaterThan(0);expect(capture.requests.at(-1).methodOutcome).toBe('rejected');await close(f);});
 for(const variant of ['identity-recovery','status-error','status-recovery'])it('preserves blocked '+variant+' for diagnostics',async()=>{const at=oracle.variants[variant].step_index,f=fixture('count-9',{variants:{[at]:variant}});await f.api.connect();await f.api.getRuntimeIdentity();if(at===1)await f.api.getProfileStoreStatus();expect(f.api.getSnapshot().phase).toBe('error');await expect(f.api.listAllProfiles()).rejects.toMatchObject({code:at===0?'IDENTITY_REQUIRED':'STATUS_REQUIRED'});expect(f.writes).toHaveLength(at+1);await close(f);});
 it('explicit STATUS/LIST refresh recovers a rejected whole directory without auto retry',async()=>{const f=fixture('refresh-after-drift');await ready(f);await expect(f.api.listAllProfiles()).rejects.toMatchObject({code:'STALE_SNAPSHOT'});expect(f.writes).toHaveLength(3);await expect(f.api.readProfile(1)).rejects.toMatchObject({code:'STATUS_REQUIRED'});await f.api.getProfileStoreStatus();const dir=await f.api.listAllProfiles();expect(dir.storeGeneration).toBe(161n);await f.api.readProfile(1);expect(f.writes).toHaveLength(6);await close(f);});
 it('reserves application ownership before subscriber notification',async()=>{const f=fixture();await ready(f);const attempts=[];f.api.subscribe(()=>{if(f.api.getSnapshot().phase==='request_in_flight'&&f.api.getSnapshot().operation==='LIST')attempts.push(watch(f.api.getProfileStoreStatus()));});await f.api.listAllProfiles();await flush();expect(attempts.length).toBeGreaterThan(0);expect(attempts.every(a=>a.error?.code==='BUSY')).toBe(true);expect(f.writes).toHaveLength(3);await close(f);});
 it('cancel between pages keeps the whole directory ineligible and stops further TX',async()=>{const f=fixture('count-64');await ready(f);let cancelled=false;f.api.subscribe(()=>{if(!cancelled&&f.api.getSnapshot().progress?.pages===1){cancelled=true;f.api.cancel();}});await expect(f.api.listAllProfiles()).rejects.toMatchObject({code:'CANCELLED'});expect(f.api.getSnapshot().directory).toBeUndefined();expect(f.writes).toHaveLength(3);await close(f);});
 it('retains exact alternate RX chunks rather than a canonical reencoding',async()=>{const f=fixture('count-1',{respond:({at,response,push})=>push(at===2?raw(oracle.alternate_cobs.response_hex):response)});await listed(f);const captured=f.api.getCapture().requests[2];expect(hex(captured.rxChunks[0])).toBe(oracle.alternate_cobs.response_hex);expect(hex(captured.rxChunks[0])).not.toBe(oracle.alternate_cobs.canonical_hex);expect(f.api.getSnapshot().directory.entries).toHaveLength(6);await close(f);});
 it('captures empty delimiters and malformed RX before parse, without normalization',async()=>{const f=fixture('count-1',{respond:({at,response,push})=>push(at===0?Uint8Array.from([0,0,...response,0]):response)});await ready(f);const captured=f.api.getCapture().requests[0];expect(captured.rxChunks[0].slice(0,2)).toEqual([0,0]);expect(captured.rxChunks[0].at(-1)).toBe(0);expect(captured.decodedRecords).toHaveLength(1);await close(f);});
 it('public snapshots/captures cannot alias bytes, diagnostics or bigint tokens',async()=>{const f=fixture();await listed(f);await f.api.readProfile(1);const snapshot=f.api.getSnapshot(),capture=f.api.getCapture();expect(()=>{snapshot.profile.wrapper[0]=255;}).toThrow();expect(()=>{snapshot.directory.entries[0].name='changed';}).toThrow();expect(()=>{capture.requests[0].rxChunks[0][0]=255;}).toThrow();expect(capture.requests[0].token).toBe(oracle.sessions['count-1'].steps[0].token);expect(capture.snapshots[0].value.token).toBe(oracle.sessions['count-1'].steps[0].token);function safe(v){expect(v instanceof Error).toBe(false);expect(v instanceof Uint8Array).toBe(false);if(v&&typeof v==='object')for(const x of Object.values(v))safe(x);}safe(snapshot);safe(capture);expect(hex(snapshot.profile.wrapper)).toBe(oracle.native_wrapper_hex);await close(f);});
 it('rejects reuse and invalid token generation before dispatch',async()=>{for(const value of [0n,1n<<64n]){const f=fixture('count-1',{tokens:[value]});await f.api.connect();await expect(f.api.getRuntimeIdentity()).rejects.toMatchObject({code:'TOKEN_EXHAUSTED'});expect(f.writes).toHaveLength(0);await close(f);}const f=fixture('count-1',{tokens:[BigInt(oracle.sessions['count-1'].steps[0].token),BigInt(oracle.sessions['count-1'].steps[0].token)]});await f.api.connect();await f.api.getRuntimeIdentity();await expect(f.api.getProfileStoreStatus()).rejects.toMatchObject({code:'TOKEN_REUSED'});expect(f.writes).toHaveLength(1);await close(f);});
 it('late write resolution after cancel is historical and cannot restore readiness',async()=>{const gate=deferred(),f=fixture('reconnect',{write:at=>at===3?gate.promise:undefined});await listed(f);const pending=watch(f.api.readProfile(1));await flush();expect(pending.done).toBe(false);f.api.cancel();await flush();expect(pending.error.code).toBe('CANCELLED');await expect(f.api.connect()).rejects.toMatchObject({code:'BUSY'});expect(f.pageLease.holder).toBeDefined();gate.resolve();await flush();await close(f);await listed(f);await f.api.readProfile(1);const capture=f.api.getCapture();expect(capture.requests[3].methodOutcome).toBe('rejected');expect(capture.requests[3].txEvents.at(-1).phase).toBe('write_resolved');expect(f.api.getSnapshot().phase).toBe('ready_read_only');await close(f);});
 for(const state of ['closing','error'])it('reentrant '+state+' disconnect is idempotent at session level',async()=>{const f=fixture('count-1',{variants:state==='error'?{0:'identity-wrong-command'}:undefined});await f.api.connect();let nested,once=false;f.api.subscribe(()=>{if(f.api.getSnapshot().phase===state&&!once){once=true;nested=watch(f.api.disconnect());}});if(state==='error')await expect(f.api.getRuntimeIdentity()).rejects.toMatchObject({code:'WRONG_COMMAND'});else await f.api.disconnect();await flush();await close(f);expect(once).toBe(true);expect(nested.done).toBe(true);expect(f.events.filter(e=>e[0]==='close')).toHaveLength(1);expect(f.api.getSnapshot().phase).toBe('disconnected');});

 for(const suffix of ['complete','partial'])it('late '+suffix+' response after early RX invalidates an unresolved TX',async()=>{const gate=deferred(),f=fixture('count-1',{write:at=>at===0?gate.promise:undefined});await f.api.connect();const job=watch(f.api.getRuntimeIdentity());await flush();expect(job.done).toBe(false);const response=raw(f.steps[0].response_hex);f.push(suffix==='complete'?response:response.slice(0,3));await flush();expect(job.error.code).toBe('EXTRA_RESPONSE');expect(f.api.getSnapshot().identity).toBeUndefined();expect(f.pageLease.holder).toBeDefined();expect(f.writes).toHaveLength(1);gate.resolve();await close(f);expect(f.api.getCapture().requests[0].methodOutcome).toBe('rejected');});
 it('retains malformed raw RX even when no record can be decoded',async()=>{const f=fixture('count-1',{respond:({push})=>push(Uint8Array.of(3,1,0))});await f.api.connect();await expect(f.api.getRuntimeIdentity()).rejects.toMatchObject({code:'MALFORMED_RESPONSE'});const captured=f.api.getCapture().requests[0];expect(captured.rxChunks).toEqual([[3,1,0]]);expect(captured.decodedRecords).toEqual([]);expect(captured.wireOutcome).toBe('failed');await close(f);});
 it('idle zero delimiters remain recorded; nonzero partial data revokes current snapshots',async()=>{const f=fixture();await listed(f);f.push(Uint8Array.of(0,0));await flush();expect(f.api.getSnapshot().directory).toBeDefined();f.push(Uint8Array.of(2));await flush();expect(f.api.getSnapshot().diagnostic.code).toBe('EXTRA_RESPONSE');expect(f.api.getSnapshot().directory).toBeUndefined();expect(f.api.getCapture().idleChunks.map(v=>v.chunk)).toEqual([[0,0],[2]]);expect(f.writes).toHaveLength(3);await close(f);});
 it('timeout retains partial input, disposes the deadline and never retries',async()=>{const f=fixture('count-1',{respond:({response,push})=>push(response.slice(0,5))});await f.api.connect();const job=watch(f.api.getRuntimeIdentity());await flush();await f.clock.advance(9999);expect(job.done).toBe(false);await f.clock.advance(1);expect(job.error.code).toBe('TIMEOUT');await flush();const capture=f.api.getCapture().requests[0];expect(capture.pendingEncodedBytes).toBe(5);expect(capture.rxChunks).toHaveLength(1);expect(capture.txEvents.map(v=>v.phase)).toEqual(['write_invoked','write_resolved']);expect(f.writes).toHaveLength(1);await close(f);});
 for(const mode of ['deadline','cancel'])it('captures yielded '+mode+' RX against its original request without parsing',async()=>{let f;f=fixture('count-1',{respond:({response,push})=>{if(mode==='cancel'){push(response);f.api.cancel();}}});await f.api.connect();const job=watch(f.api.getRuntimeIdentity());await flush();if(mode==='deadline'){f.clock.time=10000;f.push(raw(f.steps[0].response_hex));await flush();}expect(job.error.code).toBe(mode==='deadline'?'TIMEOUT':'CANCELLED');const capture=f.api.getCapture(),request=capture.requests[0];expect(hex(request.rxChunks[0])).toBe(f.steps[0].response_hex);expect(request.rxChunks).toHaveLength(1);expect(request.decodedRecords).toEqual([]);expect(capture.transportRxChunks[0].requestId).toBe(request.id);expect(capture.transportRxChunks[0].cancelled).toBe(mode==='cancel');expect(f.api.getSnapshot().identity).toBeUndefined();expect(f.writes).toHaveLength(1);await close(f);});
 it('idle yielded bytes carry no invented request association after normal completion',async()=>{const f=fixture();await listed(f);f.push(Uint8Array.of(0));await flush();const capture=f.api.getCapture();expect(capture.transportRxChunks.at(-1).requestId).toBeNull();expect(capture.transportRxChunks.at(-1).pending).toBe(false);expect(capture.requests[2].rxChunks).toHaveLength(1);await close(f);});
 for(const late of [false,true])it('raw capture failure blocks success and retains '+(late?'TIMEOUT':'CAPTURE_FAILED')+' primary diagnosis',async()=>{const f=fixture('count-1',{respond:()=>{},raw:()=>{throw Error('raw sink');}});await f.api.connect();const job=watch(f.api.getRuntimeIdentity());await flush();if(late)f.clock.time=10000;f.push(raw(f.steps[0].response_hex));await flush();expect(job.error.code).toBe(late?'TIMEOUT':'CAPTURE_FAILED');const capture=f.api.getCapture();expect(capture.captureComplete).toBe(false);expect(capture.captureFailures).toHaveLength(1);expect(capture.captureFailures[0].diagnostic.code).toBe('CAPTURE_FAILED');expect(capture.requests[0].decodedRecords).toEqual([]);expect(f.api.getSnapshot().identity).toBeUndefined();await close(f);expect(f.api.getCapture().captureComplete).toBe(false);});
});

function richInspectionFixture({legacyCapability=false,recordFormat=3,ordinaryReply=false}={}) {
 const f=fixture(),directoryRead=f.steps[3],statusToken=BigInt(directoryRead.token),readToken=statusToken+1n;
 const generation=160,configCrc=23,incarnation=0x12345678,id=1,revision=1;
 const frame=(...fields)=>hex(encodeFrame(Uint8Array.of(9,...fields.flat())));
 const capability=legacyCapability ?
   {218:2,222:1,223:3,224:2,225:2,226:1,227:4564,228:4580,229:57,230:241,231:244,237:60,238:511,239:4491,241:4580,242:4601} :
   {218:4,222:2,223:3,224:3,225:2,226:2,227:4938,228:4960,229:57,230:262,231:266,237:60,238:15359,239:4865,241:4954,242:4976,243:371,244:1,245:1,246:49,247:3816,248:3834};
 const recordSha=Array.from({length:32},(_,i)=>i+1),metadata=[127,9,0,4];
 f.steps.splice(3,1,{
  token:statusToken.toString(),
  request_hex:frame(scalar(1,4),scalar(2,statusToken),scalar(3,1)),
  response_hex:frame(scalar(1,4),scalar(2,statusToken),scalar(3,1),scalar(4,generation),scalar(10,configCrc),scalar(38,incarnation),
   ...Object.entries({...capability,221:2}).map(([tag,value])=>scalar(Number(tag),value))),
 },{
  token:readToken.toString(),
  request_hex:frame(scalar(1,2),scalar(2,readToken),scalar(3,3),scalar(4,generation),scalar(5,id),scalar(6,revision),scalar(13,configCrc),scalar(21,incarnation),scalar(24,1)),
  response_hex:frame(scalar(1,2),scalar(2,readToken),scalar(3,1),scalar(4,generation),scalar(5,id),scalar(6,revision),
   blob(9,raw(oracle.native_wrapper_hex)),scalar(10,configCrc),scalar(32,2),scalar(38,incarnation),
   ...(ordinaryReply?[]:[scalar(218,recordFormat===2?1:2),...(recordFormat===3?[blob(219,metadata)]:[]),blob(220,recordSha),scalar(221,recordFormat)])),
 });
 return {f,metadata,recordSha};
}

for(const recordFormat of [2,3])it('requires a matching Config for guarded record '+recordFormat,async()=>{
 const {f}=richInspectionFixture({recordFormat});
 try {
   await listed(f);
   await f.api.getCompletePackageStatus();
   await expect(f.api.readRichProfile(1)).rejects.toMatchObject({code:'MATCHING_CONFIG_REQUIRED'});
   expect(f.api.getSnapshot().profile).toBeUndefined();
   expect(f.writes).toHaveLength(5);
   expect(f.api.getCapture().requests.at(-1).request.frame).toEqual(Array.from(raw(f.steps[4].request_hex)));
 } finally {await close(f);}
});

it('schedules finite ordinary identity, native reads, package STATUS and rich READ deadlines',async()=>{
 const {f}=richInspectionFixture({recordFormat:3});
 try{
  await f.api.connect();
  const budgets=[],setTimeout=f.clock.setTimeout;
  f.clock.setTimeout=(callback,ms)=>{budgets.push(ms);return setTimeout(callback,ms);};
  await f.api.getRuntimeIdentity();
  await f.api.getProfileStoreStatus();
  await f.api.listAllProfiles();
  await f.api.getCompletePackageStatus();
  await expect(f.api.readRichProfile(1)).rejects.toMatchObject({code:'MATCHING_CONFIG_REQUIRED'});
  expect(budgets).toEqual([10000,30000,30000,30000,30000]);
 }finally{await close(f);}

 const native=fixture('count-1');try{
  await listed(native);const budgets=[],setTimeout=native.clock.setTimeout;
  native.clock.setTimeout=(callback,ms)=>{budgets.push(ms);return setTimeout(callback,ms);};
  await native.api.readProfile(1);
  expect(budgets).toEqual([30000]);
 }finally{await close(native);}
});

it('refuses an unnegotiated rich READ without transmitting or falling back',async()=>{
 const {f}=richInspectionFixture({legacyCapability:true});
 try{
  await listed(f);
  await expect(f.api.readRichProfile(1)).rejects.toMatchObject({code:'RICH_CAPABILITY_REQUIRED'});
  expect(f.writes).toHaveLength(3);
  await expect(f.api.getCompletePackageStatus()).rejects.toThrow();
  expect(f.writes).toHaveLength(4);
 }finally{await close(f);}
});

it('refuses a complete ordinary response to an opted-in guarded READ',async()=>{
 const {f}=richInspectionFixture({ordinaryReply:true});
 try{
  await listed(f);
  await f.api.getCompletePackageStatus();
  await expect(f.api.readRichProfile(1)).rejects.toThrow();
  expect(f.api.getSnapshot().profile).toBeUndefined();
  expect(f.writes).toHaveLength(5);
 }finally{await close(f);}
});
