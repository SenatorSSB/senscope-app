import type { CSSProperties, ReactNode } from "react";
import type { Abi3Bundle } from "@senscope/glyph-native";
import type { GlyphProfileBackend, NativePhysicalButton } from "@senscope/glyph-project";
import { digitalPresentation } from "./controllerObjects";
import { glyphButtonScale, glyphMk6Geometry as geometry } from "./glyphMk6Geometry";
import { GameControlIcon } from "./GameControlIcon";

type PlateInput = keyof typeof geometry.centers;
const topPadding = 72;
const plateHeight = geometry.height + topPadding + 64;
// Pixel offsets from a reference ring with a 17px radius. Keep the direction
// and clearance as the plate scales so nearby labels stay distinguishable.
const referenceRingRadius = 17;
const labelOffsets: Partial<Record<PlateInput, readonly [number, number]>> = {
  LF2: [-11.5, -23], LF8: [-26.5, -7.5],
  RF2: [17.5, 21], RF5: [0, -23], RF6: [0, -23], RF7: [0, -23], RF8: [0, -23],
  RF11: [18.5, 21.5], RF12: [2, 23], RF13: [-23, -19], RF14: [0, -23], RF15: [0, -23],
  LT3: [0, -23], LT4: [0, -23], RT3: [0, -23], RT4: [0, -23],
};

export function plateInputs(plate: string): readonly PlateInput[] {
  const gameplay = geometry.plates[plate as keyof typeof geometry.plates];
  return gameplay ? [...geometry.menu, ...gameplay] : [];
}

const arrows = { Left:"←", Right:"→", Up:"↑", Down:"↓" };

function abi3StickLabels(bundle: Abi3Bundle) {
  const stick = (side: "leftStick"|"rightStick") => bundle.directions.filter(direction => direction.startsWith(side))
    .map(direction => arrows[direction.slice(side.length) as keyof typeof arrows]).join("");
  const left = stick("leftStick"), right = stick("rightStick");
  return [left && "L" + left, right && "R" + right].filter(Boolean);
}

export function abi3AssignmentLabel(bundle: Abi3Bundle, backends: readonly GlyphProfileBackend[], roleNames: Record<string,string>) {
  const keys = bundle.digital.map(output => digitalPresentation(output, backends).glyph).join("+");
  return [keys, ...abi3StickLabels(bundle), bundle.modifier && (roleNames[bundle.modifier] ?? bundle.modifier)].filter(Boolean).join(" · ");
}

// A long rule name may differ only at the end. Reserve two short lines for
// its identifying words. The plate button keeps the full accessible name and title.
function ModifierFace({name}:{name:string}) {
  if (name.length <= 6) return <span data-modifier-length={name.length}>{name}</span>;
  const words = name.replace(/^([A-Z]+)(\d+) (?:and|\+) \1(\d+) /, "$1$2+$3 ").split(/\s+|(?<=[a-z])(?=[A-Z])/u);
  const short = (word:string) => Array.from(word).slice(0,5).join("");
  const first = words[0]!;
  const rest = words.slice(1);
  const second = !rest.length ? Array.from(name).slice(name.length > 10 ? -5 : 5).join("")
    : rest.at(-1)?.startsWith("#") ? rest.at(-1)! : rest.join(" ").length <= 6 ? rest.join(" ") : rest[0]!;
  return <span className="controller-plate-modifier"><span>{short(first)}</span><span>{short(second)}</span></span>;
}

