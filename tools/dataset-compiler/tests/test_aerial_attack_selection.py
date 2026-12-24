from __future__ import annotations

from collections import Counter
from dataclasses import replace
from hashlib import sha256
from math import tan
from pathlib import Path
import json
import re
import subprocess
import sys

import pytest

from dataset_compiler.aerial_attack_selection import (
    APPROVAL,
    MANUAL_WORKBOOK,
    build_aerial_semantic_artifacts,
)
from dataset_compiler.artifacts import AERIAL_CANDIDATE_MANIFEST
from dataset_compiler.effective_outputs import build_left_stick_output_tables
from dataset_compiler.left_stick_values import LEFT_STICK_VALUES_WORKBOOK, import_left_stick_values

REPO = Path(__file__).resolve().parents[3]
SOURCE = REPO / "data/source"
COMPILED = REPO / "data/compiled/ssbu-13.0.1-gc-left-stick"
CLI = REPO / "tools/dataset-compiler/compile_dataset.py"
MEASURED = (
    "effective_outputs.left_stick.json",
    "raw_to_effective.left_stick.json",
    "effective_equivalence.left_stick.json",
)


def _compile(*args):
    return subprocess.run(
        [sys.executable, str(CLI), "--source", str(SOURCE), "--aerial-candidate", *args],
        capture_output=True,
        text=True,
    )


@pytest.fixture(scope="module")
def candidate(tmp_path_factory):
    out = tmp_path_factory.mktemp("aerial")
    for destination in (out / "first", out / "second"):
        result = _compile("--out", str(destination))
        assert result.returncode == 0, result.stderr
    snapshot = {
        file.name: file.read_bytes() for file in (out / "first").iterdir()
    }
    assert snapshot == {
        file.name: file.read_bytes() for file in (out / "second").iterdir()
    }
    return snapshot


def test_aerial_candidate_requires_an_isolated_destination(tmp_path):
    missing = _compile()
    assert missing.returncode == 2
    assert "--aerial-candidate requires --out" in missing.stderr

    existing = tmp_path / "manifest.json"
    existing.write_bytes(b"existing artifact")
    populated = _compile("--out", str(tmp_path))
    assert populated.returncode == 2
    assert "new or empty output directory" in populated.stderr
    assert list(tmp_path.iterdir()) == [existing]
    assert existing.read_bytes() == b"existing artifact"


