from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Sequence, TextIO

from dataset_compiler.artifacts import compile_aerial_candidate, compile_m0_artifacts
from dataset_compiler.inventory import build_source_inventory


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Compile SSBU controller source data into deterministic dataset artifacts.",
    )
    parser.add_argument(
        "--source",
        type=Path,
        required=True,
        help="Directory containing source workbooks and fixture images.",
    )
    parser.add_argument(
        "--out",
        type=Path,
        required=False,
        help="Directory where compiled artifacts will be written.",
    )
    parser.add_argument(
        "--aerial-candidate",
        action="store_true",
        help="Compile only the isolated frame-one aerial candidate into a new or empty --out.",
    )
    parser.add_argument(
        "--format",
        choices=("json", "text"),
        default="json",
        help="Source inventory output format.",
    )
    return parser


def main(
    argv: Sequence[str] | None = None,
    stdout: TextIO = sys.stdout,
    stderr: TextIO = sys.stderr,
) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        inventory = build_source_inventory(args.source)
        bundle = None
        if args.aerial_candidate:
            if args.out is None:
                raise ValueError("--aerial-candidate requires --out.")
            bundle = compile_aerial_candidate(args.source, args.out)
        elif args.out is not None:
            bundle = compile_m0_artifacts(args.source, args.out)
    except FileNotFoundError as error:
        print(f"error: {error}", file=stderr)
        return 2
    except NotADirectoryError as error:
        print(f"error: {error}", file=stderr)
        return 2
    except ValueError as error:
        print(f"error: {error}", file=stderr)
        return 2

    output = {
        "compiler": "senscope dataset compiler",
        "output_root": str(args.out) if args.out is not None else None,
        "source_inventory": inventory.to_dict(),
    }
    if bundle is not None:
        output["compiled_artifacts"] = {
            "dataset_id": bundle.dataset_id,
            "files": [path.name for path in bundle.files],
            "output_root": str(bundle.output_root),
        }

    if args.format == "json":
        print(json.dumps(output, indent=2, sort_keys=True), file=stdout)
    else:
        print("senscope dataset compiler", file=stdout)
        print(f"source: {inventory.root}", file=stdout)
        print(f"files: {inventory.file_count}", file=stdout)
        print(f"bytes: {inventory.total_size_bytes}", file=stdout)
        for source_file in inventory.files:
            print(f"- {source_file.path} ({source_file.size_bytes} bytes)", file=stdout)

    return 0
