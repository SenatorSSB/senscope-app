from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Sequence, TextIO

SEMANTIC_ARTIFACT_AUDIT_FILENAME = "semantic_artifact_audit.left_stick.json"
EXPECTED_ARTIFACT_VERSION = "m0.semantic_artifact_audit.v1"
EXPECTED_V1_INVARIANT_CHECK_IDS = (
    "promoted_semantic_source_count_matches_expected_baseline",
    "promoted_semantic_membership_count_matches_expected_baseline",
    "promoted_semantic_source_ids_match_expected_baseline",
    "no_smash_ids_match_expected_baseline",
    "no_smash_output_id_count_expected",
    "no_smash_validation_counts_expected",
    "candidate_count_matches_map_variant_count",
    "candidate_currently_promoted_reference_count_matches_expected_baseline",
    "candidate_non_promoted_statuses_are_not_promoted",
    "candidate_promoted_references_match_expected_promoted_sources",
    "unpromoted_candidates_have_no_promoted_source_reference",
    "candidate_map_variant_ids_known",
    "candidate_fixture_summaries_match_fixture_results",
    "candidate_ids_unique",
    "semantic_source_registry_source_ids_unique",
    "semantic_membership_ids_unique",
    "semantic_membership_registry_source_pairs_known",
    "resolved_outcome_memberships_include_source_outcome_labels",
    "semantic_membership_output_ids_known_effective_output_ids",
    "resolved_outcome_lookups_present",
)
EXPECTED_DATASET_ID = "ssbu-13.0.1-gc-left-stick"
EXPECTED_INPUT_SOURCE = "LEFT_STICK"
EXPECTED_PROMOTED_SOURCE_COUNT = 40
EXPECTED_PROMOTED_MEMBERSHIP_COUNT = 227
EXPECTED_CANDIDATE_COUNT = 40
EXPECTED_PROMOTION_STATUS_COUNTS = {
    "currently_promoted_reference": 40,
}
EXPECTED_PROMOTED_SOURCE_KEYS = [
    {
        "registry_id": "aerial_movement_airborne_run_off_first_4f_left_stick",
        "source_id": "ssbu_left_stick_aerial_movement_airborne_run_off_first_4f_v0",
    },
    {
        "registry_id": "aerial_movement_general_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_aerial_movement_general_tap_jump_off_v0",
    },
    {
        "registry_id": "aerial_movement_general_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_aerial_movement_general_tap_jump_on_v0",
    },
    {
        "registry_id": "crouching_grounded_movement_general_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_crouching_general_tap_jump_off_v0",
    },
    {
        "registry_id": "crouching_grounded_movement_general_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_crouching_general_tap_jump_on_v0",
    },
    {
        "registry_id": "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f15_at_edge_tap_jump_on_v0",
    },
    {
        "registry_id": "dashing_grounded_movement_dash_f15_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f15_tap_jump_off_v0",
    },
    {
        "registry_id": "dashing_grounded_movement_dash_f15_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f15_tap_jump_on_v0",
    },
    {
        "registry_id": "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f16_onward_at_edge_tap_jump_on_v0",
    },
    {
        "registry_id": "dashing_grounded_movement_dash_f16_onward_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f16_onward_tap_jump_off_v0",
    },
    {
        "registry_id": "dashing_grounded_movement_dash_f16_onward_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f16_onward_tap_jump_on_v0",
    },
    {
        "registry_id": "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f2_to_f6_at_edge_tap_jump_on_v0",
    },
    {
        "registry_id": "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f2_to_f6_tap_jump_off_v0",
    },
    {
        "registry_id": "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f2_to_f6_tap_jump_on_v0",
    },
    {
        "registry_id": "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_at_edge_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f7_to_run_transition_1_at_edge_tap_jump_on_v0",
    },
    {
        "registry_id": "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f7_to_run_transition_1_tap_jump_off_v0",
    },
    {
        "registry_id": "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f7_to_run_transition_1_tap_jump_on_v0",
    },
    {
        "registry_id": "dashing_grounded_movement_dash_to_run_run_transition_at_edge_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_to_run_run_transition_at_edge_tap_jump_on_v0",
    },
    {
        "registry_id": "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_to_run_run_transition_tap_jump_off_v0",
    },
    {
        "registry_id": "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_to_run_run_transition_tap_jump_on_v0",
    },
    {
        "registry_id": "grounded_attacks_standing_forward_left_stick",
        "source_id": "ssbu_left_stick_grounded_attack_standing_forward_outcomes_v0",
    },
    {
        "registry_id": "no_smash_grounded_attacks_standing_neutral_left_stick",
        "source_id": "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
    },
    {
        "registry_id": "running_grounded_movement_general_at_edge_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_running_general_at_edge_v0",
    },
    {
        "registry_id": "running_grounded_movement_general_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_running_general_tap_jump_off_v0",
    },
    {
        "registry_id": "running_grounded_movement_general_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_running_general_tap_jump_on_v0",
    },
    {
        "registry_id": "special_action_selection_airborne_frame_one_left_stick",
        "source_id": "ssbu_left_stick_special_action_selection_airborne_frame_one_v1",
    },
    {
        "registry_id": "special_action_selection_crouching_frame_one_left_stick",
        "source_id": "ssbu_left_stick_special_action_selection_crouching_frame_one_v1",
    },
    {
        "registry_id": "special_action_selection_standing_frame_one_left_stick",
        "source_id": "ssbu_left_stick_special_action_selection_standing_frame_one_v1",
    },
    {
        "registry_id": "standing_grounded_movement_ground_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
    },
    {
        "registry_id": "standing_grounded_movement_ground_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_on_v0",
    },
    {
        "registry_id": "standing_grounded_movement_platform_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_standing_platform_tap_jump_off_v0",
    },
    {
        "registry_id": "standing_grounded_movement_platform_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_standing_platform_tap_jump_on_v0",
    },
    {
        "registry_id": "standing_grounded_movement_teeter_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_standing_teeter_tap_jump_off_v0",
    },
    {
        "registry_id": "standing_grounded_movement_teeter_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_standing_teeter_tap_jump_on_v0",
    },
    {
        "registry_id": "walking_grounded_movement_ground_at_edge_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_walking_ground_at_edge_v0",
    },
    {
        "registry_id": "walking_grounded_movement_ground_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_walking_ground_tap_jump_off_v0",
    },
    {
        "registry_id": "walking_grounded_movement_ground_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_walking_ground_tap_jump_on_v0",
    },
    {
        "registry_id": "walking_grounded_movement_platform_at_edge_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_walking_platform_at_edge_v0",
    },
    {
        "registry_id": "walking_grounded_movement_platform_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_walking_platform_tap_jump_off_v0",
    },
    {
        "registry_id": "walking_grounded_movement_platform_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_walking_platform_tap_jump_on_v0",
    },
]
EXPECTED_PROMOTED_SOURCE_KEYS_SHA256 = (
    "5985f597976b672df08da59d66b9db59a860e3fb39f46d336b554778f810cbbd"
)
EXPECTED_PROMOTED_MEMBERSHIP_IDS_SHA256 = (
    "33069c1c4f190eb33671cb554459df89ca3f0179047af0f6dff4a7c40de87b83"
)
EXPECTED_NO_SMASH_BASELINE = {
    "registry_id": "no_smash_grounded_attacks_standing_neutral_left_stick",
    "source_id": "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0",
    "membership_id": (
        "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1"
    ),
    "output_id_count": 3538,
    "validation_counts": {
        "inspected_output_id_count": 10_241,
        "matched_output_id_count": 10_241,
        "mismatched_output_id_count": 0,
        "deterministic_by_output_id": True,
        "raw_override_count": 1,
    },
}