def test_aerial_candidate_manifest_and_default_isolation(candidate):
    manifest = json.loads(candidate[AERIAL_CANDIDATE_MANIFEST])
    assert manifest["distribution"] == "ISOLATED_COMPILER_CANDIDATE"
    assert (manifest["source_count"], manifest["membership_count"]) == (2, 9)
    assert manifest["files_sha256"] == {
        name: sha256(content).hexdigest()
        for name, content in candidate.items()
        if name != AERIAL_CANDIDATE_MANIFEST
    }
    assert manifest["measured_input_sha256"] == {
        name: sha256((COMPILED / name).read_bytes()).hexdigest() for name in MEASURED
    }
    for name in MEASURED:
        assert candidate[name] == (COMPILED / name).read_bytes()

    sources = json.loads(candidate["semantic_sources.left_stick.json"])["semantic_sources"]
    variants = json.loads(candidate["map_variants.left_stick.json"])["map_variants"]
    lookups = json.loads(candidate["resolved_outcome_lookups.left_stick.json"])["resolved_outcome_lookups"]
    assert len(variants) == len(sources) == len(lookups) == len(manifest["sources"]) == 2
    assert not (COMPILED / AERIAL_CANDIDATE_MANIFEST).exists()
    for kind in ("map_variants", "resolved_outcome_lookups", "semantic_sources", "semantic_memberships"):
        assert b"aerial_attack_selection" not in (COMPILED / f"{kind}.left_stick.json").read_bytes()
    for fighter, source, variant, lookup, summary in zip(
        ("Mario", "Richter"), sources, variants, lookups, manifest["sources"], strict=True,
    ):
        map_id = f"aerial_attack_selection.{fighter.lower()}.established_fall_frame_one"
        registry = f"aerial_attack_selection_{fighter.lower()}_established_fall_frame_one_left_stick"
        assert source["source_id"] == f"ssbu_left_stick_aerial_attack_selection_{fighter.lower()}_established_fall_frame_one_v1"
        assert source["registry_id"] == registry
        assert source["map_variant_id"] == variant["map_variant_id"] == lookup["map_variant_id"] == map_id
        assert variant["png_paths"] == []
        assert lookup["strategy"] == "RULE_COMPILED"
        assert not lookup.get("raw_overrides")
        assert source["source_authority"] == "owner_approved_rule"
        assert source["validation_status"] == "owner_approved_rule_replay"
        assert summary == {key: source[key] for key in summary}
        assert source["context_metadata"] == variant["context"] == {
            "game": "Super Smash Bros. Ultimate",
            "game_version": "13.0.1",
            "controller_transport": "GAMECUBE_ADAPTER",
            "input_source": "LEFT_STICK",
            "state_group": "AIRBORNE",
            "input_family": "ATTACK",
            "fighter": fighter,
            "air_context": "ESTABLISHED_FALL",
            "free_to_act": True,
            "attack_button": "A",
            "input_frame": 1,
            "previous_frame": {"stick": "CENTERED", "attack_button": "UP"},
            "tested_frame": {"stick": "FRESH_DIRECTION", "attack_button": "NEW_PRESS"},
            "facing": "EITHER",
        }
        provenance = source["rule_provenance"]
        assert provenance["owner_decision_path"] == APPROVAL
        evidence = provenance["manual_evidence"]
        assert evidence["authority"] == "MANUAL_TEST_EVIDENCE"
        assert evidence["comparison_level"] == "CATEGORY_WITH_COMBINED_VERTICAL"
        assert evidence["workbook_sha256"] == sha256((SOURCE / MANUAL_WORKBOOK).read_bytes()).hexdigest()
        coverage = (
            evidence["original_painted_cell_count"], evidence["original_reflected_output_id_count"],
            evidence["interpolated_cell_count"], evidence["category_compared_output_id_count"],
            evidence["rule_only_output_id_count"],
        )
        if fighter == "Mario":
            assert coverage == (6680, 9989, 0, 9989, 252)
            assert "angled_horizontal" not in provenance
        else:
            assert coverage == (2661, 5717, 375, 6601, 3640)
            assert provenance["angled_horizontal"] == {
                "component_exclusive_min": 24,
                "lower_inclusive": {"radians": 0.2600, "origin": "INFERRED"},
                "upper_inclusive": {"radians": 1.1345, "origin": "INFERRED"},
            }
        assert source["validation_counts"]["raw_override_count"] == 0


