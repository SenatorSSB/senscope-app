import { VisibleChoices } from "../workspaces/VisibleChoices";
import type { ReactNode } from "react";
import { type GlyphPackageSettings, type NativePhysicalButton } from "@senscope/glyph-project";
import { plateInputs } from "./GlyphPlateInputs";
import { glyphMk6Geometry, physicalButtonNumber } from "./glyphMk6Geometry";
import { ButtonColorPicker } from "./ButtonColorPicker";
import { LightingSlider } from "./LightingSlider";

type Lighting = NonNullable<GlyphPackageSettings["rgb"]>;
export type ProfileLightingUpdate = (lighting: Lighting) => Lighting;
export const defaultProfileLighting: Lighting = { buttonColors: [], defaultColor: 0, animation: 1, speed: 0 };
const enabledTargets = Object.keys(glyphMk6Geometry.centers).filter(id => !id.startsWith("MB") || id === "MB1") as NativePhysicalButton[];
const animationModes = [
  [0,"Off"],[1,"Static"],[2,"Breathe"],
  [3,"Reactive"],[4,"Rainbow shift"],[5,"Rainbow wave"],
] as const;

const usesColors = (mode: number) => mode === 1 || mode === 2 || mode === 3;
const wordToHex = (word: number) => "#" + (word & 0xffffff).toString(16).padStart(6,"0");

function colorFor(button: number, rows: Lighting["buttonColors"]) {
  return rows[lastMapping(rows,button)]?.color;
}

function lastMapping(rows: Lighting["buttonColors"], button: number) {
  for (let i=rows.length-1; i>=0; i--) if (rows[i]!.button === button) return i;
  return -1;
}

function setColor(rows: Lighting["buttonColors"], button: number, color: number) {
  const last = lastMapping(rows,button);
  if (last < 0) return [...rows, { button, color }];
  const edited = [...rows];
  edited[last] = { button, color: ((rows[last]!.color & 0xff000000) | color) >>> 0 };
  return edited;
}

function setRainbowParticipation(rows: Lighting["buttonColors"], button: number, enabled: boolean) {
  const last = lastMapping(rows, button);
  const color = enabled ? 0xffffff : 0;
  return last === -1 ? [...rows, {button,color}]
    : rows.map((row,index) => index === last ? {button,color} : row);
}

type PreviewPlate = {
  colors: Readonly<Record<string, string>>;
  pressed?: (input: NativePhysicalButton) => boolean;
  included: (input: NativePhysicalButton) => boolean;
  onSelect: (input: NativePhysicalButton) => void;
};

type LightingControls = {
  selected: NativePhysicalButton;
  onSelect: (input: NativePhysicalButton) => void;
  onSelectLight?: (input: NativePhysicalButton) => void;
  expanded: boolean;
  onExpanded: (value: boolean) => void;
  disabled: boolean;
  renderLayout: (preview: PreviewPlate, controls: ReactNode) => ReactNode;
  rainbowOnPlate?: boolean;
  onRainbowOnPlateChange?: (value: boolean) => void;
};

