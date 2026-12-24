import { compileNativeAbi3, parseNativeAbi3Source, parseStrictJsonUtf8, type Abi3Source } from '@senscope/glyph-native';
import { decodeAuthoringManifest, encodeAuthoringManifest, type AuthoringManifestSlot } from '@senscope/glyph-protocol/complete-package';
import { materializeProjectJson } from './application.js';
import { requireGlyphPackageSettings, type GlyphPackageSettings } from './packageSettings.js';
import { requireGlyphPlate, type GlyphPlate } from './plate.js';

export const abi3GlyphSourcePin = '16015011f9c84a82c8c5346a08380c4117331508';
const utf8 = new TextEncoder();

/** A portable authoring document. Observed device/store identity and mutation grants live in the device session. */
export interface Abi3GlyphProject {
  readonly format: 'senscope-glyph-project';
  readonly format_version: 2;
  readonly native_format_version: 3;
  readonly glyph_source_pin: typeof abi3GlyphSourcePin;
  readonly project_id: string;
  readonly layout_plate: GlyphPlate;
  readonly package_settings: GlyphPackageSettings;
  readonly native_source_text: string;
  readonly stored_labels: readonly AuthoringManifestSlot[];
  readonly authoring_origin: 'authored' | 'reconstructed';
}

const fields: readonly (keyof Abi3GlyphProject)[] = [
  'format', 'format_version', 'native_format_version', 'glyph_source_pin', 'project_id',
  'layout_plate', 'package_settings', 'native_source_text', 'stored_labels', 'authoring_origin',
];

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function labels(value: unknown): readonly AuthoringManifestSlot[] {
  if (!Array.isArray(value)) throw new TypeError('Expected an array of stored authoring labels');
  const slots = value.map((row: unknown) => {
    if (!record(row) || Object.keys(row).length !== 2 || typeof row.slot !== 'number' || typeof row.displayName !== 'string') {
      throw new TypeError('Each stored label requires a numeric slot and display name');
    }
    return { slot: row.slot, displayName: row.displayName };
  });
  return decodeAuthoringManifest(encodeAuthoringManifest(slots));
}

export async function validateAbi3GlyphProject(value: unknown): Promise<Abi3GlyphProject> {
  if (!record(value) || Object.keys(value).length !== fields.length || !fields.every(key => Object.hasOwn(value, key))) {
    throw new TypeError('Unsupported ABI3 project fields');
  }
  if (value.format !== 'senscope-glyph-project' || value.format_version !== 2 || value.native_format_version !== 3 || value.glyph_source_pin !== abi3GlyphSourcePin) {
    throw new TypeError('Unsupported ABI3 project version or Glyph source revision');
  }
  const { project_id, native_source_text, authoring_origin } = value;
  if (typeof project_id !== 'string' || !project_id || typeof native_source_text !== 'string') {
    throw new TypeError('ABI3 project identity and authored source are required');
  }
  if (authoring_origin !== 'authored' && authoring_origin !== 'reconstructed') {
    throw new TypeError('Unknown ABI3 authoring origin');
  }
  const project: Abi3GlyphProject = {
    format: 'senscope-glyph-project', format_version: 2, native_format_version: 3, glyph_source_pin: abi3GlyphSourcePin,
    project_id, native_source_text, authoring_origin, layout_plate: requireGlyphPlate(value.layout_plate),
    package_settings: requireGlyphPackageSettings(value.package_settings), stored_labels: labels(value.stored_labels),
  };
  await compileNativeAbi3(native_source_text);
  return Object.freeze(project);
}

/** Inventory must still account for every existing identity, even when a bundle cannot be opened. */
export async function inspectStoredGlyphProject(input: Uint8Array): Promise<PortableGlyphImport> {
  const bytes = Uint8Array.from(input);
  const parsed = parseStrictJsonUtf8(bytes);
  return inspectParsedProject(bytes, parsed, true);
}

/** User imports never fall back to another parser. Preserve exact bytes for recovery. */
export type PortableGlyphImport = Readonly<{kind: 'recovery'; bytes: Uint8Array; detail: string}> |
  Readonly<{ kind: 'abi3'; project: Abi3GlyphProject; bytes: Uint8Array }>;
