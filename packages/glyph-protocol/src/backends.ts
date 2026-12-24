/** Backend identities from Glyph config.proto at host correspondence pin
 * 7565af277654771c0ddb3456f94c2aef475303ab. Display identity is broader than
 * Senscope's qualified complete-Ultimate profile authoring capability. */
export const glyphBackendNames = Object.freeze({
  0: 'Unspecified', 1: 'DInput', 2: 'XInput', 3: 'GameCube',
  4: 'N64', 5: 'NES', 6: 'SNES', 7: 'Nintendo Switch USB',
  8: 'Configurator', 9: 'PS4 passthrough', 10: 'PS5 passthrough',
} as const);

export function describeGlyphBackend(id: number): string {
  return Object.hasOwn(glyphBackendNames, id)
    ? glyphBackendNames[id as keyof typeof glyphBackendNames]
    : `Unknown backend (${id})`;
}

/** Ordinary authored applicability choices, in presentation order. Never used
 * to filter read-only inspection of saved Config rows. */
export const glyphProfileBackends = Object.freeze([
  Object.freeze({id: 1, label: glyphBackendNames[1]}),
  Object.freeze({id: 2, label: glyphBackendNames[2]}),
  Object.freeze({id: 3, label: glyphBackendNames[3]}),
  Object.freeze({id: 7, label: glyphBackendNames[7]}),
] as const);
export type GlyphProfileBackend = typeof glyphProfileBackends[number]['id'];

export function isGlyphProfileBackend(value: unknown): value is GlyphProfileBackend {
  return glyphProfileBackends.some(backend => backend.id === value);
}
