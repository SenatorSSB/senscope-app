import { loadIndexedDatasetBundle } from "@senscope/dataset";
import type {
  SemanticMembershipsArtifact,
  SemanticSourcesArtifact
} from "@senscope/domain";
import { describe, expect, it } from "vitest";
import {
  createCommittedSemanticIndexedDataset,
  createCommittedSemanticParsedDatasetBundle,
  createIndexedDataset
} from "../test/datasetFixtures";
import { buildTargetRequirementPresetViewModels } from "./targetRequirementPresetViewModel";
import {
  buildProQueryStateFromTargetRequirementPreset,
  buildTargetRequirementPresetQuery,
  listTargetRequirementPresets
} from "./targetRequirementPresets";

const runningEdgeCandidateMapVariantId =
  "grounded_movements.running.general.at_edge.tap_jump_on";
const aerialRunOffFirst4fCandidateMapVariantId =
  "aerial_movements.airborne.run_off_first_4f";
const dashingDashCandidateMapVariantIds = [
  "grounded_movements.dashing.dash.f15.tap_jump_off",
  "grounded_movements.dashing.dash.f15.tap_jump_on",
  "grounded_movements.dashing.dash.f16_onward.tap_jump_off",
  "grounded_movements.dashing.dash.f16_onward.tap_jump_on"
] as const;
const dashingEdgeCandidateMapVariantIds = [
  "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on",
  "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on"
] as const;
const dashToRunCandidateMapVariantIds = [
  "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_off",
  "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_off",
  "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_off",
  "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_on",
  "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on",
  "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_on",
  "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.at_edge.tap_jump_on",
  "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_on",
  "grounded_movements.dashing.dash_to_run.run_transition.at_edge.tap_jump_on"
] as const;

