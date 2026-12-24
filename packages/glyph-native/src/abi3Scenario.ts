import {
  ABI3_AXES, ABI3_DIRECTIONS, ABI3_INPUTS, ABI3_OUTPUTS, ABI3_STICKS, ABI3_TRIGGERS,
  type Abi3Axis, type Abi3Bundle, type Abi3DigitalOutput, type Abi3Direction,
  type Abi3Effect, type Abi3Point, type Abi3Policy, type Abi3Source,
} from './abi3Model.js';
import {parseNativeAbi3Source} from './abi3Compiler.js';

export type Abi3ScenarioSample = readonly string[] | Readonly<{press?:readonly string[]; release?:readonly string[]}>;
export interface Abi3ScenarioAxis {
  axis:Abi3Axis; policy:Abi3Policy;
  held:Abi3Direction[]; rising:Abi3Direction[]; falling:Abi3Direction[];
  cleaned:Abi3Direction[]; locked:Abi3Direction[]; sign:-1|0|1;
}
export interface Abi3ScenarioWinner {
  asset:string; priority:number; kind:'fixed'|'map'; slot:number|null;
  when:string; modifiers:string[]; xSource:Abi3Effect['xSource']; ySource:Abi3Effect['ySource'];
  raw:Abi3Point; miniscreen:Abi3Point;
}
export interface Abi3ScenarioFrame {
  held:string[]; remapped:string[]; pressed:string[]; released:string[]; predicates:string[];
  selectedBundles:{physical:string;predicate:string|null;priority:number|null;bundle:Abi3Bundle}[];
  activeRoles:string[]; buttons:Abi3DigitalOutput[];
  aggregateDirections:Abi3Direction[]; risingDirections:Abi3Direction[]; fallingDirections:Abi3Direction[];
  axes:Abi3ScenarioAxis[];
  winners:Record<Abi3Effect['target'],Abi3ScenarioWinner>;
  outputs:{digital:number;cardinals:number;digitalCardinals:number;dpad:number;ls:Abi3Point;rs:Abi3Point;triggers:[number,number]};
}

function assertInputs(list:readonly string[],kind:string) {
  if (!Array.isArray(list)) throw new TypeError(kind+' requires an array of physical inputs.');
  const unique = new Set(list);
  if (unique.size !== list.length) throw new TypeError(kind+' contains duplicate inputs.');
  for (const id of unique) if (!ABI3_INPUTS.includes(id)) throw new TypeError('Unknown physical input '+id+'.');
  return unique;
}
function heldFor(sample:Abi3ScenarioSample, previous:ReadonlySet<string>): Set<string> {
  if (Array.isArray(sample)) return assertInputs(sample, 'Held sample');
  const action = sample as {press?:readonly string[];release?:readonly string[]};
  if (!action || typeof action !== 'object' || Object.keys(action).some(key => key !== 'press' && key !== 'release'))
    throw new TypeError('Expected a held input list or a press/release sample.');
  const pressed = assertInputs(action.press ?? [],'Press');
  const released = assertInputs(action.release ?? [],'Release');
  const next = new Set(previous);
  for (const id of released) {
    if (pressed.has(id) || !previous.has(id)) throw new TypeError('Invalid release of '+id+' in this sample.');
    next.delete(id);
  }
  for (const id of pressed) {
    if (previous.has(id)) throw new TypeError(id+' is already held.');
    next.add(id);
  }
  return next;
}

type History = {held:number; winner:number; locked:number};
function directions(bits:number, base:number):Abi3Direction[] {
  return ABI3_DIRECTIONS.slice(base,base+2).filter((_,i) => Boolean(bits & 1<<i));
}
/** The two bits are the negative and positive logical contributions of this axis.
 * An alias handoff leaves the aggregate unchanged and therefore produces no edge. */
