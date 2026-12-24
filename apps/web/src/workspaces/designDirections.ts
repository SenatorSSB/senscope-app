import type { DirectionKey, ModifierDirectionalMap, RawCoord } from "@senscope/domain";

export const stickCenter: RawCoord = { raw_x: 128, raw_y: 128 };

export const opposingDirection: Partial<Record<DirectionKey, DirectionKey>> = {
  1: 3, 3: 1, 4: 6, 6: 4, 7: 9, 9: 7,
};

export function rawMirror(value: RawCoord): RawCoord | undefined {
  return value.raw_x === 0 ? undefined : { raw_x: 256 - value.raw_x, raw_y: value.raw_y };
}

export function usesMirroredDirections(modifier: ModifierDirectionalMap): boolean {
  return modifier.symmetry_mode === "MIRROR_HORIZONTAL" && canMirrorDirections(modifier);
}

export function canMirrorDirections(modifier: ModifierDirectionalMap): boolean {
  const points = modifier.outputs_by_direction;
  return ([3, 6, 9] as const).every(right => {
    const left = points[opposingDirection[right]!];
    const source = points[right];
    if (!source || !left) return source === left;
    const mirror = rawMirror(source);
    return mirror?.raw_x === left.raw_x && mirror.raw_y === left.raw_y;
  });
}

export function offset(value: string): string {
  const trimmed = value.trim();
  return /^[+-]?\d+$/.test(trimmed) ? String(Number(trimmed) + 128) : "";
}

export function offsetText(raw: RawCoord): string {
  const signed = (byte: number) => {
    const value = byte - 128;
    return value > 0 ? `+${value}` : String(value);
  };
  return `X ${signed(raw.raw_x)}, Y ${signed(raw.raw_y)}`;
}

// Each row uses the same horizontal input order, including neutral in the middle.
export const directionRows = [
  [7, 8, 9],
  [4, 5, 6],
  [1, 2, 3],
] as const;

export function directionRow(key: DirectionKey) {
  return directionRows[key >= 7 ? 0 : key >= 4 ? 1 : 2];
}
