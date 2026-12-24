import {ABI3_AXES, ABI3_STICKS} from '@senscope/glyph-native';
import {ultimateStarter} from '../../apps/web/src/builder/ultimateStarter.ts';
import {withAbi3GameCubeTriggers} from '../../apps/web/src/builder/abi3GameCubeTriggers.ts';
import {
  assignAbi3CoordinateRole, assignAbi3DpadHold, createAbi3Layer,
  editAbi3LayerHold, newAbi3AssetSymbol, setAbi3VisualBundle,
} from '../../apps/web/src/workspaces/abi3VisualModel.ts';
import {writeModifierCombination} from '../../apps/web/src/workspaces/abi3CombinationRules.ts';
import {writeHoldRule} from '../../apps/web/src/workspaces/abi3HoldRules.ts';
import {check, fields, list, offsets, requireButtons} from './inputs.mjs';

function label(name, existing) {
  check(typeof name === 'string' && name.trim() && name === name.trim() && !existing.has(name),
    'Provide a unique name without surrounding spaces. Received ' + name);
}

async function setPoints(slots, changes, name, stick, select) {
  const edits = fields(changes, 'offsets for ' + name);
  check(edits.length > 0, 'Set at least one direction for ' + name);
  for (const [direction, point] of edits) {
    check(/^[1-9]$/.test(direction), 'Use direction 1 through 9 for ' + name);
    const label = name + ' direction ' + direction;
    if (point && typeof point === 'object' && !Array.isArray(point)) {
      fields(point, label, ['solve']);
      slots[Number(direction)-1] = offsets(await select(point.solve, stick, label), label);
    } else slots[Number(direction)-1] = offsets(point, label);
  }
}

// Recipes operate on the app's starter and guided editor functions. More
// specialized changes are possible through the editable source draft.
export async function author(recipe, plate, backends, select) {
  fields(recipe, 'Recipe', ['starterButtons','baseOffsets','axisPolicies','modifiers','buttons','layers','combinations','rules','dpad']);
  const {axisPolicies = {}, modifiers = [], buttons = {}, layers = [], combinations = [], rules = []} = recipe;
  const {starterButtons = true, baseOffsets = {}} = recipe;
  check(typeof starterButtons === 'boolean', 'starterButtons must be true or false.');
  let source = ultimateStarter(plate, starterButtons);
  for (const [stick, values] of fields(baseOffsets, 'baseOffsets', ABI3_STICKS)) {
    await setPoints(source.assets[stick === 'leftStick' ? 'BaseLeft' : 'BaseRight'], values, stick, stick, select);
  }
  fields(axisPolicies, 'axisPolicies', ABI3_AXES);
  Object.assign(source.axisPolicies, axisPolicies);

  const designs = new Map();
  for (const design of list(modifiers, 'modifiers')) {
    fields(design, 'Modifier', ['name','stick','offsets']);
    const {name, stick, offsets:changes} = design;
    label(name, designs);
    check(!/^base (left|right) stick$/i.test(name), 'Choose a modifier name distinct from the base sticks.');
    check(ABI3_STICKS.includes(stick), 'Choose leftStick or rightStick for ' + name);
    const asset = newAbi3AssetSymbol(name, Object.keys(source.assets));
    const slots = structuredClone(stick === 'leftStick' ? source.assets.BaseLeft : source.assets.BaseRight);
    await setPoints(slots, changes, name, stick, select);
    source.assets[asset] = slots;
    designs.set(name, {asset, stick});
  }

  function lookup(name) {
    check(designs.has(name), 'Unknown modifier ' + name);
    return designs.get(name);
  }
  function bind(assignments, layer) {
    for (const [button, spec] of fields(assignments, 'buttons')) {
      requireButtons([button], plate);
      fields(spec, button, ['digital','directions','modifier']);
      const {digital = [], directions = []} = spec;
      let modifier = null;
      if ('modifier' in spec) {
        const design = lookup(spec.modifier);
        if (!design.role) {
          const assigned = assignAbi3CoordinateRole(source, design.asset, design.stick);
          source = assigned.source;
          design.role = assigned.role;
        }
        modifier = design.role;
      }
      source = setAbi3VisualBundle(source, button, layer, {
        digital:list(digital, 'digital'), directions:list(directions, 'directions'), modifier,
      });
    }
  }
  bind(buttons, '');
  const ids = new Map();
  for (const row of list(layers, 'layers')) {
    fields(row, 'Layer', ['name','from','hold','blockedBy','buttons']);
    const {name, from, hold, blockedBy = []} = row;
    label(name, ids);
    check(name.toLowerCase() !== 'base', 'Base is the starting layout. Choose a different layer name.');
    check(from === undefined || ids.has(from), 'Define parent layer ' + from + ' first.');
    const parent = ids.get(from);
    const {source:next, layer} = createAbi3Layer(source, name, parent ?? '');
    source = editAbi3LayerHold(next, layer, {
      parent, buttons:requireButtons(hold, plate, 1), blockedBy:requireButtons(blockedBy, plate),
    });
    ids.set(name, layer);
    bind(row.buttons, layer);
  }
  function role(name) {
    const design = lookup(name);
    check(design.role, 'Assign ' + name + ' to a button before using it as a combination input.');
    return design.role;
  }
  for (const combo of list(combinations, 'combinations')) {
    fields(combo, 'Combination', ['require','exclude','output']);
    const {asset, stick} = lookup(combo.output);
    const {exclude = []} = combo;
    source = writeModifierCombination(source, stick, {
      required:list(combo.require, 'require', 2).map(role),
      excluded:list(exclude, 'exclude').map(role), asset,
    }).source;
  }
  // An explicit insertion at 0 outranks combinations as well as other holds.
  // Insert from last to first so the first written rule has highest priority.
  for (const rule of list(rules, 'rules').slice().reverse()) {
    fields(rule, 'Stick rule', ['stick','holds','unless','offset','modifier']);
    const {stick, holds, unless = []} = rule;
    check(ABI3_STICKS.includes(stick) || stick === 'both', 'Choose leftStick, rightStick or both for a rule.');
    for (const keys of [...list(holds, 'holds', 1), ...list(unless, 'unless')]) requireButtons(keys, plate, 1);
    check(('offset' in rule) !== ('modifier' in rule), 'Choose exactly one rule output, offset or modifier.');
    const position = 'modifier' in rule ? {modifier:lookup(rule.modifier).asset, output:[128,128]} :
      {output:offsets(rule.offset, 'Rule offset')};
    const second = stick === 'both' ? {position, at:0} : undefined;
    source = writeHoldRule(source, second ? 'leftStick' : stick, {holds, unless, ...position}, undefined, 0, second).source;
  }
  if ('dpad' in recipe) {
    requireButtons([recipe.dpad], plate);
    source = assignAbi3DpadHold(source, recipe.dpad);
  }
  return backends.includes(3) ? withAbi3GameCubeTriggers(source) : source;
}
