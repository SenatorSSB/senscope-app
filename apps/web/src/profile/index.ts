import type { IndexedDataset } from "@senscope/dataset";
import {
  directionKeySchema,
  directionOutputKeySchema,
  directionOutputKeys,
  profileSchema,
  scalarMetricIds,
  type DirectionKey,
  type DirectionOutputKey,
  type ModifierDirectionalMap,
  type Profile,
  type RawCoord
} from "@senscope/domain";
import { ZodError } from "zod";

export const defaultProfileFormatVersion = 1;
export const defaultProfileControllerFamily = "rectangle";
export const defaultModifierId = "modifier-1";
export const defaultModifierLabel = "Modifier 1";

export function nextModifierLabel(labels: readonly string[]): string {
  let next = 1;
  for (const label of labels) {
    const match = /^(?:Mod|Modifier )([1-9]\d*)$/i.exec(label);
    if (!match) continue;
    const number = Number(match[1]);
    if (Number.isSafeInteger(number) && number < Number.MAX_SAFE_INTEGER) next = Math.max(next, number + 1);
  }
  return `Mod${next}`;
}

export type ProfileAssignmentInput = {
  modifierId?: string;
  modifierLabel?: string;
  directionKey: DirectionKey;
  rawCoord: RawCoord;
};

export type ProfileImportResult =
  | {
      status: "success";
      profile: Profile;
    }
  | {
      status: "error";
      message: string;
    };

export type ProfileCompatibility =
  | {
      status: "compatible";
      message: string;
    }
  | {
      status: "dataset_mismatch";
      message: string;
    };

export type ProfileAssignmentViewModel = {
  id: string;
  modifierLabel: string;
  directionKey: DirectionOutputKey;
  rawCoord: RawCoord;
  outputId: string;
  effectiveXY: string;
  angle: string;
  radius: string;
  note?: string | undefined;
};

export type ProfileEditorScalarMetricViewModel = {
  metricId: string;
  label: string;
  value: string;
};

export type ModifierDirectionCellViewModel = {
  id: string;
  directionKey: DirectionKey;
  directionOutputKey: DirectionOutputKey;
  label: string;
  shortLabel: string;
  assigned: boolean;
  rawCoord: RawCoord | undefined;
  rawCoordLabel: string;
  outputId: string;
  effectiveXY: string;
  angle: string;
  radius: string;
  scalarMetrics: readonly ProfileEditorScalarMetricViewModel[];
  summary: string;
  note?: string | undefined;
};

export type ModifierEditorViewModel = {
  modifierId: string;
  modifierLabel: string;
  compatibility: ProfileCompatibility;
  cells: readonly ModifierDirectionCellViewModel[];
};

export type ProfileModifierListItemViewModel = {
  modifierId: string;
  label: string;
  active: boolean;
  assignmentCount: number;
  assignmentSummary: string;
  detail: string;
};

export type ProfileModifierListViewModel = {
  activeModifierId: string;
  compatibility: ProfileCompatibility;
  modifiers: readonly ProfileModifierListItemViewModel[];
};

export type ProfileModifierSummaryViewModel = {
  modifierId: string;
  label: string;
  assignmentCount: number;
  assignmentSummary: string;
  assignments: readonly ProfileAssignmentViewModel[];
};

export type DirectionPairViewModel = {
  sourceDirectionKey: DirectionKey;
  pairedDirectionKey: DirectionKey | undefined;
  pairedLabel: string;
  sourceAssigned: boolean;
  pairedAssigned: boolean;
  copyAvailable: boolean;
  swapAvailable: boolean;
  mirrorAvailable: boolean;
  copyUnavailableReason: string | undefined;
  swapUnavailableReason: string | undefined;
  mirrorUnavailableReason: string | undefined;
  mirrorPreviewRawCoord: RawCoord | undefined;
};

export type ManualAssignmentValidationResult =
  | {
      status: "success";
      rawCoord: RawCoord;
    }
  | {
      status: "error";
      message: string;
    };

export type ProfileViewModel = {
  profileId: string;
  profileFormatVersion: string;
  controllerFamily: string;
  datasetId: string;
  compatibility: ProfileCompatibility;
  assignmentCount: number;
  modifiers: readonly ProfileModifierSummaryViewModel[];
  assignments: readonly ProfileAssignmentViewModel[];
};

export type ProfileModifierActionResult =
  | {
      status: "success";
      profile: Profile;
      activeModifierId: string;
      message: string;
    }
  | {
      status: "unavailable";
      message: string;
    };

