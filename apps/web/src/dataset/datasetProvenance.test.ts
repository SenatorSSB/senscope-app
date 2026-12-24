import { loadIndexedDatasetBundle } from "@senscope/dataset";
import { describe, expect, it } from "vitest";
import {
  createCommittedSemanticIndexedDataset,
  createParsedDatasetBundle,
  createIndexedDataset
} from "../test/datasetFixtures";
import { buildDatasetProvenanceViewModel } from "./datasetProvenance";

describe("buildDatasetProvenanceViewModel", () => {
  it("projects committed semantic dataset provenance and baseline counts", () => {
    const dataset = createCommittedSemanticIndexedDataset();

    const viewModel = buildDatasetProvenanceViewModel(dataset);

    expect(viewModel.dataset.datasetId).toBe("ssbu-13.0.1-gc-left-stick");
    expect(viewModel.semanticBaseline.promotedSourceCount).toEqual({
      availability: "available",
      count: 40
    });
    expect(viewModel.semanticBaseline.promotedMembershipCount).toEqual({
      availability: "available",
      count: 227
    });
    expect(viewModel.semanticBaseline.noSmashOutputIdCount).toEqual({
      availability: "available",
      count: 3538
    });

    expect(viewModel.auditBaseline.availability).toBe("available");
    expect(viewModel.auditBaseline.promotedSourceCount).toBe(40);
    expect(viewModel.auditBaseline.promotedMembershipCount).toBe(227);
    expect(viewModel.auditBaseline.noSmashOutputIdCount).toBe(3538);
    expect(viewModel.auditBaseline.candidatePromotionStatusCounts).toEqual({
      currently_promoted_reference: 40
    });

    expect(viewModel.candidateInventory.availability).toBe("available");
    expect(viewModel.candidateInventory.totalCount).toBe(40);
    expect(viewModel.candidateInventory.promotionStatusCounts).toEqual({
      currently_promoted_reference: 40
    });
    expect(viewModel.candidateInventory.unpromotedMapVariantIds).toEqual([]);

    expect(viewModel.scopeBoundaries.noSmashScopeBoundary).toBe(
      "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK"
    );
    expect(viewModel.scopeBoundaries.movementScopeBoundary).toHaveLength(33);
    expect(viewModel.scopeBoundaries.observedPromotedMovementScopes).toHaveLength(35);
    expect(viewModel.scopeBoundaries.observedPromotedMovementScopes).toEqual([
      "Grounded Movements / Standing / Ground (Tap Jump Off) / LEFT_STICK",
      "Grounded Movements / Standing / Ground / LEFT_STICK",
      "Grounded Movements / Standing / Platform (Tap Jump Off) / LEFT_STICK",
      "Grounded Movements / Standing / Platform / LEFT_STICK",
      "Grounded Movements / Standing / Teeter (Tap Jump Off) / LEFT_STICK",
      "Grounded Movements / Standing / Teeter / LEFT_STICK",
      "Grounded Movements / Walking / Ground - At The Edge / LEFT_STICK",
      "Grounded Movements / Walking / Ground (Tap Jump Off) / LEFT_STICK",
      "Grounded Movements / Walking / Ground / LEFT_STICK",
      "Grounded Movements / Walking / Platform - At The Edge / LEFT_STICK",
      "Grounded Movements / Walking / Platform (Tap Jump Off) / LEFT_STICK",
      "Grounded Movements / Walking / Platform / LEFT_STICK",
      "Grounded Movements / Crouching / General (Tap Jump Off) / LEFT_STICK",
      "Grounded Movements / Crouching / General / LEFT_STICK",
      "Grounded Movements / Running / General (At The Edge) / LEFT_STICK",
      "Grounded Movements / Running / General (Tap Jump Off) / LEFT_STICK",
      "Grounded Movements / Running / General / LEFT_STICK",
      "Grounded Movements / Dashing / Dash / F15 (At The Edge) / LEFT_STICK",
      "Grounded Movements / Dashing / Dash / F15 (No Tap Jump) / LEFT_STICK",
      "Grounded Movements / Dashing / Dash / F15 / LEFT_STICK",
      "Grounded Movements / Dashing / Dash / F16 Onward (At The Edge) / LEFT_STICK",
      "Grounded Movements / Dashing / Dash / F16 Onward (No Tap Jump) / LEFT_STICK",
      "Grounded Movements / Dashing / Dash / F16 Onward / LEFT_STICK",
      "Grounded Movements / Dashing / Dash to Run / F2 to F6 (At The Edge) / LEFT_STICK",
      "Grounded Movements / Dashing / Dash to Run / F2 to F6 (No Tap Jump) / LEFT_STICK",
      "Grounded Movements / Dashing / Dash to Run / F2 to F6 / LEFT_STICK",
      "Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1 (At The Edge) / LEFT_STICK",
      "Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1 (No Tap Jump) / LEFT_STICK",
      "Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1 / LEFT_STICK",
      "Grounded Movements / Dashing / Dash to Run / Run Transition (At The Edge) / LEFT_STICK",
      "Grounded Movements / Dashing / Dash to Run / Run Transition (No Tap Jump) / LEFT_STICK",
      "Grounded Movements / Dashing / Dash to Run / Run Transition / LEFT_STICK",
      "Aerial Movements / Airborne / 3 - Run Off First 4F / LEFT_STICK",
      "Aerial Movements / General (Tap Jump Off) / LEFT_STICK",
      "Aerial Movements / General / LEFT_STICK"
    ]);
  });

  it("projects unavailable optional semantic artifacts for minimal dataset bundles", () => {
    const dataset = createIndexedDataset();

    const viewModel = buildDatasetProvenanceViewModel(dataset);

    expect(viewModel.auditBaseline.availability).toBe("unavailable_in_runtime");
    expect(viewModel.candidateInventory.availability).toBe(
      "unavailable_in_runtime"
    );
    expect(viewModel.semanticBaseline.promotedSourceCount).toEqual({
      availability: "unavailable_in_runtime",
      count: undefined
    });
    expect(viewModel.semanticBaseline.promotedMembershipCount).toEqual({
      availability: "unavailable_in_runtime",
      count: undefined
    });
    expect(viewModel.semanticBaseline.noSmashOutputIdCount).toEqual({
      availability: "unavailable_in_runtime",
      count: undefined
    });

    expect(
      viewModel.artifactStatuses.find(
        (status) => status.artifactId === "semantic_sources"
      )
    ).toMatchObject({
      availability: "unavailable_in_runtime"
    });
  });

  it("distinguishes available-zero candidate/source artifacts from unavailable artifacts", () => {
    const dataset = loadIndexedDatasetBundle(
      createParsedDatasetBundle({
        semanticSources: {
          dataset_id: "test-left-stick",
          input_source: "LEFT_STICK",
          semantic_sources: []
        },
        semanticMemberships: {
          dataset_id: "test-left-stick",
          input_source: "LEFT_STICK",
          artifact_version: "m0.semantic_memberships.v1",
          semantic_memberships: []
        },
        semanticSourceCandidates: {
          dataset_id: "test-left-stick",
          input_source: "LEFT_STICK",
          artifact_version: "m0.semantic_source_candidates.v1",
          semantic_source_candidates: []
        }
      })
    );

    const viewModel = buildDatasetProvenanceViewModel(dataset);

    expect(viewModel.semanticBaseline.promotedSourceCount).toEqual({
      availability: "available",
      count: 0
    });
    expect(viewModel.semanticBaseline.promotedMembershipCount).toEqual({
      availability: "available",
      count: 0
    });
    expect(viewModel.candidateInventory.availability).toBe("available");
    expect(viewModel.candidateInventory.totalCount).toBe(0);
    expect(viewModel.candidateInventory.promotionStatusCounts).toEqual({});

    expect(
      viewModel.artifactStatuses.find(
        (status) => status.artifactId === "semantic_source_candidates"
      )
    ).toMatchObject({
      availability: "available",
      count: 0
    });
  });
});
