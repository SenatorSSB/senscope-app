import type { Abi3Effect, Abi3ScenarioFrame, Abi3Source } from "@senscope/glyph-native";

function hasSignal(frame: Abi3ScenarioFrame, signal: string) {
  return signal === "true" ||
    signal.startsWith("condition:") && frame.predicates.includes(signal.slice(10)) ||
    signal.startsWith("original:") && frame.held.includes(signal.slice(9)) ||
    signal.startsWith("preSocd:") && frame.remapped.includes(signal.slice(8));
}

/** Describe a failed requirement for an existing evaluation. The winner always comes
 * from the native evaluator, including stateful SOCD and remapped conditions. */
export function effectBlock(source: Abi3Source, frame: Abi3ScenarioFrame, effect: Abi3Effect) {
  if (!hasSignal(frame,effect.when)) return "condition";
  if (effect.modifiers.some(name => !frame.activeRoles.includes(name))) return "missing";
  if (effect.excludeModifiers?.some(name => frame.activeRoles.includes(name))) return "excluded";
  if (effect.requireAxes?.some(id => !frame.axes.find(axis => axis.axis === id)?.cleaned.length)) return "held";
  if (effect.neutralAxes?.some(id => frame.axes.find(axis => axis.axis === id)?.cleaned.length)) return "center";
  if (effect.skipWhenDpadBypass && source.dpad.bypassLeftStick && hasSignal(frame,source.gates.dpad)) return "bypass";
  return undefined;
}
