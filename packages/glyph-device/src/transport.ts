import {PackageStatusFrameTimeoutError} from '@senscope/glyph-protocol/complete-package';
import {READ_RESPONSE_DEADLINES,FIXTURE_READ_DEADLINE_MS,type ReadResponseOperation} from './response-deadline.js';
/** Private Web Serial byte ownership. The package entry exports none of this seam. */
export type TransportCode='UNSUPPORTED'|'INSECURE'|'POLICY_BLOCKED'|'LOCK_UNAVAILABLE'|'LOCK_LOST'|'BUSY'|'CHOOSER_CANCELLED'|'PERMISSION_DENIED'|'OPEN_FAILED'|'SIGNALS_FAILED'|'STREAM_FAILED'|'READ_FAILED'|'WRITE_FAILED'|'DISCONNECTED'|'CANCELLED'|'TIMEOUT'|'PROTOCOL_FAILED'|'UNCORRELATED_ERROR'|'CLEANUP_QUARANTINED'|'CAPTURE_FAILED';
export class TransportError extends Error {
 constructor(readonly code:TransportCode,message:string,readonly detail:unknown=undefined){super(message);this.name='TransportError';}
}
export interface PortLike {
 readonly readable:ReadableStream<Uint8Array>|null;readonly writable:WritableStream<Uint8Array>|null;
 getInfo():{usbVendorId?:number;usbProductId?:number};
 open(options:{baudRate:number;bufferSize:number;dataBits:8;stopBits:1;parity:'none';flowControl:'none'}):Promise<void>;
 setSignals(signals:{dataTerminalReady:true;requestToSend:false}):Promise<void>;
 close():Promise<void>;
}
export interface DisconnectEventLike {readonly target?:unknown;readonly port?:PortLike;}
export interface SerialLike {
 getPorts():Promise<PortLike[]>;
 requestPort(options:{filters:{usbVendorId:number;usbProductId:number}[]}):Promise<PortLike>;
 addEventListener(type:'disconnect',listener:(event:DisconnectEventLike)=>void):void;
 removeEventListener(type:'disconnect',listener:(event:DisconnectEventLike)=>void):void;
}
export interface LockManagerLike {request(name:string,options:{mode:'exclusive';ifAvailable:true},callback:(lock:object|null)=>Promise<void>):Promise<void>;}
export interface TransportClock {now():number;setTimeout(callback:()=>void,ms:number):unknown;clearTimeout(handle:unknown):void;}
export interface PageLease {holder:object|undefined;}
export interface TransportEnvironment {secure:boolean;policyAllowed:boolean;serial:SerialLike|undefined;locks:LockManagerLike|undefined;clock:TransportClock;pageLease:PageLease;}
export type ExchangeTraceEvent=Readonly<{phase:'write_invoked'|'write_resolved'|'write_failed'|'write_call_threw';bytes:Uint8Array}>;
export type ExchangeTrace=(event:ExchangeTraceEvent)=>void;
/** Private opaque evidence association; never a device command. */
export type RawRxEvent=Readonly<{epoch:number;pending:boolean;cancelled:boolean;captureId:object|undefined;bytes:Uint8Array}>;
export type PortChoice='choose'|Readonly<{grantedIndex:number}>;
export type ChunkResult<T>=Readonly<{complete:false}>|Readonly<{complete:true;value:T}>;
export type TransportSnapshot=Readonly<{state:'idle'|'opening'|'connected'|'closing'|'disconnected'|'error'|'quarantined';epoch:number;error:TransportError|undefined;cleanupError:TransportError|undefined;captureError:TransportError|undefined;ownershipReleased:boolean}>;
const GLYPH_USB_VENDOR_ID = 0x2e8a;
const GLYPH_SERIAL_PRODUCT_IDS = [0x1092, 0x000a] as const;
const pageLease:PageLease={holder:undefined};
export const ORIGIN_LOCK_NAME='senscope-glyph-read-only-session';
export const CLEANUP_DIAGNOSTIC_MS=5000;
const systemClock:TransportClock={now:()=>performance.now(),setTimeout:(callback,ms)=>globalThis.setTimeout(callback,ms),clearTimeout:handle=>globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>)};
/** Lazy: constructing/importing a session never reads a device getter. */
export function browserEnvironment():TransportEnvironment {
 const secure=globalThis.isSecureContext!==false;
 if(!secure)return {secure,policyAllowed:true,serial:undefined,locks:undefined,clock:systemClock,pageLease};
 const doc=globalThis.document as unknown as {permissionsPolicy?:{allowsFeature(name:string):boolean};featurePolicy?:{allowsFeature(name:string):boolean}}|undefined;
 const policy=doc?.permissionsPolicy??doc?.featurePolicy;const policyAllowed=!policy||policy.allowsFeature('serial');
 if(!policyAllowed)return {secure,policyAllowed,serial:undefined,locks:undefined,clock:systemClock,pageLease};
 const nav=globalThis.navigator as unknown as {serial?:SerialLike;locks?:LockManagerLike}|undefined;
 return {secure,policyAllowed,serial:nav?.serial,locks:nav?.locks,clock:systemClock,pageLease};
}
class Deferred<T> {
 readonly promise:Promise<T>;settled=false;private accept!:(value:T)=>void;private refuse!:(error:unknown)=>void;
 constructor(){this.promise=new Promise<T>((resolve,reject)=>{this.accept=resolve;this.refuse=reject;});void this.promise.catch(()=>{});}
 resolve(value:T):void{if(!this.settled){this.settled=true;this.accept(value);}}
 reject(error:unknown):void{if(!this.settled){this.settled=true;this.refuse(error);}}
}
type OwnershipEnvironment=Pick<TransportEnvironment,'secure'|'locks'|'pageLease'>;
class OriginOwnership {
 readonly ready=new Deferred<void>();readonly hold=new Deferred<void>();
 onLost:(()=>void)|undefined;task:Promise<void>|undefined;held=false;closing=false;released=false;lost=false;private admissionsClosed=false;private releaseTask:Promise<void>|undefined;
 constructor(readonly epoch:number,readonly env:OwnershipEnvironment){
  if(!env.secure)throw error('INSECURE','A secure browser context is required.');
  if(!env.locks)throw error('LOCK_UNAVAILABLE','Browser session locking is unavailable.');
  if(env.pageLease.holder)throw error('BUSY','Another page-level device session owns the connection.');
  env.pageLease.holder=this;
 }
 start():void{if(this.task||this.closing)return;const env=this.env;
  try{this.task=env.locks!.request(ORIGIN_LOCK_NAME,{mode:'exclusive',ifAvailable:true},async lock=>{
   if(!lock){this.ready.reject(error('BUSY','Another browser context owns the Glyph session.'));return;}
   this.held=true;this.ready.resolve();await this.hold.promise;
  });}catch(cause){this.ready.reject(error('LOCK_UNAVAILABLE','Origin lock acquisition failed.',cause));}
  void this.task?.then(()=>{if(this.held&&!this.closing){this.lost=true;this.onLost?.();}},cause=>{this.lost=true;if(this.held)this.onLost?.();this.ready.reject(error('LOCK_UNAVAILABLE','Origin lock acquisition failed.',cause));});
 }
 assertCurrent():void{if(this.admissionsClosed||this.closing||this.released||this.lost||!this.held)throw error('LOCK_LOST','Custody origin ownership is unavailable.');}
 closeAdmissions():void{this.admissionsClosed=true;}
 release():Promise<void>{if(this.releaseTask)return this.releaseTask;this.closing=true;
  this.releaseTask=(async()=>{if(!this.task)this.ready.reject(error('CANCELLED','Ownership was cancelled before acquisition.'));await this.ready.promise.catch(()=>{});this.hold.resolve();await this.task?.catch(()=>{});if(this.env.pageLease.holder===this)this.env.pageLease.holder=undefined;this.released=true;})();return this.releaseTask;
 }
}
type Pending={receive:(chunk:Uint8Array)=>ChunkResult<unknown>;result:Deferred<unknown>;deadline:number;timer:unknown;txDone:boolean;rx:ChunkResult<unknown>};
type Attempt={privateConfigCaptureId?:object;idleAtCleanup?:boolean;ownership:OriginOwnership;epoch:number;env:TransportEnvironment;cancelled:boolean;closed:boolean;opened:boolean;port:PortLike|undefined;reader:ReadableStreamDefaultReader<Uint8Array>|undefined;writer:WritableStreamDefaultWriter<Uint8Array>|undefined;readable:ReadableStream<Uint8Array>|undefined;writable:WritableStream<Uint8Array>|undefined;readerReleased:boolean;writerReleased:boolean;readTask:Promise<void>|undefined;writes:Set<Promise<void>>;interruptions:Promise<unknown>[];listener:((event:DisconnectEventLike)=>void)|undefined;establishTask:Promise<void>;connect:Deferred<void>;cleanupStarted:boolean;cleanupTask:Promise<void>|undefined;cleanupResult:Deferred<void>;cleanupTimer:unknown;stageTimers:Set<unknown>;pending:Pending|undefined;error:TransportError|undefined;cleanupError:TransportError|undefined;captureError:TransportError|undefined;captureId:object|undefined;};
type OpenPortChoice = PortChoice | Readonly<{selectedPort: PortLike}>;
const error=(code:TransportCode,message:string,detail?:unknown)=>new TransportError(code,message,detail);
const requestTimeout=(pending:Pending,before=false)=>error('TIMEOUT',before?'Read-only request timed out before transmission.':'Read-only request timed out.');
function call(operation:()=>unknown):Promise<unknown>{let task:Promise<unknown>;try{task=Promise.resolve(operation());}catch(cause){task=Promise.reject(cause);}void task.catch(()=>{});return task;}
/** Internal-only generic exchange. A3 supplies finite typed protocol receivers. */
export class ByteTransport {
 private ownershipSequence=0;
 private current:Attempt|undefined;private epoch=0;private state:TransportSnapshot=Object.freeze({state:'idle',epoch:0,error:undefined,cleanupError:undefined,captureError:undefined,ownershipReleased:true});private listeners=new Set<()=>void>();
 readonly #synthetic:boolean;
 constructor(private readonly environment:()=>TransportEnvironment=browserEnvironment,private readonly idleChunk:(chunk:Uint8Array)=>void=()=>{throw error('PROTOCOL_FAILED','Unexpected bytes while no request is active.');},private readonly rawRx:(event:RawRxEvent)=>void=()=>{}){this.#synthetic=environment!==browserEnvironment;}
 readonly getSnapshot=()=>this.state;
 readonly subscribe=(listener:()=>void)=>{this.listeners.add(listener);return()=>{this.listeners.delete(listener);};};
 private publish(a:Attempt,state:TransportSnapshot['state']):void {if(this.current!==a)return;this.state=Object.freeze({state,epoch:a.epoch,error:a.error,cleanupError:a.cleanupError,captureError:a.captureError,ownershipReleased:a.closed});for(const listener of this.listeners){try{listener();}catch{/* Presentation observers cannot interrupt resource ownership. */}}}
 private assertActive(a:Attempt):void {if(this.current!==a||a.cancelled)throw error('CANCELLED','Connection attempt was cancelled.');a.ownership.assertCurrent();}
 async connect(choice:PortChoice='choose'):Promise<void> {
  const selection:PortChoice=choice==='choose'?'choose':Object.freeze({grantedIndex:choice.grantedIndex});
  if(selection!=='choose'&&(!Number.isSafeInteger(selection.grantedIndex)||selection.grantedIndex<0))throw error('PERMISSION_DENIED','Granted port selection is invalid.');
  return this.openPort(selection);
 }
 /** A new owned attempt on the exact browser port from a cleanly settled attempt. */
 async reconnectSelected(): Promise<void> {
  const prior = this.current;
  if (!prior?.idleAtCleanup || !prior.port || !prior.closed || !prior.cleanupResult.settled ||
      !prior.ownership.released || prior.ownership.lost || this.state.state !== 'disconnected' ||
      prior.error || prior.cleanupError || prior.captureError) {
   throw error('PERMISSION_DENIED','The previously selected Glyph could not be reopened safely.');
  }
  return this.openPort({selectedPort: prior.port});
 }
 private async openPort(selection: OpenPortChoice):Promise<void> {
  if(this.current&&!this.current.closed)throw error('BUSY','A connection or its cleanup is already active.');
  let env:TransportEnvironment;try{env=this.environment();}catch(cause){throw error('POLICY_BLOCKED','Device support could not be inspected.',cause);}
  if(!env.secure)throw error('INSECURE','A secure browser context is required.');
  if(!env.policyAllowed)throw error('POLICY_BLOCKED','Browser permissions policy blocks Serial.');
  if(!env.serial)throw error('UNSUPPORTED','Web Serial is unavailable in this browser.');
  if(!env.locks)throw error('LOCK_UNAVAILABLE','Browser session locking is unavailable.');
  if(env.pageLease.holder)throw error('BUSY','Another page-level device session owns the connection.');
  const ownership=new OriginOwnership(++this.ownershipSequence,env);
  const a:Attempt={ownership,epoch:++this.epoch,env,cancelled:false,closed:false,opened:false,port:undefined,reader:undefined,writer:undefined,readable:undefined,writable:undefined,readerReleased:true,writerReleased:true,readTask:undefined,writes:new Set(),interruptions:[],listener:undefined,establishTask:Promise.resolve(),connect:new Deferred(),cleanupStarted:false,cleanupTask:undefined,cleanupResult:new Deferred(),cleanupTimer:undefined,stageTimers:new Set(),pending:undefined,error:undefined,cleanupError:undefined,captureError:undefined,captureId:undefined};
  ownership.onLost=()=>{if(this.current===a&&!a.cancelled)this.fail(a,error('LOCK_LOST','The browser session lock was lost.'));};this.current=a;
  // Assign the owned task before notifying observers; a synchronous cancel from
  // an opening-state listener must fence acquisition rather than outrun it.
  a.establishTask=Promise.resolve().then(()=>{if(this.current!==a||a.cancelled)throw error('CANCELLED','Connection attempt was cancelled.');return this.establish(a,selection);});
  // These observers never await cleanup: cleanup itself owns establishment.
  void a.establishTask.then(()=>{if(!a.cancelled)a.connect.resolve();},cause=>{const failure=cause instanceof TransportError?cause:error('OPEN_FAILED','Could not establish the serial session.',cause);this.fail(a,failure);});
  this.publish(a,'opening');return a.connect.promise;
 }
 private async stage(a:Attempt,operation:()=>Promise<void>,code:'OPEN_FAILED'|'SIGNALS_FAILED'):Promise<void> {
  const timer=a.env.clock.setTimeout(()=>{a.stageTimers.delete(timer);if(!a.cancelled)this.fail(a,error('CLEANUP_QUARANTINED','Browser '+(code==='OPEN_FAILED'?'open':'signal setup')+' did not settle within its diagnostic deadline.'));},CLEANUP_DIAGNOSTIC_MS);a.stageTimers.add(timer);
  try{await operation();}catch(cause){throw error(code,code==='OPEN_FAILED'?'Serial port could not be opened.':'Serial control signals could not be established.',cause);}finally{if(a.stageTimers.delete(timer))a.env.clock.clearTimeout(timer);}
 }
 private async establish(a:Attempt,choice:OpenPortChoice):Promise<void> {
  a.ownership.start();
  await a.ownership.ready.promise;a.ownership.assertCurrent();this.assertActive(a);
  if(choice==='choose'){
   const filters=GLYPH_SERIAL_PRODUCT_IDS.map(usbProductId=>({usbVendorId:GLYPH_USB_VENDOR_ID,usbProductId}));
   try{a.port=await a.env.serial!.requestPort({filters});}catch(cause){const name=(cause as {name?:string})?.name;throw error(name==='NotFoundError'?'CHOOSER_CANCELLED':name==='SecurityError'||name==='NotAllowedError'?'PERMISSION_DENIED':'OPEN_FAILED',name==='NotFoundError'?'Device chooser was cancelled.':'Device permission was not granted.',cause);}
  }else{
   let ports:PortLike[];
   try{ports=await a.env.serial!.getPorts();}catch(cause){throw error('PERMISSION_DENIED','Granted ports could not be inspected.',cause);}
   this.assertActive(a);
   a.port='selectedPort' in choice?ports.find(port=>port===choice.selectedPort):ports[choice.grantedIndex];
   if(!a.port)throw error('PERMISSION_DENIED','The explicitly selected granted port is unavailable.');
  }
  this.assertActive(a);
  const {usbVendorId,usbProductId}=a.port.getInfo();
  if(usbVendorId!==GLYPH_USB_VENDOR_ID||!GLYPH_SERIAL_PRODUCT_IDS.some(id=>id===usbProductId))
   throw error('PERMISSION_DENIED','Selected USB device does not match the Glyph filter.');
  a.listener=event=>{if(event.target===a.port||event.port===a.port)this.fail(a,error('DISCONNECTED','The owned serial device disconnected.'));};a.env.serial!.addEventListener('disconnect',a.listener);
  // Buffer a complete bounded reply even when the reader is descheduled.
  // This is stream capacity only. Per-request capture and decoder limits stand.
  await this.stage(a,async()=>{await a.port!.open({baudRate:115200,bufferSize:32*1024,dataBits:8,stopBits:1,parity:'none',flowControl:'none'});a.opened=true;},'OPEN_FAILED');this.assertActive(a);
  await this.stage(a,()=>a.port!.setSignals({dataTerminalReady:true,requestToSend:false}),'SIGNALS_FAILED');this.assertActive(a);
  a.readable=a.port.readable??undefined;a.writable=a.port.writable??undefined;if(!a.readable||!a.writable)throw error('STREAM_FAILED','Opened serial port has no readable/writable streams.');
  try{a.reader=a.readable.getReader();a.readerReleased=false;a.writer=a.writable.getWriter();a.writerReleased=false;}catch(cause){throw error('STREAM_FAILED','Serial stream locks could not be acquired.',cause);}
  a.readTask=this.read(a);void a.readTask.catch(()=>{});this.publish(a,'connected');
 }
 private async read(a:Attempt):Promise<void> {
  try{while(!a.cancelled){const chunk=await a.reader!.read();
   let bytes:Uint8Array|undefined;
   {bytes=chunk.value?.length?chunk.value.slice():undefined;
    if(bytes){try{this.rawRx(Object.freeze({epoch:a.epoch,pending:Boolean(a.pending),cancelled:a.cancelled,captureId:a.privateConfigCaptureId??a.captureId,bytes:bytes.slice()}));}catch(cause){a.captureError=error('CAPTURE_FAILED','Raw receive capture failed.',cause);if(!a.cancelled)this.fail(a,a.pending&&a.env.clock.now()>=a.pending.deadline?requestTimeout(a.pending):a.captureError);else this.publish(a,this.state.state);}}}
   if(a.cancelled)return;if(chunk.done){this.fail(a,error('DISCONNECTED','Serial stream ended.'));return;}if(!bytes?.length)continue;const pending=a.pending;
   if(!pending){try{if(a.privateConfigCaptureId)throw error('PROTOCOL_FAILED','Unexpected bytes while no request is active.');this.idleChunk(bytes);}catch(cause){this.fail(a,cause instanceof TransportError?cause:error('PROTOCOL_FAILED','Unexpected idle serial bytes.',cause));}continue;}
   const gateAtMs=a.env.clock.now();if(gateAtMs>=pending.deadline){this.fail(a,requestTimeout(pending));continue;}
   let received:ChunkResult<unknown>;
   try{received=pending.receive(bytes);}catch(cause){
    this.fail(a,cause instanceof TransportError?cause:
      cause instanceof PackageStatusFrameTimeoutError?error(cause.code,cause.message,cause):
      error('PROTOCOL_FAILED','Serial response was rejected.',cause));continue;
   }
   if(received.complete)pending.rx=received;this.complete(a,pending);
  }}catch(cause){if(!a.cancelled)this.fail(a,error('READ_FAILED','Serial receive failed.',cause));}
 }
 /** Synthetic raw stream tests use their original finite bound. */
 async exchangeFixture<T>(input:Uint8Array,receive:(chunk:Uint8Array)=>ChunkResult<T>,trace?:ExchangeTrace,captureId?:object):Promise<T> {
  if(!this.#synthetic)throw error('PROTOCOL_FAILED','Raw fixture exchanges require synthetic transport.');
  return this.exchangeOwned(input,receive,'fixture-read',trace,captureId);
 }
 async exchangeRead<T>(operation:ReadResponseOperation,input:Uint8Array,receive:(chunk:Uint8Array)=>ChunkResult<T>,trace?:ExchangeTrace,captureId?:object):Promise<T> {
  if(!Object.hasOwn(READ_RESPONSE_DEADLINES,operation))throw error('PROTOCOL_FAILED','Finite read operation required.');
  return this.exchangeOwned(input,receive,operation,trace,captureId);
 }
 async exchangeInstalledProfileConfig<T>(receive:(chunk:Uint8Array)=>ChunkResult<T>,captureId:object):Promise<T> {
  return this.exchangeOwned(Uint8Array.of(2,3,0),receive,'installed-profile-config',undefined,captureId);
 }
 private async exchangeOwned<T>(input:Uint8Array,receive:(chunk:Uint8Array)=>ChunkResult<T>,operation:ReadResponseOperation|'fixture-read'|'installed-profile-config',
  trace?:ExchangeTrace,captureId?:object):Promise<T> {
  const a=this.current;if(!a||a.closed||a.cancelled||this.state.state!=='connected'||!a.writer)throw error('DISCONNECTED','No verified transport connection is open.');
  if(a.pending)throw error('BUSY','Another request owns the serial session.');
  const installedConfig=operation==='installed-profile-config';
  const bytes=input.slice();
  const duration=installedConfig?READ_RESPONSE_DEADLINES.config:
   operation==='fixture-read'?FIXTURE_READ_DEADLINE_MS:
   READ_RESPONSE_DEADLINES[operation];
  const startedAtMs=a.env.clock.now(),deadline=startedAtMs+duration;
  let readInvoked=false;
  const result=new Deferred<unknown>();const pending:Pending={receive:installedConfig?chunk=>{
   if(!readInvoked)throw error('PROTOCOL_FAILED','Config response preceded the request invocation.');
   return receive(chunk);
  }:receive,result,deadline,timer:undefined,txDone:false,rx:{complete:false}};
  a.pending=pending;a.captureId=captureId;
  // Keep late Config bytes out of ordinary diagnostics until the next correlated read completes.
  if(installedConfig&&captureId)a.privateConfigCaptureId=captureId;
  pending.timer=a.env.clock.setTimeout(()=>{if(a.pending===pending)this.fail(a,requestTimeout(pending));},duration);
  // Install RX before invoking write, and own both its early and late outcomes.
  const writing=Promise.resolve().then(()=>{
   this.assertActive(a);if(a.env.clock.now()>=pending.deadline){this.fail(a,requestTimeout(pending,true));return;}
   if(installedConfig)readInvoked=true;
   let actual:Promise<void>;try{actual=a.writer!.write(bytes);}catch(cause){this.fail(a,error('WRITE_FAILED','Serial write invocation threw.',cause));this.trace(a,trace,'write_call_threw',bytes);throw cause;}
   // Own the actual promise before any observer can fail or cancel. The outer
   // tracked writing task adopts completion even if capture invalidates early.
   const completion=Promise.resolve(actual).then(()=>{this.trace(a,trace,'write_resolved',bytes);},cause=>{this.fail(a,error('WRITE_FAILED','Serial transmit failed.',cause));this.trace(a,trace,'write_failed',bytes);throw cause;});void completion.catch(()=>{});
   this.trace(a,trace,'write_invoked',bytes);return completion;
  });a.writes.add(writing);
  void writing.then(()=>{a.writes.delete(writing);if(a.pending===pending&&!a.cancelled){pending.txDone=true;this.complete(a,pending);}},cause=>{a.writes.delete(writing);if(!a.cancelled)this.fail(a,error('WRITE_FAILED','Serial transmit failed.',cause));});
  return await result.promise as T;
 }
 private trace(a:Attempt,observer:ExchangeTrace|undefined,phase:ExchangeTraceEvent['phase'],bytes:Uint8Array):void {
  if(!observer)return;try{observer(Object.freeze({phase,bytes:bytes.slice()}));}catch(cause){a.captureError=error('CAPTURE_FAILED','Read capture failed; this session cannot report success.',cause);if(!a.cancelled)this.fail(a,a.captureError);else this.publish(a,this.state.state);}
 }
 private complete(a:Attempt,pending:Pending):void {
  if(a.cancelled||a.pending!==pending)return;const completedAtMs=a.env.clock.now();if(completedAtMs>=pending.deadline){this.fail(a,requestTimeout(pending));return;}
  if(pending.txDone&&pending.rx.complete){
   a.env.clock.clearTimeout(pending.timer);
   if(a.privateConfigCaptureId!==a.captureId)delete a.privateConfigCaptureId;
   a.pending=undefined;a.captureId=undefined;pending.result.resolve(pending.rx.value);}
 }
 private fail(a:Attempt,failure:TransportError):void {if(this.current!==a||a.closed||a.cancelled)return;a.error=failure;this.beginCleanup(a);}
 cancel():void {const a=this.current;if(a&&!a.closed&&!a.cancelled){a.error=error('CANCELLED','Read-only session was cancelled.');this.beginCleanup(a);}}
 async disconnect():Promise<void> {const a=this.current;if(!a||a.closed)return;this.beginCleanup(a);return a.cleanupResult.promise;}
 private beginCleanup(a:Attempt):void {
  if(a.cleanupStarted)return;
  a.idleAtCleanup=this.state.state==='connected'&&!a.pending&&!a.writes.size;
  a.cleanupStarted=true;a.cancelled=true;a.ownership.closeAdmissions();for(const timer of a.stageTimers)a.env.clock.clearTimeout(timer);a.stageTimers.clear();
  const reason=a.error??error('CANCELLED','Serial session was disconnected.');a.connect.reject(reason);if(a.pending){
   a.env.clock.clearTimeout(a.pending.timer);a.pending.result.reject(reason);a.pending=undefined;
  }
  this.publish(a,a.error?'error':'closing');
  if(a.listener){try{a.env.serial!.removeEventListener('disconnect',a.listener);a.listener=undefined;}catch(cause){a.cleanupError=error('CLEANUP_QUARANTINED','The disconnect listener could not be released.',cause);}}
  // Each interruption/release starts independently; one rejection skips no resource.
  if(a.reader){a.interruptions.push(call(()=>a.reader!.cancel()));try{a.reader.releaseLock();a.readerReleased=true;}catch{a.readerReleased=a.readable?.locked===false;}}
  if(a.writer){a.interruptions.push(call(()=>a.writer!.abort(reason)));try{a.writer.releaseLock();a.writerReleased=true;}catch{a.writerReleased=a.writable?.locked===false;}}
  a.cleanupTimer=a.env.clock.setTimeout(()=>{a.cleanupTimer=undefined;const failure=error('CLEANUP_QUARANTINED','Serial cleanup has not been confirmed. Ownership remains held.');this.quarantine(a,failure);},CLEANUP_DIAGNOSTIC_MS);
  a.cleanupTask=this.cleanup(a);void a.cleanupTask.then(()=>{if(a.cleanupTimer!==undefined){a.env.clock.clearTimeout(a.cleanupTimer);}a.cleanupTimer=undefined;a.cleanupResult.resolve();},cause=>{if(a.cleanupTimer!==undefined){a.env.clock.clearTimeout(a.cleanupTimer);}a.cleanupTimer=undefined;const failure=cause instanceof TransportError?cause:error('CLEANUP_QUARANTINED','Serial cleanup failed. Ownership remains held.',cause);this.quarantine(a,failure);});
 }
 private quarantine(a:Attempt,failure:TransportError):void {a.cleanupError=failure;this.publish(a,'quarantined');a.cleanupResult.reject(failure);}
 private async cleanup(a:Attempt):Promise<void> {
  // Establishment/read tasks never await this task. Late open/signals must settle
  // before the single close attempt, and can never resume TX or reader setup.
  await a.establishTask.catch(()=>{});
  await Promise.allSettled([...a.interruptions,...a.writes,...(a.readTask?[a.readTask]:[])]);
  if(!a.readerReleased||!a.writerReleased)throw error('CLEANUP_QUARANTINED','Serial stream locks were not released. Ownership remains held.');
  if(a.opened){try{await a.port!.close();}catch(cause){throw error('CLEANUP_QUARANTINED','Port close was not confirmed. Ownership remains held.',cause);}}
  if(a.listener)throw a.cleanupError??error('CLEANUP_QUARANTINED','Disconnect listener remains owned.');
  await a.ownership.release();a.closed=true;this.publish(a,a.error?'error':'disconnected');
 }
}
