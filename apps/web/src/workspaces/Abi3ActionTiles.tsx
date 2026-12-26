import { ABI3_OUTPUTS, type Abi3Bundle, type Abi3DigitalOutput, type Abi3Direction } from "@senscope/glyph-native";
import type { GlyphProfileBackend } from "@senscope/glyph-project";
import { digitalPresentation } from "../builder/controllerObjects";
import { GameControlIcon } from "../builder/GameControlIcon";

const directionTiles = [
  { direction: "left", action: "Left", opposite: "Right", glyph: "←" },
  { direction: "right", action: "Right", opposite: "Left", glyph: "→" },
  { direction: "down", action: "Down", opposite: "Up", glyph: "↓" },
  { direction: "up", action: "Up", opposite: "Down", glyph: "↑" },
] as const;

const sticks = [
  { key: "leftStick", label: "Left stick" },
  { key: "rightStick", label: "Right stick" },
] as const;

const dpadHelp = "Left stick → D-pad applies in Base and every sublayer. You can assign it to one button per profile.";

export function Abi3ActionTiles({
  bundle, backends, set, disabled = false, allowOpposingDirections = false, dpad,
}: {
  bundle: Abi3Bundle;
  backends: readonly GlyphProfileBackend[];
  set: (bundle: Abi3Bundle) => void;
  disabled?: boolean;
  allowOpposingDirections?:boolean;
  dpad?: {assigned:boolean; disabled:boolean; toggle:()=>void};
}) {
  function toggleDigital(output: Abi3DigitalOutput) {
    set({
      ...bundle,
      digital: bundle.digital.includes(output)
        ? bundle.digital.filter(value => value !== output)
        : [...bundle.digital, output],
    });
  }

  function toggleDirection(direction: Abi3Direction, opposite: Abi3Direction) {
    if (bundle.directions.includes(direction)) {
      set({ ...bundle, directions: bundle.directions.filter(value => value !== direction) });
    } else if (allowOpposingDirections || !bundle.directions.includes(opposite)) {
      set({ ...bundle, directions: [...bundle.directions, direction] });
    }
  }

  return <>
    <fieldset disabled={disabled}>
      <legend>Game buttons</legend>
      <div className="controller-action-tiles" role="group" aria-label="Game button assignments">
        {ABI3_OUTPUTS.map(output => {
          const { glyph, label } = digitalPresentation(output, backends);
          const selected = bundle.digital.includes(output);
          const click = output === "leftStickClick" || output === "rightStickClick";
          const gameCubeOnly = backends.length === 1 && backends[0] === 3;
          return <button key={output} type="button" aria-label={label} title={label}
            disabled={gameCubeOnly && click && !selected}
            aria-pressed={selected} onClick={() => toggleDigital(output)}><GameControlIcon glyph={glyph} /></button>;
        })}
        {dpad && <button type="button" aria-label="Left stick → D-pad" title={dpadHelp}
          aria-pressed={dpad.assigned} aria-description={dpadHelp} disabled={dpad.disabled}
          onClick={dpad.toggle}><GameControlIcon glyph="D-pad" /></button>}
      </div>
    </fieldset>
    <fieldset disabled={disabled}>
      <legend>Stick directions</legend>
      <div className="controller-sticks">
        {sticks.map(stick => <div key={stick.key}>
          <span>{stick.label}</span>
          <div className="controller-stick-tiles" role="group" aria-label={stick.label}>
            {directionTiles.map(tile => {
              const direction = `${stick.key}${tile.action}` as const;
              const opposite = `${stick.key}${tile.opposite}` as const;
              const label = `${stick.label} ${tile.direction}`;
              const selected = bundle.directions.includes(direction);
              return <button key={direction} type="button" data-direction={tile.direction} aria-label={label} title={label}
                aria-pressed={selected} disabled={!allowOpposingDirections && !selected && bundle.directions.includes(opposite)}
                onClick={() => toggleDirection(direction, opposite)}>{tile.glyph}</button>;
            })}
          </div>
        </div>)}
      </div>
    </fieldset>
  </>;
}
