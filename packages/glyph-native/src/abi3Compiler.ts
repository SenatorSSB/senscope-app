import {
  ABI3_AXES, ABI3_DIRECTIONS, ABI3_DPAD, ABI3_GATES, ABI3_INPUTS, ABI3_OUTPUTS, ABI3_POLICIES,
  ABI3_STICKS, ABI3_TRIGGERS, ABI3_X_SOURCES, ABI3_Y_SOURCES,
  type Abi3Bundle, type Abi3Preprocessing, type Abi3Source,
} from './abi3Model.js';
import {checkedAbi3Source, checkAbi3Preprocessing, readAbi3Source} from './abi3Source.js';

const encoder = new TextEncoder();
const PROGRAM_DOMAIN = encoder.encode('Glyph.Native.Program.v3\0');
const PREPROCESSING_DOMAIN = encoder.encode('Glyph.Native.Preprocess.v1\0');
const HEADER_BYTES = 104;
export const ABI3_BODY_LIMIT = 3336;
export const ABI3_WRAPPER_LIMIT = 3341;

export interface Abi3CompileReport {
  bodyBytes: number;
  bodySha256: string;
  wrapperBytes: number;
  wrapperSha256: string;
  programSha256: string;
  preprocessingSha256: string;
  sourceSha256?: string;
  ninePointAssetBytes: number;
  fixedAssetBytes: number;
  effectBytes: number;
  remainingBodyBytes: number;
}

function check(condition: boolean, message: string): asserts condition {
  if (!condition) throw new TypeError('ABI3 ' + message);
}
function position(value: string, names: readonly string[], label: string): number {
  const idx = names.indexOf(value);
  check(idx !== -1, label + ': unknown ' + value);
  return idx;
}
function mask(values: readonly string[], names: readonly string[], label: string): number {
  return values.reduce((bits, value) => bits | (1 << position(value, names, label)), 0);
}
function le16(value: number): number[] { return [value & 255, value >>> 8]; }
function write16(bytes: Uint8Array, offset: number, value: number) {
  bytes[offset] = value;
  bytes[offset + 1] = value >>> 8;
}
function concat(...chunks: Uint8Array[]): Uint8Array {
  const bytes = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}
function hex(bytes: Uint8Array | number[]): string {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}
async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice().buffer));
}
function preprocessingBytes(context: Abi3Preprocessing): Uint8Array {
  const rows = context.remaps.flatMap(row => [
    position(row.physical, ABI3_INPUTS, 'remap source') + 1,
    row.activates === 'none' ? 0 : position(row.activates, ABI3_INPUTS, 'remap destination') + 1,
  ]);
  return concat(PREPROCESSING_DOMAIN, Uint8Array.of(...le16(3), context.remaps.length, ...rows, 0));
}
export function abi3PreprocessingDigest(context: Abi3Preprocessing): Promise<Uint8Array> {
  checkAbi3Preprocessing(context);
  return sha256(preprocessingBytes(context));
}

/** Only an upstream signal is admissible. Every predicate sees its predecessors
 * and gates see the completed predicate list. Static remaps use the first match. */
function encodeSignal(signal: string, predicates: string[], menuTarget: string, label: string): number {
  if (signal === 'true') return 0xffff;
  if (signal === 'false') return 0;
  const separator = signal.indexOf(':');
  const kind = signal.slice(0, separator);
  const name = signal.slice(separator + 1);
  if (kind === 'condition') return 0x3001 + position(name, predicates, label + ' earlier predicate');
  check(kind === 'original' || kind === 'preSocd', label + ': unsupported signal ' + signal);
  check(name !== 'MB1' && !(kind === 'preSocd' && name === menuTarget), label + ': menu-owned input ' + signal);
  return (kind === 'preSocd' ? 0x1000 : 0) + position(name, ABI3_INPUTS, label) + 1;
}

function encodePredicates(source: Abi3Source, menuTarget: string) {
  const names: string[] = [];
  const descriptors: number[] = [];
  const terms: number[] = [];
  for (const predicate of source.predicates) {
    check(!names.includes(predicate.name), 'duplicate predicate ' + predicate.name);
    descriptors.push(...le16(predicate.all.length | predicate.any.length << 2 | predicate.none.length << 5));
    for (const clause of ['all', 'any', 'none'] as const) {
      for (const signal of predicate[clause]) {
        terms.push(...le16(encodeSignal(signal, names, menuTarget, predicate.name + '.' + clause)));
      }
    }
    names.push(predicate.name);
  }
  check(terms.length / 2 <= 768, 'predicate token count exceeds 768');
  return {names, descriptors, terms};
}

