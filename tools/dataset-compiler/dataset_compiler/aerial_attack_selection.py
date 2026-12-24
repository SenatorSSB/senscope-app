"""Replay the scoped owner-approved frame-one aerial rules over measured LEFT_STICK IDs."""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from hashlib import sha256
from io import BytesIO
from math import atan2
from pathlib import Path
from typing import Any
from xml.etree import ElementTree
from zipfile import ZipFile

from .effective_outputs import LeftStickOutputTables
from .semantic_artifacts import (
    RESOLVED_OUTCOME_MEMBERSHIP_SOURCE_KIND,
    output_id_membership_record,
)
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

FAMILY = "aerial_attack_selection"
SCENARIO = "established_fall_frame_one"
APPROVAL = "docs/research/AERIAL_ATTACK_SELECTION_FRAME_ONE_APPROVAL_2026-12-05.md"
MANUAL_WORKBOOK = "Analog Input Mappings manual checks.xlsx"
MANUAL_SHA256 = "7f136323e2e51d6e40d124d1b334af68d664961954c1938aa89ed6590ba566f2"
NEUTRAL_COMPONENT_CUTOFF = 48
ANGLED_COMPONENT_CUTOFF = 24
VERTICAL_RADIANS = 0.8727
RICHTER_MIN_RADIANS = 0.2600
RICHTER_MAX_RADIANS = 1.1345

LABELS = {
    "nair": "Nair",
    "fair_bair": "Fair/Bair",
    "straight_fair_bair": "Straight Fair/Bair",
    "angled_fair_bair": "Angled Fair/Bair",
    "up_air": "Up Air",
    "dair": "Dair",
}


@dataclass(frozen=True)
class FighterRule:
    fighter: str
    sheet: str
    horizontal_key: str
    painted_cells: int
    reflected_ids: int
    interpolated_cells: int
    covered_ids: int
    extrapolated_ids: int
    # Each tuple is outcome key, effective ID count, raw count, membership SHA-256.
    partitions: tuple[tuple[str, int, int, str], ...]


NAIR_PARTITION = (
    "nair", 1681, 5041, "1d0469c1f2cbde6896972a1b03e989af107adff8a3d769c48b41fd5b1728ff1a",
)
FIGHTER_RULES = (
    FighterRule(
        "Mario", "Attacks - Air", "fair_bair", 6680, 9989, 0, 9989, 252,
        (
            NAIR_PARTITION,
            ("fair_bair", 4744, 34086, "b63bba4cd7f831724930e0d516b3a636fe2113905fd3aa23feb6bdeb5c1788a7"),
            ("up_air", 1908, 13094, "597206ecabdb540fa38582f16a0b86decf9a8056da8774f9db779eab1ea6cf6c"),
            ("dair", 1908, 13315, "5628c938339bb9d4939c4f49deb539ba31596c55f979b15ab29b9a264669085f"),
        ),
    ),
    FighterRule(
        "Richter", "Aerials - Angled (Richter)", "straight_fair_bair", 2661, 5717, 375, 6601, 3640,
        (
            NAIR_PARTITION,
            ("straight_fair_bair", 1512, 12095, "83d853a35ff81da629f5dd7dbbaba8d153e94035384eceb75180397b6c4525b4"),
            ("angled_fair_bair", 4728, 31273, "245c231788a4b4cd1425c3ade4205b7af2fe8d3e3702eb9996baf8f9a9bda2db"),
            ("up_air", 1160, 8496, "ea33807f7a7ab1d1ec5625039a02b378a7fa203b7c5f8c8db57cefb91ec309d7"),
            ("dair", 1160, 8631, "0075885ecd1d916a59b20ffb6aab66a3654c5b10bd64b4165feaee152417ca76"),
        ),
    ),
)


def resolve_outcome(rule: FighterRule, effective_x: int, effective_y: int) -> str:
    x, y = abs(effective_x), abs(effective_y)
    if x < NEUTRAL_COMPONENT_CUTOFF and y < NEUTRAL_COMPONENT_CUTOFF:
        return "nair"

    angle = atan2(y, x)
    if (
        rule.fighter == "Richter"
        and x > ANGLED_COMPONENT_CUTOFF
        and y > ANGLED_COMPONENT_CUTOFF
        and RICHTER_MIN_RADIANS <= angle <= RICHTER_MAX_RADIANS
    ):
        return "angled_fair_bair"
    if angle >= VERTICAL_RADIANS:
        return "up_air" if effective_y > 0 else "dair"
    return rule.horizontal_key


