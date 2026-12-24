import type {PortLike, SerialLike} from '@senscope/glyph-device';
import {decodeWholeReply, encodeWholeRequest} from '@senscope/glyph-protocol/complete-package';
import type {WholePort} from './wholeSet';

export type GlyphConnection = WholePort & {close():Promise<void>};
const filters = [0x1092, 0x000a].map(usbProductId => ({usbVendorId:0x2e8a, usbProductId}));
const maxReply = 32768;
const maxEncoded = maxReply + Math.floor(maxReply/254) + 1;

async function response(reader:ReadableStreamDefaultReader<Uint8Array>) {
  const encoded = new Uint8Array(maxEncoded);
  let length=0, sync=0;
  for (;;) {
    const {value, done}=await reader.read();
    if (done) throw Error('Glyph disconnected.');
    for (const [i, byte] of value.entries()) {
      if (!byte) {
        if (!length && ++sync <= 8) continue;
        if (!length || i !== value.length-1) throw Error('Unexpected bytes from Glyph.');
        return decodeWholeReply(encoded.subarray(0,length));
      }
      if (length === maxEncoded) throw Error('Glyph reply is too long.');
      encoded[length++]=byte;
    }
  }
}

async function ownPort(port:PortLike, serial:SerialLike, lost:()=>void, release:()=>void):Promise<GlyphConnection> {
  const info=port.getInfo();
  if (!filters.some(f=>f.usbVendorId===info.usbVendorId && f.usbProductId===info.usbProductId))
    throw Error('Select a Glyph in Configurator mode.');
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  let writer: WritableStreamDefaultWriter<Uint8Array> | undefined;
  let closing:Promise<void> | undefined;
  let inFlight=false;
  async function cleanup() {
    serial.removeEventListener('disconnect',disconnected);
    try {
      await Promise.allSettled([reader?.cancel(),writer?.abort()]);
      reader?.releaseLock();
      writer?.releaseLock();
      await port.close();
    } finally {release();}
  }
  function close() { return closing ??= cleanup(); }
  function disconnected(event:{target?:unknown;port?:PortLike}) {
    if (event.port!==port && event.target!==port) return;
    lost();
    void close().catch(()=>{});
  }
  await port.open({baudRate:115200,bufferSize:maxEncoded+1,dataBits:8,stopBits:1,parity:'none',flowControl:'none'});
  try {
    await port.setSignals({dataTerminalReady:true,requestToSend:false});
    if (!port.readable || !port.writable) throw Error('Glyph serial access unavailable.');
    reader=port.readable.getReader();
    writer=port.writable.getWriter();
    serial.addEventListener('disconnect',disconnected);
  } catch (reason) {await close(); throw reason;}
  return {
    close,
    async exchange(request) {
      if (closing || !reader || !writer || inFlight) throw Error('Glyph connection unavailable.');
      inFlight=true;
      let timer:number|undefined;
      const send=async()=>{
        await writer!.write(encodeWholeRequest(request));
        if (closing) throw Error('Glyph disconnected.');
        return response(reader!);
      };
      try {
        return await Promise.race([send(),new Promise<never>((_,reject)=>{
          timer=window.setTimeout(()=>reject(Error('Glyph did not reply. Reconnect to check the saved set.')),60_000);
        })]);
      } catch (reason) {
        void close().catch(()=>{});
        throw reason;
      } finally {window.clearTimeout(timer);inFlight=false;}
    },
  };
}

/** Hold one origin lock for the lifetime of the user's chosen port. */
export async function connectGlyph(lost:()=>void):Promise<GlyphConnection> {
  const serial=(navigator as Navigator & {serial?:SerialLike}).serial;
  if (!window.isSecureContext || !serial || !navigator.locks)
    throw Error('Open Senscope over HTTPS in desktop Chrome to connect to Glyph.');
  const port=await serial.requestPort({filters});
  return new Promise((resolve,reject)=>{
    void navigator.locks.request('senscope-glyph-read-only-session',{ifAvailable:true},async lock=>{
      if (!lock) throw Error('Disconnect Glyph in the other Senscope tab first.');
      let release!:()=>void;
      const done=new Promise<void>(end=>{release=end;});
      resolve(await ownPort(port,serial,lost,release));
      await done;
    }).catch(reject);
  });
}
