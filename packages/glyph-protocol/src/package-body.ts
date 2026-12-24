import {hasManagedNativeWireExtent} from './native-wire.js';
/** Offline PackageBody encoding. Request framing and device state live above this boundary. */
import { glyphProfileBackends, isGlyphProfileBackend, type GlyphProfileBackend } from './backends.js';
import { blob, nameBytes, scalar, uint32, varint } from './package-fields.js';
import { decodeAuthoringManifest } from './authoring-manifest.js';
import { richGlyphWireLimits } from './rich-limits.js';
export { AuthoringManifestError, encodeAuthoringManifest, type AuthoringManifestSlot } from './authoring-manifest.js';

export type CompletePackageInput = Readonly<{
  name:string; rank:number; plate:number; backends:readonly number[]; nativeBody:Uint8Array;
  activationBinding?:readonly number[]; menuButtonIcon?:readonly number[];
  authoringMetadata?:Uint8Array;
  rgb?:Readonly<{buttonColors:readonly {button:number;color:number}[];defaultColor:number;animation:number;speed:number}>;
  remaps:readonly {physical:number;activates:number}[]; socd:readonly {first:number;second:number;policy:number}[];
}>;

const packed=(tag:number, values:readonly number[])=>values.length?blob(tag,values.flatMap(v=>varint(BigInt(v)))):[];

export function encodeCompletePackage(input:CompletePackageInput):Uint8Array {
  const {name,rank,plate,backends,nativeBody,remaps,socd}=input;
  // Validate every indexed data property; array iteration skips holes or may
  // use a caller-supplied iterator. Never silently normalize authored bytes.
  const backendValues:GlyphProfileBackend[]=[];
  if (!Array.isArray(backends) || Object.getPrototypeOf(backends)!==Array.prototype)
    throw new RangeError('Invalid complete Glyph package');
  const count=Object.getOwnPropertyDescriptor(backends,'length')?.value as unknown;
  if (typeof count!=='number' || !Number.isInteger(count) || count<1 || count>glyphProfileBackends.length ||
      Reflect.ownKeys(backends).length!==count+1) throw new RangeError('Invalid complete Glyph package');
  for(let index=0;index<count;index++){
    const property=Object.getOwnPropertyDescriptor(backends,String(index));
    if(!property?.enumerable || !Object.hasOwn(property,'value') || !isGlyphProfileBackend(property.value))
      throw new RangeError('Invalid complete Glyph package');
    backendValues.push(property.value);
  }
  if (![1,2,3,4].includes(plate) || new Set(backendValues).size!==count || !hasManagedNativeWireExtent(nativeBody) ||
      remaps.length>60 || socd.length>10) throw new RangeError('Invalid complete Glyph package');
  const checkedButton=(n:number,min:number)=>{if(uint32(n,min)>60)throw new RangeError('Invalid button');return n;};
  const mode=[...blob(1,nameBytes(name))];
  for (const row of socd) {
    if(uint32(row.policy)>5)throw new RangeError('Invalid SOCD policy');
    mode.push(...blob(2,[...scalar(1,checkedButton(row.first,1)),...scalar(2,checkedButton(row.second,1)),...scalar(3,row.policy)]));
  }
  for (const row of remaps) mode.push(...blob(3,[...scalar(1,checkedButton(row.physical,1)),...scalar(2,checkedButton(row.activates,0))]));
  const binding=input.activationBinding ?? [];
  const icons=input.menuButtonIcon ?? [0,0,0,0,0,0,0];
  if(binding.length>4 || icons.length>7 || icons.some(icon=>uint32(icon)>45))
    throw new RangeError('Invalid mode binding or icon extent');
  mode.push(...packed(4,binding.map(button=>checkedButton(button,1))),...scalar(5,plate),...packed(6,backendValues),...packed(7,icons));
  const metadata=input.authoringMetadata;
  const body=[...scalar(1,metadata===undefined?1:2),...blob(2,nameBytes(name)),...scalar(3,uint32(rank)),...blob(4,mode),...blob(5,nativeBody)];
  const rgb=input.rgb;
  if(rgb) {
    if(rgb.buttonColors.length>60 || uint32(rgb.animation)>5 || uint32(rgb.speed)>255)
      throw new RangeError('Invalid Glyph RGB configuration');
    const encoded:number[]=[];
    for(const {button,color} of rgb.buttonColors) {
      uint32(button,1);
      if(!(button<=8 || (button>=17 && button<=38) || (button>=41 && button<=45) || button===49))
        throw new RangeError('Glyph RGB target is unavailable');
      encoded.push(...blob(1,[...scalar(1,button),...scalar(2,uint32(color))]));
    }
    encoded.push(...scalar(2,uint32(rgb.defaultColor)),...scalar(3,rgb.animation),...scalar(4,rgb.speed));
    body.push(...blob(6,encoded));
  }
  if(metadata!==undefined) {
    decodeAuthoringManifest(metadata);
    body.push(...blob(7,metadata));
  }
  if(body.length>(metadata===undefined?4491:richGlyphWireLimits.packageBodyBytes))throw new RangeError('Complete package exceeds wire bound');
  return Uint8Array.from(body);
}
