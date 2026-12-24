import { describe, expect, it } from 'vitest';
import { AuthoringManifestError, decodeAuthoringManifest, encodeAuthoringManifest } from './authoring-manifest.js';
import { encodeCompletePackage } from './package-body.js';
import { blob, scalar } from './package-fields.js';
import { encodeFrame } from './framing.js';
import { packageFields } from './complete-package-codec.js';
import { createRichProfileStoreReadExchange } from './reads.js';
import { completePackageCapabilities, hasRichPackageCapability, requireRichPackageCapability } from './complete-package-observation.js';
import { createCompletePackageExchange, inspectCompletePackageBytes,
  prepareCompletePackageStatus } from './complete-package.js';
import { richGlyphWireLimits } from './rich-limits.js';

const name = (slot: number, displayName: string) => ({ slot, displayName });
const minimum = Uint8Array.of(1, 1, 0, 0, 0, 1, 65);
const maxNames = Array.from({ length: 28 }, (_, index) => name(index, 'x'.repeat(index >= 26 ? 13 : 12)));
const maximum = encodeAuthoringManifest(maxNames);

describe('authoring manifest1', () => {
  it('keeps minimum, maximum, sparse masks and repeated names exact', () => {
    expect(encodeAuthoringManifest([name(0, 'A')])).toEqual(minimum);
    const slots = [name(1, '\uFEFF e\u0301 '), name(13, '猫'), name(27, '猫')];
    const sparse = encodeAuthoringManifest([...slots].reverse());
    expect([...sparse.subarray(0, 5)]).toEqual([1, 2, 32, 0, 8]);
    expect(decodeAuthoringManifest(sparse)).toEqual(slots);
    expect(maximum.length).toBe(371);
    expect(decodeAuthoringManifest(maximum)).toEqual(maxNames);
    expect(decodeAuthoringManifest(encodeAuthoringManifest([name(8, '😀'.repeat(16))]))).toEqual([name(8, '😀'.repeat(16))]);
  });

  it('reports exact per-name and aggregate UTF-8 budgets', () => {
    const tooLong = [name(4, '😀'.repeat(16) + 'X')];
    expect(() => encodeAuthoringManifest(tooLong)).toThrow(expect.objectContaining({ code: 'NAME_TOO_LONG', budget: {
      slot: 4, nameBytes: 65, maxNameBytes: 64, totalMetadataBytes: 71, maxMetadataBytes: 371, remainingAggregateBytes: 300,
    } }));
    const overflow = maxNames.map((row, index) => index === 0 ? name(row.slot, row.displayName + 'x') : row);
    expect(() => encodeAuthoringManifest(overflow)).toThrow(expect.objectContaining({ code: 'AUTHORING_BUDGET_EXCEEDED', budget: {
      maxNameBytes: 64, totalMetadataBytes: 372, maxMetadataBytes: 371, remainingAggregateBytes: -1,
    } }));
    expect(() => decodeAuthoringManifest(Uint8Array.of(...maximum, 1))).toThrow(expect.objectContaining({ code: 'AUTHORING_BUDGET_EXCEEDED' }));
  });

  it('rejects malformed bytes and names instead of changing their meaning', () => {
    for (const value of ['', '\0', '\uD800']) {
      const code = value === '' ? 'NAME_EMPTY' : value === '\0' ? 'NAME_NUL' : 'NAME_UTF8';
      expect(() => encodeAuthoringManifest([name(0, value)])).toThrow(expect.objectContaining({ code }));
    }
    for (const invalid of [[0x80], [0xC0, 0xAF], [0xED, 0xA0, 0x80], [0xF4, 0x90, 0x80, 0x80]])
      expect(() => decodeAuthoringManifest(Uint8Array.of(1, 8, 0, 0, 0, invalid.length, ...invalid))).toThrow(expect.objectContaining({ code: 'NAME_UTF8' }));
    expect(() => encodeAuthoringManifest([name(0, 'a'), name(0, 'b')])).toThrow(expect.objectContaining({ code: 'MANIFEST_SLOT_MASK' }));
    expect(() => decodeAuthoringManifest(Uint8Array.of(1, 0, 0, 0, 16))).toThrow(expect.objectContaining({ code: 'MANIFEST_SLOT_MASK' }));
    expect(() => decodeAuthoringManifest(Uint8Array.of(...minimum, 0))).toThrow(expect.objectContaining({ code: 'MANIFEST_TRAILING_BYTES' }));
    expect(() => decodeAuthoringManifest(minimum.subarray(0, 6))).toThrow(expect.objectContaining({ code: 'MANIFEST_EXTENT' }));
  });

  it('retains exact opaque metadata in a diagnostic for unknown versions', () => {
    const bytes = Uint8Array.of(127, 0, 0xFF);
    let error: unknown;
    try { decodeAuthoringManifest(bytes); } catch (caught) { error = caught; }
    bytes.fill(0);
    expect(error).toBeInstanceOf(AuthoringManifestError);
    expect(error).toMatchObject({ code: 'UNKNOWN_AUTHORING_VERSION', metadata: [127, 0, 255] });
  });
});

