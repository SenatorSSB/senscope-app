from dataclasses import replace
import json
from pathlib import Path

import pytest

from dataset_compiler.png_fixtures import read_png_image
from dataset_compiler.right_stick_standing_c_smash import (
    FIXTURE,
    RAW_COUNT,
    build_artifact,
    compile_standing_c_smash,
    resolve_outcome,
)

ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / "data/source"
ASSET_DIR = Path("ssbu-13.0.1-gc-right-stick")
GEOMETRY = ROOT / "data/compiled" / ASSET_DIR / "geometry.v1.json"
ASSET = ASSET_DIR / "standing-c-smash-general.v1.json"


def test_full_fixture_and_exact_mirror_are_deterministic():
    generated = compile_standing_c_smash(SOURCE, GEOMETRY)
    assert generated == compile_standing_c_smash(SOURCE, GEOMETRY)
    assert generated == (ROOT / "data/compiled" / ASSET).read_bytes()
    assert generated == (ROOT / "apps/web/public/datasets" / ASSET).read_bytes()

    fixture = read_png_image(SOURCE / FIXTURE)
    geometry = json.loads(GEOMETRY.read_bytes())
    artifact = json.loads(generated)
    assert artifact == build_artifact(geometry, fixture, reversed(range(RAW_COUNT)))
    assert fixture.pixels[255 - 128][128] == "#FFFFFF"
    assert fixture.pixels[255 - 128][167] == "#000000"
    members = {member["outcome_key"]: member for member in artifact["memberships"]}
    assert members["no_attack"]["output_ids"] == ["c_stick_smash_special:0:0"]
    assert members["no_attack"]["raw_coordinate_count"] == 5749
    assert artifact["source"]["validation"]["raw_override_count"] == 0

    row = fixture.pixels[255 - 128]
    altered = replace(fixture, pixels=(
        *fixture.pixels[:127],
        (*row[:167], "#FFFFFF", *row[168:]),
        *fixture.pixels[128:],
    ))
    with pytest.raises(ValueError, match=r"fixture mismatch at \(167, 128\)"):
        build_artifact(geometry, altered, range(RAW_COUNT))


@pytest.mark.parametrize(("y", "outcome"), [
    (87, "up_smash"), (86, "forward_smash"), (-86, "forward_smash"), (-87, "down_smash"),
])
def test_effective_y_thresholds_take_precedence(y, outcome):
    assert resolve_outcome(120, y) == outcome


def test_rejects_unpinned_geometry_bytes(tmp_path):
    replacement = tmp_path / GEOMETRY.name
    replacement.write_bytes(GEOMETRY.read_bytes() + b"\n")
    with pytest.raises(ValueError, match="geometry.v1.json differs from its approved SHA-256"):
        compile_standing_c_smash(SOURCE, replacement)
