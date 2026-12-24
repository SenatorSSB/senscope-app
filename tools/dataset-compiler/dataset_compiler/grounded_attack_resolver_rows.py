from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import re
from xml.etree import ElementTree
from zipfile import ZipFile

from .semantic_artifacts import GROUNDED_ATTACKS_WORKBOOK

STANDING_SHEET_NAME = "Standing"
NEUTRAL_MAP_VARIANT_HEADER = "5 - Neutral"
NEUTRAL_MAP_VARIANT_ID = "grounded_attacks.standing.neutral"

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
class GroundedAttackResolverListingRow:
    map_variant_id: str
    sheet_name: str
    map_variant_header: str
    section: str
    row: int
    priority_index: int
    source_label_raw: str
    source_label: str
    source_param_name: str
    normalized_value: float | None
    translated_predicate: str
    translated_activation: str
    color_rgb: str | None


class GroundedAttackResolverRowImportError(ValueError):
    pass


def extract_grounded_attack_standing_neutral_listing_rows(
    workbook_path: Path | str,
) -> list[GroundedAttackResolverListingRow]:
    path = Path(workbook_path)

    with ZipFile(path) as archive:
        shared_strings = _read_shared_strings(archive)
        style_fill_ids = _read_style_fill_ids(archive)
        fill_rgbs = _read_fill_rgbs(archive)
        sheet_path = _sheet_path_for_name(archive, STANDING_SHEET_NAME)
        root = ElementTree.fromstring(archive.read(sheet_path))

    map_variant_header = _read_map_variant_header(
        root, shared_strings, expected_column=12, header_row=1
    )
    if map_variant_header != NEUTRAL_MAP_VARIANT_HEADER:
        raise GroundedAttackResolverRowImportError(
            "Standing sheet neutral map header mismatch: "
            f"expected {NEUTRAL_MAP_VARIANT_HEADER!r}, got {map_variant_header!r}"
        )

    section: str | None = None
    rows: list[GroundedAttackResolverListingRow] = []
    priority_index = 0
    inherited_color_rgb: str | None = None

    for row in root.findall(".//m:sheetData/m:row", _NS):
        row_number = int(row.attrib["r"])
        action_cell = _cell_by_column(row, 2)
        if action_cell is None:
            continue

        action_value = _cell_value(action_cell, shared_strings)
        if not isinstance(action_value, str):
            continue
        action_value = action_value.strip()
        if action_value == "":
            continue

        if action_value in {"NEUTRAL", "UP", "DOWN", "SIDE"}:
            section = action_value
            continue

        if row_number == 1:
            continue

        if section is None:
            raise GroundedAttackResolverRowImportError(
                "Encountered action row before section marker at row "
                f"{row_number}: {action_value!r}"
            )

        param_name = _read_cell_text(row, 3, shared_strings)
        value_text = _read_cell_text(row, 5, shared_strings)
        translated_predicate = _read_cell_text(row, 6, shared_strings)
        translated_activation = _read_cell_text(row, 7, shared_strings)

        color_cell = _cell_by_column(row, 1)
        color_rgb: str | None = None
        if color_cell is not None:
            style_index = _cell_style_index(color_cell)
            if style_index is not None and style_index < len(style_fill_ids):
                fill_id = style_fill_ids[style_index]
                color_rgb = fill_rgbs.get(fill_id)
                if color_rgb is not None:
                    inherited_color_rgb = color_rgb

        rows.append(
            GroundedAttackResolverListingRow(
                map_variant_id=NEUTRAL_MAP_VARIANT_ID,
                sheet_name=STANDING_SHEET_NAME,
                map_variant_header=NEUTRAL_MAP_VARIANT_HEADER,
                section=section,
                row=row_number,
                priority_index=priority_index,
                source_label_raw=action_value,
                source_label=_normalize_listing_label(action_value),
                source_param_name=param_name,
                normalized_value=_parse_normalized_value(value_text),
                translated_predicate=translated_predicate,
                translated_activation=translated_activation,
                color_rgb=color_rgb if color_rgb is not None else inherited_color_rgb,
            )
        )
        priority_index += 1

    return rows


def _normalize_listing_label(label: str) -> str:
    return label.lstrip("├└─ ").strip()


