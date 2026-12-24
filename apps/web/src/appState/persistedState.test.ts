import { loadIndexedDatasetBundle, type IndexedDataset } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import {
  createDefaultProfile,
  exportProfileJson,
  importProfileJson,
  upsertProfileAssignment
} from "../profile";
import { createParsedDatasetBundle } from "../test/datasetFixtures";
import {
  buildDefaultPersistedAppState,
  getPersistedAppStateStorageKey,
  loadPersistedAppState,
  repairPersistedAppState,
  repairSemanticOverlayState,
  savePersistedAppState,
  type PersistedAppStateV1,
  type StorageLike
} from ".";

describe("persisted app state", () => {
  it("loads defaults when saved state is missing", () => {
    const dataset = createSemanticDataset();
    const result = loadPersistedAppState(dataset, new MemoryStorage());

    expect(result.loadedFromStorage).toBe(false);
    expect(result.state.dataset_id).toBe("test-left-stick");
    expect(result.state.profile.modifiers).toHaveLength(1);
    expect(result.state.selected_direction_key).toBe(6);
    expect(result.state.semantic_overlay.mapVariantId).toBe("movement.ground");
  });

  it("loads valid saved state", () => {
    const dataset = createSemanticDataset();
    const storage = new MemoryStorage();
    const profile = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      directionKey: 8,
      rawCoord: {
        raw_x: 128,
        raw_y: 128
      }
    });
    const state: PersistedAppStateV1 = {
      ...buildDefaultPersistedAppState(dataset),
      profile,
      active_modifier_id: "modifier-1",
      selected_direction_key: 8,
      workflow_mode: "pro",
      overlay_layers: {
        profileAssignments: false,
        selectedDirection: true,
        activeCandidate: false,
        feasibleCandidates: true
      },
      semantic_overlay: {
        visible: true,
        mapVariantId: "attack.forward",
        includedOutcomeLabels: ["F-Tilt"],
        opacity: 0.4
      }
    };

    storage.setItem(getPersistedAppStateStorageKey(dataset.datasetId), JSON.stringify(state));

    const result = loadPersistedAppState(dataset, storage);

    expect(result.loadedFromStorage).toBe(true);
    expect(result.state.profile).toEqual(profile);
    expect(result.state.selected_direction_key).toBe(8);
    expect(result.state.workflow_mode).toBe("pro");
    expect(result.state.overlay_layers.feasibleCandidates).toBe(true);
    expect(result.state.semantic_overlay).toMatchObject({
      mapVariantId: "attack.forward",
      includedOutcomeLabels: ["F-Tilt"],
      opacity: 0.4
    });
  });

  it("ignores malformed JSON", () => {
    const dataset = createSemanticDataset();
    const storage = new MemoryStorage();
    storage.setItem(getPersistedAppStateStorageKey(dataset.datasetId), "{not json");

    const result = loadPersistedAppState(dataset, storage);

    expect(result.loadedFromStorage).toBe(false);
    expect(result.repairs).toContain("Ignored malformed saved app state.");
  });

  it("keeps neutral Profile JSON distinct from app-local persisted state", () => {
    const dataset = createSemanticDataset();
    const storage = new MemoryStorage();
    const profile = upsertProfileAssignment(createDefaultProfile(dataset.datasetId), {
      directionKey: 5,
      rawCoord: {
        raw_x: 0,
        raw_y: 11
      }
    });

    storage.setItem(
      getPersistedAppStateStorageKey(dataset.datasetId),
      exportProfileJson(profile)
    );

    const result = loadPersistedAppState(dataset, storage);

    expect(result.loadedFromStorage).toBe(false);
    expect(result.state).toEqual(buildDefaultPersistedAppState(dataset));
    expect(result.repairs).toContain("Ignored unsupported saved app state version.");
  });

  it("ignores schema-invalid saved state", () => {
    const dataset = createSemanticDataset();
    const result = repairPersistedAppState(dataset, {
      version: 1,
      dataset_id: dataset.datasetId,
      profile: {
        profile_id: "missing-fields"
      }
    });

    expect(result.accepted).toBe(false);
    expect(result.repairs).toContain("Ignored saved app state with an invalid profile.");
  });

  it("ignores wrong dataset ids", () => {
    const dataset = createSemanticDataset();
    const result = repairPersistedAppState(dataset, {
      ...buildDefaultPersistedAppState(dataset),
      dataset_id: "other-dataset"
    });

    expect(result.accepted).toBe(false);
    expect(result.state.profile.dataset_id).toBe(dataset.datasetId);
  });

  it("repairs zero-modifier profiles and stale active modifiers", () => {
    const dataset = createSemanticDataset();
    const state = buildDefaultPersistedAppState(dataset);
    const result = repairPersistedAppState(dataset, {
      ...state,
      profile: {
        ...state.profile,
        modifiers: []
      },
      active_modifier_id: "missing"
    });

    expect(result.accepted).toBe(true);
    expect(result.state.profile.modifiers).toHaveLength(1);
    expect(result.state.active_modifier_id).toBe("modifier-1");
    expect(result.repairs).toContain("Repaired saved profile with no modifiers.");
    expect(result.repairs).toContain("Repaired stale active modifier.");
  });

  it("repairs semantic map, outcome filters, direction, and opacity", () => {
    const dataset = createSemanticDataset();
    const state = buildDefaultPersistedAppState(dataset);
    const result = repairPersistedAppState(dataset, {
      ...state,
      selected_direction_key: 10,
      semantic_overlay: {
        visible: true,
        mapVariantId: "missing-map",
        includedOutcomeLabels: ["Walk", "Missing outcome"],
        opacity: 2
      }
    });

    expect(result.state.selected_direction_key).toBe(6);
    expect(result.state.semantic_overlay.mapVariantId).toBe("movement.ground");
    expect(result.state.semantic_overlay.includedOutcomeLabels).toEqual(["Walk"]);
    expect(result.state.semantic_overlay.opacity).toBe(0.85);
    expect(result.repairs).toContain("Repaired invalid selected direction.");
    expect(result.repairs).toContain("Repaired unavailable semantic map variant.");
    expect(result.repairs).toContain("Repaired unavailable semantic outcome filters.");
    expect(result.repairs).toContain("Clamped semantic overlay opacity.");
  });

  it("filters stale outcome labels against the selected semantic map variant", () => {
    const dataset = createSemanticDataset();
    const repaired = repairSemanticOverlayState(dataset, {
      visible: true,
      mapVariantId: "attack.forward",
      includedOutcomeLabels: ["Walk", "F-Tilt"],
      opacity: 0.4
    });

    expect(repaired.state.mapVariantId).toBe("attack.forward");
    expect(repaired.state.includedOutcomeLabels).toEqual(["F-Tilt"]);
    expect(repaired.repairs).toContain(
      "Repaired unavailable semantic outcome filters."
    );
  });

  it("repairs semantic overlay state without saved semantic artifacts", () => {
    const dataset = loadIndexedDatasetBundle(createParsedDatasetBundle());
    const repaired = repairSemanticOverlayState(dataset, {
      visible: true,
      mapVariantId: "missing-map",
      includedOutcomeLabels: ["Walk"],
      opacity: 0.2
    });

    expect(repaired.state.mapVariantId).toBeUndefined();
    expect(repaired.state.includedOutcomeLabels).toEqual([]);
  });

  it("saves and reads a roundtrip state", () => {
    const dataset = createSemanticDataset();
    const storage = new MemoryStorage();
    const state = {
      ...buildDefaultPersistedAppState(dataset),
      selected_direction_key: 5 as const,
      workflow_mode: "pro" as const
    };

    savePersistedAppState(state, storage);

    expect(loadPersistedAppState(dataset, storage).state).toEqual(state);
  });

  it("roundtrips imported neutral Profile JSON through app-local persistence", () => {
    const dataset = createSemanticDataset();
    const storage = new MemoryStorage();
    const imported = importProfileJson(
      JSON.stringify({
        profile_id: "imported-profile",
        profile_format_version: 1,
        controller_family: "rectangle",
        dataset_id: dataset.datasetId,
        modifiers: [
          {
            modifier_id: "modifier-1",
            label: "Modifier 1",
            outputs_by_direction: {
              "5": {
                raw_x: 0,
                raw_y: 11
              },
              "9": {
                raw_x: 255,
                raw_y: 200
              }
            },
            symmetry_mode: "NONE"
          },
          {
            modifier_id: "modifier-2",
            label: "Modifier 2",
            outputs_by_direction: {
              "1": {
                raw_x: 0,
                raw_y: 25
              }
            },
            symmetry_mode: "MIRROR_HORIZONTAL"
          }
        ],
        notes: ["Imported from neutral Profile JSON."]
      })
    );

    expect(imported.status).toBe("success");
    if (imported.status !== "success") {
      throw new Error("expected import success");
    }

    const state: PersistedAppStateV1 = {
      ...buildDefaultPersistedAppState(dataset),
      profile: imported.profile,
      active_modifier_id: "modifier-2",
      selected_direction_key: 5,
      workflow_mode: "pro"
    };

    savePersistedAppState(state, storage);

    const loaded = loadPersistedAppState(dataset, storage);

    expect(loaded.loadedFromStorage).toBe(true);
    expect(loaded.repairs).toEqual([]);
    expect(loaded.state).toEqual(state);
  });
});

