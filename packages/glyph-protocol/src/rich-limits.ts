// Managed Config capability 4. Eight LittleFS data blocks (4064 bytes of
// useful data each), less the length and CRC. COBS covers the command too.
const configBodyBytes = 8 * 4064 - 8;
const configFrameBytes = configBodyBytes + 3 + Math.floor((configBodyBytes + 1) / 254);

/** Package envelopes and rich records retain their original bounds. */
export const richGlyphWireLimits = Object.freeze({
  legacyConfigBodyBytes: 8191,
  configBodyBytes,
  configFrameBytes,
  configCaptureBytes: configFrameBytes + 8, // leading synchronization delimiters
  configCallbacks: 1024, // two callbacks per 64-byte USB packet, rounded up
  packageBodyBytes: 4865,
  createRequestBytes: 4938,
  createRequestFrameBytes: 4960,
  lifecycleRequestBytes: 4954,
  lifecycleRequestFrameBytes: 4976,
  readRequestBytes: 49,
  readRequestFrameBytes: 52,
  readResponseBytes: 3816,
  readResponseFrameBytes: 3834,
});
