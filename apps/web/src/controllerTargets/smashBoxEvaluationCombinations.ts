import type { SmashBoxModifierButton } from "@senscope/controller-targets";
import type { DirectionKey } from "@senscope/domain";

export type SmashBoxEvaluationCombination = {
  id: string;
  label: string;
  modifiers: readonly SmashBoxModifierButton[];
};

export const defaultSmashBoxEvaluationDirectionKeys = [
  1,
  2,
  3,
  4,
  5,
  6,
  7,
  8,
  9
] as const satisfies readonly DirectionKey[];

export const defaultSmashBoxEvaluationCombinations = [
  {
    id: "no-modifier",
    label: "No modifier",
    modifiers: []
  },
  {
    id: "mode",
    label: "Mode",
    modifiers: ["mode"]
  },
  {
    id: "x1",
    label: "X1",
    modifiers: ["x1"]
  },
  {
    id: "x2",
    label: "X2",
    modifiers: ["x2"]
  },
  {
    id: "x3",
    label: "X3",
    modifiers: ["x3"]
  },
  {
    id: "y1",
    label: "Y1",
    modifiers: ["y1"]
  },
  {
    id: "y2",
    label: "Y2",
    modifiers: ["y2"]
  },
  {
    id: "y3",
    label: "Y3",
    modifiers: ["y3"]
  },
  {
    id: "tilt1",
    label: "Tilt1",
    modifiers: ["tilt1"]
  },
  {
    id: "tilt2",
    label: "Tilt2",
    modifiers: ["tilt2"]
  },
  {
    id: "tilt3",
    label: "Tilt3",
    modifiers: ["tilt3"]
  },
  {
    id: "mode-x1",
    label: "Mode + X1",
    modifiers: ["mode", "x1"]
  },
  {
    id: "mode-x2",
    label: "Mode + X2",
    modifiers: ["mode", "x2"]
  },
  {
    id: "mode-x3",
    label: "Mode + X3",
    modifiers: ["mode", "x3"]
  },
  {
    id: "mode-y1",
    label: "Mode + Y1",
    modifiers: ["mode", "y1"]
  },
  {
    id: "mode-y2",
    label: "Mode + Y2",
    modifiers: ["mode", "y2"]
  },
  {
    id: "mode-y3",
    label: "Mode + Y3",
    modifiers: ["mode", "y3"]
  },
  {
    id: "mode-tilt1",
    label: "Mode + Tilt1",
    modifiers: ["mode", "tilt1"]
  },
  {
    id: "mode-tilt2",
    label: "Mode + Tilt2",
    modifiers: ["mode", "tilt2"]
  },
  {
    id: "mode-tilt3",
    label: "Mode + Tilt3",
    modifiers: ["mode", "tilt3"]
  }
] as const satisfies readonly SmashBoxEvaluationCombination[];
