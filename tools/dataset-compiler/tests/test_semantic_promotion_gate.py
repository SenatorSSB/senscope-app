from __future__ import annotations

import io
from types import SimpleNamespace
from pathlib import Path

import check_semantic_promotion_gate as gate


def test_parser_defaults_are_stable() -> None:
    args = gate.build_parser().parse_args([])
    assert args.compiled_dataset_dir == gate.DEFAULT_COMPILED_DATASET_DIR
    assert args.repo_root is None


def test_resolve_paths_uses_repo_root_for_default_dataset_dir(tmp_path: Path) -> None:
    args = gate.build_parser().parse_args(["--repo-root", str(tmp_path)])
    repo_root, compiled_dataset_dir = gate.resolve_paths(args)

    assert repo_root == tmp_path.resolve()
    assert compiled_dataset_dir == (tmp_path / gate.DEFAULT_COMPILED_DATASET_DIR).resolve()


def test_parser_accepts_custom_paths(tmp_path: Path) -> None:
    custom_repo_root = tmp_path / "repo"
    custom_compiled_dataset_dir = Path("data/compiled/custom")
    args = gate.build_parser().parse_args(
        [
            "--repo-root",
            str(custom_repo_root),
            "--compiled-dataset-dir",
            str(custom_compiled_dataset_dir),
        ]
    )
    repo_root, compiled_dataset_dir = gate.resolve_paths(args)

    assert repo_root == custom_repo_root.resolve()
    assert compiled_dataset_dir == (custom_repo_root / custom_compiled_dataset_dir).resolve()


def test_run_pre_promotion_gate_runs_commands_in_expected_order() -> None:
    repo_root = Path("/repo")
    compiled_dataset_dir = repo_root / gate.DEFAULT_COMPILED_DATASET_DIR
    calls: list[tuple[list[str], str]] = []

    def _runner(argv: list[str], *, cwd: str, check: bool) -> SimpleNamespace:
        calls.append((argv, cwd))
        assert check is False
        return SimpleNamespace(returncode=0)

    rc = gate.run_pre_promotion_gate(
        repo_root=repo_root,
        compiled_dataset_dir=compiled_dataset_dir,
        runner=_runner,
        stdout=io.StringIO(),
        stderr=io.StringIO(),
    )

    assert rc == 0
    assert calls == [
        (
            [
                "python3",
                "-m",
                "dataset_compiler.semantic_audit_check",
                str(compiled_dataset_dir),
            ],
            str(repo_root / "tools" / "dataset-compiler"),
        ),
        (
            [
                "python3",
                "-m",
                "pytest",
                "tools/dataset-compiler/tests/test_semantic_audit_check.py",
            ],
            str(repo_root),
        ),
        (
            [
                "python3",
                "-m",
                "pytest",
                "tools/dataset-compiler/tests/test_semantic_artifacts.py",
            ],
            str(repo_root),
        ),
    ]


def test_run_pre_promotion_gate_returns_first_failure_code() -> None:
    repo_root = Path("/repo")
    compiled_dataset_dir = repo_root / gate.DEFAULT_COMPILED_DATASET_DIR
    return_codes = iter([0, 5, 0])
    calls: list[list[str]] = []

    def _runner(argv: list[str], *, cwd: str, check: bool) -> SimpleNamespace:
        _ = cwd, check
        calls.append(argv)
        return SimpleNamespace(returncode=next(return_codes))

    rc = gate.run_pre_promotion_gate(
        repo_root=repo_root,
        compiled_dataset_dir=compiled_dataset_dir,
        runner=_runner,
        stdout=io.StringIO(),
        stderr=io.StringIO(),
    )

    assert rc == 5
    assert len(calls) == 2