export function GlyphProfileLighting({settings, plate, updateSettings, selected, onSelect, expanded, onExpanded,
  disabled, renderLayout, rainbowOnPlate, onRainbowOnPlateChange, onSelectLight = onSelect}: LightingControls & {
    settings: GlyphPackageSettings;
    plate: string;
    updateSettings: (change: ProfileLightingUpdate) => void;
}) {
  const lighting = settings.rgb ?? defaultProfileLighting;
  const visibleTargets = plateInputs(plate).filter(id => enabledTargets.includes(id));
  const targets = visibleTargets.length ? visibleTargets : enabledTargets;
  const input = targets.includes(selected) ? selected : undefined;
  const rgb = wordToHex(input ? colorFor(physicalButtonNumber(input), lighting.buttonColors) ?? 0 : 0);
  const colorMode = usesColors(lighting.animation);
  const rainbow = lighting.animation === 4 || lighting.animation === 5;
  const editingOnPlate = rainbow && expanded && (rainbowOnPlate ?? true);
  const participates = (id: NativePhysicalButton) => (colorFor(physicalButtonNumber(id), lighting.buttonColors) ?? 0) >= 0xffffff;
  const colors = Object.fromEntries(targets.flatMap(id => {
    const hex = wordToHex(colorFor(physicalButtonNumber(id), lighting.buttonColors) ?? 0);
    if (colorMode && hex !== "#000000") return [[id, hex]];
    return rainbow && participates(id) ? [[id, "var(--rainbow-ring)"]] : [];
  }));

  function update(change: ProfileLightingUpdate) {
    if (!disabled) updateSettings(change);
  }

  function setParticipation(ids: readonly NativePhysicalButton[], enabled?: boolean) {
    update(current => {
      if (current.animation !== 4 && current.animation !== 5) return current;
      const buttonColors = ids.reduce<Lighting["buttonColors"]>((rows, id) => {
        const button = physicalButtonNumber(id);
        const active = (colorFor(button, rows) ?? 0) >= 0xffffff;
        return active === enabled ? rows : setRainbowParticipation(rows, button, enabled ?? !active);
      }, current.buttonColors);
      return buttonColors === current.buttonColors ? current : { ...current, buttonColors };
    });
  }

  function setSelectedColor(color: string) {
    if (!input) return;
    const value = Number.parseInt(color.slice(1), 16);
    update(current => !usesColors(current.animation) ? current : {
      ...current, buttonColors: setColor(current.buttonColors, physicalButtonNumber(input), value),
    });
  }

  return renderLayout({
    colors,
    included: id => editingOnPlate ? !disabled && targets.includes(id) : id !== "MB1" || (expanded && colorMode && !disabled),
    onSelect: id => editingOnPlate ? setParticipation([id]) : onSelect(id),
    ...(editingOnPlate ? { pressed: participates } : {}),
  },
      <details className="controller-input-lighting" open={expanded} onToggle={event => onExpanded(event.currentTarget.open)}>
        <summary>Button lighting</summary>
        <section className="controller-form-section" aria-label="Button lighting">
          <fieldset disabled={disabled}>
            <small>Button lighting applies to every layer in this profile.</small>
            <small>Brightness is set on Glyph and applies to all profiles.</small>
            <VisibleChoices label="Lighting mode" value={lighting.animation}
              options={animationModes}
              onChange={animation => {
                onRainbowOnPlateChange?.(false);
                update(current => ({...current, animation}));
              }} />
            {(lighting.animation === 2 || lighting.animation === 3) &&
              <small>{lighting.animation === 3
                ? "Each colored button glows dimly and lights up while held."
                : "Colored buttons slowly brighten and dim together."} Requires the lighting update. On the original Beta 1 these modes stay dark.</small>}
            {colorMode && <>
              <label>Lighting button
                <select aria-label="Lighting button" value={input ?? ""} onChange={event => onSelectLight(event.target.value as NativePhysicalButton)}>
                  {!input && <option value="" disabled>Choose a light</option>}
                  {targets.map(id => <option key={id}>{id}</option>)}
                </select>
              </label>
              {input ? <>
                <ButtonColorPicker key={input} value={rgb} onChange={setSelectedColor} />
                <div className="controller-rule">
                  <button type="button" onClick={() => setSelectedColor("#000000")} disabled={rgb === "#000000"}>No light</button>
                  <button type="button" onClick={() => {
                    update(current => {
                      if (!usesColors(current.animation)) return current;
                      const value = (colorFor(physicalButtonNumber(input), current.buttonColors) ?? 0) & 0xffffff;
                      return { ...current, buttonColors: targets.reduce<Lighting["buttonColors"]>((rows, id) =>
                        setColor(rows, physicalButtonNumber(id), value), current.buttonColors) };
                    });
                  }}>Apply color to all supported lights</button>
                </div>
              </> : <p>{selected} has no per-button light.</p>}
            </>}
            {rainbow && <>
              <LightingSlider label="Animation speed" max={255} value={lighting.speed} showValue
                onCommit={speed => update(current => ({ ...current, speed }))} />
              {visibleTargets.length > 0 ? (
                onRainbowOnPlateChange ? <div>
                  <button type="button" aria-pressed={editingOnPlate} onClick={() => onRainbowOnPlateChange(!editingOnPlate)}>
                    Edit lights on layout
                  </button>
                  {editingOnPlate && <p>Click a button with a light to include or exclude it from the animation.</p>}
                </div> : <p>Click a button with a light to include or exclude it. Collapse Button lighting to edit button assignments.</p>
              ) : (
                <div className="controller-rainbow-fallback">
                  {targets.map(id => <button type="button" key={id} aria-pressed={participates(id)}
                    onClick={() => setParticipation([id])}>{id}</button>)}
                </div>
              )}
              <div className="controller-rule">
                <button type="button" onClick={() => setParticipation(targets, true)}>Include all</button>
                <button type="button" onClick={() => setParticipation(targets, false)}>Exclude all</button>
              </div>
              <small>Button colors and rainbow participation share the same stored values on Glyph.</small>
            </>}
          </fieldset>
        </section>
      </details>
  );
}
