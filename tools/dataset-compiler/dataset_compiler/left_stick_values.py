from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import re
from typing import Iterable
from xml.etree import ElementTree
from zipfile import ZipFile

LEFT_STICK_VALUES_WORKBOOK = "GC Left Stick Values & Vectors.xlsx"
INPUT_SOURCE = "LEFT_STICK"
EXPECTED_RAW_COORD_COUNT = 256 * 256

_MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
_REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships"
_OFFICE_REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
_NS = {
    "m": _MAIN_NS,
    "r": _OFFICE_REL_NS,
    "rel": _REL_NS,
}
_CELL_REF_RE = re.compile(r"([A-Z]+)([0-9]+)")


@dataclass(frozen=True)
class LeftStickValueRecord:
    input_source: str
    raw_x: int
    raw_y: int
    effective_x: int
    effective_y: int


class ValuesSheetImportError(ValueError):
    pass


def import_left_stick_values(workbook_path: Path | str) -> list[LeftStickValueRecord]:
    path = Path(workbook_path)
    rows = _read_sheet_rows(path, "Values")
    data_rows = _values_data_rows(rows)
    records = [_record_from_row(row) for row in data_rows]

    _validate_raw_coordinate_uniqueness(records)

    return records


def _read_sheet_rows(workbook_path: Path, sheet_name: str) -> list[dict[int, object]]:
    with ZipFile(workbook_path) as archive:
        shared_strings = _read_shared_strings(archive)
        sheet_path = _sheet_path_for_name(archive, sheet_name)
        root = ElementTree.fromstring(archive.read(sheet_path))

    parsed_rows: list[dict[int, object]] = []
    for row in root.findall(".//m:sheetData/m:row", _NS):
        parsed_row: dict[int, object] = {}
        for cell in row.findall("m:c", _NS):
            column, _ = _split_cell_ref(cell.attrib["r"])
            parsed_row[column] = _cell_value(cell, shared_strings)
        parsed_rows.append(parsed_row)
    return parsed_rows


def _read_shared_strings(archive: ZipFile) -> list[str]:
    if "xl/sharedStrings.xml" not in archive.namelist():
        return []

    root = ElementTree.fromstring(archive.read("xl/sharedStrings.xml"))
    strings: list[str] = []
    for item in root.findall("m:si", _NS):
        parts = [node.text or "" for node in item.iter(f"{{{_MAIN_NS}}}t")]
        strings.append("".join(parts))
    return strings


def _sheet_path_for_name(archive: ZipFile, sheet_name: str) -> str:
    workbook = ElementTree.fromstring(archive.read("xl/workbook.xml"))
    rels = ElementTree.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
    rel_targets = {
        rel.attrib["Id"]: rel.attrib["Target"] for rel in rels.findall("rel:Relationship", _NS)
    }

    for sheet in workbook.findall(".//m:sheets/m:sheet", _NS):
        if sheet.attrib.get("name") != sheet_name:
            continue
        rel_id = sheet.attrib[f"{{{_OFFICE_REL_NS}}}id"]
        target = rel_targets[rel_id]
        return f"xl/{target}" if not target.startswith("/") else target.lstrip("/")

    raise ValuesSheetImportError(f"Workbook is missing a {sheet_name!r} sheet")


def _cell_value(cell: ElementTree.Element, shared_strings: list[str]) -> object:
    cell_type = cell.attrib.get("t")

    if cell_type == "inlineStr":
        return "".join(node.text or "" for node in cell.iter(f"{{{_MAIN_NS}}}t"))

    value = cell.find("m:v", _NS)
    if value is None or value.text is None:
        return None

    if cell_type == "s":
        return shared_strings[int(value.text)]

    if cell_type == "b":
        return value.text == "1"

    return float(value.text)


def _split_cell_ref(cell_ref: str) -> tuple[int, int]:
    match = _CELL_REF_RE.fullmatch(cell_ref)
    if match is None:
        raise ValuesSheetImportError(f"Unsupported cell reference: {cell_ref}")

    column_ref, row_ref = match.groups()
    column = 0
    for character in column_ref:
        column = column * 26 + ord(character) - ord("A") + 1
    return column, int(row_ref)


def _values_data_rows(rows: list[dict[int, object]]) -> Iterable[dict[int, object]]:
    if len(rows) < 4:
        raise ValuesSheetImportError("Values sheet does not contain data rows")

    header = rows[2]
    expected_header = {
        1: "x value",
        2: "y value",
        3: "x value",
        4: "y value",
    }
    for column, expected in expected_header.items():
        if header.get(column) != expected:
            raise ValuesSheetImportError(
                f"Unexpected Values sheet header in column {column}: {header.get(column)!r}"
            )

    return rows[3:]


def _record_from_row(row: dict[int, object]) -> LeftStickValueRecord:
    raw_x = _raw_byte(row.get(1), "raw_x")
    raw_y = _raw_byte(row.get(2), "raw_y")
    effective_x = _integer_cell(row.get(3), "effective_x")
    effective_y = _integer_cell(row.get(4), "effective_y")

    return LeftStickValueRecord(
        input_source=INPUT_SOURCE,
        raw_x=raw_x,
        raw_y=raw_y,
        effective_x=effective_x,
        effective_y=effective_y,
    )


def _raw_byte(value: object, name: str) -> int:
    number = _integer_cell(value, name)
    if number < 0 or number > 255:
        raise ValuesSheetImportError(f"{name} must be between 0 and 255, got {number}")
    return number


def _integer_cell(value: object, name: str) -> int:
    if not isinstance(value, float) or not value.is_integer():
        raise ValuesSheetImportError(f"{name} must be an integer-valued numeric cell, got {value!r}")
    return int(value)


def _validate_raw_coordinate_uniqueness(records: list[LeftStickValueRecord]) -> None:
    seen: set[tuple[int, int]] = set()
    duplicates: list[tuple[int, int]] = []

    for record in records:
        coord = (record.raw_x, record.raw_y)
        if coord in seen:
            duplicates.append(coord)
        seen.add(coord)

    if duplicates:
        preview = ", ".join(f"({x}, {y})" for x, y in duplicates[:5])
        raise ValuesSheetImportError(f"Duplicate raw coordinates in Values sheet: {preview}")

    if len(records) != EXPECTED_RAW_COORD_COUNT:
        raise ValuesSheetImportError(
            f"Expected {EXPECTED_RAW_COORD_COUNT} raw coordinates, got {len(records)}"
        )
