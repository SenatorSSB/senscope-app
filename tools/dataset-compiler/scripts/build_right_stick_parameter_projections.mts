import {verifyProjectionReference} from "./publicEvidence.mts";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { rightStickGeometryArtifactSchema, rightStickGeometryDatasetId } from "../../../packages/domain/src/rightStickGeometry";
import {
  rightStickOriginalRuleContextId,
  rightStickParameterProjectionSchemaId,
  rightStickParameterProjectionsArtifactSchema,
  rightStickProjectionGeometrySha256,
  type RightStickParameterProjection,
  type RightStickProjectionContext
} from "../../../packages/domain/src/rightStickParameterProjections";
import {
  aerialApproval, aerialCompiler, aerialDefinitions, airborneMovement, airborneWorkbook,
  groundedAttackWorkbook, movementFindings, movementWorkbook, neutralSources, specialApproval,
  specialDefinitions, specialImplementation, specialResolver, standingMovement, standingNeutral,
  type AerialProjection, type EligibilityDefinition, type Pair, type SpecialSource, type WinnerDefinition
} from "./right_stick_projection_rules.mts";

const repo = fileURLToPath(new URL("../../..", import.meta.url));
const pythonHelper = fileURLToPath(new URL("../evaluate_right_stick_aerial.py", import.meta.url));
const geometryPath = "data/compiled/ssbu-13.0.1-gc-right-stick/geometry.v1.json";
const pins = {
  [groundedAttackWorkbook]: "0e658673187134150b6bccf0c57da1da6efbbbeaa9ff904c6d64db8e723601d5",
  [neutralSources[1]]: "fd06c67bce40be6a398c9ba52e72a0f71a853dbf46a8b01b3bd287fc0989bbfb",
  [neutralSources[2]]: "219aa444f6225276be4a001ddc1ee26e0f129c350282f0efc6d0dac72f8444f1",
  [neutralSources[3]]: "39c007370e6b74c87711bb419c5eb59ed819e06c82df196edc9940a6334c639b",
  [neutralSources[4]]: "84d0313c58294d7d591980d1b671567e951e3637e4682a0fd64c11bb282e9546",
  [neutralSources[5]]: "97794a0feacc46e433a386841cc95858c09827884629f51eb37611de6e9cf8b5",
  [aerialApproval]: "688647e2db69314e328faee6798f1b068e6134c71429e54c6cf53a8cc91b07b5",
  [aerialCompiler]: "ce523abdac917248446890780f687e0cec92ecaacadfb4ac01c28b6009ada646",
  [airborneWorkbook]: "aa24e8e76012898cf21db3cf681b739d54c23b3566a60436810dcc6d330aa46e",
  [movementWorkbook]: "65ad9097f222fbbf82c1b1305021e4be3e0d7c5bae811ac099f3698c8d268691",
  [movementFindings]: "ceafaa5863cef8789797cffbb4de11f10607c5fb2b0c2f7b320f199ab26e5e7b",
  [specialApproval]: "1b32faf26b4506e742bdb93aa37cb56c4ac29a67672b5af55488b847780e88e7",
  [specialResolver]: "6f43068021d358a090d0cdb4f4299e4bfb0ee88a9865effe7041dc92e8eff378",
  [specialImplementation]: "f74d439fe1dfd2024f0897b76441b600fa845cf33d004544799ee1478f22aeb7"
};

function sha256(bytes: Buffer | string) {
  return createHash("sha256").update(bytes).digest("hex");
}

function readPinned(path: string, digest: string) {
  return verifyProjectionReference(repo, path, digest);
}

