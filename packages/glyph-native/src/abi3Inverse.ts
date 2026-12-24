import {
  ABI3_AXES, ABI3_DIRECTIONS, ABI3_INPUTS, ABI3_OUTPUTS, ABI3_POLICIES,
  ABI3_STICKS, ABI3_TRIGGERS, ABI3_X_SOURCES, ABI3_Y_SOURCES,
  type Abi3Bundle, type Abi3Preprocessing, type Abi3Source,
} from './abi3Model.js';
import { abi3PreprocessingDigest } from './abi3Compiler.js';

const headerBytes = 104;
const bodyCeiling = 3336;
const programDomain = new TextEncoder().encode('Glyph.Native.Program.v3\0');

function requireWire(condition: unknown, detail: string): asserts condition {
  if (!condition) throw new TypeError(`Invalid native ABI3: ${detail}`);
}

function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

function uint16(bytes: Uint8Array, offset: number): number {
  return bytes[offset]! | (bytes[offset + 1]! << 8);
}

function decodeMask<T>(mask: number, labels: readonly T[], path: string): T[] {
  requireWire(mask < 2 ** labels.length, `${path} contains undeclared bits`);
  return labels.filter((_, bit) => (mask & (1 << bit)) !== 0);
}

function ordinal<T>(labels: readonly T[], index: number, path: string): T {
  const value = labels[index];
  requireWire(value !== undefined, `${path} refers to missing ordinal ${index}`);
  return value;
}

/** Body layout follows src/modes/UltimateBundleAdmission.inc at Glyph 16015011. */
function readSections(body: Uint8Array) {
  requireWire(body.length >= headerBytes && body.length <= bodyCeiling, 'body extent');
  requireWire(body[0] === 71 && body[1] === 78 && body[2] === 80 && body[3] === 53 &&
    uint16(body, 4) === 3 && uint16(body, 6) === 3, 'expected GNP5 encoding 3 / engine ABI 3');
  requireWire(uint16(body, 8) === body.length, 'declared length differs from body');
  requireWire(uint16(body, 26) === 0 && body.subarray(98, 104).every(byte => byte === 0), 'reserved header bytes');
  const flags = body[19]!;
  requireWire(flags <= 7, 'reserved D-pad bits');
  const policy = (offset: number) => ordinal(ABI3_POLICIES, body[offset]!, 'axis policy');
  const axisPolicies = { lsHorizontal: policy(20), lsVertical: policy(21), rsHorizontal: policy(22), rsVertical: policy(23) };

  const predicates = body[10]!, groups = body[11]!, overrides = body[12]!, bundles = body[13]!;
  const roles = body[14]!, maps = body[15]!, points = body[16]!, effects = body[17]!, triggers = body[18]!;
  const tokens = uint16(body, 24);
  requireWire(predicates <= 96 && groups <= 59 && overrides <= 128 && bundles <= 187 && roles <= 16 &&
    maps <= 128 && points <= 128 && effects >= 2 && effects <= 128 && triggers <= 32 && tokens <= 768,
  'section count exceeds limits or a mandatory stick fallback is absent');

  let cursor = headerBytes;
  function rows(count: number, width: number) {
    const start = cursor;
    cursor += count * width;
    requireWire(cursor <= body.length, 'truncated section');
    return Array.from({ length: count }, (_, i) => body.subarray(start + i * width, start + (i + 1) * width));
  }
  const descriptors = rows(predicates, 2);
  const terms = rows(tokens, 2);
  const bundlePool = rows(bundles, 4);
  const assignments = rows(groups, 3);
  const alternatives = rows(overrides, 2);
  const ninePointPool = rows(maps, 18);
  const fixedPool = rows(points, 2);
  const stickEffects = rows(effects, 12);
  const triggerRules = rows(triggers, 5);
  requireWire(cursor === body.length, 'trailing bytes after final section');
  return {
    flags, axisPolicies, roles, descriptors, terms, bundlePool, assignments, alternatives,
    ninePointPool, fixedPool, stickEffects, triggerRules,
  };
}

function checkPoolOrder(rows: readonly Uint8Array[], label: string) {
  for (let i = 1; i < rows.length; i++) {
    const previous = rows[i - 1]!, row = rows[i]!;
    const difference = row.findIndex((byte, position) => byte !== previous[position]);
    requireWire(difference >= 0 && previous[difference]! < row[difference]!, `${label} is duplicated or out of order at ${i}`);
  }
}

function decodeToken(value: number, predicates: readonly string[], menuTarget: string): string {
  if (value === 0) return 'false';
  if (value === 65535) return 'true';
  const kind = value >>> 12;
  const index = (value & 4095) - 1;
  if (kind === 3) return `condition:${ordinal(predicates, index, 'predicate token')}`;
  requireWire(kind === 0 || kind === 1, 'token must reference an admissible upstream input or earlier predicate');
  const physical = ordinal(ABI3_INPUTS, index, 'input token');
  requireWire(physical !== 'MB1' && !(kind === 1 && physical === menuTarget), 'menu-owned input in token');
  return `${kind === 0 ? 'original' : 'preSocd'}:${physical}`;
}

