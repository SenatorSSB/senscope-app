import { describe, expect, it } from 'vitest';
import { compileNativeAbi3 } from '@senscope/glyph-native';
import { abi3ProjectSource, exportAbi3GlyphProject, inspectPortableGlyphProject } from '@senscope/glyph-project';
import { captureCompleteConfigContent, encodeAuthoringManifest, inspectCompletePackageBytes, replayRichReadPayload } from '@senscope/glyph-protocol/complete-package';
import { encodeCompletePackage } from '@senscope/glyph-protocol/package-body';
import fixture from './observedAbi3Synthetic.json' with {type: 'json'};
import { Abi3Session } from '../Abi3Session';
import { reconstructObservedAbi3Profile } from './reconstructObservedAbi3Profile.js';

const hex = (text: string) => Uint8Array.from(text.match(/../g) ?? [], byte => parseInt(byte, 16));
const body = Uint8Array.from(atob(fixture.bodyBase64), byte => byte.charCodeAt(0));
const storedLabels = [{ slot: 2, displayName: 'Orbit West' }, { slot: 19, displayName: '猫' }];
const packageSettings = {
  name: 'Orbit Lab', rank: 7, backends: [7, 1], activationBinding: [9, 2], menuButtonIcon: [25, 0, 9],
  rgb: { buttonColors: [{ button: 8, color: 0x123456 }], defaultColor: 0xabc123, animation: 2, speed: 12 },
};
async function capture(foreign = false, profileBody = body) {
  const section = fixture.foreignContext;
  const config = await captureCompleteConfigContent([hex(foreign ? section.frame : fixture.configFrame)]);
  const guards = { ...fixture.guards, configCrc: foreign ? section.crc : fixture.guards.configCrc };
  const entry = { profileId: guards.id, revision: BigInt(guards.revision), name: packageSettings.name,
    displayRank: packageSettings.rank, payloadVersion: 5, health: 'uninspected' as const };
  const directory = { storeGeneration: BigInt(guards.generation), storeIncarnation: guards.incarnation,
    configGeneration: BigInt(guards.configCrc), entries: [entry] };
  const payload = Uint8Array.of(...hex(fixture.readPrefix), ...profileBody, ...hex(foreign ? section.suffix : fixture.readSuffix));
  return { config, directory, entry, payload, read: replayRichReadPayload(17n, guards, payload) };
}