/** Fixed-width hex keys have the same ordering as unsigned bytewise memcmp. */
function makeBank(records: Map<string, number[]>, limit: number, name: string) {
  check(records.size <= limit, name + ' count ' + records.size + ' exceeds ' + limit);
  const keys = [...records.keys()].sort();
  const slots = new Map(keys.map((key, slot) => [key, slot]));
  return {slots, bytes: keys.flatMap(key => records.get(key)!), count: keys.length};
}

function encodeGroups(source: Abi3Source, predicates: string[]) {
  const pool = new Map<string, number[]>();
  function intern(bundle: Abi3Bundle): string {
    const directions = mask(bundle.directions, ABI3_DIRECTIONS, 'bundle directions');
    check(!(directions & (directions >>> 1) & 0x55), 'bundle contains opposite directions on one axis');
    const role = bundle.modifier === null ? 0 : position(bundle.modifier, source.modifiers, 'bundle role') + 1;
    const bytes = [directions, ...le16(mask(bundle.digital, ABI3_OUTPUTS, 'digital outputs')), role];
    const key = hex(bytes);
    pool.set(key, bytes);
    return key;
  }
  for (const bundle of source.bundleAssets ?? []) intern(bundle);
  const groups = source.groups.map(group => {
    const base = intern(group.base);
    const priorities = new Set<number>();
    const conditions = new Set<string>();
    const overrides = group.overrides.map(override => {
      check(!priorities.has(override.priority), group.physical + ': duplicate override priority ' + override.priority);
      check(!conditions.has(override.predicate), group.physical + ': duplicate override predicate ' + override.predicate);
      priorities.add(override.priority);
      conditions.add(override.predicate);
      return {
        priority: override.priority,
        predicate: position(override.predicate, predicates, group.physical + ' override predicate'),
        key: intern(override.bundle),
      };
    }).sort((a, b) => a.priority - b.priority);
    return {id: position(group.physical, ABI3_INPUTS, 'physical input') + 1, base, overrides};
  }).sort((a, b) => a.id - b.id);

  const bank = makeBank(pool, 187, 'bundle');
  const assignments: number[] = [];
  const choices: number[] = [];
  let previous = 0;
  for (const group of groups) {
    check(group.id !== previous, 'duplicate physical group ' + ABI3_INPUTS[group.id - 1]);
    previous = group.id;
    assignments.push(group.id, bank.slots.get(group.base)!, group.overrides.length);
    for (const override of group.overrides) choices.push(override.predicate, bank.slots.get(override.key)!);
  }
  check(choices.length / 2 <= 128, 'override count exceeds 128');
  return {bank, assignments, choices};
}

function encodeCoordinates(source: Abi3Source, signal: (value: string, label: string) => number) {
  const mapBank = new Map<string, number[]>();
  const pointBank = new Map<string, number[]>();
  const assets = new Map<string, {fixed: boolean; key: string}>();
  for (const [name, points] of Object.entries(source.assets)) {
    const fixed = points.length === 1;
    const raw = points.flat();
    const key = hex(raw);
    (fixed ? pointBank : mapBank).set(key, raw);
    assets.set(name, {fixed, key});
  }
  const maps = makeBank(mapBank, 128, 'nine-point asset');
  const fixed = makeBank(pointBank, 128, 'fixed-point asset');
  const effects = new Map<number, number[]>();
  for (const effect of source.effects) {
    const target = position(effect.target, ABI3_STICKS, 'stick effect');
    const key = target * 256 + effect.priority;
    const label = effect.target + ' effect priority ' + effect.priority;
    check(!effects.has(key), 'duplicate ' + label);
    const asset = assets.get(effect.asset);
    check(asset !== undefined, label + ': unknown asset ' + effect.asset);
    const slot = (asset.fixed ? fixed : maps).slots.get(asset.key)!;
    let selector = position(effect.xSource, ABI3_X_SOURCES, label) | position(effect.ySource, ABI3_Y_SOURCES, label) << 2;
    if (asset.fixed) {
      check(selector === 0, label + ': fixed point requires both neutral selectors');
      selector |= 0x10;
    }
    if (effect.skipWhenDpadBypass) {
      check(target === 0 && effect.priority !== 255, label + ': D-pad bypass applies only to a conditional LS effect');
      selector |= 0x20;
    }
    const gate = signal(effect.when, label);
    const required = mask(effect.modifiers, source.modifiers, label);
    const forbidden = mask(effect.excludeModifiers ?? [], source.modifiers, label);
    const active = mask(effect.requireAxes ?? [], ABI3_AXES, label);
    const neutral = mask(effect.neutralAxes ?? [], ABI3_AXES, label);
    check(!(required & forbidden) && !(active & neutral), label + ': contradictory eligibility requirements');
    if (effect.priority === 255) {
      check(gate === 0xffff && !(required | forbidden | active | neutral), label + ': fallback must be unconditional');
    }
    effects.set(key, [target, effect.priority, ...le16(gate), ...le16(required), ...le16(forbidden), slot, selector, active, neutral]);
  }
  for (let target = 0; target < ABI3_STICKS.length; target++) {
    check(effects.has(target * 256 + 255), ABI3_STICKS[target] + ': missing priority 255 fallback effect');
  }
  return {maps, fixed, effects: orderedRecords(effects)};
}

