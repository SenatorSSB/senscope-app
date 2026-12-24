import type { IndexedDataset } from "@senscope/dataset";
import type { RawCoord } from "@senscope/domain";
import {
  getPromotedMovementSource,
  getMovementOutcomeMembership,
  type MovementSourceState,
} from "./movementOutcomeMemberships";

const rawAxisSize = 256;
const defaultSampleLimit = 6;
const rawToMembershipMappingBasisNote =
  "raw -> output_id -> membership output_ids";

export type MovementOutcomeOverlayRequest = {
  registryId: string;
  sourceOutcomeLabel: string;
};

export type MovementOutcomeOverlayCell = {
  raw_x: number;
  raw_y: number;
  output_id: string;
  matched: boolean;
};

export type MovementOutcomeOverlayDiagnostic = {
  severity: "warning" | "error";
  code:
    | "source_missing"
    | "membership_missing"
    | "raw_mapping_unavailable"
    | "output_unknown";
  message: string;
};

export type MovementOutcomeOverlaySummary = {
  registryId: string;
  sourceId: string;
  sourceKind: "validated_resolved_outcome_membership";
  sourceState: MovementSourceState;
  mapVariantId: string;
  mapVariantLabel: string;
  scope: string;
  context: string;
  sourceOutcomeLabel: string;
  membershipId: string;
  membershipOutputIdCount: number;
  membershipOutputIds: readonly string[];
  mappingBasisNote: string;
  matchedRawCoordCount: number;
  totalRawCoordCount: number;
  sampleMatchedRawCoords: readonly RawCoord[];
  diagnostics: readonly MovementOutcomeOverlayDiagnostic[];
};

export type MovementOutcomeOverlayRender = {
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
};

type RawToEffectiveMapping = {
  raw_x: number;
  raw_y: number;
  output_id: string;
};

export function buildMovementOutcomeOverlay(args: {
  dataset: IndexedDataset;
  registryId: string;
  sourceOutcomeLabel: string;
  sampleLimit?: number;
}): MovementOutcomeOverlaySummary {
  const sampleLimit = normalizeSampleLimit(args.sampleLimit);
  const diagnostics: MovementOutcomeOverlayDiagnostic[] = [];
  const rawMappings = resolveRawMappings(args.dataset);
  const totalRawCoordCount = rawMappings?.length ?? 0;
  const source = getPromotedMovementSource(args.dataset, args.registryId);

  if (rawMappings === undefined) {
    diagnostics.push({
      severity: "warning",
      code: "raw_mapping_unavailable",
      message:
        "Raw-to-effective mapping is unavailable in this dataset; movement overlay summary includes membership metadata only."
    });
  }

  if (source === undefined) {
    diagnostics.push({
      severity: "error",
      code: "source_missing",
      message: `Selected movement source registry_id ${args.registryId} is unavailable in this dataset.`
    });

    return {
      registryId: args.registryId,
      sourceId: "missing_source",
      sourceKind: "validated_resolved_outcome_membership",
      sourceState: "Standing",
      mapVariantId: "missing_map_variant",
      mapVariantLabel: "Missing map variant",
      scope: "unknown",
      context: "unknown",
      sourceOutcomeLabel: args.sourceOutcomeLabel,
      membershipId: "missing_membership",
      membershipOutputIdCount: 0,
      membershipOutputIds: [],
      mappingBasisNote: rawToMembershipMappingBasisNote,
      matchedRawCoordCount: 0,
      totalRawCoordCount,
      sampleMatchedRawCoords: [],
      diagnostics
    };
  }

  const membership = getMovementOutcomeMembership(
    args.dataset,
    args.registryId,
    args.sourceOutcomeLabel
  );
  if (membership === undefined) {
    diagnostics.push({
      severity: "error",
      code: "membership_missing",
      message:
        `Selected movement outcome membership ${args.registryId} / ${args.sourceOutcomeLabel} is unavailable in this dataset.`
    });

    return {
      registryId: source.registryId,
      sourceId: source.sourceId,
      sourceKind: source.sourceKind,
      sourceState: source.sourceState,
      mapVariantId: source.mapVariantId,
      mapVariantLabel: source.mapVariantLabel,
      scope: source.scope,
      context: source.context,
      sourceOutcomeLabel: args.sourceOutcomeLabel,
      membershipId: "missing_membership",
      membershipOutputIdCount: 0,
      membershipOutputIds: [],
      mappingBasisNote: rawToMembershipMappingBasisNote,
      matchedRawCoordCount: 0,
      totalRawCoordCount,
      sampleMatchedRawCoords: [],
      diagnostics
    };
  }

  if (rawMappings === undefined) {
    return {
      registryId: source.registryId,
      sourceId: source.sourceId,
      sourceKind: source.sourceKind,
      sourceState: source.sourceState,
      mapVariantId: source.mapVariantId,
      mapVariantLabel: source.mapVariantLabel,
      scope: source.scope,
      context: source.context,
      sourceOutcomeLabel: membership.source_outcome_label,
      membershipId: membership.membership_id,
      membershipOutputIdCount: membership.output_id_count,
      membershipOutputIds: membership.output_ids,
      mappingBasisNote: rawToMembershipMappingBasisNote,
      matchedRawCoordCount: 0,
      totalRawCoordCount,
      sampleMatchedRawCoords: [],
      diagnostics
    };
  }

  const membershipOutputIds = new Set(membership.output_ids);
  const unknownOutputIds = new Set<string>();
  const sampleMatchedRawCoords: RawCoord[] = [];
  const canResolveOutput = typeof args.dataset.getEffectiveOutput === "function";
  let matchedRawCoordCount = 0;

  for (const mapping of rawMappings) {
    const rawCoord = toRawCoord(mapping);
    if (rawCoord === undefined) {
      continue;
    }

    if (
      canResolveOutput &&
      args.dataset.getEffectiveOutput(mapping.output_id) === undefined
    ) {
      unknownOutputIds.add(mapping.output_id);
    }

    if (!membershipOutputIds.has(mapping.output_id)) {
      continue;
    }

    matchedRawCoordCount += 1;
    if (sampleMatchedRawCoords.length < sampleLimit) {
      sampleMatchedRawCoords.push(rawCoord);
    }
  }

  if (unknownOutputIds.size > 0) {
    diagnostics.push({
      severity: "warning",
      code: "output_unknown",
      message:
        `Encountered ${unknownOutputIds.size} raw mapping output_id value(s) that were missing from effective outputs.`
    });
  }

  return {
    registryId: source.registryId,
    sourceId: source.sourceId,
    sourceKind: source.sourceKind,
    sourceState: source.sourceState,
    mapVariantId: source.mapVariantId,
    mapVariantLabel: source.mapVariantLabel,
    scope: source.scope,
    context: source.context,
    sourceOutcomeLabel: membership.source_outcome_label,
    membershipId: membership.membership_id,
    membershipOutputIdCount: membership.output_id_count,
    membershipOutputIds: membership.output_ids,
    mappingBasisNote: rawToMembershipMappingBasisNote,
    matchedRawCoordCount,
    totalRawCoordCount,
    sampleMatchedRawCoords,
    diagnostics
  };
}

