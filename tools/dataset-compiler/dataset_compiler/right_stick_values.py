from __future__ import annotations

from collections.abc import Iterable
from hashlib import sha256
from pathlib import Path

from .left_stick_values import (
    EXPECTED_RAW_COORD_COUNT,
    ValuesSheetImportError,
    _integer_cell,
    _raw_byte,
    _read_sheet_rows,
)

RIGHT_STICK_WORKBOOK = "IO Stick Maps/IO Stick Maps/Stick-C-Stick Values/Values & Maps.xlsx"
RIGHT_STICK_WORKBOOK_SHA256 = "3e226f091586d4d4bba8d1d8584eea7f8a7d4e06daac2c753da9518c9f835699"

EffectivePair = tuple[int, int]
RightStickValues = dict[int, tuple[EffectivePair, EffectivePair]]


def import_right_stick_values(workbook: Path) -> RightStickValues:
    if sha256(workbook.read_bytes()).hexdigest() != RIGHT_STICK_WORKBOOK_SHA256:
        raise ValuesSheetImportError("Right-stick workbook SHA-256 does not match D-093")

    rows = _read_sheet_rows(workbook, "Values")
    if len(rows) < 3 or (rows[1].get(5), rows[1].get(7)) != ("C-Stick Tilt", "C-Stick Smash"):
        raise ValuesSheetImportError("Unexpected right-stick settings in the Values sheet")
    for column, expected in enumerate(("x value", "y value") * 4, start=1):
        actual = rows[2].get(column)
        if not isinstance(actual, str) or actual.strip() != expected:
            raise ValuesSheetImportError(f"Unexpected Values sheet header in column {column}: {actual!r}")

    return index_right_stick_rows(rows[3:])


def index_right_stick_rows(rows: Iterable[dict[int, object]]) -> RightStickValues:
    values: RightStickValues = {}
    for row in rows:
        raw_x = _raw_byte(row.get(1), "raw_x")
        raw_y = _raw_byte(row.get(2), "raw_y")
        raw_index = 256 * raw_y + raw_x
        if raw_index in values:
            raise ValuesSheetImportError(f"Duplicate right-stick raw coordinate ({raw_x}, {raw_y})")
        tilt = (_integer_cell(row.get(5), "tilt_x"), _integer_cell(row.get(6), "tilt_y"))
        smash = (_integer_cell(row.get(7), "smash_x"), _integer_cell(row.get(8), "smash_y"))
        values[raw_index] = (tilt, smash)

    if len(values) != EXPECTED_RAW_COORD_COUNT:
        raise ValuesSheetImportError(
            f"Expected {EXPECTED_RAW_COORD_COUNT} right-stick raw coordinates, got {len(values)}"
        )
    return values
