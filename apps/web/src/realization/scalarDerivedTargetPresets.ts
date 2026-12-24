import type { DirectionKey, ScalarMetricId } from "@senscope/domain";
import type {
  ScalarMetricPredicate,
  SemanticTargetValidation
} from "@senscope/target-generators";

export type ScalarDerivedPresetFamily =
  | "horizontal_control_strength"
  | "vertical_control_strength"
  | "general_stick_strength"
  | "general_stick_angle"
  | "special_vector_strength"
  | "special_vector_angle";

export type ScalarDerivedSemanticLevel = "candidate_seed";

export type ScalarDerivedVisibilityMode =
  | "simple"
  | "pro"
  | "dev_pro"
  | "special_overlay_only";

export type ScalarDerivedDirectionExposure = {
  simpleVisibleDirections: readonly DirectionKey[];
  simpleImplicitNeutralDirection: DirectionKey;
  proDefaultDirections: readonly DirectionKey[];
  proExpandableDirections: readonly DirectionKey[];
};

export type ScalarDerivedControllerSupport = {
  leftStick: true;
  cStick: false;
  proController: false;
};

export type ScalarDerivedPresetValidation = SemanticTargetValidation & {
  provenance: {
    sourceKind: "app_local_scalar_preset";
    metricSource: "compiled_dataset_scalar_metric";
    sourceIds: readonly string[];
    description: string;
  };
};

export type ScalarDerivedTargetPreset = {
  presetId: string;
  label: string;
  family: ScalarDerivedPresetFamily;
  inputSource: "LEFT_STICK";
  metricId: ScalarMetricId;
  predicate: ScalarMetricPredicate;
  semanticLevel: ScalarDerivedSemanticLevel;
  validation: ScalarDerivedPresetValidation;
  visibility: {
    modes: readonly ScalarDerivedVisibilityMode[];
    directionExposure: ScalarDerivedDirectionExposure;
    controllerSupport: ScalarDerivedControllerSupport;
  };
  tags: readonly string[];
  notes: readonly string[];
  limitations: readonly string[];
};

export const scalarDerivedDirectionExposure: ScalarDerivedDirectionExposure =
  Object.freeze({
    simpleVisibleDirections: Object.freeze([2, 3, 6, 9, 8] as const),
    simpleImplicitNeutralDirection: 5,
    proDefaultDirections: Object.freeze([2, 3, 5, 6, 8, 9] as const),
    proExpandableDirections: Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9] as const)
  });

export const scalarDerivedControllerSupport: ScalarDerivedControllerSupport =
  Object.freeze({
    leftStick: true,
    cStick: false,
    proController: false
  });

const commonLimitations = Object.freeze([
  "Scalar-derived presets are candidate seeds over dataset scalar metrics.",
  "They are not final gameplay outcomes and must not be treated as Walk, Run, Full Drift, or move-success truth without separate evidence.",
  "C-stick and Pro Controller support are deferred; these definitions are LEFT_STICK-only.",
  "Exact-60 SPECIAL behavior and adjacent glitch-coordinate behavior remain unresolved and are not collapsed into a final outcome."
] as const);

const specialVectorLimitations = Object.freeze([
  ...commonLimitations,
  "Special move presets use SPECIAL-specific truncated vector metrics, not the general stick angle or distance metrics."
] as const);

function definePreset(
  preset: Omit<
    ScalarDerivedTargetPreset,
    "inputSource" | "semanticLevel" | "validation" | "visibility"
  > & {
    visibilityModes: readonly ScalarDerivedVisibilityMode[];
    validationSourceIds?: readonly string[];
    validationDescription: string;
  }
): ScalarDerivedTargetPreset {
  const sourceIds = Object.freeze([
    preset.metricId,
    ...(preset.validationSourceIds ?? [])
  ]);

  return Object.freeze({
    presetId: preset.presetId,
    label: preset.label,
    family: preset.family,
    inputSource: "LEFT_STICK",
    metricId: preset.metricId,
    predicate: Object.freeze({ ...preset.predicate }),
    semanticLevel: "candidate_seed",
    validation: Object.freeze({
      status: "experimental",
      represents: "candidate_seed",
      provenance: Object.freeze({
        sourceKind: "app_local_scalar_preset",
        metricSource: "compiled_dataset_scalar_metric",
        sourceIds,
        description: preset.validationDescription
      })
    }),
    visibility: Object.freeze({
      modes: Object.freeze([...preset.visibilityModes]),
      directionExposure: scalarDerivedDirectionExposure,
      controllerSupport: scalarDerivedControllerSupport
    }),
    tags: Object.freeze([...preset.tags]),
    notes: Object.freeze([...preset.notes]),
    limitations: Object.freeze([...preset.limitations])
  });
}

