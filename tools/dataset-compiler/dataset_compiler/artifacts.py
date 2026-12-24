from __future__ import annotations

from dataclasses import asdict, dataclass
from hashlib import sha256
import json
from pathlib import Path
from typing import Any

from .aerial_attack_selection import build_aerial_semantic_artifacts
from .derived_metrics import (
    build_left_stick_derived_metrics,
    verify_workbook_capped_l2_magnitudes,
)
from .effective_outputs import LeftStickOutputTables, build_left_stick_output_tables
from .inventory import SourceInventory, build_source_inventory
from .left_stick_values import (
    EXPECTED_RAW_COORD_COUNT,
    LEFT_STICK_VALUES_WORKBOOK,
    import_left_stick_values,
)
from .png_fixtures import EXPECTED_PNG_FIXTURE_SIZE, pixel_to_raw_coord, read_png_fixture
from .semantic_artifacts import build_left_stick_semantic_artifacts
from .semantic_artifacts import build_left_stick_semantic_artifact_audit_report

DATASET_ID = "ssbu-13.0.1-gc-left-stick"
COMPILER_VERSION = "m0"
SEMANTIC_ARTIFACT_AUDIT_FILENAME = "semantic_artifact_audit.left_stick.json"
AERIAL_CANDIDATE_MANIFEST = "aerial_candidate_manifest.json"
AERIAL_MEASURED_SHA256 = {
    "effective_outputs.left_stick.json": "fd7e808f9b0d1896cd2c513b3ef3c8a21e3f948d8ec9fcd357ef3ddc50bf1e1f",
    "raw_to_effective.left_stick.json": "3bff957bb49851b785b0b78a4f41d1a9953aa062a9d510b9e56b8c72e9043a58",
    "effective_equivalence.left_stick.json": "33c48a816ab19394bf69bcf22a7d3153a246359cdf87899c7d682783c6717093",
}
M0_ARTIFACT_FILENAMES = (
    "manifest.json",
    "source_files.json",
    "effective_outputs.left_stick.json",
    "raw_to_effective.left_stick.json",
    "effective_equivalence.left_stick.json",
    "derived_metrics.left_stick.json",
    "fixture_results.json",
    "rule_legends.json",
    "map_variants.left_stick.json",
    "resolved_outcome_lookups.left_stick.json",
    "semantic_fixture_results.left_stick.json",
    "semantic_sources.left_stick.json",
    "semantic_memberships.left_stick.json",
    "semantic_source_candidates.left_stick.json",
)


@dataclass(frozen=True)
class CompiledArtifactBundle:
    dataset_id: str
    output_root: Path
    files: tuple[Path, ...]


