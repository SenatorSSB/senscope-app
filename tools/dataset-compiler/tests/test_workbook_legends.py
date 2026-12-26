from __future__ import annotations

from pathlib import Path

from dataset_compiler import (
    AERIAL_MOVEMENTS_WORKBOOK,
    GROUNDED_MOVEMENTS_WORKBOOK,
    extract_workbook_legend,
    read_png_image,
    semantic_artifacts,
)


def test_grounded_movements_standing_legend_extraction() -> None:
    workbook_path = _repo_root() / "data" / "source" / GROUNDED_MOVEMENTS_WORKBOOK

    entries = extract_workbook_legend(workbook_path, "Standing")
    by_label = {entry.label: entry for entry in entries}

    assert by_label["Short Hop"].color_rgb == "#0000FF"
    assert by_label["Full Hop"].color_rgb == "#000099"
    assert by_label["Crouch"].color_rgb == "#00FF00"
    assert by_label["Platform Drop"].color_rgb == "#009900"
    assert by_label["Walk"].color_rgb == "#FF0000"
    assert by_label["Dash"].color_rgb == "#990000"

    assert by_label["Short Hop"].map_family_id == "grounded_movements"
    assert by_label["Short Hop"].sheet_name == "Standing"
    assert by_label["Short Hop"].row == 7


def test_grounded_movements_crouching_legend_extraction() -> None:
    workbook_path = _repo_root() / "data" / "source" / GROUNDED_MOVEMENTS_WORKBOOK

    entries = extract_workbook_legend(workbook_path, "Crouching")
    by_label = {entry.label: entry for entry in entries}

    assert by_label["Uncrouch"].color_rgb == "#323232"
    assert by_label["Crouch"].color_rgb == "#00FF00"
    assert by_label["Crawl"].color_rgb == "#00CC00"
    assert by_label["Crawl max speed"].color_rgb == "#00A900"
    assert by_label["Walk"].color_rgb == "#FF0000"
    assert by_label["Dash"].color_rgb == "#990000"
    assert by_label["Short Hop"].sheet_name == "Crouching"


def test_grounded_movements_running_legend_extraction() -> None:
    workbook_path = _repo_root() / "data" / "source" / GROUNDED_MOVEMENTS_WORKBOOK

    entries = extract_workbook_legend(workbook_path, "Running")
    by_label = {entry.label: entry for entry in entries}

    assert by_label["Deadzone"].color_rgb == "#000000"
    assert by_label["No Action"].color_rgb == "#323232"
    assert by_label["Short Hop"].color_rgb == "#0000FF"
    assert by_label["Full Hop"].color_rgb == "#000099"
    assert by_label["Buffered Coyote Jump"].color_rgb == "#5C0066"
    assert by_label["Run-Turnaround"].color_rgb == "#CC0000"
    assert by_label["Run"].color_rgb == "#990000"
    assert by_label["Run"].sheet_name == "Running"


def test_grounded_movements_dashing_legend_extraction() -> None:
    workbook_path = _repo_root() / "data" / "source" / GROUNDED_MOVEMENTS_WORKBOOK

    entries = extract_workbook_legend(workbook_path, "Dashing")
    by_label = {entry.label: entry for entry in entries}

    assert by_label["Deadzone"].color_rgb == "#1A1A1A"
    assert by_label["No Action"].color_rgb == "#323232"
    assert by_label["Short Hop"].color_rgb == "#0000FF"
    assert by_label["Full Hop"].color_rgb == "#0000CC"
    assert by_label["Buffered Coyote Jump"].color_rgb == "#990066"
    assert by_label["Dash to Run"].color_rgb == "#FF0000"
    assert by_label["Run"].color_rgb == "#CC0000"
    assert by_label["Dash"].color_rgb == "#990000"
    assert by_label["Dash"].sheet_name == "Dashing"


def test_grounded_movements_walking_legend_dash_color_mismatch_with_standing() -> None:
    workbook_path = _repo_root() / "data" / "source" / GROUNDED_MOVEMENTS_WORKBOOK

    walking_entries = extract_workbook_legend(workbook_path, "Walking")
    standing_entries = extract_workbook_legend(workbook_path, "Standing")
    walking_by_label = {entry.label: entry for entry in walking_entries}
    standing_by_label = {entry.label: entry for entry in standing_entries}

    assert walking_by_label["Dash"].color_rgb == "#CC0000"
    assert standing_by_label["Dash"].color_rgb == "#990000"


