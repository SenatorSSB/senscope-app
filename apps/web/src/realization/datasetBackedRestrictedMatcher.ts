import type { IndexedDataset } from "@senscope/dataset";
import type { RawCoord } from "@senscope/domain";
import {
  realizeSmashBoxRestrictedFields,
  realizeSmashBoxRolePlanRestrictedBridge,
  type SmashBoxRestrictedMatchResult,
  type SmashBoxRestrictedRealizationProblem,
  type SmashBoxRestrictedRealizationResult,
  type SmashBoxRestrictedTargetMatcher,
  type SmashBoxRolePlanRestrictedBridgeProblem,
  type SmashBoxRolePlanRestrictedBridgeResult
} from "@senscope/realization-solvers";

export type DatasetBackedRestrictedMatcherOptions = {
  dataset: IndexedDataset;
  customMatcher?: SmashBoxRestrictedTargetMatcher;
};

export function createDatasetBackedRestrictedTargetMatcher(
  options: DatasetBackedRestrictedMatcherOptions
): SmashBoxRestrictedTargetMatcher {
  return (context): SmashBoxRestrictedMatchResult => {
    switch (context.target.kind) {
      case "raw":
        return rawCoordsEqual(context.rawCoord, context.target.rawCoord)
          ? {
              matched: true,
              matchKind: "exact_raw",
              notes: []
            }
          : {
              matched: false,
              matchKind: "custom_miss",
              notes: []
            };
      case "output_id": {
        const outputId = options.dataset.getOutputIdForRawCoord(context.rawCoord);

        if (outputId === undefined) {
          return {
            matched: false,
            matchKind: "lookup_unavailable",
            notes: [
              `No dataset output_id lookup is available for raw coordinate (${context.rawCoord.raw_x}, ${context.rawCoord.raw_y}).`
            ]
          };
        }

        return {
          matched: outputId === context.target.outputId,
          matchKind:
            outputId === context.target.outputId ? "same_output_id" : "custom_miss",
          outputId,
          notes: []
        };
      }
      case "custom":
        return options.customMatcher === undefined
          ? {
              matched: false,
              matchKind: "unsupported_target",
              notes: [
                `No custom matcher is configured for target ${context.target.matcherId}.`
              ]
            }
          : options.customMatcher(context);
    }
  };
}

export function realizeSmashBoxRestrictedFieldsWithDatasetMatcher(args: {
  problem: SmashBoxRestrictedRealizationProblem;
  dataset: IndexedDataset;
  customMatcher?: SmashBoxRestrictedTargetMatcher;
}): SmashBoxRestrictedRealizationResult {
  return realizeSmashBoxRestrictedFields({
    ...args.problem,
    targetMatcher: createDatasetBackedRestrictedTargetMatcher({
      dataset: args.dataset,
      ...(args.customMatcher === undefined
        ? {}
        : { customMatcher: args.customMatcher })
    })
  });
}

export function realizeSmashBoxRolePlanRestrictedBridgeWithDatasetMatcher(args: {
  problem: SmashBoxRolePlanRestrictedBridgeProblem;
  dataset: IndexedDataset;
  customMatcher?: SmashBoxRestrictedTargetMatcher;
}): SmashBoxRolePlanRestrictedBridgeResult {
  return realizeSmashBoxRolePlanRestrictedBridge({
    ...args.problem,
    targetMatcher: createDatasetBackedRestrictedTargetMatcher({
      dataset: args.dataset,
      ...(args.customMatcher === undefined
        ? {}
        : { customMatcher: args.customMatcher })
    })
  });
}

function rawCoordsEqual(left: RawCoord, right: RawCoord): boolean {
  return left.raw_x === right.raw_x && left.raw_y === right.raw_y;
}