export type ProfileDirectionActionResult =
  | {
      status: "success";
      profile: Profile;
      destinationDirectionKey: DirectionKey;
      rawCoord?: RawCoord | undefined;
      message: string;
    }
  | {
      status: "unavailable";
      message: string;
    };

export function createDefaultProfile(datasetId: string): Profile {
  return {
    profile_id: `senscope-profile-${datasetId}`,
    profile_format_version: defaultProfileFormatVersion,
    controller_family: defaultProfileControllerFamily,
    dataset_id: datasetId,
    modifiers: [
      {
        modifier_id: defaultModifierId,
        label: defaultModifierLabel,
        outputs_by_direction: {},
        symmetry_mode: "NONE"
      }
    ],
    notes: ["Neutral Senscope profile."]
  };
}

export function ensureProfileHasModifier(profile: Profile): Profile {
  if (profile.modifiers.length > 0) {
    return profileSchema.parse(profile);
  }

  return profileSchema.parse({
    ...profile,
    modifiers: [
      {
        modifier_id: defaultModifierId,
        label: defaultModifierLabel,
        outputs_by_direction: {},
        symmetry_mode: "NONE"
      }
    ]
  });
}

export function ensureActiveModifierId(
  profile: Profile,
  activeModifierId: string
): string {
  if (
    profile.modifiers.some((modifier) => modifier.modifier_id === activeModifierId)
  ) {
    return activeModifierId;
  }

  return profile.modifiers[0]?.modifier_id ?? defaultModifierId;
}

export function getNextModifierId(profile: Profile, reservedIds: Iterable<string> = []): string {
  const existingIds = new Set([...reservedIds, ...profile.modifiers.map(modifier => modifier.modifier_id)]);
  let index = 1;

  while (existingIds.has(`modifier-${index}`)) {
    index += 1;
  }

  return `modifier-${index}`;
}

export function createProfileModifier(
  profile: Profile,
  options: {
    label?: string;
    reservedIds?: Iterable<string>;
  } = {}
): ProfileModifierActionResult {
  const modifierId = getNextModifierId(profile, options.reservedIds);
  const label = getUniqueModifierLabel(
    profile,
    normalizeModifierLabel(options.label) ?? defaultLabelForModifierId(modifierId)
  );
  const nextProfile = profileSchema.parse({
    ...profile,
    modifiers: [
      ...profile.modifiers,
      {
        modifier_id: modifierId,
        label,
        outputs_by_direction: {},
        symmetry_mode: "NONE"
      }
    ]
  });

  return {
    status: "success",
    profile: nextProfile,
    activeModifierId: modifierId,
    message: `Created ${label}.`
  };
}

export function renameProfileModifier(
  profile: Profile,
  modifierId: string,
  label: string
): ProfileModifierActionResult {
  const nextLabel = normalizeModifierLabel(label);
  const modifier = profile.modifiers.find(
    (candidate) => candidate.modifier_id === modifierId
  );

  if (modifier === undefined) {
    return {
      status: "unavailable",
      message: "Modifier is no longer available."
    };
  }

  if (nextLabel === undefined) {
    return {
      status: "unavailable",
      message: "Modifier name cannot be empty."
    };
  }

  return {
    status: "success",
    profile: replaceProfileModifier(profile, {
      ...modifier,
      label: nextLabel
    }),
    activeModifierId: modifierId,
    message: `Renamed ${modifier.label} to ${nextLabel}.`
  };
}

export function duplicateProfileModifier(
  profile: Profile,
  sourceModifierId: string,
  options: {
    label?: string;
    reservedIds?: Iterable<string>;
  } = {}
): ProfileModifierActionResult {
  const sourceModifier = profile.modifiers.find(
    (modifier) => modifier.modifier_id === sourceModifierId
  );

  if (sourceModifier === undefined) {
    return {
      status: "unavailable",
      message: "Modifier is no longer available."
    };
  }

  const modifierId = getNextModifierId(profile, options.reservedIds);
  const label = getUniqueModifierLabel(
    profile,
    normalizeModifierLabel(options.label) ?? `${sourceModifier.label} copy`
  );
  const duplicate: ModifierDirectionalMap = {
    modifier_id: modifierId,
    label,
    outputs_by_direction: {
      ...sourceModifier.outputs_by_direction
    },
    symmetry_mode: sourceModifier.symmetry_mode,
    ...(sourceModifier.notes === undefined
      ? {}
      : {
          notes: [...sourceModifier.notes]
        })
  };

  const nextProfile = profileSchema.parse({
    ...profile,
    modifiers: [...profile.modifiers, duplicate]
  });

  return {
    status: "success",
    profile: nextProfile,
    activeModifierId: modifierId,
    message: `Duplicated ${sourceModifier.label} as ${label}.`
  };
}

