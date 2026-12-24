import {expect, it} from 'vitest';
import {createAbi3GlyphProject, exportAbi3GlyphProject, inspectPortableGlyphProject, glyphProfileBackends,
  abi3GlyphSourcePin, type GlyphProfileBackend} from '@senscope/glyph-project';
import {inspectCompletePackageBytes} from '@senscope/glyph-protocol/complete-package';
import {compileAbi3WorkingProfile} from './compileGlyphPackage';

const subsets=Array.from({length:15},(_,i)=>glyphProfileBackends.filter((_,bit)=>(i+1)&(1<<bit)).map(b=>b.id));

/** Independent minimal protobuf reader for the field6 packed enum witness.
 * It does not use the production package codec or encoder. */
function bytesField(bytes:Uint8Array, wanted:number):Uint8Array {
  let at=0;
  function integer():number {let value=0,shift=0;for(;;){const b=bytes[at++]!;value+=(b&127)*2**shift;if(b<128)return value;shift+=7;}}
  while(at<bytes.length){const key=integer(),wire=key&7;if(wire===0){integer();continue;}
    if(wire!==2)throw Error('Unexpected wire type');const count=integer(),value=bytes.slice(at,at+count);at+=count;
    if((key>>3)===wanted)return value;
  }throw Error('Missing protobuf field '+wanted);
}

async function create(backends:readonly GlyphProfileBackend[], projectId='backend-profile') {
  return createAbi3GlyphProject({projectId, settings:{name:'Backend proof',rank:7,backends},plate:3});
}
async function compile(profile:Awaited<ReturnType<typeof create>>) {
  return (await compileAbi3WorkingProfile(profile)).compilation;
}

it.each(subsets.map(backends=>({name:backends.join(','),backends})))('validates portable roundtrip and exact compilation for backend subset $name',async({backends})=>{
  const original=await create(backends);
  const first=await compile(original);
  const bytes=await exportAbi3GlyphProject(original);
  const reopened=await inspectPortableGlyphProject(bytes);
  if(reopened.kind!=='abi3')throw Error(reopened.detail);
  expect(reopened.project).toEqual(original);
  expect(reopened.project.package_settings.backends).toEqual(backends);
  expect(await exportAbi3GlyphProject(reopened.project)).toEqual(bytes);
  const second=await compile(reopened.project);
  expect(second.handoff.copyBytes()).toEqual(first.handoff.copyBytes());
  expect(second.handoff.sha256).toBe(first.handoff.sha256);
  const packageBytes=second.handoff.copyBytes();
  expect(inspectCompletePackageBytes(packageBytes).backends).toEqual(backends);
  expect(Array.from(bytesField(bytesField(packageBytes,4),6))).toEqual(backends);
});

it('keeps backend declaration order and native modifier/preprocessing bytes unchanged',async()=>{
  const reference=await compile(await create([2,3,7]));
  for(const backends of [[1],[1,2,3,7],[7,3,1,2],[2,3,7]] as const){
    const profile=await create(backends),next=await compile(profile);
    expect(profile.package_settings.backends).toEqual(backends);
    expect(inspectCompletePackageBytes(next.handoff.copyBytes()).backends).toEqual(backends);
    expect(next.generatedSource).toBe(reference.generatedSource);
    expect(next.artifacts.body).toEqual(reference.artifacts.body);
    expect(next.artifacts.wrapper).toEqual(reference.artifacts.wrapper);
    expect(next.artifacts.report.preprocessing_sha256).toBe(reference.artifacts.report.preprocessing_sha256);
    expect(next.identity.firmwareTargetPin).toBe(abi3GlyphSourcePin);
  }
});

it('keeps independent profile applicability and three-backend projects exact',async()=>{
  const a=await create([1,2],'A'),b=await create([3,7],'B'),old=await create([2,3,7],'old');
  const before=await exportAbi3GlyphProject(b);
  for(const [profile,backends] of [[a,[1,2]],[b,[3,7]],[old,[2,3,7]]] as const){
    const opened=await inspectPortableGlyphProject(await exportAbi3GlyphProject(profile));
    if(opened.kind!=='abi3')throw Error(opened.detail);
    expect(opened.project.package_settings.backends).toEqual(backends);
    expect(inspectCompletePackageBytes((await compile(opened.project)).handoff.copyBytes()).backends).toEqual(backends);
  }
  expect(await exportAbi3GlyphProject(b)).toEqual(before);
});
