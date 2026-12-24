import { describe, expect, it } from 'vitest';
import vectors from './abi3InverseVectors.json' with {type: 'json'};
import { compileNativeAbi3 } from './abi3Compiler.js';
import { decodeAbi3Body, decodeAbi3Wrapper, unwrapAbi3Body } from './abi3Inverse.js';
import type { Abi3Preprocessing } from './abi3Model.js';

const context: Abi3Preprocessing = { mode: 'MODE_ULTIMATE', remaps: [], socd: [] };
const bytes = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], byte => parseInt(byte, 16));

async function resign(body: Uint8Array) {
  const domain = new TextEncoder().encode('Glyph.Native.Program.v3\0');
  const message = new Uint8Array(domain.length + body.length - 32);
  message.set(domain);
  message.set(body.subarray(0, 60), domain.length);
  message.set(body.subarray(92), domain.length + 60);
  body.set(new Uint8Array(await crypto.subtle.digest('SHA-256', message)), 60);
}

describe('native ABI3 inverse and target admission', () => {
  it('preserves unreferenced coordinate and bundle bank entries across JSON save/reopen', async () => {
    const body = bytes(vectors.unusedPoolBody);
    const decoded = await decodeAbi3Body(body, context);
    expect(decoded.groups).toHaveLength(0);
    expect(decoded.bundleAssets).toEqual([{ directions: [], digital: ['buttonB'], modifier: null }]);
    expect(Object.keys(decoded.assets)).toEqual(['map0', 'point0', 'point1']);
    const reopened = await compileNativeAbi3(JSON.stringify(decoded));
    expect(reopened.body).toEqual(body);
    expect(await decodeAbi3Wrapper(reopened.wrapper, context)).toEqual(decoded);
    expect(unwrapAbi3Body(reopened.wrapper)).toEqual(body);
  });

  it('rejects every truncation, trailing data and program digest corruption', async () => {
    const body = bytes(vectors.base);
    await expect(decodeAbi3Body(body, context)).resolves.toBeDefined();
    for (let size = 0; size < body.length; size++) {
      await expect(decodeAbi3Body(body.slice(0, size), context), `prefix length ${size}`).rejects.toThrow();
    }
    await expect(decodeAbi3Body(Uint8Array.from([...body, 0x78]), context)).rejects.toThrow();
    body[62] = body[62]! ^ 1;
    await expect(decodeAbi3Body(body, context)).rejects.toThrow(/program digest/);
  });

  it('rejects independently re-signed structural and semantic mutations from the target matrix', async () => {
    for (const { label, offset, hex } of vectors.resignedChanges) {
      const body = bytes(vectors.base);
      body.set(bytes(hex), offset);
      await resign(body);
      await expect(decodeAbi3Body(body, context), label).rejects.toThrow();
    }
  });

  it('binds original bytes to matching preprocessing and rejects remapped menu provenance', async () => {
    const body = bytes(vectors.base);
    const stale: Abi3Preprocessing = { ...context, remaps: [{physical: 'LF1', activates: 'none'}] };
    await expect(decodeAbi3Body(body, stale)).rejects.toThrow(/preprocessing digest/);
    const source = await decodeAbi3Body(body, context);
    source.preprocessing = { ...context, remaps: [{physical: 'MB1', activates: 'LF3'}] };
    const compiled = await compileNativeAbi3(source);
    // Forge the remapped menu signal as a digital gate, recomputing the correct
    // program hash. This value would otherwise look like a valid remapped input.
    compiled.body[92] = 3;
    compiled.body[93] = 0x10;
    await resign(compiled.body);
    await expect(decodeAbi3Body(compiled.body, source.preprocessing)).rejects.toThrow(/menu-owned input/);
  });

  it('rejects wrong schema, tag, noncanonical field lengths, missing and trailing wrapper bytes', async () => {
    const compiled = await compileNativeAbi3(await decodeAbi3Body(bytes(vectors.base), context));
    for (const offset of [0, 1, 2, 3, 4]) {
      const wrong = compiled.wrapper.slice();
      wrong[offset] = wrong[offset]! ^ 1;
      expect(() => unwrapAbi3Body(wrong)).toThrow();
    }
    expect(() => unwrapAbi3Body(compiled.wrapper.slice(0, -1))).toThrow();
    expect(() => unwrapAbi3Body(Uint8Array.from([...compiled.wrapper, 0]))).toThrow();
  });
});
