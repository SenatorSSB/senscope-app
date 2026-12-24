"""Compile the approved frame-one LEFT_STICK B-special rules."""

from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

from .workbook_legends import (
    _NS,
    _cell_style_index,
    _cell_value,
    _read_fill_rgbs,
    _read_shared_strings,
    _read_style_fill_ids,
    _sheet_path_for_name,
    _split_cell_ref,
)

FAMILY = "special_action_selection"
SITUATIONS = ("Standing", "Crouching", "Airborne")
OUTCOME_LABELS = {
    "NEUTRAL_B": "Neutral-B",
    "WEAK_SIDE_B": "Weak Side-B",
    "STRONG_SIDE_B": "Strong Side-B",
    "UP_B": "Up-B",
    "DOWN_B": "Down-B",
}
SOURCE_KEYS = {
    situation: (
        f"special_action_selection_{situation.lower()}_frame_one_left_stick",
        f"ssbu_left_stick_special_action_selection_{situation.lower()}_frame_one_v1",
    )
    for situation in SITUATIONS
}
SITUATION_BY_MAP_ID = {
    f"{FAMILY}.{situation.lower()}.frame_one": situation for situation in SITUATIONS
}
RESOLVER_PATH = (
    "data/compiled/ssbu-13.0.1-gc-left-stick/semantic_resolvers/"
    "special_action_selection.v0.json"
)
RESOLVER_SHA256 = "6f43068021d358a090d0cdb4f4299e4bfb0ee88a9865effe7041dc92e8eff378"
DECISION_PATH = "docs/research/SPECIAL_ACTION_SELECTION_FRAME_ONE_APPROVAL_2026-11-29.md"
WORKBOOK = "Analog Input Mappings manual checks.xlsx"
SHEET = "Specials (need weak up b)"
MANUAL_LABELS = {
    "#CCCCCC": ("Neutral-B",) * 3,
    "#FFF2CC": ("Weak Side-B",) * 3,
    "#FFE599": ("Strong Side-B",) * 3,
    "#D5A6BD": ("Up-B",) * 3,
    "#EAD1DC": ("Up-B",) * 3,
    "#93C47D": ("Down-B",) * 3,
    "#CFE2F3": ("Weak Side-B", "Weak Side-B", "Down-B"),
    "#9FC5E8": ("Strong Side-B", "Strong Side-B", "Down-B"),
    "#6FA8DC": ("Weak Side-B", "Down-B", "Down-B"),
}
EXPECTED_MEMBERSHIP_COUNTS = (
    (3213, 1832, 1068, 2371, 1757),
    (3213, 1562, 1068, 2371, 2027),
    (3213, 1326, 960, 2371, 2371),
)


def _manual_cells(path: Path):
    with ZipFile(path) as archive:
        styles = _read_style_fill_ids(archive)
        fills = _read_fill_rgbs(archive)
        strings = _read_shared_strings(archive)
        sheet = ElementTree.fromstring(archive.read(_sheet_path_for_name(archive, SHEET)))

    cells = {
        _split_cell_ref(cell.attrib["r"]): cell
        for cell in sheet.findall("./m:sheetData/m:row/m:c", _NS)
    }
    for (column, row), cell in cells.items():
        if not (2 <= column <= 89 and 2 <= row <= 178):
            continue
        style = _cell_style_index(cell)
        if style is None or styles[style] in (0, 1):
            continue
        color = fills.get(styles[style])
        if color not in MANUAL_LABELS:
            raise ValueError(f"Unknown manual Specials fill at {cell.attrib['r']}: {color}")
        offset_x = int(_cell_value(cells[column, 1], strings))
        offset_y = int(_cell_value(cells[1, row], strings))
        yield 128 + offset_x, 128 + (offset_y if row < 90 else -offset_y), MANUAL_LABELS[color]