def test_aerial_partitions_and_boundaries_match_owner_approval(candidate):
    approval = (REPO / APPROVAL).read_text(encoding="utf-8")
    partition_rows = re.findall(
        r"\| (Mario|Richter) \| (.+?) \| ([\d,]+) \| ([\d,]+) \| `([a-f0-9]{64})` \|",
        approval,
    )
    probes = re.findall(
        r"\| (Mario|Richter) \| `\((\d+),(\d+)\)` \| `\((-?\d+),(-?\d+)\)` \| "
        r"`(left_stick:\d+)` \| (.+?) \|",
        approval,
    )
    assert len(partition_rows) == 9
    assert len(probes) == 12

    raw = {
        (row["raw_x"], row["raw_y"]): row["output_id"]
        for row in json.loads(candidate[MEASURED[1]])["raw_to_effective"]
    }
    effective = {
        row["output_id"]: (row["effective_x"], row["effective_y"])
        for row in json.loads(candidate[MEASURED[0]])["effective_outputs"]
    }
    inverse = {
        (point["raw_x"], point["raw_y"]): row["output_id"]
        for row in json.loads(candidate[MEASURED[2]])["effective_equivalence"]
        for point in row["raw_sources"]
    }
    assert raw == inverse
    assert set(raw) == {(x, y) for x in range(256) for y in range(256)}
    assert len(effective) == 10241
    assert set(effective) == set(raw.values())
    raw_counts = Counter(raw.values())
    effective_ids = {pair: output_id for output_id, pair in effective.items()}
    edge_ids = {output_id for (x, y), output_id in raw.items() if x == 0 or y == 0}
    assert len(edge_ids) == 395
    assert edge_ids <= {output_id for (x, y), output_id in raw.items() if x > 0 and y > 0}
    assert raw[0, 1] == "left_stick:00918" and raw[1, 0] == "left_stick:00999"
    assert raw[0, 0] == raw[1, 1] == "left_stick:01000"

    lookups = json.loads(candidate["resolved_outcome_lookups.left_stick.json"])["resolved_outcome_lookups"]
    outcomes = {
        entry["map_variant_id"].split(".")[1].title(): entry["outcomes_by_output_id"]
        for entry in lookups
    }
    memberships = json.loads(candidate["semantic_memberships.left_stick.json"])["semantic_memberships"]
    assert len({entry["membership_id"] for entry in memberships}) == 9
    outcome_keys = {
        "Nair": "nair", "Fair/Bair": "fair_bair", "Straight Fair/Bair": "straight_fair_bair",
        "Angled Fair/Bair": "angled_fair_bair", "Up Air": "up_air", "Dair": "dair",
    }
    for fighter, label, count, raw_count, expected_hash in partition_rows:
        registry = f"aerial_attack_selection_{fighter.lower()}_established_fall_frame_one_left_stick"
        member_id = f"{registry}.{outcome_keys[label]}_output_ids.v1"
        member, = [entry for entry in memberships if entry["membership_id"] == member_id]
        output_ids = sorted(oid for oid, outcome in outcomes[fighter].items() if outcome == label)
        assert member["source_id"] == f"ssbu_left_stick_aerial_attack_selection_{fighter.lower()}_established_fall_frame_one_v1"
        assert member["registry_id"] == registry
        assert member["output_ids"] == output_ids
        assert member["source_outcome_label"] == label
        assert member["output_id_count"] == len(output_ids) == int(count.replace(",", ""))
        assert sum(raw_counts[oid] for oid in output_ids) == int(raw_count.replace(",", ""))
        assert member["output_ids_sha256"] == sha256("\n".join(output_ids).encode()).hexdigest() == expected_hash
    for fighter, rx, ry, ex, ey, oid, label in probes:
        assert raw[int(rx), int(ry)] == oid
        assert effective[oid] == (int(ex), int(ey))
        assert outcomes[fighter][oid] == label

    vertical_swap = {"Up Air": "Dair", "Dair": "Up Air"}
    for fighter, lookup in outcomes.items():
        assert lookup.keys() == effective.keys()
        for oid, (x, y) in effective.items():
            label = lookup[oid]
            assert lookup[effective_ids[-x, y]] == label
            assert lookup[effective_ids[x, -y]] == vertical_swap.get(label, label)
            # Compare unrounded atan2 generation with independent slope and integer-bound tests.
            ax, ay = abs(x), abs(y)
            if max(ax, ay) <= 47:
                expected = "Nair"
            elif fighter == "Richter" and min(ax, ay) >= 25 and ax * tan(0.2600) <= ay <= ax * tan(1.1345):
                expected = "Angled Fair/Bair"
            elif ay >= ax * tan(0.8727):
                expected = "Up Air" if y > 0 else "Dair"
            else:
                expected = "Fair/Bair" if fighter == "Mario" else "Straight Fair/Bair"
            assert label == expected


def test_aerial_replay_does_not_depend_on_input_order():
    records = import_left_stick_values(SOURCE / LEFT_STICK_VALUES_WORKBOOK)
    tables = build_left_stick_output_tables(records)
    assert build_left_stick_output_tables(list(reversed(records))) == tables
    reversed_tables = replace(
        tables,
        raw_to_effective=tables.raw_to_effective[::-1],
        effective_outputs=tables.effective_outputs[::-1],
        effective_equivalence=tables.effective_equivalence[::-1],
    )
    assert build_aerial_semantic_artifacts(SOURCE, tables) == build_aerial_semantic_artifacts(
        SOURCE, reversed_tables,
    )
