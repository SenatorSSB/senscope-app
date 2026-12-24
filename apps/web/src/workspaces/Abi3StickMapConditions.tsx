import { VisibleChoices } from "./VisibleChoices";
import { ABI3_AXES, type Abi3Effect, type Abi3Source } from "@senscope/glyph-native";
import { abi3LayerName, abi3StickAxisNames, abi3VisibleConditions, setAbi3EffectAxis } from "./abi3VisualModel";

export function Abi3StickMapConditions({source, effect, update, disabled, chooseCondition = false}: {
  source: Abi3Source;
  effect: Abi3Effect;
  update: (edit: () => Abi3Source) => void;
  disabled: boolean;
  chooseCondition?: boolean;
}) {
  const allConditions = abi3VisibleConditions(source);
  const conditions = allConditions.filter(row => "condition:" + row.name === effect.when || !row.name.startsWith("Layout_"));
  const canChooseCondition = chooseCondition && (effect.when === "true" || effect.when.startsWith("condition:"));
  const fields = <fieldset className="controller-form-section" disabled={disabled}>
      <legend>Stick effect conditions</legend>
      {chooseCondition && <p>These conditions apply to every button using this {effect.target === "leftStick" ? "left" : "right"} stick assignment.</p>}
      {canChooseCondition && (conditions.length > 0 || effect.when !== "true") && <label>Also require a condition
        <select value={effect.when} onChange={event => {
          const when = event.target.value;
          update(() => ({...source, effects:source.effects.map(row => row === effect ? {...effect, when} : row)}));
        }}>
          <option value="true">Use whenever assigned</option>
          {effect.when !== "true" && !conditions.some(row => "condition:" + row.name === effect.when) &&
            <option value={effect.when}>{abi3LayerName(effect.when.slice(10))}</option>}
          {conditions.map(row => <option value={"condition:" + row.name} key={row.name}>{abi3LayerName(row.name)}</option>)}
        </select>
      </label>}
      <p>Axis checks use the direction after SOCD. Centered means neither direction on that axis is active.</p>
      <div className="controller-axis-settings">
        {ABI3_AXES.map(axis => <VisibleChoices key={axis} label={abi3StickAxisNames[axis] + " condition"}
          value={effect.requireAxes?.includes(axis) ? "active" : effect.neutralAxes?.includes(axis) ? "centered" : "either"}
          options={[["either","Any position"],["active","Must be active"],["centered","Must be centered"]]}
          onChange={state => update(() => setAbi3EffectAxis(source, effect, axis, state))} />)}
      </div>
    </fieldset>;
  return chooseCondition ? <details><summary>When this effect applies</summary>{fields}</details> : fields;
}
