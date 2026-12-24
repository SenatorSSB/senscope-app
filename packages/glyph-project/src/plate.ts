/** LayoutPlate values in Glyph's target Config schema. Missing historical values stay unknown. */
export const glyphPlateLabels = Object.freeze({
  1: 'Everything',
  2: 'FGC',
  3: 'Split FGC',
  4: 'Platform Fighter',
} as const);

export type GlyphPlate = keyof typeof glyphPlateLabels;

export function requireGlyphPlate(value: unknown): GlyphPlate {
  if (typeof value !== 'number' || !Object.hasOwn(glyphPlateLabels, value)) {
    throw new TypeError('Choose a supported Glyph layout plate');
  }
  return value as GlyphPlate;
}

export function describeGlyphPlate(value: unknown): string {
  if (value === undefined || value === 0) return 'Unknown Plate';
  return glyphPlateLabels[requireGlyphPlate(value)];
}
