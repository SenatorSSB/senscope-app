from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import posixpath
import re
from tempfile import TemporaryDirectory
from typing import Literal
from xml.etree import ElementTree
from zipfile import ZipFile

from .png_fixtures import read_png_image
from .workbook_legends import extract_workbook_legend

GROUNDED_ATTACKS_WORKBOOK = (
    "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx"
)
GROUNDED_ATTACKS_STANDING_SHEET = "Standing"
GROUNDED_ATTACKS_STANDING_NEUTRAL_VARIANT_HEADER = "5 - Neutral"
GROUNDED_ATTACKS_STANDING_NEUTRAL_MAP_VARIANT_ID = "grounded_attacks.standing.neutral"

_MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
_REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships"
_OFFICE_REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
_DRAWING_NS = "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"
_DRAWING_MAIN_NS = "http://schemas.openxmlformats.org/drawingml/2006/main"
_NS = {
    "m": _MAIN_NS,
    "r": _OFFICE_REL_NS,
    "rel": _REL_NS,
    "xdr": _DRAWING_NS,
    "a": _DRAWING_MAIN_NS,
}
_CELL_REF_RE = re.compile(r"([A-Z]+)([0-9]+)")

WorkbookEmbeddedMapRole = Literal[
    "semantic_color_source", "visual_artifact_shadowed", "unknown_image_role"
]


@dataclass(frozen=True)
class WorkbookEmbeddedMapInspection:
    map_variant_id: str
    workbook_path: str
    sheet_name: str
    variant_header: str
    variant_header_cell: str
    image_anchor_cell: str
    image_anchor_column: int
    image_anchor_row: int
    drawing_path: str
    image_part_path: str
    image_width: int
    image_height: int
    unique_colors: tuple[str, ...]
    semantic_label_colors: tuple[str, ...]
    non_semantic_colors: tuple[str, ...]
    classification: WorkbookEmbeddedMapRole
    classification_reasons: tuple[str, ...]


class WorkbookEmbeddedMapInspectionError(ValueError):
    pass


def inspect_grounded_attack_standing_neutral_embedded_map(
    workbook_path: Path | str,
) -> WorkbookEmbeddedMapInspection:
    path = Path(workbook_path)

    with ZipFile(path) as archive:
        shared_strings = _read_shared_strings(archive)
        sheet_path = _sheet_path_for_name(archive, GROUNDED_ATTACKS_STANDING_SHEET)
        sheet_root = ElementTree.fromstring(archive.read(sheet_path))
        variant_header_cell = _find_cell_ref_by_value(
            sheet_root,
            shared_strings=shared_strings,
            expected_value=GROUNDED_ATTACKS_STANDING_NEUTRAL_VARIANT_HEADER,
        )
        if variant_header_cell is None:
            raise WorkbookEmbeddedMapInspectionError(
                "Standing sheet is missing a '5 - Neutral' header cell"
            )
        variant_column, variant_row = _split_cell_ref(variant_header_cell)

        drawing_path = _sheet_drawing_path(archive, sheet_path, sheet_root)
        drawing_root = ElementTree.fromstring(archive.read(drawing_path))
        image_part_path, image_anchor_column, image_anchor_row = (
            _find_embedded_image_for_column(
                archive,
                drawing_path=drawing_path,
                drawing_root=drawing_root,
                target_column=variant_column,
                target_row=variant_row,
            )
        )

        with TemporaryDirectory() as temp_dir:
            temp_image_path = Path(temp_dir) / Path(image_part_path).name
            temp_image_path.write_bytes(archive.read(image_part_path))
            image = read_png_image(temp_image_path)

    unique_colors = tuple(
        sorted({pixel for row in image.pixels for pixel in row})
    )
    semantic_label_colors = tuple(
        sorted(
            {
                entry.color_rgb
                for entry in extract_workbook_legend(
                    path,
                    GROUNDED_ATTACKS_STANDING_SHEET,
                    map_family_id="grounded_attacks",
                )
            }
        )
    )

    classification, non_semantic_colors, classification_reasons = (
        classify_embedded_map_color_role(
            unique_colors=unique_colors,
            semantic_label_colors=semantic_label_colors,
        )
    )

    return WorkbookEmbeddedMapInspection(
        map_variant_id=GROUNDED_ATTACKS_STANDING_NEUTRAL_MAP_VARIANT_ID,
        workbook_path=GROUNDED_ATTACKS_WORKBOOK,
        sheet_name=GROUNDED_ATTACKS_STANDING_SHEET,
        variant_header=GROUNDED_ATTACKS_STANDING_NEUTRAL_VARIANT_HEADER,
        variant_header_cell=variant_header_cell,
        image_anchor_cell=_cell_ref(image_anchor_column, image_anchor_row),
        image_anchor_column=image_anchor_column,
        image_anchor_row=image_anchor_row,
        drawing_path=drawing_path,
        image_part_path=image_part_path,
        image_width=image.width,
        image_height=image.height,
        unique_colors=unique_colors,
        semantic_label_colors=semantic_label_colors,
        non_semantic_colors=non_semantic_colors,
        classification=classification,
        classification_reasons=classification_reasons,
    )