export function deleteProfileModifier(
  profile: Profile,
  modifierId: string,
  allowEmpty = false
): ProfileModifierActionResult {
  const deleteIndex = profile.modifiers.findIndex(
    (modifier) => modifier.modifier_id === modifierId
  );

  if (deleteIndex < 0) {
    return {
      status: "unavailable",
      message: "Modifier is no longer available."
    };
  }

  if (!allowEmpty && profile.modifiers.length <= 1) {
    return {
      status: "unavailable",
      message: "The last modifier cannot be deleted."
    };
  }

  const removedModifier = profile.modifiers[deleteIndex]!;
  const nextModifiers = profile.modifiers.filter(
    (modifier) => modifier.modifier_id !== modifierId
  );
  const replacementModifier =
    nextModifiers[Math.min(deleteIndex, nextModifiers.length - 1)] ??
    nextModifiers[0];

  return {
    status: "success",
    profile: profileSchema.parse({
      ...profile,
      modifiers: nextModifiers
    }),
    activeModifierId: replacementModifier?.modifier_id ?? defaultModifierId,
    message: `Deleted ${removedModifier.label}.`
  };
}

export function upsertProfileAssignment(
  profile: Profile,
  assignment: ProfileAssignmentInput
): Profile {
  const modifierId = assignment.modifierId ?? defaultModifierId;
  const modifierLabel = assignment.modifierLabel ?? defaultModifierLabel;
  const directionKey = toDirectionOutputKey(assignment.directionKey);
  const existingModifier = profile.modifiers.find(
    (modifier) => modifier.modifier_id === modifierId
  );
  const nextModifier =
    existingModifier === undefined
      ? {
          modifier_id: modifierId,
          label: modifierLabel,
          outputs_by_direction: {},
          symmetry_mode: "NONE" as const
        }
      : {
          ...existingModifier,
          outputs_by_direction: {
            ...existingModifier.outputs_by_direction
          }
        };

  nextModifier.outputs_by_direction[directionKey] = {
    ...assignment.rawCoord
  };

  const nextModifiers =
    existingModifier === undefined
      ? [...profile.modifiers, nextModifier]
      : profile.modifiers.map((modifier) =>
          modifier.modifier_id === modifierId ? nextModifier : modifier
        );

  return profileSchema.parse({
    ...profile,
    modifiers: nextModifiers
  });
}

export function replaceProfileAssignment(
  profile: Profile,
  assignment: ProfileAssignmentInput
): Profile {
  return upsertProfileAssignment(profile, assignment);
}

export function clearProfileAssignment(
  profile: Profile,
  {
    directionKey,
    modifierId = defaultModifierId
  }: {
    directionKey: DirectionKey;
    modifierId?: string;
  }
): Profile {
  const directionOutputKey = toDirectionOutputKey(directionKey);

  return profileSchema.parse({
    ...profile,
    modifiers: profile.modifiers.map((modifier) => {
      if (modifier.modifier_id !== modifierId) {
        return modifier;
      }

      const outputsByDirection = {
        ...modifier.outputs_by_direction
      };
      delete outputsByDirection[directionOutputKey];

      return {
        ...modifier,
        outputs_by_direction: outputsByDirection
      };
    })
  });
}

export function removeProfileAssignment(
  profile: Profile,
  args: {
    directionKey: DirectionKey;
    modifierId?: string;
  }
): Profile {
  return clearProfileAssignment(profile, args);
}

export function clearProfileModifierAssignments(
  profile: Profile,
  modifierId = defaultModifierId
): Profile {
  return profileSchema.parse({
    ...profile,
    modifiers: profile.modifiers.map((modifier) => {
      if (modifier.modifier_id !== modifierId) {
        return modifier;
      }

      return {
        ...modifier,
        outputs_by_direction: {}
      };
    })
  });
}

export function copyProfileAssignmentToPairedDirection(
  profile: Profile,
  directionKey: DirectionKey,
  modifierId = defaultModifierId
): ProfileDirectionActionResult {
  const pair = getHorizontalMirrorPair(directionKey);

  if (pair === undefined) {
    return {
      status: "unavailable",
      message: "Neutral has no mirrored pair."
    };
  }

  const modifier = getEditableModifier(profile, modifierId);
  const sourceRawCoord = getModifierDirectionRawCoord(modifier, directionKey);

  if (sourceRawCoord === undefined) {
    return {
      status: "unavailable",
      message: `${directionLabels[directionKey]} is unassigned.`
    };
  }

  return {
    status: "success",
    profile: upsertProfileAssignment(profile, {
      directionKey: pair,
      rawCoord: sourceRawCoord,
      modifierId,
      modifierLabel: modifier.label
    }),
    destinationDirectionKey: pair,
    rawCoord: sourceRawCoord,
    message: `Copied ${modifier.label} / ${formatDirectionForMessage(
      directionKey
    )} to ${formatDirectionForMessage(pair)}.`
  };
}

