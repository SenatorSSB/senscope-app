"""Compile the single D-094 Standing C-Smash source and verify its clean fixture."""

from __future__ import annotations

import argparse
from collections import Counter, defaultdict
from collections.abc import Iterable
from hashlib import sha256
import json
from pathlib import Path
from typing import Any

from .png_fixtures import PngImage, read_png_image
from .right_stick_geometry import DATASET_ID, SHARED_ID

SOURCE_ID = "ssbu_c_stick_smash_grounded_attack_standing_general_mario_facing_right_fresh_v1"
REGISTRY_ID = "grounded_attacks_standing_c_stick_smash_mario_facing_right_fresh"
MAP_VARIANT_ID = "grounded_attacks.standing.c_stick_smash.mario.facing_right.fresh_general"
APPROVAL = "docs/research/STANDING_C_SMASH_GENERAL_OWNER_APPROVAL_2026-12-07.md"
WORKBOOK = "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx"
FIXTURE = (
    "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without Restrictor Gate/"
    "Standing (C-Smash)/General.png"
)
GEOMETRY_SHA256 = "990966a59eeb709a048ae641260415facdb5744d126a8672b818ef72830a9d35"
WORKBOOK_SHA256 = "0e658673187134150b6bccf0c57da1da6efbbbeaa9ff904c6d64db8e723601d5"
FIXTURE_SHA256 = "131778af5fce7aabb1dd072056daf235fb57dc7ad6ceb6fc9d973e1e85abe44c"
REPLAY_SHA256 = "73dfa7bb9eef3c820c013ef8216440097178b7ad27af44aabcd9bc314acc5b6c"
RAW_COUNT = 256 * 256
INPUT_SOURCE = "C_STICK_SMASH"

CONTEXT = {
    "game": "Super Smash Bros. Ultimate",
    "game_version": "13.0.1",
    "controller_mode": "GAMECUBE",
    "controller_transport": "GAMECUBE_ADAPTER",
    "fighter": "Mario",
    "facing": "RIGHT",
    "state": "STANDING",
    "surface": "FLAT_GROUND",
    "free_to_act": True,
    "bindings": "STANDARD",
    "input_frame": 0,
    "previous_frame": {"left_stick": "CENTERED", "right_stick": "CENTERED"},
    "tested_frame": {"left_stick": "CENTERED", "right_stick": "FRESH_INPUT", "buttons": "NONE"},
}

# Labels, colors, effective counts, raw counts and ID-set digests approved for D-094.
PARTITIONS = {
    "up_smash": (
        "Up Smash", "#000099", 118, 9_854,
        "96b25f32d45efdbdf68a195efb030220dce672549344d947c71e3a3beadcc7f8",
    ),
    "down_smash": (
        "Down Smash", "#009900", 118, 10_019,
        "44da96a0ebb9749fcf23576c16a61e955283e554412350475de202237e73bfaa",
    ),
    "forward_smash": (
        "F-Smash", "#990000", 504, 39_914,
        "dc293cd21fb14c70d6034790ce649eb491c720ddae8113a8a8bcc127310749bf",
    ),
    "no_attack": (
        "No Attack", "#000000", 1, 5_749,
        "f0428ddf38f1bb766c0a44e250039f4387fd7618dd4f3fea024e81d0bc867a19",
    ),
}


def resolve_outcome(x: int, y: int) -> str:
    if y >= 87:
        return "up_smash"
    if y <= -87:
        return "down_smash"
    if (x, y) == (0, 0):
        return "no_attack"
    return "forward_smash"


def read_pinned(path: Path, expected_sha256: str) -> bytes:
    data = path.read_bytes()
    if sha256(data).hexdigest() != expected_sha256:
        raise ValueError(f"{path.name} differs from its approved SHA-256")
    return data


