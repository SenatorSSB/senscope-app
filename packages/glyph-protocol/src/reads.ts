import {hasManagedNativeWireExtent} from './native-wire.js';
import { FrameDecoder, encodeFrame } from './framing.js';
import { authoringManifestLimits } from './authoring-manifest.js';
import { richGlyphWireLimits } from './rich-limits.js';
import { exactObject } from './complete-package-codec.js';
export type Bytes = readonly number[];
export type ProtocolCode = 'WRONG_COMMAND' | 'WRONG_TOKEN' | 'UNSUPPORTED_PROTOCOL' | 'WRONG_IDENTITY' | 'MALFORMED_RESPONSE' | 'INCOMPATIBLE_RESPONSE' | 'UNCORRELATED_ERROR' | 'EXTRA_RESPONSE' | 'TRUNCATED_FRAME' | 'RICH_READ_REFUSED';
export class ReadProtocolError extends Error {
    constructor(readonly code: ProtocolCode, message: string) { super(message); this.name = 'ReadProtocolError'; }
}
function reject(code: ProtocolCode, message: string): never { throw new ReadProtocolError(code, message); }
const check = (ok: unknown, message: string): void => { if (!ok)
    reject('MALFORMED_RESPONSE', message); };
export const ownBytes = (bytes: Uint8Array): Bytes => Object.freeze(Array.from(bytes));
const MAX64 = (1n << 64n) - 1n;
function token(value: bigint): bigint { if (typeof value !== 'bigint' || value <= 0n || value > MAX64)
    throw new TypeError('A nonzero uint64 token is required.'); return value; }
function uint32(value: number, label: string): number { if (!Number.isSafeInteger(value) || value < 0 || value > 0xffffffff)
    throw new TypeError(label + ' must be uint32.'); return value; }
