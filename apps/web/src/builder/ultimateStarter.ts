import type { Abi3Direction, Abi3DigitalOutput, Abi3Source } from '@senscope/glyph-native';
import { blankAbi3Source, glyphPlateLabels, type GlyphPlate } from '@senscope/glyph-project';

const leftDirections = ['leftStickLeft', 'leftStickDown', 'leftStickUp', 'leftStickRight'] as const;
const rightDirections = ['rightStickLeft', 'rightStickDown', 'rightStickUp', 'rightStickRight'] as const;

/** Base stick offsets from the accepted Pikachu ABI3 record, revision 2. */
export function ultimateStarter(plate: GlyphPlate, assignButtons: boolean): Abi3Source {
  const source = blankAbi3Source();
  source.assets = {
    BaseLeft: [[61, 51], [128, 51], [195, 51], [61, 128], [128, 128], [195, 128], [61, 205], [128, 205], [195, 205]],
    BaseRight: [[28, 28], [128, 28], [228, 28], [28, 128], [128, 128], [228, 128], [28, 228], [128, 228], [228, 228]],
  };
  source.effects = [
    {target: 'leftStick', asset: 'BaseLeft', priority: 255, when: 'true', modifiers: [], xSource: 'lsX', ySource: 'lsY'},
    {target: 'rightStick', asset: 'BaseRight', priority: 255, when: 'true', modifiers: [], xSource: 'rsX', ySource: 'rsY'},
  ];
  source.axisPolicies = {lsHorizontal: 'last', lsVertical: 'last', rsHorizontal: 'last', rsVertical: 'last'};
  if (!assignButtons) return source;

  const layout = glyphPlateLabels[plate];
  const fgc = layout === 'FGC';
  const left = fgc ? ['LF8', 'RF10', 'LF7', 'LF6'] : ['LF3', 'LF5', 'LF2', 'LF1'];
  const right = fgc ? ['RF13', 'RF16', 'RF15', 'RF5'] : layout === 'Split FGC'
    ? ['RF5', 'RT1', 'RF8', 'RF9'] : ['RT3', 'RT2', 'RT5', 'RT4'];
  const game = fgc ? ['RF1', 'RF12', 'RF11', 'RF14', 'LT6', 'MB2', 'MB3']
    : ['RF1', 'RF2', 'RF3', 'RF4', 'LT1', 'RF6', 'RF7'];
  const digital = ['buttonA', 'buttonB', 'buttonX', 'buttonY', 'triggerLDigital', 'triggerRDigital', 'buttonR'] as const;
  const group = (physical: string, directions: Abi3Direction[], digitalOutputs: Abi3DigitalOutput[]) => ({
    physical, base: {directions, digital: digitalOutputs, modifier: null}, overrides: [],
  });
  source.groups = [
    ...left.map((button, index) => group(button, [leftDirections[index]!], [])),
    ...right.map((button, index) => group(button, [rightDirections[index]!], [])),
    ...game.map((button, index) => group(button, [], [digital[index]!])),
    group('MB7', [], ['start']),
  ];
  return source;
}
