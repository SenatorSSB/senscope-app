import type { ConfigFieldRule as Rule, ConfigSchema } from './config-codec.js';

// Saved configuration constraints from synthetic byte-level tests of the host reader.
// Keys are numeric paths. For example, 5.1 is field 1 of the RGB entry at tag 5.
// Preserve rejection of unsupported fields and unknown tags throughout the tree.
function scalar(type: number, options: Rule['options'] = {}): Rule {
  return { type, repeated: false, options, nanopb: { storage: 'STATIC' } };
}

function repeat(rule: Rule, count: number): Rule {
  return {
    ...rule, repeated: true,
    options: { ...rule.options, max_count: String(count) },
  };
}

function nested(message: string, count?: number): Rule {
  const rule = { ...scalar(11), message };
  return count === undefined ? rule : repeat(rule, count);
}

function enumeration(cap: number, width: 8 | 32 = 8): Rule {
  return {
    ...scalar(14, width === 8 ? { int_size: 'IS_8' } : {}),
    enum_values: Array.from({ length: cap + 1 }, (_, index) => index),
  };
}

const u8 = () => scalar(13, { int_size: 'IS_8' });
const u16 = () => scalar(13, { int_size: 'IS_16' });
const u32 = () => scalar(13);
const bool = () => scalar(8);
const exact32 = () => scalar(12, { fixed_length: 'true', max_size: '32' });
// The codec rejects callbacks before decoding a value, so the scalar type is unused.
const rejected = (): Rule => ({ ...scalar(12), nanopb: { storage: 'CALLBACK' } });

export const wireRules: ConfigSchema = {
  root: {
    1: nested('1', 30), 2: nested('2', 15), 3: nested('3', 10),
    4: nested('4', 10), 5: nested('5', 30), 6: u8(), 7: u8(), 8: u8(),
    9: nested('9'), 10: nested('10'), 200: enumeration(2),
    201: nested('201', 2), 202: u8(), 203: u32(), 204: scalar(4),
    205: exact32(), 206: u32(), 207: u32(), 208: u32(), 209: exact32(),
    210: u8(), 211: u32(), 212: u32(),
  },
  '1': {
    1: enumeration(10), 2: scalar(9, { max_length: '17' }),
    3: nested('1.3', 10), 4: nested('1.4', 60),
    5: repeat(enumeration(60, 32), 4), 6: u32(), 7: u8(), 8: u8(),
    200: enumeration(4), 201: repeat(enumeration(10), 15),
    202: repeat(enumeration(45), 7), 203: u8(), 204: u32(), 205: u8(), 206: u32(),
  },
  '1.3': { 1: enumeration(60), 2: enumeration(60), 3: enumeration(5) },
  '1.4': { 1: enumeration(60), 2: enumeration(60) },
  '2': {
    1: enumeration(10), 2: u8(), 3: repeat(enumeration(60, 32), 2), 4: rejected(),
  },
  '3': {
    1: u8(), 2: repeat(enumeration(60), 18), 3: repeat(enumeration(60), 8),
    4: nested('3.4', 4), 5: nested('3.5', 20), 6: u8(), 7: nested('3.7', 5),
  },
  '3.4': { 1: enumeration(60), 2: enumeration(2), 3: u8() },
  '3.5': {
    1: repeat(enumeration(60), 3), 2: enumeration(6), 3: scalar(2), 4: enumeration(2),
  },
  '3.7': { 1: repeat(enumeration(60), 3), 2: enumeration(18) },
  '4': { 1: u8(), 2: nested('4.2', 60) },
  '4.2': { 1: enumeration(60), 2: u8() },
  '5': { 1: nested('5.1', 60), 2: u32(), 3: enumeration(5), 4: u8() },
  '5.1': { 1: enumeration(60), 2: u32() },
  '9': { 1: bool(), 2: bool(), 3: nested('9.3') },
  '9.3': { 1: u8(), 2: u8() },
  '10': { 1: bool(), 2: bool(), 3: nested('10.3') },
  '10.3': { 1: u8(), 2: u8() },
  '201': {
    1: u8(), 2: nested('201.2', 28), 3: nested('201.3', 22),
    4: nested('201.4', 32), 5: u8(), 6: nested('201.6', 19),
    7: nested('201.7'), 8: rejected(),
  },
  '201.2': { 1: u8(), 2: nested('201.2.2', 9) },
  '201.2.2': { 1: u8(), 2: u8() },
  '201.3': { 1: u8(), 2: nested('201.3.2') },
  '201.3.2': { 1: repeat(u8(), 2), 2: repeat(u8(), 4), 3: repeat(u8(), 9) },
  '201.4': { 1: u8(), 2: u8() },
  '201.6': { 1: u8(), 2: u8(), 3: nested('201.6.3') },
  '201.6.3': { 1: repeat(u8(), 2), 2: repeat(u8(), 4), 3: repeat(u8(), 9) },
  '201.7': { 1: bool(), 2: nested('201.7.2', 12) },
  '201.7.2': {
    1: enumeration(10), 2: enumeration(7), 3: enumeration(4),
    4: u8(), 5: u8(), 6: u8(), 7: u8(), 8: bool(), 9: enumeration(4),
    10: u8(), 11: repeat(u8(), 18), 12: u16(), 13: u16(), 14: u8(), 15: bool(),
  },
};
