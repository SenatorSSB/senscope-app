export const NO_SMASH_GROUNDED_ATTACK_SCOPE =
  "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK";

export const NO_SMASH_NEUTRAL_SOURCE_WORKBOOK =
  "Grounded Attacks / Values & Maps.xlsx";
export const NO_SMASH_NEUTRAL_SOURCE_SHEET = "Standing";
export const NO_SMASH_NEUTRAL_SOURCE_VARIANT = "5 - Neutral";

export const NO_SMASH_NEUTRAL_FIXTURE_PATH =
  "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png";
export const NO_SMASH_NEUTRAL_FIXTURE_IO_PATH =
  "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png";
export const NO_SMASH_SEMANTIC_LABEL_WORKBOOK_PATH =
  "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx";

export const NO_SMASH_B56_EXACT_CLEAN_VALIDATION_COUNTS = Object.freeze({
  inspectedOutputIdCount: 10_241,
  matchedOutputIdCount: 10_241,
  mismatchedOutputIdCount: 0,
  deterministicByOutputId: true,
  rawOverrideCount: 1
} as const);

export const NO_SMASH_B56_RAW_CENTER_OVERRIDE_SUMMARY = Object.freeze({
  rawCenterOverride: {
    rawX: 128,
    rawY: 128,
    effectiveX: 0,
    effectiveY: 0,
    overrideSourceLabel: "No Attack",
    outputEquivalenceMajoritySourceLabel: "Jab",
    note:
      "Exact raw center is No Attack in the clean fixture, while the broader effective (0,0) output-equivalence class is majority Jab."
  }
} as const);
