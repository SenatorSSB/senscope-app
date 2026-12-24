import {richGlyphWireLimits as limits} from './rich-limits.js';
import {currentGlyphFirmwareTarget} from './correspondence.js';
/** Current-source saved Config content. No session, device or invocation authority. */
import {createConfigCodec,type ConfigTree as Tree,type ConfigValue as Value} from './config-codec.js';
import {wireRules} from './wire-rules.js';
import {decodeFrame,encodeFrame} from './framing.js';
import {equalPackageBytes,immutablePackageBytes} from './complete-package-codec.js';
export class CompleteConfigError extends TypeError {
  constructor(message:string){super(message);this.name='CompleteConfigError';}
}
const fail=(message:string):never=>{throw new CompleteConfigError(message);};
function check(value:unknown,message:string):asserts value {if(!value)fail(message);}
const codec=createConfigCodec(wireRules,fail,limits.configBodyBytes);
const {item,number}=codec;
const rgbPath='5';
// Firmware reference for these constraints. Readback identity is calculated separately.
const source=Object.freeze({
  pin:currentGlyphFirmwareTarget,
  protoSha256:'a05c9aec37435c733f869bcc1f1835a2733ed72db7b61bbbd2345f8bbf1ae26d',
  optionsSha256:'e385a461e2690b263c22c5522df34b90be8198e2e4e4cc2cf2505f3d3be5af5e',
});
const sha=async(bytes:Uint8Array):Promise<string>=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes.slice().buffer)),b=>b.toString(16).padStart(2,'0')).join('');
const text=(tree:Tree,tag:number):string=>{const v=item(tree,tag);check(v===undefined||typeof v==='string','Expected text.');return v??'';};
const scalars=(tree:Tree,tag:number):readonly number[]=>Object.freeze((tree.get(tag)??[]).map(v=>{check(typeof v==='bigint','Expected scalar array.');return Number(v);}));
const message=(value:Value):Tree=>{check(value instanceof Map,'Expected message.');return value;};
const children=(tree:Tree,tag:number):Tree[]=>(tree.get(tag)??[]).map(message);
export type CompleteConfigRow=Readonly<{index:number;mode:number;name:string;plate:number;backends:readonly number[];
  profileId:number;engine:number;managedFormat:number;legacySelector:number;customSelector:number;keyboardSelector:number;rgbSlot:number;
  activationBinding:readonly number[];menuButtonIcon:readonly number[];
  remaps:readonly Readonly<{physical:number;activates:number}>[];
  socd:readonly Readonly<{first:number;second:number;policy:number}>[]}>;
export type CompleteConfigFacts=Readonly<{authority:'content-only';source:typeof source;rawSha256:string;frameSha256:string;captureId:string;
  crc:number;byteLength:number;rows:readonly CompleteConfigRow[];rgbCount:number;embeddedNativeCount:number;
  storeFormat:number;incarnation:number;rootFormat:number;managedFormat:number;managedSequence:number;
  defaultBackend:number;defaultUsbBackend:number;backendDefaults:readonly Readonly<{backend:number;row:number}>[];
  referenceReceipt:Readonly<{token:bigint;digest:readonly number[];resultId:number;generation:number;row:number}>}>;