function encodeVarint(input: bigint): number[] { let value = input; const bytes: number[] = []; do {
    const low = Number(value & 127n);
    value >>= 7n;
    bytes.push(value ? low | 128 : low);
} while (value); return bytes; }
function scalar(field: number, value: bigint): number[] { return value === 0n ? [] : [...encodeVarint(BigInt(field) * 8n), ...encodeVarint(value)]; }
type Field = Readonly<{
    wire: 0;
    value: bigint;
}> | Readonly<{
    wire: 2;
    value: Uint8Array;
}>;
type Fields = Map<number, Field[]>;
type Rule = Readonly<{
    wire: 0 | 2;
    kind: 'u32' | 'u64' | 'bool' | 'bytes';
    repeated?: boolean;
    max?: number;
}>;
const U32: Rule = { wire: 0, kind: 'u32' }, U64: Rule = { wire: 0, kind: 'u64' }, BOOL: Rule = { wire: 0, kind: 'bool' }, BLOB: Rule = { wire: 2, kind: 'bytes' };
const responseRules: Readonly<Record<number, Rule>> = { 1: U32, 2: U64, 3: U32, 4: U64, 5: U32, 6: U64, 7: U32, 8: { ...BLOB, repeated: true, max: 8 }, 9: BLOB, 10: U64, 11: BLOB, 12: U64, 13: U64, 14: U64, 15: U32, 16: U32, 17: U64, 18: U64, 19: U64, 20: U32, 21: BOOL, 22: U32, 23: U32, 24: U32, 25: U32, 26: U32, 27: U32, 28: U32, 29: U32, 30: BOOL, 31: U64, 32: U32, 33: BOOL, 34: BOOL, 35: BOOL, 36: U32, 37: BOOL, 38: U32, 39: U32, 40: BOOL, 41: U32, 42: U32, 43: U32, 44: U32, 45: U32, 46: U32, 47: U32, 48: U32, 49: U32, 50: U32, 51: U32 };
const entryRules: Readonly<Record<number, Rule>> = { 1: U32, 2: U64, 3: BLOB, 4: U32, 5: U32, 6: U32 };
const profileRules: Readonly<Record<number, Rule>> = { 1: U32, 8: BLOB };
function fields(bytes: Uint8Array, rules: Readonly<Record<number, Rule>>, canonical = false): Fields {
    check(bytes.length <= 8192, 'Protobuf payload exceeds8192 bytes.');
    const result: Fields = new Map();
    let at = 0, priorTag = 0;
    const read = (): bigint => { let value = 0n; for (let i = 0; i < 10; ++i) {
        check(at < bytes.length, 'Truncated protobuf varint.');
        const byte = bytes[at++]!;
        check(i < 9 || byte <= 1, 'Protobuf uint64 overflow.');
        value |= BigInt(byte & 127) << BigInt(i * 7);
        if (byte < 128) {
            check(!canonical || i === 0 || byte !== 0, 'Nonminimal protobuf varint.');
            return value;
        }
    } return reject('MALFORMED_RESPONSE', 'Unterminated protobuf varint.'); };
    while (at < bytes.length) {
        const key = read(), tag = key >> 3n, wire = Number(key & 7n);
        check(tag > 0n && tag <= 0x1fffffffn, 'Invalid protobuf field number.');
        const number = Number(tag), rule = rules[number];
        check(!canonical || number > priorTag, 'Duplicate or unordered protobuf field.');
        priorTag = number;
        if (!rule)
            reject('INCOMPATIBLE_RESPONSE', 'Unknown protobuf field ' + number + '.');
        check(wire === rule.wire, 'Wrong wire type for field ' + number + '.');
        check(rule.repeated || !result.has(number), 'Duplicate singular field ' + number + '.');
        let field: Field;
        if (wire === 0) {
            const value = read();
            check(!canonical || value !== 0n, 'Unexpected explicit protobuf default.');
            check(rule.kind !== 'u32' || value <= 0xffffffffn, 'uint32 overflow.');
            check(rule.kind !== 'bool' || value <= 1n, 'Invalid protobuf boolean.');
            field = { wire: 0, value };
        }
        else {
            const length = read();
            check(length <= BigInt(bytes.length - at), 'Truncated protobuf byte field.');
            const count = Number(length);
            field = { wire: 2, value: bytes.slice(at, at + count) };
            at += count;
        }
        const list = result.get(number) ?? [];
        check(!rule.max || list.length < rule.max, 'Repeated field exceeds its bound.');
        list.push(field);
        result.set(number, list);
    }
    return result;
}
const integer = (map: Fields, field: number): bigint => { const found = map.get(field)?.[0]; return found?.wire === 0 ? found.value : 0n; };
const number = (map: Fields, field: number): number => Number(integer(map, field));
const blob = (map: Fields, field: number): Uint8Array | undefined => { const found = map.get(field)?.[0]; return found?.wire === 2 ? found.value : undefined; };
function text(raw: Uint8Array | undefined, maximum: number): string { if (!raw)
    return ''; check(raw.length <= maximum, 'UTF-8 field exceeds its source byte bound.'); let value: string; try {
    value = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(raw);
}
catch {
    return reject('MALFORMED_RESPONSE', 'Malformed UTF-8.');
} check(!value.includes('\0'), 'NUL in source string.'); return value; }
export type WireRequest = Readonly<{
    operation: 'IDENTITY' | 'STATUS' | 'LIST' | 'READ';
    command: 9 | 10;
    token: bigint;
    payload: Bytes;
    frame: Bytes;
}>;
export type DecodedRecord = Readonly<{
    command: number;
    payload: Bytes;
}>;
export interface ReadExchange<T> {
    readonly request: WireRequest;
    accept(chunk: Uint8Array): T | undefined;
    finish(): void;
    records(): readonly DecodedRecord[];
    pendingBytes(): number;
}
function exchange<T>(operation: WireRequest['operation'], command: 9 | 10, requestToken: bigint, payload: Uint8Array, parse: (payload: Uint8Array) => T,
    maximumFrameBytes?: number): ReadExchange<T> {
    const request = Object.freeze({ operation, command, token: requestToken, payload: ownBytes(payload), frame: ownBytes(encodeFrame(Uint8Array.from([command, ...payload]))) });
    const decoder = new FrameDecoder(maximumFrameBytes === undefined ? undefined : maximumFrameBytes - 1);
    const captured: DecodedRecord[] = [];
    let response: T | undefined, failed = false;
    const stop = (cause: unknown): never => { failed = true; decoder.invalidate(); if (cause instanceof ReadProtocolError)
        throw cause; return reject('MALFORMED_RESPONSE', cause instanceof Error ? cause.message : 'Malformed serial response.'); };
    return Object.freeze({ request, accept(chunk: Uint8Array): T | undefined { if (failed)
            return reject('MALFORMED_RESPONSE', 'Exchange is invalidated.'); try {
            decoder.feed(chunk, record => { captured.push(Object.freeze({ command: record[0]!, payload: ownBytes(record.slice(1)) })); if (response !== undefined)
                reject('EXTRA_RESPONSE', 'An extra complete response invalidated this exchange.'); if (record[0] === 5) {
                const message = text(record.slice(1), 8192);
                check(message.length > 0, 'Empty command5 diagnostic.');
                reject('UNCORRELATED_ERROR', 'Uncorrelated device error: ' + message);
            } if (record[0] !== command)
                reject('WRONG_COMMAND', 'Response command differs from the sole pending read.'); response = parse(record.slice(1)); });
            if (response !== undefined && decoder.pendingBytes)
                reject('EXTRA_RESPONSE', 'A partial extra response followed the expected response.');
            return response;
        }
        catch (cause) {
            return stop(cause);
        } }, finish(): void { try {
            decoder.finish();
            if (response === undefined)
                reject('TRUNCATED_FRAME', 'No complete response was received.');
        }
        catch (cause) {
            failed = true;
            if (cause instanceof ReadProtocolError)
                throw cause;
            reject('TRUNCATED_FRAME', 'A partial frame ended before completion.');
        } }, records: () => Object.freeze(captured.slice()), pendingBytes: () => decoder.pendingBytes });
}
export type RuntimeIdentity = Readonly<{
    kind: 'identity';
    protocolVersion: 1;
    token: bigint;
    backend: 8;
    context: 'configurator' | 'recovery';
    wholeSet?: Readonly<{ stickClicks: boolean; animatedKeys: boolean }>;
    persistentIdentity: Readonly<{
        available: false;
        reason: string;
    }>;
    payload: Bytes;
}>;
export function createRuntimeIdentityExchange(value: bigint): ReadExchange<RuntimeIdentity> {
    const requestToken = token(value), payload = new Uint8Array(16);
    payload.set([0xa5, 0x47, 0x52, 0x49, 1, 1, 16, 0]);
    new DataView(payload.buffer).setBigUint64(8, requestToken, true);
    return exchange('IDENTITY', 10, requestToken, payload, raw => {
        check(raw.length === 72, 'Runtime Identity response must have 72 bytes.');
        check(raw[0] === 0xa5 && raw[1] === 0x47 && raw[2] === 0x52 && raw[3] === 0x49, 'Runtime Identity magic mismatch.');
        if (raw[4] !== 1) reject('UNSUPPORTED_PROTOCOL', 'Runtime Identity protocol must be 1.');
        check(raw[5] === 2 && raw[6] === 72 && raw[7] === 0, 'Runtime Identity kind/extent mismatch.');
        if (new DataView(raw.buffer, raw.byteOffset, raw.byteLength).getBigUint64(8, true) !== requestToken)
            reject('WRONG_TOKEN', 'Runtime Identity token mismatch.');
        // Only the listed complete-set contracts authorize an upload. Historical
        // captures remain readable for offline inspection.
        const matches = (marker: number[]) => marker.every((v,i) => raw[18+i] === v);
        const animatedKeys = matches([2, 3, 5, 1, 7, 0]);
        const stickClicks = animatedKeys || matches([2, 3, 5, 1, 3, 0]);
        const wholeSet = stickClicks || matches([2, 3, 5, 1, 1, 0]);
        const expanded = wholeSet || matches([1, 3, 4, 4, 0xff, 0x3f]);
        if (raw[17] !== 8 || (raw[16] !== 2 && raw[16] !== 3) || raw.subarray(expanded ? 24 : 18).some(Boolean))
            reject('WRONG_IDENTITY', 'Unsupported Configurator or recovery identity.');
        return Object.freeze({ kind: 'identity' as const, protocolVersion: 1 as const, token: requestToken,
            backend: 8 as const, context: raw[16] === 2 ? 'configurator' as const : 'recovery' as const,
            ...(wholeSet ? { wholeSet: Object.freeze({ stickClicks, animatedKeys }) } : {}),
            persistentIdentity: Object.freeze({ available: false as const,
                reason: 'Configurator context supplies no build/store/active-profile identity.' }), payload: ownBytes(raw) });
    });
}
export type Capacity = Readonly<{
    totalBytes: bigint;
    usedBytes: bigint;
    freeBytes: bigint;
    blockBytes: number;
    programBytes: number;
    reservedBytes: bigint;
    protectedBytes: bigint;
    stagingBytes: bigint;
    admissibleProfiles: number;
    mutationFeasible: boolean;
    geometryAvailable: boolean;
    derivedAvailability: 'not-attested';
}>;
export type StoreCommon = Readonly<{
    protocolVersion: 2;
    token: bigint;
    status: number;
    storeIncarnation: number;
    storeGeneration: bigint;
    configGeneration: bigint;
    diagnostic: string;
    recoveryFlags: number;
    mutationProtocolVersion: 2;
    transactionTokenHighWater: bigint;
    capacity: Capacity;
    payload: Bytes;
}>;
export type StoreStatus = StoreCommon & Readonly<{
    kind: 'status';
    ready: boolean;
}>;
export type DirectoryEntry = Readonly<{
    profileId: number;
    revision: bigint;
    name: string;
    displayRank: number;
    payloadVersion: number;
    health: 'uninspected';
}>;
export type StorePage = StoreCommon & Readonly<{
    kind: 'list';
    cursor: number;
    nextCursor: number;
    entries: readonly DirectoryEntry[];
}>;
export type StoreRead = StoreCommon & Readonly<{
    kind: 'read';
    profileId: number;
    revision: bigint;
    profile: Readonly<{
        schemaVersion: number;
        wrapper: Bytes;
        body: Bytes | undefined;
    }> | undefined;
}>;
const retired = [25, 26, 27, 28, 29, 30, 33, 34, 35, 36, 37, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51] as const;
function common(raw: Uint8Array, requestToken: bigint, map = fields(raw, responseRules)): {
    map: Fields;
    common: StoreCommon;
} {
    if (number(map, 1) !== 2)
        reject('UNSUPPORTED_PROTOCOL', 'ProfileStore protocol must be2.');
    if (integer(map, 2) !== requestToken)
        reject('WRONG_TOKEN', 'ProfileStore full request token mismatch.');
    check(number(map, 3) >= 1 && number(map, 3) <= 11, 'Invalid ProfileStore status.');
    if (number(map, 32) !== 2 || retired.some(field => integer(map, field) !== 0n) || integer(map, 23) !== 0n || integer(map, 24) !== 0n)
        reject('INCOMPATIBLE_RESPONSE', 'ProfileStore response advertises incompatible candidate/instrumentation/read shape.');
    const capacity: Capacity = Object.freeze({ totalBytes: integer(map, 12), usedBytes: integer(map, 13), freeBytes: integer(map, 14), blockBytes: number(map, 15), programBytes: number(map, 16), reservedBytes: integer(map, 17), protectedBytes: integer(map, 18), stagingBytes: integer(map, 19), admissibleProfiles: number(map, 20), mutationFeasible: integer(map, 21) === 1n, geometryAvailable: integer(map, 15) !== 0n, derivedAvailability: 'not-attested' });
    return { map, common: Object.freeze({ protocolVersion: 2, token: requestToken, status: number(map, 3), storeIncarnation: number(map, 38), storeGeneration: integer(map, 4), configGeneration: integer(map, 10), diagnostic: text(blob(map, 11), 96), recoveryFlags: number(map, 22), mutationProtocolVersion: 2, transactionTokenHighWater: integer(map, 31), capacity, payload: ownBytes(raw) }) };
}
function storeRequest(requestToken: bigint, operation: 1 | 2 | 3, extra: number[] = []): Uint8Array { return Uint8Array.from([...scalar(1, 2n), ...scalar(2, requestToken), ...scalar(3, BigInt(operation)), ...extra]); }
export function createProfileStoreStatusExchange(value: bigint): ReadExchange<StoreStatus> {
    const requestToken = token(value);
    return exchange('STATUS', 9, requestToken, storeRequest(requestToken, 1), raw => { const parsed = common(raw, requestToken), map = parsed.map; check(!map.has(8) && !map.has(9) && integer(map, 5) === 0n && integer(map, 6) === 0n && integer(map, 7) === 0n, 'Unexpected STATUS profile/page shape.'); if (parsed.common.status === 1)
        check(parsed.common.storeIncarnation !== 0, 'Successful STATUS has no store incarnation.'); return Object.freeze({ ...parsed.common, kind: 'status' as const, ready: parsed.common.status === 1 && parsed.common.storeIncarnation !== 0 && parsed.common.recoveryFlags === 0 }); });
}
export function createProfileStoreListExchange(value: bigint, cursorValue = 0): ReadExchange<StorePage> {
    const requestToken = token(value), cursor = uint32(cursorValue, 'Page cursor');
    if (cursor > 64)
        throw new TypeError('Page cursor exceeds64.');
    return exchange('LIST', 9, requestToken, storeRequest(requestToken, 2, [...scalar(7, BigInt(cursor)), ...scalar(8, 8n)]), raw => {
        const parsed = common(raw, requestToken), map = parsed.map;
        check(!map.has(9) && integer(map, 5) === 0n && integer(map, 6) === 0n, 'Unexpected LIST profile shape.');
        const entries: DirectoryEntry[] = [];
        for (const field of map.get(8) ?? []) {
            check(field.wire === 2, 'Invalid directory entry type.');
            const e = fields((field as {
                wire: 2;
                value: Uint8Array;
            }).value, entryRules), profileId = number(e, 1), revision = integer(e, 2), payloadVersion = number(e, 5);
            check(profileId > 0 && revision > 0n && payloadVersion > 0 && integer(e, 6) === 0n, 'Invalid or inspected directory entry.');
            check(!entries.some(entry => entry.profileId === profileId), 'Duplicate directory ID on page.');
            entries.push(Object.freeze({ profileId, revision, name: text(blob(e, 3), 32), displayRank: number(e, 4), payloadVersion, health: 'uninspected' }));
        }
        const nextCursor = number(map, 7);
        check(cursor + entries.length <= 64, 'Directory exceeds64 entries.');
        check(nextCursor === 0 || (entries.length > 0 && nextCursor === cursor + entries.length && nextCursor > cursor && nextCursor < 64), 'Malformed/non-progressing LIST cursor.');
        if (parsed.common.status !== 1)
            check(entries.length === 0 && nextCursor === 0, 'Failed LIST contains directory data.');
        return Object.freeze({ ...parsed.common, kind: 'list' as const, cursor, nextCursor, entries: Object.freeze(entries) });
    });
}
export function createProfileStoreReadExchange(value: bigint, profileIdValue: number): ReadExchange<StoreRead> {
    const requestToken = token(value), profileId = uint32(profileIdValue, 'Profile ID');
    if (!profileId)
        throw new TypeError('Profile ID must be nonzero.');
    return exchange('READ', 9, requestToken, storeRequest(requestToken, 3, scalar(5, BigInt(profileId))), raw => { const parsed = common(raw, requestToken), map = parsed.map; check(!map.has(8) && integer(map, 7) === 0n, 'Unexpected READ page shape.'); let profile: StoreRead['profile']; const wrapper = blob(map, 9); if (parsed.common.status === 1) {
        check(Boolean(wrapper), 'Successful READ lacks its profile payload.');
        check(number(map, 5) === profileId && integer(map, 6) > 0n, 'Successful READ returned wrong/empty profile identity.');
        const p = fields(wrapper!, profileRules), schemaVersion = number(p, 1);
        check(schemaVersion > 0, 'Profile schema is missing.');
        const body = blob(p, 8);
        profile = Object.freeze({ schemaVersion, wrapper: ownBytes(wrapper!), body: body === undefined ? undefined : ownBytes(body) });
    }
    else
        check(!wrapper, 'Failed READ unexpectedly contains a profile.'); return Object.freeze({ ...parsed.common, kind: 'read' as const, profileId: number(map, 5), revision: integer(map, 6), profile }); });
}

