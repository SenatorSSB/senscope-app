/** Shared protobuf scalar encoding for offline package bodies and request envelopes. */
export function uint32(value:number, minimum=0):number {
  if (!Number.isInteger(value) || value < minimum || value > 0xffffffff) throw new RangeError('Expected uint32');
  return value;
}
export function varint(value:bigint):number[] {
  if (value < 0n || value > 0xffffffffffffffffn) throw new RangeError('Expected uint64');
  const bytes:number[]=[];
  do {
    const low = Number(value & 127n);
    value >>= 7n;
    bytes.push(value ? low | 128 : low);
  } while (value);
  return bytes;
}
export const scalar = (tag:number, value:number|bigint, present=false):number[] =>
  !present && !value ? [] : [...varint(BigInt(tag*8)),...varint(BigInt(value))];
export const blob = (tag:number, bytes:ArrayLike<number>):number[] =>
  [...varint(BigInt(tag*8+2)),...varint(BigInt(bytes.length)),...Array.from(bytes)];

export function nameBytes(name:string):Uint8Array {
  const bytes=new TextEncoder().encode(name);
  if (!bytes.length || bytes.length>17 || name.includes('\u0000') ||
      new TextDecoder('utf-8',{ignoreBOM:true}).decode(bytes)!==name) throw new RangeError('Package name requires 1–17 UTF-8 bytes');
  return bytes;
}