export function swapPairedProfileAssignments(
  profile: Profile,
  directionKey: DirectionKey,
  modifierId = defaultModifierId
): ProfileDirectionActionResult {
  const pair = getHorizontalMirrorPair(directionKey);

  if (pair === undefined) {
    return {
      status: "unavailable",
      message: "Neutral has no mirrored pair."
    };
  }

  const modifier = getEditableModifier(profile, modifierId);
  const sourceKey = toDirectionOutputKey(directionKey);
  const pairKey = toDirectionOutputKey(pair);
  const sourceRawCoord = modifier.outputs_by_direction[sourceKey];
  const pairRawCoord = modifier.outputs_by_direction[pairKey];

  if (sourceRawCoord === undefined && pairRawCoord === undefined) {
    return {
      status: "unavailable",
      message: "Both paired directions are unassigned."
    };
  }

  const nextOutputs = {
    ...modifier.outputs_by_direction
  };

  if (pairRawCoord === undefined) {
    delete nextOutputs[sourceKey];
  } else {
    nextOutputs[sourceKey] = pairRawCoord;
  }

  if (sourceRawCoord === undefined) {
    delete nextOutputs[pairKey];
  } else {
    nextOutputs[pairKey] = sourceRawCoord;
  }

  return {
    status: "success",
    profile: replaceProfileModifier(profile, {
      ...modifier,
      outputs_by_direction: nextOutputs
    }),
    destinationDirectionKey: directionKey,
    message: `Swapped ${modifier.label} / ${formatDirectionForMessage(
      directionKey
    )} and ${formatDirectionForMessage(pair)}.`
  };
}

export function mirrorProfileAssignmentToPairedDirection(
  profile: Profile,
  dataset: IndexedDataset,
  directionKey: DirectionKey,
  modifierId = defaultModifierId
): ProfileDirectionActionResult {
  const mirrorResult = resolveMirroredRawCoord({
    dataset,
    directionKey,
    modifierId,
    profile
  });

  if (mirrorResult.status === "unavailable") {
    return mirrorResult;
  }

  const modifier = getEditableModifier(profile, modifierId);

  return {
    status: "success",
    profile: upsertProfileAssignment(profile, {
      directionKey: mirrorResult.pairedDirectionKey,
      rawCoord: mirrorResult.rawCoord,
      modifierId,
      modifierLabel: modifier.label
    }),
    destinationDirectionKey: mirrorResult.pairedDirectionKey,
    rawCoord: mirrorResult.rawCoord,
    message: `Mirrored ${modifier.label} / ${formatDirectionForMessage(
      directionKey
    )} to ${formatDirectionForMessage(
      mirrorResult.pairedDirectionKey
    )} as ${formatRawCoord(mirrorResult.rawCoord)}.`
  };
}

export function buildDirectionPairViewModel({
  dataset,
  directionKey,
  modifierId = defaultModifierId,
  profile
}: {
  dataset: IndexedDataset;
  directionKey: DirectionKey;
  modifierId?: string;
  profile: Profile;
}): DirectionPairViewModel {
  const pair = getHorizontalMirrorPair(directionKey);
  const modifier = getEditableModifier(profile, modifierId);
  const sourceAssigned =
    getModifierDirectionRawCoord(modifier, directionKey) !== undefined;
  const pairedAssigned =
    pair === undefined
      ? false
      : getModifierDirectionRawCoord(modifier, pair) !== undefined;
  const mirrorResult = resolveMirroredRawCoord({
    dataset,
    directionKey,
    modifierId,
    profile
  });
  const hasAnyPairAssignment = sourceAssigned || pairedAssigned;

  return {
    sourceDirectionKey: directionKey,
    pairedDirectionKey: pair,
    pairedLabel:
      pair === undefined
        ? "Neutral has no mirrored direction."
        : `${pair} - ${directionLabels[pair]}`,
    sourceAssigned,
    pairedAssigned,
    copyAvailable: pair !== undefined && sourceAssigned,
    swapAvailable: pair !== undefined && hasAnyPairAssignment,
    mirrorAvailable: mirrorResult.status === "success",
    copyUnavailableReason:
      pair === undefined
        ? "Neutral has no mirrored pair."
        : sourceAssigned
          ? undefined
          : `${directionLabels[directionKey]} is unassigned.`,
    swapUnavailableReason:
      pair === undefined
        ? "Neutral has no mirrored pair."
        : hasAnyPairAssignment
          ? undefined
          : "Both paired directions are unassigned.",
    mirrorUnavailableReason:
      mirrorResult.status === "success" ? undefined : mirrorResult.message,
    mirrorPreviewRawCoord:
      mirrorResult.status === "success" ? mirrorResult.rawCoord : undefined
  };
}

