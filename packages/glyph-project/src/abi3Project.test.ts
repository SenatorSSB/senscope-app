import { describe, expect, it } from 'vitest';
import { compileNativeAbi3 } from '@senscope/glyph-native';
import { abi3ProjectSource, createAbi3GlyphProject, exportAbi3GlyphProject, inspectStoredGlyphProject, inspectPortableGlyphProject } from './abi3Project.js';

const input = { projectId: 'offline-abi3', plate: 1, settings: { name: 'Blank', rank: 0, backends: [1, 3] } } as const;
const utf8 = new TextEncoder();

describe('portable ABI3 project', () => {
  it('creates the canonical minimal blank project with independent raw center fallbacks', async () => {
    const project = await createAbi3GlyphProject(input);
    expect((await compileNativeAbi3(project.native_source_text)).body.length).toBe(130);
    expect(project.stored_labels).toEqual([{ slot: 0, displayName: 'Neutral' }]);
    const bytes = await exportAbi3GlyphProject(project);
    const pretty = utf8.encode('  \n' + new TextDecoder().decode(bytes));
    const opened = await inspectPortableGlyphProject(pretty);
    expect(opened.bytes).toEqual(pretty);
    expect(opened.kind).toBe('abi3');
    if (opened.kind === 'abi3') expect(opened.project).toEqual(project);
  });

  it('preserves independent author names, literal source, ordered overrides and nine asymmetric slots across reopen', async () => {
    const blank = await createAbi3GlyphProject(input);
    const source = abi3ProjectSource(blank);
    source.modifiers.push('RightOnly');
    source.assets.Angles = Array.from({ length: 9 }, (_, slot) => [45 + slot, 193 - slot]);
    source.effects.push({ target:'rightStick', priority:17, when:'true', modifiers:['RightOnly'], asset:'Angles', xSource:'lsX', ySource:'rsY' });
    source.groups.push({ physical:'RF1', base:{ digital:['buttonA'], directions:['leftStickUp'], modifier:'RightOnly' }, overrides:[] });
    source.predicates.push({ name:'Hold', all:['original:LT3'], any:[], none:[] });
    source.groups[0]!.overrides.push({ predicate:'Hold', priority:321, bundle:{ directions:['rightStickRight'], digital:['buttonB'], modifier:null } });
    const authored = JSON.stringify(source, null, 4) + '\n';
    const project = await createAbi3GlyphProject({ ...input, source: authored, storedLabels:[{ slot:7, displayName:'Stored label' }] });
    const opened = await inspectPortableGlyphProject(await exportAbi3GlyphProject(project));
    if (opened.kind !== 'abi3') throw new Error('ABI3 project did not reopen');
    expect(opened.project.native_source_text).toBe(authored);
    expect(opened.project.stored_labels).toEqual([{ slot:7, displayName:'Stored label' }]);
    expect(abi3ProjectSource(opened.project)).toEqual(source);
    expect((await compileNativeAbi3(opened.project.native_source_text)).wrapper).toEqual((await compileNativeAbi3(authored)).wrapper);
  });

  it('returns unsupported stored files intact for recovery', async () => {
    const project = await createAbi3GlyphProject(input);
    const bytes = utf8.encode(JSON.stringify({...project, native_format_version: 99}));
    expect(await inspectStoredGlyphProject(bytes)).toMatchObject({kind:'recovery',bytes});
    expect(await inspectPortableGlyphProject(bytes)).toMatchObject({kind:'recovery',bytes});
  });

  it('rejects unsupported provenance in a backup and on creation', async () => {
    const project = await createAbi3GlyphProject(input);
    const existing = {...project, authoring_origin:'unknown' as const};
    const opened = await inspectPortableGlyphProject(utf8.encode(JSON.stringify(existing)));
    expect(opened.kind).toBe('recovery');
    // @ts-expect-error Creation also guards an untyped caller.
    await expect(createAbi3GlyphProject({...input,origin:'unknown'})).rejects.toThrow('authored project');
  });

  it('checks both versions and the embedded program before opening a file', async () => {
    const project = await createAbi3GlyphProject(input);
    for (const version of [1,2,4]) {
      const source = {...abi3ProjectSource(project),formatVersion:version};
      for (const patch of [{native_format_version:version},{native_source_text:JSON.stringify(source)}]) {
        const bytes = utf8.encode(JSON.stringify({...project,...patch}));
        expect(await inspectPortableGlyphProject(bytes)).toMatchObject({kind:'recovery',bytes});
      }
    }
  });

  it('retains the original bytes for unknown project fields and future versions', async () => {
    const blank = await createAbi3GlyphProject(input);
    for (const extra of [{ format_version:27 }, { selectedUpdateTarget:123 }]) {
      const bytes = utf8.encode(JSON.stringify({ ...blank, ...extra }));
      const opened = await inspectPortableGlyphProject(bytes);
      expect(opened.kind).toBe('recovery');
      expect(opened.bytes).toEqual(bytes);
    }
  });
});
