import {compileNativeAbi3, parseNativeAbi3Source, type Abi3Source} from '@senscope/glyph-native';
import type {Abi3GlyphProject} from '@senscope/glyph-project';
import {encodeAuthoringManifest} from '@senscope/glyph-protocol/complete-package';

type Labels = Abi3GlyphProject['stored_labels'];
const prefix = 'SS3.1:';
const equal = (a: unknown,b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// Predicates and modifier roles retain their order. The wire pools sort and
// deduplicate equal tables, so also retain the alias selected by each effect.
function bindings(source:Abi3Source, wire:Abi3Source) {
  const keys = Object.keys(source.assets);
  const pool = Object.values(wire.assets);
  const byEffect = wire.effects.map(e => keys.indexOf(source.effects.find(
    x => x.target === e.target && x.priority === e.priority)!.asset));
  return [source.predicates.map(p=>p.name),source.modifiers,keys,
    keys.map(key => pool.findIndex(points=>equal(points,source.assets[key]))),byEffect] as const;
}

function pack(source:Abi3Source, wire:Abi3Source, hash:string) {
  // Native identifiers are ASCII. Use short runs for the app's encoded identifiers.
  const text = prefix + hash.slice(0,32) + ':' + JSON.stringify(bindings(source,wire))
    .replaceAll('"Map_1_', '"~m').replaceAll('"Hold_1_', '"~h')
    .replaceAll('"Layout_1_', '"~l').replaceAll('"Condition_1_', '"~c');
  return (text.match(/.{1,64}/g) ?? []).map((displayName,slot)=>({slot,displayName}));
}

export function hasNameIndex(labels:Labels) {
  const text=labels.map(l=>l.displayName).join('');
  if (!/^SS3\.1:[0-9a-f]{32}:/.test(text) ||
      labels.some((l,i)=>l.slot!==i || (i<labels.length-1 && l.displayName.length!==64))) return false;
  try {
    const data=JSON.parse(text.slice(prefix.length+33));
    return Array.isArray(data) && data.length===5 && data.every((list,i)=>Array.isArray(list) &&
      list.every(x=>i<3?typeof x==='string':Number.isInteger(x) && x>=0));
  } catch { return false; }
}

export function nameLabels(project:Abi3GlyphProject, source:Abi3Source, wire:Abi3Source, hash:string) {
  const labels = project.stored_labels;
  const renamed = [...source.modifiers,...source.predicates.map(p=>p.name),...Object.keys(source.assets)]
    .some(key=>/^(Map|Layout|Hold|Condition)_/.test(key));
  const generated = (project.authoring_origin === 'authored' || renamed) && labels.length === 1 &&
    labels[0]?.slot === 0 && labels[0].displayName === 'Neutral';
  if (generated && !source.modifiers.length && !source.predicates.length &&
      Object.keys(source.assets).every(key=>['BaseLeft','BaseRight','Center'].includes(key)))
    return {labels,status:'base'};
  const owned = hasNameIndex(labels) && !equal(source,wire);
  if (!(generated && renamed) && !owned) return {labels,status:'preserved'};
  const packed = pack(source,wire,hash);
  try {
    encodeAuthoringManifest(packed);
    return {labels:packed,status:'included'};
  } catch {
    // Never truncate a name or keep an outdated name-to-table association.
    return {labels:[{slot:0,displayName:'Neutral'}],status:'project-only'};
  }
}

export async function recoverNames(wire:Abi3Source, labels:Labels, hash:string) {
  const marker = prefix + hash.slice(0,32) + ':';
  if (!labels[0]?.displayName.startsWith(marker)) return;
  try {
    const data = labels.map(l=>l.displayName).join('').slice(marker.length)
      .replaceAll('"~m','"Map_1_').replaceAll('"~h','"Hold_1_')
      .replaceAll('"~l','"Layout_1_').replaceAll('"~c','"Condition_1_');
    const [names,roles,keys,indices,refs] = JSON.parse(data) as ReturnType<typeof bindings>;
    const source = structuredClone(wire);
    const condition = (name:string) => names[wire.predicates.findIndex(p=>p.name === name)]!;
    const role = (name:string) => roles[wire.modifiers.indexOf(name)]!;
    const signal = (s:string) => s.startsWith('condition:') ? 'condition:'+condition(s.slice(10)) : s;
    source.modifiers = roles;
    source.predicates.forEach((p,i)=>{
      p.name = names[i]!;
      p.all=p.all.map(signal);
      p.any=p.any.map(signal);
      p.none=p.none.map(signal);
    });
    const pool = Object.values(wire.assets);
    source.assets = Object.fromEntries(keys.map((k,i)=>[k,pool[indices[i]!]!]));
    const bundles = new Set(source.bundleAssets);
    for (const group of source.groups) {
      bundles.add(group.base);
      for (const row of group.overrides) {
        row.predicate=condition(row.predicate);
        bundles.add(row.bundle);
      }
    }
    for (const bundle of bundles) if (bundle.modifier) bundle.modifier=role(bundle.modifier);
    for (const [i,e] of source.effects.entries()) {
      e.asset=keys[refs[i]!]!;
      e.when=signal(e.when);
      e.modifiers=e.modifiers.map(role);
      if (e.excludeModifiers) e.excludeModifiers=e.excludeModifiers.map(role);
    }
    for (const t of source.triggers) t.when=signal(t.when);
    for (const key of ['leftStickDigital','rightStickDigital','dpad'] as const) source.gates[key]=signal(source.gates[key]);
    const checked=parseNativeAbi3Source(JSON.stringify(source));
    if (equal(pack(checked,wire,hash),labels) && (await compileNativeAbi3(checked)).report.wrapperSha256 === hash)
      return checked;
  } catch { /* Unrecognized metadata must never change or prevent a guarded read. */ }
  return undefined;
}