def test_grounded_movements_walking_legend_shares_red_for_walk_and_turnaround() -> None:
    workbook_path = _repo_root() / "data" / "source" / GROUNDED_MOVEMENTS_WORKBOOK

    entries = extract_workbook_legend(workbook_path, "Walking")
    by_label = {entry.label: entry for entry in entries}

    assert by_label["Walk"].row == 15
    assert by_label["Walk"].color_rgb == "#FF0000"
    assert by_label["Turnaround"].row == 16
    assert by_label["Turnaround"].color_rgb == "#FF0000"
    assert "Walk / Turnaround" not in by_label
    assert sorted(
        entry.label for entry in entries if entry.color_rgb == "#FF0000"
    ) == ["Turnaround", "Walk"]
    assert semantic_artifacts.WALKING_NON_EDGE_FUSED_LABEL == "Walk / Turnaround"
    assert semantic_artifacts.WALKING_NON_EDGE_COLOR_LABEL_OVERRIDES["#FF0000"] == (
        "Walk / Turnaround"
    )


def test_grounded_movements_standing_teeter_rows_share_approved_fused_red_label() -> None:
    workbook_path = _repo_root() / "data" / "source" / GROUNDED_MOVEMENTS_WORKBOOK

    entries = extract_workbook_legend(workbook_path, "Standing")
    by_label = {entry.label: entry for entry in entries}

    assert by_label["Walk"].row == 13
    assert by_label["Walk"].color_rgb == "#FF0000"
    assert by_label["Walk - Teeter"].row == 14
    assert by_label["Walk - Teeter"].color_rgb == "#FF0000"
    assert by_label["Turnaround"].row == 15
    assert by_label["Turnaround"].color_rgb == "#FF0000"
    assert "Walk / Walk - Teeter / Turnaround" not in by_label
    assert [
        entry.label for entry in entries if entry.color_rgb == "#FF0000"
    ] == ["Walk", "Walk - Teeter", "Turnaround"]
    assert semantic_artifacts.TEETER_COLOR_LABEL_OVERRIDES == {
        "#FF0000": "Walk / Walk - Teeter / Turnaround",
        "#FFFFFF": "No Action",
    }


def test_teeter_clean_png_palettes_match_approved_candidate_scope() -> None:
    teeter_png_palette_expectations = {
        "3 - Teeter (Tap Jump Off).png": (
            "#000000",
            "#00FF00",
            "#323232",
            "#990000",
            "#FF0000",
            "#FFFFFF",
        ),
        "6 - Teeter.png": (
            "#000000",
            "#000099",
            "#0000FF",
            "#00FF00",
            "#323232",
            "#990000",
            "#FF0000",
            "#FFFFFF",
        ),
    }
    teeter_root = (
        _repo_root()
        / "data"
        / "source"
        / "IO Stick Maps"
        / "IO Stick Maps"
        / "Grounded Movements"
        / "Maps"
        / "Without Restrictor Gate"
        / "Standing"
    )

    for filename, expected_palette in teeter_png_palette_expectations.items():
        image = read_png_image(teeter_root / filename)
        unique_colors = tuple(sorted({pixel for row in image.pixels for pixel in row}))
        assert unique_colors == expected_palette
        assert "#FFFFFF" in unique_colors
        assert "#FF0000" in unique_colors
        assert "With Restrictor Gate" not in (teeter_root / filename).as_posix()


def test_walking_non_edge_clean_png_palettes_show_990000_and_white() -> None:
    walking_png_palette_expectations = {
        "1 - Ground (Tap Jump Off).png": (
            "#000000",
            "#00FF00",
            "#323232",
            "#990000",
            "#FF0000",
            "#FFFFFF",
        ),
        "2 - Platform (Tap Jump Off).png": (
            "#000000",
            "#009900",
            "#00FF00",
            "#323232",
            "#990000",
            "#FF0000",
            "#FFFFFF",
        ),
        "3 - Ground.png": (
            "#000000",
            "#000099",
            "#0000FF",
            "#00FF00",
            "#323232",
            "#990000",
            "#FF0000",
            "#FFFFFF",
        ),
        "5 - Platform.png": (
            "#000000",
            "#000099",
            "#0000FF",
            "#009900",
            "#00FF00",
            "#323232",
            "#990000",
            "#FF0000",
            "#FFFFFF",
        ),
    }
    walking_root = (
        _repo_root()
        / "data"
        / "source"
        / "IO Stick Maps"
        / "IO Stick Maps"
        / "Grounded Movements"
        / "Maps"
        / "Without Restrictor Gate"
        / "Walking"
    )

    for filename, expected_palette in walking_png_palette_expectations.items():
        image = read_png_image(walking_root / filename)
        unique_colors = tuple(sorted({pixel for row in image.pixels for pixel in row}))
        assert unique_colors == expected_palette
        assert "#990000" in unique_colors
        assert "#FFFFFF" in unique_colors
        assert "#CC0000" not in unique_colors


