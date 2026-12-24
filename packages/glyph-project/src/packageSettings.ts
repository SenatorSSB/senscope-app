import {glyphProfileBackends, isGlyphProfileBackend, type GlyphProfileBackend} from '@senscope/glyph-protocol/backends';

/** Package-owned properties of one Glyph project. The project owns its plate;
 * ordered remaps and SOCD are derived from the realized native source. */
export type GlyphPackageSettings = Readonly<{
  name: string;
  rank: number;
  backends: readonly GlyphProfileBackend[];
  activationBinding?: readonly number[];
  menuButtonIcon?: readonly number[];
  rgb?: Readonly<{
    buttonColors: readonly Readonly<{ button: number; color: number }>[];
    defaultColor: number;
    animation: number;
    speed: number;
  }>;
}>;

function invalid(path: string, reason: string): never {
  throw new TypeError(`Glyph package settings ${path}: ${reason}`);
}

function ownValue(object: object, key: string, path: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) {
    invalid(path, 'expected an enumerable data property');
  }
  if (descriptor.value === undefined) invalid(path, 'explicit undefined is unsupported');
  return descriptor.value;
}

function fields(input: unknown, path: string, allowed: readonly string[]): Record<string, unknown> {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    invalid(path, 'expected an object');
  }
  const prototype: unknown = Object.getPrototypeOf(input);
  if (prototype !== null && prototype !== Object.prototype) invalid(path, 'expected a plain object');
  const snapshot: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    if (typeof key !== 'string' || !allowed.includes(key)) {
      invalid(`${path}.${String(key)}`, 'unknown field');
    }
    snapshot[key] = ownValue(input, key, `${path}.${key}`);
  }
  return snapshot;
}

function list<T>(
  input: unknown, path: string, maximum: number, element: (value: unknown, path: string) => T,
): readonly T[] {
  if (!Array.isArray(input) || Object.getPrototypeOf(input) !== Array.prototype) {
    invalid(path, 'expected an array');
  }
  if (input.length > maximum) invalid(path, `expected at most ${maximum} elements`);
  // Include non-enumerable and symbol keys. A hole paired with a stray key
  // still fails the own-data check on its missing index.
  if (Reflect.ownKeys(input).length !== input.length + 1) invalid(path, 'sparse or extended array');
  const result: T[] = [];
  for (let i = 0; i < input.length; i++) {
    const at = `${path}[${i}]`;
    result.push(element(ownValue(input, String(i), at), at));
  }
  return Object.freeze(result);
}

function integer(value: unknown, path: string, minimum: number, maximum: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < minimum || value > maximum) {
    invalid(path, `expected an integer from ${minimum} to ${maximum}`);
  }
  return value;
}

function rgbSettings(input: unknown): NonNullable<GlyphPackageSettings['rgb']> {
  const rgb = fields(input, 'rgb', ['buttonColors', 'defaultColor', 'animation', 'speed']);
  const buttonColors = list(rgb.buttonColors, 'rgb.buttonColors', 60, (value, path) => {
    const mapping = fields(value, path, ['button', 'color']);
    const button = integer(mapping.button, `${path}.button`, 1, 60);
    if (!(button <= 8 || (button >= 17 && button <= 38) ||
          (button >= 41 && button <= 45) || button === 49)) {
      invalid(`${path}.button`, 'button has no supported Glyph RGB target');
    }
    const color = integer(mapping.color, `${path}.color`, 0, 0xffffffff);
    return Object.freeze({ button, color });
  });
  return Object.freeze({
    buttonColors,
    defaultColor: integer(rgb.defaultColor, 'rgb.defaultColor', 0, 0xffffffff),
    animation: integer(rgb.animation, 'rgb.animation', 0, 5),
    speed: integer(rgb.speed, 'rgb.speed', 0, 255),
  });
}

export function requireGlyphPackageSettings(input: unknown): GlyphPackageSettings {
  const settings = fields(input, 'package', ['name', 'rank', 'backends', 'activationBinding', 'menuButtonIcon', 'rgb']);
  const name = settings.name;
  if (typeof name !== 'string' || !name.length || name.length > 17 || name.includes('\0')) {
    invalid('name', 'expected 1–17 UTF-8 bytes without NUL');
  }
  const bytes = new TextEncoder().encode(name);
  if (bytes.length > 17 || new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes) !== name) {
    invalid('name', 'expected 1–17 well-formed UTF-8 bytes');
  }
  const rank = integer(settings.rank, 'rank', 0, 0xffffffff);
  const backends = list(settings.backends, 'backends', glyphProfileBackends.length, (id, path): GlyphProfileBackend => {
    if (!isGlyphProfileBackend(id)) invalid(path, 'unsupported Glyph backend');
    return id;
  });
  if (!backends.length || new Set(backends).size !== backends.length) {
    invalid('backends', 'choose at least one backend and list each once');
  }
  return Object.freeze({
    name, rank, backends,
    ...(Object.hasOwn(settings, 'activationBinding') && {
      activationBinding: list(settings.activationBinding, 'activationBinding', 4, (v, path) => integer(v, path, 1, 60)),
    }),
    ...(Object.hasOwn(settings, 'menuButtonIcon') && {
      menuButtonIcon: list(settings.menuButtonIcon, 'menuButtonIcon', 7, (v, path) => integer(v, path, 0, 45)),
    }),
    ...(Object.hasOwn(settings, 'rgb') && { rgb: rgbSettings(settings.rgb) }),
  });
}
