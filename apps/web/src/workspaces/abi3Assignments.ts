import type { Abi3Source } from "@senscope/glyph-native";

export const assignmentLimit = 16;

export function assignmentButtons(source: Abi3Source, role: string) {
  return source.groups.filter(group => group.base.modifier === role ||
    group.overrides.some(o => o.bundle.modifier === role)).map(group => group.physical);
}

// Keep the reasons shown in the slot list in step with the removal check.
export function assignmentDependencies(source: Abi3Source, role: string) {
  const reasons: string[] = [];
  if (source.bundleAssets?.some(row => row.modifier === role)) reasons.push("Stored assignment in imported profile");
  const uses = source.effects.filter(e => e.modifiers.includes(role));
  if (uses.some(e => e.priority === 255)) reasons.push("Default output");
  const combinations = uses.filter(e => e.modifiers.length > 1).length;
  if (combinations) reasons.push(combinations === 1 ? "1 combination" : combinations + " combinations");
  const blocks = source.effects.filter(e => e.excludeModifiers?.includes(role)).length;
  if (blocks) reasons.push(blocks === 1 ? "Blocks 1 rule" : "Blocks " + blocks + " rules");
  return reasons;
}

export function freeableAssignments(source: Abi3Source) {
  return source.modifiers.filter(role => !assignmentButtons(source, role).length &&
    !assignmentDependencies(source, role).length);
}

export function freeAssignment(source: Abi3Source, role: string): Abi3Source {
  if (!freeableAssignments(source).includes(role)) throw new Error("This assignment is still in use.");
  return {...source, modifiers:source.modifiers.filter(r => r !== role),
    effects:source.effects.filter(e => !e.modifiers.includes(role))};
}
