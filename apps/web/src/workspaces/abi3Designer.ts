import type { DirectionKey, ModifierDirectionalMap, Profile } from "@senscope/domain";
import { parseNativeAbi3Source, type Abi3Effect, type Abi3Point, type Abi3Source } from "@senscope/glyph-native";
import type { Abi3Session } from "../builder/Abi3Session";
import { createDefaultProfile, nextModifierLabel } from "../profile";
import { abi3ModifierName, abi3DpadHold, detachAbi3Map, newAbi3AssetSymbol, newAbi3DpadCenterSymbol } from "./abi3VisualModel";
import { canMirrorDirections, stickCenter } from "./designDirections";

const directions: DirectionKey[] = [1,2,3,4,5,6,7,8,9];
const baseDesigns = [
  {id:"@abi3/base-left-stick", target:"leftStick", label:"Base left stick", xSource:"lsX", ySource:"lsY"},
  {id:"@abi3/base-right-stick", target:"rightStick", label:"Base right stick", xSource:"rsX", ySource:"rsY"},
] as const;
type BaseDesign = typeof baseDesigns[number];

export function abi3BaseDesignStick(id: string) {
  return baseDesigns.find(row => row.id === id)?.target;
}

function baseEffect(source: Abi3Source, base: BaseDesign) {
  const effect = source.effects.find(row => row.target === base.target && row.priority === 255);
  if (!effect) throw new Error(base.label + " is missing its fallback in Controller.");
  return effect;
}

export function abi3DesignRouting(source: Abi3Source | undefined, id: string): {rightOnly:boolean; description?:string} | undefined {
  if (!source) return undefined;
  const base = baseDesigns.find(row => row.id === id);
  if (!base) {
    const effects = abi3MapUses(source,id).editable;
    return effects.length && effects.every(effect => effect.target === "rightStick")
      ? {rightOnly:true} : undefined;
  }
  const effect = source.effects.find(row => row.target === base.target && row.priority === 255);
  const result = {rightOnly:base.target === "rightStick"};
  if (!effect || source.assets[effect.asset]?.length !== 9 ||
      (effect.xSource === base.xSource && effect.ySource === base.ySource)) return result;
  const x = {lsX:"left-stick X", rsX:"right-stick X", neutralX:"no horizontal input"}[effect.xSource];
  const y = {lsY:"left-stick Y", rsY:"right-stick Y", neutralY:"no vertical input"}[effect.ySource];
  return {...result, description:`This stick looks up positions using ${x} and ${y}.`};
}

export function abi3MapUses(source: Abi3Source, id: string) {
  const base = baseDesigns.find(row => row.id === id);
  const asset = base ? baseEffect(source,base).asset : id;
  const uses = source.effects.filter(row => row.asset === asset);
  const hold = abi3DpadHold(source);
  const dpad = hold?.effect.asset === asset ? hold : undefined;
  const editable = uses.filter(row => row !== dpad?.effect && (base ? row.priority === 255 && row.target === base.target : row.priority !== 255));
  return {asset, editable, separate:uses.filter(row => !editable.includes(row)), dpad};
}

export function forkAbi3MapUse(source: Abi3Source, effect: Abi3Effect) {
  const {editable} = abi3MapUses(source,effect.asset);
  const use = editable.find(row => row.target === effect.target && row.priority === effect.priority);
  if (editable.length < 2 || !use || JSON.stringify(use) !== JSON.stringify(effect))
    throw new Error("This stick rule changed. Select its modifier again.");
  const assets = Object.keys(source.assets);
  const name = newAbi3AssetSymbol(nextModifierLabel(assets.map(asset => abi3ModifierName(source, asset))), assets);
  const next = {...source, assets:{...source.assets,[name]:structuredClone(source.assets[effect.asset]!)},
    effects:source.effects.map(row => row === use ? {...row,asset:name} : row)};
  return {source:next, selected:name};
}

export function isFixedDesign(table: ModifierDirectionalMap) {
  return !!table.outputs_by_direction[5] && Object.keys(table.outputs_by_direction).length === 1;
}

function designTable(id: string, label: string, points: readonly Abi3Point[]): ModifierDirectionalMap {
  // Base stick editors can turn a fixed fallback into a directional table.
  const keys = points.length === 1 && !abi3BaseDesignStick(id) ? [5] as const : directions;
  const table: ModifierDirectionalMap = {
    modifier_id:id, label, symmetry_mode:"NONE",
    outputs_by_direction: Object.fromEntries(keys.map((direction,index) => {
      const [raw_x,raw_y] = points[points.length === 1 ? 0 : index]!;
      return [direction, {raw_x,raw_y}];
    })),
  };
  if (!isFixedDesign(table) && canMirrorDirections(table)) table.symmetry_mode = "MIRROR_HORIZONTAL";
  return table;
}

export function abi3DesignProfile(source: Abi3Source, name: string, datasetId = "ssbu-13.0.1-gc-left-stick"): Profile {
  const baseAssets = new Set(baseDesigns.map(base => baseEffect(source,base).asset));
  const dpadCenter = abi3DpadHold(source)?.effect;
  const modifierAssets = new Set(source.effects.filter(effect => effect.priority !== 255 && effect !== dpadCenter).map(effect => effect.asset));
  const modifiers = baseDesigns.map(base => designTable(base.id,base.label,source.assets[baseEffect(source,base).asset]!));
  for (const [asset, points] of Object.entries(source.assets)) {
    if ((!baseAssets.has(asset) && asset !== dpadCenter?.asset) || modifierAssets.has(asset))
      modifiers.push(designTable(asset,abi3ModifierName(source, asset),points));
  }
  return {...createDefaultProfile(datasetId), profile_id:name, modifiers};
}

