/** Internal canonical wire primitives for the finite complete-package client. */
export type WireField = Readonly<{tag:number; value:bigint|Uint8Array}>;
export function packageCheck(value:unknown, message:string):asserts value {
  if (!value) throw new TypeError(`Complete package: ${message}`);
}
export function exactObject(value:unknown, keys:readonly string[]):void {
  packageCheck(value !== null && typeof value === 'object' &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null), 'plain data object required');
  const actual = Reflect.ownKeys(value);
  packageCheck(actual.length === keys.length && actual.every(key => typeof key === 'string' && keys.includes(key)), 'unknown or missing field');
  packageCheck(actual.every(key => {
    const descriptor = Object.getOwnPropertyDescriptor(value,key)!;
    return descriptor.enumerable && Object.hasOwn(descriptor,'value');
  }), 'accessor or hidden field');
}
export function packageFields(bytes:Uint8Array):readonly WireField[] {
  let at=0, previous=0;
  const integer=():bigint=>{
    let value=0n;
    for(let i=0;i<10;i++) {
      const byte=bytes[at++];
      packageCheck(byte!==undefined && (i!==9 || byte<=1),'truncated or overflowing varint');
      value |= BigInt(byte&127)<<BigInt(i*7);
      if(byte<128) { packageCheck(i===0 || byte!==0,'nonminimal varint');return value; }
    }
    throw new TypeError('Complete package: unterminated varint');
  };
  const fields:WireField[]=[];
  while(at<bytes.length) {
    const key=integer();
    packageCheck(key>=8n && key<=0xffffffffn,'invalid protobuf key');
    const tag=Number(key>>3n),wire=Number(key&7n);
    packageCheck(tag>=previous,'unordered protobuf field');previous=tag;
    if(wire===0) fields.push({tag,value:integer()});
    else {
      packageCheck(wire===2,'unsupported protobuf wire type');
      const length=integer();packageCheck(length<=BigInt(bytes.length-at),'truncated protobuf field');
      fields.push({tag,value:bytes.slice(at,at+Number(length))});at+=Number(length);
    }
  }
  return fields;
}
export function closedFields(bytes:Uint8Array, allowed:readonly number[], repeated:readonly number[]=[]):readonly WireField[] {
  const fields=packageFields(bytes),seen=new Set<number>();
  for(const field of fields) {
    packageCheck(allowed.includes(field.tag) && (!seen.has(field.tag) || repeated.includes(field.tag)),'unknown or duplicate field');
    seen.add(field.tag);
  }
  return fields;
}
export function wireScalar(fields:readonly WireField[],tag:number):number {
  const field=fields.find(value=>value.tag===tag);
  packageCheck(!field || typeof field.value==='bigint' && field.value<=0xffffffffn,'uint32 scalar required');
  return Number(field?.value??0n);
}
export function wireBody(fields:readonly WireField[],tag:number,required=true):Uint8Array|undefined {
  const field=fields.find(value=>value.tag===tag);
  packageCheck(field ? field.value instanceof Uint8Array : !required,'message/bytes field required');
  return field?.value as Uint8Array|undefined;
}
export const equalPackageBytes=(a:ArrayLike<number>,b:ArrayLike<number>):boolean=>
  a.length===b.length && Array.from(a).every((value,i)=>value===b[i]);
export const immutablePackageBytes=(bytes:ArrayLike<number>):readonly number[]=>Object.freeze(Array.from(bytes));
export function uint64Token(value:bigint):bigint {
  packageCheck(typeof value==='bigint' && value>0n && value<=0xffffffffffffffffn,'nonzero uint64 BigInt token required');
  return value;
}
export async function packageSha(bytes:Uint8Array):Promise<readonly number[]> {
  return immutablePackageBytes(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes.slice().buffer)));
}
