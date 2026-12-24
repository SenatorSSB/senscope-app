import {hasManagedNativeWireExtent} from './native-wire.js';
/** Canonical PackageBody WIRE admission. Native/context validity belongs to the
 * production compiler and installation planner, as in PackageRequestWire.hpp. */
import {closedFields,immutablePackageBytes,packageCheck,wireBody,wireScalar,type WireField} from './complete-package-codec.js';
import {authoringManifestLimits,decodeAuthoringManifest} from './authoring-manifest.js';
import {richGlyphWireLimits} from './rich-limits.js';
type Message='Body'|'Mode'|'Socd'|'Remap'|'Rgb'|'Color';
type Rule=Readonly<{kind:'scalar'|'text'|'bytes'|'packed'|'child';maximum:number;count?:number;child?:Message}>;
const scalar=(maximum=0xffffffff):Rule=>({kind:'scalar',maximum});
const child=(maximum:number,message:Message,count=1):Rule=>({kind:'child',maximum,child:message,count});
const rules:Readonly<Record<Message,Readonly<Record<number,Rule>>>>={
  Body:{1:scalar(2),2:{kind:'text',maximum:32},3:scalar(),4:child(493,'Mode'),5:{kind:'bytes',maximum:3336},6:child(611,'Rgb'),
    7:{kind:'bytes',maximum:authoringManifestLimits.metadataBytes}},
  Mode:{1:{kind:'text',maximum:17},2:child(6,'Socd',10),3:child(4,'Remap',60),4:{kind:'packed',maximum:60,count:4},
    5:scalar(4),6:{kind:'packed',maximum:10,count:15},7:{kind:'packed',maximum:45,count:7}},
  Socd:{1:scalar(60),2:scalar(60),3:scalar(5)},Remap:{1:scalar(60),2:scalar(60)},
  Rgb:{1:child(8,'Color',60),2:scalar(),3:scalar(5),4:scalar(255)},Color:{1:scalar(60),2:scalar()},
};
function packed(bytes:Uint8Array):number[] {
  const values:number[]=[];let at=0;
  while(at<bytes.length) {
    let value=0n,complete=false;
    for(let i=0;i<5;i++) {
      const byte=bytes[at++];packageCheck(byte!==undefined && (i!==4||byte<=15),'packed uint32 overflow');
      value |= BigInt(byte&127)<<BigInt(i*7);
      if(byte<128) {packageCheck(i===0||byte!==0,'nonminimal packed varint');complete=true;break;}
    }
    packageCheck(complete,'unterminated packed varint');values.push(Number(value));
  }
  return values;
}
function text(bytes:Uint8Array):string {
  packageCheck(!bytes.includes(0),'NUL in package text');
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
}
function physicalRgb(value:bigint):boolean {
  return value>=1n&&value<=8n || value>=17n&&value<=38n || value>=41n&&value<=45n || value===49n;
}
function validate(bytes:Uint8Array,message:Message):readonly WireField[] {
  const schema=rules[message],repeated=Object.entries(schema).filter(([,rule])=>rule.kind==='child'&&rule.count!>1).map(([tag])=>Number(tag));
  const fields=closedFields(bytes,Object.keys(schema).map(Number),repeated),counts=new Map<number,number>();
  for(const field of fields) {
    const rule=schema[field.tag]!;
    const count=(counts.get(field.tag)??0)+1;counts.set(field.tag,count);
    packageCheck(count<=(rule.kind==='child'?rule.count!:1),'child field count');
    if(rule.kind==='scalar') {
      packageCheck(typeof field.value==='bigint' && field.value>0n && field.value<=BigInt(rule.maximum),'invalid/default scalar');
      if(message==='Color'&&field.tag===1)packageCheck(physicalRgb(field.value),'unavailable physical RGB target');
      continue;
    }
    packageCheck(field.value instanceof Uint8Array,'wrong body wire type');
    const value=field.value;
    if(rule.kind==='packed') {
      packageCheck(value.length>0,'empty packed field');
      const elements=packed(value);
      packageCheck(elements.length<=rule.count! && elements.every(v=>v<=rule.maximum && !(message==='Mode'&&field.tag===4&&v===0)),'packed value/count');
    } else {
      packageCheck(value.length<=rule.maximum && (rule.kind==='child'||value.length>0),'body field extent/default');
      if(rule.kind==='child')validate(value,rule.child!);
      else if(rule.kind==='text')text(value);
      if(message==='Body'&&field.tag===5)packageCheck(hasManagedNativeWireExtent(value),'native wire extent');
    }
  }
  const required=message==='Body'?[1,4,5]:message==='Socd'?[1,2]:message==='Remap'||message==='Color'?[1]:[];
  packageCheck(required.every(tag=>fields.some(field=>field.tag===tag)),'required body field missing');
  return fields;
}
export type CompletePackageWireFacts=Readonly<{name:string;modeName:string;rank:number;plate:number;
  backends:readonly number[];activationBinding:readonly number[];menuButtonIcon:readonly number[];nativeBody:readonly number[];remaps:readonly Readonly<{physical:number;activates:number}>[];
  socd:readonly Readonly<{first:number;second:number;policy:number}>[];rgb:readonly number[]|undefined}> &
  (Readonly<{version:1;authoringMetadata?:never}> | Readonly<{version:2;authoringMetadata:readonly number[]}>);
/** Checks the exact source wire grammar, not native or installation admission.
 * Backing row and record names remain separate source wire facts. The accepted
 * compiler and logical-profile planner enforce their stronger product contract. */
export function inspectCompletePackageBytes(input:Uint8Array):CompletePackageWireFacts {
  packageCheck(input instanceof Uint8Array && input.length>0 && input.length<=richGlyphWireLimits.packageBodyBytes,'PackageBody extent');
  const bytes=input.slice(),root=validate(bytes,'Body'),mode=validate(wireBody(root,4)!,'Mode');
  const version=wireScalar(root,1),metadata=wireBody(root,7,false);
  packageCheck(version===1 ? metadata===undefined && bytes.length<=4491 : version===2 && metadata!==undefined,'PackageBody version/metadata mismatch');
  if(metadata!==undefined)decodeAuthoringManifest(metadata);
  const name=wireBody(root,2,false),modeName=wireBody(mode,1,false),backends=wireBody(mode,6,false),rgb=wireBody(root,6,false);
  const remaps=mode.filter(field=>field.tag===3).map(field=>{
    const row=validate(field.value as Uint8Array,'Remap');return Object.freeze({physical:wireScalar(row,1),activates:wireScalar(row,2)});
  });
  const socd=mode.filter(field=>field.tag===2).map(field=>{
    const row=validate(field.value as Uint8Array,'Socd');return Object.freeze({first:wireScalar(row,1),second:wireScalar(row,2),policy:wireScalar(row,3)});
  });
  const format=metadata===undefined?{version:1 as const}:{version:2 as const,authoringMetadata:immutablePackageBytes(metadata)};
  return Object.freeze({...format,name:name?text(name):'',modeName:modeName?text(modeName):'',rank:wireScalar(root,3),plate:wireScalar(mode,5),
    backends:Object.freeze(backends?packed(backends):[]),
    activationBinding:Object.freeze(packed(wireBody(mode,4,false)??new Uint8Array())),
    menuButtonIcon:Object.freeze(packed(wireBody(mode,7,false)??new Uint8Array())),nativeBody:immutablePackageBytes(wireBody(root,5)!),
    remaps:Object.freeze(remaps),socd:Object.freeze(socd),rgb:rgb?immutablePackageBytes(rgb):undefined});
}