export type RichReadGuards = Readonly<{ incarnation: number; generation: number; configCrc: number; id: number; revision: number }>;
export type RichStoreRead = StoreRead & Readonly<{
    status: 1;
    profile: Readonly<{ schemaVersion: 5; wrapper: Bytes; body: Bytes }>;
    recordSha256: Bytes;
}> & (Readonly<{ authoringState: 'absent'; authoringMetadata: undefined; recordFormat: 2 }> |
       Readonly<{ authoringState: 'present'; authoringMetadata: Bytes; recordFormat: 3 }>);

const richRules: Readonly<Record<number, Rule>> = {
    1: U32, 2: U64, 3: U32, 4: U32, 5: U32, 6: U32, 9: BLOB, 10: U32, 11: BLOB, 22: U32, 32: U32, 38: U32,
    218: U32, 219: BLOB, 220: BLOB, 221: U32,
};

/** Opt-in managed READ binds the current record to the entire saved observation. */
export function createRichProfileStoreReadExchange(value: bigint, guards: RichReadGuards): ReadExchange<RichStoreRead> {
    exactObject(guards, ['incarnation', 'generation', 'configCrc', 'id', 'revision']);
    const requestToken = token(value);
    const incarnation = uint32(guards.incarnation, 'Store incarnation');
    const generation = uint32(guards.generation, 'Store generation');
    const configCrc = uint32(guards.configCrc, 'Config CRC');
    const id = uint32(guards.id, 'Profile ID');
    const revision = uint32(guards.revision, 'Profile revision');
    if (!incarnation || !generation || !id || !revision) throw new TypeError('Rich READ requires nonzero observation guards.');
    // A zero CRC is valid and has its canonical omitted scalar encoding.
    const payload = storeRequest(requestToken, 3, [...scalar(4, BigInt(generation)), ...scalar(5, BigInt(id)),
        ...scalar(6, BigInt(revision)), ...scalar(13, BigInt(configCrc)), ...scalar(21, BigInt(incarnation)), ...scalar(24, 1n)]);
    const limits = richGlyphWireLimits;
    const result = exchange<RichStoreRead>('READ', 9, requestToken, payload, raw => {
        check(raw.length <= limits.readResponseBytes, 'Rich READ response exceeds its raw bound.');
        const map = fields(raw, richRules, true), parsed = common(raw, requestToken, map).common;
        if (parsed.status !== 1) {
            check([2, 6, 8].includes(parsed.status) && [9, 218, 219, 220, 221].every(tag => !map.has(tag)), 'Invalid rich READ refusal.');
            reject('RICH_READ_REFUSED', `Glyph refused the guarded rich READ with status ${parsed.status}.`);
        }
        check(number(map, 5) === id && number(map, 6) === revision && parsed.storeIncarnation === incarnation &&
            parsed.storeGeneration === BigInt(generation) && parsed.configGeneration === BigInt(configCrc) &&
            !map.has(11) && parsed.recoveryFlags === 0, 'Rich READ does not match the complete saved observation.');
        const sha = blob(map, 220), metadata = blob(map, 219);
        const state = number(map, 218), format = number(map, 221);
        if (!sha || sha.length !== 32 || (format === 2 ? state !== 1 || map.has(219) :
            format !== 3 || state !== 2 || !metadata?.length || metadata.length > authoringManifestLimits.metadataBytes))
            reject('INCOMPATIBLE_RESPONSE', 'Rich READ requires explicit record format, authoring state and a 32-byte whole-record SHA-256.');
        const wrapper = blob(map, 9);
        if (!wrapper || !wrapper.length || wrapper.length > 3341) reject('MALFORMED_RESPONSE', 'Invalid rich READ wrapper extent.');
        const profile = fields(wrapper, profileRules, true), body = blob(profile, 8);
        if (number(profile, 1) !== 5 || !body || !hasManagedNativeWireExtent(body))
            reject('INCOMPATIBLE_RESPONSE', 'Rich READ requires a canonical schema5 native profile.');
        const observation = format === 2 ? { authoringState: 'absent' as const, authoringMetadata: undefined, recordFormat: 2 as const } :
            { authoringState: 'present' as const, authoringMetadata: ownBytes(metadata!), recordFormat: 3 as const };
        return Object.freeze({ ...parsed, ...observation, kind: 'read', status: 1, profileId: id, revision: BigInt(revision),
            profile: Object.freeze({ schemaVersion: 5 as const, wrapper: ownBytes(wrapper), body: ownBytes(body) }), recordSha256: ownBytes(sha) });
    }, limits.readResponseFrameBytes);
    if (payload.length > limits.readRequestBytes || result.request.frame.length > limits.readRequestFrameBytes)
        throw new RangeError('Rich READ request exceeds its wire bound.');
    return result;
}