const max32 = 0xffffffff;
const token = 0xffffffffffffffffn;
const native = Uint8Array.of(71,78,80,53,3,0,3,0,...new Uint8Array(192));
const packageInput = { name: 'Rich profile', rank: 0, plate: 4, backends: [1, 2, 3, 7], nativeBody: native, remaps: [], socd: [] };
const frame = (payload: readonly number[]) => encodeFrame(Uint8Array.of(9, ...payload));

describe('PackageBody and ABI3 capabilities', () => {
  it('retains v1 bytes and adds only v2 version and tag7', async () => {
    const legacy = encodeCompletePackage(packageInput);
    const rich = encodeCompletePackage({ ...packageInput, authoringMetadata: minimum });
    expect(rich).toEqual(Uint8Array.of(8, 2, ...legacy.subarray(2), ...blob(7, minimum)));
    expect(inspectCompletePackageBytes(legacy)).toMatchObject({ version: 1, nativeBody: Array.from(native) });
    expect(inspectCompletePackageBytes(rich)).toMatchObject({ version: 2, authoringMetadata: Array.from(minimum) });
    for (const invalid of [Uint8Array.of(8, 2, ...legacy.subarray(2)), Uint8Array.of(...legacy, ...blob(7, minimum)),
      Uint8Array.of(...rich, ...blob(7, minimum)), Uint8Array.of(...rich, ...scalar(8, 1))])
      expect(() => inspectCompletePackageBytes(invalid)).toThrow();
  });

  it('admits the exact v2 wire maxima and keeps v1 bounds', async () => {
    // This fills the scanner limits independently of source/package approval.
    const rgb = [...Array.from({ length: 60 }, () => blob(1, [8, 1, ...scalar(2, max32)])).flat(), ...scalar(2, max32), 24, 5, ...scalar(4, 255)];
    const mode = [...blob(1, new Uint8Array(17).fill(82)), ...Array.from({ length: 10 }, () => blob(2, [8, 60, 16, 60, 24, 5])).flat(),
      ...Array.from({ length: 60 }, () => blob(3, [8, 60, 16, 60])).flat(), ...blob(4, [60, 60, 60, 60]), 40, 4,
      ...blob(6, new Uint8Array(15).fill(10)), ...blob(7, new Uint8Array(7).fill(45))];
    const rich = Uint8Array.of(8, 2, ...blob(2, new Uint8Array(32).fill(83)), ...scalar(3, max32), ...blob(4, mode),
      ...blob(5, Uint8Array.of(...native, ...new Uint8Array(3336-native.length))), ...blob(6, rgb), ...blob(7, maximum));
    expect(rich.length).toBe(richGlyphWireLimits.packageBodyBytes);
    expect(inspectCompletePackageBytes(rich).nativeBody.length).toBe(3336);
    expect(() => inspectCompletePackageBytes(Uint8Array.of(...rich, 1))).toThrow('PackageBody extent');
  });
  it('accepts only the beta STATUS capability set', () => {
    const protocol = 4;
      const status = (fields: Record<number, number> = {}) => frame(Object.entries({ 1: protocol, 2: 1, 3: 1, 4: 5, 38: 42, 221: 2,
        ...fields }).flatMap(([tag, value]) => scalar(Number(tag), value)));
      const prepare = () => createCompletePackageExchange(prepareCompletePackageStatus(1n, protocol));
    const caps = completePackageCapabilities();
    const observed = prepare().accept(status(caps))!;
    expect(observed.capabilities).toMatchObject({capabilityVersion:4, capabilityBits:15359});
    expect(() => requireRichPackageCapability(observed,371)).not.toThrow();
    expect(() => requireRichPackageCapability(observed,372)).toThrow();
    expect(hasRichPackageCapability({...observed})).toBe(false);
    for(const bad of [{218:3}, {238:16383}, {238:13311}, {231:265}, {243:372}])
      expect(() => prepare().accept(status({...caps,...bad}))).toThrow('capability');
  });
});

