import { readFileSync } from 'node:fs';
import { describe,it,expect } from 'vitest';
import { ByteTransport,ORIGIN_LOCK_NAME,CLEANUP_DIAGNOSTIC_MS } from './transport.js';
import {FIXTURE_READ_DEADLINE_MS} from './response-deadline.js';
import { FrameDecoder } from '../../glyph-protocol/src/framing.js';
const corpus=JSON.parse(readFileSync(new URL('../../glyph-protocol/test-fixtures/wire.json',import.meta.url),'utf8'));
const raw=id=>Uint8Array.from(Buffer.from(corpus.messages.find(f=>f.id===id).frame_hex,'hex'));
const request=raw('request-identity'),response=raw('identity-configurator');
const flush=async()=>{for(let i=0;i<35;++i)await Promise.resolve();};
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});void promise.catch(()=>{});return {promise,resolve,reject};}
function watch(promise){const outcome={done:false,value:undefined,error:undefined};void promise.then(value=>{outcome.done=true;outcome.value=value;},error=>{outcome.done=true;outcome.error=error;});return outcome;}
class Clock {
 time=0;id=0;timers=new Map();now=()=>this.time;
 setTimeout=(callback,ms)=>{const id=++this.id;this.timers.set(id,{at:this.time+ms,callback});return id;};clearTimeout=id=>this.timers.delete(id);
 async advance(ms){const end=this.time+ms;while(true){const next=[...this.timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;this.time=next[1].at;this.timers.delete(next[0]);next[1].callback();await flush();}this.time=end;await flush();}
}
class Port {
 readable=null;writable=null;opened=false;events=[];writes=[];streams=[];controller=undefined;hooks={};info={usbVendorId:0x2e8a,usbProductId:0x1092};
 getInfo(){return this.info;}
 async open(options){this.events.push(['open',options]);if(this.hooks.open)await this.hooks.open();this.opened=true;
  this.readable=new ReadableStream({start:c=>{this.controller=c;},cancel:reason=>{this.events.push(['cancel',reason]);return this.hooks.cancel?.();}});
  this.writable=new WritableStream({write:bytes=>{this.writes.push(bytes.slice());this.events.push(['write']);return this.hooks.write?.(bytes);},abort:reason=>{this.events.push(['abort',reason]);return this.hooks.abort?.();}});this.streams.push(this.readable,this.writable);if(this.hooks.streams)this.hooks.streams(this);
 }
 async setSignals(signals){this.events.push(['signals',signals]);if(this.hooks.signals)await this.hooks.signals();}
 async close(){this.events.push(['close']);if(this.readable?.locked||this.writable?.locked)throw Error('closing locked stream');if(this.hooks.close)await this.hooks.close();this.opened=false;this.readable=null;this.writable=null;}
 push(bytes){this.controller.enqueue(bytes.slice());}
}
class Serial {
 events=[];listeners=new Set();ports=[];chooser=undefined;
 constructor(port){this.ports=[port];}
 async getPorts(){this.events.push(['getPorts']);return this.ports;}
 async requestPort(options){this.events.push(['chooser',options]);return this.chooser?await this.chooser():this.ports[0];}
 addEventListener(type,listener){this.listeners.add(listener);}
 removeEventListener(type,listener){this.listeners.delete(listener);}
 unplug(port){for(const listener of this.listeners)listener({port});}
}
class Locks {
 calls=[];holder=undefined;delay=undefined;reject=undefined;lost=deferred();
 request(name,options,callback){this.calls.push({name,options});if(this.reject)return Promise.reject(this.reject);
  let acquired;const task=(async()=>{if(this.delay)await this.delay.promise;if(this.holder)return callback(null);acquired={};this.holder=acquired;return callback(acquired);})();
  const result=Promise.race([task,this.lost.promise]);return result.finally(()=>{if(acquired&&this.holder===acquired)this.holder=undefined;});
 }
}
function fixture(){const clock=new Clock(),port=new Port(),serial=new Serial(port),locks=new Locks(),pageLease={holder:undefined};const env={secure:true,policyAllowed:true,serial,locks,clock,pageLease};const transport=new ByteTransport(()=>env);return {clock,port,serial,locks,pageLease,env,transport};}
function receiver(){const decoder=new FrameDecoder();let result;return chunk=>{decoder.feed(chunk,record=>{if(result)throw Error('extra response');result=record;});if(result&&decoder.pendingBytes)throw Error('partial extra response');return result?{complete:true,value:result}:{complete:false};};}
async function closed(f){await f.transport.disconnect();await flush();expect(f.pageLease.holder).toBeUndefined();expect(f.serial.listeners.size).toBe(0);expect(f.clock.timers.size).toBe(0);expect(f.port.streams.every(s=>!s.locked)).toBe(true);}
describe('private Web Serial ownership with actual fake Streams only',()=>{
 it.each([0x1092, 0x000a])('opens and sets signals for a chosen Glyph port with PID %i', async usbProductId => {
  const f = fixture();
  f.port.info = {usbVendorId: 0x2e8a, usbProductId};
  let environmentCalls = 0;
  const transport = new ByteTransport(() => {
   environmentCalls++;
   return f.env;
  });

  expect(environmentCalls).toBe(0);
  await transport.connect();
  expect(environmentCalls).toBe(1);
  expect(f.locks.calls).toEqual([{name: ORIGIN_LOCK_NAME, options: {mode: 'exclusive', ifAvailable: true}}]);
  expect(f.serial.events).toEqual([['chooser', {filters: [
   {usbVendorId: 0x2e8a, usbProductId: 0x1092},
   {usbVendorId: 0x2e8a, usbProductId: 0x000a},
  ]}]]);
  expect(f.port.events).toEqual([
   ['open', {baudRate: 115200, bufferSize: 32768, dataBits: 8, stopBits: 1, parity: 'none', flowControl: 'none'}],
   ['signals', {dataTerminalReady: true, requestToSend: false}],
  ]);
  expect(f.port.writes).toEqual([]);
  await closed({...f, transport});
 });
 it('opens an explicitly selected granted Glyph port with PID 000a', async () => {
  const f = fixture();
  f.port.info = {usbVendorId: 0x2e8a, usbProductId: 0x000a};
  await f.transport.connect({grantedIndex: 0});
  expect(f.serial.events).toEqual([['getPorts']]);
  expect(f.port.events.map(([event]) => event)).toEqual(['open', 'signals']);
  expect(f.port.writes).toEqual([]);
  await closed(f);
 });
 it('reopens the previous port without a chooser even when the granted list is reordered', async () => {
  const f = fixture();
  const other = new Port();
  await f.transport.connect();
  await closed(f);
  f.serial.ports = [other, f.port];
  await f.transport.reconnectSelected();
  expect(f.port.opened).toBe(true);
  expect(other.events).toEqual([]);
  expect(f.serial.events.map(([event]) => event)).toEqual(['chooser', 'getPorts']);
  await closed(f);
 });
 it('refuses to reopen a different port with the same USB identifiers', async () => {
  const f = fixture();
  const other = new Port();
  await f.transport.connect();
  await closed(f);
  f.serial.ports = [other];
  await expect(f.transport.reconnectSelected()).rejects.toMatchObject({code: 'PERMISSION_DENIED'});
  expect(other.events).toEqual([]);
  expect(f.serial.events.map(([event]) => event)).toEqual(['chooser', 'getPorts']);
  await closed(f);
 });
 it('refuses to reopen after a failed attempt', async () => {
  const f = fixture();
  await f.transport.connect();
  f.serial.unplug(f.port);
  await closed(f);
  await expect(f.transport.reconnectSelected()).rejects.toMatchObject({code: 'PERMISSION_DENIED'});
  expect(f.serial.events.map(([event]) => event)).toEqual(['chooser']);
 });
 for(const [key,value,code] of [['secure',false,'INSECURE'],['policyAllowed',false,'POLICY_BLOCKED'],['serial',undefined,'UNSUPPORTED'],['locks',undefined,'LOCK_UNAVAILABLE']])it('fails without port actions: '+code,async()=>{const f=fixture();f.env[key]=value;await expect(f.transport.connect()).rejects.toMatchObject({code});expect(f.serial.events).toEqual([]);expect(f.pageLease.holder).toBeUndefined();});
 for(const [name,code] of [['NotFoundError','CHOOSER_CANCELLED'],['NotAllowedError','PERMISSION_DENIED'],['SecurityError','PERMISSION_DENIED']])it('preserves chooser outcome '+name,async()=>{const f=fixture();f.serial.chooser=()=>{throw Object.assign(Error(name),{name});};await expect(f.transport.connect()).rejects.toMatchObject({code});await closed(f);expect(f.port.events).toEqual([]);});
 for(const state of ['opening','connected'])it('synchronous '+state+' observer cancellation cannot outrun owned tasks',async()=>{const f=fixture();f.transport.subscribe(()=>{if(f.transport.getSnapshot().state===state)f.transport.cancel();});const job=watch(f.transport.connect());await flush();expect(job.error.code).toBe('CANCELLED');await closed(f);expect(f.port.writes).toHaveLength(0);if(state==='opening'){expect(f.locks.calls).toHaveLength(0);expect(f.serial.events).toHaveLength(0);}});
 it.each([
  {usbVendorId: 0x2e8a, usbProductId: 0x1234},
  {usbVendorId: 0x1234, usbProductId: 0x000a},
 ])('rejects unsupported selected USB identity %j before opening', async info => {
  const f = fixture();
  f.port.info = info;
  await expect(f.transport.connect()).rejects.toMatchObject({code: 'PERMISSION_DENIED'});
  await closed(f);
  expect(f.port.events).toEqual([]);
 });
 it('rejects an unavailable granted selection before opening', async () => {
  const f = fixture();
  await expect(f.transport.connect({grantedIndex: 9})).rejects.toMatchObject({code: 'PERMISSION_DENIED'});
  await closed(f);
  expect(f.port.events).toEqual([]);
 });
 it('enforces page and origin ownership before chooser and does not wait or retry',async()=>{const f=fixture();await f.transport.connect();const same=new ByteTransport(()=>f.env);await expect(same.connect()).rejects.toMatchObject({code:'BUSY'});const other=fixture();other.env.locks=f.locks;await expect(other.transport.connect()).rejects.toMatchObject({code:'BUSY'});await other.transport.disconnect();expect(other.serial.events).toEqual([]);expect(f.locks.calls).toHaveLength(2);await closed(f);});
 it('fails rejected lock acquisition without any port action',async()=>{const f=fixture();f.locks.reject=Error('lock rejected');await expect(f.transport.connect()).rejects.toMatchObject({code:'LOCK_UNAVAILABLE'});await closed(f);expect(f.serial.events).toEqual([]);});
 it('fences a delayed lock callback after cancel and retains the page lease',async()=>{const f=fixture(),gate=deferred();f.locks.delay=gate;const connecting=watch(f.transport.connect());await flush();f.transport.cancel();expect(connecting.done).toBe(false);await flush();expect(connecting.error.code).toBe('CANCELLED');expect(f.pageLease.holder).toBeDefined();gate.resolve();await closed(f);expect(f.serial.events).toEqual([]);});
 it('chooser remains user-controlled beyond5000ms; late cancelled choice never opens',async()=>{const f=fixture(),gate=deferred();f.serial.chooser=()=>gate.promise;const connecting=watch(f.transport.connect());await flush();await f.clock.advance(15000);expect(connecting.done).toBe(false);expect(f.clock.timers.size).toBe(0);f.transport.cancel();await flush();expect(connecting.error.code).toBe('CANCELLED');expect(f.pageLease.holder).toBeDefined();gate.resolve(f.port);await closed(f);expect(f.port.events).toEqual([]);});
 for(const stage of ['open','signals'])it('quarantines late '+stage+' without releasing ownership or resuming TX',async()=>{const f=fixture(),gate=deferred();f.port.hooks[stage]=()=>gate.promise;const connecting=watch(f.transport.connect());await flush();await f.clock.advance(5000);expect(connecting.error.code).toBe('CLEANUP_QUARANTINED');expect(f.pageLease.holder).toBeDefined();await f.clock.advance(5000);expect(f.transport.getSnapshot().state).toBe('quarantined');gate.resolve();await flush();await closed(f);expect(f.port.writes).toEqual([]);expect(f.port.events.filter(e=>e[0]==='close')).toHaveLength(1);expect(f.transport.getSnapshot().state).not.toBe('connected');});
 for(const stage of ['open','signals'])it('cleans up rejected '+stage,async()=>{const f=fixture();f.port.hooks[stage]=()=>Promise.reject(Error(stage));await expect(f.transport.connect()).rejects.toMatchObject({code:stage==='open'?'OPEN_FAILED':'SIGNALS_FAILED'});await closed(f);expect(f.port.events.filter(e=>e[0]==='close')).toHaveLength(stage==='open'?0:1);});
 it('closes on missing streams',async()=>{const f=fixture();f.port.hooks.streams=p=>{p.readable=null;};await expect(f.transport.connect()).rejects.toMatchObject({code:'STREAM_FAILED'});await closed(f);expect(f.port.events.at(-1)[0]).toBe('close');});
 it('releases acquired reader if writable acquisition throws',async()=>{const f=fixture();f.port.hooks.streams=p=>{p.writable.getWriter=()=>{throw Error('writer');};};await expect(f.transport.connect()).rejects.toMatchObject({code:'STREAM_FAILED'});await closed(f);expect(f.port.events.some(e=>e[0]==='cancel')).toBe(true);});
 it('owns bytes before await, sends once, receives fragments and clears its deadline',async()=>{const f=fixture();await f.transport.connect();const sent=request.slice(),exchange=f.transport.exchangeFixture(sent,receiver()),job=watch(exchange);sent.fill(255);await flush();expect(f.port.writes).toEqual([request]);for(const byte of response)f.port.push(Uint8Array.of(byte));await exchange;expect(job.error).toBeUndefined();expect(job.done).toBe(true);expect(job.value[0]).toBe(10);expect(f.clock.timers.size).toBe(0);await closed(f);});
 it('RX before unresolved TX cannot report success; TX failure wins',async()=>{const f=fixture(),gate=deferred();f.port.hooks.write=()=>gate.promise;await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver()));await flush();f.port.push(response);await flush();expect(job.done).toBe(false);gate.reject(Error('write failed'));await flush();expect(job.error.code).toBe('WRITE_FAILED');await closed(f);expect(f.port.writes).toHaveLength(1);});
 it('RX before TX still shares the original2000ms budget, including exact deadline',async()=>{const f=fixture(),gate=deferred();f.port.hooks.write=()=>gate.promise;await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver()));await flush();f.port.push(response);await flush();await f.clock.advance(2000);expect(job.error.code).toBe('TIMEOUT');expect(f.port.writes).toHaveLength(1);expect(f.pageLease.holder).toBeDefined();gate.resolve();await closed(f);expect(job.value).toBeUndefined();});
 it('no deadline extension for fragments or hidden retry; explicit retry is a new connection',async()=>{const f=fixture();await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver()));await flush();f.port.push(response.slice(0,5));await flush();await f.clock.advance(1999);expect(job.done).toBe(false);await f.clock.advance(1);expect(job.error.code).toBe('TIMEOUT');await closed(f);expect(f.port.writes).toHaveLength(1);await f.transport.connect();const next=watch(f.transport.exchangeFixture(request,receiver()));await flush();f.port.push(response);await flush();expect(next.done).toBe(true);expect(f.port.writes).toHaveLength(2);await closed(f);});
 it('rejects overlapping requests and connect without a second writer',async()=>{const f=fixture();await f.transport.connect();const first=watch(f.transport.exchangeFixture(request,receiver()));await expect(f.transport.exchangeFixture(request,receiver())).rejects.toMatchObject({code:'BUSY'});await expect(f.transport.connect()).rejects.toMatchObject({code:'BUSY'});await flush();expect(f.port.writes).toHaveLength(1);f.port.push(response);await flush();expect(first.done).toBe(true);await closed(f);});
 for(const suffix of [response,response.slice(0,4)])it('rejects combined extra '+(suffix.length===response.length?'complete':'partial')+' response before success',async()=>{const f=fixture();await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver()));await flush();f.port.push(Uint8Array.from([...response,...suffix]));await flush();expect(job.error.code).toBe('PROTOCOL_FAILED');expect(job.value).toBeUndefined();await closed(f);});
 it('idle partial bytes invalidate without automatic reconnect',async()=>{const f=fixture();await f.transport.connect();f.port.push(Uint8Array.of(2));await flush();expect(f.transport.getSnapshot().error.code).toBe('PROTOCOL_FAILED');await closed(f);expect(f.serial.events).toHaveLength(1);expect(f.port.writes).toHaveLength(0);});
 it('ignores unrelated-port disconnect and closes owned disconnect during request',async()=>{const f=fixture();await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver()));await flush();f.serial.unplug(new Port());expect(f.transport.getSnapshot().state).toBe('connected');f.serial.unplug(f.port);await flush();expect(job.error.code).toBe('DISCONNECTED');await closed(f);});
 for(const method of ['close','error'])it('reader '+method+' closes without a self-await cycle',async()=>{const f=fixture();await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver()));await flush();if(method==='close')f.port.controller.close();else f.port.controller.error(Error('read'));await flush();expect(job.error.code).toBe(method==='close'?'DISCONNECTED':'READ_FAILED');await closed(f);});
 it('starts cancel and abort independently; rejected cancellation does not skip release/close',async()=>{const f=fixture();f.port.hooks.cancel=()=>Promise.reject(Error('cancel'));f.port.hooks.abort=()=>Promise.reject(Error('abort'));await f.transport.connect();await closed(f);expect(f.port.events.some(e=>e[0]==='cancel')).toBe(true);expect(f.port.events.some(e=>e[0]==='abort')).toBe(true);expect(f.port.events.at(-1)[0]).toBe('close');});
 it('waits underlying reader cancellation even after read-loop ends',async()=>{const f=fixture(),gate=deferred();f.port.hooks.cancel=()=>gate.promise;await f.transport.connect();const closing=watch(f.transport.disconnect());await flush();expect(f.port.streams.every(s=>!s.locked)).toBe(true);expect(f.port.events.some(e=>e[0]==='close')).toBe(false);await f.clock.advance(5000);expect(closing.error.code).toBe('CLEANUP_QUARANTINED');expect(f.pageLease.holder).toBeDefined();gate.resolve();await flush();await closed(f);expect(f.port.events.filter(e=>e[0]==='close')).toHaveLength(1);});
 it('stuck close quarantines; later fulfillment releases leases without reconnecting',async()=>{const f=fixture(),gate=deferred();f.port.hooks.close=()=>gate.promise;await f.transport.connect();const closing=watch(f.transport.disconnect());await flush();await f.clock.advance(5000);expect(closing.error.code).toBe('CLEANUP_QUARANTINED');expect(f.pageLease.holder).toBeDefined();await expect(new ByteTransport(()=>f.env).connect()).rejects.toMatchObject({code:'BUSY'});gate.resolve();await flush();await closed(f);expect(f.serial.events).toHaveLength(1);expect(f.port.events.filter(e=>e[0]==='close')).toHaveLength(1);});
 it('close rejection retains quarantine and page/origin ownership',async()=>{const f=fixture();f.port.hooks.close=()=>Promise.reject(Error('close'));await f.transport.connect();await expect(f.transport.disconnect()).rejects.toMatchObject({code:'CLEANUP_QUARANTINED'});expect(f.transport.getSnapshot().state).toBe('quarantined');expect(f.pageLease.holder).toBeDefined();expect(f.locks.holder).toBeDefined();expect(f.clock.timers.size).toBe(0);expect(f.port.events.filter(e=>e[0]==='close')).toHaveLength(1);});
 it('losing the origin lock invalidates and closes without reacquiring',async()=>{const f=fixture();await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver()));await flush();f.locks.lost.reject(Error('stolen'));await flush();expect(job.error.code).toBe('LOCK_LOST');await closed(f);expect(f.locks.calls).toHaveLength(1);});
 it('explicit cancel during request clears the deadline and never resends',async()=>{const f=fixture();await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver()));await flush();f.transport.cancel();await flush();expect(job.error.code).toBe('CANCELLED');await closed(f);expect(f.port.writes).toHaveLength(1);});
 it('deadline is checked on receive even before a delayed timer callback runs',async()=>{const f=fixture();await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver()));await flush();f.clock.time=FIXTURE_READ_DEADLINE_MS;f.port.push(response);await flush();expect(job.error.code).toBe('TIMEOUT');await closed(f);expect(job.value).toBeUndefined();});
 it('accepts complete TX/RX strictly before deadline',async()=>{const f=fixture();await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver()));await flush();await f.clock.advance(1999);f.port.push(response);await flush();expect(job.done).toBe(true);expect(job.error).toBeUndefined();await closed(f);});
 it('quarantines an unresolved write and abort, then closes only after their settlement',async()=>{const f=fixture(),gate=deferred();f.port.hooks.write=()=>gate.promise;await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver()));await flush();await f.clock.advance(2000);expect(job.error.code).toBe('TIMEOUT');await f.clock.advance(CLEANUP_DIAGNOSTIC_MS);expect(f.transport.getSnapshot().state).toBe('quarantined');expect(f.port.events.some(e=>e[0]==='close')).toBe(false);expect(f.pageLease.holder).toBeDefined();gate.resolve();await flush();await closed(f);expect(f.port.writes).toHaveLength(1);});
 it('cleans up a throwing reader acquisition without acquiring a writer',async()=>{const f=fixture();f.port.hooks.streams=p=>{p.readable.getReader=()=>{throw Error('reader');};};await expect(f.transport.connect()).rejects.toMatchObject({code:'STREAM_FAILED'});await closed(f);expect(f.port.events.filter(e=>e[0]==='close')).toHaveLength(1);});
 it('a failed reader release still releases writer, keeps ownership and avoids a locked close',async()=>{const f=fixture();f.port.hooks.streams=p=>{const original=p.readable.getReader.bind(p.readable);p.readable.getReader=()=>{const reader=original();reader.releaseLock=()=>{throw Error('release');};return reader;};};await f.transport.connect();await expect(f.transport.disconnect()).rejects.toMatchObject({code:'CLEANUP_QUARANTINED'});expect(f.port.streams[1].locked).toBe(false);expect(f.port.events.some(e=>e[0]==='abort')).toBe(true);expect(f.port.events.some(e=>e[0]==='close')).toBe(false);expect(f.pageLease.holder).toBeDefined();expect(f.clock.timers.size).toBe(0);});
 it('listener removal failure does not skip close or falsely release ownership',async()=>{const f=fixture();f.serial.removeEventListener=()=>{throw Error('listener');};await f.transport.connect();await expect(f.transport.disconnect()).rejects.toMatchObject({code:'CLEANUP_QUARANTINED'});expect(f.port.events.filter(e=>e[0]==='close')).toHaveLength(1);expect(f.serial.listeners.size).toBe(1);expect(f.pageLease.holder).toBeDefined();expect(f.clock.timers.size).toBe(0);});
 it('presentation observer exceptions cannot strand stream ownership',async()=>{const f=fixture();f.transport.subscribe(()=>{throw Error('presentation');});await f.transport.connect();await closed(f);});

 for(const state of ['closing','error'])it('reentrant disconnect from '+state+' observer creates one cleanup chain',async()=>{const f=fixture();let reentered=false,nested;if(state==='error')f.port.hooks.write=()=>Promise.reject(Error('TX'));f.transport.subscribe(()=>{if(f.transport.getSnapshot().state===state&&!reentered){reentered=true;nested=watch(f.transport.disconnect());}});await f.transport.connect();if(state==='error'){const job=watch(f.transport.exchangeFixture(request,receiver()));await flush();expect(job.error.code).toBe('WRITE_FAILED');}else await f.transport.disconnect();await flush();await closed(f);expect(reentered).toBe(true);expect(nested.done).toBe(true);expect(nested.error).toBeUndefined();expect(f.port.events.filter(e=>e[0]==='close')).toHaveLength(1);const snapshot=f.transport.getSnapshot();await f.clock.advance(10000);expect(f.transport.getSnapshot()).toBe(snapshot);expect(f.clock.timers.size).toBe(0);});

 it('delayed request scheduling cannot transmit after its deadline before timer dispatch',async()=>{const f=fixture();await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver()));f.clock.time=FIXTURE_READ_DEADLINE_MS;await flush();expect(job.error.code).toBe('TIMEOUT');expect(f.port.writes).toHaveLength(0);await closed(f);});
 it('a rejected competing origin lock request cannot release the first owner',async()=>{const first=fixture();await first.transport.connect();for(let i=0;i<2;++i){const other=fixture();other.env.locks=first.locks;await expect(other.transport.connect()).rejects.toMatchObject({code:'BUSY'});await other.transport.disconnect();expect(other.serial.events).toHaveLength(0);expect(first.locks.holder).toBeDefined();}expect(first.locks.calls).toHaveLength(3);await closed(first);});
 for(const stage of ['lock','getPorts'])it('owns explicit granted selection across '+stage+' await',async()=>{const f=fixture(),gate=deferred(),other=new Port(),choice={grantedIndex:0};f.serial.ports=[f.port,other];if(stage==='lock')f.locks.delay=gate;else f.serial.getPorts=async()=>{f.serial.events.push(['getPorts']);await gate.promise;return f.serial.ports;};const connecting=f.transport.connect(choice);await flush();choice.grantedIndex=1;gate.resolve();await connecting;expect(f.port.opened).toBe(true);expect(other.opened).toBe(false);await closed(f);});

 it('late open cannot clear a cleanup timer that reused its inactive stage handle',async()=>{const f=fixture(),opening=deferred(),closing=deferred();f.clock.setTimeout=(callback,ms)=>{let id=1;while(f.clock.timers.has(id))++id;f.clock.timers.set(id,{at:f.clock.time+ms,callback});return id;};f.port.hooks.open=()=>opening.promise;f.port.hooks.close=()=>closing.promise;const connect=watch(f.transport.connect());await flush();f.transport.cancel();const disconnect=watch(f.transport.disconnect());await flush();expect(connect.error.code).toBe('CANCELLED');opening.resolve();await flush();expect(f.port.events.filter(e=>e[0]==='close')).toHaveLength(1);expect(f.clock.timers.size).toBe(1);await f.clock.advance(5000);expect(disconnect.error.code).toBe('CLEANUP_QUARANTINED');expect(f.transport.getSnapshot().state).toBe('quarantined');expect(f.pageLease.holder).toBeDefined();closing.resolve();await flush();await closed(f);});

});

