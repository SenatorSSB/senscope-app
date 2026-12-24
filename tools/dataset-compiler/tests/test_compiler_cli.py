from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

from dataset_compiler.artifacts import (
    DATASET_ID,
    M0_ARTIFACT_FILENAMES,
    SEMANTIC_ARTIFACT_AUDIT_FILENAME,
)


COMPILER_ROOT = Path(__file__).resolve().parents[1]
COMPILE_SCRIPT = COMPILER_ROOT / "compile_dataset.py"
REPO_ROOT = COMPILER_ROOT.parents[1]
SOURCE_ROOT = REPO_ROOT / "data" / "source"


def test_source_inventory_is_deterministic(tmp_path: Path) -> None:
    source_root = tmp_path / "source"
    source_root.mkdir()
    (source_root / "zeta.txt").write_text("last\n", encoding="utf-8")
    nested = source_root / "nested"
    nested.mkdir()
    (nested / "alpha.txt").write_text("first\n", encoding="utf-8")

    result = subprocess.run(
        [
            sys.executable,
            str(COMPILE_SCRIPT),
            "--source",
            str(source_root),
        ],
        check=True,
        capture_output=True,
        text=True,
    )

    output = json.loads(result.stdout)

    assert output["compiler"] == "senscope dataset compiler"
    assert output["output_root"] is None
    assert output["source_inventory"]["file_count"] == 2
    assert output["source_inventory"]["total_size_bytes"] == 11
    assert [entry["path"] for entry in output["source_inventory"]["files"]] == [
        "nested/alpha.txt",
        "zeta.txt",
    ]
    assert output["source_inventory"]["files"][0]["sha256"] == (
        "b640e840b19d378660b32fb51ae18d67dccb4a8596a29e7bd72c1b2ae5928f41"
    )


def test_cli_writes_m0_artifacts_deterministically(tmp_path: Path) -> None:
    output_root = tmp_path / DATASET_ID

    first = _run_compile(output_root)
    first_hashes = _artifact_hashes(output_root)
    second = _run_compile(output_root)

    assert first.returncode == 0
    assert second.returncode == 0
    assert _artifact_hashes(output_root) == first_hashes

    output = json.loads(second.stdout)
    assert output["compiled_artifacts"]["dataset_id"] == DATASET_ID
    expected_files = [*M0_ARTIFACT_FILENAMES, SEMANTIC_ARTIFACT_AUDIT_FILENAME]
    assert output["compiled_artifacts"]["files"] == expected_files
    assert sorted(path.name for path in output_root.iterdir()) == sorted(expected_files)

    manifest = json.loads((output_root / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["dataset_id"] == DATASET_ID
    assert manifest["validation"]["raw_mapping_count"] == 65_536
    assert manifest["validation"]["effective_output_count"] == 10_241
    assert manifest["validation"]["magnitude_mismatch_count"] == 0
    assert manifest["validation"]["fixture_result_count"] > 0

    assert not (output_root / "aerial_candidate_manifest.json").exists()
    for filename in expected_files:
        artifact = output_root / filename
        if filename.startswith(("map_variants.", "resolved_outcome_lookups.", "semantic_")):
            assert b"aerial_attack_selection" not in artifact.read_bytes()


def test_cli_reports_missing_source_directory(tmp_path: Path) -> None:
    result = subprocess.run(
        [
            sys.executable,
            str(COMPILE_SCRIPT),
            "--source",
            str(tmp_path / "missing"),
        ],
        capture_output=True,
        text=True,
    )

    assert result.returncode == 2
    assert "source directory does not exist" in result.stderr


def test_semantic_audit_check_cli_passes_on_compiled_output(tmp_path: Path) -> None:
    output_root = tmp_path / DATASET_ID
    compile_result = _run_compile(output_root)
    assert compile_result.returncode == 0

    result = subprocess.run(
        [
            sys.executable,
            "-m",
            "dataset_compiler.semantic_audit_check",
            str(output_root),
        ],
        cwd=str(COMPILER_ROOT),
        capture_output=True,
        text=True,
    )

    assert result.returncode == 0
    output = json.loads(result.stdout)
    assert output["status"] == "passed"
    assert output["candidate_count"] == 40
    assert output["promoted_semantic_source_count"] == 40
    assert output["promoted_semantic_membership_count"] == 227
    assert output["invariant_count"] > 0


def _run_compile(output_root: Path) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [
            sys.executable,
            str(COMPILE_SCRIPT),
            "--source",
            str(SOURCE_ROOT),
            "--out",
            str(output_root),
        ],
        capture_output=True,
        text=True,
    )


def _artifact_hashes(output_root: Path) -> dict[str, str]:
    import hashlib

    return {
        path.name: hashlib.sha256(path.read_bytes()).hexdigest()
        for path in sorted(output_root.iterdir())
    }
