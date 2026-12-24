import type { IndexedDataset } from "@senscope/dataset";
import {
  directionOutputKeys,
  type DirectionKey,
  type DirectionOutputKey,
  type Profile,
  type RawCoord,
  type SingleSlotCandidate
} from "@senscope/domain";
import { directionLabels } from "../profile";
import { effectiveOutputToCanvasPoint, rawCoordToCanvasPixel } from "./transforms";
import type {
  EffectivePlotRender,
  RawOverlayMarker,
  EffectiveOverlayMarker,
  ViewerOverlayData,
  ViewerOverlayLayerState
} from "./types";

export const feasibleCandidateOverlayLimit = 8;

export const defaultOverlayLayerState: ViewerOverlayLayerState = {
  profileAssignments: true,
  selectedDirection: true,
  activeCandidate: true,
  feasibleCandidates: false
};

export type ViewerOverlayBuildInput = {
  dataset: IndexedDataset;
  effectivePlot: EffectivePlotRender;
  profile: Profile;
  activeModifierId: string;
  selectedDirectionKey: DirectionKey;
  activeCandidate: SingleSlotCandidate | undefined;
  feasibleCandidates: readonly SingleSlotCandidate[];
  layers: ViewerOverlayLayerState;
};

type OverlayMarkerBase = {
  id: string;
  label: string;
  description: string;
  modifierId?: string | undefined;
  modifierLabel?: string | undefined;
  rawCoord: RawCoord;
  outputId: string | undefined;
  layer: RawOverlayMarker["layer"];
  tone: RawOverlayMarker["tone"];
  priority: number;
};

export function buildViewerOverlayData({
  activeCandidate,
  dataset,
  effectivePlot,
  feasibleCandidates,
  layers,
  profile,
  activeModifierId,
  selectedDirectionKey
}: ViewerOverlayBuildInput): ViewerOverlayData {
  const profileCompatible = profile.dataset_id === dataset.datasetId;
  const markerBases: OverlayMarkerBase[] = [];

  if (layers.profileAssignments) {
    markerBases.push(
      ...buildProfileAssignmentMarkerBases({
        dataset,
        profile,
        profileCompatible,
        activeModifierId
      })
    );
  }

  if (layers.selectedDirection) {
    const selectedMarker = buildSelectedDirectionMarkerBase({
      dataset,
      profile,
      activeModifierId,
      profileCompatible,
      selectedDirectionKey
    });

    if (selectedMarker !== undefined) {
      markerBases.push(selectedMarker);
    }
  }

  if (layers.feasibleCandidates) {
    markerBases.push(
      ...feasibleCandidates
        .slice(0, feasibleCandidateOverlayLimit)
        .map((candidate, index) =>
          buildCandidateMarkerBase({
            dataset,
            candidate,
            id: `candidate:${index}:${rawCoordKey(candidate.raw_coord)}`,
            label: String(index + 1),
            description: `Feasible candidate ${index + 1}`,
            layer: "feasibleCandidate",
            tone: "candidate",
            priority: 20
          })
        )
    );
  }

  if (layers.activeCandidate && activeCandidate !== undefined) {
    markerBases.push(
      buildCandidateMarkerBase({
        dataset,
        candidate: activeCandidate,
        id: `active-candidate:${rawCoordKey(activeCandidate.raw_coord)}`,
        label: "A",
        description: "Active candidate",
        layer: "activeCandidate",
        tone: "activeCandidate",
        priority: 40
      })
    );
  }

  return {
    rawMarkers: markerBases
      .map(buildRawOverlayMarker)
      .sort(compareOverlayMarkers),
    effectiveMarkers: markerBases
      .flatMap((markerBase) =>
        buildEffectiveOverlayMarker(markerBase, dataset, effectivePlot)
      )
      .sort(compareOverlayMarkers)
  };
}

