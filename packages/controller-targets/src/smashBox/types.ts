import type { RawCoord } from "@senscope/domain";

export type SmashBoxTiltModifier = {
  x: number;
  yUp: number;
  yDown: number;
};

export type SmashBoxBank = {
  xCenter: number;
  yCenter: number;
  left: number;
  right: number;
  up: number;
  down: number;
  xModifiers: {
    x1: number;
    x2: number;
    x3: number;
  };
  yModifiers: {
    y1Up: number;
    y1Down: number;
    y2Up: number;
    y2Down: number;
    y3Up: number;
    y3Down: number;
  };
  tiltModifiers: {
    tilt1: SmashBoxTiltModifier;
    tilt2: SmashBoxTiltModifier;
    tilt3: SmashBoxTiltModifier;
  };
};

export type SmashBoxBankId = "normal" | "mode";

export type SmashBoxParameterSet = {
  normal: SmashBoxBank;
  mode: SmashBoxBank;
};

export type SmashBoxLinearXModifierButton = "x1" | "x2" | "x3";
export type SmashBoxLinearYModifierButton = "y1" | "y2" | "y3";
export type SmashBoxTiltModifierButton = "tilt1" | "tilt2" | "tilt3";

export type SmashBoxModifierButton =
  | SmashBoxLinearXModifierButton
  | SmashBoxLinearYModifierButton
  | SmashBoxTiltModifierButton
  | "mode";

export type SmashBoxResolvedDirection = {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
};

export type SmashBoxEvaluationInput = {
  direction: SmashBoxResolvedDirection;
  modifiers: readonly SmashBoxModifierButton[];
};

export type SmashBoxAppliedSources = {
  xSource: "center" | "cardinal" | "linear" | "tilt";
  ySource: "center" | "cardinal" | "linear" | "tilt";
  xModifier?: SmashBoxLinearXModifierButton | SmashBoxTiltModifierButton;
  yModifier?: SmashBoxLinearYModifierButton | SmashBoxTiltModifierButton;
};

export type SmashBoxEvaluationResult = {
  rawCoord: RawCoord;
  activeBank: SmashBoxBankId;
  resolvedDirection: SmashBoxResolvedDirection;
  applied: SmashBoxAppliedSources;
};
