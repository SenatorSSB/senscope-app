from __future__ import annotations

from pathlib import Path

from dataset_compiler import (
    GROUNDED_ATTACKS_WORKBOOK,
    classify_embedded_map_color_role,
    inspect_grounded_attack_standing_neutral_embedded_map,
)


def test_standing_neutral_embedded_map_anchor_and_image_details() -> None:
    workbook_path = _repo_root() / "data" / "source" / GROUNDED_ATTACKS_WORKBOOK

    inspection = inspect_grounded_attack_standing_neutral_embedded_map(workbook_path)

    assert inspection.map_variant_id == "grounded_attacks.standing.neutral"
    assert inspection.workbook_path == GROUNDED_ATTACKS_WORKBOOK
    assert inspection.sheet_name == "Standing"
    assert inspection.variant_header == "5 - Neutral"
    assert inspection.variant_header_cell == "L1"
    assert inspection.image_anchor_cell == "L2"
    assert inspection.image_part_path == "xl/media/image10.png"
    assert inspection.image_width == 256
    assert inspection.image_height == 256


def test_standing_neutral_embedded_map_is_classified_shadowed() -> None:
    workbook_path = _repo_root() / "data" / "source" / GROUNDED_ATTACKS_WORKBOOK

    inspection = inspect_grounded_attack_standing_neutral_embedded_map(workbook_path)

    assert inspection.classification == "visual_artifact_shadowed"
    assert "#5C0000" in inspection.non_semantic_colors
    assert "#005C00" in inspection.non_semantic_colors
    assert "#00005C" in inspection.non_semantic_colors
    assert any(
        "Dimmed color evidence:" in reason for reason in inspection.classification_reasons
    )


def test_classify_embedded_map_color_role_semantic_color_source() -> None:
    classification, non_semantic_colors, reasons = classify_embedded_map_color_role(
        unique_colors=("#000000", "#009900", "#990000"),
        semantic_label_colors=("#000000", "#009900", "#990000"),
    )

    assert classification == "semantic_color_source"
    assert non_semantic_colors == ()
    assert reasons == ("All embedded-map colors match workbook semantic label colors.",)


def test_classify_embedded_map_color_role_unknown_when_colors_are_unmappable() -> None:
    classification, non_semantic_colors, reasons = classify_embedded_map_color_role(
        unique_colors=("#000000", "#009900", "#123456"),
        semantic_label_colors=("#000000", "#009900", "#990000"),
    )

    assert classification == "unknown_image_role"
    assert non_semantic_colors == ("#123456",)
    assert "Unresolved colors: #123456" in reasons[1]


def _repo_root() -> Path:
    return Path(__file__).resolve().parents[3]