def classify_embedded_map_color_role(
    *,
    unique_colors: tuple[str, ...],
    semantic_label_colors: tuple[str, ...],
) -> tuple[WorkbookEmbeddedMapRole, tuple[str, ...], tuple[str, ...]]:
    semantic_colors = set(semantic_label_colors)
    non_semantic_colors = tuple(
        sorted(color for color in unique_colors if color not in semantic_colors)
    )

    if len(non_semantic_colors) == 0:
        return (
            "semantic_color_source",
            non_semantic_colors,
            ("All embedded-map colors match workbook semantic label colors.",),
        )

    dimmed_pairs: list[tuple[str, str]] = []
    unresolved_colors: list[str] = []
    for color in non_semantic_colors:
        parent = _find_dimmed_semantic_parent(color, semantic_colors)
        if parent is None:
            unresolved_colors.append(color)
            continue
        dimmed_pairs.append((color, parent))

    if len(unresolved_colors) == 0 and len(dimmed_pairs) > 0:
        pair_summary = ", ".join(
            f"{dimmed}->{parent}" for dimmed, parent in sorted(dimmed_pairs)
        )
        return (
            "visual_artifact_shadowed",
            non_semantic_colors,
            (
                "Embedded map contains non-semantic dimmed color variants of semantic colors.",
                f"Dimmed color evidence: {pair_summary}",
            ),
        )

    unresolved_summary = ", ".join(unresolved_colors)
    return (
        "unknown_image_role",
        non_semantic_colors,
        (
            "Embedded map contains colors that cannot be mapped to workbook semantic colors.",
            f"Unresolved colors: {unresolved_summary}",
        ),
    )


def _find_dimmed_semantic_parent(
    color_hex: str, semantic_colors: set[str]
) -> str | None:
    color = _parse_hex_color(color_hex)
    for semantic_hex in semantic_colors:
        semantic_color = _parse_hex_color(semantic_hex)
        ratios: list[float] = []
        valid = True
        for channel, semantic_channel in zip(color, semantic_color):
            if semantic_channel == 0:
                if channel != 0:
                    valid = False
                    break
                continue
            if channel <= 0 or channel >= semantic_channel:
                valid = False
                break
            ratios.append(channel / semantic_channel)
        if not valid or len(ratios) == 0:
            continue
        ratio_min = min(ratios)
        ratio_max = max(ratios)
        ratio_mean = sum(ratios) / len(ratios)
        if ratio_max - ratio_min <= 0.08 and 0.35 <= ratio_mean <= 0.85:
            return semantic_hex
    return None


def _parse_hex_color(value: str) -> tuple[int, int, int]:
    if not re.fullmatch(r"#[0-9A-F]{6}", value):
        raise WorkbookEmbeddedMapInspectionError(
            f"Unsupported color encoding: {value!r}"
        )
    return (int(value[1:3], 16), int(value[3:5], 16), int(value[5:7], 16))


def _find_embedded_image_for_column(
    archive: ZipFile,
    *,
    drawing_path: str,
    drawing_root: ElementTree.Element,
    target_column: int,
    target_row: int,
) -> tuple[str, int, int]:
    drawing_rels_path = posixpath.join(
        posixpath.dirname(drawing_path),
        "_rels",
        f"{Path(drawing_path).name}.rels",
    )
    drawing_rels_root = ElementTree.fromstring(archive.read(drawing_rels_path))
    rel_targets = {
        rel.attrib["Id"]: rel.attrib["Target"]
        for rel in drawing_rels_root.findall("rel:Relationship", _NS)
    }

    anchors = _iter_drawing_anchors(drawing_root)
    matching_anchors = [
        anchor
        for anchor in anchors
        if anchor.column == target_column and anchor.relationship_id in rel_targets
    ]
    if len(matching_anchors) == 0:
        raise WorkbookEmbeddedMapInspectionError(
            f"Could not find embedded image anchor for column {target_column}"
        )

    selected = sorted(
        matching_anchors,
        key=lambda anchor: abs(anchor.row - target_row),
    )[0]
    target = rel_targets[selected.relationship_id]
    image_part_path = _resolve_part_path(drawing_path, target)
    return image_part_path, selected.column, selected.row