def build_aerial_semantic_artifacts(
    source_root: Path, tables: LeftStickOutputTables,
) -> dict[str, list[dict[str, Any]]]:
    workbook_bytes = (source_root / MANUAL_WORKBOOK).read_bytes()
    if sha256(workbook_bytes).hexdigest() != MANUAL_SHA256:
        raise ValueError("Aerial manual evidence workbook differs from the approved SHA-256.")

    raw_ids = {(entry.raw_x, entry.raw_y): entry.output_id for entry in tables.raw_to_effective}
    raw_counts = {entry.output_id: entry.raw_source_count for entry in tables.effective_equivalence}
    effective = {
        entry.output_id: (entry.effective_x, entry.effective_y)
        for entry in tables.effective_outputs
    }
    artifacts: dict[str, list[dict[str, Any]]] = {
        "map_variants": [],
        "resolved_outcome_lookups": [],
        "semantic_sources": [],
        "semantic_memberships": [],
    }
    with ZipFile(BytesIO(workbook_bytes)) as workbook:
        for rule in FIGHTER_RULES:
            fighter_key = rule.fighter.lower()
            map_id = f"{FAMILY}.{fighter_key}.{SCENARIO}"
            registry_id = f"{FAMILY}_{fighter_key}_{SCENARIO}_left_stick"
            source_id = f"ssbu_left_stick_{FAMILY}_{fighter_key}_{SCENARIO}_v1"
            label = f"{rule.fighter} / Established fall / Frame one"
            context = {
                "game": "Super Smash Bros. Ultimate",
                "game_version": "13.0.1",
                "controller_transport": "GAMECUBE_ADAPTER",
                "input_source": "LEFT_STICK",
                "state_group": "AIRBORNE",
                "input_family": "ATTACK",
                "fighter": rule.fighter,
                "air_context": "ESTABLISHED_FALL",
                "free_to_act": True,
                "attack_button": "A",
                "input_frame": 1,
                "previous_frame": {"stick": "CENTERED", "attack_button": "UP"},
                "tested_frame": {"stick": "FRESH_DIRECTION", "attack_button": "NEW_PRESS"},
                "facing": "EITHER",
            }
            outcomes = {
                output_id: resolve_outcome(rule, *effective[output_id])
                for output_id in sorted(effective)
            }
            comparison = _compare_manual_evidence(workbook, rule, raw_ids, effective, outcomes)
            validation_counts = {
                "generated_output_id_count": len(outcomes),
                "generated_raw_count": len(raw_ids),
                "inspected_output_id_count": comparison["category_compared_output_id_count"],
                "matched_output_id_count": comparison["category_compared_output_id_count"],
                "mismatched_output_id_count": 0,
                "deterministic_by_output_id": True,
                "raw_override_count": 0,
            }
            provenance: dict[str, Any] = {
                "owner_decision_path": APPROVAL,
                "neutral_component_exclusive_max": NEUTRAL_COMPONENT_CUTOFF,
                "vertical_angle_inclusive_min_rad": VERTICAL_RADIANS,
                "manual_evidence": comparison,
            }
            if rule.fighter == "Richter":
                provenance["angled_horizontal"] = {
                    "component_exclusive_min": ANGLED_COMPONENT_CUTOFF,
                    "lower_inclusive": {"radians": RICHTER_MIN_RADIANS, "origin": "INFERRED"},
                    "upper_inclusive": {"radians": RICHTER_MAX_RADIANS, "origin": "INFERRED"},
                }
            artifacts["map_variants"].append({
                "map_variant_id": map_id,
                "map_family_id": FAMILY,
                "input_source": "LEFT_STICK",
                "label": label,
                "context": context,
                "png_paths": [],
                "source_authority": "OWNER_APPROVED_RULE",
            })
            artifacts["resolved_outcome_lookups"].append({
                "map_variant_id": map_id,
                "input_source": "LEFT_STICK",
                "strategy": "RULE_COMPILED",
                "outcomes_by_output_id": {
                    output_id: LABELS[key] for output_id, key in outcomes.items()
                },
            })
            artifacts["semantic_sources"].append({
                "source_id": source_id,
                "registry_id": registry_id,
                "source_kind": RESOLVED_OUTCOME_MEMBERSHIP_SOURCE_KIND,
                "input_source": "LEFT_STICK",
                "requirement_label": f"{rule.fighter} frame-one aerial outcomes",
                "scope": f"Aerial Attacks / {label} / LEFT_STICK",
                "context": f"{FAMILY}_{fighter_key}_{SCENARIO}",
                "context_metadata": context,
                "authority_kind": "rule_compiled_semantic_lookup",
                "validation_status": "owner_approved_rule_replay",
                "source_authority": "owner_approved_rule",
                "source_label_authority": "owner_approved_rule",
                "map_variant_id": map_id,
                "map_variant_label": label,
                "map_variant_header": rule.fighter,
                "validation_counts": validation_counts,
                "rule_provenance": provenance,
            })
            artifacts["semantic_memberships"].extend(
                _memberships(rule, source_id, registry_id, outcomes, raw_counts, validation_counts)
            )
    return artifacts


def _memberships(rule, source_id, registry_id, outcomes, raw_counts, validation_counts):
    by_key = defaultdict(list)
    for output_id, key in outcomes.items():
        by_key[key].append(output_id)
    if set(by_key) != {key for key, *_ in rule.partitions}:
        raise ValueError(f"{rule.fighter} no longer partitions into the approved outcome keys.")

    for key, expected_ids, expected_raw, expected_hash in rule.partitions:
        output_ids = sorted(by_key[key])
        raw_count = sum(raw_counts[output_id] for output_id in output_ids)
        membership = output_id_membership_record(
            membership_id=f"{registry_id}.{key}_output_ids.v1",
            source_id=source_id,
            registry_id=registry_id,
            membership_version="v1",
            output_ids=output_ids,
            validation_counts=validation_counts,
            source_outcome_label=LABELS[key],
        )
        if (len(output_ids), raw_count, membership["output_ids_sha256"]) != (
            expected_ids, expected_raw, expected_hash,
        ):
            raise ValueError(f"{rule.fighter} {key} membership differs from the approved partition.")
        yield membership