def _predicates(x: int, y: int, thresholds: dict[str, int]) -> dict[str, bool]:
    side = thresholds["side_min_abs_x"]
    strong_side = thresholds["strong_side_min_abs_x"]
    vertical = thresholds["vertical_min_abs_y"]
    deep_down = thresholds["crouch_deep_down_max_y"]
    return {
        f"abs(x) >= {side}": abs(x) >= side,
        f"abs(x) >= {strong_side}": abs(x) >= strong_side,
        f"y >= {vertical}": y >= vertical,
        f"y <= {-vertical}": y <= -vertical,
        f"abs(x) >= {side} && y <= {deep_down}": abs(x) >= side and y <= deep_down,
        "otherwise": True,
    }


def special_rule_provenance_matches(candidate, variant, lookup, source, expected_output_ids) -> bool:
    map_id = candidate["map_variant_id"]
    situation = SITUATION_BY_MAP_ID.get(map_id)
    if situation is None or variant is None or lookup is None or source is None:
        return False
    registry_id, source_id = SOURCE_KEYS[situation]
    return (
        (source["registry_id"], source["source_id"]) == (registry_id, source_id)
        and candidate.get("promoted_source_reference") == {
            "registry_id": registry_id, "source_id": source_id,
        }
        and candidate.get("resolved_lookup_available") is True
        and candidate.get("source_authority_observed") == "OWNER_APPROVED_RULE"
        and candidate.get("context") == variant.get("context")
        and variant.get("source_authority") == "OWNER_APPROVED_RULE"
        and variant.get("png_paths") == []
        and variant.get("context", {}).get("source_state") == situation
        and variant.get("context", {}).get("special_input_frame") == 1
        and lookup.get("strategy") == "RULE_COMPILED"
        and not lookup.get("raw_overrides")
        and lookup.get("outcomes_by_output_id", {}).keys() == expected_output_ids
        and source.get("authority_kind") == "rule_compiled_semantic_lookup"
        and source.get("source_authority") == "owner_approved_rule"
        and source.get("source_label_authority") == "owner_approved_rule"
        and source.get("validation_status") == "owner_approved_rule_replay"
        and "raw_override_summary" not in source
        and "validation_fixture_path" not in source
        and source.get("validation_counts") == {
            "inspected_output_id_count": 9721, "matched_output_id_count": 9721,
            "mismatched_output_id_count": 0, "deterministic_by_output_id": True,
            "raw_override_count": 0,
        }
        and source.get("rule_provenance") == {
            "input_frame": 1, "owner_decision_path": DECISION_PATH,
            "resolver_path": RESOLVER_PATH, "resolver_sha256": RESOLVER_SHA256,
            "generated_raw_count": 65536, "generated_output_id_count": 10241,
            "direct_manual_output_id_count": 4913, "additional_mirrored_output_id_count": 4808,
        }
    )


