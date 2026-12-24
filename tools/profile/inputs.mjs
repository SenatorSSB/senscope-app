import {readFile} from 'node:fs/promises';
import {JsonNumber, parseStrictJsonUtf8} from '@senscope/glyph-native';
import {glyphPlateLabels, materializeProjectJson} from '@senscope/glyph-project';
import {plateButtons} from '../../apps/web/src/builder/agentProject.ts';

export function check(value, problem) {
  if (!value) throw new Error(problem);
}

// Retain the native parser's duplicate-key and integer checks. Only the
// bounds of effective metrics (e.g. an angle of 25.5°) admit fractions.
function goalValues(value) {
  if (Array.isArray(value)) return value.map(goalValues);
  if (!(value instanceof Map)) return materializeProjectJson(value);
  return Object.fromEntries([...value].map(([key,child]) => {
    if (value.has('metric') && (key === 'min' || key === 'max') && JsonNumber.is(child) && child.kind === 'float') {
      check(Number.isFinite(child.value), 'A metric bound must be finite.');
      return [key,child.value];
    }
    return [key,goalValues(child)];
  }));
}

export async function readJson(path, withGoals = false) {
  const parsed = parseStrictJsonUtf8(await readFile(path));
  if (!parsed.ok) {
    const {message, offset} = parsed.diagnostic;
    throw new Error(path + ' at offset ' + offset + ' — ' + message);
  }
  return withGoals ? goalValues(parsed.value) : materializeProjectJson(parsed.value);
}

// Fail on misspellings instead of dropping a requirement or assertion.
export function fields(object, label, keys) {
  check(object && typeof object === 'object' && !Array.isArray(object), label + ' needs an object.');
  if (keys) for (const key of Object.keys(object)) check(keys.includes(key), label + ' has unknown field ' + key);
  return Object.entries(object);
}

export function list(items, label, minimum = 0) {
  check(Array.isArray(items) && items.length >= minimum, label + ' needs a list of at least ' + minimum + ' items.');
  return items;
}

export function offsets(pair, label) {
  check(Array.isArray(pair) && pair.length === 2 && pair.every(v => Number.isInteger(v) && v >= -128 && v <= 127),
    label + ' needs two integer offsets from -128 to +127.');
  return pair.map(v => v + 128);
}

export function requireButtons(keys, plate, minimum = 0) {
  const allowed = plateButtons(plate);
  for (const id of list(keys, 'Buttons', minimum)) {
    check(allowed.includes(id), 'Unavailable button ' + id + ' on ' + glyphPlateLabels[plate] + '. Choose from ' + allowed.join(', '));
  }
  check(new Set(keys).size === keys.length, 'Duplicate button in ' + keys.join(', '));
  return keys;
}
