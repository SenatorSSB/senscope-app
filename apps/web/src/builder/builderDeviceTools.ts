import {GlyphSetController} from './GlyphSetController';
import type {Abi3Session} from './Abi3Session';

/** The editor and Glyph page share one connected device and local draft. */
export function builderDeviceTools(project:Abi3Session) {
  return {installed:new GlyphSetController(project)};
}