class SemanticAuditCheckError(ValueError):
    """Raised when semantic artifact audit invariants drift."""


@dataclass(frozen=True)
class SemanticAuditCheckResult:
    compiled_dataset_dir: Path
    audit_path: Path
    invariant_count: int
    promoted_semantic_source_count: int
    promoted_semantic_membership_count: int
    candidate_count: int


def check_semantic_artifact_audit(compiled_dataset_dir: Path) -> SemanticAuditCheckResult:
    audit_path = compiled_dataset_dir / SEMANTIC_ARTIFACT_AUDIT_FILENAME
    if not audit_path.is_file():
        raise SemanticAuditCheckError(f"missing audit file: {audit_path}")

    payload = _load_json(audit_path)

    _expect_equal(
        payload.get("artifact_version"),
        EXPECTED_ARTIFACT_VERSION,
        "artifact_version drift",
    )

    invariant_results = payload.get("invariant_results")
    if not isinstance(invariant_results, list):
        raise SemanticAuditCheckError("invariant_results must be a list")
    expected_check_ids = set(EXPECTED_V1_INVARIANT_CHECK_IDS)
    actual_check_ids = [
        result.get("check_id") if isinstance(result, dict) else None
        for result in invariant_results
    ]
    string_check_ids = [check_id for check_id in actual_check_ids if isinstance(check_id, str)]
    actual_check_id_set = set(string_check_ids)
    duplicate_check_ids = sorted(
        check_id for check_id in actual_check_id_set if string_check_ids.count(check_id) > 1
    )
    missing_check_ids = sorted(expected_check_ids - actual_check_id_set)
    unknown_check_ids = sorted(actual_check_id_set - expected_check_ids)
    unknown_check_ids.extend(
        f"<non-string:{check_id!r}>" for check_id in actual_check_ids if not isinstance(check_id, str)
    )
    unknown_check_ids.sort()
    if missing_check_ids or duplicate_check_ids or unknown_check_ids:
        raise SemanticAuditCheckError(
            "invariant check_id inventory drift: "
            f"missing={missing_check_ids!r}; "
            f"duplicate={duplicate_check_ids!r}; "
            f"unknown={unknown_check_ids!r}"
        )

    _expect_equal(payload.get("dataset_id"), EXPECTED_DATASET_ID, "dataset_id drift")
    _expect_equal(payload.get("input_source"), EXPECTED_INPUT_SOURCE, "input_source drift")

    for index, result in enumerate(invariant_results):
        status = result.get("status") if isinstance(result, dict) else None
        if status != "passed":
            check_id = result.get("check_id") if isinstance(result, dict) else "<unknown>"
            raise SemanticAuditCheckError(
                f"invariant failed at index {index}: check_id={check_id!r}, status={status!r}"
            )

    _expect_equal(
        payload.get("promoted_semantic_source_count"),
        EXPECTED_PROMOTED_SOURCE_COUNT,
        "promoted_semantic_source_count drift",
    )
    _expect_equal(
        payload.get("promoted_semantic_membership_count"),
        EXPECTED_PROMOTED_MEMBERSHIP_COUNT,
        "promoted_semantic_membership_count drift",
    )
    _expect_equal(payload.get("candidate_count"), EXPECTED_CANDIDATE_COUNT, "candidate_count drift")
    _expect_equal(
        payload.get("promotion_status_counts"),
        EXPECTED_PROMOTION_STATUS_COUNTS,
        "promotion_status_counts drift",
    )
    _expect_equal(
        payload.get("promoted_source_keys"),
        EXPECTED_PROMOTED_SOURCE_KEYS,
        "promoted_source_keys drift",
    )
    _expect_equal(
        payload.get("promoted_source_keys_sha256"),
        EXPECTED_PROMOTED_SOURCE_KEYS_SHA256,
        "promoted_source_keys_sha256 drift",
    )
    _expect_equal(
        payload.get("promoted_membership_ids_sha256"),
        EXPECTED_PROMOTED_MEMBERSHIP_IDS_SHA256,
        "promoted_membership_ids_sha256 drift",
    )
    _expect_equal(
        payload.get("no_smash_baseline"),
        EXPECTED_NO_SMASH_BASELINE,
        "no_smash_baseline drift",
    )

    return SemanticAuditCheckResult(
        compiled_dataset_dir=compiled_dataset_dir,
        audit_path=audit_path,
        invariant_count=len(invariant_results),
        promoted_semantic_source_count=payload["promoted_semantic_source_count"],
        promoted_semantic_membership_count=payload["promoted_semantic_membership_count"],
        candidate_count=payload["candidate_count"],
    )


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Check deterministic semantic artifact audit invariants for a compiled dataset.",
    )
    parser.add_argument(
        "compiled_dataset_dir",
        type=Path,
        help="Path to the compiled dataset directory containing semantic_artifact_audit.left_stick.json.",
    )
    return parser


