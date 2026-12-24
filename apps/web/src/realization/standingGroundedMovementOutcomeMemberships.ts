import type { IndexedDataset } from "@senscope/dataset";
import {
  evaluateMovementOutcomeMembershipForOutputId,
  getMovementOutcomeMembership,
  getMovementOutcomeMemberships,
  listPromotedMovementSources,
  type MovementOutcomeMembership,
  type MovementOutcomeMembershipEvaluation,
  type MovementOutcomeMembershipEvaluationStatus,
  type MovementPromotedSource
} from "./movementOutcomeMemberships";

const promotedStandingGroundedMovementSourceSpecs = Object.freeze([
  {
    registryId: "standing_grounded_movement_ground_tap_jump_off_left_stick",
    mapVariantId: "grounded_movements.standing.ground.tap_jump_off"
  },
  {
    registryId: "standing_grounded_movement_platform_tap_jump_off_left_stick",
    mapVariantId: "grounded_movements.standing.platform.tap_jump_off"
  },
  {
    registryId: "standing_grounded_movement_ground_tap_jump_on_left_stick",
    mapVariantId: "grounded_movements.standing.ground.tap_jump_on"
  },
  {
    registryId: "standing_grounded_movement_platform_tap_jump_on_left_stick",
    mapVariantId: "grounded_movements.standing.platform.tap_jump_on"
  }
] as const);

type StandingGroundedMovementSourceSpec =
  (typeof promotedStandingGroundedMovementSourceSpecs)[number];

export type StandingGroundedMovementRegistryId =
  StandingGroundedMovementSourceSpec["registryId"];

export type StandingGroundedMovementSourceSpecifier = {
  registryId: StandingGroundedMovementRegistryId;
  mapVariantId: string;
};

export type StandingGroundedMovementPromotedSource = MovementPromotedSource & {
  registryId: StandingGroundedMovementRegistryId;
  sourceState: "Standing";
};

export type StandingGroundedMovementOutcomeMembership = MovementOutcomeMembership & {
  registry_id: StandingGroundedMovementRegistryId;
};

export type {
  MovementOutcomeMembershipEvaluation,
  MovementOutcomeMembershipEvaluationStatus
};

export { evaluateMovementOutcomeMembershipForOutputId };

const promotedSourceSpecByRegistryId = new Map<
  StandingGroundedMovementRegistryId,
  StandingGroundedMovementSourceSpec
>(
  promotedStandingGroundedMovementSourceSpecs.map((spec) => [spec.registryId, spec])
);

export function isStandingGroundedMovementRegistryId(
  registryId: string
): registryId is StandingGroundedMovementRegistryId {
  return promotedSourceSpecByRegistryId.has(
    registryId as StandingGroundedMovementRegistryId
  );
}

export function listPromotedStandingGroundedMovementSources(
  dataset: IndexedDataset
): readonly StandingGroundedMovementPromotedSource[] {
  return Object.freeze(
    listPromotedMovementSources(dataset)
      .filter(
        (source): source is StandingGroundedMovementPromotedSource =>
          source.sourceState === "Standing" &&
          isStandingGroundedMovementRegistryId(source.registryId)
      )
      .sort((left, right) => left.registryId.localeCompare(right.registryId))
  );
}

export function getStandingGroundedMovementOutcomeMemberships(
  dataset: IndexedDataset,
  registryId: string
): readonly StandingGroundedMovementOutcomeMembership[] {
  if (!isStandingGroundedMovementRegistryId(registryId)) {
    return [];
  }

  return getMovementOutcomeMemberships(dataset, registryId).filter(
    (membership): membership is StandingGroundedMovementOutcomeMembership =>
      isStandingGroundedMovementRegistryId(membership.registry_id)
  );
}

export function getStandingGroundedMovementOutcomeMembership(
  dataset: IndexedDataset,
  registryId: string,
  sourceOutcomeLabel: string
): StandingGroundedMovementOutcomeMembership | undefined {
  const membership = getMovementOutcomeMembership(dataset, registryId, sourceOutcomeLabel);

  if (
    membership !== undefined &&
    isStandingGroundedMovementRegistryId(membership.registry_id)
  ) {
    return membership as StandingGroundedMovementOutcomeMembership;
  }

  return undefined;
}

export function getStandingGroundedMovementRegistryIds(): readonly StandingGroundedMovementRegistryId[] {
  return promotedStandingGroundedMovementSourceSpecs.map((spec) => spec.registryId);
}

export function getStandingGroundedMovementSourceSpecifier(
  registryId: StandingGroundedMovementRegistryId
): StandingGroundedMovementSourceSpecifier {
  const spec = promotedSourceSpecByRegistryId.get(registryId);
  if (spec === undefined) {
    throw new Error(
      `Missing standing grounded movement source spec for registry_id ${registryId}.`
    );
  }

  return {
    registryId: spec.registryId,
    mapVariantId: spec.mapVariantId
  };
}
