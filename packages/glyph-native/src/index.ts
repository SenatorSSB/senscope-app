export type JsonScalar = null | boolean | string | JsonNumber;
const numericCustodyToken = Symbol('glyph-native numeric custody');
export class JsonNumber {
  readonly #nativeNumericCustody = true;
  private constructor(readonly kind: 'integer' | 'float', readonly lexeme: string, readonly value: number | bigint) { Object.freeze(this); }
  static fromLexer(token: symbol, kind: 'integer' | 'float', lexeme: string, value: number | bigint): JsonNumber {
    if (token !== numericCustodyToken || !/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/.test(lexeme)) throw new TypeError('untrusted native numeric construction');
    if (kind === 'integer' && (typeof value !== 'bigint' || lexeme.includes('.') || /[eE]/.test(lexeme))) throw new TypeError('invalid native integer construction');
    // Raw `1e309` must retain float kind through parsing and fail at the schema
    // boundary, matching the pinned loader rather than a lexer-stage failure.
    if (kind === 'float' && (typeof value !== 'number' || Number.isNaN(value))) throw new TypeError('invalid native float construction');
    return new JsonNumber(kind, lexeme, value);
  }
  static is(value: unknown): value is JsonNumber { return value instanceof JsonNumber && value.#nativeNumericCustody; }
}
export type JsonValue = JsonScalar | readonly JsonValue[] | ReadonlyMap<string, JsonValue>;
export interface Diagnostic { readonly stage: 'encoding' | 'syntax'; readonly code: string; readonly path: string; readonly offset: number; readonly textRange: Readonly<{ start: number; end: number }>; readonly byteRange?: Readonly<{ start: number; end: number }>; readonly message: string; }
export type ParseResult<T = JsonValue> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly diagnostic: Diagnostic };

function failure(stage: Diagnostic['stage'], code: string, offset: number, message: string, path = '$'): ParseResult<never> {
  return { ok: false, diagnostic: { stage, code, path, offset, textRange: { start: offset, end: offset }, message } };
}

