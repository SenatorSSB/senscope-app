from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

COMPILER_ROOT = Path(__file__).resolve().parent
REPO_ROOT = COMPILER_ROOT.parents[1]
SOURCE_ROOT = REPO_ROOT / "data" / "source"
INVENTORY_PATH = REPO_ROOT / "data" / "compiled" / "ssbu-13.0.1-gc-left-stick" / "source_files.json"

sys.path.insert(0, str(COMPILER_ROOT))

from dataset_compiler.inventory import SourceInventory, build_source_inventory  # noqa: E402


def compare_source_inventories(
    current: SourceInventory, committed: dict[str, Any]
) -> list[str]:
    """Return deterministic relative-inventory mismatches; ignore both roots."""
    issues: list[str] = []
    current_files = {entry.path: entry for entry in current.files}
    committed_files = {
        str(entry["path"]): entry for entry in committed.get("files", [])
    }

    if current.file_count != committed.get("file_count"):
        issues.append(
            f"file_count: expected {committed.get('file_count')}, actual {current.file_count}"
        )
    if current.total_size_bytes != committed.get("total_size_bytes"):
        issues.append(
            "total_size_bytes: expected "
            f"{committed.get('total_size_bytes')}, actual {current.total_size_bytes}"
        )

    for path in sorted(set(current_files) | set(committed_files)):
        actual = current_files.get(path)
        expected = committed_files.get(path)
        if expected is None:
            issues.append(f"file {path}: unexpected file")
            continue
        if actual is None:
            issues.append(f"file {path}: missing file")
            continue
        if actual.size_bytes != expected.get("size_bytes"):
            issues.append(
                f"file {path} size_bytes: expected {expected.get('size_bytes')}, actual {actual.size_bytes}"
            )
        if actual.sha256 != expected.get("sha256"):
            issues.append(
                f"file {path} sha256: expected {expected.get('sha256')}, actual {actual.sha256}"
            )
    return issues


def check_source_inventory(source_root: Path, inventory_path: Path) -> list[str]:
    current = build_source_inventory(source_root)
    committed = json.loads(inventory_path.read_text(encoding="utf-8"))
    return compare_source_inventories(current, committed)


def main() -> int:
    issues = check_source_inventory(SOURCE_ROOT, INVENTORY_PATH)
    if issues:
        print("Source inventory freshness check failed:")
        print("\n".join(f"- {issue}" for issue in issues))
        return 1
    print(f"Source inventory freshness check passed ({len(build_source_inventory(SOURCE_ROOT).files)} files)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