def test_walking_edge_clean_png_palettes_match_approved_inherited_override_scope() -> None:
    walking_edge_png_palette_expectations = {
        "4 - Ground - At The Edge.png": (
            "#000000",
            "#000099",
            "#0000FF",
            "#00FF00",
            "#323232",
            "#990000",
            "#990066",
            "#FF0000",
            "#FFFFFF",
        ),
        "6 - Platform - At The Edge.png": (
            "#000000",
            "#000099",
            "#0000FF",
            "#009900",
            "#00FF00",
            "#323232",
            "#990000",
            "#990066",
            "#FF0000",
            "#FFFFFF",
        ),
    }
    walking_root = (
        _repo_root()
        / "data"
        / "source"
        / "IO Stick Maps"
        / "IO Stick Maps"
        / "Grounded Movements"
        / "Maps"
        / "Without Restrictor Gate"
        / "Walking"
    )

    for filename, expected_palette in walking_edge_png_palette_expectations.items():
        image = read_png_image(walking_root / filename)
        unique_colors = tuple(sorted({pixel for row in image.pixels for pixel in row}))
        assert unique_colors == expected_palette
        assert "#000000" in unique_colors
        assert "#990000" in unique_colors
        assert "#FFFFFF" in unique_colors
        assert "#CC0000" not in unique_colors

    assert semantic_artifacts.WALKING_NON_EDGE_COLOR_LABEL_OVERRIDES == {
        "#000000": "Deadzone",
        "#990000": "Dash",
        "#FF0000": "Walk / Turnaround",
        "#FFFFFF": "No Action",
    }


def test_running_edge_clean_png_palette_matches_running_legend_and_white_override() -> None:
    running_root = (
        _repo_root()
        / "data"
        / "source"
        / "IO Stick Maps"
        / "IO Stick Maps"
        / "Grounded Movements"
        / "Maps"
        / "Without Restrictor Gate"
        / "Running"
    )
    image = read_png_image(running_root / "3 - General (At the Edge).png")
    unique_colors = tuple(sorted({pixel for row in image.pixels for pixel in row}))

    assert unique_colors == (
        "#000000",
        "#000099",
        "#0000FF",
        "#323232",
        "#5C0066",
        "#990000",
        "#CC0000",
        "#FFFFFF",
    )
    assert semantic_artifacts.SemanticMapDefinition(
        map_variant_id="grounded_movements.running.general.at_edge.tap_jump_on",
        label="Grounded Movements / Running / General (At The Edge)",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Running",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Running/3 - General (At the Edge).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "tap_jump": "ON",
            "source_state": "Running",
            "edge_context": "AT_EDGE",
        },
        color_label_overrides={"#FFFFFF": "No Action"},
        png_semantic_role="semantic_source",
    ) in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
    assert "#FFFFFF" in unique_colors


