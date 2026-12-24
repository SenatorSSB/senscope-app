from __future__ import annotations

from pathlib import Path

from dataset_compiler import (
    GROUNDED_ATTACKS_WORKBOOK,
    NEUTRAL_MAP_VARIANT_HEADER,
    NEUTRAL_MAP_VARIANT_ID,
    extract_grounded_attack_standing_neutral_listing_rows,
)


def test_extract_grounded_attack_standing_neutral_listing_rows() -> None:
    workbook_path = _repo_root() / "data" / "source" / GROUNDED_ATTACKS_WORKBOOK
    rows = extract_grounded_attack_standing_neutral_listing_rows(workbook_path)

    assert [row.row for row in rows] == [3, 5, 7, 8, 10, 12, 13, 15, 16, 17, 18, 19, 20]
    assert [row.priority_index for row in rows] == list(range(len(rows)))
    assert all(row.map_variant_id == NEUTRAL_MAP_VARIANT_ID for row in rows)
    assert all(row.sheet_name == "Standing" for row in rows)
    assert all(row.map_variant_header == NEUTRAL_MAP_VARIANT_HEADER for row in rows)

    labels = [row.source_label for row in rows]
    assert labels == [
        "Jab",
        "U-Tilt",
        "Turnaround U-Tilt",
        "U-Smash",
        "D-Tilt",
        "Turnaround D-Tilt",
        "D-Smash",
        "F-Tilt",
        "Upward F-Tilt",
        "Downward F-Tilt",
        "F-Smash",
        "Upward S-Smash",
        "Downward S-Smash",
    ]

    row_by_label = {row.source_label: row for row in rows}

    assert row_by_label["U-Tilt"].source_param_name == "attack_hi3_stick_y"
    assert row_by_label["U-Tilt"].normalized_value == 0.25
    assert row_by_label["U-Tilt"].translated_activation == "y ≥ 30"

    assert row_by_label["U-Smash"].source_param_name == "attack_hi4_stick_y"
    assert row_by_label["U-Smash"].normalized_value == 0.72
    assert row_by_label["U-Smash"].translated_activation == "y ≥ 87"

    assert row_by_label["Turnaround D-Tilt"].source_param_name == "?"
    assert row_by_label["Turnaround D-Tilt"].normalized_value == 0.33
    assert row_by_label["Turnaround D-Tilt"].translated_activation == "|x| ≥ 40"

    assert row_by_label["Upward F-Tilt"].source_param_name == "attack_s3_stick_dir_hi"
    assert row_by_label["Upward F-Tilt"].normalized_value == 0.28
    assert row_by_label["Downward F-Tilt"].source_param_name == "attack_s3_stick_dir_lw"
    assert row_by_label["Downward F-Tilt"].normalized_value == -0.28

    # Downward rows share the same legend color cell as the preceding upward rows.
    assert row_by_label["Downward F-Tilt"].color_rgb == row_by_label["Upward F-Tilt"].color_rgb
    assert row_by_label["Downward S-Smash"].color_rgb == row_by_label["Upward S-Smash"].color_rgb


def _repo_root() -> Path:
    return Path(__file__).resolve().parents[3]
