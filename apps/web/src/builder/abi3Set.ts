import {parseStrictJsonUtf8, type Abi3Bundle} from '@senscope/glyph-native';
import {abi3ProjectSource, materializeProjectJson, validateAbi3GlyphProject, type Abi3GlyphProject} from '@senscope/glyph-project';
import {checkAgentProject} from './agentProject';
import {compileAbi3WorkingProfile} from './compileGlyphPackage';

export const setFormat = 'senscope-abi3-set';
export const setRoutes = {dinput:1,xinput:2,gamecube:3,switch:7} as const;
export type Abi3Set = {format:typeof setFormat; version:1; profiles:Abi3GlyphProject[]; defaults:Record<string,string>};
export const setLimit = 16 * 1024 * 1024;

export function readSetJson(bytes:Uint8Array) {
  if (bytes.length > setLimit) throw Error('Profile set exceeds 16 MiB.');
  const result = parseStrictJsonUtf8(bytes);
  if (!result.ok) throw Error(result.diagnostic.message);
  return materializeProjectJson(result.value);
}

// Array order is the desired display order. References are portable project IDs,
// never installed slot IDs. Only the browser’s file merge preserves omitted entries.
export async function validateSet(input:unknown, allowEmpty=false):Promise<Abi3Set> {
  return checkSet(input,allowEmpty);
}

// Use the bytes produced during validation so the uploader does not compile
// each profile a second time. Rank on the device always follows array order.
export async function validateForUpload(input:unknown) {
  const bodies:Uint8Array[]=[];
  const set=await checkSet(input,false,bodies);
  return {set,bodies};
}

async function checkSet(input:unknown,allowEmpty:boolean,bodies?:Uint8Array[]):Promise<Abi3Set> {
  if ((input as {format?:unknown})?.format === 'senscope-glyph-project')
    throw Error('This file contains one profile. Choose My Profiles → Open / Import to open it.');
  const value = input as Abi3Set;
  if (value?.format !== setFormat || value.version !== 1 ||
      Object.keys(value).some(key=>!['format','version','profiles','defaults'].includes(key)) ||
      !Array.isArray(value.profiles) || (!allowEmpty && !value.profiles.length) || value.profiles.length>30 ||
      !value.defaults || typeof value.defaults!=='object' || Array.isArray(value.defaults))
    throw Error('Expected an ABI3 set with up to 30 profiles and a defaults object.');
  const profiles:Abi3GlyphProject[]=[];
  for (const raw of value.profiles) {
    try {
      const project = await validateAbi3GlyphProject(raw);
      if (profiles.some(p=>p.project_id===project.project_id)) throw Error('Duplicate project ID in set.');
      checkAgentProject(project,abi3ProjectSource(project));
      const ordered=bodies ? {...project,package_settings:{...project.package_settings,rank:profiles.length}} : project;
      const {compilation}=await compileAbi3WorkingProfile(ordered);
      bodies?.push(compilation.handoff.copyBytes());
      profiles.push(project);
    } catch (reason) {
      throw Error('Slot ' + (profiles.length + 1) + ' — ' + (reason instanceof Error ? reason.message : String(reason)));
    }
  }
  const defaults:Record<string,string>={};
  for (const [mode,id] of Object.entries(value.defaults).sort()) {
    const project = profiles.find(p=>p.project_id===id);
    const routes = project?.package_settings.backends;
    if (!Object.hasOwn(setRoutes,mode) || !routes || (routes.length && !routes.includes(setRoutes[mode as keyof typeof setRoutes])))
      throw Error('Missing or incompatible default for '+mode);
    defaults[mode]=id;
  }
  const result:Abi3Set={format:setFormat,version:1,profiles,defaults};
  if (new TextEncoder().encode(JSON.stringify(result)).length>setLimit) throw Error('Profile set exceeds 16 MiB.');
  return result;
}

// Beta 1 can store and recover both modes, but leaves these keys dark.
// A warning must never block an exact recovery or rewrite a saved colour.
export function lightingWarning(set:Abi3Set,animatedKeys:boolean) {
  if (animatedKeys) return;
  const slot=set.profiles.findIndex(project=>{
    const mode=project.package_settings.rgb?.animation;
    return mode===2 || mode===3;
  });
  if (slot<0) return;
  return 'Slot '+(slot+1)+' uses Breathe or Reactive. These modes stay dark on this firmware. Update Glyph or choose Static for steady lighting.';
}

function hasClick(bundle:Abi3Bundle) {
  return bundle.digital.includes('leftStickClick') || bundle.digital.includes('rightStickClick');
}

// Check the validated set before retention and again against the live identity
// before BEGIN. Even inactive overrides and unreferenced assets enter the pool.
export function requireSupportedButtons(set:Abi3Set, stickClicks:boolean) {
  if (stickClicks) return;
  const slot=set.profiles.findIndex(project=>{
    const source=abi3ProjectSource(project);
    return source.bundleAssets?.some(hasClick) ||
      source.groups.some(g=>hasClick(g.base) || g.overrides.some(o=>hasClick(o.bundle)));
  });
  if (slot>=0)
    throw Error('Slot '+(slot+1)+' uses L3 or R3. Update Glyph firmware or remove the stick clicks. No profiles were written.');
}

export async function setDigest(set:Abi3Set) {
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(set)));
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}

export function setInventory(set: Abi3Set) {
  const rows = set.profiles.map((profile, i) => ({
    slot:i+1, name:profile.package_settings.name, projectId:profile.project_id,
  }));
  const defaults = Object.entries(set.defaults).map(([mode,id]) => ({
    mode, slot:rows.find(row=>row.projectId===id)!.slot,
  }));
  return {rows, defaults};
}

export function setChanges(before:Abi3Set,after:Abi3Set) {
  const inventory = setInventory(after);
  const rows=after.profiles.map((profile,i)=>{
    const from=before.profiles.findIndex(p=>p.project_id===profile.project_id);
    const prior=before.profiles[from];
    return {...inventory.rows[i]!,
      previousSlot:from<0?null:from+1,operation:!prior?'create':JSON.stringify(prior)===JSON.stringify(profile)?'retain':'update'};
  });
  const retained=before.profiles.filter(p=>!rows.some(r=>r.projectId===p.project_id)).map(p=>p.package_settings.name);
  return {rows, retainedAfterSet:retained, defaults:inventory.defaults.map(({mode,slot})=>({
    mode, slot, changed:before.defaults[mode]!==after.defaults[mode],
  }))};
}

export function checkSetReturn(start: Abi3Set, result: Abi3Set) {
  const missing = start.profiles.filter(p => !result.profiles.some(row => row.project_id === p.project_id));
  if (missing.length) throw Error('Keep each original project ID. Missing ' +
    missing.map(p => p.package_settings.name).join(', ') + '. Use set-edit to replace a slot.');
}
