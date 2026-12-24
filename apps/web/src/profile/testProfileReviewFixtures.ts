import type { IndexedDataset } from "@senscope/dataset";
import type { DirectionKey, Profile, RawCoord } from "@senscope/domain";
import {
  buildProfileViewModel,
  createDefaultProfile,
  upsertProfileAssignment,
  type ProfileViewModel
} from ".";
import {
  createCommittedSemanticIndexedDataset,
  createIndexedDataset
} from "../test/datasetFixtures";
import { buildProfileDiagnostics } from "./profileDiagnostics";
import { buildProfileReviewViewModel, type ProfileReviewViewModel } from "./profileReview";

const unresolvedRawCoord: RawCoord = Object.freeze({
  raw_x: -1,
  raw_y: 999
});

export type ProfileReviewFixturePair = {
  dataset: IndexedDataset;
  profile: Profile;
  review: ProfileReviewViewModel;
  viewModel: ProfileViewModel;
};

export function loadDefaultProfileTestDatasetFixture(): IndexedDataset {
  return createIndexedDataset();
}

export function loadCommittedSemanticDatasetFixture(): IndexedDataset {
  return createCommittedSemanticIndexedDataset();
}

export function createDefaultProfileWithKnownAssignment(args: {
  dataset: IndexedDataset;
  directionKey?: DirectionKey;
}): Profile {
  const directionKey = args.directionKey ?? 5;
  const knownRawCoord = getFirstKnownRawCoord(args.dataset);

  return upsertProfileAssignment(createDefaultProfile(args.dataset.datasetId), {
    directionKey,
    rawCoord: knownRawCoord
  });
}

export function createDefaultProfileWithKnownAndUnresolvedAssignments(
  dataset: IndexedDataset
): Profile {
  const profile = createDefaultProfileWithKnownAssignment({
    dataset,
    directionKey: 5
  });

  profile.modifiers[0]!.outputs_by_direction["6"] = unresolvedRawCoord;
  return profile;
}

export function createProfileReviewViewModelFixture(args: {
  dataset: IndexedDataset;
  profile: Profile;
}): ProfileReviewViewModel {
  return buildProfileReviewViewModel({
    dataset: args.dataset,
    profile: args.profile,
    diagnostics: buildProfileDiagnostics(args.profile, args.dataset)
  });
}

export function createProfileReviewFixturePair(args?: {
  dataset?: IndexedDataset;
  includeKnownAssignment?: boolean;
  includeUnresolvedAssignment?: boolean;
}): ProfileReviewFixturePair {
  const dataset = args?.dataset ?? loadDefaultProfileTestDatasetFixture();
  const includeKnownAssignment = args?.includeKnownAssignment ?? true;
  const includeUnresolvedAssignment = args?.includeUnresolvedAssignment ?? true;
  let profile = createDefaultProfile(dataset.datasetId);

  if (includeKnownAssignment) {
    profile = createDefaultProfileWithKnownAssignment({
      dataset,
      directionKey: 5
    });
  }

  if (includeUnresolvedAssignment) {
    profile.modifiers[0]!.outputs_by_direction["6"] = unresolvedRawCoord;
  }

  const review = createProfileReviewViewModelFixture({
    dataset,
    profile
  });

  return {
    dataset,
    profile,
    review,
    viewModel: buildProfileViewModel(profile, dataset)
  };
}

function getFirstKnownRawCoord(dataset: IndexedDataset): RawCoord {
  const knownOutputId = dataset.effectiveOutputs[0]?.output_id;
  if (knownOutputId === undefined) {
    throw new Error("expected output_id fixture");
  }

  const rawCoord = dataset.getRawSourcesForOutput(knownOutputId)[0];
  if (rawCoord === undefined) {
    throw new Error("expected raw coordinate fixture");
  }

  return rawCoord;
}