export async function inspectPortableGlyphProject(input: Uint8Array): Promise<PortableGlyphImport> {
  const bytes = Uint8Array.from(input);
  return inspectParsedProject(bytes, parseStrictJsonUtf8(bytes), false);
}

type ParsedProject = ReturnType<typeof parseStrictJsonUtf8>;
async function inspectParsedProject(bytes: Uint8Array, parsed: ParsedProject, inventory: boolean): Promise<PortableGlyphImport> {
  const detail = "Choose an Ultimate ABI3 project backup from File / Share → Export project backup.";
  if (!inventory && parsed.ok && parsed.value instanceof Map && parsed.value.get("format") === "senscope-abi3-set") {
    return Object.freeze({kind:"recovery", bytes, detail:"This file contains a profile set. Connect in Glyph and choose Open profile set."});
  }
  if (!parsed.ok || !(parsed.value instanceof Map) || parsed.value.get("format") !== "senscope-glyph-project") {
    return Object.freeze({ kind: "recovery", bytes, detail });
  }
  try {
    const version = materializeProjectJson(parsed.value.get("format_version") ?? null);
    if (version !== 2 ||
        materializeProjectJson(parsed.value.get("native_format_version") ?? null) !== 3) {
      return Object.freeze({ kind: "recovery", bytes, detail });
    }
    const project = await validateAbi3GlyphProject(materializeProjectJson(parsed.value));
    return Object.freeze({ kind: 'abi3', project, bytes });
  } catch (error) {
    return Object.freeze({ kind: 'recovery', bytes, detail: error instanceof Error ? error.message : String(error) });
  }
}

export async function exportAbi3GlyphProject(project: Abi3GlyphProject): Promise<Uint8Array> {
  return utf8.encode(JSON.stringify(await validateAbi3GlyphProject(project), null, 2) + '\n');
}

export function abi3ProjectSource(project: Abi3GlyphProject): Abi3Source {
  return parseNativeAbi3Source(project.native_source_text);
}

/** Glyph's public minimal ABI3 fixture, with no assigned physical inputs. */
export function blankAbi3Source(): Abi3Source {
  const fallback = (target: 'leftStick' | 'rightStick') => ({
    target, priority: 255, asset: 'Center', when: 'true', modifiers: [], xSource: 'neutralX' as const, ySource: 'neutralY' as const,
  });
  return {
    formatVersion: 3, preprocessing: { mode: 'MODE_ULTIMATE', remaps: [], socd: [] },
    axisPolicies: { lsHorizontal: 'off', lsVertical: 'off', rsHorizontal: 'off', rsVertical: 'off' },
    predicates: [], groups: [], modifiers: [], assets: { Center: [[128,128]] }, effects: [fallback('leftStick'), fallback('rightStick')],
    triggers: [], gates: { leftStickDigital: 'false', rightStickDigital: 'false', dpad: 'false' },
    dpad: { routeToDpad: false, bypassLeftStick: false, suppressLeftStickDigital: false },
  };
}

export async function createAbi3GlyphProject(input: Readonly<{
  plate: GlyphPlate; settings: GlyphPackageSettings; source?: string; projectId?: string;
  origin?: 'authored' | 'reconstructed'; storedLabels?: readonly AuthoringManifestSlot[];
}>): Promise<Abi3GlyphProject> {
  if (input.origin !== undefined && input.origin !== 'authored' && input.origin !== 'reconstructed') {
    throw new TypeError('Choose an authored project or a controller import.');
  }
  return validateAbi3GlyphProject({
    format: 'senscope-glyph-project', format_version: 2, native_format_version: 3, glyph_source_pin: abi3GlyphSourcePin,
    project_id: input.projectId ?? crypto.randomUUID(), layout_plate: input.plate, package_settings: input.settings,
    native_source_text: input.source ?? JSON.stringify(blankAbi3Source(), null, 2) + '\n',
    authoring_origin: input.origin ?? 'authored', stored_labels: input.storedLabels ?? [{ slot: 0, displayName: 'Neutral' }],
  });
}
