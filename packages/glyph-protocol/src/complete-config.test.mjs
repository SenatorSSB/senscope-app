import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {captureCompleteConfigContent,isCompleteConfigContent,copyCompleteConfigEvidence,copyCompleteConfigRejectedEvidence} from './complete-config.js';
import {readCompleteConfigRowRgb,readCompleteConfigRowRgbSettings} from './complete-config.js';
import {encodeFrame} from './framing.js';
import {scalar,blob} from './package-fields.js';
const run=new URL('../test-fixtures/',import.meta.url);
const fixtures=JSON.parse(readFileSync(new URL('vectors.json',run),'utf8')).vectors;
const bytes=name=>Uint8Array.from(Buffer.from(fixtures[name],'hex'));
const frame=raw=>encodeFrame(Uint8Array.from([4,...raw]));
const capture=raw=>captureCompleteConfigContent([frame(raw)]);
describe('current-source saved Config content, never live authority',()=>{
 it('rejects both unsupported fields before interpreting their payload',async()=>{
  for(const [outer,inner] of [[2,4],[201,8]]) {
   await expect(capture(Uint8Array.from(blob(outer,blob(inner,[1]))))).rejects.toThrow('Unsupported callback');
  }
 });
 it('enforces count, enum, text, fixed byte and nested field limits',async()=>{
  const row=body=>blob(1,body);
  for(const [raw,diagnostic] of [
   [Array.from({length:31},()=>row([])).flat(),'Repeated extent'],
   [row(blob(202,Array(8).fill(1))),'Repeated extent'],
   [row(blob(202,[46])),'Unknown enum'],
   [row(blob(2,Array(18).fill(65))),'Invalid string extent'],
   [blob(205,Array(31).fill(0)),'Invalid bytes extent'],
   [blob(209,Array(33).fill(0)),'Invalid bytes extent'],
   [blob(5,blob(1,scalar(3,1))),'Unknown field'],
  ]) await expect(capture(Uint8Array.from(raw))).rejects.toThrow(diagnostic);
 });
 it('captures independent legacy/current canonical bytes and full-width facts without accepting live authority',async()=>{
  for(const name of ['legacy','managed','wide']){
   const raw=bytes(name),content=await capture(raw);expect(isCompleteConfigContent(content)).toBe(true);
   expect(copyCompleteConfigEvidence(content).raw).toEqual(Array.from(raw));
   expect(content.facts.authority).toBe('content-only');expect(content.facts.rows).toHaveLength(2);
   expect(content.facts.source.pin).toBe('7565af277654771c0ddb3456f94c2aef475303ab');
   if(name!=='legacy'){
    const marker=name==='wide'?0xffffffff:1;expect(content.facts.managedFormat).toBe(marker);
    expect(content.facts.rows[1].managedFormat).toBe(marker);expect(content.facts.managedSequence).toBe(name==='wide'?0xffffffff:7);
    expect(content.facts.referenceReceipt.token).toBe((1n<<64n)-1n);
   }
  }
  expect(isCompleteConfigContent({facts:(await capture(bytes('managed'))).facts})).toBe(false);
  expect(()=>copyCompleteConfigEvidence({facts:{}})).toThrow('Original');
 });
 it('preserves independently encoded nonempty icons and nested preprocessing/backend/RGB content',async()=>{
  const content=await capture(bytes('rich'));expect(copyCompleteConfigEvidence(content).raw).toEqual(Array.from(bytes('rich')));
  expect(content.facts.rows[1]).toMatchObject({menuButtonIcon:[0,1,2,3,4,44,45],activationBinding:[1,60],backends:[2,3,7],
    remaps:[{physical:1,activates:60}],socd:[{first:1,second:2,policy:3}],rgbSlot:1});
  expect(content.facts.rgbCount).toBeGreaterThan(0);
  expect(readCompleteConfigRowRgb(content,1).length).toBeGreaterThan(0);
  expect(readCompleteConfigRowRgbSettings(content,1).buttonColors).toBeInstanceOf(Array);
 });
 it('owns Buffer/chunk copies before awaiting and retains chunk-boundary provenance',async()=>{
  const encoded=Buffer.from(frame(bytes('managed'))),original=Array.from(encoded);
  const pending=captureCompleteConfigContent([encoded]);encoded.fill(0);const whole=await pending;
  expect(copyCompleteConfigEvidence(whole).frame).toEqual(original);
  const split=await captureCompleteConfigContent([Uint8Array.from(original.slice(0,7)),Uint8Array.from(original.slice(7))]);
  expect(split.facts.rawSha256).toBe(whole.facts.rawSha256);expect(split.facts.frameSha256).toBe(whole.facts.frameSha256);
  expect(split.facts.captureId).not.toBe(whole.facts.captureId);
  expect(()=>copyCompleteConfigEvidence(whole).raw.push(0)).toThrow();
  expect(Object.isFrozen(whole.facts.rows[1].remaps)).toBe(true);
 });
 it('rejects unknown, duplicate, default, wrong-wire and overflowing fields and retains exact bounded evidence',async()=>{
  const legacy=bytes('legacy'),managed=bytes('managed');
  for(const [raw,suffix,diagnostic] of [[legacy,scalar(213,1),'Unknown field'],[managed,scalar(211,1),'Duplicate singular'],
    [legacy,scalar(211,0,true),'Noncanonical Config'],[legacy,blob(211,[1]),'Wrong length wire'],
    [legacy,scalar(211,1n<<32n),'Integer extent'],[new Uint8Array(),[...scalar(204,1).slice(0,-1),...Array(9).fill(128),2],'Varint overflow'],
    [new Uint8Array(),[...scalar(211,1).slice(0,-1),129,0],'Nonminimal varint'],
    [new Uint8Array(),blob(1,scalar(1,99)),'Unknown enum'],[new Uint8Array(),[10,3,8,1],'Truncated field'],
    [new Uint8Array(),scalar(211,1),'Noncanonical Config']]){
   const bad=Uint8Array.from([...raw,...suffix]);let error;
   try{await capture(bad);}catch(cause){error=cause;}
   expect(error?.message).toContain(diagnostic);expect(copyCompleteConfigRejectedEvidence(error).raw).toEqual(Array.from(bad));
  }
 });
 it('accepts historical 8191 and 8192 byte Config captures without granting a write',async()=>{
  const limits=JSON.parse(readFileSync(new URL('limits.json',run),'utf8'));
  const atBound=Uint8Array.from(Buffer.from(limits['8191'],'hex')),overBound=Uint8Array.from(Buffer.from(limits['8192'],'hex'));
  expect(atBound.length).toBe(8191);expect(frame(atBound).length).toBe(8226);
  expect((await capture(atBound)).facts.byteLength).toBe(8191);
  expect(overBound.length).toBe(8192);expect(frame(overBound).length).toBe(8227);
  expect((await capture(overBound)).facts.byteLength).toBe(8192);
 });
 it('rejects incomplete, extra, wrong-command and excessive captures without follow-up authority',async()=>{
  const encoded=frame(bytes('managed'));
  for(const chunks of [[encoded.slice(0,-1)],[encoded,encoded],[encodeFrame(Uint8Array.from([5,...bytes('managed')]))],
    [new Uint8Array(8227)],[],[new Uint8Array(0)]])await expect(captureCompleteConfigContent(chunks)).rejects.toThrow();
  expect(()=>copyCompleteConfigRejectedEvidence(new Error('foreign'))).toThrow('Original');
 });
});

import {decodeFrame} from './framing.js';
import {richGlyphWireLimits} from './complete-package.js';
describe('negotiated large managed Config',()=>{
 it('bounds the command and COBS worst case independently of ordinary frames',()=>{
  const {configBodyBytes,configFrameBytes}=richGlyphWireLimits;
  const raw=new Uint8Array(configBodyBytes+1).fill(1),encoded=encodeFrame(raw,configBodyBytes+1);
  expect(configBodyBytes).toBe(32504);expect(configFrameBytes).toBe(32634);
  expect(encoded).toHaveLength(configFrameBytes);
  expect(()=>decodeFrame(encoded.slice(0,-1))).toThrow('Encoded frame');
  expect(decodeFrame(encoded.slice(0,-1),configFrameBytes-1,configBodyBytes+1)).toEqual(raw);
  expect(()=>decodeFrame(encoded.slice(0,-1),configFrameBytes-1,configBodyBytes)).toThrow('Decoded record');
  expect(()=>decodeFrame(encoded,configFrameBytes-1,configBodyBytes+1)).toThrow('Encoded frame');
 });
});