def test_dashing_dash_clean_png_palettes_match_approved_candidate_scope() -> None:
    dashing_dash_png_palette_expectations = {
        "1 - F15 (Tap Jump Off).png": (
            "#000000",
            "#323232",
            "#990000",
            "#FFFFFF",
        ),
        "2 - F16 Onward (No Tap Jump).png": (
            "#000000",
            "#323232",
            "#990000",
            "#FFFFFF",
        ),
        "3 - F15.png": (
            "#000000",
            "#000099",
            "#0000FF",
            "#323232",
            "#990000",
            "#FFFFFF",
        ),
        "5 - F16 Onward.png": (
            "#000000",
            "#000099",
            "#0000FF",
            "#323232",
            "#990000",
            "#FFFFFF",
        ),
    }
    dashing_dash_root = (
        _repo_root()
        / "data"
        / "source"
        / "IO Stick Maps"
        / "IO Stick Maps"
        / "Grounded Movements"
        / "Maps"
        / "Without Restrictor Gate"
        / "Dashing"
        / "Dash"
    )

    for filename, expected_palette in dashing_dash_png_palette_expectations.items():
        image = read_png_image(dashing_dash_root / filename)
        unique_colors = tuple(sorted({pixel for row in image.pixels for pixel in row}))
        assert unique_colors == expected_palette
        assert "#FFFFFF" in unique_colors
        assert "#000000" in unique_colors
        assert "#0000CC" not in unique_colors
        assert "With Restrictor Gate" not in (dashing_dash_root / filename).as_posix()
        assert "Dash to Run" not in (dashing_dash_root / filename).as_posix()
        assert "At The Edge" not in (dashing_dash_root / filename).as_posix()

    assert semantic_artifacts.DASHING_DASH_COLOR_LABEL_OVERRIDES == {
        "#000000": "Deadzone",
        "#000099": "Full Hop",
        "#FFFFFF": "No Action",
    }
    assert [
        definition.map_variant_id
        for definition in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
        if definition.map_variant_id.startswith("grounded_movements.dashing.dash.")
    ] == [
        "grounded_movements.dashing.dash.f15.tap_jump_off",
        "grounded_movements.dashing.dash.f16_onward.tap_jump_off",
        "grounded_movements.dashing.dash.f15.tap_jump_on",
        "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on",
        "grounded_movements.dashing.dash.f16_onward.tap_jump_on",
        "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on",
    ]


def test_dash_to_run_clean_png_palettes_match_approved_candidate_scope() -> None:
    dash_to_run_png_palette_expectations = {
        "1 - F2 to F6 (Tap Jump Off).png": (
            "#000000",
            "#323232",
            "#990000",
            "#FF0000",
            "#FFFFFF",
        ),
        "2 - F7 to Run Transition-1 (Tap Jump Off).png": (
            "#000000",
            "#323232",
            "#FF0000",
            "#FFFFFF",
        ),
        "3 - Run Transition (Tap Jump Off).png": (
            "#000000",
            "#323232",
            "#CC0000",
            "#FFFFFF",
        ),
        "4 - F2 to F6.png": (
            "#000000",
            "#000099",
            "#0000FF",
            "#323232",
            "#990000",
            "#FF0000",
            "#FFFFFF",
        ),
        "5 - F2 to F6 (At The Edge).png": (
            "#000000",
            "#000099",
            "#0000FF",
            "#323232",
            "#990000",
            "#990066",
            "#FF0000",
            "#FFFFFF",
        ),
        "6 - F7 to Run Transition-1.png": (
            "#000000",
            "#000099",
            "#0000FF",
            "#323232",
            "#FF0000",
            "#FFFFFF",
        ),
        "7 - F7 to Run Transition-1 (At The Edge).png": (
            "#000000",
            "#000099",
            "#0000FF",
            "#323232",
            "#990066",
            "#FF0000",
            "#FFFFFF",
        ),
        "8 - Run Transition.png": (
            "#000000",
            "#000099",
            "#0000FF",
            "#323232",
            "#CC0000",
            "#FFFFFF",
        ),
        "9 - Run Transition (At The Edge).png": (
            "#000000",
            "#000099",
            "#0000FF",
            "#323232",
            "#7A0066",
            "#CC0000",
            "#FFFFFF",
        ),
    }
    dash_to_run_root = (
        _repo_root()
        / "data"
        / "source"
        / "IO Stick Maps"
        / "IO Stick Maps"
        / "Grounded Movements"
        / "Maps"
        / "Without Restrictor Gate"
        / "Dashing"
        / "Dash to Run"
    )

    for filename, expected_palette in dash_to_run_png_palette_expectations.items():
        image = read_png_image(dash_to_run_root / filename)
        unique_colors = tuple(sorted({pixel for row in image.pixels for pixel in row}))
        assert unique_colors == expected_palette
        assert "#FFFFFF" in unique_colors
        assert "#000000" in unique_colors
        assert "With Restrictor Gate" not in (dash_to_run_root / filename).as_posix()
        assert "Run Off First 4F" not in (dash_to_run_root / filename).as_posix()

    assert semantic_artifacts.DASH_TO_RUN_COLOR_LABEL_OVERRIDES == {
        "#000000": "Deadzone",
        "#000099": "Full Hop",
        "#FFFFFF": "No Action",
    }
    assert semantic_artifacts.DASH_TO_RUN_RUN_TRANSITION_AT_EDGE_COLOR_LABEL_OVERRIDES == {
        "#000000": "Deadzone",
        "#000099": "Full Hop",
        "#FFFFFF": "No Action",
        "#7A0066": "Buffered Coyote Jump",
    }
    assert [
        definition.map_variant_id
        for definition in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
        if definition.map_variant_id.startswith("grounded_movements.dashing.dash_to_run.")
    ] == [
        "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_off",
        "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_off",
        "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_off",
        "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_on",
        "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on",
        "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_on",
        "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.at_edge.tap_jump_on",
        "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_on",
        "grounded_movements.dashing.dash_to_run.run_transition.at_edge.tap_jump_on",
    ]


