/** Manifest1 uses physical wire slots, independent of native identifiers. */
export const authoringManifestLimits = Object.freeze({ version: 1, slots: 28, nameBytes: 64, metadataBytes: 371 });
export type AuthoringManifestSlot = Readonly<{ slot: number; displayName: string }>;
export type AuthoringManifestCode = 'MANIFEST_EXTENT' | 'MANIFEST_SLOT_MASK' | 'MANIFEST_TRAILING_BYTES' |
  'UNKNOWN_AUTHORING_VERSION' | 'NAME_EMPTY' | 'NAME_UTF8' | 'NAME_NUL' | 'NAME_TOO_LONG' | 'AUTHORING_BUDGET_EXCEEDED';
export type AuthoringManifestBudget = Readonly<{
  slot?: number;
  nameBytes?: number;
  totalMetadataBytes?: number;
  remainingAggregateBytes?: number;
  maxNameBytes: number;
  maxMetadataBytes: number;
}>;
export class AuthoringManifestError extends RangeError {
  constructor(readonly code: AuthoringManifestCode, message: string, readonly budget: AuthoringManifestBudget,
    readonly metadata?: readonly number[]) {
    super(message);
    this.name = 'AuthoringManifestError';
  }
}

const limits = authoringManifestLimits;
const headerBytes = 5;
const slotMask = (1 << limits.slots) - 1;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

function refuse(code: AuthoringManifestCode, message: string, totalMetadataBytes?: number,
  slot?: number, nameBytes?: number, metadata?: Uint8Array): never {
  const budget = Object.freeze({ maxNameBytes: limits.nameBytes, maxMetadataBytes: limits.metadataBytes,
    ...(slot === undefined ? {} : { slot }), ...(nameBytes === undefined ? {} : { nameBytes }),
    ...(totalMetadataBytes === undefined ? {} : { totalMetadataBytes, remainingAggregateBytes: limits.metadataBytes - totalMetadataBytes }) });
  const name = slot === undefined ? '' : ` Slot ${slot + 1} has ${nameBytes ?? 'an invalid sequence of'} name bytes (maximum ${limits.nameBytes}).`;
  const aggregate = totalMetadataBytes === undefined ? '' :
    ` Metadata is ${totalMetadataBytes} bytes (maximum ${limits.metadataBytes}, ${budget.remainingAggregateBytes} remaining).`;
  throw new AuthoringManifestError(code, message + name + aggregate, budget, metadata && Object.freeze(Array.from(metadata)));
}

function checkNameBytes(bytes: Uint8Array, total: number, slot: number): string {
  const size = bytes.length;
  if (!size) refuse('NAME_EMPTY', 'Modifier name requires at least one byte.', total, slot, size);
  if (bytes.includes(0)) refuse('NAME_NUL', 'Modifier name contains NUL.', total, slot, size);
  if (size > limits.nameBytes) refuse('NAME_TOO_LONG', 'Modifier name exceeds its byte limit.', total, slot, size);
  try { return decoder.decode(bytes); }
  catch { return refuse('NAME_UTF8', 'Modifier name requires well-formed UTF-8.', total, slot, size); }
}

export function encodeAuthoringManifest(slots: readonly AuthoringManifestSlot[]): Uint8Array {
  if (!Array.isArray(slots) || slots.length < 1 || slots.length > limits.slots)
    refuse('MANIFEST_SLOT_MASK', 'Authoring metadata requires 1–28 declared slots.');
  let mask = 0;
  const names: { slot: number; bytes: Uint8Array }[] = [];
  let total = headerBytes + slots.length;
  for (const { slot, displayName } of slots) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= limits.slots || (mask & (1 << slot)))
      refuse('MANIFEST_SLOT_MASK', 'Declared slots must be distinct integers from 0 to 27.');
    mask |= 1 << slot;
    if (typeof displayName !== 'string') refuse('NAME_UTF8', 'Modifier name must be a string.', undefined, slot);
    const bytes = encoder.encode(displayName);
    // TextEncoder substitutes lone UTF-16 surrogates. Comparing the strict
    // UTF-8 round trip prevents that substitution from entering the manifest.
    if (decoder.decode(bytes) !== displayName) refuse('NAME_UTF8', 'Modifier name requires well-formed UTF-8.', undefined, slot);
    names.push({ slot, bytes });
    total += bytes.length;
  }
  for (const { slot, bytes } of names) checkNameBytes(bytes, total, slot);
  if (total > limits.metadataBytes) refuse('AUTHORING_BUDGET_EXCEEDED', 'Modifier names exceed the aggregate budget.', total);

  const output = new Uint8Array(total);
  output[0] = limits.version;
  new DataView(output.buffer).setUint32(1, mask, true);
  let offset = headerBytes;
  for (const { bytes } of names.sort((a,b) => a.slot - b.slot)) {
    output[offset++] = bytes.length;
    output.set(bytes, offset);
    offset += bytes.length;
  }
  return output;
}

export function decodeAuthoringManifest(bytes: Uint8Array): readonly AuthoringManifestSlot[] {
  if (!(bytes instanceof Uint8Array) || !bytes.length)
    refuse('MANIFEST_EXTENT', 'Authoring metadata requires a nonempty byte sequence.');
  const total = bytes.length;
  if (total > limits.metadataBytes) refuse('AUTHORING_BUDGET_EXCEEDED', 'Modifier names exceed the aggregate budget.', total);
  if (bytes[0] !== limits.version)
    refuse('UNKNOWN_AUTHORING_VERSION', `Unsupported authoring manifest version ${bytes[0]}.`, total, undefined, undefined, bytes);
  if (total < headerBytes) refuse('MANIFEST_EXTENT', 'Authoring slot mask is truncated.', total);

  const mask = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(1, true);
  if (!mask || (mask & ~slotMask)) refuse('MANIFEST_SLOT_MASK', 'Authoring slot mask is empty or has reserved bits.', total);
  const slots: AuthoringManifestSlot[] = [];
  let offset = headerBytes;
  for (let slot = 0; slot < limits.slots; slot++) {
    if (!(mask & (1 << slot))) continue;
    if (offset === total) refuse('MANIFEST_EXTENT', 'Modifier name length is missing.', total, slot);
    const size = bytes[offset++]!;
    const end = offset + size;
    if (end > total) refuse('MANIFEST_EXTENT', 'Modifier name bytes are truncated.', total, slot, size);
    slots.push(Object.freeze({ slot, displayName: checkNameBytes(bytes.subarray(offset, end), total, slot) }));
    offset = end;
  }
  if (offset !== total) refuse('MANIFEST_TRAILING_BYTES', 'Authoring metadata has trailing bytes.', total);
  return Object.freeze(slots);
}
