from __future__ import annotations

import argparse
import shlex
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Sequence, TextIO

DEFAULT_COMPILED_DATASET_DIR = Path("data") / "compiled" / "ssbu-13.0.1-gc-left-stick"
DEFAULT_REPO_ROOT = Path(__file__).resolve().parents[2]


@dataclass(frozen=True)
class GateCommand:
    argv: tuple[str, ...]
    cwd: Path


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description=(
            "Run deterministic semantic pre-promotion checks. "
            "This validates current artifacts and tests but does not promote any semantic source."
        ),
    )
    parser.add_argument(
        "--compiled-dataset-dir",
        type=Path,
        default=DEFAULT_COMPILED_DATASET_DIR,
        help=(
            "Compiled dataset directory for the semantic audit check. "
            "Defaults to data/compiled/ssbu-13.0.1-gc-left-stick."
        ),
    )
    parser.add_argument(
        "--repo-root",
        type=Path,
        default=None,
        help=(
            "Repository root. Defaults to auto-detection from script location."
        ),
    )
    return parser


def resolve_paths(args: argparse.Namespace) -> tuple[Path, Path]:
    repo_root = (
        args.repo_root.resolve()
        if args.repo_root is not None
        else DEFAULT_REPO_ROOT.resolve()
    )
    compiled_dataset_dir = (
        args.compiled_dataset_dir
        if args.compiled_dataset_dir.is_absolute()
        else repo_root / args.compiled_dataset_dir
    ).resolve()
    return repo_root, compiled_dataset_dir


def build_commands(repo_root: Path, compiled_dataset_dir: Path) -> tuple[GateCommand, ...]:
    compiler_root = repo_root / "tools" / "dataset-compiler"
    return (
        GateCommand(
            argv=(
                "python3",
                "-m",
                "dataset_compiler.semantic_audit_check",
                str(compiled_dataset_dir),
            ),
            cwd=compiler_root,
        ),
        GateCommand(
            argv=(
                "python3",
                "-m",
                "pytest",
                "tools/dataset-compiler/tests/test_semantic_audit_check.py",
            ),
            cwd=repo_root,
        ),
        GateCommand(
            argv=(
                "python3",
                "-m",
                "pytest",
                "tools/dataset-compiler/tests/test_semantic_artifacts.py",
            ),
            cwd=repo_root,
        ),
    )


def run_pre_promotion_gate(
    *,
    repo_root: Path,
    compiled_dataset_dir: Path,
    runner=subprocess.run,
    stdout: TextIO = sys.stdout,
    stderr: TextIO = sys.stderr,
) -> int:
    print(
        "Running semantic pre-promotion gate checks (non-promoting validation only).",
        file=stdout,
        flush=True,
    )
    commands = build_commands(repo_root=repo_root, compiled_dataset_dir=compiled_dataset_dir)
    for command in commands:
        print(_format_command(command), file=stdout, flush=True)
        completed = runner(
            list(command.argv),
            cwd=str(command.cwd),
            check=False,
        )
        if completed.returncode != 0:
            print(
                "Semantic pre-promotion gate failed; no promotion action was performed.",
                file=stderr,
                flush=True,
            )
            return completed.returncode

    print(
        "Semantic pre-promotion gate passed; no promotion action was performed.",
        file=stdout,
        flush=True,
    )
    return 0


def main(
    argv: Sequence[str] | None = None,
    stdout: TextIO = sys.stdout,
    stderr: TextIO = sys.stderr,
) -> int:
    args = build_parser().parse_args(argv)
    repo_root, compiled_dataset_dir = resolve_paths(args)
    return run_pre_promotion_gate(
        repo_root=repo_root,
        compiled_dataset_dir=compiled_dataset_dir,
        stdout=stdout,
        stderr=stderr,
    )


def _format_command(command: GateCommand) -> str:
    joined = " ".join(shlex.quote(arg) for arg in command.argv)
    return f"+ (cd {shlex.quote(str(command.cwd))} && {joined})"


if __name__ == "__main__":
    raise SystemExit(main())
