import { requireGlyphPackageSettings, requireGlyphPlate } from '@senscope/glyph-project';
import {
  decodeAuthoringManifest, isCompleteConfigContent, readCompleteConfigRowRgbSettings,
  type CompleteConfigContent, type CompleteLifecycleDirectory, type RichStoreRead,
} from '@senscope/glyph-protocol/complete-package';

function requireObservation(ok: unknown, detail: string): asserts ok {
  if (!ok) throw new TypeError(detail);
}

/** Resolve one explicitly observed managed record to its owned Config row.
 * This only verifies offline correspondence; no mutation authority is issued. */
export function observedGlyphProfileContext(
  config: CompleteConfigContent, directory: CompleteLifecycleDirectory, read: RichStoreRead,
) {
  requireObservation(isCompleteConfigContent(config), 'Exact captured Config is required.');
  const facts = config.facts;
  requireObservation(facts.rootFormat === 3 && facts.managedFormat === 1 && facts.storeFormat === 1 &&
    facts.incarnation === directory.storeIncarnation && directory.configGeneration === BigInt(facts.crc) &&
    directory.storeIncarnation === read.storeIncarnation && directory.storeGeneration === read.storeGeneration &&
    directory.configGeneration === read.configGeneration && directory.entries.length <= 64 &&
    new Set(directory.entries.map(entry => entry.profileId)).size === directory.entries.length &&
    read.status === 1 && read.protocolVersion === 2 && read.mutationProtocolVersion === 2 && read.recoveryFlags === 0 &&
    read.recordSha256.length === 32 && read.profile?.schemaVersion === 5 && read.profile?.body,
    'Installed Config, directory and guarded READ do not share the same managed observation.');
  const entry = directory.entries.find(entry => entry.profileId === read.profileId);
  const rows = facts.rows.filter(row => row.profileId === read.profileId);
  const row = rows[0];
  requireObservation(entry && entry.revision === read.revision && entry.payloadVersion === 5 && rows.length === 1 && row &&
    row.name === entry.name && row.mode === 3 && row.engine === 1 && row.managedFormat === 1 &&
    !row.legacySelector && !row.customSelector && !row.keyboardSelector &&
    (!row.rgbSlot || row.rgbSlot <= facts.rgbCount && facts.rows.filter(other => other.rgbSlot === row.rgbSlot).length === 1),
    'The selected native record does not have an exact dedicated Config row and RGB slot.');
  const rgb = readCompleteConfigRowRgbSettings(config, row.index);
  const settings = requireGlyphPackageSettings({
    name: row.name, rank: entry.displayRank, backends: row.backends,
    activationBinding: row.activationBinding, menuButtonIcon: row.menuButtonIcon, ...(rgb && {rgb}),
  });
  const metadata = read.authoringMetadata;
  requireObservation(read.recordFormat === 2 && read.authoringState === 'absent' && metadata === undefined ||
    read.recordFormat === 3 && read.authoringState === 'present' && metadata && metadata.length > 0 && metadata.length <= 371,
  'Missing or inconsistent managed record format and authoring state.');
  const authoring = metadata
    ? {kind: 'present' as const, slots: decodeAuthoringManifest(Uint8Array.from(metadata))}
    : {kind: 'absent' as const};
  return { row, entry, settings, plate: requireGlyphPlate(row.plate), authoring };
}