describe('offline guarded rich ABI3 import', () => {
  it.each([1, 2, 4])('refuses an incompatible engine header (%i) before preparing an editable project', async version => {
    const {config, directory, read} = await capture();
    const changed = [...read.profile.body];
    changed[4] = changed[6] = version;
    await expect(reconstructObservedAbi3Profile(config, directory, {
      ...read, profile:{...read.profile, body:changed},
    })).rejects.toThrow('Senscope can only open and update ABI3 profiles');
  });
  it('retains the READ, Config, record digest, exact stored labels and package through portable export/reopen', async () => {
    const { config, directory, read, payload } = await capture();
    const imported = await reconstructObservedAbi3Profile(config, directory, read);
    expect(imported.association).toEqual({ ...fixture.guards, row: 0, rank: 7 });
    const saved = await exportAbi3GlyphProject(imported.project);
    const reopened = await inspectPortableGlyphProject(saved);
    expect(reopened.kind).toBe('abi3');
    if (reopened.kind !== 'abi3') throw new Error('ABI3 project required');
    expect(Array.from(reopened.bytes)).toEqual(Array.from(saved));
    expect(reopened.project).toEqual(imported.project);
    expect(reopened.project.stored_labels).toEqual(storedLabels);
    expect(reopened.project.package_settings).toEqual(packageSettings);
    const source = abi3ProjectSource(reopened.project);
    expect(source.modifiers.length).toBeGreaterThan(0);
    expect(source.modifiers).toEqual(source.modifiers.map((_, i) => 'm' + (i + 1)));
    const compiled = await compileNativeAbi3(source);
    expect(compiled.body).toEqual(body);
    expect(compiled.wrapper).toEqual(Uint8Array.from(read.profile.wrapper));
    const backup = imported.copyBackup();
    expect(backup.body).toEqual(body);
    expect(backup.wrapper).toEqual(compiled.wrapper);
    expect(backup.readPayload).toEqual(payload);
    expect(backup.config).toEqual(hex(fixture.configRaw));
    expect(backup.recordSha256).toEqual(Uint8Array.from({ length: 32 }, (_, i) => i));
    expect(backup.authoringMetadata).toEqual(hex(fixture.authoringMetadata));
    expect(encodeAuthoringManifest(reopened.project.stored_labels)).toEqual(backup.authoringMetadata);
    expect(backup.packageBody).toEqual(encodeCompletePackage({ ...packageSettings, plate: 4, nativeBody: body,
      authoringMetadata: hex(fixture.authoringMetadata), remaps: config.facts.rows[0]!.remaps, socd: [] }));
    backup.body.fill(0);
    backup.readPayload.fill(0);
    expect(imported.copyBackup().body).toEqual(body);
    expect(imported.exportOriginal()).toEqual(payload);
  });

  it('uses the verified read as a clean baseline before the first local save and on Undo', async () => {
    const {config,directory,read}=await capture();
    const imported=await reconstructObservedAbi3Profile(config,directory,read);
    const session=new Abi3Session();
    expect(await session.inspectAbi3Project(async()=>imported.project,imported)).toBe(true);
    expect(session.applyAbi3Candidate()).toBe(true);
    const working=session.getSnapshot().abi3Working!;
    expect(working).toMatchObject({dirty:false,expectedCurrent:undefined,neutralizedAxes:[]});
    expect(working.originalDescription).toContain('Original READ');
    expect(await session.editAbi3Project(working.generation,{
      package_settings:{...working.project.package_settings,name:'New title'},
    })).toBe(true);
    expect(session.getSnapshot().abi3Working?.dirty).toBe(true);
    session.stepAbi3History('undo');
    expect(session.getSnapshot().abi3Working).toMatchObject({dirty:false,project:imported.project});
    session.stepAbi3History('redo');
    expect(session.getSnapshot().abi3Working?.dirty).toBe(true);
  });

  it('converts an Off axis in the editable Glyph import while retaining the exact READ and package', async () => {
    const observed = await capture();
    const initial = await reconstructObservedAbi3Profile(observed.config, observed.directory, observed.read);
    const source = abi3ProjectSource(initial.project);
    source.axisPolicies.rsVertical = 'off';
    const {body: offBody} = await compileNativeAbi3(source);
    const {config, directory, read, payload} = await capture(false, offBody);
    const imported = await reconstructObservedAbi3Profile(config, directory, read);
    expect(abi3ProjectSource(imported.project).axisPolicies.rsVertical).toBe('off');

    const session = new Abi3Session();
    expect(await session.inspectAbi3Project(async () => imported.project, imported)).toBe(true);
    expect(session.applyAbi3Candidate()).toBe(true);
    const working = session.getSnapshot().abi3Working!;
    expect(working.dirty).toBe(true);
    expect(working.neutralizedAxes).toEqual(['rsVertical']);
    expect(abi3ProjectSource(working.project).axisPolicies).toEqual({...source.axisPolicies, rsVertical: 'neutral'});
    expect(session.originalAbi3Bytes()).toEqual(payload);
    expect(session.copyAbi3OriginalFile('package')).toEqual(imported.copyBackup().packageBody);
  });

  it('rejects a stale generation, ambiguous directory, substituted digest and mismatched native preprocessing', async () => {
    const { config, directory, entry, read } = await capture();
    await expect(reconstructObservedAbi3Profile(config, { ...directory, storeGeneration: 1n }, read)).rejects.toThrow();
    await expect(reconstructObservedAbi3Profile(config, { ...directory, entries: [entry, entry] }, read)).rejects.toThrow();
    await expect(reconstructObservedAbi3Profile(config, directory, { ...read, recordSha256: Array(32).fill(0) })).rejects.toThrow(/READ payload/);
    const foreign = await capture(true);
    await expect(reconstructObservedAbi3Profile(foreign.config, foreign.directory, foreign.read)).rejects.toThrow(/preprocessing digest/);
  });
});