export function getHorizontalMirrorPair(
  directionKey: DirectionKey
): DirectionKey | undefined {
  return horizontalMirrorPairs[directionKey];
}

export function parseManualRawAssignment({
  rawX,
  rawY
}: {
  rawX: string;
  rawY: string;
}): ManualAssignmentValidationResult {
  const parsedRawX = parseRawByte(rawX, "Raw X");
  const parsedRawY = parseRawByte(rawY, "Raw Y");

  if (parsedRawX.status === "error" || parsedRawY.status === "error") {
    const errors = [parsedRawX, parsedRawY].flatMap((result) =>
      result.status === "error" ? [result.message] : []
    );

    return {
      status: "error",
      message: errors.join(" ")
    };
  }

  return {
    status: "success",
    rawCoord: {
      raw_x: parsedRawX.value,
      raw_y: parsedRawY.value
    }
  };
}

export function exportProfileJson(profile: Profile): string {
  return `${JSON.stringify(profileSchema.parse(profile), null, 2)}\n`;
}

export function importProfileJson(jsonText: string): ProfileImportResult {
  try {
    const parsedJson = JSON.parse(jsonText);
    const likelyWrongPayloadMessage = detectLikelyWrongProfileImportPayload(parsedJson);

    if (likelyWrongPayloadMessage !== undefined) {
      return {
        status: "error",
        message: likelyWrongPayloadMessage
      };
    }

    const parsedProfile = profileSchema.safeParse(parsedJson);

    if (!parsedProfile.success) {
      return {
        status: "error",
        message: buildProfileImportErrorMessage(parsedProfile.error)
      };
    }

    return {
      status: "success",
      profile: parsedProfile.data
    };
  } catch (error) {
    return {
      status: "error",
      message: buildProfileImportErrorMessage(error)
    };
  }
}

function detectLikelyWrongProfileImportPayload(
  parsedJson: unknown
): string | undefined {
  if (
    typeof parsedJson !== "object" ||
    parsedJson === null ||
    Array.isArray(parsedJson)
  ) {
    return undefined;
  }

  if ("version" in parsedJson && "profile" in parsedJson) {
    return (
      "Profile import failed: expected app-owned neutral Profile JSON, not restored app-local workspace state. " +
      "Use Copy neutral Profile JSON or Download neutral Profile JSON from Export actions."
    );
  }

  return undefined;
}

function buildProfileImportErrorMessage(error: unknown): string {
  if (error instanceof ZodError) {
    const details = error.issues
      .map((issue) => {
        if (issue.path.length === 0) {
          return issue.message;
        }

        return `${issue.path.map(String).join(".")}: ${issue.message}`;
      })
      .join("; ");

    return details.length > 0
      ? `Profile import failed: ${details}`
      : "Profile import failed.";
  }

  return error instanceof Error
    ? `Profile import failed: ${error.message}`
    : "Profile import failed.";
}

export function getProfileCompatibility(
  profile: Profile,
  dataset: Pick<IndexedDataset, "datasetId">
): ProfileCompatibility {
  if (profile.dataset_id !== dataset.datasetId) {
    return {
      status: "dataset_mismatch",
      message: `Profile dataset ${profile.dataset_id} does not match loaded dataset ${dataset.datasetId}.`
    };
  }

  return {
    status: "compatible",
    message: "Profile matches the loaded dataset."
  };
}

export function buildProfileViewModel(
  profile: Profile,
  dataset: IndexedDataset
): ProfileViewModel {
  const compatibility = getProfileCompatibility(profile, dataset);
  const modifiers = profile.modifiers.map((modifier) => {
    const assignments = directionOutputKeys.flatMap(
      (directionKey): ProfileAssignmentViewModel[] => {
        const rawCoord = modifier.outputs_by_direction[directionKey];

        if (rawCoord === undefined) {
          return [];
        }

        return [
          buildAssignmentViewModel({
            compatibility,
            dataset,
            directionKey,
            modifierLabel: modifier.label,
            modifierId: modifier.modifier_id,
            rawCoord
          })
        ];
      }
    );

    return {
      modifierId: modifier.modifier_id,
      label: modifier.label,
      assignmentCount: assignments.length,
      assignmentSummary: formatAssignmentCount(assignments.length),
      assignments
    };
  });
  const assignments = modifiers.flatMap((modifier) => modifier.assignments);

  return {
    profileId: profile.profile_id,
    profileFormatVersion: String(profile.profile_format_version),
    controllerFamily: profile.controller_family,
    datasetId: profile.dataset_id,
    compatibility,
    assignmentCount: assignments.length,
    modifiers,
    assignments
  };
}

