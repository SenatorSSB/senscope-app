from pathlib import Path

from dataset_compiler import (
    EXPECTED_PNG_FIXTURE_SIZE,
    pixel_to_raw_coord,
    read_png_fixture,
)


PNG_FIXTURE = (
    "IO Stick Maps"
    "/IO Stick Maps"
    "/Grounded Movements"
    "/Maps"
    "/With Restrictor Gate"
    "/Standing"
    "/1 - Ground (Tap Jump Off).png"
)
CROUCHING_CLEAN_PNG_FIXTURES = [
    (
        "IO Stick Maps"
        "/IO Stick Maps"
        "/Grounded Movements"
        "/Maps"
        "/Without Restrictor Gate"
        "/Crouching"
        "/1 - General (Tap Jump Off).png"
    ),
    (
        "IO Stick Maps"
        "/IO Stick Maps"
        "/Grounded Movements"
        "/Maps"
        "/Without Restrictor Gate"
        "/Crouching"
        "/2 - General.png"
    ),
]
AERIAL_CLEAN_PNG_FIXTURES = [
    (
        "IO Stick Maps"
        "/IO Stick Maps"
        "/Aerial Movements"
        "/Maps"
        "/Without Restrictor Gate"
        "/1 - General (Tap Jump Off).png"
    ),
    (
        "IO Stick Maps"
        "/IO Stick Maps"
        "/Aerial Movements"
        "/Maps"
        "/Without Restrictor Gate"
        "/2 - General.png"
    ),
]


def test_reads_png_fixture_dimensions() -> None:
    fixture = read_png_fixture(_repo_root() / "data" / "source" / PNG_FIXTURE)

    assert fixture.width == EXPECTED_PNG_FIXTURE_SIZE
    assert fixture.height == EXPECTED_PNG_FIXTURE_SIZE


def test_reads_clean_crouching_candidate_png_fixture_dimensions() -> None:
    for fixture_path in CROUCHING_CLEAN_PNG_FIXTURES:
        fixture = read_png_fixture(_repo_root() / "data" / "source" / fixture_path)

        assert fixture.width == EXPECTED_PNG_FIXTURE_SIZE
        assert fixture.height == EXPECTED_PNG_FIXTURE_SIZE


def test_reads_clean_aerial_candidate_png_fixture_dimensions() -> None:
    for fixture_path in AERIAL_CLEAN_PNG_FIXTURES:
        fixture = read_png_fixture(_repo_root() / "data" / "source" / fixture_path)

        assert fixture.width == EXPECTED_PNG_FIXTURE_SIZE
        assert fixture.height == EXPECTED_PNG_FIXTURE_SIZE


def test_maps_png_pixels_to_raw_coordinates_with_image_row_origin() -> None:
    assert pixel_to_raw_coord(0, 0).raw_x == 0
    assert pixel_to_raw_coord(0, 0).raw_y == 255
    assert pixel_to_raw_coord(128, 127).raw_x == 128
    assert pixel_to_raw_coord(128, 127).raw_y == 128
    assert pixel_to_raw_coord(255, 255).raw_x == 255
    assert pixel_to_raw_coord(255, 255).raw_y == 0


def _repo_root() -> Path:
    return Path(__file__).resolve().parents[3]
