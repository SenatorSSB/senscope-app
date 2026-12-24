import { useEffect, useRef, useState, type PointerEvent } from "react";
import { LightingSlider } from "./LightingSlider";

type Color = { hue: number; saturation: number; value: number };

function toHsv(hex: string): Color {
  const [r, g, b] = [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r!, g!, b!), min = Math.min(r!, g!, b!);
  const chroma = max - min;
  const hue = chroma === 0 ? 0 : max === r ? (g! - b!) / chroma
    : max === g ? (b! - r!) / chroma + 2 : (r! - g!) / chroma + 4;
  return { hue: (hue + 6) % 6 * 60, saturation: max ? chroma / max : 0, value: max };
}

function toHex({ hue, saturation, value }: Color): string {
  const chroma = value * saturation;
  const offset = value - chroma;
  const sector = (hue % 360) / 60;
  const x = chroma * (1 - Math.abs(sector % 2 - 1));
  const channels = [
    [chroma, x, 0], [x, chroma, 0], [0, chroma, x],
    [0, x, chroma], [x, 0, chroma], [chroma, 0, x],
  ][Math.floor(sector)]!;
  return "#" + channels.map(channel => Math.round((channel + offset) * 255).toString(16).padStart(2, "0")).join("");
}

export function ButtonColorPicker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const [open, setOpen] = useState(false);
  const [hex, setHex] = useState(value);
  const [color, setColor] = useState(() => toHsv(value));
  const [preview, setPreview] = useState<Color>();
  const host = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const emittedHex = useRef<string>(undefined);

  useEffect(() => {
    setHex(value);
    setPreview(undefined);
    if (emittedHex.current !== value) setColor(toHsv(value));
    emittedHex.current = undefined;
  }, [value]);

  useEffect(() => {
    if (!open) {
      setPreview(undefined);
      return;
    }
    function outside(event: globalThis.PointerEvent) {
      if (event.target instanceof Node && !host.current?.contains(event.target)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);

  function emit(chosen: string) {
    if (chosen !== (emittedHex.current ?? value)) {
      emittedHex.current = chosen;
      onChange(chosen);
    }
  }

  function pick(next: Color, apply = true) {
    if (!apply) {
      setPreview(next);
      return;
    }
    setPreview(undefined);
    setColor(next);
    const chosen = toHex(next);
    setHex(chosen);
    emit(chosen);
  }

  function pickPoint(event: PointerEvent<HTMLDivElement>, apply: boolean) {
    const rect = event.currentTarget.getBoundingClientRect();
    const clamp = (fraction: number) => Math.max(0, Math.min(1, fraction));
    pick({
      hue: color.hue,
      saturation: clamp((event.clientX - rect.left) / rect.width),
      value: 1 - clamp((event.clientY - rect.top) / rect.height),
    }, apply);
  }

  const shown = preview ?? color;
  const previewHex = preview && toHex(preview);
  function slider(label: string, key: keyof Color, max: number) {
    const scale = key === "hue" ? 1 : 100;
    const adjusted = (next: number) => ({...color, [key]:next / scale});
    return <LightingSlider label={label} max={max} value={Math.min(max, Math.round(shown[key] * scale))}
      onPreview={next => setPreview(next === undefined ? undefined : adjusted(next))}
      onCommit={next => pick(adjusted(next))} />;
  }

  return (
    <div className="controller-color-picker" ref={host}>
      <label>Button color
        <input type="text" maxLength={7} spellCheck={false} value={previewHex ?? hex}
          onBlur={() => setHex(value)}
          onChange={event => {
            const next = event.target.value;
            setHex(next);
            if (/^#[\da-f]{6}$/i.test(next)) {
              setColor(toHsv(next));
              emit(next.toLowerCase());
            }
          }} />
      </label>
      <button type="button" ref={trigger} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="controller-color-swatch" style={{ background: previewHex ?? value }} aria-hidden="true" />
        Choose color
      </button>
      {open && (
        <section className="controller-color-popover" aria-label="Color picker">
          <div className="controller-color-plane" aria-hidden="true"
            style={{ backgroundColor: `hsl(${shown.hue} 100% 50%)` }}
            onPointerDown={event => {
              event.currentTarget.setPointerCapture?.(event.pointerId);
              pickPoint(event, false);
            }}
            onPointerMove={event => { if (event.buttons & 1) pickPoint(event, false); }}
            onPointerUp={event => pickPoint(event, true)}
            onPointerCancel={() => setPreview(undefined)}>
            <span style={{ left: `${shown.saturation * 100}%`, top: `${(1 - shown.value) * 100}%` }} />
          </div>
          {slider("Hue", "hue", 359)}
          {slider("Saturation", "saturation", 100)}
          {slider("Value", "value", 100)}
          <button type="button" onClick={() => {
            setOpen(false);
            trigger.current?.focus();
          }}>Done</button>
        </section>
      )}
    </div>
  );
}