export function buildModifierListViewModel(
  profile: Profile,
  dataset: IndexedDataset,
  activeModifierId: string
): ProfileModifierListViewModel {
  const normalizedActiveModifierId = ensureActiveModifierId(
    profile,
    activeModifierId
  );
  const compatibility = getProfileCompatibility(profile, dataset);

  return {
    activeModifierId: normalizedActiveModifierId,
    compatibility,
    modifiers: profile.modifiers.map((modifier) => {
      const assignmentCount = countModifierAssignments(modifier);

      return {
        modifierId: modifier.modifier_id,
        label: modifier.label,
        active: modifier.modifier_id === normalizedActiveModifierId,
        assignmentCount,
        assignmentSummary: formatAssignmentCount(assignmentCount),
        detail: modifier.modifier_id
      };
    })
  };
}

export function buildModifierEditorViewModel(
  profile: Profile,
  dataset: IndexedDataset,
  modifierId = defaultModifierId
): ModifierEditorViewModel {
  const compatibility = getProfileCompatibility(profile, dataset);
  const modifier = getEditableModifier(profile, modifierId);

  return {
    modifierId: modifier.modifier_id,
    modifierLabel: modifier.label,
    compatibility,
    cells: directionOutputKeys.map((directionOutputKey) =>
      buildModifierDirectionCellViewModel({
        compatibility,
        dataset,
        directionOutputKey,
        modifier
      })
    )
  };
}

export function profileDownloadFilename(profile: Profile): string {
  return `${profile.profile_id.replace(/[^a-zA-Z0-9._-]+/g, "-")}.json`;
}

export function getEditableModifier(
  profile: Profile,
  modifierId: string
): ModifierDirectionalMap {
  return (
    profile.modifiers.find((modifier) => modifier.modifier_id === modifierId) ??
    profile.modifiers[0] ?? {
      modifier_id: defaultModifierId,
      label: defaultModifierLabel,
      outputs_by_direction: {},
      symmetry_mode: "NONE"
    }
  );
}

export function getModifierRawCoord(
  profile: Profile,
  modifierId: string,
  directionKey: DirectionKey
): RawCoord | undefined {
  const modifier = getEditableModifier(profile, modifierId);

  return getModifierDirectionRawCoord(modifier, directionKey);
}

export function hasProfileAssignment(
  profile: Profile,
  modifierId: string,
  directionKey: DirectionKey
): boolean {
  return getModifierRawCoord(profile, modifierId, directionKey) !== undefined;
}

export function countModifierAssignments(
  modifier: ModifierDirectionalMap
): number {
  return Object.values(modifier.outputs_by_direction).filter(
    (rawCoord) => rawCoord !== undefined
  ).length;
}

function replaceProfileModifier(
  profile: Profile,
  modifier: ModifierDirectionalMap
): Profile {
  const modifierExists = profile.modifiers.some(
    (candidate) => candidate.modifier_id === modifier.modifier_id
  );

  return profileSchema.parse({
    ...profile,
    modifiers: modifierExists
      ? profile.modifiers.map((candidate) =>
          candidate.modifier_id === modifier.modifier_id ? modifier : candidate
        )
      : [...profile.modifiers, modifier]
  });
}

