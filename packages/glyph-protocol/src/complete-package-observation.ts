/** Package STATUS on the first public Glyph beta. */
import {decodeFrame} from './framing.js';
import {closedFields,exactObject,immutablePackageBytes,packageCheck,uint64Token} from './complete-package-codec.js';
import {authoringManifestLimits} from './authoring-manifest.js';
import {richGlyphWireLimits} from './rich-limits.js';
export type PackageProtocol=4;
export type CompletePackageExpected=Readonly<{protocol:PackageProtocol;token:bigint;operation:1}>;
export type CompletePackageReply=Readonly<{protocol:PackageProtocol;token:bigint;status:number;logical:number;floor:number;fenced:boolean;
  generation:number;configCrc:number;incarnation:number;high:bigint;payload:readonly number[];capabilities:RichPackageCapabilities}>;
const richLimits=richGlyphWireLimits;
const richCommonCapabilities=Object.freeze({capabilityVersion:4,capabilityBits:0x3bff,supportedPackageFormat:2,supportedRootFormat:3,
  supportedRecordFormat:3,packageSchemaVersion:2,maxPackageBodyBytes:richLimits.packageBodyBytes,maxCreateRequestBytes:richLimits.createRequestBytes,
  maxCreateFrameBytes:richLimits.createRequestFrameBytes,maxAuthoringMetadataBytes:authoringManifestLimits.metadataBytes,
  authoringManifestVersion:authoringManifestLimits.version,richReadbackVersion:1,maxRichReadRequestBytes:richLimits.readRequestBytes,
  maxRichReadResponseBytes:richLimits.readResponseBytes,maxRichReadResponseFrameBytes:richLimits.readResponseFrameBytes} as const);
const richLifecycleCaps=Object.freeze({maxLifecycleRequestBytes:richLimits.lifecycleRequestBytes,maxLifecycleFrameBytes:richLimits.lifecycleRequestFrameBytes});
export type RichPackageCapabilities = typeof richCommonCapabilities & typeof richLifecycleCaps & Readonly<{supportedReceiptFormat:2}>;
const decodedRichReplies=new WeakSet<CompletePackageReply>();
export class RichPackageCapabilityError extends TypeError {
  readonly code='RICH_CAPABILITY_REQUIRED';
  constructor() {super('Glyph rich persistence, lifecycle and guarded readback capability is required.');this.name='RichPackageCapabilityError';}
}
export function hasRichPackageCapability(reply:CompletePackageReply):boolean {
  return decodedRichReplies.has(reply);
}
export function hasAbi3PackageCapability(reply:CompletePackageReply):boolean {
  return hasRichPackageCapability(reply) && ((reply.capabilities?.capabilityBits ?? 0) & 0x800) !== 0;
}
export function requireAbi3PackageCapability(reply:CompletePackageReply):void {
  if (!hasAbi3PackageCapability(reply))
    throw Object.assign(new TypeError('Glyph Package STATUS must advertise ABI3 capability bit 11.'), {code:'ABI3_CAPABILITY_REQUIRED'});
}
export function requireRichPackageCapability(reply:CompletePackageReply,metadataBytes=0):void {
  if(!hasRichPackageCapability(reply)||!Number.isInteger(metadataBytes)||metadataBytes<0||metadataBytes>authoringManifestLimits.metadataBytes)
    throw new RichPackageCapabilityError();
}
export function completePackageCapabilities():Readonly<Record<number,number>> {
    const c=richCommonCapabilities;
    return Object.freeze({218:c.capabilityVersion,222:c.supportedPackageFormat,223:c.supportedRootFormat,224:c.supportedRecordFormat,
      225:2,226:c.packageSchemaVersion,227:c.maxCreateRequestBytes,228:c.maxCreateFrameBytes,229:57,
      230:262,231:266,237:60,238:c.capabilityBits,239:c.maxPackageBodyBytes,
      241:richLifecycleCaps.maxLifecycleRequestBytes,242:richLifecycleCaps.maxLifecycleFrameBytes,
      243:c.maxAuthoringMetadataBytes,244:c.authoringManifestVersion,245:c.richReadbackVersion,246:c.maxRichReadRequestBytes,
      247:c.maxRichReadResponseBytes,248:c.maxRichReadResponseFrameBytes});
}
export function decodeCompletePackageReply(input:Uint8Array,expected:CompletePackageExpected):CompletePackageReply {
  exactObject(expected,['protocol','token','operation']);
  const protocol=expected.protocol,richCaps=completePackageCapabilities();
  packageCheck(protocol===4 && expected.operation===1,'operation/protocol mismatch');
  uint64Token(expected.token);
  packageCheck(input instanceof Uint8Array && input.length>=3 && input.length<=richCaps[231]! && input.at(-1)===0,'package response frame extent');
  const record=decodeFrame(input.subarray(0,-1));
  packageCheck(record[0]===9 && record.length-1<=richCaps[230]!,'unexpected response command or length');
  const allowed=[1,2,3,4,10,31,38,219,220,221,...Object.keys(richCaps).map(Number)];
  const values=new Map<number,bigint>();
  for(const {tag,value} of closedFields(record.subarray(1),allowed)) {
    packageCheck(typeof value==='bigint' && value!==0n &&
      (tag===2||tag===31||value<=0xffffffffn),'invalid or noncanonical package scalar');
    values.set(tag,value);
  }
  const scalar=(tag:number)=>Number(values.get(tag)??0n);
  for (const [tag,value] of Object.entries(richCaps))
    packageCheck(scalar(Number(tag))===value,'unsupported package capability');
  packageCheck(scalar(1)===protocol && values.get(2)===expected.token,'uncorrelated protocol/token');
  const status=scalar(3),logical=scalar(219),floor=scalar(221),fenced=scalar(220)===1;
  packageCheck(scalar(220)<=1 && floor<=3 && fenced===(floor===0||floor===3),'contradictory storage floor/fence');
  const generation=scalar(4),configCrc=scalar(10),incarnation=scalar(38),high=(values.get(31)??0n) as bigint;
  packageCheck(logical===0 && [1,2,3,8,9].includes(status),'contradictory status/disposition');
  if(status===1)packageCheck(!fenced,'success without healthy storage');
  if(status===3)packageCheck(floor===3,'unsupported response requires unsupported floor');
  if([8,9].includes(status))packageCheck(fenced && floor===0,'uncertainty requires unresolved fenced storage');
  const capabilities=Object.freeze({...richCommonCapabilities,...richLifecycleCaps,supportedReceiptFormat:2 as const});
  const reply=Object.freeze({protocol,token:expected.token,status,logical,floor,fenced,generation,configCrc,incarnation,high,
    payload:immutablePackageBytes(record.subarray(1)),capabilities});
  decodedRichReplies.add(reply);
  return reply;
}
