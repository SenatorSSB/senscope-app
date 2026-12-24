import type { DesignChoice } from "./DesignTaxonomyPicker";

// Only pair variants of the very same situation. In particular, an edge
// input must never fall back to the middle of the stage.
export function tapJumpVariant(mapId: string | undefined, action = "") {
  const match = mapId?.match(/^(.+)\.tap_jump_(on|off)$/);
  return match ? {tapJump: {enabled: match[2] === "on", key: JSON.stringify([match[1], action])}} : {};
}

export function acceptsTapJump(choice: DesignChoice, enabled: boolean) {
  return !choice.tapJump || choice.tapJump.enabled === enabled;
}

export function forTapJump(choices: readonly DesignChoice[], id: string | undefined, enabled: boolean) {
  const current = choices.find(choice => choice.id === id);
  if (!current || acceptsTapJump(current, enabled)) return current;
  return choices.find(other => other.tapJump?.enabled === enabled && other.tapJump.key === current.tapJump?.key);
}