def build_artifact(
    geometry: dict[str, Any], fixture: PngImage, raw_indices: Iterable[int],
) -> dict[str, Any]:
    if (fixture.width, fixture.height) != (256, 256):
        raise ValueError("Standing C-Smash fixture must be 256 by 256 pixels")
    if geometry["settings"][INPUT_SOURCE]["conversion_id"] != SHARED_ID:
        raise ValueError("Standing C-Smash must use the pinned D-093 conversion table")
    table = geometry["tables"][SHARED_ID]
    pairs = table["effective_pairs"]
    index = table["raw_to_pair_index"]
    if len(pairs) != 741 or len(index) != RAW_COUNT:
        raise ValueError("Unexpected Standing C-Smash geometry coverage")

    raw_counts: Counter[str] = Counter()
    ids_by_key: dict[str, set[str]] = defaultdict(set)
    visited: set[int] = set()
    for raw_index in raw_indices:
        if raw_index in visited or not 0 <= raw_index < RAW_COUNT:
            raise ValueError(f"Invalid or duplicate raw index {raw_index}")
        visited.add(raw_index)
        raw_y, raw_x = divmod(raw_index, 256)
        x, y = pairs[index[raw_index]]
        key = resolve_outcome(x, y)
        color = PARTITIONS[key][1]
        center = (raw_x, raw_y) == (128, 128)
        if center and key != "no_attack":
            raise ValueError("The white display marker must resolve to No Attack")
        if fixture.pixels[255 - raw_y][raw_x] != ("#FFFFFF" if center else color):
            raise ValueError(f"Standing C-Smash fixture mismatch at ({raw_x}, {raw_y})")
        raw_counts[key] += 1
        ids_by_key[key].add(f"{SHARED_ID}:{x}:{y}")
    if len(visited) != RAW_COUNT or sum(map(len, ids_by_key.values())) != len(pairs):
        raise ValueError("Standing C-Smash rule must cover every raw coordinate and effective pair")

    members = []
    for key, (label, color, pair_count, raw_count, expected_digest) in PARTITIONS.items():
        ids = sorted(ids_by_key[key])
        digest = sha256("\n".join(ids).encode("utf-8")).hexdigest()
        if (len(ids), raw_counts[key], digest) != (pair_count, raw_count, expected_digest):
            raise ValueError(f"{key} differs from its approved Standing C-Smash partition")
        members.append({
            "membership_id": f"{REGISTRY_ID}.{key}_output_ids.v1",
            "membership_kind": "output_id_set",
            "source_id": SOURCE_ID,
            "registry_id": REGISTRY_ID,
            "input_source": INPUT_SOURCE,
            "context": CONTEXT,
            "outcome_key": key,
            "outcome_label": label,
            "color_rgb": color,
            "output_ids": ids,
            "output_id_count": pair_count,
            "raw_coordinate_count": raw_count,
            "output_ids_sha256": digest,
        })

    return {
        "schema_version": 1,
        "dataset_id": DATASET_ID,
        "geometry": {
            "artifact": "geometry.v1.json",
            "sha256": GEOMETRY_SHA256,
            "conversion_id": SHARED_ID,
            "capture_frame": "unspecified",
        },
        "source": {
            "source_id": SOURCE_ID,
            "registry_id": REGISTRY_ID,
            "map_variant_id": MAP_VARIANT_ID,
            "input_source": INPUT_SOURCE,
            "context": CONTEXT,
            "status": "promoted",
            "authority": "D-094",
            "provenance": {
                "owner_approval": APPROVAL,
                "workbook": f"data/source/{WORKBOOK}",
                "workbook_sha256": WORKBOOK_SHA256,
                "sheet": "Standing (C-Smash)",
                "variant": "General",
                "fixture": f"data/source/{FIXTURE}",
                "fixture_sha256": FIXTURE_SHA256,
                "fixture_role": "regression_fixture",
                "prior_replay_sha256": REPLAY_SHA256,
                "white_center": {"raw_x": 128, "raw_y": 128, "role": "display_only"},
            },
            "validation": {
                "effective_pair_count": 741,
                "raw_coordinate_count": RAW_COUNT,
                "compared_fixture_pixels": RAW_COUNT,
                "fixture_mismatch_count": 0,
                "deterministic_by_output_id": True,
                "raw_override_count": 0,
            },
        },
        "memberships": members,
    }


def compile_standing_c_smash(source: Path, geometry_path: Path) -> bytes:
    geometry = json.loads(read_pinned(geometry_path, GEOMETRY_SHA256))
    read_pinned(source / WORKBOOK, WORKBOOK_SHA256)
    fixture_path = source / FIXTURE
    read_pinned(fixture_path, FIXTURE_SHA256)
    artifact = build_artifact(geometry, read_png_image(fixture_path), range(RAW_COUNT))
    return (json.dumps(artifact, sort_keys=True, separators=(",", ":")) + "\n").encode("utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--geometry", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--public-out", type=Path)
    args = parser.parse_args()
    try:
        generated = compile_standing_c_smash(args.source, args.geometry)
        for path in (args.out, args.public_out):
            if path is not None:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(generated)
    except (OSError, ValueError) as error:
        parser.exit(2, f"error: {error}\n")


if __name__ == "__main__":
    main()
