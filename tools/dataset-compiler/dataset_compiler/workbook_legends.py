from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import re
from xml.etree import ElementTree
from zipfile import ZipFile

GROUNDED_MOVEMENTS_WORKBOOK = (
    "IO Stick Maps/IO Stick Maps/Grounded Movements/Values & Maps.xlsx"
)
GROUNDED_MOVEMENTS_MAP_FAMILY_ID = "grounded_movements"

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
class RuleLegendEntry:
    map_family_id: str
    sheet_name: str
    row: int
    label: str
    color_rgb: str
    raw_fill_encoding: str


class WorkbookLegendImportError(ValueError):
    pass


def extract_workbook_legend(
    workbook_path: Path | str,
    sheet_name: str,
    *,
    map_family_id: str = GROUNDED_MOVEMENTS_MAP_FAMILY_ID,
) -> list[RuleLegendEntry]:
    path = Path(workbook_path)

    with ZipFile(path) as archive:
        shared_strings = _read_shared_strings(archive)
        style_fill_ids = _read_style_fill_ids(archive)
        fill_rgbs = _read_fill_rgbs(archive)
        sheet_path = _sheet_path_for_name(archive, sheet_name)
        root = ElementTree.fromstring(archive.read(sheet_path))

    entries: list[RuleLegendEntry] = []
    for row in root.findall(".//m:sheetData/m:row", _NS):
        row_number = int(row.attrib["r"])
        color_cell = _cell_by_column(row, 1)
        label_cell = _cell_by_column(row, 2)
        if color_cell is None or label_cell is None:
            continue

        label = _cell_value(label_cell, shared_strings)
        if not isinstance(label, str) or label in {"", "#"}:
            continue

        style_index = _cell_style_index(color_cell)
        if style_index is None or style_index >= len(style_fill_ids):
            continue

        fill_id = style_fill_ids[style_index]
        color_rgb = fill_rgbs.get(fill_id)
        if color_rgb is None:
            continue

        entries.append(
            RuleLegendEntry(
                map_family_id=map_family_id,
                sheet_name=sheet_name,
                row=row_number,
                label=label,
                color_rgb=color_rgb,
                raw_fill_encoding=f"style={style_index};fill={fill_id}",
            )
        )

    return entries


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
        raise WorkbookLegendImportError("Workbook styles are missing cellXfs")
    return [int(xf.attrib.get("fillId", "0")) for xf in cell_xfs.findall("m:xf", _NS)]


def _read_fill_rgbs(archive: ZipFile) -> dict[int, str]:
    root = ElementTree.fromstring(archive.read("xl/styles.xml"))
    fills = root.find("m:fills", _NS)
    if fills is None:
        raise WorkbookLegendImportError("Workbook styles are missing fills")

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
    raise WorkbookLegendImportError(f"Unsupported fill RGB encoding: {value!r}")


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

    raise WorkbookLegendImportError(f"Workbook is missing a {sheet_name!r} sheet")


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
        raise WorkbookLegendImportError(f"Unsupported cell reference: {cell_ref}")

    column_ref, row_ref = match.groups()
    column = 0
    for character in column_ref:
        column = column * 26 + ord(character) - ord("A") + 1
    return column, int(row_ref)