export function Abi3AssignmentFace({bundle, backends, roles, dpad, extra = [], combination}: {
  bundle?:Abi3Bundle | undefined;
  backends:readonly GlyphProfileBackend[];
  roles:Record<string,string>;
  dpad?:boolean;
  extra?:readonly string[];
  combination?:boolean | undefined;
}) {
  const icons = bundle?.digital.map(output => digitalPresentation(output, backends).glyph) ?? [];
  if (dpad) icons.push("D-pad");
  const modifier = bundle?.modifier && (roles[bundle.modifier] ?? bundle.modifier);
  return <>
    {!!icons.length && <span className="controller-plate-game-icons" data-multiple={icons.length > 1 || undefined}>
      {icons.map(glyph => <GameControlIcon key={glyph} glyph={glyph} outlined={false} />)}
    </span>}
    {bundle && abi3StickLabels(bundle).map(label=><span key={label}>{label}</span>)}
    {modifier && <ModifierFace name={modifier}/>}
    {extra.map((part,i) => <ModifierFace key={i} name={part}/>)}
    {combination && <svg className="controller-plate-combo" viewBox="0 0 20 9" aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth="1.25">
      <rect x="1" y="1" width="7" height="7" rx="1.5" /><rect x="12" y="1" width="7" height="7" rx="1.5" /><path d="M8 4.5h4" />
    </svg>}
  </>;
}

export function GlyphPlateInputs({
  plate, selected, onSelect, labels, faces, colors, activations, included, pressed, showIds = false, changed, conditional, nameById, descriptions,
}: {
  plate: string;
  selected?: NativePhysicalButton | undefined;
  onSelect: (input: NativePhysicalButton) => void;
  labels?: Readonly<Record<string, string>>;
  faces?: Readonly<Record<string, ReactNode>>;
  descriptions?: Readonly<Record<string, string>>;
  nameById?: boolean;
  colors?: Readonly<Record<string, string>>;
  activations?: ReadonlyMap<NativePhysicalButton, { name: string; color: string }>;
  included?: (input: NativePhysicalButton) => boolean;
  pressed?: (input: NativePhysicalButton) => boolean;
  showIds?: boolean;
  changed?: (input: NativePhysicalButton) => boolean;
  conditional?: (input: NativePhysicalButton) => boolean;
}) {
  const inputs = plateInputs(plate);
  if (!inputs.length) return null;
  return (
    <div className="controller-plate-scroll">
      <div className="controller-plate" role="group" aria-label={`${plate} plate buttons`}
        style={{ aspectRatio: `${geometry.width} / ${plateHeight}` }}>
        <div className="controller-plate-display" aria-hidden="true" />
        {inputs.map(input => {
          const [x, y] = geometry.centers[input];
          const label = input === "MB1" ? "Menu" : labels?.[input];
          const ring = colors?.[input];
          const activation = input === "MB1" ? undefined : activations?.get(input);
          const hasRules = input !== "MB1" && conditional?.(input);
          const description = [nameById && label && `Assignment ${label}`, descriptions?.[input],
            activation && `Hold for ${activation.name}`, hasRules && "Has conditional behavior"].filter(Boolean).join(" · ");
          const offset = labelOffsets[input];
          const distance = offset ? Math.hypot(...offset) : 0;
          return (
            <button type="button" key={input} aria-pressed={pressed ? pressed(input) : selected === input}
              data-selected={selected === input || undefined}
              data-changed={changed?.(input) || undefined}
              data-layer-activation={activation ? true : undefined}
              data-conditional-only={(!label && !activation && hasRules) || undefined}
              aria-label={label && !nameById ? `${input} · ${label}` : input}
              aria-description={description || undefined}
              disabled={included ? !included(input) : false}
              title={[input, !nameById && label, description].filter(Boolean).join(" · ")}
              style={{
                left: x * 100 / geometry.width + "%",
                top: (y + topPadding) * 100 / plateHeight + "%",
                "--plate-button-scale": glyphButtonScale(input),
                "--button-ring": ring,
                "--layer-accent": activation?.color,
                ...(offset && {
                  "--id-direction-x": offset[0] / distance,
                  "--id-direction-y": offset[1] / distance,
                  "--id-clearance": `${distance - referenceRingRadius}px`,
                }),
              } as CSSProperties}
              className={input.startsWith("MB") ? "controller-menu-button" : undefined}
              onClick={() => onSelect(input)}>
              {label && <span className="controller-plate-assignment" aria-hidden="true">
                {input === "MB1" ? <span>≡</span> : faces?.[input] ?? label.split(" · ").map((part, index) => <span key={index}>{part}</span>)}
              </span>}
              {showIds && <span className="controller-plate-id" aria-hidden="true">{input}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
