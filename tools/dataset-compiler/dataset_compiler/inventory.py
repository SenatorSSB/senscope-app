from __future__ import annotations

import hashlib
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class SourceFile:
    path: str
    size_bytes: int
    sha256: str

    def to_dict(self) -> dict[str, object]:
        return {
            "path": self.path,
            "sha256": self.sha256,
            "size_bytes": self.size_bytes,
        }


@dataclass(frozen=True)
class SourceInventory:
    root: str
    files: tuple[SourceFile, ...]

    @property
    def file_count(self) -> int:
        return len(self.files)

    @property
    def total_size_bytes(self) -> int:
        return sum(source_file.size_bytes for source_file in self.files)

    def to_dict(self) -> dict[str, object]:
        return {
            "file_count": self.file_count,
            "files": [source_file.to_dict() for source_file in self.files],
            "root": self.root,
            "total_size_bytes": self.total_size_bytes,
        }


def build_source_inventory(source_root: Path) -> SourceInventory:
    root = source_root.resolve()

    if not root.exists():
        raise FileNotFoundError(f"source directory does not exist: {source_root}")
    if not root.is_dir():
        raise NotADirectoryError(f"source path is not a directory: {source_root}")

    files = tuple(
        _source_file(root, path)
        for path in sorted(
            (path for path in root.rglob("*") if path.is_file()),
            key=lambda path: path.relative_to(root).as_posix(),
        )
    )

    return SourceInventory(root=str(root), files=files)


def _source_file(root: Path, path: Path) -> SourceFile:
    return SourceFile(
        path=path.relative_to(root).as_posix(),
        sha256=_sha256(path),
        size_bytes=path.stat().st_size,
    )


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()