def test_dashing_edge_clean_png_palettes_match_approved_candidate_scope() -> None:
    dashing_edge_png_palette_expectations = {
        "4 - F15 (At The Edge).png": (
            "#000000",
            "#000099",
            "#0000FF",
            "#1E1E84",
            "#323232",
            "#990000",
            "#FFFFFF",
        ),
        "6 - F16 Onward (At The Edge).png": (
            "#000000",
            "#000099",
            "#0000FF",
            "#1E1E84",
            "#323232",
            "#5C0066",
            "#990000",
            "#FFFFFF",
        ),
    }
    dashing_dash_root = (
        _repo_root()
        / "data"
        / "source"
        / "IO Stick Maps"
        / "IO Stick Maps"
        / "Grounded Movements"
        / "Maps"
        / "Without Restrictor Gate"
        / "Dashing"
        / "Dash"
    )

    for filename, expected_palette in dashing_edge_png_palette_expectations.items():
        image = read_png_image(dashing_dash_root / filename)
        unique_colors = tuple(sorted({pixel for row in image.pixels for pixel in row}))
        assert unique_colors == expected_palette
        assert "#1E1E84" in unique_colors
        assert "With Restrictor Gate" not in (dashing_dash_root / filename).as_posix()
        assert "Dash to Run" not in (dashing_dash_root / filename).as_posix()
        assert "At The Edge" in (dashing_dash_root / filename).as_posix()

    assert semantic_artifacts.DASHING_EDGE_COLOR_LABEL_OVERRIDES == {
        "#000000": "Deadzone",
        "#000099": "Full Hop",
        "#FFFFFF": "No Action",
        "#1E1E84": "Buffered Coyote Jump",
        "#5C0066": "Buffered Coyote Jump",
    }
    assert [
        definition.map_variant_id
        for definition in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
        if "#1E1E84" in definition.color_label_overrides
        or "#5C0066" in definition.color_label_overrides
    ] == [
        "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on",
        "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on",
    ]


def test_aerial_movements_airborne_legend_extraction() -> None:
    workbook_path = _repo_root() / "data" / "source" / AERIAL_MOVEMENTS_WORKBOOK

    entries = extract_workbook_legend(
        workbook_path, "Airborne", map_family_id="aerial_movements"
    )
    by_label = {entry.label: entry for entry in entries}

    assert by_label["Deadzone"].color_rgb == "#000000"
    assert by_label["No Action"].color_rgb == "#323232"
    assert by_label["Coyote Jump"].color_rgb == "#0000FF"
    assert by_label["Aerial Jump"].color_rgb == "#000099"
    assert by_label["Fast Fall"].color_rgb == "#00FF00"
    assert by_label["Don't Catch Ledge"].color_rgb == "#00FF00"
    assert by_label["Go Through Platform"].color_rgb == "#009900"
    assert by_label["Fast Fall"].row == 10
    assert by_label["Don't Catch Ledge"].row == 11
    assert sorted(
        entry.label for entry in entries if entry.color_rgb == "#00FF00"
    ) == ["Don't Catch Ledge", "Fast Fall"]

    assert by_label["Aerial Jump"].map_family_id == "aerial_movements"
    assert by_label["Aerial Jump"].sheet_name == "Airborne"
    assert by_label["Aerial Jump"].row == 8


def _repo_root() -> Path:
    return Path(__file__).resolve().parents[3]
