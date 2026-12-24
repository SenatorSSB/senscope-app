import type {ClipboardEvent, DragEvent} from 'react';

export type GlyphNameDraft = Readonly<{format: 'text' | 'json'; text: string}>;

export function editGlyphName(name: string): GlyphNameDraft {
  return /[\r\n]/.test(name) ? {format:'json', text:JSON.stringify(name)} : {format:'text', text:name};
}

export function readGlyphName(draft: GlyphNameDraft): string | undefined {
  if (draft.format === 'text') return draft.text;
  try {
    const value: unknown = JSON.parse(draft.text);
    return typeof value === 'string' ? value : undefined;
  } catch { return undefined; }
}

export function displayGlyphName(name: string): string {
  return /[\u0000-\u001f]|^\s|\s$| {2}/u.test(name) ? JSON.stringify(name) : name;
}

/** Preserve exact CR, LF and backslashes. HTML single-line inputs discard newlines,
 * and even a textarea normalizes CR to LF when assigning its DOM value. */
export function GlyphNameField({label, draft, disabled, onChange, exactButtonLabel = "Edit exact name as JSON", showExactButton = true}: {
  label: string; draft: GlyphNameDraft; disabled: boolean; onChange(draft: GlyphNameDraft): void; exactButtonLabel?: string;
  showExactButton?: boolean;
}) {
  const value = readGlyphName(draft);
  const exact = draft.format === 'json';
  function insertPlain(event: ClipboardEvent<HTMLTextAreaElement> | DragEvent<HTMLTextAreaElement>, inserted: string) {
    if (exact || !/[\r\n]/.test(inserted)) return;
    event.preventDefault();
    const {selectionStart, selectionEnd} = event.currentTarget;
    onChange(editGlyphName(draft.text.slice(0, selectionStart) + inserted + draft.text.slice(selectionEnd)));
  }
  return <div className="glyph-name-field">
    <label>{label}<textarea rows={1} aria-label={label} disabled={disabled} value={draft.text}
      onChange={event => onChange(exact ? {format:'json', text:event.target.value} : editGlyphName(event.target.value))}
      onPaste={event => insertPlain(event,event.clipboardData.getData('text/plain'))}
      onDrop={event => insertPlain(event,event.dataTransfer.getData('text/plain'))}/></label>
    {!exact && showExactButton && <button type="button" disabled={disabled} onClick={() => onChange({format:'json',text:JSON.stringify(draft.text)})}>{exactButtonLabel}</button>}
    {exact && <><p>Enter a JSON string. Use <code>{'\\r'}</code> for a carriage return, <code>{'\\n'}</code> for a line break and <code>{'\\\\'}</code> for a backslash.</p>
      {value === undefined && <p role="status">Enter one valid quoted string.</p>}
      {value !== undefined && !/[\r\n]/.test(value) && <button type="button" disabled={disabled} onClick={() => onChange(editGlyphName(value))}>Use plain text</button>}</>}
  </div>;
}
