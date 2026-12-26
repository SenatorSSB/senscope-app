/** Complete library transfer. Browser and CLI supply an exclusively held serial
 * connection and retain the intended set before calling uploadWholeSet. */
import {
  createProfileStoreListExchange, createProfileStoreStatusExchange, createRuntimeIdentityExchange,
  type DirectoryEntry, type ReadExchange, type StoreCommon,
} from '@senscope/glyph-protocol';
import {
  captureCompleteConfigContent, createRichProfileStoreReadExchange, wholeReadFrame,
} from '@senscope/glyph-protocol/complete-package';
import {reconstructObservedAbi3Profile} from './installation/reconstructObservedAbi3Profile';
import {requireSupportedButtons, setFormat, setRoutes, validateForUpload, type Abi3Set} from './abi3Set';

export type WholePort = {exchange(request: Uint8Array): Promise<Uint8Array>};
const routes = Object.entries(setRoutes);
const equal = (a: ArrayLike<number>, b: ArrayLike<number>) =>
  a.length === b.length && Array.from(a).every((v,i) => v === b[i]);
const text = new TextEncoder();
const hash = async (value: Uint8Array) => new Uint8Array(await crypto.subtle.digest('SHA-256', value.slice()));
const hex = (bytes: Uint8Array) => Array.from(bytes, b=>b.toString(16).padStart(2,'0')).join('');
function token() {
  const b = crypto.getRandomValues(new Uint8Array(8));
  return new DataView(b.buffer).getBigUint64(0,true) || 1n;
}
async function read<T>(port: WholePort, op: ReadExchange<T>) {
  const response = await port.exchange(Uint8Array.of(op.request.command,...op.request.payload));
  const result = op.accept(wholeReadFrame(response));
  op.finish();
  if (!result) throw Error('Missing reply from Glyph.');
  return result;
}
function sameState(a: StoreCommon, b: StoreCommon) {
  if (b.status !== 1 || b.recoveryFlags || a.storeIncarnation !== b.storeIncarnation ||
      a.storeGeneration !== b.storeGeneration || a.configGeneration !== b.configGeneration)
    throw Error('The saved set changed. Download from Glyph again.');
}
async function inspect(port: WholePort) {
  const id = await read(port,createRuntimeIdentityExchange(token()));
  if (!id.wholeSet)
    throw Error('Connect a Glyph running the matching Expanded beta firmware.');
  if (id.context === 'recovery') return {recovery:true, version:'recovery', ...id.wholeSet} as const;
  const before = await read(port,createProfileStoreStatusExchange(token()));
  if (!before.ready || before.storeGeneration<1n || before.storeGeneration>0xffffffffn)
    throw Error('Glyph storage is unavailable. Reconnect in Configurator mode.');
  const config = await captureCompleteConfigContent([wholeReadFrame(await port.exchange(Uint8Array.of(3)))]);
  const {facts} = config;
  if (before.storeIncarnation !== facts.incarnation || before.configGeneration !== BigInt(facts.crc) ||
      !facts.rows.length || facts.rows.length>30 || facts.embeddedNativeCount)
    throw Error('Glyph returned an inconsistent configuration.');
  const entries: DirectoryEntry[] = [];
  for (;;) {
    const page = await read(port,createProfileStoreListExchange(token(),entries.length));
    sameState(before,page);
    entries.push(...page.entries);
    if (!page.nextCursor) break;
    if (page.entries.length!==8 || page.nextCursor!==entries.length || entries.length>=30)
      throw Error('Invalid Glyph directory page.');
  }
  if (entries.length!==facts.rows.length || new Set(entries.map(e=>e.profileId)).size!==entries.length)
    throw Error('Glyph profile list is incomplete.');
  entries.sort((a,b)=>a.displayRank-b.displayRank);
  const {storeIncarnation,storeGeneration,configGeneration} = before;
  const directory = {storeIncarnation,storeGeneration,configGeneration,entries};
  // Slot revisions restart at one after replacement. STATUS also carries the
  // content-derived set token plus count, covering programs and labels that
  // do not appear in Config or LIST.
  const version = hex(await hash(text.encode(JSON.stringify([facts.rawSha256,directory,before.transactionTokenHighWater],
    (_,v:unknown)=>typeof v==='bigint'?v.toString():v))));
  return {recovery:false, config, directory, version, before, ...id.wholeSet} as const;
}
export async function downloadWholeSet(port: WholePort) {
  const state = await inspect(port);
  if (state.recovery) return {set:null,...state};
  const {directory, config, before, version} = state;
  const set: Abi3Set = {format:setFormat,version:1,profiles:[],defaults:{}};
  const ids = new Map<number,string>();
  for (const entry of directory.entries) {
    const record = await read(port,createRichProfileStoreReadExchange(token(),{
      incarnation:directory.storeIncarnation,generation:Number(directory.storeGeneration),
      configCrc:config.facts.crc,id:entry.profileId,revision:Number(entry.revision),
    }));
    sameState(before,record);
    const {project} = await reconstructObservedAbi3Profile(config,directory,record);
    const id = 'glyph-'+version+'-'+entry.profileId;
    ids.set(entry.profileId,id);
    set.profiles.push({...project,project_id:id});
  }
  for (const [mode,backend] of routes) {
    const choices = config.facts.backendDefaults.filter(d=>d.backend===backend);
    const row = choices[0]?.row;
    if (choices.length>1) throw Error('Duplicate startup destinations.');
    if (!row) continue;
    const id = ids.get(config.facts.rows[row-1]?.profileId ?? 0);
    if (!id) throw Error('Invalid startup destination.');
    set.defaults[mode] = id;
  }
  const after = await read(port,createProfileStoreStatusExchange(token()));
  sameState(before,after);
  if (before.transactionTokenHighWater!==after.transactionTokenHighWater)
    throw Error('Glyph changed while downloading. Download from Glyph again.');
  set.defaults=Object.fromEntries(Object.entries(set.defaults).sort());
  return {set,version,recovery:false,stickClicks:state.stickClicks,animatedKeys:state.animatedKeys} as const;
}

