import { useRef, useState, type PointerEvent } from "react";

// Committing a lighting edit briefly disables the entire fieldset. Keep a
// pointer drag local until release so it produces one complete undo step.
export function LightingSlider({ label, max, value, onCommit, onPreview, showValue }: {
  label: string;
  max: number;
  value: number;
  onCommit: (next: number) => void;
  onPreview?: (next: number | undefined) => void;
  showValue?: boolean;
}) {
  const drag = useRef<{ pointerId: number; initial: number }>(undefined);
  const [draft, setDraft] = useState<number>();
  function preview(next: number | undefined) {
    setDraft(next);
    onPreview?.(next);
  }
  function finish(event: PointerEvent<HTMLInputElement>, commit: boolean) {
    if (drag.current?.pointerId !== event.pointerId) return;
    const { initial } = drag.current;
    const next = event.currentTarget.valueAsNumber;
    drag.current = undefined;
    preview(undefined);
    if (commit && next !== initial) onCommit(next);
  }
  return <label>{label}
    <input type="range" min={0} max={max} step={1} value={draft ?? value}
      onPointerDown={event => {
        if (event.button !== 0 || !event.isPrimary) return;
        drag.current = { pointerId: event.pointerId, initial: value };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onChange={event => {
        const next = event.currentTarget.valueAsNumber;
        if (!drag.current) onCommit(next);
        else preview(next);
      }}
      onPointerUp={event => finish(event, true)}
      onPointerCancel={event => finish(event, false)}
      onLostPointerCapture={event => finish(event, false)} />
    {showValue && <output>{draft ?? value}</output>}
  </label>;
}
