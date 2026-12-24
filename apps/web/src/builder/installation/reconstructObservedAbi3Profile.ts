import {recoverNames} from '../abi3Names';
import { ABI3_INPUTS, compileNativeAbi3, decodeAbi3Wrapper, type Abi3Preprocessing } from '@senscope/glyph-native';
import { createAbi3GlyphProject } from '@senscope/glyph-project';
import {
  copyCompleteConfigEvidence, encodeAuthoringManifest, isAbi3NativeBody,
  replayRichReadPayload,
  type CompleteConfigContent, type CompleteLifecycleDirectory, type RichStoreRead,
} from '@senscope/glyph-protocol/complete-package';
import { compileAbi3WorkingProfile } from '../compileGlyphPackage';
import { observedGlyphProfileContext } from './observedProfileContext.js';

export const unsupportedGlyphProfile = 'Senscope can only open and update ABI3 profiles. This slot stays on Glyph.';

const equal = (a: ArrayLike<number>, b: ArrayLike<number>) => a.length === b.length && Array.from(a).every((byte,i) => byte === b[i]);

/** Editable source and exact backup are different products of a guarded rich READ.
 * Only the project is portable. The association describes that historical READ
 * and is never an install/update target or a grant. */
export async function reconstructObservedAbi3Profile(
  config: CompleteConfigContent, directory: CompleteLifecycleDirectory, read: RichStoreRead,
) {
  if (!isAbi3NativeBody(read.profile.body ?? [])) throw new TypeError(unsupportedGlyphProfile);
  const { row, entry, settings, plate, authoring } = observedGlyphProfileContext(config, directory, read);
  if (authoring.kind !== 'present' || !read.authoringMetadata) throw new TypeError('Expected rich authoring metadata for editable ABI3 import.');
  if (row.socd.length) throw new TypeError('ABI3 requires a dedicated pair-free Ultimate Config row.');

  const payload = Uint8Array.from(read.payload);
  const wrapper = Uint8Array.from(read.profile.wrapper);
  const body = Uint8Array.from(read.profile.body);
  const metadata = Uint8Array.from(read.authoringMetadata);
  const backupConfig = Uint8Array.from(copyCompleteConfigEvidence(config).raw);
  const recordDigest = Uint8Array.from(read.recordSha256);
  const guards = {
    incarnation: directory.storeIncarnation, generation: Number(directory.storeGeneration), configCrc: config.facts.crc,
    id: entry.profileId, revision: Number(entry.revision),
  };
  const association = Object.freeze({ ...guards, rank: entry.displayRank, row: row.index });
  // Reparse the received payload through the guarded wire decoder before associating
  // its parsed fields with a project or handing the exact input back to an exporter.
  const decoded = replayRichReadPayload(read.token, guards, payload);
  if (!decoded || !decoded.authoringMetadata || !equal(decoded.profile.wrapper, wrapper) ||
      !equal(decoded.profile.body, body) || !equal(decoded.authoringMetadata, metadata) || !equal(decoded.recordSha256, recordDigest)) {
    throw new TypeError('Retained READ payload differs from the observed profile components.');
  }

  const preprocessing: Abi3Preprocessing = {
    mode: 'MODE_ULTIMATE', socd: [], remaps: row.remaps.map(({physical, activates}) => {
      const input = ABI3_INPUTS[physical - 1], output = activates === 0 ? 'none' : ABI3_INPUTS[activates - 1];
      if (!input || !output) throw new TypeError('Config contains an invalid input remap.');
      return { physical: input, activates: output };
    }),
  };
  const wire = await decodeAbi3Wrapper(wrapper, preprocessing);
  const hash = (await compileNativeAbi3(wire)).report.wrapperSha256;
  const named = await recoverNames(wire,authoring.slots,hash);
  const source = named ?? wire;
  const project = await createAbi3GlyphProject({
    plate, settings, storedLabels: authoring.slots, source: JSON.stringify(source, null, 2) + '\n', origin: 'reconstructed',
  });
  const compiled = await compileNativeAbi3(project.native_source_text);
  if (!equal(compiled.wrapper, wrapper) || !equal(compiled.body, body) || !equal(encodeAuthoringManifest(project.stored_labels), metadata)) {
    throw new TypeError('Reconstructed ABI3 source or authoring labels differ from the guarded READ.');
  }
  const packageBytes = (await compileAbi3WorkingProfile(project)).compilation.handoff.copyBytes();
  return Object.freeze({
    kind: 'abi3' as const, project, association,
    recoveredNames: named ? 'Restored modifier and sublayer names from Glyph.' : 'Stored authoring labels were preserved. Predicate, modifier-role and asset names were generated from their wire order. Replacement priorities preserve their order within each physical input.',
    exportOriginal: () => payload.slice(),
    copyBackup: () => ({
      readPayload: payload.slice(), config: backupConfig.slice(), wrapper: wrapper.slice(), body: body.slice(),
      authoringMetadata: metadata.slice(), recordSha256: recordDigest.slice(), packageBody: packageBytes.slice(),
    }),
  });
}
