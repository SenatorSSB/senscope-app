import type { Abi3Effect, Abi3Source } from "@senscope/glyph-native";
import type { NativePhysicalButton } from "@senscope/glyph-project";
import { Abi3ConditionDetails } from "./Abi3InputRulesPanel";
import { abi3ConditionLabel, type Abi3ConditionExplanation } from "./abi3InputRules";
import { abi3RoleName, abi3StickAxisNames } from "./abi3VisualModel";

type ModifierBindings = Map<string, {button:NativePhysicalButton; layer:string}[]>;

export function abi3ModifierBindings(source: Abi3Source): ModifierBindings {
  const bindings: ModifierBindings = new Map();
  for (const group of source.groups) {
    const assignments = [{bundle:group.base,layer:""}, ...group.overrides.map(row => ({bundle:row.bundle,layer:row.predicate}))];
    for (const {bundle,layer} of assignments) {
      if (!bundle.modifier) continue;
      const inputs = bindings.get(bundle.modifier) ?? [];
      inputs.push({button:group.physical as NativePhysicalButton,layer});
      bindings.set(bundle.modifier,inputs);
    }
  }
  return bindings;
}

export function Abi3StickRuleSummary({source, effect, bindings, explain}: {
  source: Abi3Source;
  effect: Abi3Effect;
  bindings: ModifierBindings;
  explain: (when: string, inline: boolean) => Abi3ConditionExplanation;
}) {
  if (effect.priority === 255) return <>When no override matches</>;
  if (effect.when === "false") return <>Disabled</>;
  const skipsDpad = effect.skipWhenDpadBypass && source.dpad.bypassLeftStick;
  const hasRequirements = effect.modifiers.length || effect.excludeModifiers?.length || effect.requireAxes?.length ||
    effect.neutralAxes?.length || skipsDpad;
  if (effect.when === "true" && !hasRequirements) return <>Always</>;

  function modifierLabel(role: string) {
    const keys = [...new Set(bindings.get(role)?.map(({button,layer}) =>
      layer ? `${button} in ${abi3ConditionLabel(source,layer)}` : button))];
    const name = abi3RoleName(source,role);
    return keys.length ? `${name} (${keys.join(", ")})` : name;
  }

  return <>
    {effect.when !== "true" && <Abi3ConditionDetails condition={explain(effect.when,true)} />}
    {effect.modifiers.length > 0 && <div>Hold {effect.modifiers.map(modifierLabel).join(" + ")}</div>}
    {!!effect.excludeModifiers?.length && <div className="inspection-tags">Release
      {effect.excludeModifiers.map(role=><span key={role}>{modifierLabel(role)}</span>)}
    </div>}
    {!!effect.requireAxes?.length && <div>Must be active · {effect.requireAxes.map(axis=>abi3StickAxisNames[axis]).join(", ")}</div>}
    {!!effect.neutralAxes?.length && <div>Must be centered · {effect.neutralAxes.map(axis=>abi3StickAxisNames[axis]).join(", ")}</div>}
    {skipsDpad && <div>Skipped during D-pad bypass</div>}
  </>;
}
