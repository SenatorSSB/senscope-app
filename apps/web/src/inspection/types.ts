import type { IndexedDataset } from "@senscope/dataset";
import type {
  DirectionKey,
  EffectiveOutput,
  Profile,
  RawCoord,
  ScalarMetricId,
  SingleSlotCandidate,
  SingleSlotConstraintResult,
  SingleSlotObjectiveResult,
  SingleSlotQuery,
  SingleSlotResult
} from "@senscope/domain";
import type { SemanticOverlayState, ViewerSelection } from "../viewer";

export type InspectionSolverSnapshot = {
  currentQuery: SingleSlotQuery | undefined;
  currentResult: SingleSlotResult | undefined;
  activeCandidate: SingleSlotCandidate | undefined;
  feasibleCandidates: readonly SingleSlotCandidate[];
};

export type InspectionContext = {
  dataset: IndexedDataset;
  selection: ViewerSelection | undefined;
  semanticOverlay: SemanticOverlayState;
  solverSnapshot: InspectionSolverSnapshot;
  profile: Profile;
  activeModifierId: string;
  selectedDirectionKey: DirectionKey;
};

export type InspectionSelectionViewModel =
  | {
      status: "empty";
      title: string;
      subtitle: string;
    }
  | {
      status: "selected";
      selectionKind: ViewerSelection["kind"];
      title: string;
      subtitle: string;
      rawCoord: RawCoord | undefined;
      outputId: string | undefined;
      effectiveOutput: EffectiveOutput | undefined;
    };

export type CoordinateFormatViewModel = {
  rawAbsolute: string;
  centerRelative: string;
  centerRelativeNote: string;
  effective: string;
  outputId: string;
  angle: string;
  radius: string;
  angleSource: string;
  radiusSource: string;
  scalarMetrics: readonly CoordinateScalarMetricViewModel[];
};

export type CoordinateScalarMetricViewModel = {
  metricId: ScalarMetricId;
  label: string;
  value: string;
  source: string;
};

export type EffectiveEquivalenceViewModel = {
  status: "missing" | "resolved";
  outputId: string | undefined;
  rawSourceCount: number;
  rawSources: readonly RawCoord[];
  summary: string;
};

export type SemanticOutcomeMatrixViewModel = {
  rows: readonly SemanticOutcomeMatrixRowViewModel[];
};

export type SemanticOutcomeMatrixRowViewModel = {
  mapVariantId: string;
  mapLabel: string;
  mapContext: string;
  status: "resolved" | "mixed" | "missing";
  outcomeLabels: readonly string[];
  outcomeColors: readonly string[];
  canFilterSingleOutcome: boolean;
};

export type QueryFitViewModel =
  | {
      status: "inactive";
      title: string;
      message: string;
    }
  | {
      status: "needs_raw";
      title: string;
      message: string;
    }
  | {
      status: "evaluated";
      title: string;
      subjectLabel: string;
      rawCoord: RawCoord;
      feasible: boolean;
      outputId: string | undefined;
      rank: number | undefined;
      activeMatch: boolean;
      totalScore: string;
      hardConstraintRows: readonly QueryFitConstraintRowViewModel[];
      objectiveRows: readonly QueryFitObjectiveRowViewModel[];
      notes: readonly string[];
    };

export type QueryFitConstraintRowViewModel = {
  id: string;
  label: string;
  kind: SingleSlotConstraintResult["kind"];
  satisfied: boolean;
  value: string;
  note: string | undefined;
};

export type QueryFitObjectiveRowViewModel = {
  id: string;
  label: string;
  goal: SingleSlotObjectiveResult["goal"];
  value: string;
  score: string;
  weight: string;
  note: string | undefined;
};

export type ProfileImpactViewModel = {
  selectedDirectionLabel: string;
  activeModifierLabel: string;
  selectedDirectionAssignment: ComparisonItemViewModel | undefined;
  assignmentMatches: readonly ProfileAssignmentMatchViewModel[];
  wouldReplaceSelectedDirection: boolean;
  sameOutputAsSelectedDirection: boolean | undefined;
  sameSelectedMapOutcomeAsSelectedDirection: boolean | undefined;
  pairLabel: string;
  pairAssignment: ComparisonItemViewModel | undefined;
  pairState: string;
  message: string;
};

export type ProfileAssignmentMatchViewModel = {
  modifierId: string;
  modifierLabel: string;
  directionKey: DirectionKey;
  directionLabel: string;
  rawCoord: RawCoord;
};

export type CandidateComparisonViewModel = {
  items: readonly ComparisonItemViewModel[];
  flags: readonly string[];
};

export type ComparisonItemViewModel = {
  id: string;
  label: string;
  rawCoord: RawCoord | undefined;
  rawCoordLabel: string;
  outputId: string;
  effective: string;
  angle: string;
  radius: string;
  scalarMetrics: readonly CoordinateScalarMetricViewModel[];
  selectedMapOutcome: string;
  solverRank: number | undefined;
  solverScore: string | undefined;
};

export type AdvancedInspectionViewModel = {
  selection: InspectionSelectionViewModel;
  coordinateFormats: CoordinateFormatViewModel;
  equivalence: EffectiveEquivalenceViewModel;
  semanticMatrix: SemanticOutcomeMatrixViewModel;
  queryFit: QueryFitViewModel;
  profileImpact: ProfileImpactViewModel;
  comparison: CandidateComparisonViewModel;
};