function buildProfileAssignmentMarkerBases({
  activeModifierId,
  dataset,
  profile,
  profileCompatible
}: {
  activeModifierId: string;
  dataset: IndexedDataset;
  profile: Profile;
  profileCompatible: boolean;
}): OverlayMarkerBase[] {
  return profile.modifiers.flatMap((modifier, modifierIndex) =>
    directionOutputKeys.flatMap((directionOutputKey): OverlayMarkerBase[] => {
      const rawCoord = modifier.outputs_by_direction[directionOutputKey];

      if (rawCoord === undefined) {
        return [];
      }

      const directionKey = Number(directionOutputKey) as DirectionKey;
      const modifierShortLabel = `M${modifierIndex + 1}`;
      const active = modifier.modifier_id === activeModifierId;

      return [
        {
          id: `profile:${modifier.modifier_id}:${directionOutputKey}`,
          label: `${modifierShortLabel}:${directionOutputKey}`,
          description: `${modifier.label} / ${directionOutputKey} - ${directionLabels[directionKey]}`,
          modifierId: modifier.modifier_id,
          modifierLabel: modifier.label,
          rawCoord,
          outputId: profileCompatible
            ? dataset.getOutputIdForRawCoord(rawCoord)
            : undefined,
          layer: "profileAssignment",
          tone: active ? "profileActive" : "profile",
          priority: active ? 16 : 10
        }
      ];
    })
  );
}

function buildSelectedDirectionMarkerBase({
  activeModifierId,
  dataset,
  profile,
  profileCompatible,
  selectedDirectionKey
}: {
  activeModifierId: string;
  dataset: IndexedDataset;
  profile: Profile;
  profileCompatible: boolean;
  selectedDirectionKey: DirectionKey;
}): OverlayMarkerBase | undefined {
  const selectedOutputKey = String(selectedDirectionKey) as DirectionOutputKey;
  const modifierIndex = profile.modifiers.findIndex(
    (candidateModifier) => candidateModifier.modifier_id === activeModifierId
  );
  const modifier = profile.modifiers[modifierIndex];

  if (modifier === undefined) {
    return undefined;
  }

  const rawCoord = modifier.outputs_by_direction[selectedOutputKey];

  if (rawCoord !== undefined) {
    return {
      id: `selected:${modifier.modifier_id}:${selectedOutputKey}`,
      label: `M${modifierIndex + 1}:${selectedOutputKey}`,
      description: `${modifier.label} / ${selectedOutputKey} - ${directionLabels[selectedDirectionKey]}`,
      modifierId: modifier.modifier_id,
      modifierLabel: modifier.label,
      rawCoord,
      outputId: profileCompatible ? dataset.getOutputIdForRawCoord(rawCoord) : undefined,
      layer: "selectedDirection",
      tone: "selected",
      priority: 30
    };
  }

  return undefined;
}

function buildCandidateMarkerBase({
  candidate,
  dataset,
  id,
  label,
  description,
  layer,
  priority,
  tone
}: {
  candidate: SingleSlotCandidate;
  dataset: IndexedDataset;
  id: string;
  label: string;
  description: string;
  layer: OverlayMarkerBase["layer"];
  priority: number;
  tone: OverlayMarkerBase["tone"];
}): OverlayMarkerBase {
  return {
    id,
    label,
    description,
    rawCoord: candidate.raw_coord,
    outputId:
      candidate.output_id ?? dataset.getOutputIdForRawCoord(candidate.raw_coord),
    layer,
    tone,
    priority
  };
}

function buildRawOverlayMarker(markerBase: OverlayMarkerBase): RawOverlayMarker {
  const pixel = rawCoordToCanvasPixel(markerBase.rawCoord);

  return {
    ...markerBase,
    canvasX: pixel.canvas_x,
    canvasY: pixel.canvas_y
  };
}

function buildEffectiveOverlayMarker(
  markerBase: OverlayMarkerBase,
  dataset: IndexedDataset,
  effectivePlot: EffectivePlotRender
): EffectiveOverlayMarker[] {
  if (markerBase.outputId === undefined) {
    return [];
  }

  const output = dataset.getEffectiveOutput(markerBase.outputId);

  if (output === undefined) {
    return [];
  }

  const point = effectiveOutputToCanvasPoint(
    output,
    effectivePlot.bounds,
    effectivePlot.width,
    effectivePlot.height
  );

  return [
    {
      ...markerBase,
      canvasX: point.x,
      canvasY: point.y
    }
  ];
}

function compareOverlayMarkers(
  left: RawOverlayMarker | EffectiveOverlayMarker,
  right: RawOverlayMarker | EffectiveOverlayMarker
): number {
  return (
    left.priority - right.priority ||
    left.rawCoord.raw_x - right.rawCoord.raw_x ||
    left.rawCoord.raw_y - right.rawCoord.raw_y ||
    left.id.localeCompare(right.id)
  );
}

function rawCoordKey(rawCoord: RawCoord): string {
  return `${rawCoord.raw_x},${rawCoord.raw_y}`;
}
