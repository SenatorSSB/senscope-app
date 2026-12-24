import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import type {BrowserContext} from '@playwright/test';
export type FakeOptions={scenario?:string;mode?:string;variant?:string;operation?:string;vector?:string};
/** Browser tests replay pinned synthetic ABI3 replies. No product codecs,
 * global product fake mode, device operator, or real Serial API is used. */
export async function installGlyphFake(context:BrowserContext,options:FakeOptions={}){
 const raw=await readFile('packages/glyph-device/test-fixtures/read-client.json');
 if(createHash('sha256').update(raw).digest('hex')!=='33883cd0cd05adea18b6fc54fb09296e6773d5839611ace75a60c84f51f64037')throw Error('G4 synthetic oracle drift');
 const data=JSON.parse(raw.toString());
 data.a1=JSON.parse(await readFile('packages/glyph-protocol/test-fixtures/wire.json','utf8'));
 await context.addInitScript(({data,options})=>{
  const rows:{kind:string;[key:string]:unknown}[]=[],tokens=new Set<string>(),listeners=new Set<(event:{port:unknown})=>void>();let reader:ReadableStreamDefaultController<Uint8Array>|undefined;let opened=false;let writes=0;const controls:Record<string,()=>void>={},positions=new Map<string,number>();
  const bytes=(hex:string)=>Uint8Array.from(hex.match(/../g)?.map(v=>parseInt(v,16))??[]);
  const hex=(raw:Uint8Array)=>Array.from(raw,v=>v.toString(16).padStart(2,'0')).join('');
  function decode(raw:Uint8Array):Uint8Array {if(raw.at(-1)!==0)throw Error('Fake expected one delimited TX');const out:number[]=[];let at=0;while(at<raw.length-1){const code=raw[at++]!;if(!code||at+code-1>raw.length-1)throw Error('Fake malformed TX COBS');for(let i=1;i<code;++i){const v=raw[at++]!;if(!v)throw Error('Fake embedded zero');out.push(v);}if(code!==255&&at<raw.length-1)out.push(0);}return Uint8Array.from(out);}
  function encode(raw:Uint8Array):Uint8Array {const out=[0];let code=1,index=0;for(const value of raw){if(value===0){out[index]=code;index=out.length;out.push(0);code=1;}else{out.push(value);if(++code===255){out[index]=code;index=out.length;out.push(0);code=1;}}}out[index]=code;out.push(0);return Uint8Array.from(out);}
  function variable(value:bigint):number[]{const out:number[]=[];do{const n=Number(value&127n);value>>=7n;out.push(value?n|128:n);}while(value);return out;}
  function fields(raw:Uint8Array){let at=0;const result:{number:number;wire:number;value:bigint;start:number;end:number}[]=[];const read=()=>{let value=0n,shift=0n;for(let i=0;i<10;++i){if(at>=raw.length)throw Error('Fake truncated protobuf');const b=raw[at++]!;if(i===9&&b>1)throw Error('Fake uint64 overflow');value|=BigInt(b&127)<<shift;if(b<128)return value;shift+=7n;}throw Error('Fake varint overflow');};while(at<raw.length){const start=at,key=read(),number=Number(key>>3n),wire=Number(key&7n);let value=0n;if(wire===0)value=read();else if(wire===2){const n=read();at+=Number(n);if(at>raw.length)throw Error('Fake length overflow');}else throw Error('Fake unexpected wire');result.push({number,wire,value,start,end:at});}return result;}
  function firstToken(raw:Uint8Array){let at=0;const read=()=>{let n=0n,shift=0n;for(let i=0;i<10;++i){if(at>=raw.length)throw Error('Fake truncated prefix');const b=raw[at++]!;n|=BigInt(b&127)<<shift;if(b<128)return n;shift+=7n;}throw Error('Fake prefix overflow');};while(at<raw.length){const start=at,key=read(),number=Number(key>>3n),wire=Number(key&7n);if(wire===0){const value=read();if(number===2)return {start,end:at,value};}else if(wire===2){const size=read();at+=Number(size);}else throw Error('Fake prefix wire');}throw Error('Fake missing token');}
  // Stop at the first token: intentionally malformed/duplicate tail stays exact.
  function withToken(raw:Uint8Array,token:bigint):Uint8Array {const f=firstToken(raw);return Uint8Array.from([...raw.slice(0,f.start),16,...variable(token),...raw.slice(f.end)]);}
  const mismatch=(token:bigint)=>{const changed=token^1n;return changed===0n?2n:changed;};
  const hold=(kind:string)=>new Promise<void>(resolve=>{controls[kind]=resolve;});
  const model=data.sessions[options.scenario??'count-1'];if(!model)throw Error('Fake unknown model');
  const port={readable:null as ReadableStream<Uint8Array>|null,writable:null as WritableStream<Uint8Array>|null,getInfo:()=>({usbVendorId:0x2e8a,usbProductId:0x1092}),async open(settings:unknown){rows.push({kind:'open',settings});if(options.mode==='open-failure')throw Error('SYNTHETIC open failed');if(options.mode==='open-pending')await hold('open');if(opened)throw Error('Fake duplicate open');opened=true;
   port.readable=new ReadableStream({start(controller){reader=controller;},cancel(){rows.push({kind:'cancel-reader'});if(options.mode==='stuck-cancel')return hold('cancel');}});
   port.writable=new WritableStream({write(frame:Uint8Array){++writes;rows.push({kind:'rawWrite',frame:hex(frame)});const decoded=decode(frame),command=decoded[0]!,payload=decoded.slice(1);let operation:string,token:bigint,cursor=0,profileId=0;
    if(command===10){if(payload.length!==16||hex(payload.slice(0,8))!=='a547524901011000')throw Error('Forbidden or malformed identity TX');token=new DataView(payload.buffer,payload.byteOffset).getBigUint64(8,true);operation='identity';}
    else if(command===9){const f=fields(payload),get=(n:number)=>f.find(x=>x.number===n)?.value??0n;if(get(1)!==2n||f.some(x=>![1,2,3,5,7,8].includes(x.number))||f.some((x,i)=>f.findIndex(y=>y.number===x.number)!==i))throw Error('Forbidden ProfileStore envelope');token=get(2);const op=get(3);if(op<1n||op>3n)throw Error('Forbidden mutation operation');operation=op===1n?'status':op===2n?'list':'read';cursor=Number(get(7));profileId=Number(get(5));if(operation==='list'&&get(8)!==8n)throw Error('Unbounded page request');}
    else throw Error('Forbidden device command '+command);
    if(token===0n||token>((1n<<64n)-1n)||tokens.has(token.toString()))throw Error('Fake token reuse');tokens.add(token.toString());if(command===9){const field=firstToken(payload);if(hex(payload.slice(field.start,field.end))!==hex(Uint8Array.from([16,...variable(token)])))throw Error('Fake noncanonical outgoing token');}
    const key=operation+':'+cursor+':'+profileId,matching=model.steps.filter((step:{operation:string;cursor:number;profile_id:number})=>step.operation===operation&&(operation!=='list'||step.cursor===cursor)&&(operation!=='read'||step.profile_id===profileId)),position=positions.get(key)??0,step=matching[Math.min(position,matching.length-1)];positions.set(key,position+1);if(!step)throw Error('Fake unmodeled request');
    const expected=decode(bytes(step.request_hex));let normalized:Uint8Array;if(command===10){normalized=payload.slice();new DataView(normalized.buffer).setBigUint64(8,BigInt(step.token),true);}else normalized=withToken(payload,BigInt(step.token));if(hex(normalized)!==hex(expected.slice(1)))throw Error('TX differs from pinned request fixture');
    rows.push({kind:'tx',command,operation,token:token.toString(),cursor,profileId,frame:hex(frame)});
    const activeMode=!options.operation||options.operation===operation?options.mode:undefined;
    const selected=options.variant?data.variants[options.variant]:undefined;
    const variant=selected?.step.operation===operation&&(operation!=='list'||selected.step.cursor===cursor)?selected:undefined;
    const selectedVector=options.vector?data.a1.messages.find((message:{id:string})=>message.id===options.vector):undefined;
    const vector=selectedVector?.operation===operation&&(operation!=='list'||(selectedVector.cursor??0)===cursor)?selectedVector:undefined;
    let responsePayload=bytes(vector?.payload_hex??variant?.step.payload_hex??step.payload_hex);
    const expectedToken=BigInt(vector?.token??variant?.step.token??step.token);
    const oldToken=command===10?new DataView(responsePayload.buffer,responsePayload.byteOffset).getBigUint64(8,true):firstToken(responsePayload).value;
    const replyToken=activeMode==='wrong-token'||oldToken!==expectedToken?mismatch(token):token;
    if(command===10){responsePayload=responsePayload.slice();if(responsePayload.length===72 && !responsePayload.slice(18).some(Boolean))responsePayload.set([2,3,5,1,1,0],18);new DataView(responsePayload.buffer).setBigUint64(8,replyToken,true);}else responsePayload=withToken(responsePayload,replyToken);
    if(activeMode==='uint64-overflow'&&operation==='status')responsePayload=Uint8Array.from([...responsePayload,48,...new Uint8Array(9).fill(255),2]);
    if(activeMode==='cursor-cycle'&&operation==='list'&&cursor>0)responsePayload=Uint8Array.from([...responsePayload,56,...variable(BigInt(cursor))]);
    if(activeMode==='malformed-status'&&operation==='status')responsePayload=Uint8Array.from([...responsePayload,8,2]);
    if(activeMode==='malformed-profile'&&operation==='read')responsePayload=responsePayload.slice(0,-1);
    const sourceCommand=vector?.command??(variant?decode(bytes(variant.step.response_hex))[0]:command);
    const replyCommand=activeMode==='wrong-command'?command===10?9:10:sourceCommand;
    let reply=activeMode==='command-error'?encode(Uint8Array.from([5,...new TextEncoder().encode('SYNTHETIC uncorrelated error')])):encode(Uint8Array.from([replyCommand,...responsePayload]));
    if(activeMode==='malformed')reply=Uint8Array.of(3,1,0);
    if(activeMode==='empty-frame')reply=Uint8Array.of(1,0);
    if(activeMode==='overflow')reply=Uint8Array.from([...new Uint8Array(8259).fill(1),0]);
    if(activeMode==='partial'||activeMode==='partial-eof')reply=reply.slice(0,5);
    if(activeMode==='extra-complete')reply=Uint8Array.from([...reply,...reply]);
    if(activeMode==='partial-extra')reply=Uint8Array.from([...reply,...reply.slice(0,3)]);
    if(activeMode==='empty-delimiters')reply=Uint8Array.from([0,0,...reply,0,0]);
    if(activeMode==='no-response')return;
    if(activeMode==='disconnect-active'){for(const listener of listeners)listener({port});return;}
    rows.push({kind:'rx',operation,token:token.toString(),frame:hex(reply)});
    if(activeMode==='fragmented'){for(const byte of reply)reader!.enqueue(Uint8Array.of(byte));}else if(activeMode==='split-delimiter'){reader!.enqueue(reply.slice(0,-1));reader!.enqueue(reply.slice(-1));}else reader!.enqueue(reply);
    if(activeMode==='partial-eof')reader!.close();
    if(activeMode==='pending-write')return hold('write');
   },abort(){rows.push({kind:'abort-writer'});if(options.mode==='stuck-abort')return hold('abort');}});
  },async setSignals(signals:unknown){rows.push({kind:'signals',signals});if(options.mode==='signals-failure')throw Error('SYNTHETIC signals failed');},async close(){rows.push({kind:'close-call'});if(options.mode==='stuck-close')await hold('close');if(port.readable?.locked||port.writable?.locked)throw Error('Fake locked close');rows.push({kind:'close'});opened=false;port.readable=null;port.writable=null;}};
  const serial={async getPorts(){rows.push({kind:'granted'});return [port];},async requestPort(settings:unknown){rows.push({kind:'chooser',settings});if(options.mode==='chooser-cancel')throw new DOMException('SYNTHETIC cancelled','NotFoundError');if(options.mode==='permission-denied')throw new DOMException('SYNTHETIC denied','NotAllowedError');return port;},addEventListener(_:string,listener:(event:{port:unknown})=>void){listeners.add(listener);},removeEventListener(_:string,listener:(event:{port:unknown})=>void){listeners.delete(listener);}};
  if(options.mode==='max-token'){let next=(1n<<64n)-1n;const original=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=((array:Uint32Array)=>{if(array instanceof Uint32Array&&array.length===2){array[0]=Number(next>>32n);array[1]=Number(next&0xffffffffn);--next;return array;}return original(array);}) as typeof crypto.getRandomValues;}
  if(options.mode==='insecure')Object.defineProperty(window,'isSecureContext',{configurable:true,value:false});
  if(options.mode==='policy-blocked')Object.defineProperty(document,'permissionsPolicy',{configurable:true,value:{allowsFeature:()=>false}});
  if(options.mode==='no-locks')Object.defineProperty(navigator,'locks',{configurable:true,value:undefined});
  Object.defineProperty(navigator,'serial',{configurable:true,value:options.mode==='unsupported'?undefined:serial});
  Object.defineProperty(window,'__g4Fake',{value:{rows,unplug:()=>{for(const listener of listeners)listener({port});},release:(kind:string)=>{controls[kind]?.();},configure:(patch:typeof options)=>Object.assign(options,patch),push:(value:string)=>{const chunk=bytes(value);rows.push({kind:'rx-idle',frame:value});reader!.enqueue(chunk);},snapshot:()=>({opened,writes,listeners:listeners.size,readLocked:port.readable?.locked??false,writeLocked:port.writable?.locked??false})}});
 },{data,options});
}