def _read_map_variant_header(
    root: ElementTree.Element,
    shared_strings: list[str],
    *,
    expected_column: int,
    header_row: int,
) -> str:
    for row in root.findall(".//m:sheetData/m:row", _NS):
        if int(row.attrib["r"]) != header_row:
            continue
        header_cell = _cell_by_column(row, expected_column)
        if header_cell is None:
            break
        value = _cell_value(header_cell, shared_strings)
        if isinstance(value, str):
            return value.strip()
        break
    raise GroundedAttackResolverRowImportError(
        "Standing sheet is missing map variant header at L1"
    )


def _read_cell_text(
    row: ElementTree.Element,
    column: int,
    shared_strings: list[str],
) -> str:
    cell = _cell_by_column(row, column)
    if cell is None:
        return ""
    value = _cell_value(cell, shared_strings)
    return value.strip() if isinstance(value, str) else ""


def _parse_normalized_value(value_text: str) -> float | None:
    value = value_text.strip()
    if value in {"", "n/a", "?"}:
        return None
    try:
        return float(value)
    except ValueError:
        return None


def _cell_by_column(row: ElementTree.Element, column: int) -> ElementTree.Element | None:
    for cell in row.findall("m:c", _NS):
        cell_column, _ = _split_cell_ref(cell.attrib["r"])
        if cell_column == column:
            return cell
    return None


def _cell_style_index(cell: ElementTree.Element) -> int | None:
    value = cell.attrib.get("s")
    if value is None:
        return None
    return int(value)


def _read_shared_strings(archive: ZipFile) -> list[str]:
    if "xl/sharedStrings.xml" not in archive.namelist():
        return []

    root = ElementTree.fromstring(archive.read("xl/sharedStrings.xml"))
    strings: list[str] = []
    for item in root.findall("m:si", _NS):
        parts = [node.text or "" for node in item.iter(f"{{{_MAIN_NS}}}t")]
        strings.append("".join(parts))
    return strings


def _read_style_fill_ids(archive: ZipFile) -> list[int]:
    root = ElementTree.fromstring(archive.read("xl/styles.xml"))
    cell_xfs = root.find("m:cellXfs", _NS)
    if cell_xfs is None:
        raise GroundedAttackResolverRowImportError("Workbook styles are missing cellXfs")
    return [int(xf.attrib.get("fillId", "0")) for xf in cell_xfs.findall("m:xf", _NS)]


def _read_fill_rgbs(archive: ZipFile) -> dict[int, str]:
    root = ElementTree.fromstring(archive.read("xl/styles.xml"))
    fills = root.find("m:fills", _NS)
    if fills is None:
        raise GroundedAttackResolverRowImportError("Workbook styles are missing fills")

    fill_rgbs: dict[int, str] = {}
    for fill_id, fill in enumerate(fills.findall("m:fill", _NS)):
        foreground = fill.find(".//m:fgColor", _NS)
        if foreground is None:
            continue
        rgb = foreground.attrib.get("rgb")
        if rgb is None:
            continue
        fill_rgbs[fill_id] = _normalize_argb_to_rgb(rgb)
    return fill_rgbs


def _normalize_argb_to_rgb(value: str) -> str:
    if len(value) == 8:
        return f"#{value[2:].upper()}"
    if len(value) == 6:
        return f"#{value.upper()}"
    raise GroundedAttackResolverRowImportError(
        f"Unsupported fill RGB encoding: {value!r}"
    )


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

    raise GroundedAttackResolverRowImportError(f"Workbook is missing a {sheet_name!r} sheet")


def _cell_value(cell: ElementTree.Element, shared_strings: list[str]) -> object:
    cell_type = cell.attrib.get("t")

    if cell_type == "inlineStr":
        return "".join(node.text or "" for node in cell.iter(f"{{{_MAIN_NS}}}t"))

    value = cell.find("m:v", _NS)
    if value is None or value.text is None:
        return None

    if cell_type == "s":
        return shared_strings[int(value.text)]

    return value.text


def _split_cell_ref(cell_ref: str) -> tuple[int, int]:
    match = _CELL_REF_RE.fullmatch(cell_ref)
    if match is None:
        raise GroundedAttackResolverRowImportError(
            f"Unsupported cell reference: {cell_ref}"
        )

    column_ref, row_ref = match.groups()
    column = 0
    for character in column_ref:
        column = column * 26 + ord(character) - ord("A") + 1
    return column, int(row_ref)
