import type { IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import {
  getRequirementSemanticSourceById,
  getRequirementSemanticSources,
  getNoSmashRequirementSemanticSource,
  NO_SMASH_REQUIREMENT_QUERY_LABEL,
  NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID
} from "./requirementSemanticSourceRegistry";

describe("requirementSemanticSourceRegistry", () => {
  it("registers the promoted no-smash grounded-attack semantic source", () => {
    const entry = getNoSmashRequirementSemanticSource();

    expect(entry).toEqual({
      registryId: NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID,
      kind: "validated_semantic_exclusion",
      requirementLabel: NO_SMASH_REQUIREMENT_QUERY_LABEL,
      sourceId: "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
      inputSource: "LEFT_STICK",
      mapVariantId: "grounded_attacks.standing.neutral",
      mapVariantLabel: "Standing / 5 - Neutral",
      mapVariantHeader: "5 - Neutral",
      scope: "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK",
      context: "standing_neutral_grounded_attack",
      authorityKind: "rule_compiled_semantic_lookup",
      validationStatus: "exact_clean_fixture_match",
      sourceAuthority: "workbook_rules_and_labels",
      sourceLabelAuthority: "workbook_labels",
      sourceWorkbook: "Grounded Attacks / Values & Maps.xlsx",
      sourceSheet: "Standing",
      sourceVariant: "5 - Neutral",
      limitations: [
        "No-smash semantic exclusion is app-local and context-bound to Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK.",
        "No-smash excludes source-backed smash outcomes only; it is not a no-strong-input threshold predicate.",
        "Dataset/compiler semantic membership is used when present and equivalent; app-local rule-compiled derivation remains the guarded fallback and test oracle."
      ],
      promotionPolicy: {
        requiredLookupExtractionStrategy: "rule_compiled",
        requiredRuleCompiledStatus: "complete",
        requiredValidationStatus: "exact_clean_fixture_match",
        requiredValidationFixtureRole: "semantic_color_source",
        requiredValidationFixturePath:
          "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png",
        requiredMismatchedOutputIdCount: 0,
        requiredMapVariantId: "grounded_attacks.standing.neutral",
        acceptedValidationCounts: {
          inspectedOutputIdCount: 10241,
          matchedOutputIdCount: 10241,
          mismatchedOutputIdCount: 0,
          deterministicByOutputId: true,
          rawOverrideCount: 1
        },
        acceptedRawOverrideSummary: {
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
        }
      }
    });
  });

  it("exposes a readonly generic registry with lookup by registry id", () => {
    const entries = getRequirementSemanticSources();

    expect(Object.isFrozen(entries)).toBe(true);
    expect(entries).toEqual([getNoSmashRequirementSemanticSource()]);
    expect(getRequirementSemanticSourceById(NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID)).toBe(
      getNoSmashRequirementSemanticSource()
    );
    expect(getRequirementSemanticSourceById("unknown")).toBeUndefined();
  });

  it("exposes dataset-backed promoted movement and no-smash semantic sources", () => {
    const entries = getRequirementSemanticSources({
      dataset: {
        semanticSources: [
          {
            source_id:
              "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
            registry_id: "no_smash_grounded_attacks_standing_neutral_left_stick",
            source_kind: "validated_semantic_exclusion",
            requirement_label: "No-smash validated semantic exclusion",
            input_source: "LEFT_STICK",
            scope: "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK",
            context: "standing_neutral_grounded_attack",
            authority_kind: "rule_compiled_semantic_lookup",
            validation_status: "exact_clean_fixture_match",
            source_authority: "workbook_rules_and_labels",
            source_label_authority: "workbook_labels",
            source_workbook: "Grounded Attacks / Values & Maps.xlsx",
            source_sheet: "Standing",
            source_variant: "5 - Neutral",
            map_variant_id: "grounded_attacks.standing.neutral",
            map_variant_label: "Standing / 5 - Neutral",
            map_variant_header: "5 - Neutral",
            validation_fixture_path:
              "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png",
            limitations: ["Dataset-backed metadata."],
            validation_counts: {
              inspected_output_id_count: 10241,
              matched_output_id_count: 10241,
              mismatched_output_id_count: 0,
              deterministic_by_output_id: true,
              raw_override_count: 1
            },
            raw_override_summary: {
              raw_center_override: {
                raw_x: 128,
                raw_y: 128,
                effective_x: 0,
                effective_y: 0,
                override_source_label: "No Attack",
                output_equivalence_majority_source_label: "Jab",
                note: "Center override."
              }
            }
          },
          {
            source_id:
              "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
            registry_id: "standing_grounded_movement_ground_tap_jump_off_left_stick",
            source_kind: "validated_resolved_outcome_membership",
            requirement_label:
              "Standing grounded movement outcome memberships — Ground (Tap Jump Off)",
            input_source: "LEFT_STICK",
            scope: "Grounded Movements / Standing / Ground (Tap Jump Off) / LEFT_STICK",
            context: "standing_grounded_movement_ground_tap_jump_off",
            authority_kind: "rule_compiled_semantic_lookup",
            validation_status: "exact_clean_fixture_match",
            source_authority: "workbook_rules_and_labels",
            source_label_authority: "workbook_labels",
            source_workbook: "Grounded Movements / Values & Maps.xlsx",
            source_sheet: "Standing",
            source_variant: "1 - Ground (Tap Jump Off)",
            map_variant_id: "grounded_movements.standing.ground.tap_jump_off",
            map_variant_label: "Standing / 1 - Ground (Tap Jump Off)",
            map_variant_header: "1 - Ground (Tap Jump Off)",
            validation_fixture_path:
              "Grounded Movements / Maps / Without Restrictor Gate / Standing / 1 - Ground (Tap Jump Off).png",
            limitations: ["Dataset-backed movement metadata."],
            validation_counts: {
              inspected_output_id_count: 10241,
              matched_output_id_count: 10241,
              mismatched_output_id_count: 0,
              deterministic_by_output_id: true,
              raw_override_count: 1
            },
            raw_override_summary: {
              raw_center_override: {
                raw_x: 128,
                raw_y: 128,
                effective_x: 0,
                effective_y: 0,
                override_source_label: "No Action",
                output_equivalence_majority_source_label: "Deadzone",
                note: "Center override."
              }
            }
          }
        ]
      } as Pick<IndexedDataset, "semanticSources"> as IndexedDataset
    });

    expect(entries).toHaveLength(2);
    expect(entries.map((entry) => entry.registryId)).toEqual([
      "no_smash_grounded_attacks_standing_neutral_left_stick",
      "standing_grounded_movement_ground_tap_jump_off_left_stick"
    ]);
    expect(
      getRequirementSemanticSourceById(
        "standing_grounded_movement_ground_tap_jump_off_left_stick",
        {
          dataset: {
            semanticSources: [
              {
                source_id:
                  "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
                registry_id:
                  "standing_grounded_movement_ground_tap_jump_off_left_stick",
                source_kind: "validated_resolved_outcome_membership",
                requirement_label:
                  "Standing grounded movement outcome memberships — Ground (Tap Jump Off)",
                input_source: "LEFT_STICK",
                scope:
                  "Grounded Movements / Standing / Ground (Tap Jump Off) / LEFT_STICK",
                context: "standing_grounded_movement_ground_tap_jump_off",
                authority_kind: "rule_compiled_semantic_lookup",
                validation_status: "exact_clean_fixture_match",
                source_authority: "workbook_rules_and_labels",
                source_label_authority: "workbook_labels",
                source_workbook: "Grounded Movements / Values & Maps.xlsx",
                source_sheet: "Standing",
                source_variant: "1 - Ground (Tap Jump Off)",
                map_variant_id: "grounded_movements.standing.ground.tap_jump_off",
                map_variant_label: "Standing / 1 - Ground (Tap Jump Off)",
                map_variant_header: "1 - Ground (Tap Jump Off)",
                validation_fixture_path:
                  "Grounded Movements / Maps / Without Restrictor Gate / Standing / 1 - Ground (Tap Jump Off).png",
                limitations: ["Dataset-backed movement metadata."],
                validation_counts: {
                  inspected_output_id_count: 10241,
                  matched_output_id_count: 10241,
                  mismatched_output_id_count: 0,
                  deterministic_by_output_id: true,
                  raw_override_count: 1
                },
                raw_override_summary: {
                  raw_center_override: {
                    raw_x: 128,
                    raw_y: 128,
                    effective_x: 0,
                    effective_y: 0,
                    override_source_label: "No Action",
                    output_equivalence_majority_source_label: "Deadzone",
                    note: "Center override."
                  }
                }
              }
            ]
          } as Pick<IndexedDataset, "semanticSources"> as IndexedDataset
        }
      )?.registryId
    ).toBe("standing_grounded_movement_ground_tap_jump_off_left_stick");
  });

  it("keeps no-smash as the fallback registry entry when dataset semantic sources are unavailable", () => {
    const entries = getRequirementSemanticSources();

    expect(entries).toHaveLength(1);
    expect(entries[0]).toBe(getNoSmashRequirementSemanticSource());
    expect(entries[0]?.scope).toBe(
      "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK"
    );
  });

  it("keeps registry ids unique and lookup canonical", () => {
    const entries = getRequirementSemanticSources();
    const registryIds = entries.map((entry) => entry.registryId);

    expect(new Set(registryIds).size).toBe(registryIds.length);
    expect(getRequirementSemanticSourceById(NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID)).toBe(
      getNoSmashRequirementSemanticSource()
    );
    expect(getRequirementSemanticSourceById("missing-semantic-source")).toBeUndefined();
  });

  it("requires every registry entry to carry generic source fields", () => {
    for (const entry of getRequirementSemanticSources()) {
      expect(entry.registryId).toBeTruthy();
      expect(entry.kind).toBeTruthy();
      expect(entry.requirementLabel).toBeTruthy();
      expect(entry.sourceId).toBeTruthy();
      expect(entry.inputSource).toBeTruthy();
      expect(entry.mapVariantId).toBeTruthy();
      expect(entry.scope).toBeTruthy();
      expect(entry.authorityKind).toBeTruthy();
      expect(entry.validationStatus).toBeTruthy();
      expect(entry.sourceAuthority).toBeTruthy();
      expect(entry.limitations.length).toBeGreaterThan(0);
      expect(entry.promotionPolicy).toBeTruthy();
    }
  });

  it("requires every registry entry to carry complete promotion policy fields", () => {
    for (const entry of getRequirementSemanticSources()) {
      const policy = entry.promotionPolicy;
      if (policy === undefined) throw new Error(`Missing fixture policy for ${entry.registryId}`);

      expect(policy.requiredLookupExtractionStrategy).toBeTruthy();
      expect(policy.requiredRuleCompiledStatus).toBeTruthy();
      expect(policy.requiredValidationStatus).toBeTruthy();
      expect(policy.requiredValidationFixtureRole).toBeTruthy();
      expect(policy.requiredValidationFixturePath).toBeTruthy();
      expect(policy.requiredMismatchedOutputIdCount).toBe(0);
      expect(policy.requiredMapVariantId).toBeTruthy();
      expect(policy.acceptedValidationCounts).toBeTruthy();
      expect(policy.acceptedRawOverrideSummary).toBeTruthy();
    }
  });

  it("prefers dataset-backed semantic source metadata when available", () => {
    const datasetBacked = getNoSmashRequirementSemanticSource({
      dataset: {
        getSemanticSourceByRegistryId: (registryId: string) =>
          registryId !== NO_SMASH_SEMANTIC_SOURCE_REGISTRY_ID
            ? undefined
            : {
                source_id:
                  "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
                registry_id:
                  "no_smash_grounded_attacks_standing_neutral_left_stick",
                source_kind: "validated_semantic_exclusion",
                requirement_label: "No-smash validated semantic exclusion",
                input_source: "LEFT_STICK",
                scope: "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK",
                context: "standing_neutral_grounded_attack",
                authority_kind: "rule_compiled_semantic_lookup",
                validation_status: "exact_clean_fixture_match",
                source_authority: "workbook_rules_and_labels",
                source_label_authority: "workbook_labels",
                source_workbook: "Grounded Attacks / Values & Maps.xlsx",
                source_sheet: "Standing",
                source_variant: "5 - Neutral",
                map_variant_id: "grounded_attacks.standing.neutral",
                map_variant_label: "Standing / 5 - Neutral",
                map_variant_header: "5 - Neutral",
                validation_fixture_path:
                  "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png",
                limitations: ["Dataset-backed metadata."],
                validation_counts: {
                  inspected_output_id_count: 10241,
                  matched_output_id_count: 10241,
                  mismatched_output_id_count: 0,
                  deterministic_by_output_id: true,
                  raw_override_count: 1
                },
                raw_override_summary: {
                  raw_center_override: {
                    raw_x: 128,
                    raw_y: 128,
                    effective_x: 0,
                    effective_y: 0,
                    override_source_label: "No Attack",
                    output_equivalence_majority_source_label: "Jab",
                    note: "Center override."
                  }
                }
              }
      } as Pick<IndexedDataset, "getSemanticSourceByRegistryId"> as IndexedDataset
    });

    expect(datasetBacked.limitations).toEqual(["Dataset-backed metadata."]);
  });
});