describe("target requirement presets", () => {
  it("exposes deterministic safe preset ordering", () => {
    expect(listTargetRequirementPresets().map((preset) => preset.id)).toEqual([
      "target-no-smash-grounded-attack-standing-neutral",
      "target-crouching-general-tap-jump-off-crawl",
      "target-crouching-general-tap-jump-off-crawl-max-speed",
      "target-crouching-general-tap-jump-off-uncrouch",
      "target-crouching-general-tap-jump-on-short-hop",
      "target-crouching-general-tap-jump-on-full-hop",
      "target-crouching-general-tap-jump-on-crawl",
      "target-crouching-general-tap-jump-on-crawl-max-speed",
      "target-aerial-general-tap-jump-off-fast-fall-eligible",
      "target-aerial-general-tap-jump-off-dont-catch-ledge",
      "target-aerial-general-tap-jump-off-platform-fallthrough",
      "target-aerial-general-tap-jump-on-aerial-jump",
      "target-aerial-general-tap-jump-on-fast-fall-eligible",
      "target-aerial-general-tap-jump-on-dont-catch-ledge",
      "target-aerial-general-tap-jump-on-platform-fallthrough",
      "target-strong-right",
      "target-strong-left",
      "target-strong-up",
      "target-strong-down",
      "target-controlled-right-radius",
      "target-controlled-up-radius",
      "target-diagonal-up-right",
      "target-diagonal-down-right",
      "target-horizontal-component-focus",
      "target-vertical-component-focus",
      "target-maximize-horizontal-output",
      "target-maximize-vertical-output",
      "target-semantic-standing-ground-walk",
      "target-semantic-standing-ground-not-dash",
      "target-semantic-standing-platform-drop",
      "target-semantic-standing-ground-short-hop",
      "target-semantic-standing-platform-full-hop",
      "target-semantic-standing-ground-walk-not-dash-compound",
      "target-semantic-standing-platform-drop-compound",
      "target-semantic-standing-ground-short-hop-not-full-hop-compound",
      "target-semantic-standing-platform-full-hop-compound",
      "target-debug-max-radius"
    ]);
  });

  it("keeps no-smash provenance explicit", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const noSmashPreset = buildTargetRequirementPresetViewModels({ dataset })[0];

    if (noSmashPreset === undefined) {
      throw new Error("Expected no-smash target requirement preset.");
    }

    expect(noSmashPreset).toMatchObject({
      id: "target-no-smash-grounded-attack-standing-neutral",
      counts: {
        hardRequirementCount: 5,
        softObjectiveCount: 0,
        sourceBackedSemanticRequirementCount: 5
      }
    });
    expect(noSmashPreset.sourceLabels).toEqual(
      expect.arrayContaining([
        "no_smash_grounded_attacks_standing_neutral_left_stick: No-smash validated semantic exclusion",
        "map_variant_id grounded_attacks.standing.neutral"
      ])
    );
    expect(noSmashPreset.boundaryNotes.join(" ")).toContain(
      "No-smash remains scoped to Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK"
    );
  });

  it("keeps movement presets context-separated", () => {
    const query = buildTargetRequirementPresetQuery({
      datasetId: "test-left-stick",
      presetId: "target-semantic-standing-ground-short-hop-not-full-hop-compound"
    });

    expect(query.hard_constraints).toEqual([
      expect.objectContaining({
        map_variant_id: "grounded_movements.standing.ground.tap_jump_on",
        outcome_label: "Short Hop",
        operator: "EQUALS"
      }),
      expect.objectContaining({
        map_variant_id: "grounded_movements.standing.ground.tap_jump_on",
        outcome_label: "Full Hop",
        operator: "NOT_EQUALS"
      })
    ]);
    expect(
      buildTargetRequirementPresetQuery({
        datasetId: "test-left-stick",
        presetId: "target-semantic-standing-platform-full-hop-compound"
      }).hard_constraints
    ).toEqual([
      expect.objectContaining({
        map_variant_id: "grounded_movements.standing.platform.tap_jump_on",
        outcome_label: "Full Hop"
      })
    ]);
  });

  it("exposes approved crouching movement source-backed targets", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const preset = buildTargetRequirementPresetViewModels({ dataset }).find(
      (candidate) =>
        candidate.id === "target-crouching-general-tap-jump-on-crawl-max-speed"
    );

    expect(preset).toBeDefined();
    expect(preset?.counts).toEqual({
      hardRequirementCount: 1,
      softObjectiveCount: 0,
      sourceBackedSemanticRequirementCount: 1
    });
    expect(preset?.queryPreview.hard_constraints).toEqual([
      expect.objectContaining({
        map_variant_id: "grounded_movements.crouching.general.tap_jump_on",
        outcome_label: "Crawl max speed",
        operator: "EQUALS"
      })
    ]);
    expect(preset?.sourceLabels).toEqual(
      expect.arrayContaining([
        "crouching_grounded_movement_general_tap_jump_on_left_stick: Crouching grounded movement outcome memberships — General",
        "source_id ssbu_left_stick_grounded_movement_crouching_general_tap_jump_on_v0",
        "map_variant_id grounded_movements.crouching.general.tap_jump_on"
      ])
    );
    expect(preset?.boundaryNotes.join(" ")).toContain(
      "Crawl max speed is a source outcome label from workbook/clean fixture normalization, not manual proof or speed verification."
    );
  });

  it("exposes approved aerial movement targets with the fast-fall timing note", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const preset = buildTargetRequirementPresetViewModels({ dataset }).find(
      (candidate) =>
        candidate.id ===
        "target-aerial-general-tap-jump-on-fast-fall-eligible"
    );

    expect(preset).toBeDefined();
    expect(preset?.counts).toEqual({
      hardRequirementCount: 1,
      softObjectiveCount: 0,
      sourceBackedSemanticRequirementCount: 1
    });
    expect(preset?.queryPreview.hard_constraints).toEqual([
      expect.objectContaining({
        map_variant_id: "aerial_movements.general.tap_jump_on",
        outcome_label: "Fast fall eligible",
        operator: "EQUALS"
      })
    ]);
    expect(preset?.sourceLabels).toEqual(
      expect.arrayContaining([
        "aerial_movement_general_tap_jump_on_left_stick: Aerial movement outcome memberships — General",
        "source_id ssbu_left_stick_aerial_movement_general_tap_jump_on_v0",
        "map_variant_id aerial_movements.general.tap_jump_on"
      ])
    );
    expect(preset?.boundaryNotes.join(" ")).toContain(
      "Run Off First 4F is part of the Airborne source qualifier, not a separate movement state family."
    );
    expect(preset?.boundaryNotes.join(" ")).toContain(
      "Platform fallthrough and ledge avoidance depend on holding down. Fast fall also requires a quick downward input while falling."
    );
  });

  it("exposes promoted grounded-attack memberships from dataset artifacts without duplicates", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const presets = listTargetRequirementPresets({ dataset });
    const allText = presets
      .flatMap((preset) => [
        preset.id,
        preset.label,
        preset.description,
        ...preset.boundaryNotes,
        ...preset.hardConstraints.map((constraint) => JSON.stringify(constraint))
      ])
      .join(" ");
    const forwardPresets = presets.filter((preset) =>
      preset.hardConstraints.some(
        (constraint) =>
          constraint.kind === "resolved_outcome" &&
          constraint.operator === "EQUALS" &&
          constraint.map_variant_id === "grounded_attacks.standing.forward"
      )
    );
    const forwardOutcomeLabels = forwardPresets.flatMap((preset) =>
      preset.hardConstraints.flatMap((constraint) =>
        constraint.kind === "resolved_outcome" ? [constraint.outcome_label] : []
      )
    );
    const forwardInclusionPairs = forwardPresets
      .flatMap((preset) =>
        preset.hardConstraints.flatMap((constraint) =>
          constraint.kind === "resolved_outcome" &&
          constraint.operator === "EQUALS"
            ? [`${constraint.map_variant_id}::${constraint.outcome_label}`]
            : []
        )
      )
      .sort((left, right) => left.localeCompare(right));
    const generatedMapVariantIds = presets.flatMap((preset) =>
      preset.hardConstraints.flatMap((constraint) =>
        constraint.kind === "resolved_outcome" ? [constraint.map_variant_id] : []
      )
    );

    expect(allText).not.toMatch(/manual-test|manual evidence/i);
    expect(allText).not.toMatch(/special-vector/i);
    for (const mapVariantId of dashingDashCandidateMapVariantIds) {
      expect(allText).toContain(mapVariantId);
    }
    for (const mapVariantId of dashingEdgeCandidateMapVariantIds) {
      expect(allText).toContain(mapVariantId);
    }
    for (const mapVariantId of dashToRunCandidateMapVariantIds) {
      expect(allText).toContain(mapVariantId);
    }
    expect(allText).toContain(aerialRunOffFirst4fCandidateMapVariantId);
    expect(
      Array.from(
        new Set(
          generatedMapVariantIds.filter((mapVariantId) =>
            mapVariantId.includes("dash_to_run")
          )
        )
      ).sort()
    ).toEqual([...dashToRunCandidateMapVariantIds].sort());
    expect(forwardPresets).toHaveLength(13);
    expect(new Set(forwardOutcomeLabels).size).toBe(13);
    expect(forwardOutcomeLabels).toEqual(expect.arrayContaining([
      "Upward F-Tilt", "Downward F-Tilt", "Upward S-Smash", "Downward S-Smash"
    ]));
    expect(forwardInclusionPairs).toEqual(
      Array.from(new Set(forwardInclusionPairs))
    );
  });

  it("generalizes derived source-backed inclusion generation across promoted families without duplicate visible cards", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const presets = listTargetRequirementPresets({ dataset });
    const derivedPresets = presets.filter((preset) =>
      preset.id.startsWith("target-source-backed-")
    );
    const derivedInclusionPairs = derivedPresets.flatMap((preset) =>
      preset.hardConstraints.flatMap((constraint) =>
        constraint.kind === "resolved_outcome" && constraint.operator === "EQUALS"
          ? [`${constraint.map_variant_id}::${constraint.outcome_label}`]
          : []
      )
    );
    const sourceBackedTargetInclusionPairs = presets
      .filter(
        (preset) =>
          preset.id.startsWith("target-source-backed-") ||
          preset.id.startsWith("target-crouching-") ||
          preset.id.startsWith("target-aerial-")
      )
      .flatMap((preset) =>
        preset.hardConstraints.flatMap((constraint) =>
          constraint.kind === "resolved_outcome" &&
          constraint.operator === "EQUALS"
            ? [`${constraint.map_variant_id}::${constraint.outcome_label}`]
            : []
        )
      );
    const crouchingCrawlPairCount = sourceBackedTargetInclusionPairs.filter(
      (pair) =>
        pair === "grounded_movements.crouching.general.tap_jump_off::Crawl"
    ).length;
    const aerialJumpPairCount = sourceBackedTargetInclusionPairs.filter(
      (pair) => pair === "aerial_movements.general.tap_jump_on::Aerial Jump"
    ).length;
    const walkingTurnaroundPairCount = sourceBackedTargetInclusionPairs.filter(
      (pair) =>
        pair ===
        "grounded_movements.walking.ground.tap_jump_off::Walk / Turnaround"
    ).length;
    const walkingEdgeInclusionPairs = derivedInclusionPairs.filter((pair) =>
      pair.startsWith("grounded_movements.walking.ground.at_edge.") ||
      pair.startsWith("grounded_movements.walking.platform.at_edge.")
    );
    const runningEdgeInclusionPairs = derivedInclusionPairs.filter((pair) =>
      pair.startsWith(runningEdgeCandidateMapVariantId)
    );
    const dashingDashInclusionPairs = derivedInclusionPairs.filter((pair) =>
      pair.startsWith("grounded_movements.dashing.dash.")
    );
    const dashToRunInclusionPairs = derivedInclusionPairs.filter((pair) =>
      pair.startsWith("grounded_movements.dashing.dash_to_run.")
    );
    const aerialRunOffInclusionPairs = derivedInclusionPairs.filter((pair) =>
      pair.startsWith(aerialRunOffFirst4fCandidateMapVariantId)
    );

    expect(
      derivedPresets.some((preset) =>
        preset.hardConstraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id.startsWith("grounded_attacks.")
        )
      )
    ).toBe(true);
    expect(
      derivedPresets.some((preset) =>
        preset.hardConstraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id.startsWith("grounded_movements.")
        )
      )
    ).toBe(true);
    expect(
      derivedPresets.some((preset) =>
        preset.hardConstraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id.startsWith("aerial_movements.")
        )
      )
    ).toBe(true);
    expect(
      derivedPresets.some((preset) =>
        preset.hardConstraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id === "grounded_attacks.standing.neutral"
        )
      )
    ).toBe(false);
    expect(crouchingCrawlPairCount).toBe(1);
    expect(aerialJumpPairCount).toBe(1);
    expect(walkingTurnaroundPairCount).toBe(1);
    expect(walkingEdgeInclusionPairs).toHaveLength(17);
    expect(walkingEdgeInclusionPairs).toEqual(
      Array.from(new Set(walkingEdgeInclusionPairs))
    );
    expect(runningEdgeInclusionPairs).toEqual([
      `${runningEdgeCandidateMapVariantId}::Buffered Coyote Jump`,
      `${runningEdgeCandidateMapVariantId}::Deadzone`,
      `${runningEdgeCandidateMapVariantId}::Full Hop`,
      `${runningEdgeCandidateMapVariantId}::No Action`,
      `${runningEdgeCandidateMapVariantId}::Run`,
      `${runningEdgeCandidateMapVariantId}::Run-Turnaround`,
      `${runningEdgeCandidateMapVariantId}::Short Hop`
    ]);
    expect(dashingDashInclusionPairs).toEqual([
      "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on::Buffered Coyote Jump",
      "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on::Dash",
      "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on::Deadzone",
      "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on::Full Hop",
      "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on::No Action",
      "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on::Short Hop",
      "grounded_movements.dashing.dash.f15.tap_jump_off::Dash",
      "grounded_movements.dashing.dash.f15.tap_jump_off::Deadzone",
      "grounded_movements.dashing.dash.f15.tap_jump_off::No Action",
      "grounded_movements.dashing.dash.f15.tap_jump_on::Dash",
      "grounded_movements.dashing.dash.f15.tap_jump_on::Deadzone",
      "grounded_movements.dashing.dash.f15.tap_jump_on::Full Hop",
      "grounded_movements.dashing.dash.f15.tap_jump_on::No Action",
      "grounded_movements.dashing.dash.f15.tap_jump_on::Short Hop",
      "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on::Buffered Coyote Jump",
      "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on::Dash",
      "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on::Deadzone",
      "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on::Full Hop",
      "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on::No Action",
      "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on::Short Hop",
      "grounded_movements.dashing.dash.f16_onward.tap_jump_off::Dash",
      "grounded_movements.dashing.dash.f16_onward.tap_jump_off::Deadzone",
      "grounded_movements.dashing.dash.f16_onward.tap_jump_off::No Action",
      "grounded_movements.dashing.dash.f16_onward.tap_jump_on::Dash",
      "grounded_movements.dashing.dash.f16_onward.tap_jump_on::Deadzone",
      "grounded_movements.dashing.dash.f16_onward.tap_jump_on::Full Hop",
      "grounded_movements.dashing.dash.f16_onward.tap_jump_on::No Action",
      "grounded_movements.dashing.dash.f16_onward.tap_jump_on::Short Hop"
    ]);
    expect(dashToRunInclusionPairs).toHaveLength(45);
    expect(
      new Set(dashToRunInclusionPairs.map((pair) => pair.split("::")[0]))
    ).toEqual(new Set(dashToRunCandidateMapVariantIds));
    expect(dashToRunInclusionPairs).toEqual(
      expect.arrayContaining([
        "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on::Dash to Run",
        "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_off::Dash to Run",
        "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_on::Run"
      ])
    );
    expect(aerialRunOffInclusionPairs).toEqual([
      `${aerialRunOffFirst4fCandidateMapVariantId}::Aerial Jump`,
      `${aerialRunOffFirst4fCandidateMapVariantId}::Coyote Jump`,
      `${aerialRunOffFirst4fCandidateMapVariantId}::Deadzone`,
      `${aerialRunOffFirst4fCandidateMapVariantId}::Don't catch ledge`,
      `${aerialRunOffFirst4fCandidateMapVariantId}::Fast fall eligible`,
      `${aerialRunOffFirst4fCandidateMapVariantId}::No Action`,
      `${aerialRunOffFirst4fCandidateMapVariantId}::Platform fallthrough`
    ]);
    expect(new Set(derivedInclusionPairs).size).toBe(derivedInclusionPairs.length);
  });

  it("generates visible source-backed targets for every promoted movement family in state order", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const presets = listTargetRequirementPresets({ dataset });
    const labelsByFamily = new Map<string, string[]>([
      ["standing", []],
      ["walking", []],
      ["crouching", []],
      ["running", []],
      ["dashing", []],
      ["aerial", []]
    ]);

    for (const preset of presets) {
      for (const constraint of preset.hardConstraints) {
        if (constraint.kind !== "resolved_outcome") {
          continue;
        }

        if (constraint.map_variant_id.startsWith("grounded_movements.standing.")) {
          labelsByFamily.get("standing")?.push(preset.label);
        }
        if (constraint.map_variant_id.startsWith("grounded_movements.walking.")) {
          labelsByFamily.get("walking")?.push(preset.label);
        }
        if (constraint.map_variant_id.startsWith("grounded_movements.crouching.")) {
          labelsByFamily.get("crouching")?.push(preset.label);
        }
        if (constraint.map_variant_id.startsWith("grounded_movements.running.")) {
          labelsByFamily.get("running")?.push(preset.label);
        }
        if (constraint.map_variant_id.startsWith("grounded_movements.dashing.")) {
          labelsByFamily.get("dashing")?.push(preset.label);
        }
        if (constraint.map_variant_id.startsWith("aerial_movements.")) {
          labelsByFamily.get("aerial")?.push(preset.label);
        }
      }
    }

    expect(labelsByFamily.get("standing")?.length).toBeGreaterThan(0);
    expect(labelsByFamily.get("walking")?.length).toBeGreaterThan(0);
    expect(labelsByFamily.get("crouching")?.length).toBeGreaterThan(0);
    expect(labelsByFamily.get("running")?.length).toBeGreaterThan(0);
    expect(labelsByFamily.get("dashing")?.length).toBeGreaterThan(0);
    expect(labelsByFamily.get("aerial")?.length).toBeGreaterThan(0);
    expect(labelsByFamily.get("walking")).toEqual(
      expect.arrayContaining([
        "Walking / Ground (Tap Jump Off): Walk / Turnaround",
        "Walking / Platform (Tap Jump Off): Platform drop",
        "Walking / Ground: Short Hop",
        "Walking / Platform: Platform drop",
        "Walking / Ground - At The Edge: Walk / Turnaround",
        "Walking / Platform - At The Edge: Platform drop"
      ])
    );
    expect(labelsByFamily.get("standing")).toEqual(
      expect.arrayContaining([
        "Standing / Teeter (Tap Jump Off): Walk / Walk - Teeter / Turnaround",
        "Standing / Teeter: Short Hop"
      ])
    );
    expect(labelsByFamily.get("running")).toEqual(
      expect.arrayContaining([
        "Running / General (At The Edge): Buffered Coyote Jump",
        "Running / General (At The Edge): Run-Turnaround"
      ])
    );
    expect(labelsByFamily.get("dashing")).toEqual(
      expect.arrayContaining([
        "Dashing / Dash / F15 (Tap Jump Off): Dash",
        "Dashing / Dash / F16 Onward (No Tap Jump): No Action",
        "Dashing / Dash / F15: Full Hop",
        "Dashing / Dash / F15 (At The Edge): Full Hop",
        "Dashing / Dash / F16 Onward: Short Hop",
        "Dashing / Dash / F16 Onward (At The Edge): Buffered Coyote Jump",
        "Dashing / Dash to Run / F2 to F6 (Tap Jump Off): Dash to Run",
        "Dashing / Dash to Run / F2 to F6 (At The Edge): Buffered Coyote Jump",
        "Dashing / Dash to Run / Run Transition: Run"
      ])
    );
    expect(labelsByFamily.get("aerial")).toEqual(
      expect.arrayContaining([
        "Aerial / Run Off First 4F: Aerial Jump",
        "Aerial / Run Off First 4F: Coyote Jump",
        "Aerial / Run Off First 4F: Fast fall eligible"
      ])
    );
  });

  it("exposes promoted Teeter, Running edge, Dashing edge, Dash-to-run, and Aerial Run Off presets", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const presets = listTargetRequirementPresets({ dataset });
    expect(
      dataset
        .getSemanticSourceCandidates()
        .filter((candidate) => candidate.promotion_status === "not_promoted")
        .map((candidate) => candidate.map_variant_id)
        .sort()
    ).toEqual([]);
    const generatedRuntimeText = presets
      .flatMap((preset) => [
        preset.id,
        preset.label,
        preset.description,
        ...preset.boundaryNotes,
        ...preset.sourceReferences.flatMap((reference) => [
          reference.registryId ?? "",
          reference.sourceId ?? "",
          reference.mapVariantId ?? "",
          reference.edgeContext === undefined
            ? ""
            : `edge_context: ${reference.edgeContext}`,
          reference.dashContext === undefined
            ? ""
            : `dash_context: ${reference.dashContext}`,
          reference.airContext === undefined
            ? ""
            : `air_context: ${reference.airContext}`,
          reference.frameWindow === undefined
            ? ""
            : `frame_window: ${reference.frameWindow}`,
          reference.tapJump === undefined
            ? ""
            : `tap_jump: ${reference.tapJump}`
        ]),
        ...preset.hardConstraints.flatMap((constraint) =>
          constraint.kind === "resolved_outcome"
            ? [constraint.constraint_id, constraint.map_variant_id]
            : []
        )
      ])
      .join("\n");

    expect(generatedRuntimeText).toContain(
      "grounded_movements.walking.ground.at_edge.tap_jump_on"
    );
    expect(generatedRuntimeText).toContain(
      "grounded_movements.walking.platform.at_edge.tap_jump_on"
    );
    expect(generatedRuntimeText).toContain(runningEdgeCandidateMapVariantId);
    expect(generatedRuntimeText).toContain(
      "grounded_movements.standing.teeter.tap_jump_off"
    );
    expect(generatedRuntimeText).toContain(
      "grounded_movements.standing.teeter.tap_jump_on"
    );
    expect(generatedRuntimeText).toContain("edge_context: TEETER");
    expect(generatedRuntimeText).toContain(
      "Walk / Walk - Teeter / Turnaround"
    );
    for (const mapVariantId of dashingDashCandidateMapVariantIds) {
      expect(generatedRuntimeText).toContain(mapVariantId);
    }
    for (const mapVariantId of dashingEdgeCandidateMapVariantIds) {
      expect(generatedRuntimeText).toContain(mapVariantId);
    }
    for (const mapVariantId of dashToRunCandidateMapVariantIds) {
      expect(generatedRuntimeText).toContain(mapVariantId);
    }
    expect(generatedRuntimeText).toContain(aerialRunOffFirst4fCandidateMapVariantId);
    expect(generatedRuntimeText).toContain("dash_context: DASH");
    expect(generatedRuntimeText).toContain("dash_context: DASH_TO_RUN");
    expect(generatedRuntimeText).toContain("air_context: RUN_OFF_FIRST_4F");
    expect(generatedRuntimeText).toContain("edge_context: AT_EDGE");
    expect(generatedRuntimeText).toContain("frame_window: F15");
    expect(generatedRuntimeText).toContain("frame_window: F16_ONWARD");
    expect(generatedRuntimeText).toContain("frame_window: F2_TO_F6");
    expect(generatedRuntimeText).toContain("frame_window: F7_TO_RUN_TRANSITION_1");
    expect(generatedRuntimeText).toContain("frame_window: RUN_TRANSITION");
    expect(generatedRuntimeText).toContain("tap_jump: OFF");
    expect(generatedRuntimeText).toContain("tap_jump: ON");
    expect(generatedRuntimeText).not.toMatch(/dash_context: RUN_OFF_FIRST_4F/i);
  });

  it("builds Dashing Dash derived queries as EQUALS resolved-outcome constraints with boundary metadata", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const dashingPreset = listTargetRequirementPresets({ dataset }).find(
      (preset) =>
        preset.id.startsWith("target-source-backed-") &&
        preset.hardConstraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id ===
              "grounded_movements.dashing.dash.f16_onward.tap_jump_on" &&
            constraint.outcome_label === "Dash"
        )
    );
    if (dashingPreset === undefined) {
      throw new Error("Expected derived Dashing Dash source-backed preset.");
    }

    const query = buildTargetRequirementPresetQuery({
      datasetId: dataset.datasetId,
      presetId: dashingPreset.id,
      dataset
    });
    const resolvedConstraint = query.hard_constraints[0];

    expect(query.target_direction_key).toBe(5);
    expect(dashingPreset.label).toBe("Dashing / Dash / F16 Onward: Dash");
    expect(dashingPreset.sourceReferences[0]).toMatchObject({
      dashContext: "DASH",
      frameWindow: "F16_ONWARD",
      tapJump: "ON"
    });
    expect(dashingPreset.boundaryNotes.join(" ")).toContain(
      "Dashing source maps describe final resolved outcomes within the named Dashing / Dash source context and frame window only."
    );
    expect(dashingPreset.boundaryNotes.join(" ")).toContain(
      "Dashing / Dash source maps do not model entering Dash state, generic Dash behavior across all frames, Dash-to-run transition behavior"
    );
    expect(dashingPreset.boundaryNotes.join(" ")).toContain(
      "Non-edge Dashing targets remain distinct from the Dashing edge targets promoted for at-edge source contexts."
    );
    expect(resolvedConstraint).toMatchObject({
      kind: "resolved_outcome",
      map_variant_id: "grounded_movements.dashing.dash.f16_onward.tap_jump_on",
      outcome_label: "Dash",
      operator: "EQUALS"
    });
  });

  it("builds Dashing edge derived queries with edge context references", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const edgePreset = listTargetRequirementPresets({ dataset }).find(
      (preset) =>
        preset.id.startsWith("target-source-backed-") &&
        preset.hardConstraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id ===
              "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on" &&
            constraint.outcome_label === "Buffered Coyote Jump"
        )
    );
    if (edgePreset === undefined) {
      throw new Error("Expected derived Dashing edge source-backed preset.");
    }

    const query = buildTargetRequirementPresetQuery({
      datasetId: dataset.datasetId,
      presetId: edgePreset.id,
      dataset
    });
    const resolvedConstraint = query.hard_constraints[0];

    expect(query.target_direction_key).toBe(6);
    expect(edgePreset.label).toBe(
      "Dashing / Dash / F16 Onward (At The Edge): Buffered Coyote Jump"
    );
    expect(edgePreset.sourceReferences[0]).toMatchObject({
      dashContext: "DASH",
      edgeContext: "AT_EDGE",
      frameWindow: "F16_ONWARD",
      tapJump: "ON"
    });
    expect(edgePreset.boundaryNotes.join(" ")).toContain(
      "Dashing edge targets stay within the named Dashing / Dash at-edge source context and frame window only."
    );
    expect(edgePreset.boundaryNotes.join(" ")).toContain("edge_context: AT_EDGE");
    expect(edgePreset.boundaryNotes.join(" ")).toContain(
      "Edge context is part of the source qualifier, not a separate movement state."
    );
    expect(resolvedConstraint).toMatchObject({
      kind: "resolved_outcome",
      map_variant_id:
        "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on",
      outcome_label: "Buffered Coyote Jump",
      operator: "EQUALS"
    });
  });

  it("builds Dash-to-run derived queries under Dashing movement without changing query shape", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const dashToRunPreset = listTargetRequirementPresets({ dataset }).find(
      (preset) =>
        preset.id.startsWith("target-source-backed-") &&
        preset.hardConstraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id ===
              "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on" &&
            constraint.outcome_label === "Dash to Run"
        )
    );
    if (dashToRunPreset === undefined) {
      throw new Error("Expected derived Dash-to-run source-backed preset.");
    }

    const query = buildTargetRequirementPresetQuery({
      datasetId: dataset.datasetId,
      presetId: dashToRunPreset.id,
      dataset
    });
    const resolvedConstraint = query.hard_constraints[0];

    expect(query.soft_objectives).toEqual([]);
    expect(dashToRunPreset.label).toBe(
      "Dashing / Dash to Run / F2 to F6 (At The Edge): Dash to Run"
    );
    expect(dashToRunPreset.sourceReferences[0]).toMatchObject({
      dashContext: "DASH_TO_RUN",
      edgeContext: "AT_EDGE",
      frameWindow: "F2_TO_F6",
      tapJump: "ON"
    });
    expect(dashToRunPreset.boundaryNotes.join(" ")).toContain(
      "Dash-to-run source maps describe final resolved outcomes within the named Dashing / Dash to Run source context"
    );
    expect(dashToRunPreset.boundaryNotes.join(" ")).toContain(
      "Dash-to-run source maps remain distinct from Dashing / Dash source maps."
    );
    expect(dashToRunPreset.boundaryNotes.join(" ")).toContain(
      "dash_context: DASH_TO_RUN"
    );
    expect(resolvedConstraint).toMatchObject({
      kind: "resolved_outcome",
      map_variant_id:
        "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on",
      outcome_label: "Dash to Run",
      operator: "EQUALS"
    });
  });

  it("excludes semantic sources without currently-promoted semantic_source_candidates references", () => {
    const bundle = createCommittedSemanticParsedDatasetBundle();
    const semanticSources = structuredClone(
      bundle.semanticSources
    ) as SemanticSourcesArtifact;
    const semanticMemberships = structuredClone(
      bundle.semanticMemberships
    ) as SemanticMembershipsArtifact;
    const sourceTemplate = semanticSources.semantic_sources.find(
      (source) => source.registry_id === "grounded_attacks_standing_forward_left_stick"
    );
    const membershipTemplate = semanticMemberships.semantic_memberships.find(
      (membership) =>
        membership.registry_id === "grounded_attacks_standing_forward_left_stick"
    );

    if (sourceTemplate === undefined || membershipTemplate === undefined) {
      throw new Error("Expected grounded attack forward source/membership template.");
    }

    const unpromotedRegistryId = "grounded_attacks_standing_unpromoted_left_stick";
    const unpromotedSourceId =
      "ssbu_left_stick_grounded_attack_standing_unpromoted_outcomes_v0";
    semanticSources.semantic_sources.push({
      ...sourceTemplate,
      registry_id: unpromotedRegistryId,
      source_id: unpromotedSourceId,
      requirement_label: "Test grounded attack unpromoted outcome memberships",
      map_variant_id: "grounded_attacks.standing.forward",
      map_variant_label: "Standing / 6 - Forward",
      map_variant_header: "6 - Forward",
      scope: "Grounded Attacks / Standing / 6 - Forward / LEFT_STICK",
      source_variant: "6 - Forward"
    });
    semanticMemberships.semantic_memberships.push({
      ...membershipTemplate,
      membership_id: `${unpromotedRegistryId}.unpromoted_only.v1`,
      registry_id: unpromotedRegistryId,
      source_id: unpromotedSourceId,
      source_outcome_label: "Unpromoted Only",
      source_artifact: {
        ...membershipTemplate.source_artifact,
        registry_id: unpromotedRegistryId,
        source_id: unpromotedSourceId
      }
    });

    const semanticArtifactAudit = structuredClone(
      bundle.semanticArtifactAudit
    ) as {
      promoted_semantic_source_count: number;
      promoted_semantic_membership_count: number;
      promoted_source_keys: Array<{ registry_id: string; source_id: string }>;
    };
    semanticArtifactAudit.promoted_semantic_source_count =
      semanticSources.semantic_sources.length;
    semanticArtifactAudit.promoted_semantic_membership_count =
      semanticMemberships.semantic_memberships.length;
    semanticArtifactAudit.promoted_source_keys.push({
      registry_id: unpromotedRegistryId,
      source_id: unpromotedSourceId
    });
    semanticArtifactAudit.promoted_source_keys.sort((left, right) => {
      const leftKey = `${left.registry_id}\u0000${left.source_id}`;
      const rightKey = `${right.registry_id}\u0000${right.source_id}`;
      return leftKey < rightKey ? -1 : leftKey > rightKey ? 1 : 0;
    });

    const dataset = loadIndexedDatasetBundle({
      ...bundle,
      semanticSources,
      semanticMemberships,
      semanticArtifactAudit
    });
    const presets = listTargetRequirementPresets({ dataset });

    expect(
      presets.some((preset) =>
        preset.hardConstraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id === "grounded_attacks.standing.forward" &&
            constraint.outcome_label === "Unpromoted Only"
        )
      )
    ).toBe(false);
  });

  it("exposes promoted running-general contexts in derived source-backed preset generation", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const presets = listTargetRequirementPresets({ dataset });
    const runningVariantIds = new Set([
      "grounded_movements.running.general.tap_jump_off",
      "grounded_movements.running.general.tap_jump_on",
      runningEdgeCandidateMapVariantId
    ]);

    expect(
      presets.some((preset) =>
        preset.hardConstraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            runningVariantIds.has(constraint.map_variant_id)
        )
      )
    ).toBe(true);
    expect(
      presets.some(
        (preset) =>
          /running\s*\/\s*general/i.test(preset.label) ||
          /running\s*\/\s*general/i.test(preset.description)
      )
    ).toBe(true);
    expect(
      presets.some((preset) =>
        preset.hardConstraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id ===
              "grounded_movements.running.general.at_edge.tap_jump_on"
        )
      )
    ).toBe(true);
    expect(
      presets.some((preset) =>
        preset.hardConstraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id.startsWith("grounded_movements.walking.")
        )
      )
    ).toBe(true);
  });

  it("exposes promoted Walking contexts with edge qualifiers and fused labels in derived source-backed preset generation", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const presets = listTargetRequirementPresets({ dataset });
    const walkingPresets = presets.filter((preset) =>
      preset.hardConstraints.some(
        (constraint) =>
          constraint.kind === "resolved_outcome" &&
          constraint.map_variant_id.startsWith("grounded_movements.walking.")
      )
    );
    const walkingOutcomeLabels = walkingPresets.flatMap((preset) =>
      preset.hardConstraints.flatMap((constraint) =>
        constraint.kind === "resolved_outcome" ? [constraint.outcome_label] : []
      )
    );
    const fusedPreset = walkingPresets.find((preset) =>
      preset.hardConstraints.some(
        (constraint) =>
          constraint.kind === "resolved_outcome" &&
          constraint.map_variant_id ===
            "grounded_movements.walking.ground.tap_jump_off" &&
          constraint.outcome_label === "Walk / Turnaround"
      )
    );
    const edgePreset = walkingPresets.find((preset) =>
      preset.hardConstraints.some(
        (constraint) =>
          constraint.kind === "resolved_outcome" &&
          constraint.map_variant_id ===
            "grounded_movements.walking.ground.at_edge.tap_jump_on" &&
          constraint.outcome_label === "Walk / Turnaround"
      )
    );

    expect(walkingPresets.length).toBe(43);
    expect(fusedPreset).toBeDefined();
    expect(fusedPreset?.label).toContain("Walking / Ground (Tap Jump Off)");
    expect(fusedPreset?.boundaryNotes.join(" ")).toContain(
      "Walking source maps describe final resolved outcomes within the named Walking context; they do not model entering Walking state."
    );
    expect(fusedPreset?.boundaryNotes.join(" ")).toContain(
      "Walking edge targets stay scoped to edge-marked Walking source maps only; they do not model ledge mechanics, generic edge eligibility, or Teeter behavior."
    );
    expect(fusedPreset?.boundaryNotes.join(" ")).toContain(
      "Walk / Turnaround is an approved Walking-only fused source outcome label for same-color source rows."
    );
    expect(edgePreset).toBeDefined();
    expect(edgePreset?.label).toContain("Walking / Ground - At The Edge");
    expect(edgePreset?.sourceReferences[0]?.edgeContext).toBe("AT_EDGE");
    expect(edgePreset?.boundaryNotes.join(" ")).toContain("edge_context: AT_EDGE");
    expect(walkingOutcomeLabels).toContain("Walk / Turnaround");
    expect(walkingOutcomeLabels).not.toContain("Walk");
    expect(walkingOutcomeLabels).not.toContain("Turnaround");
    expect(
      walkingPresets.some((preset) =>
        preset.hardConstraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            /teeter|dashing|dash[_-]?to[_-]?run|running.*at_edge/i.test(
              constraint.map_variant_id
            )
        )
      )
    ).toBe(false);
  });

  it("builds grounded attack derived queries as EQUALS resolved-outcome constraints with forward direction defaults", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const forwardPreset = listTargetRequirementPresets({ dataset }).find(
      (preset) =>
        preset.id.startsWith("target-source-backed-") &&
        preset.hardConstraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id === "grounded_attacks.standing.forward" &&
            constraint.outcome_label === "F-Tilt"
        )
    );
    if (forwardPreset === undefined) {
      throw new Error("Expected derived forward grounded attack source-backed preset.");
    }

    const query = buildTargetRequirementPresetQuery({
      datasetId: dataset.datasetId,
      presetId: forwardPreset.id,
      dataset
    });
    const resolvedConstraint = query.hard_constraints[0];

    expect(query.target_direction_key).toBe(6);
    expect(resolvedConstraint).toMatchObject({
      kind: "resolved_outcome",
      map_variant_id: "grounded_attacks.standing.forward",
      outcome_label: "F-Tilt",
      operator: "EQUALS"
    });
  });

  it("builds Walking edge derived queries as EQUALS resolved-outcome constraints with edge context references", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const edgePreset = listTargetRequirementPresets({ dataset }).find(
      (preset) =>
        preset.id.startsWith("target-source-backed-") &&
        preset.hardConstraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id ===
              "grounded_movements.walking.ground.at_edge.tap_jump_on" &&
            constraint.outcome_label === "Walk / Turnaround"
        )
    );
    if (edgePreset === undefined) {
      throw new Error("Expected derived Walking edge source-backed preset.");
    }

    const query = buildTargetRequirementPresetQuery({
      datasetId: dataset.datasetId,
      presetId: edgePreset.id,
      dataset
    });
    const resolvedConstraint = query.hard_constraints[0];

    expect(query.target_direction_key).toBe(4);
    expect(edgePreset.sourceReferences[0]?.edgeContext).toBe("AT_EDGE");
    expect(resolvedConstraint).toMatchObject({
      kind: "resolved_outcome",
      map_variant_id: "grounded_movements.walking.ground.at_edge.tap_jump_on",
      outcome_label: "Walk / Turnaround",
      operator: "EQUALS"
    });
  });

  it("builds Running edge derived queries as EQUALS resolved-outcome constraints with edge context references", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const edgePreset = listTargetRequirementPresets({ dataset }).find(
      (preset) =>
        preset.id.startsWith("target-source-backed-") &&
        preset.hardConstraints.some(
          (constraint) =>
            constraint.kind === "resolved_outcome" &&
            constraint.map_variant_id === runningEdgeCandidateMapVariantId &&
            constraint.outcome_label === "Run-Turnaround"
        )
    );
    if (edgePreset === undefined) {
      throw new Error("Expected derived Running edge source-backed preset.");
    }

    const query = buildTargetRequirementPresetQuery({
      datasetId: dataset.datasetId,
      presetId: edgePreset.id,
      dataset
    });
    const resolvedConstraint = query.hard_constraints[0];

    expect(query.target_direction_key).toBe(3);
    expect(edgePreset.label).toContain("Running / General (At The Edge)");
    expect(edgePreset.sourceReferences[0]?.edgeContext).toBe("AT_EDGE");
    expect(edgePreset.boundaryNotes.join(" ")).toContain("edge_context: AT_EDGE");
    expect(edgePreset.boundaryNotes.join(" ")).toContain(
      "do not model ledge-grab behavior, entering Running state, dash-to-run transition/history, or generic edge-state behavior"
    );
    expect(resolvedConstraint).toMatchObject({
      kind: "resolved_outcome",
      map_variant_id: runningEdgeCandidateMapVariantId,
      outcome_label: "Run-Turnaround",
      operator: "EQUALS"
    });
  });

  it("reports deterministic hard soft and source-backed counts", () => {
    const dataset = createCommittedSemanticIndexedDataset();
    const countsById = new Map(
      buildTargetRequirementPresetViewModels({ dataset }).map((preset) => [
        preset.id,
        preset.counts
      ])
    );

    expect(countsById.get("target-controlled-right-radius")).toEqual({
      hardRequirementCount: 3,
      softObjectiveCount: 1,
      sourceBackedSemanticRequirementCount: 0
    });
    expect(countsById.get("target-semantic-standing-ground-walk-not-dash-compound")).toEqual({
      hardRequirementCount: 2,
      softObjectiveCount: 0,
      sourceBackedSemanticRequirementCount: 2
    });
    expect(countsById.get("target-crouching-general-tap-jump-off-crawl")).toEqual({
      hardRequirementCount: 1,
      softObjectiveCount: 0,
      sourceBackedSemanticRequirementCount: 1
    });
    expect(countsById.get("target-debug-max-radius")).toEqual({
      hardRequirementCount: 0,
      softObjectiveCount: 1,
      sourceBackedSemanticRequirementCount: 0
    });
  });

  it("degrades source-backed labels gracefully when dataset semantic artifacts are unavailable", () => {
    const dataset = createIndexedDataset();
    const noSmashPreset = buildTargetRequirementPresetViewModels({ dataset })[0]!;
    const movementPreset = buildTargetRequirementPresetViewModels({ dataset }).find(
      (preset) => preset.id === "target-semantic-standing-ground-walk"
    )!;

    expect(noSmashPreset.counts.sourceBackedSemanticRequirementCount).toBe(5);
    expect(movementPreset.sourceLabels).toEqual([
      "grounded_movements.standing.ground.tap_jump_off: source-backed registry entry unavailable in dataset"
    ]);
  });

  it("applies no-smash and numeric presets through existing pro query state", () => {
    const noSmashState = buildProQueryStateFromTargetRequirementPreset(
      "target-no-smash-grounded-attack-standing-neutral"
    );
    expect(noSmashState.targetDirection).toBe(5);
    expect(noSmashState.hardConstraints.resolvedOutcome).toMatchObject({
      enabled: true,
      mapVariantId: "grounded_attacks.standing.neutral",
      operator: "NOT_EQUALS"
    });
    expect(noSmashState.hardConstraints.additionalResolvedOutcomes).toHaveLength(4);

    const numericState = buildProQueryStateFromTargetRequirementPreset(
      "target-controlled-right-radius"
    );
    expect(
      numericState.hardConstraints.scalarMetricRanges.angle_from_horizontal_deg
    ).toEqual({
      min: "-20",
      max: "20"
    });
    expect(numericState.hardConstraints.effectiveRanges.effective_x).toEqual({
      min: "1",
      max: ""
    });
    expect(
      numericState.hardConstraints.scalarMetricRanges.capped_l2_output_magnitude
    ).toEqual({
      min: "90",
      max: "110"
    });
    expect(numericState.hardConstraints.effectiveRanges.radius_value).toEqual({
      min: "",
      max: ""
    });
    expect(numericState.objectives[0]).toMatchObject({
      enabled: true,
      goal: "TARGET",
      effectiveField: "radius_value",
      targetValue: "100"
    });
  });
});
