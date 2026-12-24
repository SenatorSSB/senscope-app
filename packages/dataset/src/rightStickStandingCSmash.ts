import {
  rawCoordSchema,
  rightStickStandingCSmashArtifactSchema,
  standingCSmashContextSchema,
  standingCSmashGeometrySha256,
  type RawCoord,
  type RightStickGeometryArtifact,
  type RightStickSetting,
  type RightStickStandingCSmashArtifact,
  type StandingCSmashContext
} from "@senscope/domain";
import { loadRightStickGeometryBundle } from "./rightStickGeometry.js";

type Selection = Readonly<{ setting: RightStickSetting; context: StandingCSmashContext }>;
type Membership = RightStickStandingCSmashArtifact["memberships"][number];
type ResolvedOutcome = Readonly<{
  setting: "C_STICK_SMASH";
  context: StandingCSmashContext;
  sourceId: RightStickStandingCSmashArtifact["source"]["source_id"];
  outputId: string;
  membershipId: Membership["membership_id"];
  outcomeKey: Membership["outcome_key"];
  label: string;
  colorRgb: string;
}>;

export type RightStickStandingCSmashGameplayBundle = Readonly<{
  source: RightStickStandingCSmashArtifact["source"];
  memberships: RightStickStandingCSmashArtifact["memberships"];
  lookup: (input: Selection & { raw: RawCoord }) => ResolvedOutcome & {
    raw: RawCoord;
    effective: { x: number; y: number };
  };
  lookupOutputId: (input: Selection & { outputId: string }) => ResolvedOutcome;
}>;

async function sha256(bytes: ArrayBuffer): Promise<string> {
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

const strictRawCoordSchema = rawCoordSchema.strict();

export async function loadRightStickStandingCSmashGameplayBundle(
  value: unknown, geometry: ArrayBuffer
): Promise<RightStickStandingCSmashGameplayBundle> {
  const artifact = rightStickStandingCSmashArtifactSchema.parse(value);
  const geometryBytes = geometry.slice(0);
  if (await sha256(geometryBytes) !== standingCSmashGeometrySha256) {
    throw new Error("Standing C-Smash requires the exact D-093 geometry SHA-256");
  }
  const geometryValue = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(geometryBytes)) as RightStickGeometryArtifact;
  const conversion = loadRightStickGeometryBundle(geometryValue);
  const conversionId = conversion.settings.C_STICK_SMASH.conversion_id;
  if (conversionId !== artifact.geometry.conversion_id) {
    throw new Error("Standing C-Smash geometry conversion ID mismatch");
  }
  const geometryIds = new Set(geometryValue.tables[conversionId].effective_pairs.map(
    ([x, y]) => `${conversionId}:${x}:${y}`
  ));
  const outcomes = new Map<string, Membership>();
  const keys = new Set<Membership["outcome_key"]>();
  for (const membership of artifact.memberships) {
    if (keys.has(membership.outcome_key)) {
      throw new Error("Duplicate Standing C-Smash outcome membership");
    }
    keys.add(membership.outcome_key);
    let previous = "";
    for (const id of membership.output_ids) {
      if (id <= previous || !geometryIds.has(id) || outcomes.has(id)) {
        throw new Error("Standing C-Smash membership contains an unordered, overlapping, or foreign geometry ID");
      }
      previous = id;
      outcomes.set(id, membership);
    }
    const encoded = new TextEncoder().encode(membership.output_ids.join("\n"));
    if (await sha256(encoded.buffer) !== membership.output_ids_sha256) {
      throw new Error(`Standing C-Smash membership digest mismatch for ${membership.outcome_key}`);
    }
  }
  if (outcomes.size !== geometryIds.size) {
    throw new Error("Standing C-Smash memberships must cover the complete D-093 geometry");
  }

  function resolve(outputId: string, context: StandingCSmashContext): ResolvedOutcome {
    const membership = outcomes.get(outputId);
    if (membership === undefined) {
      throw new RangeError("Output ID is outside the D-094 Standing C-Smash map");
    }
    return {
      setting: "C_STICK_SMASH",
      context,
      sourceId: artifact.source.source_id,
      outputId,
      membershipId: membership.membership_id,
      outcomeKey: membership.outcome_key,
      label: membership.outcome_label,
      colorRgb: membership.color_rgb
    };
  }

  return {
    source: artifact.source,
    memberships: artifact.memberships,
    lookup(input) {
      const context = requireSelection(input);
      const point = conversion.lookup("C_STICK_SMASH", strictRawCoordSchema.parse(input.raw));
      return { ...resolve(point.outputId, context), raw: point.raw, effective: point.effective };
    },
    lookupOutputId(input) {
      return resolve(input.outputId, requireSelection(input));
    }
  };
}

function requireSelection(input: Selection): StandingCSmashContext {
  if (input.setting !== "C_STICK_SMASH") {
    throw new RangeError("The D-094 Standing gameplay map requires the C-Smash setting");
  }
  return standingCSmashContextSchema.parse(input.context);
}
