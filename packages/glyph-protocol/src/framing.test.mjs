import { readFileSync } from 'node:fs';
import { describe,it,expect } from 'vitest';
import { FrameDecoder,decodeFrame,encodeFrame,MAX_ENCODED_BYTES } from './framing.js';
const corpus=JSON.parse(readFileSync(new URL('../../glyph-protocol/test-fixtures/wire.json',import.meta.url),'utf8'));
const bytes=(hex)=>Uint8Array.from(Buffer.from(hex,'hex'));
const hex=(raw)=>Buffer.from(raw).toString('hex');
function extract(chunks,finish=true){const decoder=new FrameDecoder(),records=[];for(const chunk of chunks)decoder.feed(chunk,record=>records.push(record));if(finish)decoder.finish();return {records,pending:decoder.pendingBytes};}
describe('strict internal COBS against synthetic wire fixtures',()=>{
 for(const f of corpus.framing)it(f.id,()=>{
  const operation=()=>extract([bytes(f.frame_hex)]);
  if(f.expect==='reject'){expect(operation).toThrow();return;}
  const result=operation();expect(result.records).toHaveLength(1);expect(hex(result.records[0])).toBe(f.decoded_hex);expect(hex(encodeFrame(bytes(f.decoded_hex)))).toBe(f.frame_hex);
 });
 for(const f of corpus.messages)it('exact message framing '+f.id,()=>{const raw=Uint8Array.from([f.command,...bytes(f.payload_hex)]);expect(hex(encodeFrame(raw))).toBe(f.frame_hex);expect(extract([bytes(f.frame_hex)]).records).toEqual([raw]);});
 for(const f of corpus.chunk_cases)it('chunk witness '+f.id,()=>{const result=extract(f.chunks.map(bytes),false);if(f.session_expect==='reject-remainder'){expect(result.records).toHaveLength(1);expect(result.pending).toBeGreaterThan(0);}else{expect(result.records).toEqual(f.frames.map((frame)=>extract([bytes(frame)]).records[0]));expect(result.pending).toBe(0);}});
 it('every split of identity, STATUS, native READ and maximum decoded record',()=>{
  const fixtures=[corpus.messages.find((f)=>f.id==='identity-configurator'),corpus.messages.find((f)=>f.id==='status-production'),corpus.messages.find((f)=>f.id==='read-native-single'),corpus.framing.find((f)=>f.id==='max-decoded')];
  for(const f of fixtures){const frame=bytes(f.frame_hex),expected=extract([frame]).records;for(let split=0;split<=frame.length;++split){const records=extract([frame.slice(0,split),frame.slice(split)]).records;expect(records.length).toBe(1);expect(Buffer.from(records[0]).equals(Buffer.from(expected[0]))).toBe(true);}expect(extract(Array.from(frame,byte=>Uint8Array.of(byte))).records).toEqual(expected);}
 },20000);
 it('exact encoded partial admission and overflow, with no length-based allocation',()=>{const decoder=new FrameDecoder();decoder.feed(new Uint8Array(MAX_ENCODED_BYTES).fill(1),()=>{throw Error('unexpected complete');});expect(decoder.pendingBytes).toBe(8258);expect(()=>decoder.feed(Uint8Array.of(1),()=>{})).toThrow();expect(decoder.pendingBytes).toBe(0);expect(()=>decoder.feed(Uint8Array.of(0),()=>{})).toThrow();});
 it('rejects zero inside a block and leaves no reusable remainder',()=>{expect(()=>decodeFrame(Uint8Array.of(2,0))).toThrow();const decoder=new FrameDecoder();expect(()=>decoder.feed(Uint8Array.of(2,9,0,2,8),()=>{throw Error('extra frame policy');})).toThrow();expect(decoder.pendingBytes).toBe(0);expect(()=>decoder.feed(Uint8Array.of(0),()=>{})).toThrow();});
 it('drains multiple frames and exposes a trailing partial before success',()=>{const decoder=new FrameDecoder();const out=[];decoder.feed(Uint8Array.of(0,2,9,0,2,10,0,2),r=>out.push(r[0]));expect(out).toEqual([9,10]);expect(decoder.pendingBytes).toBe(1);expect(()=>decoder.finish()).toThrow();});
 it('never exports an empty or oversized decoded command',()=>{expect(()=>encodeFrame(new Uint8Array())).toThrow();expect(()=>encodeFrame(new Uint8Array(8194))).toThrow();expect(()=>decodeFrame(Uint8Array.of(1))).toThrow();});
});
