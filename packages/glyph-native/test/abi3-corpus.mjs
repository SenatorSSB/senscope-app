import './abi3-limits.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { compileNativeAbi3, decodeAbi3Body, decodeAbi3Wrapper } from '../dist/index.js';

const fixture = file => readFile(new URL(`./fixtures/abi3/${file}`, import.meta.url));
const emptyConfig = { mode: 'MODE_ULTIMATE', remaps: [], socd: [] };
const equal = (actual, expected) => assert.deepEqual(Buffer.from(actual), Buffer.from(expected));

for (const name of ['multi', 'last', 'nr', 'sparse', 'fixed']) {
  test(`${name}: authored source and independently decoded wrapper match Glyph`, async () => {
    const [json, body, wrapper] = await Promise.all(['json', 'gnp5', 'pb'].map(ext => fixture(`${name}.${ext}`)));
    const compiled = await compileNativeAbi3(json);
    equal(compiled.body, body);
    equal(compiled.wrapper, wrapper);
    const decoded = await decodeAbi3Wrapper(wrapper, emptyConfig);
    equal((await compileNativeAbi3(decoded)).wrapper, wrapper);
  });
}

for (const [name, length] of [['minimal', 130], ['capacity', 2079], ['maximum', 3336]]) {
  test(`${name}: decode and compile ${length} native bytes`, async () => {
    const body = await fixture(`${name}.gnp5`);
    assert.equal(body.length, length);
    // The preprocessing digest is a row binding; use the independent source's exact remap context.
    const context = name === 'capacity' ? await capacityContext() : emptyConfig;
    const source = await decodeAbi3Body(body, context);
    const result = await compileNativeAbi3(source);
    equal(result.body, body);
    assert.equal(result.wrapper.length, length + 5);
  });
}

async function capacityContext() {
  const bytes = await fixture('capacity-preprocessing.json');
  return JSON.parse(bytes.toString('utf8'));
}

function resign(body) {
  const digest = createHash('sha256').update('Glyph.Native.Program.v3\0').update(body.subarray(0, 60)).update(body.subarray(92)).digest();
  body.set(digest, 60);
  return body;
}

test('structural admission rejects malformed records even with their correct program digest', async () => {
  const minimal = await fixture('minimal.gnp5');
  for (const [offset, value] of [[26, 1], [98, 1], [20, 6], [19, 8], [106, 2], [107, 1], [115, 64]]) {
    const mutated = Buffer.from(minimal);
    mutated[offset] = value;
    await assert.rejects(decodeAbi3Body(resign(mutated), emptyConfig));
  }
  await assert.rejects(decodeAbi3Body(minimal, { ...emptyConfig, remaps: [{ physical: 'RF1', activates: 'RF2' }] }));
  for (let length = 0; length < minimal.length; length++) {
    await assert.rejects(decodeAbi3Body(minimal.subarray(0, length), emptyConfig));
  }
});

test('ABI3 chronological scenario outputs match independent Glyph traces', async () => {
  await import('./abi3-scenario.mjs');
});
