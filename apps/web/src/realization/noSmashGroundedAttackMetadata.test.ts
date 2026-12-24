import { describe, expect, it } from "vitest";
import {
  NO_SMASH_B56_EXACT_CLEAN_VALIDATION_COUNTS,
  NO_SMASH_B56_RAW_CENTER_OVERRIDE_SUMMARY,
  NO_SMASH_GROUNDED_ATTACK_SCOPE,
  NO_SMASH_NEUTRAL_FIXTURE_IO_PATH,
  NO_SMASH_NEUTRAL_FIXTURE_PATH,
  NO_SMASH_NEUTRAL_SOURCE_SHEET,
  NO_SMASH_NEUTRAL_SOURCE_VARIANT,
  NO_SMASH_NEUTRAL_SOURCE_WORKBOOK,
  NO_SMASH_SEMANTIC_LABEL_WORKBOOK_PATH
} from "./noSmashGroundedAttackMetadata";

describe("noSmashGroundedAttackMetadata", () => {
  it("defines the canonical grounded-attack no-smash scope and source identifiers", () => {
    expect(NO_SMASH_GROUNDED_ATTACK_SCOPE).toBe(
      "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK"
    );
    expect(NO_SMASH_NEUTRAL_SOURCE_WORKBOOK).toBe(
      "Grounded Attacks / Values & Maps.xlsx"
    );
    expect(NO_SMASH_NEUTRAL_SOURCE_SHEET).toBe("Standing");
    expect(NO_SMASH_NEUTRAL_SOURCE_VARIANT).toBe("5 - Neutral");
  });

  it("keeps semantic-label authority and fixture paths explicit", () => {
    expect(NO_SMASH_SEMANTIC_LABEL_WORKBOOK_PATH).toBe(
      "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx"
    );
    expect(NO_SMASH_NEUTRAL_FIXTURE_PATH).toBe(
      "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png"
    );
    expect(NO_SMASH_NEUTRAL_FIXTURE_IO_PATH).toBe(
      "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png"
    );
  });

  it("centralizes B56 exact-clean validation counts and raw-center override provenance", () => {
    expect(NO_SMASH_B56_EXACT_CLEAN_VALIDATION_COUNTS).toEqual({
      inspectedOutputIdCount: 10241,
      matchedOutputIdCount: 10241,
      mismatchedOutputIdCount: 0,
      deterministicByOutputId: true,
      rawOverrideCount: 1
    });
    expect(NO_SMASH_B56_RAW_CENTER_OVERRIDE_SUMMARY).toEqual(
      expect.objectContaining({
        rawCenterOverride: expect.objectContaining({
          rawX: 128,
          rawY: 128,
          overrideSourceLabel: "No Attack",
          outputEquivalenceMajoritySourceLabel: "Jab"
        })
      })
    );
  });
});
