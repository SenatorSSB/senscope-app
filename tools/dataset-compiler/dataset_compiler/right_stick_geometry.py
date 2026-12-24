from __future__ import annotations

import argparse
import json
from pathlib import Path

from .left_stick_values import EXPECTED_RAW_COORD_COUNT, ValuesSheetImportError
from .right_stick_values import (
    RIGHT_STICK_WORKBOOK,
    RIGHT_STICK_WORKBOOK_SHA256,
    RightStickValues,
    import_right_stick_values,
)

DATASET_ID = "ssbu-13.0.1-gc-right-stick"
TILT_ID = "c_stick_tilt"
SHARED_ID = "c_stick_smash_special"
EVIDENCE_ID = "SSBU-GC-RIGHT-STICK-OWNER-20261205"


def build_right_stick_geometry(values: RightStickValues) -> dict[str, object]:
    tables = {}
    for conversion_id, column, expected_count in [(TILT_ID, 0, 561), (SHARED_ID, 1, 741)]:
        by_raw = [values[raw_index][column] for raw_index in range(EXPECTED_RAW_COORD_COUNT)]
        pairs = sorted(set(by_raw))
        if len(pairs) != expected_count:
            raise ValuesSheetImportError(
                f"Expected {expected_count} outputs for {conversion_id}, got {len(pairs)}"
            )
        index_by_pair = {pair: index for index, pair in enumerate(pairs)}
        tables[conversion_id] = {
            "effective_pairs": pairs,
            "raw_to_pair_index": [index_by_pair[pair] for pair in by_raw],
        }

    return {
        "schema_version": 1,
        "dataset_id": DATASET_ID,
        "scope": {
            "kind": "geometry_only",
            "game": "Super Smash Bros. Ultimate",
            "version": "13.0.1",
            "transport": "GameCube mode through GC adapter",
            "capture_frame": "unspecified",
            "held_or_later_frame": "unqualified",
        },
        "raw_index": "256 * raw_y + raw_x",
        "source": {
            "workbook_path": f"data/source/{RIGHT_STICK_WORKBOOK}",
            "sha256": RIGHT_STICK_WORKBOOK_SHA256,
            "raw_cells": "Values!A4:B65539",
            "authority": "D-093",
        },
        "settings": {
            "C_STICK_TILT": {
                "conversion_id": TILT_ID,
                "provenance": {"kind": "direct_workbook", "effective_cells": "Values!E4:F65539"},
            },
            "C_STICK_SMASH": {
                "conversion_id": SHARED_ID,
                "provenance": {"kind": "direct_workbook", "effective_cells": "Values!G4:H65539"},
            },
            "C_STICK_SPECIAL": {
                "conversion_id": SHARED_ID,
                "provenance": {
                    "kind": "owner_relayed_alias",
                    "alias_of": "C_STICK_SMASH",
                    "evidence_id": EVIDENCE_ID,
                },
            },
        },
        "tables": tables,
    }


def compile_right_stick_geometry(source: Path) -> bytes:
    artifact = build_right_stick_geometry(import_right_stick_values(source / RIGHT_STICK_WORKBOOK))
    return (json.dumps(artifact, sort_keys=True, separators=(",", ":")) + "\n").encode("utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Compile the D-093 right-stick geometry bundle.")
    parser.add_argument("--source", type=Path, required=True, help="Root of the pinned source workbooks.")
    parser.add_argument("--out", type=Path, required=True, help="Destination geometry.v1.json file.")
    parser.add_argument("--public-out", type=Path, help="Optional destination for an identical web asset.")
    args = parser.parse_args()

    try:
        generated = compile_right_stick_geometry(args.source)
        for path in (args.out, args.public_out):
            if path is not None:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(generated)
    except (OSError, ValueError) as error:
        parser.exit(2, f"error: {error}\n")


if __name__ == "__main__":
    main()
