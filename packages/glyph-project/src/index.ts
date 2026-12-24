import type {GlyphPlate} from './plate.js';
import {glyphProfileBackends} from '@senscope/glyph-protocol/backends';

export * from './abi3Project.js';
export * from './plate.js';
export * from './packageSettings.js';
export {materializeProjectJson} from './application.js';
export {glyphProfileBackends, glyphBackendNames, describeGlyphBackend, isGlyphProfileBackend, type GlyphProfileBackend} from '@senscope/glyph-protocol/backends';

export type CompleteGlyphProfile = Readonly<{
  projectId: string;
  name: string;
  plate: GlyphPlate;
  snapshot: string;
}>;

type Eight = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
type Twelve = Eight | 9 | 10 | 11 | 12;
type Sixteen = Twelve | 13 | 14 | 15 | 16;

export type NativePhysicalButton = `${'LF' | 'RF'}${Sixteen}` | `${'LT' | 'RT'}${Eight}` | `MB${Twelve}`;

export const newGlyphUltimateProfileDefaults = Object.freeze({
  plate: 1 as const,
  backends: Object.freeze(glyphProfileBackends.map(({ id }) => id)),
});
