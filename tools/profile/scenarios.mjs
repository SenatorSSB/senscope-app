import {isDeepStrictEqual} from 'node:util';
import {evaluateAbi3Scenario} from '@senscope/glyph-native';
import {
  abi3LayerName, abi3LayoutPredicates, abi3ModifierName, abi3RoleName,
} from '../../apps/web/src/workspaces/abi3VisualModel.ts';
import {check, fields, list, requireButtons} from './inputs.mjs';

export function holds(text) {
  check(text, 'Pass --steps "RF1;RF1+LT3;LT3;-" with each complete held set in order.');
  return text.split(';').map(step => step === '-' ? [] : step.split('+'));
}

// Compare hardware-facing fields. Names and ordinals of pooled assets may
// differ after decoding. Keep the original display names in the user result.
export function simulate(profile, steps) {
  const {source, decoded, project} = profile;
  for (const keys of steps) requireButtons(keys, project.layout_plate);
  const frames = evaluateAbi3Scenario(source, steps);
  const wire = evaluateAbi3Scenario(decoded, steps);
  const layers = new Set(abi3LayoutPredicates(source).map(layer => layer.name));
  return frames.map((frame, i) => {
    check(isDeepStrictEqual(frame.outputs, wire[i].outputs), 'Decoded outputs differ at step ' + (i+1));
    const {leftStick:left, rightStick:right} = frame.winners;
    return {
      held:frame.held, pressed:frame.pressed, released:frame.released,
      output:{
        buttons:frame.buttons, leftOffset:left.miniscreen, rightOffset:right.miniscreen,
        triggers:frame.outputs.triggers, dpad:frame.outputs.dpad,
        digitalCardinals:frame.outputs.digitalCardinals,
        leftWinner:abi3ModifierName(source, left.asset), rightWinner:abi3ModifierName(source, right.asset),
        leftSlot:left.slot, rightSlot:right.slot, leftPriority:left.priority, rightPriority:right.priority,
        modifiers:frame.activeRoles.map(role => abi3RoleName(source, role)),
        layers:frame.predicates.filter(name => layers.has(name)).map(abi3LayerName),
        cleaned:frame.axes.flatMap(axis => axis.cleaned),
      },
      raw:{left:frame.outputs.ls, right:frame.outputs.rs},
    };
  });
}

export function inspectScenarios(profile, suite, onChecks) {
  fields(suite, 'Test file', ['scenarios']);
  let steps = 0, assertions = 0;
  const failures = [];
  const names = new Set();
  for (const scenario of list(suite.scenarios, 'scenarios', 1)) {
    fields(scenario, 'Scenario', ['name','steps']);
    const {name} = scenario;
    check(typeof name === 'string' && name.trim() && !names.has(name), 'Give each scenario a unique name.');
    names.add(name);
    const held = list(scenario.steps, name + ' steps', 1).map(step => {
      fields(step, name + ' step', onChecks ? ['held','expect','checks'] : ['held','expect']);
      return step.held;
    });
    if (onChecks) check(scenario.steps.some(step => 'checks' in step || 'expect' in step),
      name + ' needs at least one check or expectation.');
    const frames = simulate(profile, held);
    frames.forEach(({output}, i) => {
      steps++;
      const step = scenario.steps[i];
      if (onChecks) {
        if ('checks' in step) onChecks({name, frames, i, checks:list(step.checks,'checks',1)});
        if (!('expect' in step)) return; // A setup frame may only specify held keys.
      }
      const pairs = fields(step.expect, name + ' step ' + (i+1) + ' expect', Object.keys(output));
      check(pairs.length, name + ' step ' + (i+1) + ' has no expectations.');
      for (const [field, expected] of pairs) {
        assertions++;
        const actual = output[field];
        const unordered = ['buttons','cleaned','modifiers','layers'].includes(field);
        if (unordered) list(expected, 'Expected ' + field);
        if (!isDeepStrictEqual(unordered ? actual.slice().sort() : actual, unordered ? expected.slice().sort() : expected)) {
          failures.push({scenario:name, step:i+1, held:held[i], field, expected, actual});
        }
      }
    });
  }
  return {scenarios:names.size, steps, assertions, failures};
}

export function testScenarios(profile, suite) {
  const {failures,...summary} = inspectScenarios(profile, suite);
  if (failures.length) {
    throw Object.assign(new Error(failures.length + ' failed expectations.'), {details:{...summary, failures}});
  }
  return summary;
}
