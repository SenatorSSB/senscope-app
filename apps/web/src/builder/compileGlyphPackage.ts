import {nameLabels,recoverNames} from './abi3Names';
import {abi3GlyphFirmwareTarget} from '@senscope/glyph-protocol/correspondence';
import {ABI3_INPUTS, compileNativeAbi3, parseNativeAbi3Source, decodeAbi3Wrapper} from '@senscope/glyph-native';
import {encodeAuthoringManifest, encodeCompletePackage} from '@senscope/glyph-protocol/package-body';
import {exportAbi3GlyphProject, inspectPortableGlyphProject, type Abi3GlyphProject, type CompleteGlyphProfile} from '@senscope/glyph-project';

const encoder = new TextEncoder();
async function digest(bytes: Uint8Array): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
  return Array.from(new Uint8Array(hash), value => value.toString(16).padStart(2, '0')).join('');
}

export async function compileAbi3WorkingProfile(project: Abi3GlyphProject) {
  const snapshot = new TextDecoder().decode(await exportAbi3GlyphProject(project));
  const checked = await inspectPortableGlyphProject(encoder.encode(snapshot));
  if (checked.kind !== 'abi3') throw Error('Expected a supported portable ABI3 project.');
  const saved = checked.project;
  const {name} = saved.package_settings;
  const profile: CompleteGlyphProfile = Object.freeze({projectId:saved.project_id, snapshot, name, plate:saved.layout_plate});
  const generatedSource = saved.native_source_text;
  const source = parseNativeAbi3Source(generatedSource);
  const compiled = await compileNativeAbi3(generatedSource);
  const wire = await decodeAbi3Wrapper(compiled.wrapper,source.preprocessing);
  const names = nameLabels(saved,source,wire,compiled.report.wrapperSha256);
  if (names.status === 'included' && !await recoverNames(wire,names.labels,compiled.report.wrapperSha256))
    throw Error('Could not verify the modifier names against the device program.');
  const remaps = source.preprocessing.remaps.map(row=>({physical:ABI3_INPUTS.indexOf(row.physical)+1,
    activates:row.activates === 'none' ? 0 : ABI3_INPUTS.indexOf(row.activates)+1}));
  const packageBytes = encodeCompletePackage({...saved.package_settings, plate:saved.layout_plate, nativeBody:compiled.body,
    remaps, socd:[], authoringMetadata:encodeAuthoringManifest(names.labels)});
  const [snapshotSha256,sha256] = await Promise.all([digest(encoder.encode(snapshot)),digest(packageBytes)]);
  const compilation = Object.freeze({
    kind:'compiled', snapshot, generatedSource,
    artifacts:Object.freeze({body:Object.freeze(Array.from(compiled.body)),wrapper:Object.freeze(Array.from(compiled.wrapper)),
      body_sha256:compiled.report.bodySha256,wrapper_sha256:compiled.report.wrapperSha256, report:Object.freeze({...compiled.report, preprocessing_sha256:compiled.report.preprocessingSha256})}),
    identity:Object.freeze({projectId:profile.projectId,projectSourcePin:saved.glyph_source_pin,firmwareTargetPin:abi3GlyphFirmwareTarget,
      snapshotSha256,authoredSourceSha256:compiled.report.sourceSha256!,generatedSourceSha256:compiled.report.sourceSha256!,boundAssets:Object.freeze([])}),
    handoff:Object.freeze({format:'Glyph.PackageBody',version:2,nativeSchema:5,byteLength:packageBytes.length,sha256,copyBytes:()=>packageBytes.slice()})
  });
  return Object.freeze({profile,compilation, nameStorage:names.status});
}