function resolveMirroredRawCoord({
  dataset,
  directionKey,
  modifierId,
  profile
}: {
  dataset: IndexedDataset;
  directionKey: DirectionKey;
  modifierId: string;
  profile: Profile;
}):
  | {
      status: "success";
      pairedDirectionKey: DirectionKey;
      rawCoord: RawCoord;
    }
  | {
      status: "unavailable";
      message: string;
    } {
  const pair = getHorizontalMirrorPair(directionKey);

  if (pair === undefined) {
    return {
      status: "unavailable",
      message: "Neutral has no mirrored pair."
    };
  }

  if (profile.dataset_id !== dataset.datasetId) {
    return {
      status: "unavailable",
      message: "Load a matching dataset before mirroring."
    };
  }

  const modifier = getEditableModifier(profile, modifierId);
  const sourceRawCoord = getModifierDirectionRawCoord(modifier, directionKey);

  if (sourceRawCoord === undefined) {
    return {
      status: "unavailable",
      message: `${directionLabels[directionKey]} is unassigned.`
    };
  }

  const sourceOutputId = dataset.getOutputIdForRawCoord(sourceRawCoord);
  const sourceOutput =
    sourceOutputId === undefined ? undefined : dataset.getEffectiveOutput(sourceOutputId);

  if (sourceOutput === undefined) {
    return {
      status: "unavailable",
      message: "Source assignment is missing dataset-derived effective values."
    };
  }

  const targetEffectiveX = normalizeZero(-sourceOutput.effective_x);
  const targetEffectiveY = normalizeZero(sourceOutput.effective_y);
  const mirroredRawCoords = dataset.effectiveOutputs
    .filter(
      (output) =>
        normalizeZero(output.effective_x) === targetEffectiveX &&
        normalizeZero(output.effective_y) === targetEffectiveY
    )
    .flatMap((output) => dataset.getRawSourcesForOutput(output.output_id))
    .slice()
    .sort(compareRawCoords);

  if (mirroredRawCoords[0] === undefined) {
    return {
      status: "unavailable",
      message: `No exact dataset mirror for effective (${formatNumber(
        targetEffectiveX
      )}, ${formatNumber(targetEffectiveY)}).`
    };
  }

  return {
    status: "success",
    pairedDirectionKey: pair,
    rawCoord: mirroredRawCoords[0]
  };
}

function getModifierDirectionRawCoord(
  modifier: ModifierDirectionalMap,
  directionKey: DirectionKey
): RawCoord | undefined {
  return modifier.outputs_by_direction[toDirectionOutputKey(directionKey)];
}

const horizontalMirrorPairs: Partial<Record<DirectionKey, DirectionKey>> = {
  1: 3,
  3: 1,
  4: 6,
  6: 4,
  7: 9,
  9: 7
};

