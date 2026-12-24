import {expect,it} from 'vitest';
import {glyphProfileBackends, isGlyphProfileBackend, describeGlyphBackend} from './backends.js';
import {encodeCompletePackage} from './package-body.js';
import {inspectCompletePackageBytes} from './complete-package-body.js';

const input={name:'Backend proof',rank:0,plate:3,nativeBody:Uint8Array.of(71,78,80,53,3,0,3,0,...new Uint8Array(192)),remaps:[],socd:[]};
it('exposes one finite immutable four-route authoring table',()=>{
  expect(glyphProfileBackends).toEqual([{id:1,label:'DInput'},{id:2,label:'XInput'},{id:3,label:'GameCube'},{id:7,label:'Nintendo Switch USB'}]);
  expect(Object.isFrozen(glyphProfileBackends)).toBe(true);
  expect(glyphProfileBackends.every(Object.isFrozen)).toBe(true);
  for(let value=0;value<13;value++)expect(isGlyphProfileBackend(value)).toBe([1,2,3,7].includes(value));
  for(const value of ['1',null,undefined,NaN,1.1,-1,{},[]])expect(isGlyphProfileBackend(value)).toBe(false);
});
it('names every source backend and explicitly names unknown future values',()=>{
  expect(Array.from({length:11},(_,id)=>describeGlyphBackend(id))).toEqual([
    'Unspecified','DInput','XInput','GameCube','N64','NES','SNES','Nintendo Switch USB','Configurator','PS4 passthrough','PS5 passthrough']);
  expect(describeGlyphBackend(11)).toBe('Unknown backend (11)');
  expect(describeGlyphBackend(-1)).toBe('Unknown backend (-1)');
});
it('encodes every supported subset and refuses empty duplicate and unqualified authoring',()=>{
  for(let mask=1;mask<16;mask++){
    const backends=[1,2,3,7].filter((_,bit)=>mask&(1<<bit));
    expect(inspectCompletePackageBytes(encodeCompletePackage({...input,backends})).backends).toEqual(backends);
  }
  expect(inspectCompletePackageBytes(encodeCompletePackage({...input,backends:[7,1,3,2]})).backends).toEqual([7,1,3,2]);
  for(const backends of [[],[0],[4],[5],[6],[8],[9],[10],[11],[1,1],[1,2,3,7,1],[NaN],[-1],[1.1]])
    expect(()=>encodeCompletePackage({...input,backends})).toThrow('Invalid complete Glyph package');
});
it('refuses sparse accessor extended and custom-iterator backend arrays without normalization',()=>{
  const sparse=Array<number>(2);sparse[1]=1;
  const accessor=[1];Object.defineProperty(accessor,'0',{get(){throw Error('Accessor must not run');},enumerable:true});
  const iterable=[1,2];Object.defineProperty(iterable,Symbol.iterator,{value:function*(){yield 1;}});
  const extended=[1];Object.defineProperty(extended,'extra',{value:2});
  for(const backends of [sparse,accessor,iterable,extended])expect(()=>encodeCompletePackage({...input,backends})).toThrow('Invalid complete Glyph package');
});
it('encodes the validated applicability snapshot despite later caller mutation',()=>{
  const backends=[1];
  const remaps=[{physical:1,get activates(){backends[0]=4;return 2;}}];
  expect(inspectCompletePackageBytes(encodeCompletePackage({...input,backends,remaps})).backends).toEqual([1]);
  expect(backends).toEqual([4]);
  const proxy=new Proxy([1],{get(target,key,receiver){return key==='0'?9:key==='length'?4:Reflect.get(target,key,receiver);}});
  expect(inspectCompletePackageBytes(encodeCompletePackage({...input,backends:proxy})).backends).toEqual([1]);
});
it('retains known unqualified source enum values in read-only wire inspection',()=>{
  const original=encodeCompletePackage({...input,backends:[1]});
  // The exact Mode field6 packed payload is 0x32 0x01 0x01. Mutate that one
  // wire enum only; this is a synthetic inspection fixture, never authored input.
  const at=original.findIndex((b,i)=>b===0x32&&original[i+1]===1&&original[i+2]===1);
  expect(at).toBeGreaterThan(0);
  for(const id of [0,4,5,6,8,9,10]){
    const bytes=original.slice();bytes[at+2]=id;
    expect(inspectCompletePackageBytes(bytes).backends).toEqual([id]);
  }
});

it('refuses other native versions even in long bodies',()=>{
  for (const version of [1,2,4]) {
    const nativeBody=Uint8Array.of(71,78,80,53,version,0,version,0,...new Uint8Array(700));
    expect(()=>encodeCompletePackage({...input,backends:[1],nativeBody})).toThrow('Invalid complete Glyph package');
  }
});
