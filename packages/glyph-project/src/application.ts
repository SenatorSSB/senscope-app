import {JsonNumber, type JsonValue} from '@senscope/glyph-native';

/** Materialize only lossless integers after raw native section validation. */
export function materializeProjectJson(value: JsonValue): unknown {
  if (JsonNumber.is(value)) {
    if (value.kind !== 'integer' || !Number.isSafeInteger(Number(value.value))) throw new TypeError('Unsupported numeric intent; original bytes retained');
    return Number(value.value);
  }
  if (Array.isArray(value)) return value.map(materializeProjectJson);
  if (value instanceof Map) return Object.fromEntries([...value].map(([key, child]) => [key, materializeProjectJson(child)]));
  return value;
}
