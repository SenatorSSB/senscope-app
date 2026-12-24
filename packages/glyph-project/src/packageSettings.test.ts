import { describe, expect, it } from 'vitest';
import { requireGlyphPackageSettings } from './packageSettings.js';

const base = { name: '🐦 Glyph', rank: 0, backends: [7, 2] };
const rgb = { buttonColors: [], defaultColor: 0, speed: 0, animation: 0 };
const check = (patch: object) => requireGlyphPackageSettings({ ...base, ...patch });

describe('Glyph package settings', () => {
  it('preserves absence, explicit defaults and presentation order', () => {
    expect(check({})).toStrictEqual(base);
    const explicit = { activationBinding: [], menuButtonIcon: [], rgb };
    expect(check(explicit)).toStrictEqual({ ...base, ...explicit });
    const unusual = { activationBinding: [60, 1, 1, 60], menuButtonIcon: [45, 0, 45, 1, 1, 0, 45] };
    expect(check(unusual)).toStrictEqual({ ...base, ...unusual });
  });

  it('keeps valid UTF-8 byte boundaries, the leading BOM and unsigned limits', () => {
    const name = '\ufeff🐦🐦🐦aa'; // 3 + 12 + 2 UTF-8 bytes
    const limit = 0xffffffff;
    const settings = check({
      name, rank: limit, backends: [3, 7, 2],
      rgb: { defaultColor: limit, speed: 255, animation: 5,
        buttonColors: Array.from({ length: 60 }, (_, i) => ({ button: 49, color: i ? 0 : limit })) },
    });
    expect(settings.name).toBe(name);
    expect(settings.rank).toBe(limit);
    expect(settings.rgb?.buttonColors.length).toBe(60);
  });

  it('owns an immutable copy of every array and mapping', () => {
    const input = { ...base, backends: [3], activationBinding: [4], menuButtonIcon: [0],
      rgb: { ...rgb, buttonColors: [{ button: 8, color: 91 }] } };
    const snapshot = requireGlyphPackageSettings(input);
    const expected = structuredClone(input);
    input.backends[0] = 7;
    input.activationBinding.length = 0;
    input.menuButtonIcon[0] = 4;
    input.rgb.speed = 100;
    input.rgb.buttonColors[0]!.color = 0;
    input.rgb.buttonColors.length = 0;
    expect(snapshot).toStrictEqual(expected);
    for (const part of [snapshot, snapshot.backends, snapshot.activationBinding, snapshot.menuButtonIcon,
      snapshot.rgb, snapshot.rgb?.buttonColors, snapshot.rgb?.buttonColors[0]]) {
      expect(Object.isFrozen(part)).toBe(true);
    }
  });

  it('validates every RGB button against the package target domain', () => {
    for (let button = 0; button < 62; button++) {
      const parse = () => check({ rgb: { ...rgb, buttonColors: [{ button, color: 1 }] } });
      if ((button >= 1 && button <= 8) || (button >= 17 && button <= 38) ||
          (button >= 41 && button <= 45) || button === 49) expect(parse).not.toThrow();
      else expect(parse).toThrow('rgb.buttonColors[0].button');
    }
  });

  it('refuses missing, unsupported and incorrectly typed fields at each level', () => {
    for (const input of [
      null, [], Object.create(base), { ...base, rank: undefined }, { name: 'A', rank: 0 },
      ...['', 'a'.repeat(18), '🐦'.repeat(5), '\0', '\ud800'].map(name => ({ ...base, name })),
      ...[-1, 1.5, NaN, Infinity, 2 ** 32, '0'].map(rank => ({ ...base, rank })),
      ...[[], [0], [4], [5], [6], [8], [9], [10], [11], [-1], [1.5], [NaN], [2, 2], [3, 7, 2, 3], [1, 2, 3, 7, 1], [2, '7']].map(backends => ({ ...base, backends })),
      ...[null, [0], [61], [1, 2, 3, 4, 5]].map(activationBinding => ({ ...base, activationBinding })),
      ...[undefined, [-1], [46], Array(8).fill(0)].map(menuButtonIcon => ({ ...base, menuButtonIcon })),
      ...[null, {}, { ...rgb, future: 1 }, { ...rgb, defaultColor: -1 }, { ...rgb, speed: 256 },
        { ...rgb, animation: 6 }, { ...rgb, buttonColors: Array(61).fill({ button: 1, color: 0 }) },
        { ...rgb, buttonColors: [{ button: 1 }] }, { ...rgb, buttonColors: [{ button: 1, color: 2 ** 32 }] },
        { ...rgb, buttonColors: [{ button: 1, color: 0, alpha: 1 }] }].map(value => ({ ...base, rgb: value })),
      { ...base, plate: 1 }, { ...base, nativeBody: [] }, { ...base, buttons: [] },
      { ...base, [Symbol('future')]: 1 },
    ]) expect(() => requireGlyphPackageSettings(input)).toThrow(TypeError);
  });

  it('rejects hidden fields, array extensions, holes and accessors without reading getters', () => {
    let calls = 0;
    const accessor = { enumerable: true, get() { calls++; return 1; } };
    const getterIndex = Object.defineProperty([2], '0', accessor);
    const hiddenRank = Object.defineProperty({ ...base }, 'rank', { enumerable: false, value: 0 });
    const getterColor = Object.defineProperty({ button: 1 }, 'color', accessor);
    const holeAndExtra = Object.assign(Array(1), { extra: 2 });
    for (const input of [
      hiddenRank, Object.defineProperty({ ...base }, 'future', { value: 0 }),
      Object.defineProperty({ ...base }, 'rank', accessor),
      { ...base, rgb: Object.defineProperty({ ...rgb }, 'animation', accessor) },
      { ...base, rgb: { ...rgb, buttonColors: [getterColor] } },
      ...[Array(1), holeAndExtra, getterIndex, Object.assign([2], { version: 1 }),
        Object.defineProperty([2], '0', { value: 2, enumerable: false })].map(backends => ({ ...base, backends })),
    ]) expect(() => requireGlyphPackageSettings(input)).toThrow(TypeError);
    expect(calls).toBe(0);
  });
});