function reconstruct(body: Uint8Array, preprocessing: Abi3Preprocessing): Abi3Source {
  const sections = readSections(body);
  const menuTarget = preprocessing.remaps.find(remap => remap.physical === 'MB1')?.activates ?? 'MB1';
  const predicateNames: string[] = [];
  let termIndex = 0;
  function terms(count: number) {
    return Array.from({ length: count }, () =>
      decodeToken(uint16(ordinal(sections.terms, termIndex++, 'predicate term'), 0), predicateNames, menuTarget));
  }
  const predicates = sections.descriptors.map((row, i) => {
    const descriptor = uint16(row, 0), all = descriptor & 3, any = (descriptor >> 2) & 7, none = (descriptor >> 5) & 15;
    requireWire(descriptor < 512 && all <= 2 && any <= 4 && none <= 9, `predicate ${i + 1} descriptor`);
    const name = `p${i + 1}`;
    const predicate = { name, all: terms(all), any: terms(any), none: terms(none) };
    predicateNames.push(name);
    return predicate;
  });
  requireWire(termIndex === sections.terms.length, 'unused predicate terms');
  const token = (value: number) => decodeToken(value, predicateNames, menuTarget);
  const modifiers = Array.from({ length: sections.roles }, (_, i) => `m${i + 1}`);

  checkPoolOrder(sections.bundlePool, 'bundle pool');
  const bundles: Abi3Bundle[] = sections.bundlePool.map((row, i) => {
    const directions = row[0]!, role = row[3]!;
    requireWire((directions & (directions >>> 1) & 0x55) === 0, `opposite directions in bundle ${i}`);
    return {
      directions: decodeMask(directions, ABI3_DIRECTIONS, 'bundle directions'),
      digital: decodeMask(uint16(row, 1), ABI3_OUTPUTS, 'bundle digital outputs'),
      modifier: role === 0 ? null : ordinal(modifiers, role - 1, 'bundle role'),
    };
  });

  // Canonical pooling says nothing about shared authoring ownership. Editing one
  // input after import must leave its former aliases unchanged.
  const referencedBundles = new Set<number>();
  function bundle(index: number) {
    const value = ordinal(bundles, index, 'group bundle');
    referencedBundles.add(index);
    return { directions: [...value.directions], digital: [...value.digital], modifier: value.modifier };
  }
  let previousPhysical = 0, overrideIndex = 0;
  const groups = sections.assignments.map(row => {
    const id = row[0]!, physical = ordinal(ABI3_INPUTS, id - 1, 'group physical input');
    requireWire(physical !== 'MB1' && id > previousPhysical, 'menu-owned, duplicate or out-of-order group');
    previousPhysical = id;
    const base = bundle(row[1]!);
    const count = row[2]!;
    requireWire(count <= 8 && overrideIndex + count <= sections.alternatives.length, 'group override extent');
    const seen = new Set<number>();
    const overrides = Array.from({ length: count }, (_, priority) => {
      const alternative = sections.alternatives[overrideIndex++]!, predicateIndex = alternative[0]!;
      requireWire(!seen.has(predicateIndex), 'duplicate override predicate in group');
      seen.add(predicateIndex);
      return { priority, predicate: ordinal(predicateNames, predicateIndex, 'group predicate'), bundle: bundle(alternative[1]!) };
    });
    return { physical, base, overrides };
  });
  requireWire(overrideIndex === sections.alternatives.length, 'unassigned overrides');

  const assets: Abi3Source['assets'] = {};
  function points(rows: readonly Uint8Array[], prefix: string) {
    checkPoolOrder(rows, prefix);
    rows.forEach((row, i) => {
      assets[`${prefix}${i}`] = Array.from({ length: row.length / 2 }, (_, point) => [row[2 * point]!, row[2 * point + 1]!]);
    });
  }
  points(sections.ninePointPool, 'map');
  points(sections.fixedPool, 'point');

  let effectOrder = -1;
  const fallbacks = new Set<number>();
  const effects = sections.stickEffects.map(row => {
    const targetIndex = row[0]!, target = ordinal(ABI3_STICKS, targetIndex, 'stick effect');
    const priority = row[1]!, key = targetIndex * 256 + priority;
    requireWire(key > effectOrder, 'duplicate or out-of-order stick effect');
    effectOrder = key;
    const when = token(uint16(row, 2));
    const required = uint16(row, 4), forbidden = uint16(row, 6);
    const nonneutral = row[10]!, neutral = row[11]!;
    requireWire(!(required & forbidden) && !(nonneutral & neutral), 'contradictory effect masks');
    const selectors = row[9]!, fixed = Boolean(selectors & 16), skip = Boolean(selectors & 32);
    requireWire(selectors < 64 && !(fixed && (selectors & 15)) && !(skip && targetIndex !== 0), 'invalid coordinate selectors or D-pad bypass');
    if (priority === 255) {
      requireWire(when === 'true' && !(required || forbidden || nonneutral || neutral || skip), 'conditional fallback effect');
      fallbacks.add(targetIndex);
    }
    const asset = `${fixed ? 'point' : 'map'}${row[8]!}`;
    requireWire(Object.hasOwn(assets, asset), 'missing effect coordinate asset');
    return {
      target, priority, when, asset,
      xSource: ordinal(ABI3_X_SOURCES, selectors & 3, 'X selector'),
      ySource: ordinal(ABI3_Y_SOURCES, (selectors >> 2) & 3, 'Y selector'),
      modifiers: decodeMask(required, modifiers, 'required roles'),
      excludeModifiers: decodeMask(forbidden, modifiers, 'forbidden roles'),
      requireAxes: decodeMask(nonneutral, ABI3_AXES, 'required axes'),
      neutralAxes: decodeMask(neutral, ABI3_AXES, 'neutral axes'),
      skipWhenDpadBypass: skip,
    };
  });
  requireWire(fallbacks.size === 2, 'missing priority-255 unconditional stick fallback');

  let triggerOrder = -1;
  const triggers = sections.triggerRules.map(row => {
    const targetIndex = row[0]!, target = ordinal(ABI3_TRIGGERS, targetIndex, 'trigger target');
    const priority = row[1]!, key = targetIndex * 256 + priority;
    requireWire(key > triggerOrder, 'duplicate or out-of-order trigger rule');
    triggerOrder = key;
    return { target, priority, when: token(uint16(row, 2)), value: row[4]! };
  });

  return {
    formatVersion: 3, preprocessing, predicates, modifiers, groups, assets, effects, triggers,
    // Preserve unreferenced pool entries. All other bundles are already carried
    // by their input assignments and the forward compiler will pool them.
    bundleAssets: bundles.filter((_, i) => !referencedBundles.has(i)), axisPolicies: sections.axisPolicies,
    gates: { leftStickDigital: token(uint16(body, 92)), rightStickDigital: token(uint16(body, 94)), dpad: token(uint16(body, 96)) },
    dpad: { routeToDpad: Boolean(sections.flags & 1), bypassLeftStick: Boolean(sections.flags & 2), suppressLeftStickDigital: Boolean(sections.flags & 4) },
  };
}