function orderedRecords(records: Map<number, number[]>): number[] {
  return [...records.keys()].sort((a, b) => a - b).flatMap(key => records.get(key)!);
}
function buildUnsigned(source: Abi3Source) {
  const menuTarget = source.preprocessing.remaps.find(row => row.physical === 'MB1')?.activates ?? 'MB1';
  const predicates = encodePredicates(source, menuTarget);
  const signal = (value: string, label: string) => encodeSignal(value, predicates.names, menuTarget, label);
  const groups = encodeGroups(source, predicates.names);
  const coords = encodeCoordinates(source, signal);
  const triggers = new Map<number, number[]>();
  for (const rule of source.triggers) {
    const target = position(rule.target, ABI3_TRIGGERS, 'trigger target');
    const key = target * 256 + rule.priority;
    const label = rule.target + ' priority ' + rule.priority;
    check(!triggers.has(key), 'duplicate ' + label);
    triggers.set(key, [target, rule.priority, ...le16(signal(rule.when, label)), rule.value]);
  }

  const sections = [
    predicates.descriptors, predicates.terms, groups.bank.bytes, groups.assignments, groups.choices,
    coords.maps.bytes, coords.fixed.bytes, coords.effects, orderedRecords(triggers),
  ];
  const size = sections.reduce((total, section) => total + section.length, HEADER_BYTES);
  check(size <= ABI3_BODY_LIMIT, 'native body requires ' + size + ' bytes, exceeding ' + ABI3_BODY_LIMIT);
  const body = new Uint8Array(size);
  body.set([0x47, 0x4e, 0x50, 0x35, 3, 0, 3, 0]);
  write16(body, 8, size);
  const flags = ABI3_DPAD.reduce((bits, key, i) => bits | Number(source.dpad[key]) << i, 0);
  body.set([
    source.predicates.length, source.groups.length, groups.choices.length / 2, groups.bank.count,
    source.modifiers.length, coords.maps.count, coords.fixed.count, source.effects.length, source.triggers.length, flags,
  ], 10);
  body.set(ABI3_AXES.map(axis => position(source.axisPolicies[axis], ABI3_POLICIES, axis)), 20);
  write16(body, 24, predicates.terms.length / 2);
  ABI3_GATES.forEach((key, i) => write16(body, 92 + i * 2, signal(source.gates[key], key)));
  let offset = HEADER_BYTES;
  for (const section of sections) {
    body.set(section, offset);
    offset += section.length;
  }
  return body;
}

export function parseNativeAbi3Source(input: string | Uint8Array): Abi3Source {
  const source = readAbi3Source(typeof input === 'string' ? encoder.encode(input) : input);
  buildUnsigned(source);
  return source;
}

/** Compiles an authored source without normalizing its names or override values.
 * When source bytes are supplied, report their separate, exact-file digest. */
export async function compileNativeAbi3(input: Abi3Source | string | Uint8Array) {
  const authored = typeof input === 'string' ? encoder.encode(input) : input instanceof Uint8Array ? Uint8Array.from(input) : undefined;
  const source = authored === undefined ? checkedAbi3Source(input) : readAbi3Source(authored);
  // Finish all reads from caller-owned objects before the first await.
  const body = buildUnsigned(source);
  const context = await abi3PreprocessingDigest(source.preprocessing);
  body.set(context, 28);
  const program = await sha256(concat(PROGRAM_DOMAIN, body.subarray(0, 60), body.subarray(92)));
  body.set(program, 60);
  const wrapper = concat(Uint8Array.of(8, 5, 66, (body.length & 127) | 128, body.length >>> 7), body);
  const [bodyDigest, wrapperDigest, sourceDigest] = await Promise.all([
    sha256(body), sha256(wrapper), authored === undefined ? undefined : sha256(authored),
  ]);
  const report: Abi3CompileReport = {
    bodyBytes: body.length, bodySha256: hex(bodyDigest), wrapperBytes: wrapper.length, wrapperSha256: hex(wrapperDigest),
    preprocessingSha256: hex(context), programSha256: hex(program),
    ...(sourceDigest === undefined ? {} : {sourceSha256: hex(sourceDigest)}),
    ninePointAssetBytes: 18 * body[15]!, fixedAssetBytes: 2 * body[16]!, effectBytes: 12 * body[17]!,
    remainingBodyBytes: ABI3_BODY_LIMIT - body.length,
  };
  return {body, wrapper, report};
}
