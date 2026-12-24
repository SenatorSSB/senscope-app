/** Strict protobuf encoding and validation of the saved configuration. */
export type ConfigFieldRule = Readonly<{type:number;repeated:boolean;message?:string;enum_values?:readonly number[];
 options:Readonly<Record<string,string>>;nanopb:Readonly<{storage:string}>}>;
export type ConfigSchema = Readonly<Record<string, Readonly<Record<string, Rule>>>>;
export type ConfigValue = bigint | string | Uint8Array | ConfigTree;
export type ConfigTree = Map<number,ConfigValue[]>;
type Rule = ConfigFieldRule;
type Value = ConfigValue;
type Tree = ConfigTree;
export function createConfigCodec(schema:ConfigSchema,fail:(message:string)=>never,limit=65536) {
const check = (value:unknown,message:string):void => {if(!value)fail(message);};
function varint(value:bigint):number[]{
 check(value>=0n&&value<=0xffffffffffffffffn,'Invalid uint64.');
 const result:number[]=[];do{let byte=Number(value&127n);value>>=7n;if(value)byte|=128;result.push(byte);}while(value);return result;
}
function readVarint(bytes:Uint8Array,start:number):[bigint,number]{
 let value=0n,at=start;
 for(let i=0;i<10;i++){
  check(at<bytes.length,'Truncated varint.');const byte=bytes[at++]!;check(i<9||byte<=1,'Varint overflow.');
  value|=BigInt(byte&127)<<BigInt(i*7);if(byte<128){check(i===0||byte!==0,'Nonminimal varint.');return [value,at];}
 }
 return fail('Unterminated varint.');
}
function checkScalar(value:bigint,rule:Rule):void{
 const sizes:Readonly<Record<string,bigint>>={IS_8:255n,IS_16:65535n,IS_32:0xffffffffn,IS_64:0xffffffffffffffffn};
 const max=rule.options.int_size?sizes[rule.options.int_size]:rule.type===13||rule.type===14?0xffffffffn:0xffffffffffffffffn;
 check(max!==undefined&&value<=max,'Integer extent.');if(rule.type===8)check(value<=1n,'Invalid boolean.');
 if(rule.type===14)check(rule.enum_values?.some(v=>BigInt(v)===value),'Unknown enum.');
}
function parse(bytes:Uint8Array,message='root',depth=0):Tree{
 check(bytes.length<=limit&&depth<=32,'Config extent.');const fields=schema[message];check(fields,'Unknown message.');
 const result:Tree=new Map();let at=0;
 while(at<bytes.length){
  const [key,next]=readVarint(bytes,at);at=next;const number=Number(key>>3n),wire=Number(key&7n);const rule=fields?.[String(number)];
  check(number>0&&rule,'Unknown field.');if(!rule)return fail('Unknown field.');
  check(rule.nanopb.storage!=='CALLBACK','Unsupported callback.');const old=result.get(number)??[];check(rule.repeated||old.length===0,'Duplicate singular field.');
  let values:Value[]=[];
  if(wire===0&&[4,8,13,14].includes(rule.type)){
   const [value,end]=readVarint(bytes,at);at=end;checkScalar(value,rule);values=[value];
  }else if(wire===5&&rule.type===2){
   check(at+4<=bytes.length,'Truncated float.');values=[bytes.slice(at,at+4)];at+=4;
  }else if(wire===2){
   const [length,end]=readVarint(bytes,at);at=end;check(length<=BigInt(bytes.length-at),'Truncated field.');const body=bytes.slice(at,at+Number(length));at+=Number(length);
   if(rule.type===11){check(rule.message,'Missing message descriptor.');values=[parse(body,rule.message!,depth+1)];}
   else if(rule.type===9){check(!body.includes(0)&&body.length<=Number(rule.options.max_length),'Invalid string extent.');try{values=[new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(body)];}catch{return fail('Invalid UTF-8.');}}
   else if(rule.type===12){const max=Number(rule.options.max_size);check(body.length<=max&&(rule.options.fixed_length!=='true'||body.length===max),'Invalid bytes extent.');values=[body];}
   else if(rule.repeated&&[4,8,13,14].includes(rule.type)){let pos=0;while(pos<body.length){const [value,endPos]=readVarint(body,pos);pos=endPos;checkScalar(value,rule);values.push(value);}}
   else return fail('Wrong length wire type.');
  }else return fail('Wrong wire type.');
  if(rule.repeated)check(rule.options.max_count!==undefined&&old.length+values.length<=Number(rule.options.max_count),'Repeated extent.');
  result.set(number,[...old,...values]);
 }
 return result;
}
function encode(tree:Tree,message='root'):Uint8Array{
 const fields=schema[message];if(!fields)return fail('Unknown message.');const out:number[]=[];
 const emit=(number:number,wire:number,data:readonly number[])=>{for(const byte of varint(BigInt(number*8+wire)))out.push(byte);for(const byte of data)out.push(byte);};
 for(const [key,rule] of Object.entries(fields).sort((a,b)=>Number(a[0])-Number(b[0]))){
  const number=Number(key);if(rule.nanopb.storage==='CALLBACK'){check(!tree.has(number),'Unsupported callback.');continue;}
  let values=tree.get(number)??[];if(rule.type===12&&rule.options.fixed_length==='true'&&!values.length)values=[new Uint8Array(Number(rule.options.max_size))];
  if(rule.repeated&&[4,8,13,14].includes(rule.type)){
   const body=values.flatMap(value=>{check(typeof value==='bigint','Scalar type.');checkScalar(value as bigint,rule);return varint(value as bigint);});
   if(body.length)emit(number,2,[...varint(BigInt(body.length)),...body]);continue;
  }
  for(const value of values){
   if([4,8,13,14].includes(rule.type)){check(typeof value==='bigint','Scalar type.');checkScalar(value as bigint,rule);if(value!==0n)emit(number,0,varint(value as bigint));}
   else if(rule.type===2){check(value instanceof Uint8Array&&value.length===4,'Float extent.');const bytes=value as Uint8Array;if(bytes.some(v=>v!==0))emit(number,5,Array.from(bytes));}
   else if(rule.type===11){check(value instanceof Map&&rule.message,'Message type.');const body=encode(value as Tree,rule.message!);emit(number,2,[...varint(BigInt(body.length)),...body]);}
   else if(rule.type===9||rule.type===12){const body=rule.type===9?new TextEncoder().encode(value as string):value as Uint8Array;check(ArrayBuffer.isView(body)&&body.BYTES_PER_ELEMENT===1,'Bytes type.');if(body.length||rule.options.fixed_length==='true')emit(number,2,[...varint(BigInt(body.length)),...body]);}
   else return fail('Unsupported type.');
  }
 }
 check(out.length<=limit,'Encoded Config extent.');return Uint8Array.from(out);
}
function canonical(raw:Uint8Array):Tree{
 check(raw.length>0&&raw.length<=limit,'Config extent.');const tree=parse(raw);const rebuilt=encode(tree);check(rebuilt.length===raw.length&&rebuilt.every((b,i)=>b===raw[i]),'Noncanonical Config.');return tree;
}
function crc32(raw:Uint8Array):number{let crc=0xffffffff;for(const byte of raw){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^(0xedb88320&-(crc&1));}return (crc^0xffffffff)>>>0;}
function item(tree:Tree,tag:number):Value|undefined{return tree.get(tag)?.[0];}
function number(tree:Tree,tag:number):number{const v=item(tree,tag);check(v===undefined||typeof v==='bigint','Expected scalar.');return Number(v??0n);}
function clone(tree:Tree):Tree {const copy:Tree=new Map();for(const [key,values] of tree)copy.set(key,values.map(v=>v instanceof Map?clone(v):v instanceof Uint8Array?v.slice():v));return copy;}
return Object.freeze({canonical,encode,crc32,item,number,clone,parse});
}
