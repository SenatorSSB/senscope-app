import { describe, expect, it } from "vitest";
import {
  classifySourceBackedTargetGroup,
  inferScopeFromMapVariant,
  simplifiedSourceBackedTargetFilterMetadata,
  simplifiedSourceBackedTargetFilterOrder,
  sourceBackedTargetGroupMetadata,
  sourceBackedTargetGroupOrder
} from "./sourceBackedTargetFamilies";

describe("source-backed target families", () => {
  it("keeps the source-backed browser filter order deterministic", () => {
    expect(
      simplifiedSourceBackedTargetFilterOrder.map(
        (filterId) => simplifiedSourceBackedTargetFilterMetadata[filterId].label
      )
    ).toEqual([
      "All",
      "No-smash",
      "Grounded attack",
      "Standing movement",
      "Walking movement",
      "Crouching movement",
      "Running movement",
      "Dashing movement",
      "Aerial movement",
      "Special attacks"
    ]);
    expect(
      simplifiedSourceBackedTargetFilterOrder.some((filterId) =>
        filterId.includes("edge")
      )
    ).toBe(false);
    expect(
      simplifiedSourceBackedTargetFilterOrder.some((filterId) =>
        filterId.includes("dash-to-run")
      )
    ).toBe(false);
  });

  it("keeps grouped source-backed movement families in promoted movement state order", () => {
    expect(
      sourceBackedTargetGroupOrder
        .filter((groupId) => groupId !== "other-source-backed")
        .map((groupId) => sourceBackedTargetGroupMetadata[groupId].label)
    ).toEqual([
      "No-smash",
      "Grounded attack",
      "Standing movement",
      "Walking movement",
      "Crouching movement",
      "Running movement",
      "Dashing movement",
      "Aerial movement",
      "Special attacks"
    ]);
  });

  it("keeps Running edge under Running movement with a specific scope label", () => {
    const mapVariantId = "grounded_movements.running.general.at_edge.tap_jump_on";

    expect(classifySourceBackedTargetGroup({ mapVariantId })).toBe(
      "running-movement"
    );
    expect(inferScopeFromMapVariant(mapVariantId)).toBe(
      "Grounded Movements / Running / General (At The Edge) / LEFT_STICK"
    );
  });

  it("keeps promoted Dashing Dash sources under Dashing movement with frame-window scopes", () => {
    expect(
      classifySourceBackedTargetGroup({
        mapVariantId: "grounded_movements.dashing.dash.f15.tap_jump_off"
      })
    ).toBe("dashing-movement");
    expect(
      classifySourceBackedTargetGroup({
        mapVariantId: "grounded_movements.dashing.dash.f16_onward.tap_jump_on"
      })
    ).toBe("dashing-movement");
    expect(
      classifySourceBackedTargetGroup({
        mapVariantId: "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on"
      })
    ).toBe("dashing-movement");
    expect(
      classifySourceBackedTargetGroup({
        mapVariantId:
          "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on"
      })
    ).toBe("dashing-movement");
    expect(
      classifySourceBackedTargetGroup({
        mapVariantId: "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_on"
      })
    ).toBe("dashing-movement");
    expect(
      classifySourceBackedTargetGroup({
        mapVariantId:
          "grounded_movements.dashing.dash_to_run.run_transition.at_edge.tap_jump_on"
      })
    ).toBe("dashing-movement");
    expect(
      inferScopeFromMapVariant("grounded_movements.dashing.dash.f15.tap_jump_off")
    ).toBe(
      "Grounded Movements / Dashing / Dash / F15 (No Tap Jump) / LEFT_STICK"
    );
    expect(
      inferScopeFromMapVariant("grounded_movements.dashing.dash.f16_onward.tap_jump_on")
    ).toBe(
      "Grounded Movements / Dashing / Dash / F16 Onward / LEFT_STICK"
    );
    expect(
      inferScopeFromMapVariant(
        "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on"
      )
    ).toBe(
      "Grounded Movements / Dashing / Dash / F15 (At The Edge) / LEFT_STICK"
    );
    expect(
      inferScopeFromMapVariant(
        "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on"
      )
    ).toBe(
      "Grounded Movements / Dashing / Dash / F16 Onward (At The Edge) / LEFT_STICK"
    );
    expect(
      inferScopeFromMapVariant(
        "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_on"
      )
    ).toBe("Grounded Movements / Dashing / Dash to Run / F2 to F6 / LEFT_STICK");
    expect(
      inferScopeFromMapVariant(
        "grounded_movements.dashing.dash_to_run.run_transition.at_edge.tap_jump_on"
      )
    ).toBe(
      "Grounded Movements / Dashing / Dash to Run / Run Transition (At The Edge) / LEFT_STICK"
    );
  });
});