function stepAxis(policy:Abi3Policy, history:History, held:number) {
  const rising = held & ~history.held;
  const falling = history.held & ~held;
  let locked = 0;
  let cleaned = held;
  if (policy === 'last' || policy === 'lastNoReactivation') {
    locked = held & history.locked;
    if (held !== 3) cleaned = held & ~locked;
    else if (rising === 3) cleaned = 0;
    else if (rising) {
      cleaned = rising;
      if (policy === 'lastNoReactivation') locked |= 3 ^ rising;
    } else cleaned = history.winner;
  } else if (held === 3) {
    if (policy === 'neutral') cleaned = 0;
    if (policy === 'preferNegative') cleaned = 1;
    if (policy === 'preferPositive') cleaned = 2;
  }
  history.held = held;
  history.winner = cleaned;
  history.locked = locked;
  return {rising,falling,locked,cleaned};
}
function outputMask<T>(names:readonly T[], selected:ReadonlySet<T>):number {
  return names.reduce((bits,name,i) => bits | (selected.has(name) ? 1<<i : 0),0);
}
function sortedInputs(ids:ReadonlySet<string>):string[] {return ABI3_INPUTS.filter(id => ids.has(id));}

/** A scenario is a single attached gameplay stream. Creating another evaluator
 * starts fresh history. Source edits require a fresh evaluator and scenario replay. */
