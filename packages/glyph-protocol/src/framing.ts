/** Internal G4 framing. No raw constructor is exported by the package entry. */
export const MAX_PAYLOAD_BYTES=8192;
export const MAX_DECODED_BYTES=MAX_PAYLOAD_BYTES+1;
export const MAX_ENCODED_BYTES=8258;
export class FrameError extends Error {
 constructor(readonly code:'MALFORMED_COBS'|'ENCODED_OVERFLOW'|'DECODED_OVERFLOW'|'EMPTY_COMMAND'|'TRUNCATED_FRAME',message:string){super(message);this.name='FrameError';}
}
/** Used internally by finite read constructors; deliberately absent from exports. */
export function encodeFrame(record:Uint8Array, maxDecoded=MAX_DECODED_BYTES):Uint8Array {
 if(!record.length)throw new FrameError('EMPTY_COMMAND','A command byte is required.');
 if(record.length>maxDecoded)throw new FrameError('DECODED_OVERFLOW','Decoded record exceeds the accepted bound.');
 const output:number[]=[0];let codeAt=0,code=1;
 for(const byte of record){if(byte===0){output[codeAt]=code;codeAt=output.length;output.push(0);code=1;}else{output.push(byte);if(++code===255){output[codeAt]=code;codeAt=output.length;output.push(0);code=1;}}}
 output[codeAt]=code;output.push(0);return Uint8Array.from(output);
}
export function decodeFrame(encoded:Uint8Array, maxEncoded=MAX_ENCODED_BYTES, maxDecoded=MAX_DECODED_BYTES):Uint8Array {
 if(!encoded.length)throw new FrameError('EMPTY_COMMAND','Empty encoded record.');
 if(encoded.length>maxEncoded)throw new FrameError('ENCODED_OVERFLOW','Encoded frame exceeds the accepted bound.');
 const output:number[]=[];let cursor=0;
 while(cursor<encoded.length){const code=encoded[cursor++]!;if(!code||cursor+code-1>encoded.length)throw new FrameError('MALFORMED_COBS','Invalid COBS block extent.');for(let i=1;i<code;++i){const byte=encoded[cursor++]!;if(!byte)throw new FrameError('MALFORMED_COBS','Delimiter inside encoded block.');output.push(byte);}if(code!==255&&cursor<encoded.length)output.push(0);if(output.length>maxDecoded)throw new FrameError('DECODED_OVERFLOW','Decoded record exceeds the accepted bound.');}
 if(!output.length)throw new FrameError('EMPTY_COMMAND','Decoded frame has no command.');return Uint8Array.from(output);
}
/** Callback extraction avoids an unbounded frame queue. Any callback/parse failure
 * invalidates the instance so a remainder cannot escape into another request. */
export class FrameDecoder {
 private readonly pending:Uint8Array;private used=0;private invalid=false;
 constructor(maxEncodedBytes=MAX_ENCODED_BYTES){this.pending=new Uint8Array(maxEncodedBytes);}
 get pendingBytes():number{return this.used;}
 feed(chunk:Uint8Array,onFrame:(record:Uint8Array)=>void):void {
  if(this.invalid)throw new FrameError('MALFORMED_COBS','Decoder was invalidated.');
  try{for(const byte of chunk){if(byte===0){if(!this.used)continue;const record=decodeFrame(this.pending.subarray(0,this.used));this.used=0;onFrame(record);}else{if(this.used===this.pending.length)throw new FrameError('ENCODED_OVERFLOW','Partial frame exceeds the accepted bound.');this.pending[this.used++]=byte;}}}catch(error){this.invalidate();throw error;}
 }
 finish():void {if(this.invalid)throw new FrameError('MALFORMED_COBS','Decoder was invalidated.');if(this.used){this.invalidate();throw new FrameError('TRUNCATED_FRAME','Stream ended with a partial frame.');}}
 invalidate():void {this.pending.fill(0);this.used=0;this.invalid=true;}
}