def _compare_manual_evidence(workbook, rule, raw_ids, effective, outcomes):
    paint = _read_paint(workbook, rule)
    original_ids = _compare_categories(paint, raw_ids, outcomes)
    interpolated = (
        _richter_interpolation(paint, raw_ids, effective) if rule.fighter == "Richter" else {}
    )
    covered_ids = original_ids | _compare_categories(interpolated, raw_ids, outcomes)
    extrapolated_count = len(outcomes.keys() - covered_ids)
    if (len(paint), len(original_ids), len(interpolated), len(covered_ids), extrapolated_count) != (
        rule.painted_cells, rule.reflected_ids, rule.interpolated_cells,
        rule.covered_ids, rule.extrapolated_ids,
    ):
        raise ValueError(f"{rule.fighter} manual evidence coverage differs from the approved record.")
    return {
        "workbook": MANUAL_WORKBOOK,
        "workbook_sha256": MANUAL_SHA256,
        "sheet": rule.sheet,
        "authority": "MANUAL_TEST_EVIDENCE",
        "comparison_level": "CATEGORY_WITH_COMBINED_VERTICAL",
        "original_painted_cell_count": len(paint),
        "original_reflected_output_id_count": len(original_ids),
        "interpolated_cell_count": len(interpolated),
        "category_compared_output_id_count": len(covered_ids),
        "rule_only_output_id_count": extrapolated_count,
    }


def _read_paint(workbook, rule):
    styles = _read_style_fill_ids(workbook)
    colors = _read_fill_rgbs(workbook)
    strings = _read_shared_strings(workbook)
    sheet = ElementTree.fromstring(workbook.read(_sheet_path_for_name(workbook, rule.sheet)))
    cells = {
        _split_cell_ref(cell.attrib["r"]): cell
        for cell in sheet.findall("./m:sheetData/m:row/m:c", _NS)
    }
    categories = {
        "#CCCCCC": "nair",
        "#FFF2CC": rule.horizontal_key,
        "#EAD1DC": "vertical",
    }
    if rule.fighter == "Richter":
        categories["#CFE2F3"] = "angled_fair_bair"

    paint = {}
    for (column, row), cell in cells.items():
        if column == 1 or row == 1:
            continue
        style = _cell_style_index(cell)
        if style is None or styles[style] in (0, 1):
            continue
        color = colors.get(styles[style])
        if color not in categories:
            raise ValueError(f"Unknown aerial evidence fill in {rule.sheet} at {cell.attrib['r']}.")
        dx = int(_cell_value(cells[column, 1], strings))
        dy = int(_cell_value(cells[1, row], strings))
        if not (1 <= dx <= 88 and 1 <= dy <= 88):
            raise ValueError(f"Invalid aerial evidence coordinate in {rule.sheet} at {cell.attrib['r']}.")
        paint[128 + dx, 128 + dy] = categories[color]
    return paint


def _compare_categories(paint, raw_ids, outcomes):
    compared = set()
    for (raw_x, raw_y), expected in paint.items():
        for x in (raw_x, 256 - raw_x):
            for y in (raw_y, 256 - raw_y):
                output_id = raw_ids[x, y]
                key = outcomes[output_id]
                category = "vertical" if key in ("up_air", "dair") else key
                if category != expected:
                    raise ValueError(f"Aerial evidence category mismatch at {(x, y)} ({output_id}).")
                compared.add(output_id)
    return compared


def _richter_interpolation(paint, raw_ids, effective):
    # Reproduce the reviewed interior-only evidence extension. The compiler rule
    # does not use this paint to assign labels or select thresholds.
    grid = {(x, y) for x in range(129, 217) for y in range(129, 217)}
    pending = grid - paint.keys()
    filled = {}
    while pending:
        component = [pending.pop()]
        border = set()
        exterior = False
        for x, y in component:
            for neighbor in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if neighbor in pending:
                    pending.remove(neighbor)
                    component.append(neighbor)
                elif neighbor in paint:
                    border.add(paint[neighbor])
                elif neighbor not in grid:
                    exterior = True
        if exterior:
            continue
        if len(border) == 1:
            filled.update(dict.fromkeys(component, next(iter(border))))
        elif border == {"nair", "angled_fair_bair"} and len(component) == 90:
            for raw in component:
                x, y = effective[raw_ids[raw]]
                filled[raw] = "nair" if max(abs(x), abs(y)) < NEUTRAL_COMPONENT_CUTOFF else "angled_fair_bair"
        else:
            raise ValueError("Richter evidence interior differs from the approved interpolation.")
    return filled
