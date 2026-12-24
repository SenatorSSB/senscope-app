/** Read-only Package STATUS and the complete library transfer codecs. */
import {decodeFrame,encodeFrame} from './framing.js';
import {scalar} from './package-fields.js';
import {inspectCompletePackageBytes} from './complete-package-body.js';
import {immutablePackageBytes,packageCheck,uint64Token} from './complete-package-codec.js';
import {completePackageCapabilities,decodeCompletePackageReply,type CompletePackageExpected,type CompletePackageReply,type PackageProtocol} from './complete-package-observation.js';
import type {DirectoryEntry} from './reads.js';
import {richGlyphWireLimits} from './rich-limits.js';
export {decodeCompletePackageReply,type CompletePackageExpected,type CompletePackageReply,type PackageProtocol};
export {isAbi3NativeBody} from './native-wire.js';
export {hasAbi3PackageCapability,requireAbi3PackageCapability,hasRichPackageCapability,requireRichPackageCapability,RichPackageCapabilityError,type RichPackageCapabilities} from './complete-package-observation.js';
export {authoringManifestLimits,AuthoringManifestError,decodeAuthoringManifest,encodeAuthoringManifest,type AuthoringManifestCode,
  type AuthoringManifestBudget,type AuthoringManifestSlot} from './authoring-manifest.js';
export {createRichProfileStoreReadExchange,type RichReadGuards,type RichStoreRead} from './reads.js';
export {inspectCompletePackageBytes,richGlyphWireLimits};
export type CompletePackageRequest=Readonly<{protocol:PackageProtocol;operation:CompletePackageExpected['operation'];command:9;token:bigint;
  payload:readonly number[];frame:readonly number[];expected:CompletePackageExpected}>;
const issued=new WeakSet<object>();
const profileStoreFrameTimeout='Profile store frame timeout';
const profileStoreFrameTimeoutReply=encodeFrame(Uint8Array.of(5,...new TextEncoder().encode(profileStoreFrameTimeout)));
export class PackageStatusFrameTimeoutError extends Error {
  readonly code='UNCORRELATED_ERROR';
  constructor(){super('Uncorrelated device error: '+profileStoreFrameTimeout);this.name='PackageStatusFrameTimeoutError';}
}
export function prepareCompletePackageStatus(token:bigint,protocol:PackageProtocol):CompletePackageRequest {
  packageCheck(protocol===4,'unsupported package protocol');
  const payload=Uint8Array.from([...scalar(1,protocol),...scalar(2,uint64Token(token)),...scalar(3,1)]);
  const frame=encodeFrame(Uint8Array.from([9,...payload]));
  packageCheck(payload.length<=15 && frame.length<=18,'package request/frame extent');
  const expected=Object.freeze({protocol,token,operation:1 as const});
  const request=Object.freeze({...expected,command:9 as const,payload:immutablePackageBytes(payload),frame:immutablePackageBytes(frame),expected});
  issued.add(request);
  return request;
}
export function createCompletePackageExchange(request:CompletePackageRequest) {
  packageCheck(issued.has(request),'original finite package request required');
  const maximum=completePackageCapabilities()[231]!,pending:number[]=[];
  let response:CompletePackageReply|undefined,failed=false,empties=0;
  const records:Readonly<{command:9;payload:readonly number[]}>[]=[];
  const stop=(error:unknown):never=>{failed=true;pending.length=0;throw error;};
  return Object.freeze({request,accept(chunk:Uint8Array):CompletePackageReply|undefined {
    packageCheck(!failed,'package exchange invalidated');
    try {
      for(let index=0;index<chunk.length;index++) {
        const byte=chunk[index]!;
        if(response)throw new TypeError('Complete package: extra response bytes');
        if(byte===0 && !pending.length) {packageCheck(++empties<=8,'too many empty synchronization delimiters');continue;}
        pending.push(byte);packageCheck(pending.length<=maximum,'package response frame overflow');
        if(byte===0) {
          if(request.operation===1&&index===chunk.length-1&&pending.length===profileStoreFrameTimeoutReply.length&&
            pending.every((value,offset)=>value===profileStoreFrameTimeoutReply[offset]))throw new PackageStatusFrameTimeoutError();
          response=decodeCompletePackageReply(Uint8Array.from(pending),request.expected);
          records.push(Object.freeze({command:9 as const,payload:response.payload}));pending.length=0;
        }
      }
      return response;
    } catch(error) {return stop(error);}
  },finish():void {
    try { packageCheck(!failed && response && pending.length===0,'incomplete package response'); } catch(error) {stop(error);}
  },invalidate():void {failed=true;pending.length=0;},pendingBytes:()=>pending.length,
  records:()=>Object.freeze([...records])});
}

export {CompleteConfigError,readCompleteConfigRowRgb,readCompleteConfigRowRgbSettings,captureCompleteConfigContent,isCompleteConfigContent,copyCompleteConfigEvidence,copyCompleteConfigRejectedEvidence,type CompleteConfigContent,type CompleteConfigFacts,type CompleteConfigRow} from './complete-config.js';
export interface CompleteLifecycleDirectory {
  readonly storeIncarnation:number;
  readonly storeGeneration:bigint;
  readonly configGeneration:bigint;
  readonly entries:readonly DirectoryEntry[];
}

export {replayRichReadPayload} from "./rich-read-capture.js";

// Both serial adapters deliver exactly one decoded COBS record. Reuse the
// bounded read decoders and their canonical Config evidence checks.
export function wholeReadFrame(record: Uint8Array) {
  if (![4,9,10].includes(record[0] ?? 0)) throw Error('Unexpected Glyph read reply.');
  return encodeFrame(record, richGlyphWireLimits.configBodyBytes + 1);
}

// Both clients carry only identity, Config download, store reads and GS1.
// A request encoder must never turn a raw Config or old package into a write.
export function encodeWholeRequest(record:Uint8Array) {
  const cmd=record[0];
  const allowed=(cmd===3 && record.length===1) ||
    (cmd===10 && record.length===17) ||
    (cmd===9 && record[1]===8 && record[2]===2) ||
    (cmd===11 && record[1]===0x47 && record[2]===0x53 && record[3]===1 &&
      record.length>=46 && record.length<=4911);
  if (!allowed) throw Error('Unsupported Glyph request.');
  return encodeFrame(record,8192);
}
export function decodeWholeReply(encoded:Uint8Array) {
  return decodeFrame(encoded,32768,32768);
}
