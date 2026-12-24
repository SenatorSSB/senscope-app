/** Frozen finite read-only capability factory. Transport/testing seams stay private. */
export { createGlyphReadOnlySession } from './session.js';
export type { GlyphReadOnlySession,GlyphRichReadOnlySession,SessionSnapshot,SessionPhase,Diagnostic,DirectorySnapshot,DeviceProfileSnapshot,NativeValidation,CaptureValue } from './session.js';
export type { PortLike, SerialLike } from './transport.js';
