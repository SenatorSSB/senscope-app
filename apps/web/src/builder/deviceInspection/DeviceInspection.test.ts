import {describe,it,expect} from 'vitest';
import type {GlyphReadOnlySession,SessionSnapshot,DeviceProfileSnapshot,DirectorySnapshot} from '@senscope/glyph-device';
import {compileNativeAbi3} from '@senscope/glyph-native';
import {blankAbi3Source} from '@senscope/glyph-project';
import {DeviceInspection} from './DeviceInspection';
const deferred=<T,>()=>{let resolve!:(v:T)=>void;const promise=new Promise<T>(yes=>{resolve=yes;});return {promise,resolve};};
const flush=async()=>{for(let i=0;i<20;++i)await Promise.resolve();};
async function fixture(hash?:(bytes:Uint8Array)=>Promise<string>){
 const compiled=await compileNativeAbi3(blankAbi3Source());
 const entries=Object.freeze([1,2].map(profileId=>Object.freeze({profileId,revision:1n,name:'SYNTHETIC '+profileId,displayRank:profileId,payloadVersion:5,health:'uninspected' as const})));
 const directory:DirectorySnapshot=Object.freeze({kind:'directory',epoch:1,capturedAt:'SYNTHETIC',storeIncarnation:1,storeGeneration:0n,configGeneration:0n,entries});
 const profile=(id:number):DeviceProfileSnapshot=>Object.freeze({kind:'device_profile_snapshot',epoch:1,capturedAt:'SYNTHETIC',profileId:id,revision:1n,schemaVersion:5,storeIncarnation:1,storeGeneration:0n,configGeneration:0n,wrapper:Array.from(compiled.wrapper),body:Array.from(compiled.body),bodyUnavailableReason:undefined,native:Object.freeze({wrapper:'unavailable',body:'unavailable',message:'A guarded Config is required.',encoding:undefined,engineAbi:undefined})});
 let state:SessionSnapshot=Object.freeze({phase:'ready_read_only',epoch:1,operation:undefined,identity:undefined,status:undefined,directory,profile:undefined,diagnostic:undefined,cleanupDiagnostic:undefined,captureDiagnostic:undefined,cleanupPending:false,progress:undefined});const listeners=new Set<()=>void>(),calls:string[]=[];
 const change=(patch:Partial<SessionSnapshot>)=>{state=Object.freeze({...state,...patch});for(const listener of listeners)listener();};
 const gates:{connect?:Promise<void>;read?:Promise<void>;disconnect?:Promise<void>}={};
 const device:GlyphReadOnlySession={getSnapshot:()=>state,subscribe:listener=>{listeners.add(listener);return()=>{listeners.delete(listener);};},getCapture:()=>({captureComplete:true,requests:[]}),async connect(){calls.push('connect');await gates.connect;change({phase:'connected_unverified',directory:undefined});},async disconnect(){calls.push('disconnect');await gates.disconnect;change({phase:'disconnected',directory:undefined,profile:undefined});},cancel(){calls.push('cancel');change({phase:'error',directory:undefined,profile:undefined});},async getRuntimeIdentity(){calls.push('identity');const value={kind:'identity' as const,protocolVersion:1 as const,token:1n,backend:8 as const,context:'configurator' as const,payload:Object.freeze([]),persistentIdentity:Object.freeze({available:false as const,reason:'not attested'})};change({identity:value,phase:'identity_verified'});return value;},async getProfileStoreStatus(){calls.push('status');change({directory:undefined,profile:undefined});throw Error('SYNTHETIC status failure');},async listProfiles(){throw Error('unused');},async listAllProfiles(){calls.push('list');change({directory,profile:undefined});return directory;},async readProfile(id){calls.push('read'+id);await gates.read;const value=profile(id);change({profile:value});return value;}};
 const facade=new DeviceInspection(device,hash),detach=facade.attach();facade.select(1);return {device,facade,detach,gates,calls,change,profile,directory};
}
describe('Builder device inspection selection fences',()=>{
 it('captures exact bytes without claiming a matched Config',async()=>{
   const f=await fixture();
   await f.facade.read();
   const capture=JSON.parse(f.facade.captureText());
   expect(capture.inspection.profile.revision).toBe('1');
   expect(capture.inspection.profile.native.wrapper).toBe('unavailable');
   expect(capture.inspection.profile.wrapper).toEqual(f.profile(1).wrapper);
   expect(capture.inspection.wrapperSha256).toMatch(/^[a-f0-9]{64}$/);
   await f.facade.disconnect();
   expect(JSON.parse(f.facade.captureText()).inspection).toBeNull();
   f.detach();
 });
 it('selection A→B→A cannot revive a pending read/hash',async()=>{const gate=deferred<void>(),f=await fixture();f.gates.read=gate.promise;const read=f.facade.read();f.facade.select(2);f.facade.select(1);gate.resolve();await read;expect(f.facade.getSnapshot().details).toBeUndefined();expect(JSON.parse(f.facade.captureText()).inspection).toBeNull();f.detach();});
 it('selection changes during digest discard the captured profile',async()=>{const gate=deferred<string>(),f=await fixture(()=>gate.promise);const read=f.facade.read();await flush();f.facade.select(2);f.facade.select(1);gate.resolve('late');await read;expect(f.facade.getSnapshot().details).toBeUndefined();f.detach();});
 it('connect ownership spans identity and cancel prevents dispatch between awaits',async()=>{const f=await fixture(),gate=deferred<void>();f.gates.connect=gate.promise;const connect=f.facade.connect();const second=f.facade.connect();await second;expect(f.calls).toEqual(['connect']);f.facade.cancel();gate.resolve();await connect;expect(f.calls).not.toContain('identity');expect(f.facade.getSnapshot().action).toBeUndefined();f.detach();});
 it('reentrant busy notifications cannot dispatch an overlapping action',async()=>{const f=await fixture();let attempts=0;f.facade.subscribe(()=>{if(f.facade.getSnapshot().action&&attempts++===0)void f.facade.list();});await f.facade.read();expect(f.calls).toEqual(['read1']);f.detach();});
 it('reentrant disconnect holds one owned cleanup task',async()=>{const f=await fixture(),gate=deferred<void>();f.gates.disconnect=gate.promise;let nested:Promise<void>|undefined;f.facade.subscribe(()=>{if(f.facade.getSnapshot().message.startsWith('Disconnecting')&&!nested)nested=f.facade.disconnect();});const first=f.facade.disconnect();await flush();expect(f.calls).toEqual(['disconnect']);gate.resolve();await first;await nested;expect(f.calls).toEqual(['disconnect']);f.detach();});
 it('hash failures remain explicit',async()=>{const f=await fixture(async()=>{throw Error('SYNTHETIC hash failed');});await f.facade.read();expect(f.facade.getSnapshot().localError).toContain('SYNTHETIC hash failed');expect(f.facade.getSnapshot().details).toBeUndefined();const exported=JSON.parse(f.facade.captureText());expect(exported.facade.error).toContain('SYNTHETIC hash failed');expect(exported.facade.inspectionUnavailableReason).toContain('SYNTHETIC hash failed');expect(exported.facade.errorHistory[0].action).toBe('Reading selected profile');expect(exported.session.captureComplete).toBe(true);f.detach();});
});
