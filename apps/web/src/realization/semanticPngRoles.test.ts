import type { MapVariant } from "@senscope/domain";
import { describe, expect, it } from "vitest";
import { classifySemanticPngRole } from "./semanticPngRoles";

describe("semanticPngRoles", () => {
  it("classifies Without Restrictor Gate standalone map fixtures as semantic_source", () => {
    expect(
      classifySemanticPngRole({
        fallbackPaths: [
          "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/Standing/5 - Neutral.png"
        ]
      })
    ).toBe("semantic_source");
  });

  it("classifies With Restrictor Gate standalone map fixtures as visual_artifact_shadowed", () => {
    expect(
      classifySemanticPngRole({
        fallbackPaths: [
          "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/With Restrictor Gate/Standing/5 - Neutral.png"
        ]
      })
    ).toBe("visual_artifact_shadowed");
  });

  it("keeps embedded workbook image paths out of semantic-source classification", () => {
    expect(
      classifySemanticPngRole({
        fallbackPaths: ["xl/media/image10.png"]
      })
    ).toBe("unknown_png_role");
  });

  it("prefers declared mapVariant png_role over path heuristics", () => {
    const mapVariant = {
      map_variant_id: "grounded_attacks.standing.neutral",
      dataset_id: "mock-dataset",
      label: "Standing / 5 - Neutral",
      map_family_id: "grounded_attacks",
      input_source: "LEFT_STICK",
      context: { state_group: "GROUNDED", input_family: "ATTACK" },
      workbook_path: "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx",
      sheet_name: "Standing",
      png_paths: [
        "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/With Restrictor Gate/Standing/5 - Neutral.png"
      ],
      png_role: "semantic_source",
      semantic_lookup_policy: "allowed",
      source_authority: "AUTHORITATIVE_WORKBOOK"
    } as const satisfies MapVariant;

    expect(classifySemanticPngRole({ mapVariant })).toBe("semantic_source");
  });
});
