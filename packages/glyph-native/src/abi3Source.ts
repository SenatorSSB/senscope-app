import schema from './native-v3.schema.json' with {type: 'json'};
import {JsonNumber, parseStrictJsonUtf8, type JsonValue} from './index.js';
import type {Abi3Source} from './abi3Model.js';

interface Rule {
  $ref?: string;
  type?: string;
  const?: unknown;
  enum?: readonly unknown[];
  oneOf?: readonly Rule[];
  properties?: Readonly<Record<string, Rule>>;
  additionalProperties?: boolean | Rule;
  propertyNames?: Rule;
  required?: readonly string[];
  items?: Rule;
  minItems?: number;
  maxItems?: number;
  uniqueItems?: boolean;
  minimum?: number;
  maximum?: number;
  pattern?: string;
}
const definitions: Readonly<Record<string, Rule>> = schema.$defs;
const patterns = new Map<string, RegExp>();

/** Evaluate the finite keywords of the pinned ABI3 source schema. Relational and
 * pooled-size limits are checked by the encoder. All uniqueItems here are scalars. */
function problem(value: unknown, rule: Rule, path: string): string | undefined {
  if (rule.$ref) return problem(value, definitions[rule.$ref.slice('#/$defs/'.length)]!, path);
  if (rule.oneOf) {
    const alternatives = rule.oneOf.map(choice => problem(value, choice, path));
    if (alternatives.filter(issue => issue === undefined).length !== 1) {
      return path + ': value does not match a permitted alternative (' + alternatives.filter(Boolean).join(' / ') + ')';
    }
    return;
  }
  if ('const' in rule && value !== rule.const) return path + ': expected ' + String(rule.const);
  if (rule.enum && !rule.enum.includes(value)) return path + ': unknown value ' + String(value);
  switch (rule.type) {
    case 'object': {
      if (!value || typeof value !== 'object' || Array.isArray(value) ||
          (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) return path + ': expected object';
      const record = value as Record<string, unknown>;
      for (const field of rule.required ?? []) {
        if (!Object.hasOwn(record, field)) return path + ': missing ' + field;
      }
      for (const key of Object.keys(record)) {
        const childPath = path + '.' + key;
        if (rule.propertyNames) {
          const issue = problem(key, rule.propertyNames, childPath);
          if (issue) return issue;
        }
        const field = rule.properties && Object.hasOwn(rule.properties, key) ? rule.properties[key] : rule.additionalProperties;
        if (field === false) return childPath + ': unexpected field';
        if (field && typeof field === 'object') {
          const issue = problem(record[key], field, childPath);
          if (issue) return issue;
        }
      }
      break;
    }
    case 'array': {
      if (!Array.isArray(value)) return path + ': expected array';
      if (value.length < (rule.minItems ?? 0) || value.length > (rule.maxItems ?? Infinity)) {
        return path + ': expected ' + (rule.minItems ?? 0) + ' to ' + rule.maxItems + ' items, received ' + value.length;
      }
      if (rule.uniqueItems && new Set(value).size !== value.length) return path + ': duplicate item';
      if (rule.items) {
        for (let i = 0; i < value.length; i++) {
          const issue = problem(value[i], rule.items, path + '[' + i + ']');
          if (issue) return issue;
        }
      }
      break;
    }
    case 'integer':
      if (typeof value !== 'number' || !Number.isSafeInteger(value) ||
          value < (rule.minimum ?? -Infinity) || value > (rule.maximum ?? Infinity)) return path + ': integer out of range';
      break;
    case 'string':
      if (typeof value !== 'string') return path + ': expected string';
      if (rule.pattern) {
        let pattern = patterns.get(rule.pattern);
        if (!pattern) {
          pattern = new RegExp('(?:' + rule.pattern + ')(?![\\s\\S])', 'u');
          patterns.set(rule.pattern, pattern);
        }
        if (!pattern.test(value)) return path + ': invalid name or signal syntax';
      }
      break;
    case 'boolean':
      if (typeof value !== 'boolean') return path + ': expected boolean';
      break;
    case 'null':
      if (value !== null) return path + ': expected null';
      break;
  }
  return undefined;
}

function materialize(value: JsonValue): unknown {
  if (JsonNumber.is(value)) {
    if (value.kind !== 'integer' || value.value > Number.MAX_SAFE_INTEGER || value.value < Number.MIN_SAFE_INTEGER) {
      throw new TypeError('ABI3 source numbers must be safe integer literals, received ' + value.lexeme);
    }
    return Number(value.value);
  }
  if (Array.isArray(value)) return value.map(materialize);
  if (value instanceof Map) return Object.fromEntries([...value].map(([key, child]) => [key, materialize(child)]));
  return value;
}

export function checkedAbi3Source(value: unknown): Abi3Source {
  const issue = problem(value, schema, '$');
  if (issue) throw new TypeError('ABI3 ' + issue);
  return value as Abi3Source;
}
export function checkAbi3Preprocessing(value: unknown): void {
  const issue = problem(value, schema.$defs.preprocessing, '$.preprocessing');
  if (issue) throw new TypeError('ABI3 ' + issue);
}

export function readAbi3Source(bytes: Uint8Array): Abi3Source {
  const result = parseStrictJsonUtf8(bytes);
  if (!result.ok) throw new TypeError('ABI3 source at ' + result.diagnostic.offset + ': ' + result.diagnostic.message);
  return checkedAbi3Source(materialize(result.value));
}
