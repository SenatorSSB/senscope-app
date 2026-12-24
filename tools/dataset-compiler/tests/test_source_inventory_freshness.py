from __future__ import annotations

import json
import shutil
from pathlib import Path

from check_source_inventory_freshness import compare_source_inventories
from dataset_compiler.inventory import build_source_inventory


def _committed_inventory(source_root: Path) -> dict[str, object]:
    return build_source_inventory(source_root).to_dict()


def test_unchanged_inventory_passes_and_root_is_ignored(tmp_path: Path) -> None:
    source = tmp_path / "one" / "source"
    source.mkdir(parents=True)
    (source / "b.txt").write_bytes(b"two")
    (source / "a.txt").write_bytes(b"one")
    committed = _committed_inventory(source)
    committed["root"] = "/different/absolute/root"

    assert compare_source_inventories(build_source_inventory(source), committed) == []


def test_add_delete_and_same_size_content_mutation_fail(tmp_path: Path) -> None:
    source = tmp_path / "source"
    source.mkdir()
    (source / "one.txt").write_bytes(b"one")
    (source / "two.txt").write_bytes(b"two")
    committed = _committed_inventory(source)

    (source / "new.txt").write_bytes(b"new")
    assert any("unexpected file" in issue for issue in compare_source_inventories(build_source_inventory(source), committed))

    (source / "new.txt").unlink()
    (source / "two.txt").unlink()
    assert any("missing file" in issue for issue in compare_source_inventories(build_source_inventory(source), committed))

    (source / "two.txt").write_bytes(b"TWO")
    issues = compare_source_inventories(build_source_inventory(source), committed)
    assert any("two.txt sha256" in issue for issue in issues)


def test_same_relative_inventory_at_different_root_passes(tmp_path: Path) -> None:
    first = tmp_path / "first"
    second = tmp_path / "second"
    first.mkdir()
    (first / "nested").mkdir()
    (first / "nested" / "file.txt").write_bytes(b"stable")
    shutil.copytree(first, second)

    committed = _committed_inventory(first)
    committed["root"] = str(first.resolve())
    assert compare_source_inventories(build_source_inventory(second), committed) == []


def test_default_oracle_matches_committed_inventory() -> None:
    repo = Path(__file__).resolve().parents[3]
    source = repo / "data" / "source"
    oracle = repo / "data" / "compiled" / "ssbu-13.0.1-gc-left-stick" / "source_files.json"
    committed = json.loads(oracle.read_text(encoding="utf-8"))
    assert compare_source_inventories(build_source_inventory(source), committed) == []