function evaluateAerial(pairs: readonly Pair[]): AerialProjection[] {
  const result = spawnSync("python3", ["-B", pythonHelper], {
    input: JSON.stringify(pairs),
    encoding: "utf8",
    maxBuffer: 8 * 1024 * 1024
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Accepted aerial evaluator failed: ${result.stderr}`);
  const evaluation = JSON.parse(result.stdout) as AerialProjection[];
  if (evaluation.length !== 2 || evaluation[0]?.fighter !== "Mario" || evaluation[1]?.fighter !== "Richter" ||
      evaluation.some((entry) => entry.winners.length !== pairs.length)) {
    throw new Error("Accepted aerial evaluator did not cover both fighters and the full effective table");
  }
  return evaluation;
}

type Setting = RightStickParameterProjection["input_source"];
type ProjectionInput = {
  pairs: readonly Pair[];
  ids: readonly string[];
  rawCounts: Uint32Array;
  setting: Setting;
};

function describe(definition: { context: RightStickProjectionContext; sources: readonly string[] }, setting: Setting) {
  const originalRuleContextId = rightStickOriginalRuleContextId(definition.context);
  return {
    projection_id: `${originalRuleContextId}.${setting}.v1`,
    original_rule_context_id: originalRuleContextId,
    input_source: setting,
    source_rule_input_source: "LEFT_STICK" as const,
    context: definition.context,
    rule_sources: definition.sources.map((path) => {
      const digest = pins[path];
      if (digest === undefined) throw new Error(`Unpinned projection rule source: ${path}`);
      return { path, sha256: digest };
    }),
    raw_override_count: 0 as const,
    right_stick_trigger_observed: false as const
  };
}

function summarize(indices: readonly number[], input: ProjectionInput) {
  return {
    output_id_count: indices.length,
    raw_coordinate_count: indices.reduce((sum, index) => sum + input.rawCounts[index]!, 0),
    output_ids_sha256: sha256(indices.map((index) => input.ids[index]!).sort().join("\n"))
  };
}

function projectWinner(definition: WinnerDefinition, input: ProjectionInput): RightStickParameterProjection {
  const metadata = describe(definition, input.setting);
  const groups = new Map<string, number[]>();
  const rules = new Map(definition.rules.map((rule) => [rule.rule_id, rule]));
  const partitionId = (label: string) => `${metadata.projection_id}.${label.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
  const winners = input.pairs.map((pair, index) => {
    const winner = definition.resolve(pair);
    const rule = rules.get(winner.rule_id);
    if (rule?.label !== winner.label || (winner.base_rule_id !== undefined && !rules.has(winner.base_rule_id))) {
      throw new Error(`Missing rule provenance in ${metadata.projection_id}`);
    }
    const group = groups.get(winner.label) ?? [];
    group.push(index);
    groups.set(winner.label, group);
    return [input.ids[index]!, { ...winner, prediction_partition_id: partitionId(winner.label) }] as const;
  });
  return {
    ...metadata,
    kind: "CONDITIONAL_LEFT_RULE_PREDICTION",
    rules: definition.rules,
    ...(definition.inferredAngleBand === undefined ? {} : { inferred_angle_band: definition.inferredAngleBand }),
    winner_by_output_id: Object.fromEntries(winners),
    prediction_partitions: [...groups.keys()].sort().map((label) => ({
      prediction_partition_id: partitionId(label),
      label,
      ...summarize(groups.get(label)!, input)
    }))
  };
}

function projectEligibility(definition: EligibilityDefinition, input: ProjectionInput): RightStickParameterProjection {
  const matches = input.pairs.map(() => [] as string[]);
  const predicates = definition.predicates.map(({ matches: qualifies, ...predicate }) => {
    const matched: number[] = [];
    input.pairs.forEach((pair, index) => {
      if (qualifies(pair)) {
        matched.push(index);
        matches[index]!.push(predicate.predicate_id);
      }
    });
    return { ...predicate, ...summarize(matched, input) };
  });
  return {
    ...describe(definition, input.setting),
    kind: "PARAMETER_ELIGIBILITY",
    matching_predicates_by_output_id: Object.fromEntries(input.ids.map((id, i) => [id, matches[i]!.sort()])),
    predicates
  };
}

function buildRightStickParameterProjections(reverseRaw = false) {
  const sourceBytes = Object.fromEntries(Object.entries(pins).map(([path, digest]) => [path, readPinned(path, digest)]));
  const bSpecial = specialDefinitions(JSON.parse(sourceBytes[specialResolver]!) as SpecialSource);
  const geometry = rightStickGeometryArtifactSchema.parse(JSON.parse(readPinned(geometryPath, rightStickProjectionGeometrySha256)));
  const tables = Object.entries(geometry.tables).map(([conversion, table]) => {
    const pairs = table.effective_pairs;
    for (const [x, y] of pairs) {
      const angle = Math.atan2(Math.abs(y), Math.abs(x));
      if (Math.abs(x) >= 102 || (0.872665 <= angle && angle <= 0.8727)) {
        throw new Error("D-095 geometry boundary witness changed");
      }
    }
    const rawCounts = new Uint32Array(pairs.length);
    for (let i = 0; i < table.raw_to_pair_index.length; i++) {
      const rawIndex = reverseRaw ? table.raw_to_pair_index.length - 1 - i : i;
      const pairIndex = table.raw_to_pair_index[rawIndex]!;
      rawCounts[pairIndex] = rawCounts[pairIndex]! + 1;
    }
    return [conversion, {
      pairs,
      ids: pairs.map(([x, y]) => `${conversion}:${x}:${y}`),
      rawCounts,
      definitions: [standingNeutral, ...standingMovement, ...aerialDefinitions(evaluateAerial(pairs), pairs), ...bSpecial]
    }] as const;
  });

  const byConversion = new Map(tables);
  const settings = Object.fromEntries(Object.entries(geometry.settings).map(([key, info]) => {
    const setting = key as Setting;
    const table = byConversion.get(info.conversion_id);
    if (table === undefined) throw new Error(`Missing D-093 conversion for ${setting}`);
    const input = { ...table, setting };
    return [setting, [
      ...table.definitions.map((definition) => projectWinner(definition, input)),
      ...airborneMovement.map((definition) => projectEligibility(definition, input))
    ]];
  }));

  return rightStickParameterProjectionsArtifactSchema.parse({
    schema: rightStickParameterProjectionSchemaId,
    authority: "D-095",
    dataset_id: rightStickGeometryDatasetId,
    geometry_sha256: rightStickProjectionGeometrySha256,
    game: "Super Smash Bros. Ultimate",
    game_version: "13.0.1",
    controller_transport: "GAMECUBE_ADAPTER",
    settings
  });
}

const { values } = parseArgs({
  options: { out: { type: "string" }, "public-out": { type: "string" }, "reverse-raw": { type: "boolean" } }
});
if (!values.out) throw new Error("Provide an --out path for the projection artifact");
const artifact = buildRightStickParameterProjections(values["reverse-raw"]);
const bytes = JSON.stringify(artifact) + "\n";
writeFileSync(values.out, bytes);
if (values["public-out"]) writeFileSync(values["public-out"], bytes);