function compareRawCoords(left: RawCoord, right: RawCoord): number {
  return left.raw_x - right.raw_x || left.raw_y - right.raw_y;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function formatDirectionForMessage(directionKey: DirectionKey): string {
  return `${directionKey} - ${directionLabels[directionKey]}`;
}

function defaultLabelForModifierId(modifierId: string): string {
  const match = /^modifier-(\d+)$/.exec(modifierId);

  return match === null ? defaultModifierLabel : `Modifier ${match[1]}`;
}

function normalizeModifierLabel(label: string | undefined): string | undefined {
  const trimmed = label?.trim();

  return trimmed === undefined || trimmed.length === 0 ? undefined : trimmed;
}

function getUniqueModifierLabel(profile: Profile, baseLabel: string): string {
  const existingLabels = new Set(
    profile.modifiers.map((modifier) => modifier.label)
  );

  if (!existingLabels.has(baseLabel)) {
    return baseLabel;
  }

  let suffix = 2;
  while (existingLabels.has(`${baseLabel} ${suffix}`)) {
    suffix += 1;
  }

  return `${baseLabel} ${suffix}`;
}

function formatAssignmentCount(count: number): string {
  return `${count}/9 assigned`;
}

function buildModifierDirectionCellViewModel({
  compatibility,
  dataset,
  directionOutputKey,
  modifier
}: {
  compatibility: ProfileCompatibility;
  dataset: IndexedDataset;
  directionOutputKey: DirectionOutputKey;
  modifier: ModifierDirectionalMap;
}): ModifierDirectionCellViewModel {
  const rawCoord = modifier.outputs_by_direction[directionOutputKey];
  const directionKey = directionKeySchema.parse(Number(directionOutputKey));
  const baseCell = {
    id: `${modifier.modifier_id}:${directionOutputKey}`,
    directionKey,
    directionOutputKey,
    label: directionLabels[directionKey],
    shortLabel: directionOutputKey,
    assigned: rawCoord !== undefined,
    rawCoord,
    rawCoordLabel: rawCoord === undefined ? "Unassigned" : formatRawCoord(rawCoord)
  };

  if (rawCoord === undefined) {
    return {
      ...baseCell,
      outputId: "Unassigned",
      effectiveXY: "Unassigned",
      angle: "Unassigned",
      radius: "Unassigned",
      scalarMetrics: buildEmptyEditorScalarMetrics(),
      summary: "Unassigned"
    };
  }

  if (compatibility.status !== "compatible") {
    return {
      ...baseCell,
      outputId: "Unavailable",
      effectiveXY: "Unavailable",
      angle: "Unavailable",
      radius: "Unavailable",
      scalarMetrics: buildEmptyEditorScalarMetrics("Unavailable"),
      summary: formatRawCoord(rawCoord),
      note: "Dataset-derived values are hidden until a matching dataset is loaded."
    };
  }

  const outputId = dataset.getOutputIdForRawCoord(rawCoord);
  const effectiveOutput =
    outputId === undefined ? undefined : dataset.getEffectiveOutput(outputId);
  const effectiveXY =
    effectiveOutput === undefined
      ? "Missing"
      : `(${formatNumber(effectiveOutput.effective_x)}, ${formatNumber(
          effectiveOutput.effective_y
        )})`;

  return {
    ...baseCell,
    outputId: outputId ?? "Missing",
    effectiveXY,
    angle: formatNullableNumber(effectiveOutput?.angle_value),
    radius: formatNullableNumber(effectiveOutput?.radius_value),
    scalarMetrics: scalarMetricIds.map((metricId) => ({
      metricId,
      label: formatId(metricId),
      value: formatNullableNumber(
        outputId === undefined ? undefined : dataset.getScalarMetric(outputId, metricId)?.value
      )
    })),
    summary: effectiveOutput === undefined ? formatRawCoord(rawCoord) : effectiveXY,
    note:
      outputId === undefined || effectiveOutput === undefined
        ? "Saved raw coordinate could not be resolved in the loaded dataset."
        : undefined
  };
}

function buildAssignmentViewModel({
  compatibility,
  dataset,
  directionKey,
  modifierId,
  modifierLabel,
  rawCoord
}: {
  compatibility: ProfileCompatibility;
  dataset: IndexedDataset;
  directionKey: DirectionOutputKey;
  modifierId: string;
  modifierLabel: string;
  rawCoord: RawCoord;
}): ProfileAssignmentViewModel {
  if (compatibility.status !== "compatible") {
    return {
      id: `${modifierId}:${directionKey}`,
      modifierLabel,
      directionKey,
      rawCoord,
      outputId: "Unavailable",
      effectiveXY: "Unavailable",
      angle: "Unavailable",
      radius: "Unavailable",
      note: "Dataset-derived values are hidden until a matching dataset is loaded."
    };
  }

  const outputId = dataset.getOutputIdForRawCoord(rawCoord);
  const effectiveOutput =
    outputId === undefined ? undefined : dataset.getEffectiveOutput(outputId);

  return {
    id: `${modifierId}:${directionKey}`,
    modifierLabel,
    directionKey,
    rawCoord,
    outputId: outputId ?? "Missing",
    effectiveXY:
      effectiveOutput === undefined
        ? "Missing"
        : `(${formatNumber(effectiveOutput.effective_x)}, ${formatNumber(
            effectiveOutput.effective_y
          )})`,
    angle: formatNullableNumber(effectiveOutput?.angle_value),
    radius: formatNullableNumber(effectiveOutput?.radius_value),
    note:
      outputId === undefined || effectiveOutput === undefined
        ? "Saved raw coordinate could not be resolved in the loaded dataset."
        : undefined
  };
}

function toDirectionOutputKey(directionKey: DirectionKey): DirectionOutputKey {
  return directionOutputKeySchema.parse(String(directionKey));
}

export const directionLabels: Record<DirectionKey, string> = {
  1: "Down-left",
  2: "Down",
  3: "Down-right",
  4: "Left",
  5: "Neutral",
  6: "Right",
  7: "Up-left",
  8: "Up",
  9: "Up-right"
};

export const directionGridRows = [
  [7, 8, 9],
  [4, 5, 6],
  [1, 2, 3]
] as const satisfies readonly (readonly DirectionKey[])[];

function buildEmptyEditorScalarMetrics(
  value = "Unassigned"
): readonly ProfileEditorScalarMetricViewModel[] {
  return scalarMetricIds.map((metricId) => ({
    metricId,
    label: formatId(metricId),
    value
  }));
}

function parseRawByte(
  value: string,
  label: string
):
  | {
      status: "success";
      value: number;
    }
  | {
      status: "error";
      message: string;
    } {
  const trimmed = value.trim();

  if (trimmed.length === 0) {
    return {
      status: "error",
      message: `${label} is required.`
    };
  }

  const parsed = Number(trimmed);

  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 255) {
    return {
      status: "error",
      message: `${label} must be a whole number from 0 to 255.`
    };
  }

  return {
    status: "success",
    value: parsed
  };
}

function formatNullableNumber(value: number | null | undefined): string {
  if (value === undefined) {
    return "Missing";
  }

  if (value === null) {
    return "Unknown";
  }

  return formatNumber(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 3
  }).format(value);
}

function formatRawCoord(rawCoord: RawCoord): string {
  return `(${rawCoord.raw_x}, ${rawCoord.raw_y})`;
}

function formatId(value: string): string {
  return value
    .split(/[_-]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