// Only the ordered, compiled bytes and startup slots belong on the device.
// Portable project IDs, source text and incidental old display ranks do not.
async function compileSet(input: Abi3Set) {
  const {set,bodies} = await validateForUpload(structuredClone(input));
  const defaults = routes.map(([mode])=>set.profiles.findIndex(p=>p.project_id===set.defaults[mode])+1);
  const bytes = Uint8Array.from([bodies.length,...defaults,...bodies.flatMap(b=>[b.length&255,b.length>>8,...b])]);
  const digest = await hash(bytes);
  const key = (new DataView(digest.buffer).getBigUint64(0,true) & 0x3fffffffffffffffn)+1n;
  return {set,defaults,bodies,key,digest};
}

export async function wholeSetMatches(a: Abi3Set,b: Abi3Set) {
  return equal((await compileSet(a)).digest,(await compileSet(b)).digest);
}

async function send(port: WholePort, op: number, key: bigint, index: number, payload: Uint8Array) {
  const frame = Uint8Array.of(0x47,0x53,1,op,0,0,0,0,0,0,0,0,index,...payload);
  new DataView(frame.buffer).setBigUint64(4,key,true);
  const request = Uint8Array.of(11,...frame,...await hash(frame));
  const reply = await port.exchange(request);
  if (reply.length!==15 || !equal(reply.subarray(0,14),request.subarray(0,14)))
    throw Error('Unexpected Glyph reply. Check the saved set after reconnecting.');
  if (reply[14]!==0) {
    if (op===1 && payload[0]) throw Error('Glyph cannot restart this upload. Keep your local copy. If you switched to older firmware, reinstall the version that last saved your profiles using its Update UF2.');
    if (reply[14]===4) throw Error('Glyph changed. Download the saved set before trying again.');
    if (reply[14]===5) throw Error('Glyph has insufficient space for this set.');
    throw Error('Glyph refused upload step '+op+' (status '+reply[14]+'). Reconnect and check the saved set.');
  }
}

export async function uploadWholeSet(port: WholePort, set: Abi3Set, version: string,
  progress?: (done:number,total:number)=>void) {
  const planned = await compileSet(set);
  const state = await inspect(port);
  if (version!==state.version) throw Error('Glyph changed. Download the saved set before uploading.');
  requireSupportedButtons(planned.set,state.stickClicks);
  const start = new Uint8Array(17);
  if (state.recovery) start[0]=1;
  else {
    const view=new DataView(start.buffer);
    view.setUint32(1,state.directory.storeIncarnation,true);
    view.setUint32(5,Number(state.directory.storeGeneration),true);
    view.setUint32(9,state.config.facts.crc,true);
  }
  start.set(planned.defaults,13);
  const {key,bodies} = planned;
  progress?.(0,bodies.length);
  await send(port,1,key,bodies.length,start);
  for (const [index,body] of bodies.entries()) {
    await send(port,2,key,index,body);
    progress?.(index+1,bodies.length);
  }
  await send(port,3,key,bodies.length,new Uint8Array());
  const saved=await downloadWholeSet(port);
  if (!saved.set || !equal(planned.digest,(await compileSet(saved.set)).digest))
    throw Error('Glyph readback differs from the intended set. Keep the local copy.');
  return saved;
}
