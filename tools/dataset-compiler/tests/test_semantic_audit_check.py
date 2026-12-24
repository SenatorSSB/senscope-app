from __future__ import annotations

import copy
import json
from pathlib import Path

import pytest

from dataset_compiler.semantic_audit_check import (
    EXPECTED_CANDIDATE_COUNT,
    EXPECTED_DATASET_ID,
    EXPECTED_INPUT_SOURCE,
    EXPECTED_NO_SMASH_BASELINE,
    EXPECTED_PROMOTED_MEMBERSHIP_COUNT,
    EXPECTED_PROMOTED_SOURCE_COUNT,
    EXPECTED_PROMOTION_STATUS_COUNTS,
    EXPECTED_V1_INVARIANT_CHECK_IDS,
    SEMANTIC_ARTIFACT_AUDIT_FILENAME,
    SemanticAuditCheckError,
    check_semantic_artifact_audit,
)

REPO_ROOT = Path(__file__).resolve().parents[3]
COMMITTED_COMPILED_DATASET_DIR = REPO_ROOT / "data" / "compiled" / EXPECTED_DATASET_ID
COMMITTED_AUDIT_PATH = COMMITTED_COMPILED_DATASET_DIR / SEMANTIC_ARTIFACT_AUDIT_FILENAME


def test_committed_semantic_artifact_audit_passes() -> None:
    result = check_semantic_artifact_audit(COMMITTED_COMPILED_DATASET_DIR)

    assert result.audit_path == COMMITTED_AUDIT_PATH
    assert result.promoted_semantic_source_count == EXPECTED_PROMOTED_SOURCE_COUNT
    assert result.promoted_semantic_membership_count == EXPECTED_PROMOTED_MEMBERSHIP_COUNT
    assert result.candidate_count == EXPECTED_CANDIDATE_COUNT
    assert result.invariant_count > 0


@pytest.mark.parametrize(
    ("mutation", "diagnostic"),
    [
        (
            "missing",
            "missing=['candidate_count_matches_map_variant_count']",
        ),
        (
            "duplicate",
            "duplicate=['candidate_count_matches_map_variant_count']",
        ),
        (
            "unknown",
            "unknown=['candidate_count_matches_map_variant_count_replaced']",
        ),
    ],
)
def test_v1_invariant_check_id_inventory_must_match_exact_set(
    tmp_path: Path,
    mutation: str,
    diagnostic: str,
) -> None:
    payload = _committed_payload()
    target = "candidate_count_matches_map_variant_count"
    results = payload["invariant_results"]
    target_result = next(result for result in results if result["check_id"] == target)

    if mutation == "missing":
        results.remove(target_result)
    elif mutation == "duplicate":
        results.append(copy.deepcopy(target_result))
    else:
        target_result["check_id"] = f"{target}_replaced"

    _write_payload(tmp_path, payload)

    with pytest.raises(SemanticAuditCheckError, match="invariant check_id inventory drift") as error:
        check_semantic_artifact_audit(tmp_path)
    assert diagnostic in str(error.value)


def test_expected_v1_invariant_check_ids_match_committed_audit() -> None:
    actual_ids = [result["check_id"] for result in _committed_payload()["invariant_results"]]

    assert len(EXPECTED_V1_INVARIANT_CHECK_IDS) == 20
    assert len(set(EXPECTED_V1_INVARIANT_CHECK_IDS)) == 20
    assert actual_ids == list(EXPECTED_V1_INVARIANT_CHECK_IDS)


def test_unsupported_audit_version_remains_rejected(tmp_path: Path) -> None:
    payload = _committed_payload()
    payload["artifact_version"] = "m0.semantic_artifact_audit.v2"
    _write_payload(tmp_path, payload)

    with pytest.raises(SemanticAuditCheckError, match="artifact_version drift"):
        check_semantic_artifact_audit(tmp_path)