def main(
    argv: Sequence[str] | None = None,
    stdout: TextIO = sys.stdout,
    stderr: TextIO = sys.stderr,
) -> int:
    args = build_parser().parse_args(argv)

    try:
        result = check_semantic_artifact_audit(args.compiled_dataset_dir)
    except (OSError, json.JSONDecodeError, SemanticAuditCheckError) as error:
        print(f"error: {error}", file=stderr)
        return 2

    print(
        json.dumps(
            {
                "status": "passed",
                "audit_path": str(result.audit_path),
                "invariant_count": result.invariant_count,
                "promoted_semantic_source_count": result.promoted_semantic_source_count,
                "promoted_semantic_membership_count": result.promoted_semantic_membership_count,
                "candidate_count": result.candidate_count,
            },
            indent=2,
            sort_keys=True,
        ),
        file=stdout,
    )
    return 0


def _load_json(path: Path) -> dict[str, Any]:
    payload = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(payload, dict):
        raise SemanticAuditCheckError("audit payload must be a JSON object")
    return payload


def _expect_equal(actual: Any, expected: Any, field: str) -> None:
    if actual != expected:
        raise SemanticAuditCheckError(
            f"{field}: expected {expected!r}, got {actual!r}"
        )


if __name__ == "__main__":
    raise SystemExit(main())
