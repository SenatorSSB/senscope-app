import { ABI3_INPUTS, type Abi3Preprocessing } from './abi3Model.js';
import { decodeAbi3Body, unwrapAbi3Body } from './abi3Inverse.js';

export interface ManagedGlyphRow {
  readonly remaps: readonly Readonly<{physical: number; activates: number}>[];
  readonly socd: readonly Readonly<{first: number; second: number; policy: number}>[];
}

export function abi3PreprocessingFromRows(row: ManagedGlyphRow): Abi3Preprocessing {
  if (row.socd.length) throw new TypeError('ABI3 requires an empty Config SOCD pair list.');
  const input = (id: number) => {
    const name = ABI3_INPUTS[id - 1];
    if (!Number.isInteger(id) || !name) throw new TypeError('Invalid Config remap input.');
    return name;
  };
  return {mode: 'MODE_ULTIMATE', remaps: row.remaps.map(r => ({
    physical: input(r.physical), activates: r.activates === 0 ? 'none' : input(r.activates),
  })), socd: []};
}

export async function validateManagedGlyphWrapper(wrapper: Uint8Array, row: ManagedGlyphRow):
Promise<{engineAbi: 3; body_bytes: number}> {
  const body = unwrapAbi3Body(wrapper);
  await decodeAbi3Body(body, abi3PreprocessingFromRows(row));
  return {engineAbi: 3, body_bytes: body.length};
}
