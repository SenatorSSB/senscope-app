import type { SmashBoxParameterSet } from "./types.js";

export type SmashBoxValidationIssue = {
  path: string;
  message: string;
};

export type SmashBoxValidationResult =
  | {
      success: true;
      issues: readonly [];
    }
  | {
      success: false;
      issues: readonly SmashBoxValidationIssue[];
    };

const bankValuePaths = [
  ["xCenter"],
  ["yCenter"],
  ["left"],
  ["right"],
  ["up"],
  ["down"],
  ["xModifiers", "x1"],
  ["xModifiers", "x2"],
  ["xModifiers", "x3"],
  ["yModifiers", "y1Up"],
  ["yModifiers", "y1Down"],
  ["yModifiers", "y2Up"],
  ["yModifiers", "y2Down"],
  ["yModifiers", "y3Up"],
  ["yModifiers", "y3Down"],
  ["tiltModifiers", "tilt1", "x"],
  ["tiltModifiers", "tilt1", "yUp"],
  ["tiltModifiers", "tilt1", "yDown"],
  ["tiltModifiers", "tilt2", "x"],
  ["tiltModifiers", "tilt2", "yUp"],
  ["tiltModifiers", "tilt2", "yDown"],
  ["tiltModifiers", "tilt3", "x"],
  ["tiltModifiers", "tilt3", "yUp"],
  ["tiltModifiers", "tilt3", "yDown"]
] as const;

export function validateSmashBoxParameterSet(
  parameterSet: unknown
): SmashBoxValidationResult {
  const issues: SmashBoxValidationIssue[] = [];

  if (!isRecord(parameterSet)) {
    return validationResult([
      {
        path: "parameterSet",
        message: "parameter set must be an object"
      }
    ]);
  }

  issues.push(
    ...collectBankIssues(parameterSet, "normal"),
    ...collectBankIssues(parameterSet, "mode")
  );

  return validationResult(issues);
}

export function validateSmashBoxBank(bank: unknown): SmashBoxValidationResult {
  if (!isRecord(bank)) {
    return validationResult([
      {
        path: "bank",
        message: "bank must be an object"
      }
    ]);
  }

  return validationResult(validateBankValuePaths(bank, "bank"));
}

function collectBankIssues(
  parameterSet: Record<string, unknown>,
  bankName: keyof SmashBoxParameterSet
): readonly SmashBoxValidationIssue[] {
  const bank = parameterSet[bankName];

  if (!isRecord(bank)) {
    return [
      {
        path: bankName,
        message: "bank must be an object"
      }
    ];
  }

  return validateBankValuePaths(bank, bankName);
}

function validateBankValuePaths(
  bank: Record<string, unknown>,
  bankPath: string
): readonly SmashBoxValidationIssue[] {
  return bankValuePaths.flatMap((path): SmashBoxValidationIssue[] => {
    const field = readPath(bank, path);
    const issuePath = [bankPath, ...path].join(".");

    if (!field.exists) {
      return [
        {
          path: issuePath,
          message: "Designer value is required"
        }
      ];
    }

    if (typeof field.value !== "number" || !Number.isInteger(field.value)) {
      return [
        {
          path: issuePath,
          message: "Designer value must be an integer in [0,255]"
        }
      ];
    }

    if (field.value < 0 || field.value > 255) {
      return [
        {
          path: issuePath,
          message: "Designer value must be in [0,255]"
        }
      ];
    }

    return [];
  });
}

function readPath(
  value: Record<string, unknown>,
  path: readonly string[]
):
  | {
      exists: true;
      value: unknown;
    }
  | {
      exists: false;
    } {
  let current: unknown = value;

  for (const segment of path) {
    if (!isRecord(current) || !(segment in current)) {
      return {
        exists: false
      };
    }

    current = current[segment];
  }

  return {
    exists: true,
    value: current
  };
}

function validationResult(
  issues: readonly SmashBoxValidationIssue[]
): SmashBoxValidationResult {
  return issues.length === 0
    ? {
        success: true,
        issues: []
      }
    : {
        success: false,
        issues
      };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
