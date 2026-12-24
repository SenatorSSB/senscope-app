import {
  validateSmashBoxParameterSet,
  type SmashBoxParameterSet
} from "@senscope/controller-targets";

export const smashBoxParameterSetSchemaVersion =
  "senscope.smash-box-parameter-set.v0";

export type SmashBoxParameterSetDocument = {
  schemaVersion: typeof smashBoxParameterSetSchemaVersion;
  label: string;
  parameterSet: SmashBoxParameterSet;
};

export type SmashBoxParameterSetDocumentParseResult =
  | {
      status: "success";
      document: SmashBoxParameterSetDocument;
    }
  | {
      status: "error";
      message: string;
    };

export function parseSmashBoxParameterSetDocumentJson(
  json: string
): SmashBoxParameterSetDocumentParseResult {
  let parsed: unknown;

  try {
    parsed = JSON.parse(json);
  } catch (error) {
    return {
      status: "error",
      message: `Invalid JSON: ${error instanceof Error ? error.message : String(error)}`
    };
  }

  if (!isRecord(parsed)) {
    return {
      status: "error",
      message: "Parameter-set document must be a JSON object."
    };
  }

  if (parsed.schemaVersion !== smashBoxParameterSetSchemaVersion) {
    return {
      status: "error",
      message: `schemaVersion must be ${smashBoxParameterSetSchemaVersion}.`
    };
  }

  if (typeof parsed.label !== "string" || parsed.label.trim().length === 0) {
    return {
      status: "error",
      message: "label must be a non-empty string."
    };
  }

  const validation = validateSmashBoxParameterSet(parsed.parameterSet);

  if (!validation.success) {
    return {
      status: "error",
      message: `Invalid Smash Box parameter set: ${validation.issues
        .map((issue) => `${issue.path}: ${issue.message}`)
        .join("; ")}.`
    };
  }

  return {
    status: "success",
    document: {
      schemaVersion: smashBoxParameterSetSchemaVersion,
      label: parsed.label,
      parameterSet: parsed.parameterSet as SmashBoxParameterSet
    }
  };
}

export function serializeSmashBoxParameterSetDocument(
  document: SmashBoxParameterSetDocument
): string {
  return JSON.stringify(document, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
