import type { Abi3Source } from "@senscope/glyph-native";

export function references(source: Abi3Source, name: string) {
  const signal = "condition:" + name;
  return source.predicates.some(item => [...item.all, ...item.any, ...item.none].includes(signal)) ||
    source.effects.some(effect => effect.when === signal) || source.triggers.some(trigger => trigger.when === signal) ||
    Object.values(source.gates).includes(signal) || source.groups.some(group => group.overrides.some(row => row.predicate === name));
}

export function removeUnusedParts(source: Abi3Source, candidates: Set<string>) {
  for (const predicate of source.predicates.slice().reverse()) {
    if (candidates.has(predicate.name) && !references(source, predicate.name)) {
      source.predicates = source.predicates.filter(row => row !== predicate);
    }
  }
}