def test_missing_audit_file_fails_with_clear_message(tmp_path: Path) -> None:
    with pytest.raises(SemanticAuditCheckError, match="missing audit file:"):
        check_semantic_artifact_audit(tmp_path)


def test_failed_invariant_status_fails(tmp_path: Path) -> None:
    payload = _committed_payload()
    payload["invariant_results"][0]["status"] = "failed"
    _write_payload(tmp_path, payload)

    with pytest.raises(SemanticAuditCheckError, match="invariant failed"):
        check_semantic_artifact_audit(tmp_path)


def test_output_id_count_drift_fails(tmp_path: Path) -> None:
    payload = _committed_payload()
    payload["no_smash_baseline"]["output_id_count"] = (
        EXPECTED_NO_SMASH_BASELINE["output_id_count"] + 1
    )
    _write_payload(tmp_path, payload)

    with pytest.raises(SemanticAuditCheckError, match="no_smash_baseline drift"):
        check_semantic_artifact_audit(tmp_path)


def test_promoted_source_count_drift_fails(tmp_path: Path) -> None:
    payload = _committed_payload()
    payload["promoted_semantic_source_count"] = EXPECTED_PROMOTED_SOURCE_COUNT + 1
    _write_payload(tmp_path, payload)

    with pytest.raises(
        SemanticAuditCheckError,
        match="promoted_semantic_source_count drift",
    ):
        check_semantic_artifact_audit(tmp_path)


def test_promoted_membership_count_drift_fails(tmp_path: Path) -> None:
    payload = _committed_payload()
    payload["promoted_semantic_membership_count"] = EXPECTED_PROMOTED_MEMBERSHIP_COUNT + 1
    _write_payload(tmp_path, payload)

    with pytest.raises(
        SemanticAuditCheckError,
        match="promoted_semantic_membership_count drift",
    ):
        check_semantic_artifact_audit(tmp_path)


def test_candidate_count_drift_fails(tmp_path: Path) -> None:
    payload = _committed_payload()
    payload["candidate_count"] = EXPECTED_CANDIDATE_COUNT + 1
    _write_payload(tmp_path, payload)

    with pytest.raises(SemanticAuditCheckError, match="candidate_count drift"):
        check_semantic_artifact_audit(tmp_path)


def test_promotion_status_counts_drift_fails(tmp_path: Path) -> None:
    payload = _committed_payload()
    payload["promotion_status_counts"] = {
        **EXPECTED_PROMOTION_STATUS_COUNTS,
        "currently_promoted_reference": EXPECTED_PROMOTION_STATUS_COUNTS[
            "currently_promoted_reference"
        ]
        + 1,
    }
    _write_payload(tmp_path, payload)

    with pytest.raises(SemanticAuditCheckError, match="promotion_status_counts drift"):
        check_semantic_artifact_audit(tmp_path)


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("dataset_id", "ssbu-13.0.1-gc-left-stick-drifted"),
        ("input_source", "RIGHT_STICK"),
    ],
)
def test_dataset_id_and_input_source_drift_fail(
    tmp_path: Path,
    field: str,
    value: str,
) -> None:
    payload = _committed_payload()
    payload[field] = value
    _write_payload(tmp_path, payload)

    expected_message = "dataset_id drift" if field == "dataset_id" else "input_source drift"
    with pytest.raises(SemanticAuditCheckError, match=expected_message):
        check_semantic_artifact_audit(tmp_path)


def _committed_payload() -> dict:
    return copy.deepcopy(json.loads(COMMITTED_AUDIT_PATH.read_text(encoding="utf-8")))


def _write_payload(compiled_dataset_dir: Path, payload: dict) -> None:
    compiled_dataset_dir.mkdir(parents=True, exist_ok=True)
    audit_path = compiled_dataset_dir / SEMANTIC_ARTIFACT_AUDIT_FILENAME
    audit_path.write_text(
        json.dumps(payload, indent=2, sort_keys=True, ensure_ascii=True) + "\n",
        encoding="utf-8",
    )