@dataclass(frozen=True)
class _DrawingAnchor:
    column: int
    row: int
    relationship_id: str


def _iter_drawing_anchors(drawing_root: ElementTree.Element) -> list[_DrawingAnchor]:
    anchors: list[_DrawingAnchor] = []
    for anchor in drawing_root.findall("xdr:oneCellAnchor", _NS) + drawing_root.findall(
        "xdr:twoCellAnchor", _NS
    ):
        from_node = anchor.find("xdr:from", _NS)
        if from_node is None:
            continue
        column_text = from_node.findtext("xdr:col", namespaces=_NS)
        row_text = from_node.findtext("xdr:row", namespaces=_NS)
        if column_text is None or row_text is None:
            continue
        blip = anchor.find(".//a:blip", _NS)
        if blip is None:
            continue
        relationship_id = blip.attrib.get(f"{{{_OFFICE_REL_NS}}}embed")
        if relationship_id is None:
            continue
        anchors.append(
            _DrawingAnchor(
                column=int(column_text) + 1,
                row=int(row_text) + 1,
                relationship_id=relationship_id,
            )
        )
    return anchors


def _resolve_part_path(base_part_path: str, target: str) -> str:
    if target.startswith("/"):
        return target.lstrip("/")
    return posixpath.normpath(
        posixpath.join(posixpath.dirname(base_part_path), target)
    )


def _sheet_drawing_path(
    archive: ZipFile,
    sheet_path: str,
    sheet_root: ElementTree.Element,
) -> str:
    drawing = sheet_root.find("m:drawing", _NS)
    if drawing is None:
        raise WorkbookEmbeddedMapInspectionError(
            f"Worksheet {sheet_path} does not declare an embedded drawing"
        )
    drawing_rel_id = drawing.attrib.get(f"{{{_OFFICE_REL_NS}}}id")
    if drawing_rel_id is None:
        raise WorkbookEmbeddedMapInspectionError(
            f"Worksheet {sheet_path} drawing is missing relationship id"
        )

    sheet_rels_path = posixpath.join(
        posixpath.dirname(sheet_path), "_rels", f"{Path(sheet_path).name}.rels"
    )
    sheet_rels_root = ElementTree.fromstring(archive.read(sheet_rels_path))
    for relationship in sheet_rels_root.findall("rel:Relationship", _NS):
        if relationship.attrib.get("Id") != drawing_rel_id:
            continue
        target = relationship.attrib["Target"]
        return _resolve_part_path(sheet_path, target)

    raise WorkbookEmbeddedMapInspectionError(
        f"Worksheet {sheet_path} is missing drawing relationship {drawing_rel_id}"
    )


def _find_cell_ref_by_value(
    sheet_root: ElementTree.Element,
    *,
    shared_strings: list[str],
    expected_value: str,
) -> str | None:
    for cell in sheet_root.findall(".//m:sheetData/m:row/m:c", _NS):
        value = _cell_value(cell, shared_strings)
        if value == expected_value:
            return cell.attrib["r"]
    return None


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
        rel.attrib["Id"]: rel.attrib["Target"]
        for rel in rels.findall("rel:Relationship", _NS)
    }

    for sheet in workbook.findall(".//m:sheets/m:sheet", _NS):
        if sheet.attrib.get("name") != sheet_name:
            continue
        rel_id = sheet.attrib[f"{{{_OFFICE_REL_NS}}}id"]
        target = rel_targets[rel_id]
        return f"xl/{target}" if not target.startswith("/") else target.lstrip("/")

    raise WorkbookEmbeddedMapInspectionError(
        f"Workbook is missing a {sheet_name!r} sheet"
    )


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
        raise WorkbookEmbeddedMapInspectionError(
            f"Unsupported cell reference: {cell_ref}"
        )

    column_ref, row_ref = match.groups()
    column = 0
    for character in column_ref:
        column = column * 26 + ord(character) - ord("A") + 1
    return column, int(row_ref)


def _cell_ref(column: int, row: int) -> str:
    if column <= 0 or row <= 0:
        raise WorkbookEmbeddedMapInspectionError(
            f"Expected positive row and column, got row={row}, column={column}"
        )
    quotient = column
    letters = ""
    while quotient > 0:
        quotient, remainder = divmod(quotient - 1, 26)
        letters = chr(ord("A") + remainder) + letters
    return f"{letters}{row}"