function rawPoints(table: ModifierDirectionalMap): Abi3Point[] {
  const keys = isFixedDesign(table) ? [5] as const : directions;
  return keys.map(direction => {
    const {raw_x,raw_y} = table.outputs_by_direction[direction] ?? stickCenter;
    return [raw_x,raw_y];
  });
}

/** Merge touched coordinate tables into the latest native source, retaining all other authoring. */
export function mergeAbi3Design(source: Abi3Source, before: Profile, after: Profile) {
  const next = structuredClone(source);
  const originals = new Map(before.modifiers.map(table => [table.modifier_id, table]));
  const edited = new Map(after.modifiers.map(table => [table.modifier_id, table]));
  const ids = new Map<string,string>();
  for (const base of baseDesigns) {
    const prior = originals.get(base.id);
    const table = edited.get(base.id);
    if (!prior || !table || table.label !== prior.label) throw new Error(base.label + " is a permanent design entry.");
    const points = rawPoints(table);
    const oldPoints = JSON.stringify(rawPoints(prior));
    if (JSON.stringify(points) === oldPoints) continue;
    const effect = baseEffect(next,base);
    const livePoints = source.assets[baseEffect(source,base).asset]!;
    if (JSON.stringify(rawPoints(designTable(base.id,base.label,livePoints))) !== oldPoints)
      throw new Error(base.label + " changed in Controller. Resolve the two edits before saving.");
    if (next.effects.some(row => row !== effect && row.asset === effect.asset)) {
      effect.asset = newAbi3AssetSymbol(base.label,Object.keys(next.assets));
    }
    next.assets[effect.asset] = points;
    if (livePoints.length === 1) {
      effect.xSource = base.xSource;
      effect.ySource = base.ySource;
    }
  }
  for (const [asset, prior] of originals) {
    if (abi3BaseDesignStick(asset)) continue;
    const table = edited.get(asset);
    if (table && table.label === prior.label && JSON.stringify(rawPoints(table)) === JSON.stringify(rawPoints(prior))) continue;
    if (JSON.stringify(source.assets[asset]) !== JSON.stringify(rawPoints(prior))) {
      throw new Error(prior.label + " changed in Controller. Resolve the two edits before saving.");
    }
    const {separate, editable, dpad} = abi3MapUses(next,asset);
    if (dpad && !editable.length) throw new Error("This coordinate now belongs to the D-pad assignment. Reopen the design.");
    if (separate.length) {
      const protectedAsset = dpad ? newAbi3DpadCenterSymbol(next) : newAbi3AssetSymbol("Base stick",Object.keys(next.assets));
      next.assets[protectedAsset] = next.assets[asset]!;
      separate.forEach(effect => {effect.asset = protectedAsset;});
    }
    if (!table) {
      detachAbi3Map(next, asset);
      delete next.assets[asset];
    }
    else if (table.label !== prior.label) {
      const renamed = newAbi3AssetSymbol(table.label, Object.keys(next.assets));
      next.assets = Object.fromEntries(Object.entries(next.assets).map(([name,points]) =>
        name === asset ? [renamed,rawPoints(table)] : [name,points]));
      for (const effect of next.effects) if (effect.asset === asset) effect.asset = renamed;
      ids.set(asset,renamed);
    } else next.assets[asset] = rawPoints(table);
  }
  for (const [id, table] of edited) {
    if (originals.has(id)) continue;
    const name = newAbi3AssetSymbol(table.label, Object.keys(next.assets));
    next.assets[name] = rawPoints(table);
    ids.set(id,name);
  }
  return {source:next, ids};
}

function liveAbi3DesignSource(session: Abi3Session, projectId: string) {
  const live = session.getSnapshot();
  const working = live.abi3Working;
  if (!working || working.project.project_id !== projectId || live.busy || live.editing) {
    throw new Error("Open this profile and finish its current edit before applying the design.");
  }
  const text = live.abi3Draft ?? working.project.native_source_text;
  return parseNativeAbi3Source(text);
}

export function separateAbi3DesignUse(session: Abi3Session, projectId: string, effect: Abi3Effect, profile: Profile) {
  const fork = forkAbi3MapUse(liveAbi3DesignSource(session, projectId),effect);
  const text = JSON.stringify(fork.source,null,2) + "\n";
  parseNativeAbi3Source(text);
  session.setAbi3SourceDraft(text,"separate modifier for one rule");
  return {selected:fork.selected,profile:abi3DesignProfile(fork.source,profile.profile_id,profile.dataset_id)};
}

export function saveAbi3Design(session: Abi3Session, projectId: string, before: Profile, after: Profile, selected: string) {
  const source = liveAbi3DesignSource(session, projectId);
  const merged = mergeAbi3Design(source,before,after);
  const newText = JSON.stringify(merged.source,null,2) + "\n";
  if (newText !== JSON.stringify(source,null,2) + "\n") {
    // Validate the actual compiled capacity before accepting the staged design.
    parseNativeAbi3Source(newText);
    session.setAbi3SourceDraft(newText, null);
  }
  return {
    profile:abi3DesignProfile(merged.source,after.profile_id,after.dataset_id),
    selected:merged.ids.get(selected) ?? selected,
    ids:merged.ids,
  };
}
