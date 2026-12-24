import {
  knownSpecialRegionOutputIds,
  manualSpecialResolverFixtureSeed
} from "./manualSpecialResolverFixtureSeed";

export type ManualSpecialResolverExpansionStatus =
  | {
      status: "blocked";
      fixtureId: string;
      fixtureVersion: number;
      knownOutputIds: readonly string[];
      resolvedOutputIds: readonly string[];
      validationScope: "single_output_id";
      reason: string;
      notes: readonly string[];
      recommendedNextStep: string;
    }
  | {
      status: "expanded";
      fixtureId: string;
      fixtureVersion: number;
      knownOutputIds: readonly string[];
      resolvedOutputIds: readonly string[];
      validationScope: "output_id_set" | "partial_region" | "complete_region";
      reason: string;
      notes: readonly string[];
      recommendedNextStep: string;
    };

export const manualSpecialResolverExpansionStatus: ManualSpecialResolverExpansionStatus = {
  status: "blocked",
  fixtureId: manualSpecialResolverFixtureSeed.fixtureId,
  fixtureVersion: manualSpecialResolverFixtureSeed.fixtureVersion,
  knownOutputIds: [...knownSpecialRegionOutputIds],
  resolvedOutputIds: [...knownSpecialRegionOutputIds],
  validationScope: "single_output_id",
  reason:
    "No reliable broader SPECIAL overlap-region membership source is available yet.",
  notes: [
    "A25 can resolve documented membership sources through @senscope/dataset lookup.",
    "A26 does not have a documented raw region, raw coordinate set, metric predicate, or output_id set that safely expands beyond left_stick:09580.",
    "The A20 seed remains the active fixture and retains validated_by_manual_test / single_output_id scope.",
    "No output IDs are added without source evidence."
  ],
  recommendedNextStep:
    "Collect or document a reliable membership source before creating an expanded fixture."
};

export function getManualSpecialResolverExpansionOutputIds(
  status: ManualSpecialResolverExpansionStatus = manualSpecialResolverExpansionStatus
): readonly string[] {
  return [...status.resolvedOutputIds];
}

export function manualSpecialResolverExpansionCanPromote(
  status: ManualSpecialResolverExpansionStatus = manualSpecialResolverExpansionStatus
): boolean {
  return status.status === "expanded";
}