def build_frame_one_special_maps(source_root, output_by_raw_coord, effective_output_by_id):
    resolver_bytes = (Path(__file__).resolve().parents[3] / RESOLVER_PATH).read_bytes()
    if sha256(resolver_bytes).hexdigest() != RESOLVER_SHA256:
        raise ValueError("Frame-one special resolver differs from the owner-approved revision")
    resolver = json.loads(resolver_bytes)
    lookup_by_situation = {situation: {} for situation in SITUATIONS}
    for output_id, output in sorted(effective_output_by_id.items()):
        predicates = _predicates(output.effective_x, output.effective_y, resolver["thresholds"])
        for situation in SITUATIONS:
            priority = resolver["contexts"][situation.upper()]["priority"]
            result = next(rule["result"] for rule in priority if predicates[rule["condition"]])
            lookup_by_situation[situation][output_id] = OUTCOME_LABELS[result]

    direct, mirrored = set(), set()
    comparisons = 0
    for raw_x, raw_y, expected in _manual_cells(source_root / WORKBOOK):
        output_id = output_by_raw_coord[raw_x, raw_y]
        mirror_id = output_by_raw_coord[256 - raw_x, raw_y]
        output, mirror = effective_output_by_id[output_id], effective_output_by_id[mirror_id]
        if (mirror.effective_x, mirror.effective_y) != (-output.effective_x, output.effective_y):
            raise ValueError(f"Measured Specials mirror differs at {(raw_x, raw_y)}")
        for checked_id in (output_id, mirror_id):
            for situation, label in zip(SITUATIONS, expected, strict=True):
                if lookup_by_situation[situation][checked_id] != label:
                    raise ValueError(f"Manual Specials comparison failed: {situation} {checked_id}")
        comparisons += 1
        direct.add(output_id)
        mirrored.add(mirror_id)
    compared = len(direct | mirrored)
    if (len(output_by_raw_coord), len(effective_output_by_id), comparisons, len(direct), compared) != (
        65536, 10241, 13083, 4913, 9721
    ):
        raise ValueError("Frame-one Specials lookup or manual comparison coverage changed")

    for situation, expected_counts in zip(SITUATIONS, EXPECTED_MEMBERSHIP_COUNTS, strict=True):
        outcomes = lookup_by_situation[situation]
        counts = Counter(outcomes.values())
        if tuple(counts[label] for label in OUTCOME_LABELS.values()) != expected_counts:
            raise ValueError(f"Frame-one Specials membership counts changed: {situation}")
        registry_id, source_id = SOURCE_KEYS[situation]
        map_id = f"{FAMILY}.{situation.lower()}.frame_one"
        label = f"{situation} / Frame one"
        context = {
            "state_group": "AIRBORNE" if situation == "Airborne" else "GROUNDED",
            "input_family": "SPECIAL",
            "source_state": situation,
            "special_input_frame": 1,
        }
        yield (
            {
                "map_variant_id": map_id, "dataset_id": "ssbu-13.0.1-gc-left-stick",
                "label": label, "map_family_id": FAMILY, "input_source": "LEFT_STICK",
                "context": context, "workbook_path": WORKBOOK, "sheet_name": SHEET,
                "png_paths": [], "source_authority": "OWNER_APPROVED_RULE",
            },
            {
                "map_variant_id": map_id, "input_source": "LEFT_STICK",
                "strategy": "RULE_COMPILED", "outcomes_by_output_id": outcomes,
            },
            {
                "source_id": source_id, "registry_id": registry_id,
                "source_kind": "validated_resolved_outcome_membership",
                "requirement_label": f"{situation} frame-one B-special outcomes",
                "input_source": "LEFT_STICK",
                "scope": f"Special attacks / {situation} / Frame one / LEFT_STICK",
                "context": f"{situation.lower()}_special_action_selection_frame_one",
                "authority_kind": "rule_compiled_semantic_lookup",
                "validation_status": "owner_approved_rule_replay",
                "source_authority": "owner_approved_rule",
                "source_label_authority": "owner_approved_rule",
                "source_workbook": WORKBOOK, "source_sheet": SHEET, "source_variant": label,
                "map_variant_id": map_id, "map_variant_label": label, "map_variant_header": situation,
                "limitations": [
                    "Ordinary frame-one LEFT_STICK B input in the named situation.",
                    "Weak and strong are Side-B input variants. Their move effects depend on the fighter.",
                ],
                "validation_counts": {
                    "inspected_output_id_count": compared, "matched_output_id_count": compared,
                    "mismatched_output_id_count": 0, "deterministic_by_output_id": True,
                    "raw_override_count": 0,
                },
                "rule_provenance": {
                    "input_frame": 1, "owner_decision_path": DECISION_PATH,
                    "resolver_path": RESOLVER_PATH, "resolver_sha256": RESOLVER_SHA256,
                    "generated_raw_count": len(output_by_raw_coord),
                    "generated_output_id_count": len(outcomes),
                    "direct_manual_output_id_count": len(direct),
                    "additional_mirrored_output_id_count": len(mirrored - direct),
                },
            },
        )
