import {
  rawCoordSchema,
  rightStickParameterProjectionsArtifactSchema,
  rightStickProjectionContextSchema,
  rightStickProjectionGeometrySha256,
  rightStickSettingSchema,
  type RawCoord,
  type RightStickParameterProjection,
  type RightStickParameterProjectionsArtifact,
  type RightStickProjectedRule,
  type RightStickProjectionContext,
  type RightStickSetting
} from "@senscope/domain";
import { loadRightStickGeometryBundle } from "./rightStickGeometry.js";

const artifactSha256 = "2e302bae6f77b0e5c790bce42d3ace5ef8fc57bd7adee0c109e45dd61cd61361";

type Selection = Readonly<{
  setting: RightStickSetting;
  projectionId: string;
  context: RightStickProjectionContext;
}>;

type ProjectionResult = Readonly<{
  setting: RightStickSetting;
  projectionId: string;
  originalRuleContextId: string;
  source_rule_input_source: "LEFT_STICK";
  right_stick_trigger_observed: false;
  context: RightStickProjectionContext;
  outputId: string;
}> & (
  Readonly<{
    kind: "CONDITIONAL_LEFT_RULE_PREDICTION";
    predictionPartitionId: string;
    winner: RightStickProjectedRule;
    baseRule?: RightStickProjectedRule;
    inferredAngleBand?: Extract<RightStickParameterProjection, { kind: "CONDITIONAL_LEFT_RULE_PREDICTION" }>["inferred_angle_band"];
  }> |
  Readonly<{
    kind: "PARAMETER_ELIGIBILITY";
    matchingPredicateIds: readonly string[];
  }>
);

export type RightStickParameterProjectionsBundle = Readonly<{
  settings: RightStickParameterProjectionsArtifact["settings"];
  lookup: (input: Selection & { raw: RawCoord }) => ProjectionResult & {
    raw: RawCoord;
    effective: { x: number; y: number };
  };
  lookupOutputId: (input: Selection & { outputId: string }) => ProjectionResult;
}>;

async function decodePinned(bytes: ArrayBuffer, expectedSha256: string, label: string): Promise<unknown> {
  const snapshot = bytes.slice(0);
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", snapshot));
  const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
  if (hex !== expectedSha256) {
    throw new Error(`${label} SHA-256 does not match the D-095 bundle`);
  }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(snapshot));
}

export async function loadRightStickParameterProjectionsBundle(
  projectionBytes: ArrayBuffer,
  geometryBytes: ArrayBuffer
): Promise<RightStickParameterProjectionsBundle> {
  const strictRawCoordSchema = rawCoordSchema.strict();
  const [artifactValue, geometryValue] = await Promise.all([
    decodePinned(projectionBytes, artifactSha256, "Parameter projections"),
    decodePinned(geometryBytes, rightStickProjectionGeometrySha256, "D-093 geometry")
  ]);
  const artifact = rightStickParameterProjectionsArtifactSchema.parse(artifactValue);
  const geometry = loadRightStickGeometryBundle(geometryValue);
  const projections = new Map(Object.values(artifact.settings).flat().map(
    (entry) => [entry.projection_id, entry] as const
  ));

  function select(selection: Selection) {
    const setting = rightStickSettingSchema.parse(selection.setting);
    const context = rightStickProjectionContextSchema.parse(selection.context);
    const projection = projections.get(selection.projectionId);
    if (projection === undefined || projection.input_source !== setting) {
      throw new RangeError("Projection ID does not belong to the selected right-stick setting");
    }
    // Zod emits both strict contexts in schema order, including nested frame fields.
    if (JSON.stringify(projection.context) !== JSON.stringify(context)) {
      throw new RangeError("Projection requires its exact original LEFT_STICK context");
    }
    return projection;
  }

  function resolve(projection: RightStickParameterProjection, outputId: string): ProjectionResult {
    if (typeof outputId !== "string") throw new RangeError("Expected an effective output ID");
    const base = {
      setting: projection.input_source,
      projectionId: projection.projection_id,
      originalRuleContextId: projection.original_rule_context_id,
      source_rule_input_source: projection.source_rule_input_source,
      right_stick_trigger_observed: projection.right_stick_trigger_observed,
      context: projection.context,
      outputId
    };
    if (projection.kind === "PARAMETER_ELIGIBILITY") {
      const byId = projection.matching_predicates_by_output_id;
      if (!Object.hasOwn(byId, outputId)) {
        throw new RangeError("Output ID does not belong to the selected projection");
      }
      return { ...base, kind: projection.kind, matchingPredicateIds: byId[outputId]! };
    }
    const byId = projection.winner_by_output_id;
    if (!Object.hasOwn(byId, outputId)) {
      throw new RangeError("Output ID does not belong to the selected projection");
    }
    const decision = byId[outputId]!;
    const winner = projection.rules.find((rule) => rule.rule_id === decision.rule_id);
    const baseRule = projection.rules.find((rule) => rule.rule_id === decision.base_rule_id);
    if (winner === undefined || (decision.base_rule_id !== undefined && baseRule === undefined)) {
      throw new Error("Missing original rule in the D-095 projection");
    }
    return {
      ...base,
      kind: projection.kind,
      predictionPartitionId: decision.prediction_partition_id,
      winner,
      ...(baseRule === undefined ? {} : { baseRule }),
      ...(projection.inferred_angle_band === undefined ? {} : { inferredAngleBand: projection.inferred_angle_band })
    };
  }

  return {
    settings: artifact.settings,
    lookup(value) {
      const projection = select(value);
      const point = geometry.lookup(projection.input_source, strictRawCoordSchema.parse(value.raw));
      return { ...resolve(projection, point.outputId), raw: point.raw, effective: point.effective };
    },
    lookupOutputId(value) {
      return resolve(select(value), value.outputId);
    }
  };
}
