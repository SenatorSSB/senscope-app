import type { DirectionKey } from "@senscope/domain";
import type { SmashBoxResolvedDirection } from "./types.js";

const directionByKey: Record<DirectionKey, SmashBoxResolvedDirection> = {
  1: { left: true, right: false, up: false, down: true },
  2: { left: false, right: false, up: false, down: true },
  3: { left: false, right: true, up: false, down: true },
  4: { left: true, right: false, up: false, down: false },
  5: { left: false, right: false, up: false, down: false },
  6: { left: false, right: true, up: false, down: false },
  7: { left: true, right: false, up: true, down: false },
  8: { left: false, right: false, up: true, down: false },
  9: { left: false, right: true, up: true, down: false }
};

export function directionKeyToSmashBoxResolvedDirection(
  directionKey: DirectionKey
): SmashBoxResolvedDirection {
  return {
    ...directionByKey[directionKey]
  };
}