describe('guarded rich READ24', () => {
  const guards = { incarnation: 42, generation: 12, configCrc: 11, id: 3, revision: 5 };
  const read = () => createRichProfileStoreReadExchange(9n, guards);
  const sha = new Uint8Array(32).fill(23);
  const success = (overrides: Partial<typeof guards> = {}) => {
    const g = { ...guards, ...overrides };
    return [...scalar(1, 2), ...scalar(2, 9), ...scalar(3, 1), ...scalar(4, g.generation), ...scalar(5, g.id), ...scalar(6, g.revision),
      ...blob(9, [8, 5, ...blob(8, native)]), ...scalar(10, g.configCrc), ...scalar(32, 2), ...scalar(38, g.incarnation)];
  };
  const tail = (metadata?: Uint8Array, digest = sha, format = metadata ? 3 : 2) => [...scalar(218, metadata ? 2 : 1),
    ...(metadata ? blob(219, metadata) : []), ...blob(220, digest), ...scalar(221, format)];

  it('encodes canonical ordered guards, including exact 49-byte upper bound and omitted zero CRC', () => {
    const allMax = createRichProfileStoreReadExchange(token, { incarnation: max32, generation: max32, configCrc: max32, id: max32, revision: max32 });
    expect(allMax.request.payload.length).toBe(49);
    expect(allMax.request.frame.length).toBe(52);
    const fields = (configCrc: number) => packageFields(Uint8Array.from(createRichProfileStoreReadExchange(9n, { ...guards, configCrc }).request.payload));
    expect(fields(11).map(field => [field.tag, field.value])).toEqual([[1, 2n], [2, 9n], [3, 3n], [4, 12n], [5, 3n], [6, 5n], [13, 11n], [21, 42n], [24, 1n]]);
    expect(fields(0).map(field => field.tag)).not.toContain(13);
    expect(() => createRichProfileStoreReadExchange(0n, guards)).toThrow('nonzero uint64');
    expect(() => createRichProfileStoreReadExchange(9n, { ...guards, revision: 0 })).toThrow('nonzero observation guards');
  });

  it('preserves exact record2 ABSENT, record3 PRESENT and opaque bytes', () => {
    const legacy = read().accept(frame([...success(), ...tail()]))!;
    expect(legacy).toMatchObject({ authoringState: 'absent', recordFormat: 2, recordSha256: Array.from(sha) });
    for (const meta of [minimum, Uint8Array.of(127, 0, 255)]) {
      const exchange = read(), wire = frame([...success(), ...tail(meta)]);
      expect(exchange.accept(wire.subarray(0, 9))).toBeUndefined();
      const observed = exchange.accept(wire.subarray(9))!;
      exchange.finish();
      expect(observed).toMatchObject({ authoringState: 'present', recordFormat: 3, authoringMetadata: Array.from(meta),
        recordSha256: Array.from(sha), profile: { schemaVersion: 5, body: Array.from(native) } });
    }
  });

  it('fails closed for an ordinary response, stale guards, malformed tail or oversize frame', () => {
    const check = (payload: readonly number[]) => read().accept(frame(payload));
    expect(() => check(success())).toThrow(expect.objectContaining({ code: 'INCOMPATIBLE_RESPONSE' }));
    for (const key of ['id', 'incarnation', 'revision', 'generation', 'configCrc'] as const)
      expect(() => check([...success({ [key]: guards[key] + 1 }), ...tail(minimum)])).toThrow('complete saved observation');
    const conflict = [8, 2, 16, 9, 24, 6, 32, 13, 40, 3, 48, 5, ...scalar(32, 2), ...scalar(38, 42)];
    expect(() => check(conflict)).toThrow(expect.objectContaining({ code: 'RICH_READ_REFUSED' }));
    for (const invalid of [tail(minimum, sha, 2), tail(undefined, sha, 3), tail(Uint8Array.of()), tail(minimum, sha.subarray(0, 31)),
      [...tail(minimum), ...scalar(221, 3)], [...scalar(221, 3), ...tail(minimum)], tail(new Uint8Array(372))])
      expect(() => check([...success(), ...invalid])).toThrow();
    expect(() => read().accept(new Uint8Array(3834).fill(1))).toThrow('Partial frame exceeds');
  });
});
