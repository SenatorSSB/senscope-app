import type {
  SmashBoxBank,
  SmashBoxEvaluationInput,
  SmashBoxEvaluationResult,
  SmashBoxLinearXModifierButton,
  SmashBoxLinearYModifierButton,
  SmashBoxModifierButton,
  SmashBoxParameterSet,
  SmashBoxResolvedDirection,
  SmashBoxTiltModifierButton
} from "./types.js";

type HorizontalDirection = "left" | "right";
type VerticalDirection = "up" | "down";

type AxisEvaluation<TModifier extends string> = {
  value: number;
  source: "center" | "cardinal" | "linear" | "tilt";
  modifier?: TModifier;
};

const yModifierFields: Record<
  SmashBoxLinearYModifierButton,
  {
    up: keyof SmashBoxBank["yModifiers"];
    down: keyof SmashBoxBank["yModifiers"];
  }
> = {
  y1: {
    up: "y1Up",
    down: "y1Down"
  },
  y2: {
    up: "y2Up",
    down: "y2Down"
  },
  y3: {
    up: "y3Up",
    down: "y3Down"
  }
};

export function uint8Wrap(value: number): number {
  return ((value % 256) + 256) % 256;
}

export function evaluateSmashBoxLeftStick(
  parameterSet: SmashBoxParameterSet,
  input: SmashBoxEvaluationInput
): SmashBoxEvaluationResult {
  const modifierSet = new Set(input.modifiers);
  const activeBank = modifierSet.has("mode") ? "mode" : "normal";
  const bank = parameterSet[activeBank];
  const linearXModifier = resolveSmashBoxLinearXModifier(input.modifiers);
  const linearYModifier = resolveSmashBoxLinearYModifier(input.modifiers);
  const tiltModifier = resolveSmashBoxTiltModifier(input.modifiers);
  const x = evaluateXAxis({
    bank,
    direction: getHorizontalDirection(input.direction),
    linearModifier: linearXModifier,
    tiltModifier
  });
  const y = evaluateYAxis({
    bank,
    direction: getVerticalDirection(input.direction),
    linearModifier: linearYModifier,
    tiltModifier
  });

  return {
    rawCoord: {
      raw_x: x.value,
      raw_y: y.value
    },
    activeBank,
    resolvedDirection: {
      ...input.direction
    },
    applied: {
      xSource: x.source,
      ySource: y.source,
      ...(x.modifier === undefined ? {} : { xModifier: x.modifier }),
      ...(y.modifier === undefined ? {} : { yModifier: y.modifier })
    }
  };
}

export function resolveSmashBoxLinearXModifier(
  modifiers: readonly SmashBoxModifierButton[]
): SmashBoxLinearXModifierButton | undefined {
  const modifierSet = new Set(modifiers);

  if (modifierSet.has("x3") || (modifierSet.has("x1") && modifierSet.has("x2"))) {
    return "x3";
  }

  if (modifierSet.has("x2")) {
    return "x2";
  }

  if (modifierSet.has("x1")) {
    return "x1";
  }

  return undefined;
}

export function resolveSmashBoxLinearYModifier(
  modifiers: readonly SmashBoxModifierButton[]
): SmashBoxLinearYModifierButton | undefined {
  const modifierSet = new Set(modifiers);

  if (modifierSet.has("y3") || (modifierSet.has("y1") && modifierSet.has("y2"))) {
    return "y3";
  }

  if (modifierSet.has("y2")) {
    return "y2";
  }

  if (modifierSet.has("y1")) {
    return "y1";
  }

  return undefined;
}

export function resolveSmashBoxTiltModifier(
  modifiers: readonly SmashBoxModifierButton[]
): SmashBoxTiltModifierButton | undefined {
  const modifierSet = new Set(modifiers);

  if (
    modifierSet.has("tilt3") ||
    (modifierSet.has("tilt1") && modifierSet.has("tilt2"))
  ) {
    return "tilt3";
  }

  if (modifierSet.has("tilt2")) {
    return "tilt2";
  }

  if (modifierSet.has("tilt1")) {
    return "tilt1";
  }

  return undefined;
}

function evaluateXAxis({
  bank,
  direction,
  linearModifier,
  tiltModifier
}: {
  bank: SmashBoxBank;
  direction: HorizontalDirection | undefined;
  linearModifier: SmashBoxLinearXModifierButton | undefined;
  tiltModifier: SmashBoxTiltModifierButton | undefined;
}): AxisEvaluation<SmashBoxLinearXModifierButton | SmashBoxTiltModifierButton> {
  if (direction === undefined) {
    return {
      value: bank.xCenter,
      source: "center"
    };
  }

  if (linearModifier !== undefined) {
    return {
      value: applyHorizontalOffset(bank.xCenter, direction, bank.xModifiers[linearModifier]),
      source: "linear",
      modifier: linearModifier
    };
  }

  if (tiltModifier !== undefined) {
    return {
      value: applyHorizontalOffset(
        bank.xCenter,
        direction,
        bank.tiltModifiers[tiltModifier].x
      ),
      source: "tilt",
      modifier: tiltModifier
    };
  }

  return {
    value: direction === "left" ? bank.left : bank.right,
    source: "cardinal"
  };
}

function evaluateYAxis({
  bank,
  direction,
  linearModifier,
  tiltModifier
}: {
  bank: SmashBoxBank;
  direction: VerticalDirection | undefined;
  linearModifier: SmashBoxLinearYModifierButton | undefined;
  tiltModifier: SmashBoxTiltModifierButton | undefined;
}): AxisEvaluation<SmashBoxLinearYModifierButton | SmashBoxTiltModifierButton> {
  if (direction === undefined) {
    return {
      value: bank.yCenter,
      source: "center"
    };
  }

  if (linearModifier !== undefined) {
    return {
      value: applyVerticalOffset(
        bank.yCenter,
        direction,
        bank.yModifiers[yModifierFields[linearModifier][direction]]
      ),
      source: "linear",
      modifier: linearModifier
    };
  }

  if (tiltModifier !== undefined) {
    const tilt = bank.tiltModifiers[tiltModifier];

    return {
      value: applyVerticalOffset(
        bank.yCenter,
        direction,
        direction === "up" ? tilt.yUp : tilt.yDown
      ),
      source: "tilt",
      modifier: tiltModifier
    };
  }

  return {
    value: direction === "up" ? bank.up : bank.down,
    source: "cardinal"
  };
}

function getHorizontalDirection(
  direction: SmashBoxResolvedDirection
): HorizontalDirection | undefined {
  if (direction.left === direction.right) {
    return undefined;
  }

  return direction.left ? "left" : "right";
}

function getVerticalDirection(
  direction: SmashBoxResolvedDirection
): VerticalDirection | undefined {
  if (direction.up === direction.down) {
    return undefined;
  }

  return direction.up ? "up" : "down";
}

function applyHorizontalOffset(
  center: number,
  direction: HorizontalDirection,
  offset: number
): number {
  return uint8Wrap(direction === "left" ? center - offset : center + offset);
}

function applyVerticalOffset(
  center: number,
  direction: VerticalDirection,
  offset: number
): number {
  return uint8Wrap(direction === "down" ? center - offset : center + offset);
}