class MemoryStorage implements StorageLike {
  readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

function createSemanticDataset(): IndexedDataset {
  return loadIndexedDatasetBundle(
    createParsedDatasetBundle({
      ruleLegends: {
        dataset_id: "test-left-stick",
        rule_legends: [
          makeLegend("movement", "Walk", "#00AA00"),
          makeLegend("movement", "No Action", "#777777"),
          makeLegend("attack", "F-Tilt", "#0000AA"),
          makeLegend("attack", "Jab", "#777777")
        ]
      },
      mapVariants: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        map_variants: [
          makeMapVariant("movement.ground", "movement", "Ground Movement"),
          makeMapVariant("attack.forward", "attack", "Forward Attack")
        ]
      },
      resolvedOutcomeLookups: {
        dataset_id: "test-left-stick",
        input_source: "LEFT_STICK",
        resolved_outcome_lookups: [
          {
            map_variant_id: "movement.ground",
            input_source: "LEFT_STICK",
            strategy: "FIXTURE_EXTRACTED",
            outcomes_by_output_id: {
              "left_stick:test": "Walk"
            },
            raw_overrides: []
          },
          {
            map_variant_id: "attack.forward",
            input_source: "LEFT_STICK",
            strategy: "FIXTURE_EXTRACTED",
            outcomes_by_output_id: {
              "left_stick:test": "F-Tilt"
            },
            raw_overrides: []
          }
        ]
      },
      semanticFixtureResults: {
        dataset_id: "test-left-stick",
        semantic_fixture_results: []
      }
    })
  );
}

function makeLegend(mapFamilyId: string, label: string, colorRgb: string) {
  return {
    map_family_id: mapFamilyId,
    sheet_name: "Standing",
    row: 1,
    label,
    color_rgb: colorRgb
  };
}

function makeMapVariant(
  mapVariantId: string,
  mapFamilyId: string,
  label: string
) {
  return {
    map_variant_id: mapVariantId,
    dataset_id: "test-left-stick",
    label,
    map_family_id: mapFamilyId,
    input_source: "LEFT_STICK",
    context: {
      state_group: "GROUNDED"
    },
    workbook_path: "test.xlsx",
    sheet_name: "Standing",
    png_paths: ["test.png"],
    source_authority: "AUTHORITATIVE_WORKBOOK"
  };
}
