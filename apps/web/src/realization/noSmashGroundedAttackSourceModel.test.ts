import { describe, expect, it } from "vitest";
import {
  noSmashGroundedAttackCanonicalOutcomeLabels,
  noSmashGroundedAttackSourceModel,
  validateNoSmashGroundedAttackSourceContext
} from "./noSmashGroundedAttackSourceModel";

describe("noSmashGroundedAttackSourceModel", () => {
  it("uses the exact B30 source id and context", () => {
    expect(noSmashGroundedAttackSourceModel.sourceId).toBe(
      "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0"
    );
    expect(noSmashGroundedAttackSourceModel.context).toMatchObject({
      game: "SSBU",
      inputSource: "LEFT_STICK",
      situation: "standing_neutral_grounded_attack",
      semanticFamily: "smash_attack_outcomes",
      selectedWorkbookFamily: "Grounded Attacks",
      selectedMapVariantLabel: "Standing / 5 - Neutral",
      selectedMapVariantHeader: "5 - Neutral",
      selectedMapVariantId: "grounded_attacks.standing.neutral"
    });
  });

  it("includes exactly the five approved canonical smash labels", () => {
    expect(noSmashGroundedAttackCanonicalOutcomeLabels).toEqual([
      "f_smash",
      "u_smash",
      "d_smash",
      "f_smash_up_angled",
      "f_smash_down_angled"
    ]);
    expect(noSmashGroundedAttackSourceModel.includedCanonicalOutcomeLabels).toEqual(
      noSmashGroundedAttackCanonicalOutcomeLabels
    );
  });

  it("keeps required excluded-family notes", () => {
    expect(
      noSmashGroundedAttackSourceModel.excludedOutcomeFamilyNotes.join(" ")
    ).toContain("shield roll");
    expect(
      noSmashGroundedAttackSourceModel.excludedOutcomeFamilyNotes.join(" ")
    ).toContain("spotdodge");
    expect(
      noSmashGroundedAttackSourceModel.excludedOutcomeFamilyNotes.join(" ")
    ).toContain("strong Side Special");
    expect(
      noSmashGroundedAttackSourceModel.excludedOutcomeFamilyNotes.join(" ")
    ).toContain("tilt");
    expect(
      noSmashGroundedAttackSourceModel.excludedOutcomeFamilyNotes.join(" ")
    ).toContain("jab");
  });

  it("declares semantic level and validation posture", () => {
    expect(noSmashGroundedAttackSourceModel.semanticLevel).toBe("final_outcome");
    expect(
      noSmashGroundedAttackSourceModel.validation.targetStatusAfterExtraction
    ).toBe("validated_against_workbook_map");
    expect(noSmashGroundedAttackSourceModel.validation.outputIdAlignmentStatus).toBe(
      "pending_b31"
    );
  });

  it("maps canonical labels to exact confirmed source labels", () => {
    expect(noSmashGroundedAttackSourceModel.sourceLabelBindings).toEqual([
      expect.objectContaining({
        canonicalLabel: "f_smash",
        sourceLabel: "F-Smash",
        userFacingLabel: "F-Smash"
      }),
      expect.objectContaining({
        canonicalLabel: "u_smash",
        sourceLabel: "U-Smash",
        userFacingLabel: "U-Smash"
      }),
      expect.objectContaining({
        canonicalLabel: "d_smash",
        sourceLabel: "D-Smash",
        userFacingLabel: "D-Smash"
      }),
      expect.objectContaining({
        canonicalLabel: "f_smash_up_angled",
        sourceLabel: "Upward S-Smash",
        userFacingLabel: "Up-angled F-Smash"
      }),
      expect.objectContaining({
        canonicalLabel: "f_smash_down_angled",
        sourceLabel: "Downward S-Smash",
        userFacingLabel: "Down-angled F-Smash"
      })
    ]);
  });

  it("explicitly distinguishes no-smash from no-strong-input", () => {
    expect(
      noSmashGroundedAttackSourceModel.distinctionNotes.some((note) =>
        note.includes("not no-strong-input")
      )
    ).toBe(true);
  });

  it("keeps threshold explanations as provenance only", () => {
    expect(
      noSmashGroundedAttackSourceModel.thresholdProvenanceExplanations.join(" ")
    ).toContain("provenance/explanation");
    expect(
      noSmashGroundedAttackSourceModel.thresholdProvenanceExplanations.join(" ")
    ).toContain("primary semantic source");
  });

  it("emits unsupported-context diagnostics", () => {
    expect(
      validateNoSmashGroundedAttackSourceContext({
        game: "Other",
        inputSource: "C_STICK_TILT",
        situation: "airborne"
      }).map((diagnostic) => diagnostic.code)
    ).toEqual([
      "unsupported_game",
      "unsupported_input_source",
      "unsupported_situation"
    ]);
  });
});