export const scalarDerivedTargetPresets = Object.freeze([
  definePreset({
    presetId: "horizontal-control-distance-over-60",
    label: "Horizontal control distance",
    family: "horizontal_control_strength",
    metricId: "horizontal_component_magnitude",
    predicate: { kind: "range", min: 60, includeMin: false },
    visibilityModes: ["simple", "pro", "dev_pro"],
    tags: ["scalar", "control-affordance", "horizontal"],
    notes: [
      "App-local candidate seed for outputs with horizontal control distance above 60."
    ],
    limitations: commonLimitations,
    validationDescription:
      "Preset threshold over the compiled horizontal_component_magnitude scalar metric; app-local candidate seed, not gameplay outcome truth."
  }),
  definePreset({
    presetId: "horizontal-control-distance-120",
    label: "Horizontal control distance",
    family: "horizontal_control_strength",
    metricId: "horizontal_component_magnitude",
    predicate: { kind: "equals", value: 120 },
    visibilityModes: ["simple", "pro", "dev_pro"],
    tags: ["scalar", "control-affordance", "horizontal"],
    notes: ["App-local candidate seed for the maximum horizontal control distance."],
    limitations: commonLimitations,
    validationDescription:
      "Preset equality over the compiled horizontal_component_magnitude scalar metric; app-local candidate seed, not gameplay outcome truth."
  }),
  definePreset({
    presetId: "vertical-control-distance-over-60",
    label: "Vertical control distance",
    family: "vertical_control_strength",
    metricId: "vertical_component_magnitude",
    predicate: { kind: "range", min: 60, includeMin: false },
    visibilityModes: ["simple", "pro", "dev_pro"],
    tags: ["scalar", "control-affordance", "vertical"],
    notes: [
      "App-local candidate seed for outputs with vertical control distance above 60."
    ],
    limitations: commonLimitations,
    validationDescription:
      "Preset threshold over the compiled vertical_component_magnitude scalar metric; app-local candidate seed, not gameplay outcome truth."
  }),
  definePreset({
    presetId: "vertical-control-distance-120",
    label: "Vertical control distance",
    family: "vertical_control_strength",
    metricId: "vertical_component_magnitude",
    predicate: { kind: "equals", value: 120 },
    visibilityModes: ["simple", "pro", "dev_pro"],
    tags: ["scalar", "control-affordance", "vertical"],
    notes: ["App-local candidate seed for the maximum vertical control distance."],
    limitations: commonLimitations,
    validationDescription:
      "Preset equality over the compiled vertical_component_magnitude scalar metric; app-local candidate seed, not gameplay outcome truth."
  }),
  definePreset({
    presetId: "general-stick-distance-120",
    label: "General stick distance",
    family: "general_stick_strength",
    metricId: "capped_l2_output_magnitude",
    predicate: { kind: "equals", value: 120 },
    visibilityModes: ["simple", "pro", "dev_pro"],
    tags: ["scalar", "control-affordance", "general-distance"],
    notes: [
      "General effective-output distance seed using the compiled capped L2 output metric."
    ],
    limitations: commonLimitations,
    validationDescription:
      "Preset equality over the compiled capped_l2_output_magnitude scalar metric; app-local candidate seed, not gameplay outcome truth."
  }),
  definePreset({
    presetId: "general-stick-angle-15-to-30",
    label: "General stick angle",
    family: "general_stick_angle",
    metricId: "angle_from_horizontal_deg",
    predicate: { kind: "range", min: 15, max: 30, includeMin: true, includeMax: true },
    visibilityModes: ["simple", "pro", "dev_pro"],
    tags: ["scalar", "control-affordance", "general-angle", "shallow"],
    notes: [
      "General angle seed for the shallow right-side review window."
    ],
    limitations: commonLimitations,
    validationDescription:
      "Preset angle band over the compiled angle_from_horizontal_deg scalar metric; app-local candidate seed, not gameplay outcome truth."
  }),
  definePreset({
    presetId: "general-stick-angle-35-to-55",
    label: "General stick angle",
    family: "general_stick_angle",
    metricId: "angle_from_horizontal_deg",
    predicate: { kind: "range", min: 35, max: 55, includeMin: true, includeMax: true },
    visibilityModes: ["simple", "pro", "dev_pro"],
    tags: ["scalar", "control-affordance", "general-angle", "diagonal"],
    notes: [
      "General angle seed for the diagonal right-side review window."
    ],
    limitations: commonLimitations,
    validationDescription:
      "Preset angle band over the compiled angle_from_horizontal_deg scalar metric; app-local candidate seed, not gameplay outcome truth."
  }),
  definePreset({
    presetId: "general-stick-angle-60-to-75",
    label: "General stick angle",
    family: "general_stick_angle",
    metricId: "angle_from_horizontal_deg",
    predicate: { kind: "range", min: 60, max: 75, includeMin: true, includeMax: true },
    visibilityModes: ["simple", "pro", "dev_pro"],
    tags: ["scalar", "control-affordance", "general-angle", "steep"],
    notes: [
      "General angle seed for the steep right-side review window."
    ],
    limitations: commonLimitations,
    validationDescription:
      "Preset angle band over the compiled angle_from_horizontal_deg scalar metric; app-local candidate seed, not gameplay outcome truth."
  }),
  definePreset({
    presetId: "special-move-distance-over-60-to-70",
    label: "Special move distance",
    family: "special_vector_strength",
    metricId: "special_capped_l2_vector_magnitude",
    predicate: { kind: "range", min: 60, max: 70, includeMin: false, includeMax: true },
    visibilityModes: ["simple", "pro", "dev_pro", "special_overlay_only"],
    tags: ["scalar", "control-affordance", "special-vector", "special-caution"],
    notes: [
      "Special move distance seed over the SPECIAL-specific truncated vector magnitude metric."
    ],
    limitations: specialVectorLimitations,
    validationDescription:
      "Preset threshold over the compiled special_capped_l2_vector_magnitude scalar metric; app-local special move candidate seed, not move outcome truth."
  }),
  definePreset({
    presetId: "special-move-distance-120",
    label: "Special move distance",
    family: "special_vector_strength",
    metricId: "special_capped_l2_vector_magnitude",
    predicate: { kind: "equals", value: 120 },
    visibilityModes: ["simple", "pro", "dev_pro", "special_overlay_only"],
    tags: ["scalar", "control-affordance", "special-vector", "special-caution"],
    notes: [
      "Special move distance seed at the maximum SPECIAL-specific truncated vector magnitude."
    ],
    limitations: specialVectorLimitations,
    validationDescription:
      "Preset equality over the compiled special_capped_l2_vector_magnitude scalar metric; app-local special move candidate seed, not move outcome truth."
  }),
  definePreset({
    presetId: "special-move-angle-15-to-30",
    label: "Special move angle",
    family: "special_vector_angle",
    metricId: "special_angle_from_horizontal_deg",
    predicate: { kind: "range", min: 15, max: 30, includeMin: true, includeMax: true },
    visibilityModes: ["simple", "pro", "dev_pro", "special_overlay_only"],
    tags: ["scalar", "control-affordance", "special-vector", "special-angle", "special-caution"],
    notes: [
      "Special move angle seed for the shallow right-side review window."
    ],
    limitations: specialVectorLimitations,
    validationDescription:
      "Preset angle band over the compiled special_angle_from_horizontal_deg scalar metric; app-local special move candidate seed, not move outcome truth."
  }),
  definePreset({
    presetId: "special-move-angle-35-to-55",
    label: "Special move angle",
    family: "special_vector_angle",
    metricId: "special_angle_from_horizontal_deg",
    predicate: { kind: "range", min: 35, max: 55, includeMin: true, includeMax: true },
    visibilityModes: ["simple", "pro", "dev_pro", "special_overlay_only"],
    tags: ["scalar", "control-affordance", "special-vector", "special-angle", "special-caution"],
    notes: [
      "Special move angle seed for the diagonal right-side review window."
    ],
    limitations: specialVectorLimitations,
    validationDescription:
      "Preset angle band over the compiled special_angle_from_horizontal_deg scalar metric; app-local special move candidate seed, not move outcome truth."
  }),
  definePreset({
    presetId: "special-move-angle-60-to-75",
    label: "Special move angle",
    family: "special_vector_angle",
    metricId: "special_angle_from_horizontal_deg",
    predicate: { kind: "range", min: 60, max: 75, includeMin: true, includeMax: true },
    visibilityModes: ["simple", "pro", "dev_pro", "special_overlay_only"],
    tags: ["scalar", "control-affordance", "special-vector", "special-angle", "special-caution"],
    notes: [
      "Special move angle seed for the steep right-side review window."
    ],
    limitations: specialVectorLimitations,
    validationDescription:
      "Preset angle band over the compiled special_angle_from_horizontal_deg scalar metric; app-local special move candidate seed, not move outcome truth."
  })
] as const satisfies readonly ScalarDerivedTargetPreset[]);

export function getScalarDerivedTargetPreset(
  presetId: string
): ScalarDerivedTargetPreset | undefined {
  return scalarDerivedTargetPresets.find((preset) => preset.presetId === presetId);
}

export function getScalarDerivedTargetPresetsByFamily(
  family: ScalarDerivedPresetFamily
): readonly ScalarDerivedTargetPreset[] {
  return Object.freeze(
    scalarDerivedTargetPresets.filter((preset) => preset.family === family)
  );
}