declare const contentBrand:unique symbol;
export type CompleteConfigContent=Readonly<{facts:CompleteConfigFacts;[contentBrand]:true}>;
type Stored=Readonly<{raw:Uint8Array;frame:Uint8Array;chunks:readonly Uint8Array[];tree:Tree}>;
const contents=new WeakMap<object,Stored>(),rejected=new WeakMap<CompleteConfigError,Omit<Stored,'tree'>>();
function rowFacts(row:Tree,index:number):CompleteConfigRow {
  return Object.freeze({index,mode:number(row,1),name:text(row,2),plate:number(row,200),backends:scalars(row,201),
    profileId:number(row,204),engine:number(row,205),managedFormat:number(row,206),legacySelector:number(row,203),
    customSelector:number(row,6),keyboardSelector:number(row,7),rgbSlot:number(row,8),activationBinding:scalars(row,5),
    menuButtonIcon:scalars(row,202),
    remaps:Object.freeze(children(row,4).map(r=>Object.freeze({physical:number(r,1),activates:number(r,2)}))),
    socd:Object.freeze(children(row,3).map(r=>Object.freeze({first:number(r,1),second:number(r,2),policy:number(r,3)})))});
}
/** Canonical content capture only. A live owned-session seal is separately required. */
export async function captureCompleteConfigContent(input:readonly Uint8Array[]):Promise<CompleteConfigContent> {
  check(Array.isArray(input)&&input.length>0&&input.length<=limits.configFrameBytes,'Config chunks required.');
  const chunks:Uint8Array[]=[];let size=0;
  for(const chunk of input){check(chunk instanceof Uint8Array&&chunk.length>0,'Invalid Config chunk.');size+=chunk.length;check(size<=limits.configFrameBytes,'Config frame extent.');chunks.push(Uint8Array.from(chunk));}
  const frame=new Uint8Array(size);let at=0;for(const chunk of chunks){frame.set(chunk,at);at+=chunk.length;}
  let raw=new Uint8Array(0),tree:Tree;
  let rows:readonly CompleteConfigRow[],token:bigint,receiptDigest:Uint8Array;
  try {
    check(frame.at(-1)===0,'Incomplete Config frame.');const decoded=decodeFrame(frame.subarray(0,-1),limits.configFrameBytes-1,limits.configBodyBytes+1);
    check(decoded[0]===4&&decoded.length>1&&decoded.length<=limits.configBodyBytes+1,'Expected bounded command-4 Config.');
    check(equalPackageBytes(encodeFrame(decoded,limits.configBodyBytes+1),frame),'Noncanonical Config frame.');
    raw=Uint8Array.from(decoded.subarray(1));tree=codec.canonical(raw);
    rows=Object.freeze(children(tree,1).map(rowFacts));
    const rawToken=item(tree,204);check(rawToken===undefined||typeof rawToken==='bigint','Expected full-width reference token.');token=rawToken??0n;
    const rawDigest=item(tree,205);check(rawDigest instanceof Uint8Array,'Expected fixed reference digest.');receiptDigest=rawDigest;
  }catch(cause){const error=cause instanceof CompleteConfigError?cause:new CompleteConfigError(cause instanceof Error?cause.message:'Invalid Config capture.');rejected.set(error,{raw,frame,chunks});throw error;}
  const [rawSha256,frameSha256,chunkHashes]=await Promise.all([sha(raw),sha(frame),Promise.all(chunks.map(sha))]);
  const captureId=await sha(new TextEncoder().encode(JSON.stringify([source,rawSha256,frameSha256,chunkHashes])));
  const facts:CompleteConfigFacts=Object.freeze({authority:'content-only',source,rawSha256,frameSha256,captureId,
    crc:codec.crc32(raw),byteLength:raw.length,rows,rgbCount:children(tree,5).length,embeddedNativeCount:children(tree,201).length,
    storeFormat:number(tree,202),incarnation:number(tree,203),rootFormat:number(tree,210),managedFormat:number(tree,211),managedSequence:number(tree,212),
    defaultBackend:number(tree,6),defaultUsbBackend:number(tree,7),
    backendDefaults:Object.freeze(children(tree,2).map(r=>Object.freeze({backend:number(r,1),row:number(r,2)}))),
    referenceReceipt:Object.freeze({token,digest:immutablePackageBytes(receiptDigest),resultId:number(tree,206),generation:number(tree,207),row:number(tree,208)})});
  const result=Object.freeze({facts}) as CompleteConfigContent;contents.set(result,{raw,frame,chunks,tree});return result;
}
export function isCompleteConfigContent(value:CompleteConfigContent):boolean{return contents.has(value);}
/** Exact canonical RGB submessage referred to by a saved row. Slot zero has no RGB. */
export function readCompleteConfigRowRgb(content:CompleteConfigContent,index:number):readonly number[] | undefined {
  const stored=contents.get(content);
  check(stored,'Original Config content required.');
  check(Number.isInteger(index)&&index>=0&&index<content.facts.rows.length,'Unknown Config row.');
  const slot=content.facts.rows[index]!.rgbSlot;
  if(slot===0)return undefined;
  const rgb=children(stored.tree,5)[slot-1];
  check(rgb,'Config row refers to a missing RGB slot.');
  return immutablePackageBytes(codec.encode(rgb,rgbPath));
}
/** Exact ordered RGB settings from the dedicated row slot. */
export function readCompleteConfigRowRgbSettings(content:CompleteConfigContent,index:number) {
  const bytes=readCompleteConfigRowRgb(content,index);
  if(!bytes)return undefined;
  const rgb=codec.parse(Uint8Array.from(bytes),rgbPath);
  return Object.freeze({
    buttonColors:Object.freeze(children(rgb,1).map(entry=>Object.freeze({button:number(entry,1),color:number(entry,2)}))),
    defaultColor:number(rgb,2),animation:number(rgb,3),speed:number(rgb,4),
  });
}
function evidence(value:Omit<Stored,'tree'>){return Object.freeze({raw:immutablePackageBytes(value.raw),frame:immutablePackageBytes(value.frame),
  chunks:Object.freeze(value.chunks.map(immutablePackageBytes)),privacy:'Saved Config may contain unrelated controller configuration.'});}
/** Explicit local diagnostic copies, never a mutable Config tree. */
export function copyCompleteConfigEvidence(value:CompleteConfigContent){const stored=contents.get(value);check(stored,'Original Config content required.');return evidence(stored);}
export function copyCompleteConfigRejectedEvidence(error:CompleteConfigError){const stored=rejected.get(error);check(stored,'Original rejected Config capture required.');return evidence(stored);}
