/** Glyph native Ultimate encoding 3 / engine ABI 3. Array order is significant. */
export const ABI3_AXES = ['lsHorizontal', 'lsVertical', 'rsHorizontal', 'rsVertical'] as const;
export const ABI3_POLICIES = ['off', 'neutral', 'preferNegative', 'preferPositive', 'last', 'lastNoReactivation'] as const;
export const ABI3_STICKS = ['leftStick', 'rightStick'] as const;
export const ABI3_TRIGGERS = ['triggerL', 'triggerR'] as const;
export const ABI3_X_SOURCES = ['neutralX', 'lsX', 'rsX'] as const;
export const ABI3_Y_SOURCES = ['neutralY', 'lsY', 'rsY'] as const;
export const ABI3_DIRECTIONS = [
  'leftStickLeft', 'leftStickRight', 'leftStickDown', 'leftStickUp',
  'rightStickLeft', 'rightStickRight', 'rightStickDown', 'rightStickUp',
] as const;
export const ABI3_OUTPUTS = [
  'buttonA', 'buttonB', 'buttonX', 'buttonY', 'buttonL', 'buttonR',
  'triggerLDigital', 'triggerRDigital', 'start', 'select', 'home', 'capture',
  'leftStickClick', 'rightStickClick',
] as const;
export const ABI3_GATES = ['leftStickDigital', 'rightStickDigital', 'dpad'] as const;
export const ABI3_DPAD = ['routeToDpad', 'bypassLeftStick', 'suppressLeftStickDigital'] as const;
export const ABI3_INPUTS = Object.freeze(
  ([['LF', 16], ['RF', 16], ['LT', 8], ['RT', 8], ['MB', 12]] as const)
    .flatMap(([prefix, count]) => Array.from({length: count}, (_, i) => prefix + (i + 1))),
);
export type Abi3Axis = typeof ABI3_AXES[number];
export type Abi3Policy = typeof ABI3_POLICIES[number];
export type Abi3Direction = typeof ABI3_DIRECTIONS[number];
export type Abi3DigitalOutput = typeof ABI3_OUTPUTS[number];
export type Abi3Point = [number, number];
export interface Abi3Preprocessing {
  mode: 'MODE_ULTIMATE';
  remaps: {physical: string; activates: string}[];
  socd: never[];
}
export interface Abi3Predicate {
  name: string;
  all: string[];
  any: string[];
  none: string[];
}
export interface Abi3Bundle {
  directions: Abi3Direction[];
  digital: Abi3DigitalOutput[];
  modifier: string | null;
}
export interface Abi3Override {
  predicate: string;
  priority: number;
  bundle: Abi3Bundle;
}
export interface Abi3Group {
  physical: string;
  base: Abi3Bundle;
  overrides: Abi3Override[];
}
export interface Abi3Effect {
  target: typeof ABI3_STICKS[number];
  priority: number;
  when: string;
  modifiers: string[];
  excludeModifiers?: string[];
  asset: string;
  xSource: typeof ABI3_X_SOURCES[number];
  ySource: typeof ABI3_Y_SOURCES[number];
  requireAxes?: Abi3Axis[];
  neutralAxes?: Abi3Axis[];
  skipWhenDpadBypass?: boolean;
}
export interface Abi3Trigger {
  target: typeof ABI3_TRIGGERS[number];
  priority: number;
  when: string;
  value: number;
}
export interface Abi3Source {
  formatVersion: 3;
  preprocessing: Abi3Preprocessing;
  axisPolicies: Record<Abi3Axis, Abi3Policy>;
  predicates: Abi3Predicate[];
  groups: Abi3Group[];
  modifiers: string[];
  assets: Record<string, Abi3Point[]>;
  effects: Abi3Effect[];
  triggers: Abi3Trigger[];
  gates: Record<typeof ABI3_GATES[number], string>;
  dpad: Record<typeof ABI3_DPAD[number], boolean>;
  /** A byte-exact semantic inverse includes unused entries of the bundle bank. */
  bundleAssets?: Abi3Bundle[];
}
