export type NoStrongInputEffectiveComponents = {
  effective_x: number;
  effective_y: number;
};

export type NoStrongInputThresholdFamilyId =
  | "side_smash"
  | "up_smash"
  | "down_smash"
  | "shield_roll"
  | "shield_spotdodge"
  | "strong_side_special";

export type NoStrongInputSafeBoundContribution =
  | "defines_x_bound"
  | "defines_positive_y_bound"
  | "defines_negative_y_bound"
  | "covered_by_stricter_x_bound"
  | "covered_by_stricter_negative_y_bound";

export type NoStrongInputThresholdInventoryEntry = {
  id: NoStrongInputThresholdFamilyId;
  label: string;
  context: string;
  activationThresholdDescription: string;
  safeBoundContribution: NoStrongInputSafeBoundContribution;
  coveredByCoreEnvelope: boolean;
  coveredByCoreEnvelopeExplanation: string;
  sourceProvenanceNote: string;
  validationStatus: "params_threshold_interpretation";
  validationPosture: string;
  limitations: readonly string[];
};

export type NoStrongInputBoundExplanation = {
  withinBounds: boolean;
  failedBounds: readonly ("effective_x" | "effective_y")[];
};

export const noStrongInputEffectiveBounds = Object.freeze({
  minEffectiveX: -84,
  maxEffectiveX: 84,
  minEffectiveY: -84,
  maxEffectiveY: 86
} as const);

const commonLimitations = Object.freeze([
  "No-strong-input is a conservative effective-output eligibility envelope.",
  "The combined envelope spans grounded attack, shield, and special contexts; it is not one simultaneous game state.",
  "The envelope does not identify the action that will occur.",
  "LEFT_STICK is the only active implementation source for this app-local prototype."
] as const);

function defineThresholdEntry(
  entry: NoStrongInputThresholdInventoryEntry
): NoStrongInputThresholdInventoryEntry {
  return Object.freeze({
    ...entry,
    limitations: Object.freeze([...entry.limitations])
  });
}

export const noStrongInputThresholdInventory = Object.freeze([
  defineThresholdEntry({
    id: "side_smash",
    label: "Side smash",
    context: "grounded attack",
    activationThresholdDescription: "abs(effective_x) >= 102",
    safeBoundContribution: "covered_by_stricter_x_bound",
    coveredByCoreEnvelope: true,
    coveredByCoreEnvelopeExplanation:
      "The core x bound keeps abs(effective_x) <= 84, which is stricter than the side-smash threshold.",
    sourceProvenanceNote:
      "Params-derived threshold interpretation aligned to dataset effective_x values.",
    validationStatus: "params_threshold_interpretation",
    validationPosture:
      "Covered by a stricter app-local effective-output eligibility bound.",
    limitations: commonLimitations
  }),
  defineThresholdEntry({
    id: "up_smash",
    label: "Up smash",
    context: "grounded attack",
    activationThresholdDescription: "effective_y >= 87",
    safeBoundContribution: "defines_positive_y_bound",
    coveredByCoreEnvelope: true,
    coveredByCoreEnvelopeExplanation:
      "The core positive-y bound keeps effective_y <= 86.",
    sourceProvenanceNote:
      "Params-derived threshold interpretation aligned to dataset effective_y values.",
    validationStatus: "params_threshold_interpretation",
    validationPosture:
      "Defines the inclusive positive-y safe bound for the app-local envelope.",
    limitations: commonLimitations
  }),
  defineThresholdEntry({
    id: "down_smash",
    label: "Down smash",
    context: "grounded attack",
    activationThresholdDescription: "effective_y <= -87",
    safeBoundContribution: "covered_by_stricter_negative_y_bound",
    coveredByCoreEnvelope: true,
    coveredByCoreEnvelopeExplanation:
      "The core negative-y bound keeps effective_y >= -84, which is stricter than the down-smash threshold.",
    sourceProvenanceNote:
      "Params-derived threshold interpretation aligned to dataset effective_y values.",
    validationStatus: "params_threshold_interpretation",
    validationPosture:
      "Covered by a stricter app-local effective-output eligibility bound.",
    limitations: commonLimitations
  }),
  defineThresholdEntry({
    id: "shield_roll",
    label: "Shield roll",
    context: "shield",
    activationThresholdDescription:
      "abs(effective_x) > 84; safe abs(effective_x) <= 84",
    safeBoundContribution: "defines_x_bound",
    coveredByCoreEnvelope: true,
    coveredByCoreEnvelopeExplanation:
      "The core x bound keeps abs(effective_x) <= 84.",
    sourceProvenanceNote:
      "Params-derived threshold interpretation aligned to dataset effective_x values.",
    validationStatus: "params_threshold_interpretation",
    validationPosture:
      "Defines the inclusive x safe bound for the app-local envelope.",
    limitations: commonLimitations
  }),
  defineThresholdEntry({
    id: "shield_spotdodge",
    label: "Shield spotdodge",
    context: "shield",
    activationThresholdDescription:
      "effective_y < -84; safe effective_y >= -84",
    safeBoundContribution: "defines_negative_y_bound",
    coveredByCoreEnvelope: true,
    coveredByCoreEnvelopeExplanation:
      "The core negative-y bound keeps effective_y >= -84.",
    sourceProvenanceNote:
      "Params-derived threshold interpretation aligned to dataset effective_y values.",
    validationStatus: "params_threshold_interpretation",
    validationPosture:
      "Defines the inclusive negative-y safe bound for the app-local envelope.",
    limitations: commonLimitations
  }),
  defineThresholdEntry({
    id: "strong_side_special",
    label: "Strong Side Special",
    context: "special",
    activationThresholdDescription:
      "abs(effective_x) >= 104 and -59 <= effective_y <= 59",
    safeBoundContribution: "covered_by_stricter_x_bound",
    coveredByCoreEnvelope: true,
    coveredByCoreEnvelopeExplanation:
      "The core x bound keeps abs(effective_x) <= 84, which is stricter than the strong Side Special x threshold.",
    sourceProvenanceNote:
      "Params-derived threshold interpretation aligned to dataset effective_x/effective_y values.",
    validationStatus: "params_threshold_interpretation",
    validationPosture:
      "Covered by a stricter app-local effective-output eligibility bound.",
    limitations: commonLimitations
  })
] as const satisfies readonly NoStrongInputThresholdInventoryEntry[]);

export function isWithinNoStrongInputEffectiveBounds(
  components: NoStrongInputEffectiveComponents
): boolean {
  return explainNoStrongInputBoundResult(components).withinBounds;
}

export function explainNoStrongInputBoundResult(
  components: NoStrongInputEffectiveComponents
): NoStrongInputBoundExplanation {
  const failedBounds: ("effective_x" | "effective_y")[] = [];

  if (
    components.effective_x < noStrongInputEffectiveBounds.minEffectiveX ||
    components.effective_x > noStrongInputEffectiveBounds.maxEffectiveX
  ) {
    failedBounds.push("effective_x");
  }

  if (
    components.effective_y < noStrongInputEffectiveBounds.minEffectiveY ||
    components.effective_y > noStrongInputEffectiveBounds.maxEffectiveY
  ) {
    failedBounds.push("effective_y");
  }

  return Object.freeze({
    withinBounds: failedBounds.length === 0,
    failedBounds: Object.freeze(failedBounds)
  });
}
