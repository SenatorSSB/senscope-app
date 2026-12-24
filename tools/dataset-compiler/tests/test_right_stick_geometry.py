import json
from pathlib import Path

import pytest

from dataset_compiler.left_stick_values import ValuesSheetImportError, _read_sheet_rows
from dataset_compiler.right_stick_geometry import (
    build_right_stick_geometry,
    compile_right_stick_geometry,
)
from dataset_compiler.right_stick_values import RIGHT_STICK_WORKBOOK, index_right_stick_rows

ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / "data/source"
ASSET = Path("ssbu-13.0.1-gc-right-stick/geometry.v1.json")


@pytest.fixture(scope="module")
def workbook_rows():
    return _read_sheet_rows(SOURCE / RIGHT_STICK_WORKBOOK, "Values")[3:]


def test_complete_workbook_roundtrip_and_reordered_rows(workbook_rows):
    artifact = build_right_stick_geometry(index_right_stick_rows(workbook_rows))
    assert artifact == build_right_stick_geometry(index_right_stick_rows(reversed(workbook_rows)))
    assert len(artifact["tables"]) == 2
    settings = artifact["settings"]
    assert settings["C_STICK_SMASH"]["conversion_id"] == settings["C_STICK_SPECIAL"]["conversion_id"]
    assert settings["C_STICK_SPECIAL"]["provenance"]["kind"] == "owner_relayed_alias"
    for setting, columns, count in [
        ("C_STICK_TILT", (5, 6), 561),
        ("C_STICK_SMASH", (7, 8), 741),
        ("C_STICK_SPECIAL", (7, 8), 741),
    ]:
        table = artifact["tables"][settings[setting]["conversion_id"]]
        assert len(table["effective_pairs"]) == count
        assert len(table["raw_to_pair_index"]) == 65_536
        for row in workbook_rows:
            index = 256 * int(row[2]) + int(row[1])
            assert table["effective_pairs"][table["raw_to_pair_index"][index]] == tuple(row[c] for c in columns)


def test_compiled_and_static_mirror_are_exact_pinned_generation():
    generated = compile_right_stick_geometry(SOURCE)
    assert generated == compile_right_stick_geometry(SOURCE)
    assert generated == (ROOT / "data/compiled" / ASSET).read_bytes()
    assert generated == (ROOT / "apps/web/public/datasets" / ASSET).read_bytes()
    scope = json.loads(generated)["scope"]
    assert scope["capture_frame"] == "unspecified"
    assert scope["held_or_later_frame"] == "unqualified"


def test_rejects_duplicate_and_missing_raw_coordinates(workbook_rows):
    with pytest.raises(ValuesSheetImportError, match="Duplicate right-stick raw coordinate"):
        index_right_stick_rows([workbook_rows[0], workbook_rows[0]])
    with pytest.raises(ValuesSheetImportError, match="Expected 65536 right-stick raw coordinates"):
        index_right_stick_rows(workbook_rows[:-1])


@pytest.mark.parametrize(("column", "value", "message"), [
    (1, 0.25, "raw_x must be an integer"),
    (2, 256.0, "raw_y must be between 0 and 255"),
    (5, True, "tilt_x must be an integer"),
    (8, -15.5, "smash_y must be an integer"),
])
def test_rejects_invalid_numeric_cells(workbook_rows, column, value, message):
    with pytest.raises(ValuesSheetImportError, match=message):
        index_right_stick_rows([{**workbook_rows[0], column: value}])


def test_rejects_unpinned_workbook(tmp_path):
    workbook = tmp_path / RIGHT_STICK_WORKBOOK
    workbook.parent.mkdir(parents=True)
    workbook.write_bytes(b"unexpected workbook")
    with pytest.raises(ValuesSheetImportError, match="SHA-256"):
        compile_right_stick_geometry(tmp_path)