export function createAbi3ScenarioEvaluator(input:Abi3Source|string) {
  const source = parseNativeAbi3Source(typeof input === 'string' ? input : JSON.stringify(input));
  const history:History[] = ABI3_AXES.map(()=>({held:0,winner:0,locked:0}));
  const remaps = new Map<string,string>();
  for (const row of source.preprocessing.remaps) if (!remaps.has(row.physical)) remaps.set(row.physical,row.activates);
  const groups = source.groups.map(group => ({...group,overrides:[...group.overrides].sort((a,b)=>a.priority-b.priority)}))
    .sort((a,b) => ABI3_INPUTS.indexOf(a.physical)-ABI3_INPUTS.indexOf(b.physical));
  const effects = [...source.effects].sort((a,b)=>a.priority-b.priority);
  const triggers = [...source.triggers].sort((a,b)=>a.priority-b.priority);
  let previous = new Set<string>();

  function step(sample:Abi3ScenarioSample):Abi3ScenarioFrame {
    const held = heldFor(sample,previous);
    const pressed = sortedInputs(held).filter(id=>!previous.has(id));
    const released = sortedInputs(previous).filter(id=>!held.has(id));
    previous = held;
    const remapped = new Set<string>();
    const signals = new Set(['true']);
    for (const id of held) {
      signals.add('original:'+id);
      const target = remaps.get(id) ?? id;
      if (target !== 'none') {
        remapped.add(target);
        signals.add('preSocd:'+target);
      }
    }
    const predicates:string[] = [];
    for (const p of source.predicates) {
      if (p.all.every(s=>signals.has(s)) && (!p.any.length || p.any.some(s=>signals.has(s))) && !p.none.some(s=>signals.has(s))) {
        signals.add('condition:'+p.name);
        predicates.push(p.name);
      }
    }
    const selectedBundles:Abi3ScenarioFrame['selectedBundles'] = [];
    const roles = new Set<string>();
    const cardinals = new Set<Abi3Direction>();
    const buttons = new Set<Abi3DigitalOutput>();
    for (const group of groups) {
      if (!held.has(group.physical)) continue;
      const choice = group.overrides.find(o=>signals.has('condition:'+o.predicate));
      const bundle = choice?.bundle ?? group.base;
      selectedBundles.push({
        physical:group.physical, predicate:choice?.predicate ?? null, priority:choice?.priority ?? null,
        bundle:{directions:[...bundle.directions], digital:[...bundle.digital], modifier:bundle.modifier},
      });
      if (bundle.modifier !== null) roles.add(bundle.modifier);
      for (const d of bundle.directions) cardinals.add(d);
      for (const b of bundle.digital) buttons.add(b);
    }

    const aggregate = outputMask(ABI3_DIRECTIONS,cardinals);
    let cleanedCardinals = 0;
    const activeAxes = new Set<Abi3Axis>();
    const axes = ABI3_AXES.map((axis,i):Abi3ScenarioAxis => {
      const current = (aggregate >>> (2*i)) & 3;
      const policy = source.axisPolicies[axis];
      const {rising,falling,locked,cleaned} = stepAxis(policy,history[i]!,current);
      if (cleaned) activeAxes.add(axis);
      cleanedCardinals |= cleaned << (2*i);
      return {
        axis,policy,held:directions(current,2*i),rising:directions(rising,2*i),falling:directions(falling,2*i),
        locked:directions(locked,2*i),cleaned:directions(cleaned,2*i),
        sign:cleaned & 1 ? -1 : cleaned & 2 ? 1 : 0,
      };
    });
    const dpadActive = signals.has(source.gates.dpad);
    function winningEffect(target:Abi3Effect['target']):Abi3ScenarioWinner {
      // Admission requires an unconditional fallback for each target.
      const e = effects.find(e=>e.target===target && signals.has(e.when)
        && e.modifiers.every(role=>roles.has(role)) && !e.excludeModifiers?.some(role=>roles.has(role))
        && e.requireAxes?.every(axis=>activeAxes.has(axis)) !== false && !e.neutralAxes?.some(axis=>activeAxes.has(axis))
        && !(e.skipWhenDpadBypass && dpadActive && source.dpad.bypassLeftStick))!;
      const points = source.assets[e.asset]!;
      const sx = e.xSource === 'neutralX' ? 0 : axes[e.xSource === 'lsX' ? 0 : 2]!.sign;
      const sy = e.ySource === 'neutralY' ? 0 : axes[e.ySource === 'lsY' ? 1 : 3]!.sign;
      const slot = points.length === 1 ? null : 5 + 3*sy + sx;
      const [x,y] = points[slot === null ? 0 : slot-1]!;
      return {
        asset:e.asset,priority:e.priority,kind:slot===null?'fixed':'map',slot,when:e.when,modifiers:[...e.modifiers],
        xSource:e.xSource,ySource:e.ySource,raw:[x,y],miniscreen:[x-128,y-128],
      };
    }
    const winners = {leftStick:winningEffect(ABI3_STICKS[0]),rightStick:winningEffect(ABI3_STICKS[1])};
    const values = ABI3_TRIGGERS.map(target => triggers.find(t=>t.target===target && signals.has(t.when))?.value ?? 0);
    const lsFlags = signals.has(source.gates.leftStickDigital) && !(dpadActive && source.dpad.suppressLeftStickDigital);
    const rsFlags = signals.has(source.gates.rightStickDigital);
    return {
      held:sortedInputs(held),remapped:sortedInputs(remapped),pressed,released,predicates,selectedBundles,
      activeRoles:source.modifiers.filter(id=>roles.has(id)), buttons:ABI3_OUTPUTS.filter(id=>buttons.has(id)),
      aggregateDirections:ABI3_DIRECTIONS.filter(id=>cardinals.has(id)),
      risingDirections:axes.flatMap(axis=>axis.rising),fallingDirections:axes.flatMap(axis=>axis.falling),axes,winners,
      outputs:{
        digital:outputMask(ABI3_OUTPUTS,buttons),cardinals:cleanedCardinals,
        digitalCardinals:cleanedCardinals & ((lsFlags?15:0)|(rsFlags?240:0)),
        dpad:dpadActive && source.dpad.routeToDpad ? cleanedCardinals & 15 : 0,
        ls:[...winners.leftStick.raw],rs:[...winners.rightStick.raw],triggers:[values[0]!,values[1]!],
      },
    };
  }
  return {step};
}
export function evaluateAbi3Scenario(source:Abi3Source|string,samples:readonly Abi3ScenarioSample[]):Abi3ScenarioFrame[] {
  const evaluator = createAbi3ScenarioEvaluator(source);
  return samples.map(sample=>evaluator.step(sample));
}