export function buildMovementOutcomeOverlayRender(args: {
  dataset: IndexedDataset;
  summary: MovementOutcomeOverlaySummary;
  opacity?: number;
  colorRgbHex?: string;
}): MovementOutcomeOverlayRender | undefined {
  const rawMappings = resolveRawMappings(args.dataset);
  if (rawMappings === undefined || args.summary.membershipOutputIds.length === 0) {
    return undefined;
  }

  const [red, green, blue] = parseRgbHexColor(args.colorRgbHex ?? "#1F8B4C");
  const alpha = Math.round(clamp(args.opacity ?? 0.58, 0.15, 0.85) * 255);
  const membershipOutputIds = new Set(args.summary.membershipOutputIds);
  const pixels = new Uint8ClampedArray(rawAxisSize * rawAxisSize * 4);

  for (const mapping of rawMappings) {
    if (!membershipOutputIds.has(mapping.output_id)) {
      continue;
    }

    const rawCoord = toRawCoord(mapping);
    if (rawCoord === undefined) {
      continue;
    }

    const canvasX = rawCoord.raw_x;
    const canvasY = rawAxisSize - 1 - rawCoord.raw_y;
    const pixelIndex = (canvasY * rawAxisSize + canvasX) * 4;

    pixels[pixelIndex] = red;
    pixels[pixelIndex + 1] = green;
    pixels[pixelIndex + 2] = blue;
    pixels[pixelIndex + 3] = alpha;
  }

  return {
    width: rawAxisSize,
    height: rawAxisSize,
    pixels
  };
}

function resolveRawMappings(
  dataset: IndexedDataset
): readonly RawToEffectiveMapping[] | undefined {
  const rawMappings = (
    dataset as unknown as { rawToEffective?: readonly RawToEffectiveMapping[] }
  ).rawToEffective;

  return Array.isArray(rawMappings) ? rawMappings : undefined;
}

function toRawCoord(mapping: RawToEffectiveMapping): RawCoord | undefined {
  if (!isRawByte(mapping.raw_x) || !isRawByte(mapping.raw_y)) {
    return undefined;
  }

  return {
    raw_x: mapping.raw_x,
    raw_y: mapping.raw_y
  };
}

function isRawByte(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value < rawAxisSize;
}

function normalizeSampleLimit(sampleLimit: number | undefined): number {
  if (
    sampleLimit === undefined ||
    !Number.isFinite(sampleLimit) ||
    sampleLimit <= 0
  ) {
    return defaultSampleLimit;
  }

  return Math.max(1, Math.floor(sampleLimit));
}

function parseRgbHexColor(color: string): readonly [number, number, number] {
  return [
    Number.parseInt(color.slice(1, 3), 16),
    Number.parseInt(color.slice(3, 5), 16),
    Number.parseInt(color.slice(5, 7), 16)
  ];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
