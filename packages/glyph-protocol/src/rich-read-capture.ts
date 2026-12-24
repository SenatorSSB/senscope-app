import { encodeFrame } from './framing.js';
import { createRichProfileStoreReadExchange, type RichReadGuards, type RichStoreRead } from './reads.js';
import { richGlyphWireLimits } from './rich-limits.js';

/** Reopen a captured raw READ payload with the same verifier as a guarded
 * transport response. No generic command or framing capability leaves here. */
export function replayRichReadPayload(token: bigint, guards: RichReadGuards, payload: Uint8Array): RichStoreRead {
  if (!(payload instanceof Uint8Array) || payload.length === 0 || payload.length > richGlyphWireLimits.readResponseBytes) {
    throw new TypeError('Captured rich READ payload extent.');
  }
  const exchange = createRichProfileStoreReadExchange(token, guards);
  const decoded = exchange.accept(encodeFrame(Uint8Array.from([9, ...payload])));
  exchange.finish();
  if (!decoded) throw new TypeError('Incomplete rich READ payload.');
  return decoded;
}