def compile_m0_artifacts(source_root: Path | str, output_root: Path | str) -> CompiledArtifactBundle:
    source = Path(source_root)
    out = Path(output_root)
    inventory = build_source_inventory(source)
    workbook_path = source / LEFT_STICK_VALUES_WORKBOOK

    records = import_left_stick_values(workbook_path)
    output_tables = build_left_stick_output_tables(records)
    derived_metrics = build_left_stick_derived_metrics(output_tables.effective_outputs)
    magnitude_verification = verify_workbook_capped_l2_magnitudes(workbook_path)
    fixture_results = _fixture_results(source)
    semantic_artifacts = build_left_stick_semantic_artifacts(
        source,
        output_tables.raw_to_effective,
        output_tables.effective_outputs,
    )
    semantic_artifact_audit = build_left_stick_semantic_artifact_audit_report(
        dataset_id=DATASET_ID,
        input_source="LEFT_STICK",
        map_variants=semantic_artifacts["map_variants"],
        resolved_outcome_lookups=semantic_artifacts["resolved_outcome_lookups"],
        semantic_fixture_results=semantic_artifacts["semantic_fixture_results"],
        semantic_sources=semantic_artifacts["semantic_sources"],
        semantic_memberships=semantic_artifacts["semantic_memberships"],
        semantic_source_candidates=semantic_artifacts["semantic_source_candidates"],
        effective_outputs=output_tables.effective_outputs,
    )

    artifacts: dict[str, Any] = {
        "manifest.json": _manifest(
            inventory=inventory,
            raw_mapping_count=len(output_tables.raw_to_effective),
            effective_output_count=len(output_tables.effective_outputs),
            derived_metric_count=len(derived_metrics),
            fixture_result_count=len(fixture_results),
            magnitude_mismatch_count=magnitude_verification.mismatch_count,
        ),
        "source_files.json": inventory.to_dict(),
        **_measured_left_stick_payloads(output_tables),
        "derived_metrics.left_stick.json": {
            "dataset_id": DATASET_ID,
            "input_source": "LEFT_STICK",
            "metrics": [_asdict(metric) for metric in derived_metrics],
            "workbook_magnitude_verification": _asdict(magnitude_verification),
        },
        "fixture_results.json": {
            "dataset_id": DATASET_ID,
            "fixture_results": fixture_results,
        },
        "rule_legends.json": {
            "dataset_id": DATASET_ID,
            "rule_legends": semantic_artifacts["rule_legends"],
        },
        "map_variants.left_stick.json": {
            "dataset_id": DATASET_ID,
            "input_source": "LEFT_STICK",
            "map_variants": semantic_artifacts["map_variants"],
        },
        "resolved_outcome_lookups.left_stick.json": {
            "dataset_id": DATASET_ID,
            "input_source": "LEFT_STICK",
            "resolved_outcome_lookups": semantic_artifacts["resolved_outcome_lookups"],
        },
        "semantic_fixture_results.left_stick.json": {
            "dataset_id": DATASET_ID,
            "semantic_fixture_results": semantic_artifacts["semantic_fixture_results"],
        },
        "semantic_sources.left_stick.json": {
            "dataset_id": DATASET_ID,
            "input_source": "LEFT_STICK",
            "semantic_sources": semantic_artifacts["semantic_sources"],
        },
        "semantic_memberships.left_stick.json": {
            "dataset_id": DATASET_ID,
            "input_source": "LEFT_STICK",
            "artifact_version": "m0.semantic_memberships.v1",
            "semantic_memberships": semantic_artifacts["semantic_memberships"],
        },
        "semantic_source_candidates.left_stick.json": {
            "dataset_id": DATASET_ID,
            "input_source": "LEFT_STICK",
            "artifact_version": "m0.semantic_source_candidates.v1",
            "semantic_source_candidates": semantic_artifacts[
                "semantic_source_candidates"
            ],
        },
        SEMANTIC_ARTIFACT_AUDIT_FILENAME: semantic_artifact_audit,
    }

    out.mkdir(parents=True, exist_ok=True)
    written_files: list[Path] = []
    for filename in M0_ARTIFACT_FILENAMES:
        path = out / filename
        _write_json(path, artifacts[filename])
        written_files.append(path)
    audit_report_path = out / SEMANTIC_ARTIFACT_AUDIT_FILENAME
    _write_json(audit_report_path, artifacts[SEMANTIC_ARTIFACT_AUDIT_FILENAME])
    written_files.append(audit_report_path)

    return CompiledArtifactBundle(
        dataset_id=DATASET_ID,
        output_root=out,
        files=tuple(written_files),
    )


def compile_aerial_candidate(source_root: Path, output_root: Path) -> CompiledArtifactBundle:
    if output_root.exists() and (not output_root.is_dir() or any(output_root.iterdir())):
        raise ValueError("Aerial candidate requires a new or empty output directory.")

    records = import_left_stick_values(source_root / LEFT_STICK_VALUES_WORKBOOK)
    tables = build_left_stick_output_tables(records)
    files = {
        name: _json_text(payload).encode("utf-8")
        for name, payload in _measured_left_stick_payloads(tables).items()
    }
    measured_hashes = {name: sha256(content).hexdigest() for name, content in files.items()}
    for name, expected in AERIAL_MEASURED_SHA256.items():
        if measured_hashes[name] != expected:
            raise ValueError(f"Aerial measured input differs from its approved SHA-256: {name}")

    semantic = build_aerial_semantic_artifacts(source_root, tables)
    for artifact_key, entries in semantic.items():
        if artifact_key == "map_variants":
            for entry in entries:
                entry["dataset_id"] = DATASET_ID
        envelope = {
            "dataset_id": DATASET_ID,
            "input_source": "LEFT_STICK",
            artifact_key: entries,
        }
        if artifact_key == "semantic_memberships":
            envelope["artifact_version"] = "m0.semantic_memberships.v1"
        files[f"{artifact_key}.left_stick.json"] = _json_text(envelope).encode("utf-8")

    manifest = {
        "artifact_version": "aerial_attack_selection.candidate.v1",
        "dataset_id": DATASET_ID,
        "input_source": "LEFT_STICK",
        "distribution": "ISOLATED_COMPILER_CANDIDATE",
        "source_count": len(semantic["semantic_sources"]),
        "membership_count": len(semantic["semantic_memberships"]),
        "measured_input_sha256": measured_hashes,
        "sources": [
            {
                key: source[key]
                for key in ("source_id", "registry_id", "map_variant_id", "context_metadata",
                            "rule_provenance", "validation_counts")
            }
            for source in semantic["semantic_sources"]
        ],
        "files_sha256": {name: sha256(content).hexdigest() for name, content in files.items()},
    }
    files[AERIAL_CANDIDATE_MANIFEST] = _json_text(manifest).encode("utf-8")

    output_root.mkdir(parents=True, exist_ok=True)
    for name, content in files.items():
        # Write the integrity manifest last and never overwrite an existing artifact.
        with (output_root / name).open("xb") as artifact:
            artifact.write(content)
    return CompiledArtifactBundle(
        DATASET_ID, output_root, tuple(output_root / name for name in files),
    )