class Reader {
  private offset = 0;
  private depth = 0;
  constructor(private readonly source: string) {}
  parse(): ParseResult {
    this.space(); const value = this.value('$'); if (!value.ok) return value;
    this.space(); return this.offset === this.source.length ? value : failure('syntax', 'TRAILING_DATA', this.offset, 'trailing JSON data');
  }
  private peek(): string { return this.source[this.offset] ?? ''; }
  private take(): string { return this.source[this.offset++] ?? ''; }
  private space(): void { while (/^[ \t\n\r]$/.test(this.peek())) this.offset += 1; }
  private value(path: string): ParseResult {
    this.space(); const c = this.peek();
    if (c === '{') return this.object(path);
    if (c === '[') return this.array(path);
    if (c === '"') return this.string(path);
    if (c === '-' || /[0-9]/.test(c)) return this.number(path);
    for (const [literal, value] of [['true', true], ['false', false], ['null', null]] as const) {
      if (this.source.startsWith(literal, this.offset)) { this.offset += literal.length; return { ok: true, value }; }
    }
    return failure('syntax', 'INVALID_VALUE', this.offset, 'expected JSON value', path);
  }
  private object(path: string): ParseResult {
    if (++this.depth > 1000) { this.depth -= 1; return failure('syntax', 'NESTING_DEPTH_GUARD', this.offset, 'JSON nesting exceeds the pinned 1000-level guard', path); }
    try { this.take(); this.space(); const result = new Map<string, JsonValue>();
    if (this.peek() === '}') { this.take(); return { ok: true, value: result }; }
    while (true) {
      if (this.peek() !== '"') return failure('syntax', 'OBJECT_KEY', this.offset, 'expected object key', path);
      const key = this.string(path); if (!key.ok) return key; if (typeof key.value !== 'string') throw new Error('internal parser error');
      if (result.has(key.value)) return failure('syntax', 'DUPLICATE_KEY', this.offset, `duplicate JSON key: ${key.value}`, path);
      this.space(); if (this.take() !== ':') return failure('syntax', 'MISSING_COLON', this.offset - 1, 'expected colon', path);
      const itemPath = `${path}.${key.value}`; const value = this.value(itemPath); if (!value.ok) return value; result.set(key.value, value.value);
      this.space(); const next = this.take(); if (next === '}') return { ok: true, value: result }; if (next !== ',') return failure('syntax', 'OBJECT_DELIMITER', this.offset - 1, 'expected comma or closing brace', path);
      this.space(); if (this.peek() === '}') return failure('syntax', 'TRAILING_COMMA', this.offset, 'trailing comma', path);
    }
    } finally { this.depth -= 1; }
  }
  private array(path: string): ParseResult {
    if (++this.depth > 1000) { this.depth -= 1; return failure('syntax', 'NESTING_DEPTH_GUARD', this.offset, 'JSON nesting exceeds the pinned 1000-level guard', path); }
    try { this.take(); this.space(); const result: JsonValue[] = [];
    if (this.peek() === ']') { this.take(); return { ok: true, value: result }; }
    while (true) {
      const value = this.value(`${path}[${result.length}]`); if (!value.ok) return value; result.push(value.value);
      this.space();
      const next = this.take(); if (next === ']') return { ok: true, value: result }; if (next !== ',') return failure('syntax', 'ARRAY_DELIMITER', this.offset - 1, 'expected comma or closing bracket', path);
      this.space(); if (this.peek() === ']') return failure('syntax', 'TRAILING_COMMA', this.offset, 'trailing comma', path);
    }
    } finally { this.depth -= 1; }
  }
  private string(path: string): ParseResult {
    const start = this.offset; this.take(); let result = '';
    while (true) {
      const c = this.take(); if (!c) return failure('syntax', 'UNTERMINATED_STRING', start, 'unterminated string', path); if (c === '"') return { ok: true, value: result };
      if (c < ' ') return failure('syntax', 'CONTROL_CHARACTER', this.offset - 1, 'control character in string', path);
      if (c !== '\\') { result += c; continue; }
      const escape = this.take(); const simple: Record<string, string> = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
      if (escape in simple) { result += simple[escape]; continue; }
      if (escape !== 'u') return failure('syntax', 'INVALID_ESCAPE', this.offset - 1, 'invalid escape', path);
      const digits = this.source.slice(this.offset, this.offset + 4); if (!/^[0-9a-fA-F]{4}$/.test(digits)) return failure('syntax', 'INVALID_UNICODE_ESCAPE', this.offset, 'invalid unicode escape', path);
      result += String.fromCharCode(Number.parseInt(digits, 16)); this.offset += 4;
    }
  }
  private number(path: string): ParseResult {
    const start = this.offset; let digits = 0; const digit = () => { this.take(); digits += 1; };
    if (this.peek() === '-') this.take();
    if (this.peek() === '0') digit();
    else if (/[1-9]/.test(this.peek())) while (/[0-9]/.test(this.peek())) digit();
    else return failure('syntax', 'INVALID_NUMBER', start, 'invalid number', path);
    let kind: JsonNumber['kind'] = 'integer'; if (this.peek() === '.') { kind = 'float'; this.take(); if (!/[0-9]/.test(this.peek())) return failure('syntax', 'INVALID_NUMBER', start, 'invalid fraction', path); while (/[0-9]/.test(this.peek())) digit(); }
    if (this.peek() === 'e' || this.peek() === 'E') { kind = 'float'; this.take(); if (this.peek() === '+' || this.peek() === '-') this.take(); if (!/[0-9]/.test(this.peek())) return failure('syntax', 'INVALID_NUMBER', start, 'invalid exponent', path); while (/[0-9]/.test(this.peek())) digit(); }
    const lexeme = kind === 'float' && digits > 4300 ? `${this.source[start] === '-' ? '-' : ''}1e309` : this.source.slice(start, this.offset);
    const numeric = Number(lexeme); const value = kind === 'integer' && /^-?(?:0|[1-9][0-9]*)$/.test(lexeme) ? BigInt(lexeme) : numeric;
    return { ok: true, value: JsonNumber.fromLexer(numericCustodyToken, kind, lexeme, value) };
  }
}
function invalidUtf8Offset(bytes: Uint8Array): number | undefined {
  for (let index = 0; index < bytes.length;) {
    const first = bytes[index]!; if (first <= 0x7f) { index += 1; continue; }
    let width = 0; let minimum = 0;
    if (first >= 0xc2 && first <= 0xdf) { width = 2; minimum = 0x80; }
    else if (first >= 0xe0 && first <= 0xef) { width = 3; minimum = 0x800; }
    else if (first >= 0xf0 && first <= 0xf4) { width = 4; minimum = 0x10000; }
    else return index;
    if (index + width > bytes.length) return index;
    let scalar = first & (0x7f >> width);
    for (let position = 1; position < width; position += 1) { const next = bytes[index + position]!; if ((next & 0xc0) !== 0x80) return index + position; scalar = (scalar << 6) | (next & 0x3f); }
    if (scalar < minimum || scalar > 0x10ffff || (scalar >= 0xd800 && scalar <= 0xdfff)) return index;
    index += width;
  }
  return undefined;
}
/** Strict generic JSON ingress for an owning higher-level schema. It preserves
 * fatal UTF-8 and decoded duplicate-key rejection without profile size/schema
 * limits, so a portable project does not inherit native profile policy. */
export function parseStrictJsonUtf8(bytes: Uint8Array): ParseResult {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return failure('encoding', 'UTF8_BOM', 0, 'UTF-8 BOM is not permitted');
  const malformed = invalidUtf8Offset(bytes); if (malformed !== undefined) return failure('encoding', 'INVALID_UTF8', malformed, 'invalid UTF-8');
  try { return new Reader(new TextDecoder('utf-8', { fatal: true }).decode(bytes)).parse(); }
  catch { return failure('encoding', 'INVALID_UTF8', 0, 'invalid UTF-8'); }
}
export * from "./abi3Model.js";
export * from "./abi3Compiler.js";
export * from "./abi3Inverse.js";
export * from "./abi3Scenario.js";
export { validateManagedGlyphWrapper, abi3PreprocessingFromRows } from "./managedNative.js";