/** Check target admission against the matching Config and reconstruct an editable source. */
export async function decodeAbi3Body(input: Uint8Array, context: Abi3Preprocessing): Promise<Abi3Source> {
  requireWire(input instanceof Uint8Array && input.length >= headerBytes && input.length <= bodyCeiling, 'body extent');
  const body = new Uint8Array(input), preprocessing = structuredClone(context);
  const source = reconstruct(body, preprocessing);
  requireWire(preprocessing.socd.length === 0, 'ABI3 requires an empty Config SOCD pair list');

  const program = new Uint8Array(programDomain.length + body.length - 32);
  program.set(programDomain);
  program.set(body.subarray(0, 60), programDomain.length);
  program.set(body.subarray(92), programDomain.length + 60);
  const [contextDigest, programDigest] = await Promise.all([
    abi3PreprocessingDigest(preprocessing), crypto.subtle.digest('SHA-256', program),
  ]);
  requireWire(equalBytes(body.subarray(28, 60), contextDigest), 'Config preprocessing digest differs from the native body');
  requireWire(equalBytes(body.subarray(60, 92), new Uint8Array(programDigest)), 'program digest mismatch');
  return source;
}

/** Extract exactly fields 1 (schema 5) and 8 (native bytes) of the standalone wrapper.
 * Body structure, digest and matching Config are admitted by decodeAbi3Body. */
export function unwrapAbi3Body(wrapper: Uint8Array): Uint8Array {
  requireWire(wrapper instanceof Uint8Array && wrapper.length >= 135 && wrapper.length <= bodyCeiling + 5, 'wrapper extent');
  const length = wrapper.length - 5;
  requireWire(wrapper[0] === 8 && wrapper[1] === 5 && wrapper[2] === 66 &&
    wrapper[3] === (128 | (length & 127)) && wrapper[4] === (length >>> 7), 'noncanonical field, schema or wrapper length');
  return new Uint8Array(wrapper.subarray(5));
}

export function decodeAbi3Wrapper(wrapper: Uint8Array, context: Abi3Preprocessing): Promise<Abi3Source> {
  return decodeAbi3Body(unwrapAbi3Body(wrapper), context);
}