describe('private exact TX capture lifecycle',()=>{
 it('does not report invocation for an expired scheduled write',async()=>{const f=fixture(),events=[];await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver(),event=>events.push(event)));f.clock.time=FIXTURE_READ_DEADLINE_MS;await flush();expect(job.error.code).toBe('TIMEOUT');expect(events).toEqual([]);expect(f.port.writes).toEqual([]);await closed(f);});
 for(const rejectWrite of [false,true])it('owns pending TX after invocation capture throws, then '+(rejectWrite?'rejects':'settles'),async()=>{const f=fixture(),gate=deferred(),events=[];f.port.hooks.write=()=>gate.promise;await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver(),event=>{events.push(event.phase);if(event.phase==='write_invoked')throw Error('capture');}));await flush();expect(job.error.code).toBe('CAPTURE_FAILED');expect(f.transport.getSnapshot().captureError.code).toBe('CAPTURE_FAILED');expect(f.pageLease.holder).toBeDefined();expect(f.port.events.some(event=>event[0]==='close')).toBe(false);if(rejectWrite)gate.reject(Error('actual TX'));else gate.resolve();await closed(f);expect(events).toEqual(['write_invoked',rejectWrite?'write_failed':'write_resolved']);expect(f.port.writes).toHaveLength(1);});
 for(const action of ['throw','cancel'])it('cannot report success after a resolved observer '+action,async()=>{const f=fixture(),gate=deferred();f.port.hooks.write=()=>gate.promise;await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver(),event=>{if(event.phase==='write_resolved'){if(action==='throw')throw Error('capture');f.transport.cancel();}}));await flush();f.port.push(response);await flush();expect(job.done).toBe(false);gate.resolve();await flush();expect(job.error.code).toBe(action==='throw'?'CAPTURE_FAILED':'CANCELLED');expect(job.value).toBeUndefined();await closed(f);});
 it('retains actual TX failure separately from failure-observer error',async()=>{const f=fixture(),gate=deferred(),events=[];f.port.hooks.write=()=>gate.promise;await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver(),event=>{events.push(event.phase);if(event.phase==='write_failed')throw Error('capture');}));await flush();gate.reject(Error('actual TX'));await flush();expect(job.error.code).toBe('WRITE_FAILED');expect(f.transport.getSnapshot().captureError.code).toBe('CAPTURE_FAILED');expect(events).toEqual(['write_invoked','write_failed']);await closed(f);});
 it('distinguishes a synchronous write-call throw from invocation',async()=>{const f=fixture(),events=[];f.port.hooks.streams=p=>{const get=p.writable.getWriter.bind(p.writable);p.writable.getWriter=()=>{const writer=get();writer.write=()=>{throw Error('call threw');};return writer;};};await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver(),event=>events.push(event.phase)));await flush();expect(job.error.code).toBe('WRITE_FAILED');expect(events).toEqual(['write_call_threw']);expect(f.port.writes).toEqual([]);await closed(f);});
 it('gives each trace event independent bytes and cannot change actual TX',async()=>{const f=fixture(),events=[];await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver(),event=>{events.push(event.bytes.slice());event.bytes.fill(255);}));await flush();f.port.push(response);await flush();expect(job.error).toBeUndefined();expect(events).toEqual([request,request]);expect(f.port.writes).toEqual([request]);await closed(f);});
 it('late trace settlement cannot open a successor before ownership is released',async()=>{const f=fixture(),gate=deferred(),events=[];f.port.hooks.write=()=>gate.promise;await f.transport.connect();const job=watch(f.transport.exchangeFixture(request,receiver(),event=>events.push(event.phase)));await flush();f.transport.cancel();await flush();await expect(f.transport.connect()).rejects.toMatchObject({code:'BUSY'});expect(job.error.code).toBe('CANCELLED');gate.resolve();await closed(f);f.port.hooks.write=undefined;await f.transport.connect();const next=watch(f.transport.exchangeFixture(request,receiver()));await flush();f.port.push(response);await flush();expect(next.error).toBeUndefined();expect(next.done).toBe(true);expect(events).toEqual(['write_invoked','write_resolved']);await closed(f);});
});