def _measured_left_stick_payloads(output_tables: LeftStickOutputTables) -> dict[str, Any]:
    return {
        "effective_outputs.left_stick.json": {
            "dataset_id": DATASET_ID,
            "input_source": "LEFT_STICK",
            "effective_outputs": [_asdict(output) for output in output_tables.effective_outputs],
        },
        "raw_to_effective.left_stick.json": {
            "dataset_id": DATASET_ID,
            "input_source": "LEFT_STICK",
            "raw_to_effective": [_asdict(mapping) for mapping in output_tables.raw_to_effective],
        },
        "effective_equivalence.left_stick.json": {
            "dataset_id": DATASET_ID,
            "input_source": "LEFT_STICK",
            "effective_equivalence": [
                {
                    "output_id": equivalence.output_id,
                    "raw_source_count": equivalence.raw_source_count,
                    "raw_sources": [_asdict(raw_coord) for raw_coord in equivalence.raw_sources],
                }
                for equivalence in output_tables.effective_equivalence
            ],
        },
    }


def _manifest(
    *,
    inventory: SourceInventory,
    raw_mapping_count: int,
    effective_output_count: int,
    derived_metric_count: int,
    fixture_result_count: int,
    magnitude_mismatch_count: int,
) -> dict[str, Any]:
    return {
        "compiler": "senscope dataset compiler",
        "compiler_version": COMPILER_VERSION,
        "dataset_id": DATASET_ID,
        "files": list(M0_ARTIFACT_FILENAMES),
        "input_source": "LEFT_STICK",
        "source": {
            "file_count": inventory.file_count,
            "root": inventory.root,
            "total_size_bytes": inventory.total_size_bytes,
        },
        "validation": {
            "derived_metric_count": derived_metric_count,
            "effective_output_count": effective_output_count,
            "fixture_result_count": fixture_result_count,
            "magnitude_mismatch_count": magnitude_mismatch_count,
            "raw_mapping_count": raw_mapping_count,
            "raw_mapping_count_expected": EXPECTED_RAW_COORD_COUNT,
        },
    }


def _fixture_results(source_root: Path) -> list[dict[str, Any]]:
    png_paths = sorted(
        source_root.rglob("*.png"),
        key=lambda path: path.relative_to(source_root).as_posix(),
    )

    results: list[dict[str, Any]] = []
    for png_path in png_paths:
        fixture = read_png_fixture(png_path)
        relative_path = png_path.relative_to(source_root).as_posix()
        results.append(
            {
                "height": fixture.height,
                "orientation_samples": {
                    "bottom_left_pixel": _asdict(
                        pixel_to_raw_coord(0, fixture.height - 1, height=fixture.height)
                    ),
                    "top_left_pixel": _asdict(pixel_to_raw_coord(0, 0, height=fixture.height)),
                },
                "path": relative_path,
                "status": (
                    "passed"
                    if fixture.width == EXPECTED_PNG_FIXTURE_SIZE
                    and fixture.height == EXPECTED_PNG_FIXTURE_SIZE
                    else "failed"
                ),
                "width": fixture.width,
            }
        )

    return results


def _asdict(value: object) -> dict[str, Any]:
    return asdict(value)


def _write_json(path: Path, payload: Any) -> None:
    path.write_text(_json_text(payload), encoding="utf-8")


def _json_text(payload: Any) -> str:
    return json.dumps(payload, indent=2, sort_keys=True, ensure_ascii=True) + "\n"
