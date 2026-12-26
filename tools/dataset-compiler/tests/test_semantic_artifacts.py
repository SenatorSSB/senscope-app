from __future__ import annotations

import json
import hashlib
from collections import Counter
from pathlib import Path

import pytest

from dataset_compiler.artifacts import DATASET_ID, compile_m0_artifacts
from dataset_compiler.effective_outputs import EffectiveOutput

REPO_ROOT = Path(__file__).resolve().parents[3]
COMMITTED_COMPILED_DATASET_DIR = REPO_ROOT / "data" / "compiled" / DATASET_ID

EXPECTED_NO_SMASH_REGISTRY_ID = (
    "no_smash_grounded_attacks_standing_neutral_left_stick"
)
EXPECTED_NO_SMASH_SOURCE_ID = (
    "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0"
)
EXPECTED_NO_SMASH_MEMBERSHIP_ID = (
    "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1"
)
EXPECTED_NO_SMASH_SOURCE_KIND = "validated_semantic_exclusion"
EXPECTED_MOVEMENT_SOURCE_KIND = "validated_resolved_outcome_membership"
EXPECTED_STANDING_FORWARD_ATTACK_REGISTRY_ID = (
    "grounded_attacks_standing_forward_left_stick"
)
EXPECTED_STANDING_FORWARD_ATTACK_SOURCE_ID = (
    "ssbu_left_stick_grounded_attack_standing_forward_outcomes_v0"
)
EXPECTED_MOVEMENT_REGISTRY_IDS = [
    "standing_grounded_movement_ground_tap_jump_off_left_stick",
    "standing_grounded_movement_platform_tap_jump_off_left_stick",
    "standing_grounded_movement_teeter_tap_jump_off_left_stick",
    "standing_grounded_movement_ground_tap_jump_on_left_stick",
    "standing_grounded_movement_platform_tap_jump_on_left_stick",
    "standing_grounded_movement_teeter_tap_jump_on_left_stick",
    "walking_grounded_movement_ground_tap_jump_off_left_stick",
    "walking_grounded_movement_platform_tap_jump_off_left_stick",
    "walking_grounded_movement_ground_tap_jump_on_left_stick",
    "walking_grounded_movement_ground_at_edge_left_stick",
    "walking_grounded_movement_platform_tap_jump_on_left_stick",
    "walking_grounded_movement_platform_at_edge_left_stick",
    "crouching_grounded_movement_general_tap_jump_off_left_stick",
    "crouching_grounded_movement_general_tap_jump_on_left_stick",
    "running_grounded_movement_general_tap_jump_off_left_stick",
    "running_grounded_movement_general_tap_jump_on_left_stick",
    "running_grounded_movement_general_at_edge_left_stick",
    "dashing_grounded_movement_dash_f15_tap_jump_off_left_stick",
    "dashing_grounded_movement_dash_f16_onward_tap_jump_off_left_stick",
    "dashing_grounded_movement_dash_f15_tap_jump_on_left_stick",
    "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick",
    "dashing_grounded_movement_dash_f16_onward_tap_jump_on_left_stick",
    "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick",
    "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_off_left_stick",
    "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_off_left_stick",
    "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_off_left_stick",
    "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_on_left_stick",
    "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick",
    "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_on_left_stick",
    "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_at_edge_tap_jump_on_left_stick",
    "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_on_left_stick",
    "dashing_grounded_movement_dash_to_run_run_transition_at_edge_tap_jump_on_left_stick",
    "aerial_movement_general_tap_jump_off_left_stick",
    "aerial_movement_general_tap_jump_on_left_stick",
    "aerial_movement_airborne_run_off_first_4f_left_stick",
]
EXPECTED_MOVEMENT_SOURCE_IDS = [
    "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
    "ssbu_left_stick_grounded_movement_standing_platform_tap_jump_off_v0",
    "ssbu_left_stick_grounded_movement_standing_teeter_tap_jump_off_v0",
    "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_on_v0",
    "ssbu_left_stick_grounded_movement_standing_platform_tap_jump_on_v0",
    "ssbu_left_stick_grounded_movement_standing_teeter_tap_jump_on_v0",
    "ssbu_left_stick_grounded_movement_walking_ground_tap_jump_off_v0",
    "ssbu_left_stick_grounded_movement_walking_platform_tap_jump_off_v0",
    "ssbu_left_stick_grounded_movement_walking_ground_tap_jump_on_v0",
    "ssbu_left_stick_grounded_movement_walking_ground_at_edge_v0",
    "ssbu_left_stick_grounded_movement_walking_platform_tap_jump_on_v0",
    "ssbu_left_stick_grounded_movement_walking_platform_at_edge_v0",
    "ssbu_left_stick_grounded_movement_crouching_general_tap_jump_off_v0",
    "ssbu_left_stick_grounded_movement_crouching_general_tap_jump_on_v0",
    "ssbu_left_stick_grounded_movement_running_general_tap_jump_off_v0",
    "ssbu_left_stick_grounded_movement_running_general_tap_jump_on_v0",
    "ssbu_left_stick_grounded_movement_running_general_at_edge_v0",
    "ssbu_left_stick_grounded_movement_dashing_dash_f15_tap_jump_off_v0",
    "ssbu_left_stick_grounded_movement_dashing_dash_f16_onward_tap_jump_off_v0",
    "ssbu_left_stick_grounded_movement_dashing_dash_f15_tap_jump_on_v0",
    "ssbu_left_stick_grounded_movement_dashing_dash_f15_at_edge_tap_jump_on_v0",
    "ssbu_left_stick_grounded_movement_dashing_dash_f16_onward_tap_jump_on_v0",
    "ssbu_left_stick_grounded_movement_dashing_dash_f16_onward_at_edge_tap_jump_on_v0",
    "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f2_to_f6_tap_jump_off_v0",
    "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f7_to_run_transition_1_tap_jump_off_v0",
    "ssbu_left_stick_grounded_movement_dashing_dash_to_run_run_transition_tap_jump_off_v0",
    "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f2_to_f6_tap_jump_on_v0",
    "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f2_to_f6_at_edge_tap_jump_on_v0",
    "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f7_to_run_transition_1_tap_jump_on_v0",
    "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f7_to_run_transition_1_at_edge_tap_jump_on_v0",
    "ssbu_left_stick_grounded_movement_dashing_dash_to_run_run_transition_tap_jump_on_v0",
    "ssbu_left_stick_grounded_movement_dashing_dash_to_run_run_transition_at_edge_tap_jump_on_v0",
    "ssbu_left_stick_aerial_movement_general_tap_jump_off_v0",
    "ssbu_left_stick_aerial_movement_general_tap_jump_on_v0",
    "ssbu_left_stick_aerial_movement_airborne_run_off_first_4f_v0",
]
EXPECTED_SPECIAL_SITUATIONS = ("standing", "crouching", "airborne")
EXPECTED_SPECIAL_MAP_IDS = [
    f"special_action_selection.{situation}.frame_one"
    for situation in EXPECTED_SPECIAL_SITUATIONS
]
EXPECTED_SPECIAL_REGISTRY_IDS = [
    f"special_action_selection_{situation}_frame_one_left_stick"
    for situation in EXPECTED_SPECIAL_SITUATIONS
]
EXPECTED_SPECIAL_SOURCE_IDS = [
    f"ssbu_left_stick_special_action_selection_{situation}_frame_one_v1"
    for situation in EXPECTED_SPECIAL_SITUATIONS
]
EXPECTED_SPECIAL_VALIDATION_COUNTS = {
    "inspected_output_id_count": 9721,
    "matched_output_id_count": 9721,
    "mismatched_output_id_count": 0,
    "deterministic_by_output_id": True,
    "raw_override_count": 0,
}
EXPECTED_SPECIAL_OUTCOME_COUNTS = {
    "standing": (3213, 1832, 1068, 2371, 1757),
    "crouching": (3213, 1562, 1068, 2371, 2027),
    "airborne": (3213, 1326, 960, 2371, 2371),
}
EXPECTED_RESOLVED_OUTCOME_MEMBERSHIP_REGISTRY_IDS = [
    *EXPECTED_MOVEMENT_REGISTRY_IDS,
    EXPECTED_STANDING_FORWARD_ATTACK_REGISTRY_ID,
    *EXPECTED_SPECIAL_REGISTRY_IDS,
]
EXPECTED_RESOLVED_OUTCOME_MEMBERSHIP_SOURCE_IDS = [
    *EXPECTED_MOVEMENT_SOURCE_IDS,
    EXPECTED_STANDING_FORWARD_ATTACK_SOURCE_ID,
    *EXPECTED_SPECIAL_SOURCE_IDS,
]
EXPECTED_WALKING_CANDIDATE_MAP_VARIANT_IDS = [
    "grounded_movements.walking.ground.tap_jump_off",
    "grounded_movements.walking.platform.tap_jump_off",
    "grounded_movements.walking.ground.tap_jump_on",
    "grounded_movements.walking.platform.tap_jump_on",
]
EXPECTED_WALKING_EDGE_CANDIDATE_MAP_VARIANT_IDS = [
    "grounded_movements.walking.ground.at_edge.tap_jump_on",
    "grounded_movements.walking.platform.at_edge.tap_jump_on",
]
EXPECTED_WALKING_ALL_CANDIDATE_MAP_VARIANT_IDS = [
    "grounded_movements.walking.ground.tap_jump_off",
    "grounded_movements.walking.platform.tap_jump_off",
    "grounded_movements.walking.ground.tap_jump_on",
    "grounded_movements.walking.ground.at_edge.tap_jump_on",
    "grounded_movements.walking.platform.tap_jump_on",
    "grounded_movements.walking.platform.at_edge.tap_jump_on",
]
EXPECTED_TEETER_CANDIDATE_MAP_VARIANT_IDS = [
    "grounded_movements.standing.teeter.tap_jump_off",
    "grounded_movements.standing.teeter.tap_jump_on",
]
EXPECTED_RUNNING_CANDIDATE_MAP_VARIANT_IDS = [
    "grounded_movements.running.general.tap_jump_off",
    "grounded_movements.running.general.tap_jump_on",
]
EXPECTED_RUNNING_EDGE_CANDIDATE_MAP_VARIANT_IDS = [
    "grounded_movements.running.general.at_edge.tap_jump_on",
]
EXPECTED_RUNNING_ALL_CANDIDATE_MAP_VARIANT_IDS = [
    *EXPECTED_RUNNING_CANDIDATE_MAP_VARIANT_IDS,
    *EXPECTED_RUNNING_EDGE_CANDIDATE_MAP_VARIANT_IDS,
]
EXPECTED_DASHING_DASH_CANDIDATE_MAP_VARIANT_IDS = [
    "grounded_movements.dashing.dash.f15.tap_jump_off",
    "grounded_movements.dashing.dash.f16_onward.tap_jump_off",
    "grounded_movements.dashing.dash.f15.tap_jump_on",
    "grounded_movements.dashing.dash.f16_onward.tap_jump_on",
]
EXPECTED_DASHING_EDGE_CANDIDATE_MAP_VARIANT_IDS = [
    "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on",
    "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on",
]
EXPECTED_DASHING_ALL_CANDIDATE_MAP_VARIANT_IDS = [
    "grounded_movements.dashing.dash.f15.tap_jump_off",
    "grounded_movements.dashing.dash.f16_onward.tap_jump_off",
    "grounded_movements.dashing.dash.f15.tap_jump_on",
    "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on",
    "grounded_movements.dashing.dash.f16_onward.tap_jump_on",
    "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on",
]
EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS = [
    "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_off",
    "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_off",
    "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_off",
    "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_on",
    "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on",
    "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_on",
    "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.at_edge.tap_jump_on",
    "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_on",
    "grounded_movements.dashing.dash_to_run.run_transition.at_edge.tap_jump_on",
]
EXPECTED_DASH_TO_RUN_OUTPUT_LABEL_COUNTS = {
    "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_off": [
        {"label": "Dash", "output_id_count": 588},
        {"label": "Dash to Run", "output_id_count": 2371},
        {"label": "Deadzone", "output_id_count": 441},
        {"label": "No Action", "output_id_count": 6841},
    ],
    "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_off": [
        {"label": "Dash to Run", "output_id_count": 2371},
        {"label": "Deadzone", "output_id_count": 441},
        {"label": "No Action", "output_id_count": 7429},
    ],
    "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_off": [
        {"label": "Deadzone", "output_id_count": 441},
        {"label": "No Action", "output_id_count": 8714},
        {"label": "Run", "output_id_count": 1086},
    ],
    "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_on": [
        {"label": "Dash", "output_id_count": 588},
        {"label": "Dash to Run", "output_id_count": 2178},
        {"label": "Deadzone", "output_id_count": 441},
        {"label": "Full Hop", "output_id_count": 1086},
        {"label": "No Action", "output_id_count": 5760},
        {"label": "Short Hop", "output_id_count": 188},
    ],
    "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on": [
        {"label": "Buffered Coyote Jump", "output_id_count": 73},
        {"label": "Dash", "output_id_count": 588},
        {"label": "Dash to Run", "output_id_count": 2105},
        {"label": "Deadzone", "output_id_count": 441},
        {"label": "Full Hop", "output_id_count": 1086},
        {"label": "No Action", "output_id_count": 5760},
        {"label": "Short Hop", "output_id_count": 188},
    ],
    "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_on": [
        {"label": "Dash to Run", "output_id_count": 2178},
        {"label": "Deadzone", "output_id_count": 441},
        {"label": "Full Hop", "output_id_count": 1086},
        {"label": "No Action", "output_id_count": 6348},
        {"label": "Short Hop", "output_id_count": 188},
    ],
    "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.at_edge.tap_jump_on": [
        {"label": "Buffered Coyote Jump", "output_id_count": 73},
        {"label": "Dash to Run", "output_id_count": 2105},
        {"label": "Deadzone", "output_id_count": 441},
        {"label": "Full Hop", "output_id_count": 1086},
        {"label": "No Action", "output_id_count": 6348},
        {"label": "Short Hop", "output_id_count": 188},
    ],
    "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_on": [
        {"label": "Deadzone", "output_id_count": 441},
        {"label": "Full Hop", "output_id_count": 1086},
        {"label": "No Action", "output_id_count": 7465},
        {"label": "Run", "output_id_count": 1061},
        {"label": "Short Hop", "output_id_count": 188},
    ],
    "grounded_movements.dashing.dash_to_run.run_transition.at_edge.tap_jump_on": [
        {"label": "Buffered Coyote Jump", "output_id_count": 73},
        {"label": "Deadzone", "output_id_count": 441},
        {"label": "Full Hop", "output_id_count": 1086},
        {"label": "No Action", "output_id_count": 7465},
        {"label": "Run", "output_id_count": 988},
        {"label": "Short Hop", "output_id_count": 188},
    ],
}
EXPECTED_CROUCHING_CANDIDATE_MAP_VARIANT_IDS = [
    "grounded_movements.crouching.general.tap_jump_off",
    "grounded_movements.crouching.general.tap_jump_on",
]
EXPECTED_AERIAL_RUN_OFF_FIRST_4F_CANDIDATE_MAP_VARIANT_ID = (
    "aerial_movements.airborne.run_off_first_4f"
)
EXPECTED_PROMOTED_AERIAL_CANDIDATE_MAP_VARIANT_IDS = [
    "aerial_movements.general.tap_jump_off",
    "aerial_movements.general.tap_jump_on",
    EXPECTED_AERIAL_RUN_OFF_FIRST_4F_CANDIDATE_MAP_VARIANT_ID,
]
EXPECTED_AERIAL_CANDIDATE_MAP_VARIANT_IDS = [
    *EXPECTED_PROMOTED_AERIAL_CANDIDATE_MAP_VARIANT_IDS,
]
AIR_GOALS = ["Platform fallthrough", "Don't catch ledge", "Fast fall eligible"]
DEEP_REGION = " + ".join(AIR_GOALS)
EXPECTED_AERIAL_RUN_OFF_FIRST_4F_OUTPUT_LABEL_COUNTS = [
    {"label": "Aerial Jump", "output_id_count": 1274},
    {"label": "Coyote Jump", "output_id_count": 685},
    {"label": "Deadzone", "output_id_count": 441},
    {"label": "No Action", "output_id_count": 5882},
    {"label": "Platform fallthrough", "output_id_count": 499},
    {"label": DEEP_REGION, "output_id_count": 1460},
]
EXPECTED_WALKING_FUSED_LABEL = "Walk / Turnaround"
EXPECTED_TEETER_FUSED_LABEL = "Walk / Walk - Teeter / Turnaround"
EXPECTED_NO_SMASH_VALIDATION_COUNTS = {
    "inspected_output_id_count": 10241,
    "matched_output_id_count": 10241,
    "mismatched_output_id_count": 0,
    "deterministic_by_output_id": True,
    "raw_override_count": 1,
}
EXPECTED_SEMANTIC_ARTIFACT_AUDIT_VERSION = "m0.semantic_artifact_audit.v1"
EXPECTED_PROMOTED_MEMBERSHIP_COUNT = 234
EXPECTED_DASH_TO_RUN_CANDIDATE_COUNT = len(EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS)
EXPECTED_CANDIDATE_COUNT = 40
EXPECTED_PROMOTED_CANDIDATE_COUNT = 40
EXPECTED_NOT_PROMOTED_CANDIDATE_COUNT = 0


def test_compiler_emits_selected_semantic_artifacts(tmp_path: Path) -> None:
    output_root = tmp_path / DATASET_ID
    compile_m0_artifacts(_repo_root() / "data" / "source", output_root)

    map_variants = _read_json(output_root / "map_variants.left_stick.json")
    lookups = _read_json(output_root / "resolved_outcome_lookups.left_stick.json")
    fixture_results = _read_json(output_root / "semantic_fixture_results.left_stick.json")
    semantic_sources = _read_json(output_root / "semantic_sources.left_stick.json")
    semantic_memberships = _read_json(output_root / "semantic_memberships.left_stick.json")
    semantic_source_candidates = _read_json(
        output_root / "semantic_source_candidates.left_stick.json"
    )
    semantic_artifact_audit = _read_json(
        output_root / "semantic_artifact_audit.left_stick.json"
    )
    effective_outputs = _read_json(output_root / "effective_outputs.left_stick.json")

    assert [variant["map_variant_id"] for variant in map_variants["map_variants"]] == [
        "grounded_movements.standing.ground.tap_jump_off",
        "grounded_movements.standing.platform.tap_jump_off",
        "grounded_movements.standing.teeter.tap_jump_off",
        "grounded_movements.standing.ground.tap_jump_on",
        "grounded_movements.standing.platform.tap_jump_on",
        "grounded_movements.standing.teeter.tap_jump_on",
        *EXPECTED_WALKING_ALL_CANDIDATE_MAP_VARIANT_IDS,
        *EXPECTED_RUNNING_ALL_CANDIDATE_MAP_VARIANT_IDS,
        *EXPECTED_DASHING_ALL_CANDIDATE_MAP_VARIANT_IDS,
        *EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS,
        *EXPECTED_CROUCHING_CANDIDATE_MAP_VARIANT_IDS,
        *EXPECTED_AERIAL_CANDIDATE_MAP_VARIANT_IDS,
        "grounded_attacks.standing.neutral",
        "grounded_attacks.standing.forward",
        *EXPECTED_SPECIAL_MAP_IDS,
    ]
    assert [lookup["map_variant_id"] for lookup in lookups["resolved_outcome_lookups"]] == [
        "grounded_movements.standing.ground.tap_jump_off",
        "grounded_movements.standing.platform.tap_jump_off",
        "grounded_movements.standing.teeter.tap_jump_off",
        "grounded_movements.standing.ground.tap_jump_on",
        "grounded_movements.standing.platform.tap_jump_on",
        "grounded_movements.standing.teeter.tap_jump_on",
        *EXPECTED_WALKING_ALL_CANDIDATE_MAP_VARIANT_IDS,
        *EXPECTED_RUNNING_ALL_CANDIDATE_MAP_VARIANT_IDS,
        *EXPECTED_DASHING_ALL_CANDIDATE_MAP_VARIANT_IDS,
        *EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS,
        *EXPECTED_CROUCHING_CANDIDATE_MAP_VARIANT_IDS,
        *EXPECTED_AERIAL_CANDIDATE_MAP_VARIANT_IDS,
        "grounded_attacks.standing.neutral",
        "grounded_attacks.standing.forward",
        *EXPECTED_SPECIAL_MAP_IDS,
    ]
    assert [
        variant["map_variant_id"]
        for variant in map_variants["map_variants"]
        if "run_off_first_4f" in variant["map_variant_id"]
        or "Run Off First 4F" in variant["label"]
    ] == [EXPECTED_AERIAL_RUN_OFF_FIRST_4F_CANDIDATE_MAP_VARIANT_ID]
    assert [
        variant["map_variant_id"]
        for variant in map_variants["map_variants"]
        if ".walking." in variant["map_variant_id"]
    ] == EXPECTED_WALKING_ALL_CANDIDATE_MAP_VARIANT_IDS
    assert [
        variant["map_variant_id"]
        for variant in map_variants["map_variants"]
        if ".running." in variant["map_variant_id"]
    ] == EXPECTED_RUNNING_ALL_CANDIDATE_MAP_VARIANT_IDS
    assert [
        variant["map_variant_id"]
        for variant in map_variants["map_variants"]
        if ".running." in variant["map_variant_id"]
        and ".at_edge." in variant["map_variant_id"]
    ] == EXPECTED_RUNNING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    assert [
        variant["map_variant_id"]
        for variant in map_variants["map_variants"]
        if ".dashing.dash." in variant["map_variant_id"]
    ] == EXPECTED_DASHING_ALL_CANDIDATE_MAP_VARIANT_IDS
    assert [
        variant["map_variant_id"]
        for variant in map_variants["map_variants"]
        if ".dashing.dash." in variant["map_variant_id"]
        and ".at_edge." in variant["map_variant_id"]
    ] == EXPECTED_DASHING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    assert [
        variant["map_variant_id"]
        for variant in map_variants["map_variants"]
        if ".dashing.dash_to_run." in variant["map_variant_id"]
    ] == EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS
    assert [
        variant["map_variant_id"]
        for variant in map_variants["map_variants"]
        if "teeter" in variant["map_variant_id"].lower()
        or "teeter" in variant["label"].lower()
    ] == EXPECTED_TEETER_CANDIDATE_MAP_VARIANT_IDS
    assert not any(
        (
            "run_off_first_4f" in variant["map_variant_id"]
            and variant["map_variant_id"]
            != EXPECTED_AERIAL_RUN_OFF_FIRST_4F_CANDIDATE_MAP_VARIANT_ID
        )
        or (
            "dash_to_run" in variant["map_variant_id"].lower()
            and variant["map_variant_id"] not in EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS
        )
        or (
            ".dashing.dash." in variant["map_variant_id"]
            and ".at_edge." in variant["map_variant_id"]
            and variant["map_variant_id"] not in EXPECTED_DASHING_EDGE_CANDIDATE_MAP_VARIANT_IDS
        )
        for variant in map_variants["map_variants"]
    )
    assert [
        variant["label"]
        for variant in map_variants["map_variants"]
        if variant["map_variant_id"] in EXPECTED_DASHING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    ] == [
        "Grounded Movements / Dashing / Dash / F15 (At The Edge)",
        "Grounded Movements / Dashing / Dash / F16 Onward (At The Edge)",
    ]
    assert all(
        result["compared_pixels"] == 65_536
        and result["mismatched_pixels"] == 0
        and result["deterministic_by_output_id"]
        and result["semantic_extraction_allowed"]
        for result in fixture_results["semantic_fixture_results"]
        if result["strategy"] == "FIXTURE_EXTRACTED"
    )
    assert all(
        lookup["input_source"] == "LEFT_STICK"
        and lookup["strategy"] == (
            "RULE_COMPILED"
            if lookup["map_variant_id"] in EXPECTED_SPECIAL_MAP_IDS
            else "FIXTURE_EXTRACTED"
        )
        for lookup in lookups["resolved_outcome_lookups"]
    )
    assert len(fixture_results["semantic_fixture_results"]) == 37
    assert not set(EXPECTED_SPECIAL_MAP_IDS) & {
        fixture["map_variant_id"] for fixture in fixture_results["semantic_fixture_results"]
    }
    _assert_frame_one_special_artifacts(
        map_variants, lookups, semantic_sources, semantic_memberships, effective_outputs
    )
    _assert_preexisting_semantic_artifact_bytes(output_root)

    neutral_variant = next(
        variant
        for variant in map_variants["map_variants"]
        if variant["map_variant_id"] == "grounded_attacks.standing.neutral"
    )
    assert neutral_variant["png_role"] == "semantic_source"
    assert neutral_variant["semantic_lookup_policy"] == "allowed"

    neutral_fixture_result = next(
        result
        for result in fixture_results["semantic_fixture_results"]
        if result["map_variant_id"] == "grounded_attacks.standing.neutral"
    )
    assert neutral_fixture_result["strategy"] == "FIXTURE_EXTRACTED"
    assert neutral_fixture_result["png_role"] == "semantic_source"
    assert neutral_fixture_result["semantic_extraction_allowed"]
    assert neutral_fixture_result["deterministic_by_output_id"]
    assert neutral_fixture_result["mismatched_pixels"] == 0
    assert neutral_fixture_result["raw_override_count"] == 1

    standing_ground = next(
        lookup
        for lookup in lookups["resolved_outcome_lookups"]
        if lookup["map_variant_id"] == "grounded_movements.standing.ground.tap_jump_on"
    )
    assert "Walk" in set(standing_ground["outcomes_by_output_id"].values())
    assert standing_ground["raw_overrides"] == [
        {
            "color_rgb": "#FFFFFF",
            "outcome_label": "No Action",
            "raw_x": 128,
            "raw_y": 128,
        }
    ]

    teeter_fixtures = [
        result
        for result in fixture_results["semantic_fixture_results"]
        if result["map_variant_id"] in EXPECTED_TEETER_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [result["map_variant_id"] for result in teeter_fixtures] == (
        EXPECTED_TEETER_CANDIDATE_MAP_VARIANT_IDS
    )
    assert all(
        result["compared_pixels"] == 65_536
        and result["mismatched_pixels"] == 0
        and result["deterministic_by_output_id"]
        and result["semantic_extraction_allowed"]
        and result["raw_override_count"] == 1
        and result["strategy"] == "FIXTURE_EXTRACTED"
        and result["png_role"] == "semantic_source"
        and "Without Restrictor Gate/Standing" in result["png_path"]
        and "With Restrictor Gate" not in result["png_path"]
        and "Teeter" in result["png_path"]
        for result in teeter_fixtures
    )
    teeter_lookups = [
        lookup
        for lookup in lookups["resolved_outcome_lookups"]
        if lookup["map_variant_id"] in EXPECTED_TEETER_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [lookup["map_variant_id"] for lookup in teeter_lookups] == (
        EXPECTED_TEETER_CANDIDATE_MAP_VARIANT_IDS
    )
    assert [
        sorted(set(lookup["outcomes_by_output_id"].values()))
        for lookup in teeter_lookups
    ] == [
        ["Crouch", "Dash", "Deadzone", "No Action", EXPECTED_TEETER_FUSED_LABEL],
        [
            "Crouch",
            "Dash",
            "Deadzone",
            "Full Hop",
            "No Action",
            "Short Hop",
            EXPECTED_TEETER_FUSED_LABEL,
        ],
    ]
    assert all(
        EXPECTED_TEETER_FUSED_LABEL in set(lookup["outcomes_by_output_id"].values())
        and "Walk" not in set(lookup["outcomes_by_output_id"].values())
        and "Walk - Teeter" not in set(lookup["outcomes_by_output_id"].values())
        and "Turnaround" not in set(lookup["outcomes_by_output_id"].values())
        for lookup in teeter_lookups
    )
    assert all(
        len(lookup["outcomes_by_output_id"]) == 10_241
        and lookup["raw_overrides"] == [
            {
                "color_rgb": "#FFFFFF",
                "outcome_label": "No Action",
                "raw_x": 128,
                "raw_y": 128,
            }
        ]
        for lookup in teeter_lookups
    )

    walking_fixtures = [
        result
        for result in fixture_results["semantic_fixture_results"]
        if result["map_variant_id"] in EXPECTED_WALKING_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [result["map_variant_id"] for result in walking_fixtures] == (
        EXPECTED_WALKING_CANDIDATE_MAP_VARIANT_IDS
    )
    assert all(
        result["compared_pixels"] == 65_536
        and result["mismatched_pixels"] == 0
        and result["deterministic_by_output_id"]
        and result["semantic_extraction_allowed"]
        and result["raw_override_count"] == 1
        and result["strategy"] == "FIXTURE_EXTRACTED"
        and result["png_role"] == "semantic_source"
        and "Without Restrictor Gate" in result["png_path"]
        and "With Restrictor Gate" not in result["png_path"]
        for result in walking_fixtures
    )
    walking_lookups = [
        lookup
        for lookup in lookups["resolved_outcome_lookups"]
        if lookup["map_variant_id"] in EXPECTED_WALKING_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [lookup["map_variant_id"] for lookup in walking_lookups] == (
        EXPECTED_WALKING_CANDIDATE_MAP_VARIANT_IDS
    )
    assert [
        sorted(set(lookup["outcomes_by_output_id"].values()))
        for lookup in walking_lookups
    ] == [
        ["Crouch", "Dash", "Deadzone", "No Action", EXPECTED_WALKING_FUSED_LABEL],
        [
            "Crouch",
            "Dash",
            "Deadzone",
            "No Action",
            "Platform drop",
            EXPECTED_WALKING_FUSED_LABEL,
        ],
        [
            "Crouch",
            "Dash",
            "Deadzone",
            "Full Hop",
            "No Action",
            "Short Hop",
            EXPECTED_WALKING_FUSED_LABEL,
        ],
        [
            "Crouch",
            "Dash",
            "Deadzone",
            "Full Hop",
            "No Action",
            "Platform drop",
            "Short Hop",
            EXPECTED_WALKING_FUSED_LABEL,
        ],
    ]
    assert all(
        EXPECTED_WALKING_FUSED_LABEL in set(lookup["outcomes_by_output_id"].values())
        and "Walk" not in set(lookup["outcomes_by_output_id"].values())
        and "Turnaround" not in set(lookup["outcomes_by_output_id"].values())
        for lookup in walking_lookups
    )
    assert all(
        len(lookup["outcomes_by_output_id"]) == 10_241
        and lookup["raw_overrides"] == [
            {
                "color_rgb": "#FFFFFF",
                "outcome_label": "No Action",
                "raw_x": 128,
                "raw_y": 128,
            }
        ]
        for lookup in walking_lookups
    )

    walking_edge_fixtures = [
        result
        for result in fixture_results["semantic_fixture_results"]
        if result["map_variant_id"] in EXPECTED_WALKING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [result["map_variant_id"] for result in walking_edge_fixtures] == (
        EXPECTED_WALKING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    )
    assert all(
        result["compared_pixels"] == 65_536
        and result["mismatched_pixels"] == 0
        and result["deterministic_by_output_id"]
        and result["semantic_extraction_allowed"]
        and result["raw_override_count"] == 1
        and result["strategy"] == "FIXTURE_EXTRACTED"
        and result["png_role"] == "semantic_source"
        and "Without Restrictor Gate/Walking" in result["png_path"]
        and "With Restrictor Gate" not in result["png_path"]
        and "At The Edge" in result["png_path"]
        for result in walking_edge_fixtures
    )
    walking_edge_lookups = [
        lookup
        for lookup in lookups["resolved_outcome_lookups"]
        if lookup["map_variant_id"] in EXPECTED_WALKING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [lookup["map_variant_id"] for lookup in walking_edge_lookups] == (
        EXPECTED_WALKING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    )
    assert [
        sorted(set(lookup["outcomes_by_output_id"].values()))
        for lookup in walking_edge_lookups
    ] == [
        [
            "Buffered Coyote Jump",
            "Crouch",
            "Dash",
            "Deadzone",
            "Full Hop",
            "No Action",
            "Short Hop",
            EXPECTED_WALKING_FUSED_LABEL,
        ],
        [
            "Buffered Coyote Jump",
            "Crouch",
            "Dash",
            "Deadzone",
            "Full Hop",
            "No Action",
            "Platform drop",
            "Short Hop",
            EXPECTED_WALKING_FUSED_LABEL,
        ],
    ]
    assert all(
        EXPECTED_WALKING_FUSED_LABEL in set(lookup["outcomes_by_output_id"].values())
        and "Walk" not in set(lookup["outcomes_by_output_id"].values())
        and "Turnaround" not in set(lookup["outcomes_by_output_id"].values())
        for lookup in walking_edge_lookups
    )
    assert all(
        len(lookup["outcomes_by_output_id"]) == 10_241
        and lookup["raw_overrides"] == [
            {
                "color_rgb": "#FFFFFF",
                "outcome_label": "No Action",
                "raw_x": 128,
                "raw_y": 128,
            }
        ]
        for lookup in walking_edge_lookups
    )

    running_fixtures = [
        result
        for result in fixture_results["semantic_fixture_results"]
        if result["map_variant_id"] in EXPECTED_RUNNING_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [result["map_variant_id"] for result in running_fixtures] == (
        EXPECTED_RUNNING_CANDIDATE_MAP_VARIANT_IDS
    )
    assert all(
        result["compared_pixels"] == 65_536
        and result["mismatched_pixels"] == 0
        and result["deterministic_by_output_id"]
        and result["semantic_extraction_allowed"]
        and result["raw_override_count"] == 1
        and result["strategy"] == "FIXTURE_EXTRACTED"
        and result["png_role"] == "semantic_source"
        and "Without Restrictor Gate" in result["png_path"]
        and "With Restrictor Gate" not in result["png_path"]
        for result in running_fixtures
    )
    running_lookups = [
        lookup
        for lookup in lookups["resolved_outcome_lookups"]
        if lookup["map_variant_id"] in EXPECTED_RUNNING_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [lookup["map_variant_id"] for lookup in running_lookups] == (
        EXPECTED_RUNNING_CANDIDATE_MAP_VARIANT_IDS
    )
    assert [sorted(set(lookup["outcomes_by_output_id"].values())) for lookup in running_lookups] == [
        ["Deadzone", "No Action", "Run", "Run-Turnaround"],
        ["Deadzone", "Full Hop", "No Action", "Run", "Run-Turnaround", "Short Hop"],
    ]
    assert all(
        len(lookup["outcomes_by_output_id"]) == 10_241
        and lookup["raw_overrides"] == [
            {
                "color_rgb": "#FFFFFF",
                "outcome_label": "No Action",
                "raw_x": 128,
                "raw_y": 128,
            }
        ]
        for lookup in running_lookups
    )

    running_edge_fixtures = [
        result
        for result in fixture_results["semantic_fixture_results"]
        if result["map_variant_id"] in EXPECTED_RUNNING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [result["map_variant_id"] for result in running_edge_fixtures] == (
        EXPECTED_RUNNING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    )
    assert all(
        result["compared_pixels"] == 65_536
        and result["mismatched_pixels"] == 0
        and result["deterministic_by_output_id"]
        and result["semantic_extraction_allowed"]
        and result["raw_override_count"] == 1
        and result["strategy"] == "FIXTURE_EXTRACTED"
        and result["png_role"] == "semantic_source"
        and "Without Restrictor Gate/Running" in result["png_path"]
        and "With Restrictor Gate" not in result["png_path"]
        and "At the Edge" in result["png_path"]
        for result in running_edge_fixtures
    )
    running_edge_lookups = [
        lookup
        for lookup in lookups["resolved_outcome_lookups"]
        if lookup["map_variant_id"] in EXPECTED_RUNNING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [lookup["map_variant_id"] for lookup in running_edge_lookups] == (
        EXPECTED_RUNNING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    )
    assert [
        sorted(set(lookup["outcomes_by_output_id"].values()))
        for lookup in running_edge_lookups
    ] == [
        [
            "Buffered Coyote Jump",
            "Deadzone",
            "Full Hop",
            "No Action",
            "Run",
            "Run-Turnaround",
            "Short Hop",
        ],
    ]
    assert all(
        len(lookup["outcomes_by_output_id"]) == 10_241
        and lookup["raw_overrides"] == [
            {
                "color_rgb": "#FFFFFF",
                "outcome_label": "No Action",
                "raw_x": 128,
                "raw_y": 128,
            }
        ]
        for lookup in running_edge_lookups
    )

    dashing_dash_fixtures = [
        result
        for result in fixture_results["semantic_fixture_results"]
        if result["map_variant_id"] in EXPECTED_DASHING_DASH_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [result["map_variant_id"] for result in dashing_dash_fixtures] == (
        EXPECTED_DASHING_DASH_CANDIDATE_MAP_VARIANT_IDS
    )
    assert all(
        result["compared_pixels"] == 65_536
        and result["mismatched_pixels"] == 0
        and result["deterministic_by_output_id"]
        and result["semantic_extraction_allowed"]
        and result["raw_override_count"] == 1
        and result["strategy"] == "FIXTURE_EXTRACTED"
        and result["png_role"] == "semantic_source"
        and "Without Restrictor Gate/Dashing/Dash" in result["png_path"]
        and "With Restrictor Gate" not in result["png_path"]
        and "Dash to Run" not in result["png_path"]
        and "At The Edge" not in result["png_path"]
        for result in dashing_dash_fixtures
    )
    dashing_dash_lookups = [
        lookup
        for lookup in lookups["resolved_outcome_lookups"]
        if lookup["map_variant_id"] in EXPECTED_DASHING_DASH_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [lookup["map_variant_id"] for lookup in dashing_dash_lookups] == (
        EXPECTED_DASHING_DASH_CANDIDATE_MAP_VARIANT_IDS
    )
    assert [
        [
            {
                "label": label,
                "output_id_count": sum(
                    1
                    for outcome_label in lookup["outcomes_by_output_id"].values()
                    if outcome_label == label
                ),
            }
            for label in sorted(set(lookup["outcomes_by_output_id"].values()))
        ]
        for lookup in dashing_dash_lookups
    ] == [
        [
            {"label": "Dash", "output_id_count": 588},
            {"label": "Deadzone", "output_id_count": 441},
            {"label": "No Action", "output_id_count": 9212},
        ],
        [
            {"label": "Dash", "output_id_count": 1176},
            {"label": "Deadzone", "output_id_count": 441},
            {"label": "No Action", "output_id_count": 8624},
        ],
        [
            {"label": "Dash", "output_id_count": 588},
            {"label": "Deadzone", "output_id_count": 441},
            {"label": "Full Hop", "output_id_count": 1086},
            {"label": "No Action", "output_id_count": 7938},
            {"label": "Short Hop", "output_id_count": 188},
        ],
        [
            {"label": "Dash", "output_id_count": 1176},
            {"label": "Deadzone", "output_id_count": 441},
            {"label": "Full Hop", "output_id_count": 1086},
            {"label": "No Action", "output_id_count": 7350},
            {"label": "Short Hop", "output_id_count": 188},
        ],
    ]
    assert all(
        len(lookup["outcomes_by_output_id"]) == 10_241
        and lookup["raw_overrides"] == [
            {
                "color_rgb": "#FFFFFF",
                "outcome_label": "No Action",
                "raw_x": 128,
                "raw_y": 128,
            }
        ]
        for lookup in dashing_dash_lookups
    )

    dashing_edge_fixtures = [
        result
        for result in fixture_results["semantic_fixture_results"]
        if result["map_variant_id"] in EXPECTED_DASHING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [result["map_variant_id"] for result in dashing_edge_fixtures] == (
        EXPECTED_DASHING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    )
    assert all(
        result["compared_pixels"] == 65_536
        and result["mismatched_pixels"] == 0
        and result["deterministic_by_output_id"]
        and result["semantic_extraction_allowed"]
        and result["raw_override_count"] == 1
        and result["strategy"] == "FIXTURE_EXTRACTED"
        and result["png_role"] == "semantic_source"
        and "Without Restrictor Gate/Dashing/Dash" in result["png_path"]
        and "With Restrictor Gate" not in result["png_path"]
        and "Dash to Run" not in result["png_path"]
        and "At The Edge" in result["png_path"]
        for result in dashing_edge_fixtures
    )
    dashing_edge_lookups = [
        lookup
        for lookup in lookups["resolved_outcome_lookups"]
        if lookup["map_variant_id"] in EXPECTED_DASHING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [lookup["map_variant_id"] for lookup in dashing_edge_lookups] == (
        EXPECTED_DASHING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    )
    assert [
        [
            {
                "label": label,
                "output_id_count": sum(
                    1
                    for outcome_label in lookup["outcomes_by_output_id"].values()
                    if outcome_label == label
                ),
            }
            for label in sorted(set(lookup["outcomes_by_output_id"].values()))
        ]
        for lookup in dashing_edge_lookups
    ] == [
        [
            {"label": "Buffered Coyote Jump", "output_id_count": 73},
            {"label": "Dash", "output_id_count": 588},
            {"label": "Deadzone", "output_id_count": 441},
            {"label": "Full Hop", "output_id_count": 1086},
            {"label": "No Action", "output_id_count": 7865},
            {"label": "Short Hop", "output_id_count": 188},
        ],
        [
            {"label": "Buffered Coyote Jump", "output_id_count": 73},
            {"label": "Dash", "output_id_count": 1150},
            {"label": "Deadzone", "output_id_count": 441},
            {"label": "Full Hop", "output_id_count": 1086},
            {"label": "No Action", "output_id_count": 7303},
            {"label": "Short Hop", "output_id_count": 188},
        ],
    ]
    assert all(
        len(lookup["outcomes_by_output_id"]) == 10_241
        and lookup["raw_overrides"] == [
            {
                "color_rgb": "#FFFFFF",
                "outcome_label": "No Action",
                "raw_x": 128,
                "raw_y": 128,
            }
        ]
        for lookup in dashing_edge_lookups
    )

    dash_to_run_fixtures = [
        result
        for result in fixture_results["semantic_fixture_results"]
        if result["map_variant_id"] in EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [result["map_variant_id"] for result in dash_to_run_fixtures] == (
        EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS
    )
    assert all(
        result["compared_pixels"] == 65_536
        and result["mismatched_pixels"] == 0
        and result["deterministic_by_output_id"]
        and result["semantic_extraction_allowed"]
        and result["raw_override_count"] == 1
        and result["strategy"] == "FIXTURE_EXTRACTED"
        and result["png_role"] == "semantic_source"
        and "Without Restrictor Gate/Dashing/Dash to Run" in result["png_path"]
        and "With Restrictor Gate" not in result["png_path"]
        and "Run Off First 4F" not in result["png_path"]
        for result in dash_to_run_fixtures
    )
    dash_to_run_lookups = [
        lookup
        for lookup in lookups["resolved_outcome_lookups"]
        if lookup["map_variant_id"] in EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [lookup["map_variant_id"] for lookup in dash_to_run_lookups] == (
        EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS
    )
    assert {
        lookup["map_variant_id"]: [
            {
                "label": label,
                "output_id_count": sum(
                    1
                    for outcome_label in lookup["outcomes_by_output_id"].values()
                    if outcome_label == label
                ),
            }
            for label in sorted(set(lookup["outcomes_by_output_id"].values()))
        ]
        for lookup in dash_to_run_lookups
    } == EXPECTED_DASH_TO_RUN_OUTPUT_LABEL_COUNTS
    assert all(
        len(lookup["outcomes_by_output_id"]) == 10_241
        and lookup["raw_overrides"] == [
            {
                "color_rgb": "#FFFFFF",
                "outcome_label": "No Action",
                "raw_x": 128,
                "raw_y": 128,
            }
        ]
        for lookup in dash_to_run_lookups
    )

    crouching_fixtures = [
        result
        for result in fixture_results["semantic_fixture_results"]
        if result["map_variant_id"] in EXPECTED_CROUCHING_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [result["map_variant_id"] for result in crouching_fixtures] == (
        EXPECTED_CROUCHING_CANDIDATE_MAP_VARIANT_IDS
    )
    assert all(
        result["compared_pixels"] == 65_536
        and result["mismatched_pixels"] == 0
        and result["deterministic_by_output_id"]
        and result["semantic_extraction_allowed"]
        and result["raw_override_count"] == 1
        and result["strategy"] == "FIXTURE_EXTRACTED"
        for result in crouching_fixtures
    )
    crouching_lookups = [
        lookup
        for lookup in lookups["resolved_outcome_lookups"]
        if lookup["map_variant_id"] in EXPECTED_CROUCHING_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [lookup["map_variant_id"] for lookup in crouching_lookups] == (
        EXPECTED_CROUCHING_CANDIDATE_MAP_VARIANT_IDS
    )
    assert all(
        len(lookup["outcomes_by_output_id"]) == 10_241
        and lookup["raw_overrides"] == [
            {
                "color_rgb": "#FFFFFF",
                "outcome_label": "No Action",
                "raw_x": 128,
                "raw_y": 128,
            }
        ]
        for lookup in crouching_lookups
    )

    aerial_fixtures = [
        result
        for result in fixture_results["semantic_fixture_results"]
        if result["map_variant_id"] in EXPECTED_AERIAL_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [result["map_variant_id"] for result in aerial_fixtures] == (
        EXPECTED_AERIAL_CANDIDATE_MAP_VARIANT_IDS
    )
    assert all(
        result["compared_pixels"] == 65_536
        and result["mismatched_pixels"] == 0
        and result["deterministic_by_output_id"]
        and result["semantic_extraction_allowed"]
        and result["raw_override_count"] == 1
        and result["strategy"] == "FIXTURE_EXTRACTED"
        and result["png_role"] == "semantic_source"
        and "Without Restrictor Gate" in result["png_path"]
        and "With Restrictor Gate" not in result["png_path"]
        for result in aerial_fixtures
    )
    aerial_lookups = [
        lookup
        for lookup in lookups["resolved_outcome_lookups"]
        if lookup["map_variant_id"] in EXPECTED_AERIAL_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [lookup["map_variant_id"] for lookup in aerial_lookups] == (
        EXPECTED_AERIAL_CANDIDATE_MAP_VARIANT_IDS
    )
    for lookup, jumps in zip(aerial_lookups, ([], ["Aerial Jump"], ["Aerial Jump", "Coyote Jump"]), strict=True):
        assert set(lookup["outcomes_by_output_id"].values()) == {
            *jumps, "Deadzone", "No Action", "Platform fallthrough", DEEP_REGION,
        }
        assert lookup["outcome_groups"] == {DEEP_REGION: AIR_GOALS}
        for output in effective_outputs["effective_outputs"]:
            region = lookup["outcomes_by_output_id"][output["output_id"]]
            conditions = lookup["outcome_groups"].get(region, [region])
            y = output["effective_y"]
            assert ("Platform fallthrough" in conditions) == (y <= -68)
            assert ("Don't catch ledge" in conditions) == (y <= -80)
            assert ("Fast fall eligible" in conditions) == (y <= -80)
    assert all(
        len(lookup["outcomes_by_output_id"]) == 10_241
        and lookup["raw_overrides"] == [
            {
                "color_rgb": "#FFFFFF",
                "outcome_label": "No Action",
                "raw_x": 128,
                "raw_y": 128,
            }
        ]
        for lookup in aerial_lookups
    )
    run_off_lookup = next(
        lookup
        for lookup in aerial_lookups
        if lookup["map_variant_id"] == EXPECTED_AERIAL_RUN_OFF_FIRST_4F_CANDIDATE_MAP_VARIANT_ID
    )
    assert [
        {"label": label, "output_id_count": count}
        for label, count in sorted(
            Counter(run_off_lookup["outcomes_by_output_id"].values()).items()
        )
    ] == EXPECTED_AERIAL_RUN_OFF_FIRST_4F_OUTPUT_LABEL_COUNTS

    _assert_semantic_source_membership_invariants(
        map_variants=map_variants,
        semantic_sources=semantic_sources,
        semantic_memberships=semantic_memberships,
        effective_outputs=effective_outputs,
        expected_registry_ids=[
            EXPECTED_NO_SMASH_REGISTRY_ID,
            *EXPECTED_RESOLVED_OUTCOME_MEMBERSHIP_REGISTRY_IDS,
        ],
        expected_source_ids=[
            EXPECTED_NO_SMASH_SOURCE_ID,
            *EXPECTED_RESOLVED_OUTCOME_MEMBERSHIP_SOURCE_IDS,
        ],
        expected_membership_count=EXPECTED_PROMOTED_MEMBERSHIP_COUNT,
        expected_output_id_count_by_registry_id={
            EXPECTED_NO_SMASH_REGISTRY_ID: 3538
        },
        expected_validation_counts_by_registry_id={
            **{
                registry_id: EXPECTED_NO_SMASH_VALIDATION_COUNTS
                for registry_id in EXPECTED_RESOLVED_OUTCOME_MEMBERSHIP_REGISTRY_IDS
                if registry_id not in EXPECTED_SPECIAL_REGISTRY_IDS
            },
            **dict.fromkeys(EXPECTED_SPECIAL_REGISTRY_IDS, EXPECTED_SPECIAL_VALIDATION_COUNTS),
            EXPECTED_NO_SMASH_REGISTRY_ID: EXPECTED_NO_SMASH_VALIDATION_COUNTS
        },
        expected_source_kind_by_registry_id={
            EXPECTED_NO_SMASH_REGISTRY_ID: EXPECTED_NO_SMASH_SOURCE_KIND,
            **{
                registry_id: EXPECTED_MOVEMENT_SOURCE_KIND
                for registry_id in EXPECTED_RESOLVED_OUTCOME_MEMBERSHIP_REGISTRY_IDS
            },
        },
    )
    walking_membership_labels_by_registry_id = {
        registry_id: [
            membership["source_outcome_label"]
            for membership in semantic_memberships["semantic_memberships"]
            if membership["registry_id"] == registry_id
        ]
        for registry_id in [
            "walking_grounded_movement_ground_tap_jump_off_left_stick",
            "walking_grounded_movement_platform_tap_jump_off_left_stick",
            "walking_grounded_movement_ground_tap_jump_on_left_stick",
            "walking_grounded_movement_ground_at_edge_left_stick",
            "walking_grounded_movement_platform_tap_jump_on_left_stick",
            "walking_grounded_movement_platform_at_edge_left_stick",
        ]
    }
    assert walking_membership_labels_by_registry_id == {
        "walking_grounded_movement_ground_tap_jump_off_left_stick": [
            "Crouch",
            "Dash",
            "Deadzone",
            "No Action",
            EXPECTED_WALKING_FUSED_LABEL,
        ],
        "walking_grounded_movement_platform_tap_jump_off_left_stick": [
            "Crouch",
            "Dash",
            "Deadzone",
            "No Action",
            "Platform drop",
            EXPECTED_WALKING_FUSED_LABEL,
        ],
        "walking_grounded_movement_ground_tap_jump_on_left_stick": [
            "Crouch",
            "Dash",
            "Deadzone",
            "Full Hop",
            "No Action",
            "Short Hop",
            EXPECTED_WALKING_FUSED_LABEL,
        ],
        "walking_grounded_movement_ground_at_edge_left_stick": [
            "Buffered Coyote Jump",
            "Crouch",
            "Dash",
            "Deadzone",
            "Full Hop",
            "No Action",
            "Short Hop",
            EXPECTED_WALKING_FUSED_LABEL,
        ],
        "walking_grounded_movement_platform_tap_jump_on_left_stick": [
            "Crouch",
            "Dash",
            "Deadzone",
            "Full Hop",
            "No Action",
            "Platform drop",
            "Short Hop",
            EXPECTED_WALKING_FUSED_LABEL,
        ],
        "walking_grounded_movement_platform_at_edge_left_stick": [
            "Buffered Coyote Jump",
            "Crouch",
            "Dash",
            "Deadzone",
            "Full Hop",
            "No Action",
            "Platform drop",
            "Short Hop",
            EXPECTED_WALKING_FUSED_LABEL,
        ],
    }
    walking_promoted_labels = {
        label
        for labels in walking_membership_labels_by_registry_id.values()
        for label in labels
    }
    assert EXPECTED_WALKING_FUSED_LABEL in walking_promoted_labels
    assert "Walk" not in walking_promoted_labels
    assert "Turnaround" not in walking_promoted_labels
    running_edge_membership_summaries = [
        {
            "source_outcome_label": membership["source_outcome_label"],
            "output_id_count": membership["output_id_count"],
        }
        for membership in semantic_memberships["semantic_memberships"]
        if membership["registry_id"] == "running_grounded_movement_general_at_edge_left_stick"
    ]
    assert running_edge_membership_summaries == [
        {"source_outcome_label": "Buffered Coyote Jump", "output_id_count": 73},
        {"source_outcome_label": "Deadzone", "output_id_count": 441},
        {"source_outcome_label": "Full Hop", "output_id_count": 1086},
        {"source_outcome_label": "No Action", "output_id_count": 5813},
        {"source_outcome_label": "Run", "output_id_count": 988},
        {"source_outcome_label": "Run-Turnaround", "output_id_count": 1652},
        {"source_outcome_label": "Short Hop", "output_id_count": 188},
    ]
    dashing_edge_membership_summaries_by_registry_id = {
        registry_id: [
            {
                "source_outcome_label": membership["source_outcome_label"],
                "output_id_count": membership["output_id_count"],
            }
            for membership in semantic_memberships["semantic_memberships"]
            if membership["registry_id"] == registry_id
        ]
        for registry_id in [
            "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick",
            "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick",
        ]
    }
    assert dashing_edge_membership_summaries_by_registry_id == {
        "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick": [
            {"source_outcome_label": "Buffered Coyote Jump", "output_id_count": 73},
            {"source_outcome_label": "Dash", "output_id_count": 588},
            {"source_outcome_label": "Deadzone", "output_id_count": 441},
            {"source_outcome_label": "Full Hop", "output_id_count": 1086},
            {"source_outcome_label": "No Action", "output_id_count": 7865},
            {"source_outcome_label": "Short Hop", "output_id_count": 188},
        ],
        "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick": [
            {"source_outcome_label": "Buffered Coyote Jump", "output_id_count": 73},
            {"source_outcome_label": "Dash", "output_id_count": 1150},
            {"source_outcome_label": "Deadzone", "output_id_count": 441},
            {"source_outcome_label": "Full Hop", "output_id_count": 1086},
            {"source_outcome_label": "No Action", "output_id_count": 7303},
            {"source_outcome_label": "Short Hop", "output_id_count": 188},
        ],
    }
    run_off_membership_summaries = [
        {
            "source_outcome_label": membership["source_outcome_label"],
            "output_id_count": membership["output_id_count"],
        }
        for membership in semantic_memberships["semantic_memberships"]
        if membership["registry_id"]
        == "aerial_movement_airborne_run_off_first_4f_left_stick"
    ]
    assert run_off_membership_summaries == [
        {"source_outcome_label": "Aerial Jump", "output_id_count": 1274},
        {"source_outcome_label": "Coyote Jump", "output_id_count": 685},
        {"source_outcome_label": "Deadzone", "output_id_count": 441},
        {"source_outcome_label": "Don't catch ledge", "output_id_count": 1460},
        {"source_outcome_label": "Fast fall eligible", "output_id_count": 1460},
        {"source_outcome_label": "No Action", "output_id_count": 5882},
        {"source_outcome_label": "Platform fallthrough", "output_id_count": 1959},
    ]
    assert semantic_sources == _read_json(
        COMMITTED_COMPILED_DATASET_DIR / "semantic_sources.left_stick.json"
    )
    assert semantic_memberships == _read_json(
        COMMITTED_COMPILED_DATASET_DIR / "semantic_memberships.left_stick.json"
    )
    _assert_semantic_source_candidate_invariants(
        map_variants=map_variants,
        resolved_outcome_lookups=lookups,
        semantic_fixture_results=fixture_results,
        semantic_sources=semantic_sources,
        semantic_memberships=semantic_memberships,
        semantic_source_candidates=semantic_source_candidates,
        expected_promoted_map_variant_ids={
            "grounded_movements.standing.ground.tap_jump_off",
            "grounded_movements.standing.platform.tap_jump_off",
            *EXPECTED_TEETER_CANDIDATE_MAP_VARIANT_IDS,
            "grounded_movements.standing.ground.tap_jump_on",
            "grounded_movements.standing.platform.tap_jump_on",
            *EXPECTED_WALKING_CANDIDATE_MAP_VARIANT_IDS,
            *EXPECTED_WALKING_EDGE_CANDIDATE_MAP_VARIANT_IDS,
            *EXPECTED_RUNNING_CANDIDATE_MAP_VARIANT_IDS,
            *EXPECTED_RUNNING_EDGE_CANDIDATE_MAP_VARIANT_IDS,
            *EXPECTED_DASHING_DASH_CANDIDATE_MAP_VARIANT_IDS,
            *EXPECTED_DASHING_EDGE_CANDIDATE_MAP_VARIANT_IDS,
            *EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS,
            *EXPECTED_CROUCHING_CANDIDATE_MAP_VARIANT_IDS,
            *EXPECTED_PROMOTED_AERIAL_CANDIDATE_MAP_VARIANT_IDS,
            "grounded_attacks.standing.neutral",
            "grounded_attacks.standing.forward",
            *EXPECTED_SPECIAL_MAP_IDS,
        },
        expected_not_promoted_map_variant_ids=set(),
    )
    _assert_semantic_artifact_audit_invariants(
        semantic_artifact_audit=semantic_artifact_audit,
        map_variants=map_variants,
        resolved_outcome_lookups=lookups,
        semantic_fixture_results=fixture_results,
        semantic_sources=semantic_sources,
        semantic_memberships=semantic_memberships,
        semantic_source_candidates=semantic_source_candidates,
    )


def test_semantic_artifact_orientation_preserves_raw_y_flip(tmp_path: Path) -> None:
    output_root = tmp_path / DATASET_ID
    compile_m0_artifacts(_repo_root() / "data" / "source", output_root)
    lookup = next(
        item
        for item in _read_json(output_root / "resolved_outcome_lookups.left_stick.json")[
            "resolved_outcome_lookups"
        ]
        if item["map_variant_id"] == "grounded_movements.standing.ground.tap_jump_on"
    )

    assert lookup["raw_overrides"][0]["raw_y"] == 128


def test_aerial_run_off_first_4f_candidate_uses_only_approved_local_overrides() -> None:
    from dataset_compiler import semantic_artifacts

    definitions = [
        definition
        for definition in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
        if "run_off_first_4f" in definition.map_variant_id
        or "Run Off First 4F" in definition.label
        or "Run Off First 4F" in definition.png_path
    ]

    assert [definition.map_variant_id for definition in definitions] == [
        EXPECTED_AERIAL_RUN_OFF_FIRST_4F_CANDIDATE_MAP_VARIANT_ID
    ]
    definition = definitions[0]
    assert definition.label == "Airborne / 3 - Run Off First 4F"
    assert definition.map_family_id == "aerial_movements"
    assert definition.workbook_path == semantic_artifacts.AERIAL_MOVEMENTS_WORKBOOK
    assert definition.sheet_name == "Airborne"
    assert definition.png_path == (
        "IO Stick Maps/IO Stick Maps/Aerial Movements/Maps/Without "
        "Restrictor Gate/3 - Run Off First 4F.png"
    )
    assert "With Restrictor Gate" not in definition.png_path
    assert definition.png_semantic_role == "semantic_source"
    assert definition.context == {
        "state_group": "AIRBORNE",
        "input_family": "MOVEMENT",
        "source_state": "Airborne",
        "air_context": "RUN_OFF_FIRST_4F",
    }
    assert "tap_jump" not in definition.context
    assert "edge_context" not in definition.context
    assert "dash_context" not in definition.context
    assert definition.color_label_overrides == {
        "#00FF00": "Platform fallthrough",
        "#009900": DEEP_REGION,
        "#FFFFFF": "No Action",
    }
    assert semantic_artifacts.AIRBORNE_COLOR_LABEL_OVERRIDES == (
        definition.color_label_overrides
    )
    assert not any(
        override == "Run Off First 4F"
        for candidate_definition in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
        for override in candidate_definition.color_label_overrides.values()
    )


def test_walking_non_edge_candidates_use_only_approved_local_overrides() -> None:
    from dataset_compiler import semantic_artifacts

    definitions = [
        definition
        for definition in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
        if definition.map_variant_id in EXPECTED_WALKING_CANDIDATE_MAP_VARIANT_IDS
    ]

    assert [definition.map_variant_id for definition in definitions] == (
        EXPECTED_WALKING_CANDIDATE_MAP_VARIANT_IDS
    )
    assert all(definition.sheet_name == "Walking" for definition in definitions)
    assert all(definition.png_semantic_role == "semantic_source" for definition in definitions)
    assert all("Without Restrictor Gate/Walking" in definition.png_path for definition in definitions)
    assert all("With Restrictor Gate" not in definition.png_path for definition in definitions)
    assert all(
        definition.color_label_overrides
        == {
            "#000000": "Deadzone",
            "#990000": "Dash",
            "#FF0000": EXPECTED_WALKING_FUSED_LABEL,
            "#FFFFFF": "No Action",
        }
        for definition in definitions
    )
    assert semantic_artifacts.WALKING_NON_EDGE_FUSED_LABEL == (
        EXPECTED_WALKING_FUSED_LABEL
    )
    assert [
        definition.map_variant_id
        for definition in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
        if definition.color_label_overrides.get("#FF0000")
        == EXPECTED_WALKING_FUSED_LABEL
    ] == EXPECTED_WALKING_ALL_CANDIDATE_MAP_VARIANT_IDS


def test_walking_edge_sources_inherit_approved_walking_overrides() -> None:
    from dataset_compiler import semantic_artifacts

    definitions = [
        definition
        for definition in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
        if definition.map_variant_id in EXPECTED_WALKING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    ]

    assert [definition.map_variant_id for definition in definitions] == (
        EXPECTED_WALKING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    )
    assert all(definition.sheet_name == "Walking" for definition in definitions)
    assert all(definition.png_semantic_role == "semantic_source" for definition in definitions)
    assert all("Without Restrictor Gate/Walking" in definition.png_path for definition in definitions)
    assert all("With Restrictor Gate" not in definition.png_path for definition in definitions)
    assert all(definition.context["edge_context"] == "AT_EDGE" for definition in definitions)
    assert all(definition.context["tap_jump"] == "ON" for definition in definitions)
    assert all(definition.context["source_state"] == "Walking" for definition in definitions)
    assert [definition.context["movement_surface"] for definition in definitions] == [
        "GROUND",
        "PLATFORM",
    ]
    assert all(
        definition.color_label_overrides
        == {
            "#000000": "Deadzone",
            "#990000": "Dash",
            "#FF0000": EXPECTED_WALKING_FUSED_LABEL,
            "#FFFFFF": "No Action",
        }
        for definition in definitions
    )


def test_teeter_candidates_are_promoted_with_approved_ids_and_overrides() -> None:
    from dataset_compiler import semantic_artifacts

    definitions = [
        definition
        for definition in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
        if definition.map_variant_id in EXPECTED_TEETER_CANDIDATE_MAP_VARIANT_IDS
    ]

    assert [definition.map_variant_id for definition in definitions] == (
        EXPECTED_TEETER_CANDIDATE_MAP_VARIANT_IDS
    )
    assert semantic_artifacts.TEETER_FUSED_LABEL == EXPECTED_TEETER_FUSED_LABEL
    assert semantic_artifacts.TEETER_COLOR_LABEL_OVERRIDES == {
        "#FF0000": EXPECTED_TEETER_FUSED_LABEL,
        "#FFFFFF": "No Action",
    }
    assert all(definition.sheet_name == "Standing" for definition in definitions)
    assert all(definition.png_semantic_role == "semantic_source" for definition in definitions)
    assert all("Without Restrictor Gate/Standing" in definition.png_path for definition in definitions)
    assert all("With Restrictor Gate" not in definition.png_path for definition in definitions)
    assert all(definition.color_label_overrides == semantic_artifacts.TEETER_COLOR_LABEL_OVERRIDES for definition in definitions)
    assert definitions[0].context == {
        "state_group": "GROUNDED",
        "input_family": "MOVEMENT",
        "source_state": "Standing",
        "tap_jump": "OFF",
        "edge_context": "TEETER",
    }
    assert definitions[1].context == {
        "state_group": "GROUNDED",
        "input_family": "MOVEMENT",
        "source_state": "Standing",
        "tap_jump": "ON",
        "edge_context": "TEETER",
    }
    assert all("movement_surface" not in definition.context for definition in definitions)
    promoted = [
        source
        for source in semantic_artifacts.MOVEMENT_SEMANTIC_SOURCES
        if source["map_variant_id"] in EXPECTED_TEETER_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert promoted == [
        {
            "map_variant_id": "grounded_movements.standing.teeter.tap_jump_off",
            "registry_id": "standing_grounded_movement_teeter_tap_jump_off_left_stick",
            "source_id": "ssbu_left_stick_grounded_movement_standing_teeter_tap_jump_off_v0",
            "requirement_label": "Standing grounded movement outcome memberships — Teeter (Tap Jump Off)",
            "scope": "Grounded Movements / Standing / Teeter (Tap Jump Off) / LEFT_STICK",
            "context": "standing_grounded_movement_teeter_tap_jump_off",
            "source_workbook": "Grounded Movements / Values & Maps.xlsx",
            "source_sheet": "Standing",
            "source_state": "Standing",
            "edge_context": "TEETER",
            "source_variant": "3 - Teeter (Tap Jump Off)",
            "map_variant_label": "Standing / 3 - Teeter (Tap Jump Off)",
            "map_variant_header": "3 - Teeter (Tap Jump Off)",
            "validation_fixture_path": (
                "Grounded Movements / Maps / Without Restrictor Gate / Standing / "
                "3 - Teeter (Tap Jump Off).png"
            ),
        },
        {
            "map_variant_id": "grounded_movements.standing.teeter.tap_jump_on",
            "registry_id": "standing_grounded_movement_teeter_tap_jump_on_left_stick",
            "source_id": "ssbu_left_stick_grounded_movement_standing_teeter_tap_jump_on_v0",
            "requirement_label": "Standing grounded movement outcome memberships — Teeter",
            "scope": "Grounded Movements / Standing / Teeter / LEFT_STICK",
            "context": "standing_grounded_movement_teeter_tap_jump_on",
            "source_workbook": "Grounded Movements / Values & Maps.xlsx",
            "source_sheet": "Standing",
            "source_state": "Standing",
            "edge_context": "TEETER",
            "source_variant": "6 - Teeter",
            "map_variant_label": "Standing / 6 - Teeter",
            "map_variant_header": "6 - Teeter",
            "validation_fixture_path": (
                "Grounded Movements / Maps / Without Restrictor Gate / Standing / "
                "6 - Teeter.png"
            ),
        },
    ]


def test_teeter_promoted_memberships_preserve_fused_label_boundary() -> None:
    semantic_memberships = _read_json(
        COMMITTED_COMPILED_DATASET_DIR / "semantic_memberships.left_stick.json"
    )["semantic_memberships"]
    memberships_by_registry_id = {
        registry_id: [
            membership
            for membership in semantic_memberships
            if membership["registry_id"] == registry_id
        ]
        for registry_id in (
            "standing_grounded_movement_teeter_tap_jump_off_left_stick",
            "standing_grounded_movement_teeter_tap_jump_on_left_stick",
        )
    }

    assert {
        membership["source_outcome_label"]
        for membership in memberships_by_registry_id[
            "standing_grounded_movement_teeter_tap_jump_off_left_stick"
        ]
    } == {
        "Crouch",
        "Dash",
        "Deadzone",
        "No Action",
        EXPECTED_TEETER_FUSED_LABEL,
    }
    assert {
        membership["source_outcome_label"]
        for membership in memberships_by_registry_id[
            "standing_grounded_movement_teeter_tap_jump_on_left_stick"
        ]
    } == {
        "Crouch",
        "Dash",
        "Deadzone",
        "Full Hop",
        "No Action",
        "Short Hop",
        EXPECTED_TEETER_FUSED_LABEL,
    }
    assert {
        membership["source_outcome_label"]
        for membership in [
            *memberships_by_registry_id[
                "standing_grounded_movement_teeter_tap_jump_off_left_stick"
            ],
            *memberships_by_registry_id[
                "standing_grounded_movement_teeter_tap_jump_on_left_stick"
            ],
        ]
    }.isdisjoint({"Walk", "Walk - Teeter", "Turnaround"})


def test_running_edge_candidate_is_promoted_with_at_edge_context() -> None:
    from dataset_compiler import semantic_artifacts

    definitions = [
        definition
        for definition in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
        if definition.map_variant_id in EXPECTED_RUNNING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    ]

    assert [definition.map_variant_id for definition in definitions] == (
        EXPECTED_RUNNING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    )
    definition = definitions[0]
    assert definition.label == "Grounded Movements / Running / General (At The Edge)"
    assert definition.sheet_name == "Running"
    assert definition.png_semantic_role == "semantic_source"
    assert "Without Restrictor Gate/Running" in definition.png_path
    assert "With Restrictor Gate" not in definition.png_path
    assert "At the Edge" in definition.png_path
    assert definition.context == {
        "state_group": "GROUNDED",
        "input_family": "MOVEMENT",
        "tap_jump": "ON",
        "source_state": "Running",
        "edge_context": "AT_EDGE",
    }
    assert "movement_surface" not in definition.context
    assert definition.color_label_overrides == {"#FFFFFF": "No Action"}
    promoted = next(
        promoted
        for promoted in semantic_artifacts.MOVEMENT_SEMANTIC_SOURCES
        if promoted["map_variant_id"] == definition.map_variant_id
    )
    assert promoted == {
        "map_variant_id": "grounded_movements.running.general.at_edge.tap_jump_on",
        "registry_id": "running_grounded_movement_general_at_edge_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_running_general_at_edge_v0",
        "requirement_label": (
            "Running grounded movement outcome memberships — General (At The Edge)"
        ),
        "scope": "Grounded Movements / Running / General (At The Edge) / LEFT_STICK",
        "context": "running_grounded_movement_general_at_edge",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Running",
        "source_state": "Running",
        "edge_context": "AT_EDGE",
        "source_variant": "3 - General (At The Edge)",
        "map_variant_label": "Running / 3 - General (At The Edge)",
        "map_variant_header": "3 - General (At The Edge)",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Running / "
            "3 - General (At the Edge).png"
        ),
    }


def test_dashing_dash_candidates_are_promoted_with_approved_metadata() -> None:
    from dataset_compiler import semantic_artifacts

    definitions = [
        definition
        for definition in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
        if definition.map_variant_id in EXPECTED_DASHING_DASH_CANDIDATE_MAP_VARIANT_IDS
    ]

    assert [definition.map_variant_id for definition in definitions] == (
        EXPECTED_DASHING_DASH_CANDIDATE_MAP_VARIANT_IDS
    )
    assert [definition.label for definition in definitions] == [
        "Grounded Movements / Dashing / Dash / F15 (No Tap Jump)",
        "Grounded Movements / Dashing / Dash / F16 Onward (No Tap Jump)",
        "Grounded Movements / Dashing / Dash / F15",
        "Grounded Movements / Dashing / Dash / F16 Onward",
    ]
    assert all(definition.sheet_name == "Dashing" for definition in definitions)
    assert all(definition.png_semantic_role == "semantic_source" for definition in definitions)
    assert all("Without Restrictor Gate/Dashing/Dash" in definition.png_path for definition in definitions)
    assert all("With Restrictor Gate" not in definition.png_path for definition in definitions)
    assert all("Dash to Run" not in definition.png_path for definition in definitions)
    assert all("At The Edge" not in definition.png_path for definition in definitions)
    assert [
        definition.context
        for definition in definitions
    ] == [
        {
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F15",
            "tap_jump": "OFF",
            "edge_context": "NONE",
        },
        {
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F16_ONWARD",
            "tap_jump": "OFF",
            "edge_context": "NONE",
        },
        {
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F15",
            "tap_jump": "ON",
            "edge_context": "NONE",
        },
        {
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F16_ONWARD",
            "tap_jump": "ON",
            "edge_context": "NONE",
        },
    ]
    assert all("movement_surface" not in definition.context for definition in definitions)
    assert all(
        definition.color_label_overrides
        == {
            "#000000": "Deadzone",
            "#000099": "Full Hop",
            "#FFFFFF": "No Action",
        }
        for definition in definitions
    )
    assert semantic_artifacts.DASHING_DASH_COLOR_LABEL_OVERRIDES == {
        "#000000": "Deadzone",
        "#000099": "Full Hop",
        "#FFFFFF": "No Action",
    }
    promoted = [
        source
        for source in semantic_artifacts.MOVEMENT_SEMANTIC_SOURCES
        if source["map_variant_id"] in EXPECTED_DASHING_DASH_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert promoted == [
        {
            "map_variant_id": "grounded_movements.dashing.dash.f15.tap_jump_off",
            "registry_id": "dashing_grounded_movement_dash_f15_tap_jump_off_left_stick",
            "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f15_tap_jump_off_v0",
            "requirement_label": "Dashing grounded movement outcome memberships — Dash / F15 (No Tap Jump)",
            "scope": "Grounded Movements / Dashing / Dash / F15 (No Tap Jump) / LEFT_STICK",
            "context": "dashing_grounded_movement_dash_f15_tap_jump_off",
            "source_workbook": "Grounded Movements / Values & Maps.xlsx",
            "source_sheet": "Dashing",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F15",
            "tap_jump": "OFF",
            "edge_context": "NONE",
            "source_variant": "1 - F15 (Tap Jump Off)",
            "map_variant_label": "Dashing / Dash / 1 - F15 (Tap Jump Off)",
            "map_variant_header": "1 - F15 (Tap Jump Off)",
            "validation_fixture_path": (
                "Grounded Movements / Maps / Without Restrictor Gate / Dashing / Dash / "
                "1 - F15 (Tap Jump Off).png"
            ),
        },
        {
            "map_variant_id": "grounded_movements.dashing.dash.f16_onward.tap_jump_off",
            "registry_id": "dashing_grounded_movement_dash_f16_onward_tap_jump_off_left_stick",
            "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f16_onward_tap_jump_off_v0",
            "requirement_label": "Dashing grounded movement outcome memberships — Dash / F16 Onward (No Tap Jump)",
            "scope": "Grounded Movements / Dashing / Dash / F16 Onward (No Tap Jump) / LEFT_STICK",
            "context": "dashing_grounded_movement_dash_f16_onward_tap_jump_off",
            "source_workbook": "Grounded Movements / Values & Maps.xlsx",
            "source_sheet": "Dashing",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F16_ONWARD",
            "tap_jump": "OFF",
            "edge_context": "NONE",
            "source_variant": "2 - F16 Onward (No Tap Jump)",
            "map_variant_label": "Dashing / Dash / 2 - F16 Onward (No Tap Jump)",
            "map_variant_header": "2 - F16 Onward (No Tap Jump)",
            "validation_fixture_path": (
                "Grounded Movements / Maps / Without Restrictor Gate / Dashing / Dash / "
                "2 - F16 Onward (No Tap Jump).png"
            ),
        },
        {
            "map_variant_id": "grounded_movements.dashing.dash.f15.tap_jump_on",
            "registry_id": "dashing_grounded_movement_dash_f15_tap_jump_on_left_stick",
            "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f15_tap_jump_on_v0",
            "requirement_label": "Dashing grounded movement outcome memberships — Dash / F15",
            "scope": "Grounded Movements / Dashing / Dash / F15 / LEFT_STICK",
            "context": "dashing_grounded_movement_dash_f15_tap_jump_on",
            "source_workbook": "Grounded Movements / Values & Maps.xlsx",
            "source_sheet": "Dashing",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F15",
            "tap_jump": "ON",
            "edge_context": "NONE",
            "source_variant": "3 - F15",
            "map_variant_label": "Dashing / Dash / 3 - F15",
            "map_variant_header": "3 - F15",
            "validation_fixture_path": (
                "Grounded Movements / Maps / Without Restrictor Gate / Dashing / Dash / "
                "3 - F15.png"
            ),
        },
        {
            "map_variant_id": "grounded_movements.dashing.dash.f16_onward.tap_jump_on",
            "registry_id": "dashing_grounded_movement_dash_f16_onward_tap_jump_on_left_stick",
            "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f16_onward_tap_jump_on_v0",
            "requirement_label": "Dashing grounded movement outcome memberships — Dash / F16 Onward",
            "scope": "Grounded Movements / Dashing / Dash / F16 Onward / LEFT_STICK",
            "context": "dashing_grounded_movement_dash_f16_onward_tap_jump_on",
            "source_workbook": "Grounded Movements / Values & Maps.xlsx",
            "source_sheet": "Dashing",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F16_ONWARD",
            "tap_jump": "ON",
            "edge_context": "NONE",
            "source_variant": "5 - F16 Onward",
            "map_variant_label": "Dashing / Dash / 5 - F16 Onward",
            "map_variant_header": "5 - F16 Onward",
            "validation_fixture_path": (
                "Grounded Movements / Maps / Without Restrictor Gate / Dashing / Dash / "
                "5 - F16 Onward.png"
            ),
        },
    ]
    assert not any(
        definition.map_variant_id.startswith("grounded_movements.dashing.dash_to_run")
        or ".at_edge." in definition.map_variant_id
        or "Run Off First 4F" in definition.label
        for definition in definitions
    )


def test_dashing_edge_candidates_are_promoted_with_approved_sources() -> None:
    from dataset_compiler import semantic_artifacts

    definitions = [
        definition
        for definition in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
        if definition.map_variant_id in EXPECTED_DASHING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    ]

    assert [definition.map_variant_id for definition in definitions] == (
        EXPECTED_DASHING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    )
    assert [definition.label for definition in definitions] == [
        "Grounded Movements / Dashing / Dash / F15 (At The Edge)",
        "Grounded Movements / Dashing / Dash / F16 Onward (At The Edge)",
    ]
    assert all(definition.sheet_name == "Dashing" for definition in definitions)
    assert all(definition.png_semantic_role == "semantic_source" for definition in definitions)
    assert all("Without Restrictor Gate/Dashing/Dash" in definition.png_path for definition in definitions)
    assert all("With Restrictor Gate" not in definition.png_path for definition in definitions)
    assert all("Dash to Run" not in definition.png_path for definition in definitions)
    assert all("At The Edge" in definition.png_path for definition in definitions)
    assert [
        definition.context
        for definition in definitions
    ] == [
        {
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F15",
            "tap_jump": "ON",
            "edge_context": "AT_EDGE",
        },
        {
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F16_ONWARD",
            "tap_jump": "ON",
            "edge_context": "AT_EDGE",
        },
    ]
    assert all("movement_surface" not in definition.context for definition in definitions)
    assert all(
        definition.color_label_overrides
        == {
            "#000000": "Deadzone",
            "#000099": "Full Hop",
            "#FFFFFF": "No Action",
            "#1E1E84": "Buffered Coyote Jump",
            "#5C0066": "Buffered Coyote Jump",
        }
        for definition in definitions
    )
    promoted_sources = [
        source
        for source in semantic_artifacts.MOVEMENT_SEMANTIC_SOURCES
        if source["map_variant_id"] in EXPECTED_DASHING_EDGE_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert promoted_sources == [
        {
            "map_variant_id": "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on",
            "registry_id": "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick",
            "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f15_at_edge_tap_jump_on_v0",
            "requirement_label": (
                "Dashing grounded movement outcome memberships — Dash / F15 (At The Edge)"
            ),
            "scope": (
                "Grounded Movements / Dashing / Dash / F15 (At The Edge) / LEFT_STICK"
            ),
            "context": "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on",
            "source_workbook": "Grounded Movements / Values & Maps.xlsx",
            "source_sheet": "Dashing",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F15",
            "tap_jump": "ON",
            "edge_context": "AT_EDGE",
            "source_variant": "4 - F15 (At The Edge)",
            "map_variant_label": "Dashing / Dash / 4 - F15 (At The Edge)",
            "map_variant_header": "4 - F15 (At The Edge)",
            "validation_fixture_path": (
                "Grounded Movements / Maps / Without Restrictor Gate / Dashing / Dash / "
                "4 - F15 (At The Edge).png"
            ),
        },
        {
            "map_variant_id": "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on",
            "registry_id": (
                "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick"
            ),
            "source_id": (
                "ssbu_left_stick_grounded_movement_dashing_dash_f16_onward_at_edge_tap_jump_on_v0"
            ),
            "requirement_label": (
                "Dashing grounded movement outcome memberships — "
                "Dash / F16 Onward (At The Edge)"
            ),
            "scope": (
                "Grounded Movements / Dashing / Dash / F16 Onward (At The Edge) / LEFT_STICK"
            ),
            "context": "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on",
            "source_workbook": "Grounded Movements / Values & Maps.xlsx",
            "source_sheet": "Dashing",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F16_ONWARD",
            "tap_jump": "ON",
            "edge_context": "AT_EDGE",
            "source_variant": "6 - F16 Onward (At The Edge)",
            "map_variant_label": "Dashing / Dash / 6 - F16 Onward (At The Edge)",
            "map_variant_header": "6 - F16 Onward (At The Edge)",
            "validation_fixture_path": (
                "Grounded Movements / Maps / Without Restrictor Gate / Dashing / Dash / "
                "6 - F16 Onward (At The Edge).png"
            ),
        },
    ]
    assert semantic_artifacts.DASHING_EDGE_COLOR_LABEL_OVERRIDES == {
        "#000000": "Deadzone",
        "#000099": "Full Hop",
        "#FFFFFF": "No Action",
        "#1E1E84": "Buffered Coyote Jump",
        "#5C0066": "Buffered Coyote Jump",
    }
    assert [
        definition.map_variant_id
        for definition in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
        if "#1E1E84" in definition.color_label_overrides
        or "#5C0066" in definition.color_label_overrides
    ] == EXPECTED_DASHING_EDGE_CANDIDATE_MAP_VARIANT_IDS


def test_dash_to_run_candidates_are_promoted_with_approved_metadata() -> None:
    from dataset_compiler import semantic_artifacts

    definitions = [
        definition
        for definition in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
        if definition.map_variant_id in EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS
    ]

    assert [definition.map_variant_id for definition in definitions] == (
        EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS
    )
    assert [definition.label for definition in definitions] == [
        "Grounded Movements / Dashing / Dash to Run / F2 to F6 (No Tap Jump)",
        (
            "Grounded Movements / Dashing / Dash to Run / "
            "F7 to Run Transition-1 (No Tap Jump)"
        ),
        (
            "Grounded Movements / Dashing / Dash to Run / "
            "Run Transition (No Tap Jump)"
        ),
        "Grounded Movements / Dashing / Dash to Run / F2 to F6",
        "Grounded Movements / Dashing / Dash to Run / F2 to F6 (At The Edge)",
        "Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1",
        (
            "Grounded Movements / Dashing / Dash to Run / "
            "F7 to Run Transition-1 (At The Edge)"
        ),
        "Grounded Movements / Dashing / Dash to Run / Run Transition",
        (
            "Grounded Movements / Dashing / Dash to Run / "
            "Run Transition (At The Edge)"
        ),
    ]
    assert all(definition.sheet_name == "Dashing" for definition in definitions)
    assert all(definition.png_semantic_role == "semantic_source" for definition in definitions)
    assert all(
        "Without Restrictor Gate/Dashing/Dash to Run" in definition.png_path
        for definition in definitions
    )
    assert all("With Restrictor Gate" not in definition.png_path for definition in definitions)
    assert all("Run Off First 4F" not in definition.png_path for definition in definitions)
    assert [definition.context for definition in definitions] == [
        {
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "F2_TO_F6",
            "tap_jump": "OFF",
            "edge_context": "NONE",
        },
        {
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "F7_TO_RUN_TRANSITION_1",
            "tap_jump": "OFF",
            "edge_context": "NONE",
        },
        {
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "RUN_TRANSITION",
            "tap_jump": "OFF",
            "edge_context": "NONE",
        },
        {
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "F2_TO_F6",
            "tap_jump": "ON",
            "edge_context": "NONE",
        },
        {
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "F2_TO_F6",
            "tap_jump": "ON",
            "edge_context": "AT_EDGE",
        },
        {
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "F7_TO_RUN_TRANSITION_1",
            "tap_jump": "ON",
            "edge_context": "NONE",
        },
        {
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "F7_TO_RUN_TRANSITION_1",
            "tap_jump": "ON",
            "edge_context": "AT_EDGE",
        },
        {
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "RUN_TRANSITION",
            "tap_jump": "ON",
            "edge_context": "NONE",
        },
        {
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "RUN_TRANSITION",
            "tap_jump": "ON",
            "edge_context": "AT_EDGE",
        },
    ]
    assert all("movement_surface" not in definition.context for definition in definitions)
    promoted_sources = [
        source
        for source in semantic_artifacts.MOVEMENT_SEMANTIC_SOURCES
        if source["map_variant_id"] in EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS
    ]
    assert [source["map_variant_id"] for source in promoted_sources] == (
        EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS
    )
    assert [source["registry_id"] for source in promoted_sources] == [
        "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_off_left_stick",
        "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_off_left_stick",
        "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_off_left_stick",
        "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_on_left_stick",
        "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick",
        "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_on_left_stick",
        (
            "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_at_edge_"
            "tap_jump_on_left_stick"
        ),
        "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_on_left_stick",
        "dashing_grounded_movement_dash_to_run_run_transition_at_edge_tap_jump_on_left_stick",
    ]
    assert [source["source_id"] for source in promoted_sources] == [
        "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f2_to_f6_tap_jump_off_v0",
        (
            "ssbu_left_stick_grounded_movement_dashing_dash_to_run_"
            "f7_to_run_transition_1_tap_jump_off_v0"
        ),
        "ssbu_left_stick_grounded_movement_dashing_dash_to_run_run_transition_tap_jump_off_v0",
        "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f2_to_f6_tap_jump_on_v0",
        (
            "ssbu_left_stick_grounded_movement_dashing_dash_to_run_"
            "f2_to_f6_at_edge_tap_jump_on_v0"
        ),
        (
            "ssbu_left_stick_grounded_movement_dashing_dash_to_run_"
            "f7_to_run_transition_1_tap_jump_on_v0"
        ),
        (
            "ssbu_left_stick_grounded_movement_dashing_dash_to_run_"
            "f7_to_run_transition_1_at_edge_tap_jump_on_v0"
        ),
        "ssbu_left_stick_grounded_movement_dashing_dash_to_run_run_transition_tap_jump_on_v0",
        (
            "ssbu_left_stick_grounded_movement_dashing_dash_to_run_"
            "run_transition_at_edge_tap_jump_on_v0"
        ),
    ]
    assert all(source["source_state"] == "Dashing" for source in promoted_sources)
    assert all(source["dash_context"] == "DASH_TO_RUN" for source in promoted_sources)
    assert all("movement_surface" not in source for source in promoted_sources)
    assert [source["frame_window"] for source in promoted_sources] == [
        "F2_TO_F6",
        "F7_TO_RUN_TRANSITION_1",
        "RUN_TRANSITION",
        "F2_TO_F6",
        "F2_TO_F6",
        "F7_TO_RUN_TRANSITION_1",
        "F7_TO_RUN_TRANSITION_1",
        "RUN_TRANSITION",
        "RUN_TRANSITION",
    ]
    assert [source["tap_jump"] for source in promoted_sources] == [
        "OFF",
        "OFF",
        "OFF",
        "ON",
        "ON",
        "ON",
        "ON",
        "ON",
        "ON",
    ]
    assert [source["edge_context"] for source in promoted_sources] == [
        "NONE",
        "NONE",
        "NONE",
        "NONE",
        "AT_EDGE",
        "NONE",
        "AT_EDGE",
        "NONE",
        "AT_EDGE",
    ]
    assert all(
        definition.color_label_overrides == semantic_artifacts.DASH_TO_RUN_COLOR_LABEL_OVERRIDES
        for definition in definitions[:-1]
    )
    assert definitions[-1].color_label_overrides == {
        "#000000": "Deadzone",
        "#000099": "Full Hop",
        "#FFFFFF": "No Action",
        "#7A0066": "Buffered Coyote Jump",
    }
    assert [
        definition.map_variant_id
        for definition in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
        if "#7A0066" in definition.color_label_overrides
    ] == [
        "grounded_movements.dashing.dash_to_run.run_transition.at_edge.tap_jump_on"
    ]


def test_dashing_dash_promoted_memberships_match_validated_labels() -> None:
    semantic_memberships = _read_json(
        COMMITTED_COMPILED_DATASET_DIR / "semantic_memberships.left_stick.json"
    )["semantic_memberships"]
    memberships_by_registry_id = {
        registry_id: [
            {
                "source_outcome_label": membership["source_outcome_label"],
                "output_id_count": membership["output_id_count"],
            }
            for membership in semantic_memberships
            if membership["registry_id"] == registry_id
        ]
        for registry_id in (
            "dashing_grounded_movement_dash_f15_tap_jump_off_left_stick",
            "dashing_grounded_movement_dash_f16_onward_tap_jump_off_left_stick",
            "dashing_grounded_movement_dash_f15_tap_jump_on_left_stick",
            "dashing_grounded_movement_dash_f16_onward_tap_jump_on_left_stick",
        )
    }

    assert memberships_by_registry_id == {
        "dashing_grounded_movement_dash_f15_tap_jump_off_left_stick": [
            {"source_outcome_label": "Dash", "output_id_count": 588},
            {"source_outcome_label": "Deadzone", "output_id_count": 441},
            {"source_outcome_label": "No Action", "output_id_count": 9212},
        ],
        "dashing_grounded_movement_dash_f16_onward_tap_jump_off_left_stick": [
            {"source_outcome_label": "Dash", "output_id_count": 1176},
            {"source_outcome_label": "Deadzone", "output_id_count": 441},
            {"source_outcome_label": "No Action", "output_id_count": 8624},
        ],
        "dashing_grounded_movement_dash_f15_tap_jump_on_left_stick": [
            {"source_outcome_label": "Dash", "output_id_count": 588},
            {"source_outcome_label": "Deadzone", "output_id_count": 441},
            {"source_outcome_label": "Full Hop", "output_id_count": 1086},
            {"source_outcome_label": "No Action", "output_id_count": 7938},
            {"source_outcome_label": "Short Hop", "output_id_count": 188},
        ],
        "dashing_grounded_movement_dash_f16_onward_tap_jump_on_left_stick": [
            {"source_outcome_label": "Dash", "output_id_count": 1176},
            {"source_outcome_label": "Deadzone", "output_id_count": 441},
            {"source_outcome_label": "Full Hop", "output_id_count": 1086},
            {"source_outcome_label": "No Action", "output_id_count": 7350},
            {"source_outcome_label": "Short Hop", "output_id_count": 188},
        ],
    }


def test_dash_to_run_promoted_memberships_match_validated_labels() -> None:
    semantic_sources = _read_json(
        COMMITTED_COMPILED_DATASET_DIR / "semantic_sources.left_stick.json"
    )["semantic_sources"]
    semantic_memberships = _read_json(
        COMMITTED_COMPILED_DATASET_DIR / "semantic_memberships.left_stick.json"
    )["semantic_memberships"]
    source_by_map_variant_id = {
        source["map_variant_id"]: source
        for source in semantic_sources
        if source["map_variant_id"] in EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS
    }

    assert set(source_by_map_variant_id) == set(EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS)
    assert {
        map_variant_id: [
            {
                "label": membership["source_outcome_label"],
                "output_id_count": membership["output_id_count"],
            }
            for membership in semantic_memberships
            if membership["registry_id"] == source["registry_id"]
        ]
        for map_variant_id, source in source_by_map_variant_id.items()
    } == EXPECTED_DASH_TO_RUN_OUTPUT_LABEL_COUNTS


def test_unknown_semantic_fixture_colors_fail(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    from dataset_compiler import semantic_artifacts

    broken = semantic_artifacts.SEMANTIC_MAP_DEFINITIONS[0]
    monkeypatch.setattr(
        semantic_artifacts,
        "SEMANTIC_MAP_DEFINITIONS",
        (
            semantic_artifacts.SemanticMapDefinition(
                map_variant_id=broken.map_variant_id,
                label=broken.label,
                map_family_id=broken.map_family_id,
                workbook_path=broken.workbook_path,
                sheet_name=broken.sheet_name,
                png_path=broken.png_path,
                context=broken.context,
                color_label_overrides={},
            ),
        ),
    )

    with pytest.raises(ValueError, match="unknown color #FFFFFF"):
        compile_m0_artifacts(_repo_root() / "data" / "source", tmp_path / "unused")


@pytest.mark.parametrize("context", ["neutral", "forward"])
def test_standing_attack_angles_use_the_pressed_side_and_vertical_deadzone(context: str) -> None:
    from dataset_compiler import semantic_artifacts

    definition = next(
        item for item in semantic_artifacts.SEMANTIC_MAP_DEFINITIONS
        if item.map_variant_id == f"grounded_attacks.standing.{context}"
    )
    cases = [
        ("F-Tilt", 55, 23, "F-Tilt"),
        ("Upward F-Tilt", 55, 24, "Upward F-Tilt"),
        ("Upward F-Tilt", 87, -25, "F-Tilt"),
        ("Upward F-Tilt", 87, -27, "Downward F-Tilt"),
        ("Upward F-Tilt", 87, 27, "Upward F-Tilt"),
        ("F-Smash", 118, 32, "F-Smash"),
        ("F-Smash", 118, 34, "Upward S-Smash"),
        ("F-Smash", 118, -34, "Downward S-Smash"),
        ("U-Tilt", 30, 50, "U-Tilt"),
    ]
    for sign in (-1, 1):
        for label, x, y, expected in cases:
            key = "left_stick:00001"
            output = EffectiveOutput(
                output_id=key, input_source="LEFT_STICK", effective_x=sign * x, effective_y=y
            )
            assert semantic_artifacts._refine_outcome_labels_for_definition(
                definition=definition,
                outcomes_by_output_id={key: label},
                effective_output_by_id={key: output},
            ) == {key: expected}


def test_shipped_side_attack_labels_match_unrestricted_standing_maps() -> None:
    from dataset_compiler.png_fixtures import read_png_image

    root = _repo_root() / "data/source/IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps"
    root = root / "Without Restrictor Gate/Standing"
    if not root.is_dir():
        pytest.skip("Requires the original I/O Stick Maps")
    smash = read_png_image(root / "F-Smash Angle.png").pixels
    raw = json.loads((COMMITTED_COMPILED_DATASET_DIR / "raw_to_effective.left_stick.json").read_text())
    lookups = json.loads(
        (COMMITTED_COMPILED_DATASET_DIR / "resolved_outcome_lookups.left_stick.json").read_text()
    )
    for context, image in (("neutral", "5 - Neutral.png"), ("forward", "6 - Forward.png")):
        standing = read_png_image(root / image).pixels
        lookup = next(
            row for row in lookups["resolved_outcome_lookups"]
            if row["map_variant_id"] == f"grounded_attacks.standing.{context}"
        )
        for point in raw["raw_to_effective"]:
            x, y = point["raw_x"], point["raw_y"]
            color = standing[255 - y][x]
            direction = "Upward" if y > 128 else "Downward"
            actual = lookup["outcomes_by_output_id"][point["output_id"]]
            if color == "#CC0000":
                expected = f"{direction} F-Tilt"
            elif color == "#FF0000":
                expected = "F-Tilt"
            elif color == "#990000":
                angle_color = smash[255 - y][x]
                assert angle_color in {"#660000", "#990000"}
                expected = f"{direction} S-Smash" if angle_color == "#660000" else "F-Smash"
            else:
                assert not actual.endswith(("F-Tilt", "S-Smash", "F-Smash"))
                continue
            assert actual == expected, (context, x, y)


def test_semantic_artifact_audit_reports_failed_invariants_for_candidate_drift(
    tmp_path: Path,
) -> None:
    from dataset_compiler import semantic_artifacts

    output_root = tmp_path / DATASET_ID
    compile_m0_artifacts(_repo_root() / "data" / "source", output_root)

    map_variants = _read_json(output_root / "map_variants.left_stick.json")["map_variants"]
    lookups = _read_json(output_root / "resolved_outcome_lookups.left_stick.json")[
        "resolved_outcome_lookups"
    ]
    fixture_results = _read_json(output_root / "semantic_fixture_results.left_stick.json")[
        "semantic_fixture_results"
    ]
    semantic_sources = _read_json(output_root / "semantic_sources.left_stick.json")[
        "semantic_sources"
    ]
    semantic_memberships = _read_json(output_root / "semantic_memberships.left_stick.json")[
        "semantic_memberships"
    ]
    semantic_source_candidates = _read_json(
        output_root / "semantic_source_candidates.left_stick.json"
    )["semantic_source_candidates"]
    effective_outputs_payload = _read_json(output_root / "effective_outputs.left_stick.json")[
        "effective_outputs"
    ]
    effective_outputs = tuple(
        EffectiveOutput(
            output_id=output["output_id"],
            input_source=output["input_source"],
            effective_x=output["effective_x"],
            effective_y=output["effective_y"],
        )
        for output in effective_outputs_payload
    )

    broken_candidates = [*semantic_source_candidates]
    broken_candidates[-1] = {
        **broken_candidates[-1],
        "candidate_id": broken_candidates[0]["candidate_id"],
        "promotion_status": "not_promoted",
        "promoted_source_reference": None,
    }

    audit = semantic_artifacts.build_left_stick_semantic_artifact_audit_report(
        dataset_id=DATASET_ID,
        input_source="LEFT_STICK",
        map_variants=map_variants,
        resolved_outcome_lookups=lookups,
        semantic_fixture_results=fixture_results,
        semantic_sources=semantic_sources,
        semantic_memberships=semantic_memberships,
        semantic_source_candidates=broken_candidates,
        effective_outputs=effective_outputs,
    )
    invariant_status_by_id = {
        check["check_id"]: check["status"] for check in audit["invariant_results"]
    }

    assert (
        invariant_status_by_id["candidate_ids_unique"] == "failed"
    )
    assert (
        invariant_status_by_id[
            "candidate_currently_promoted_reference_count_matches_expected_baseline"
        ]
        == "failed"
    )

    special_map_id = EXPECTED_SPECIAL_MAP_IDS[-1]
    sources_without_rule = [
        {key: value for key, value in source.items() if key != "rule_provenance"}
        if source["map_variant_id"] == special_map_id else source
        for source in semantic_sources
    ]
    invented_fixtures = [*fixture_results, {**fixture_results[0], "map_variant_id": special_map_id}]
    invented_candidates = [
        {**candidate, "fixture_result_summary": semantic_source_candidates[0]["fixture_result_summary"]}
        if candidate["map_variant_id"] == special_map_id else candidate
        for candidate in semantic_source_candidates
    ]
    for sources, fixtures, candidates in (
        (sources_without_rule, fixture_results, semantic_source_candidates),
        (semantic_sources, invented_fixtures, invented_candidates),
    ):
        audit = semantic_artifacts.build_left_stick_semantic_artifact_audit_report(
            dataset_id=DATASET_ID, input_source="LEFT_STICK",
            map_variants=map_variants, resolved_outcome_lookups=lookups,
            semantic_fixture_results=fixtures, semantic_sources=sources,
            semantic_memberships=semantic_memberships, semantic_source_candidates=candidates,
            effective_outputs=effective_outputs,
        )
        assert {check["check_id"]: check["status"] for check in audit["invariant_results"]}[
            "candidate_fixture_summaries_match_fixture_results"
        ] == "failed"


def _assert_frame_one_special_artifacts(
    map_variants: dict, lookups: dict, sources: dict, memberships: dict, effective_outputs: dict
) -> None:
    outcomes = ("Neutral-B", "Weak Side-B", "Strong Side-B", "Up-B", "Down-B")
    output_ids = {
        (entry["effective_x"], entry["effective_y"]): entry["output_id"]
        for entry in effective_outputs["effective_outputs"]
    }
    boundaries = {
        (101, -79): ("Weak Side-B", "Weak Side-B", "Down-B"),
        (101, -80): ("Weak Side-B", "Down-B", "Down-B"),
        (102, -79): ("Strong Side-B", "Strong Side-B", "Down-B"),
        (74, 60): ("Up-B", "Up-B", "Up-B"),
        (-74, 60): ("Up-B", "Up-B", "Up-B"),
    }
    assert output_ids[(101, -79)] == "left_stick:09580"
    variants_by_id = {entry["map_variant_id"]: entry for entry in map_variants["map_variants"]}
    lookups_by_id = {entry["map_variant_id"]: entry for entry in lookups["resolved_outcome_lookups"]}
    sources_by_registry = {entry["registry_id"]: entry for entry in sources["semantic_sources"]}
    for index, (situation, map_id, registry_id) in enumerate(zip(
        EXPECTED_SPECIAL_SITUATIONS, EXPECTED_SPECIAL_MAP_IDS, EXPECTED_SPECIAL_REGISTRY_IDS,
        strict=True,
    )):
        variant = variants_by_id[map_id]
        assert variant["png_paths"] == []
        assert variant["source_authority"] == "OWNER_APPROVED_RULE"
        assert variant["context"]["source_state"] == situation.title()
        assert variant["context"]["special_input_frame"] == 1
        lookup = lookups_by_id[map_id]
        assert not lookup.get("raw_overrides")
        assert set(lookup["outcomes_by_output_id"]) == set(output_ids.values())
        assert {
            coordinates: lookup["outcomes_by_output_id"][output_ids[coordinates]]
            for coordinates in boundaries
        } == {coordinates: labels[index] for coordinates, labels in boundaries.items()}
        source = sources_by_registry[registry_id]
        assert source["source_authority"] == "owner_approved_rule"
        assert source["validation_status"] == "owner_approved_rule_replay"
        assert "raw_override_summary" not in source
        assert source["rule_provenance"]["generated_raw_count"] == 65_536
        assert source["rule_provenance"]["generated_output_id_count"] == 10_241
        assert source["rule_provenance"]["direct_manual_output_id_count"] == 4_913
        assert source["rule_provenance"]["additional_mirrored_output_id_count"] == 4_808
        expected = dict(zip(outcomes, EXPECTED_SPECIAL_OUTCOME_COUNTS[situation], strict=True))
        selections = [
            entry for entry in memberships["semantic_memberships"] if entry["registry_id"] == registry_id
        ]
        assert len(selections) == len(expected)
        assert {entry["source_outcome_label"]: entry["output_id_count"] for entry in selections} == expected
        assert {
            output_id: entry["source_outcome_label"]
            for entry in selections
            for output_id in entry["output_ids"]
        } == lookup["outcomes_by_output_id"]


def _assert_preexisting_semantic_artifact_bytes(output_root: Path) -> None:
    # Non-special baseline, including the standing attack and movement corrections.
    expected = (
        ("map_variants", "map_variant_id", EXPECTED_SPECIAL_MAP_IDS,
         "44950fe110eb60504678ac728fbfd6d8ff16a0dfde45e04729232181b0d61422"),
        ("resolved_outcome_lookups", "map_variant_id", EXPECTED_SPECIAL_MAP_IDS,
         "2acec4fcfe255e9c62e16056be339f69c4611cb290b873b19667ed0a8dd0b3cd"),
        ("semantic_sources", "registry_id", EXPECTED_SPECIAL_REGISTRY_IDS,
         "1d1d8423619034c79e61c405c35ceedc9a06ac70739ca19b040959f00c4d4f82"),
        ("semantic_memberships", "registry_id", EXPECTED_SPECIAL_REGISTRY_IDS,
         "0cc11f0873584a80e5c0164bac3dd789457b88f3e8d5af4160ee49dfe2b0c3b3"),
        ("semantic_source_candidates", "map_variant_id", EXPECTED_SPECIAL_MAP_IDS,
         "737b74f58e8d0ad855e27c0974390d56f1659b7669ddb30e00b1fa1bf56985ba"),
    )
    for name, key, new_ids, digest in expected:
        payload = _read_json(output_root / f"{name}.left_stick.json")
        payload[name] = [entry for entry in payload[name] if entry[key] not in new_ids]
        encoded = json.dumps(payload, indent=2, sort_keys=True, ensure_ascii=True) + "\n"
        assert hashlib.sha256(encoded.encode("utf-8")).hexdigest() == digest, name
    assert hashlib.sha256(
        (output_root / "semantic_fixture_results.left_stick.json").read_bytes()
    ).hexdigest() == "40a21fa2a74b2371ac4f2e97d79dfe0150a25fb1364ca0a85ea7fff8f77c87ca"


def _read_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def _repo_root() -> Path:
    return REPO_ROOT


def _assert_semantic_source_membership_invariants(
    *,
    map_variants: dict,
    semantic_sources: dict,
    semantic_memberships: dict,
    effective_outputs: dict,
    expected_registry_ids: list[str],
    expected_source_ids: list[str],
    expected_membership_count: int,
    expected_output_id_count_by_registry_id: dict[str, int],
    expected_validation_counts_by_registry_id: dict[str, dict],
    expected_source_kind_by_registry_id: dict[str, str],
) -> None:
    assert [source["registry_id"] for source in semantic_sources["semantic_sources"]] == (
        expected_registry_ids
    )
    assert [source["source_id"] for source in semantic_sources["semantic_sources"]] == (
        expected_source_ids
    )
    assert len(semantic_memberships["semantic_memberships"]) == expected_membership_count
    assert semantic_memberships["artifact_version"] == "m0.semantic_memberships.v1"

    known_map_variant_ids = {
        variant["map_variant_id"] for variant in map_variants["map_variants"]
    }
    known_output_ids = {
        output["output_id"] for output in effective_outputs["effective_outputs"]
    }
    source_by_registry_id = {
        source["registry_id"]: source for source in semantic_sources["semantic_sources"]
    }

    assert len(source_by_registry_id) == len(semantic_sources["semantic_sources"])

    for source in semantic_sources["semantic_sources"]:
        assert source["input_source"] == "LEFT_STICK"
        assert source["map_variant_id"] in known_map_variant_ids
        assert source["source_kind"] == expected_source_kind_by_registry_id[
            source["registry_id"]
        ]
        assert (
            source["validation_counts"]
            == expected_validation_counts_by_registry_id[source["registry_id"]]
        )

    for membership in semantic_memberships["semantic_memberships"]:
        assert membership["input_source"] == "LEFT_STICK"
        assert membership["membership_kind"] == "output_id_set"
        assert membership["registry_id"] in source_by_registry_id
        assert membership["source_id"] == source_by_registry_id[membership["registry_id"]][
            "source_id"
        ]
        assert membership["output_id_count"] == len(membership["output_ids"])
        assert len(membership["output_ids"]) == len(set(membership["output_ids"]))
        assert (
            membership["validation_counts"]
            == expected_validation_counts_by_registry_id[membership["registry_id"]]
        )
        expected_checksum = hashlib.sha256(
            "\n".join(membership["output_ids"]).encode("utf-8")
        ).hexdigest()
        assert membership["output_ids_sha256"] == expected_checksum
        assert all(output_id in known_output_ids for output_id in membership["output_ids"])

    no_smash_membership = next(
        membership
        for membership in semantic_memberships["semantic_memberships"]
        if membership["membership_id"] == EXPECTED_NO_SMASH_MEMBERSHIP_ID
    )
    assert no_smash_membership["output_id_count"] == expected_output_id_count_by_registry_id[
        EXPECTED_NO_SMASH_REGISTRY_ID
    ]

    resolved_outcome_memberships = [
        membership
        for membership in semantic_memberships["semantic_memberships"]
        if membership["registry_id"]
        in EXPECTED_RESOLVED_OUTCOME_MEMBERSHIP_REGISTRY_IDS
    ]
    assert len(resolved_outcome_memberships) == expected_membership_count - 1
    assert all(
        isinstance(membership.get("source_outcome_label"), str)
        and len(membership["source_outcome_label"]) > 0
        for membership in resolved_outcome_memberships
    )


def _assert_semantic_source_candidate_invariants(
    *,
    map_variants: dict,
    resolved_outcome_lookups: dict,
    semantic_fixture_results: dict,
    semantic_sources: dict,
    semantic_memberships: dict,
    semantic_source_candidates: dict,
    expected_promoted_map_variant_ids: set[str],
    expected_not_promoted_map_variant_ids: set[str],
) -> None:
    candidates = semantic_source_candidates["semantic_source_candidates"]
    map_variants_list = map_variants["map_variants"]
    lookups = resolved_outcome_lookups["resolved_outcome_lookups"]
    fixtures = semantic_fixture_results["semantic_fixture_results"]

    assert semantic_source_candidates["artifact_version"] == (
        "m0.semantic_source_candidates.v1"
    )
    assert len(candidates) == len(map_variants_list)

    map_variant_by_id = {
        map_variant["map_variant_id"]: map_variant for map_variant in map_variants_list
    }
    lookup_ids = {lookup["map_variant_id"] for lookup in lookups}
    fixture_by_map_variant_id = {
        fixture["map_variant_id"]: fixture for fixture in fixtures
    }
    promoted_source_by_map_variant_id = {
        source["map_variant_id"]: source for source in semantic_sources["semantic_sources"]
    }
    promoted_membership_by_source_id = {
        membership["source_id"]: membership
        for membership in semantic_memberships["semantic_memberships"]
    }

    promoted_reference_count = 0
    seen_candidate_ids = set()
    for candidate in candidates:
        assert candidate["candidate_id"] not in seen_candidate_ids
        seen_candidate_ids.add(candidate["candidate_id"])
        assert candidate["candidate_status"] == "unreviewed"
        assert candidate["map_variant_id"] in map_variant_by_id
        assert candidate["input_source"] == "LEFT_STICK"
        assert candidate["resolved_lookup_available"] == (
            candidate["map_variant_id"] in lookup_ids
        )
        assert len(candidate["notes"]) > 0

        map_variant = map_variant_by_id[candidate["map_variant_id"]]
        assert candidate["map_family_id"] == map_variant["map_family_id"]
        assert candidate["map_variant_label"] == map_variant["label"]
        assert candidate["source_authority_observed"] == map_variant["source_authority"]
        assert candidate.get("png_role") == map_variant.get("png_role")
        assert candidate.get("semantic_lookup_policy") == map_variant.get(
            "semantic_lookup_policy"
        )

        if candidate["map_variant_id"] in EXPECTED_SPECIAL_MAP_IDS:
            assert candidate["map_variant_id"] not in fixture_by_map_variant_id
            assert "fixture_result_summary" not in candidate
        else:
            fixture = fixture_by_map_variant_id[candidate["map_variant_id"]]
            fixture_summary = candidate.get("fixture_result_summary")
            assert fixture_summary is not None
            assert fixture_summary["compared_pixels"] == fixture["compared_pixels"]
            assert fixture_summary["mismatched_pixels"] == fixture["mismatched_pixels"]
            assert fixture_summary["deterministic_by_output_id"] == fixture[
                "deterministic_by_output_id"
            ]
            assert fixture_summary["raw_override_count"] == fixture["raw_override_count"]
            assert fixture_summary["semantic_extraction_allowed"] == fixture[
                "semantic_extraction_allowed"
            ]
            assert fixture_summary["strategy"] == fixture["strategy"]

        if candidate["map_variant_id"] in expected_not_promoted_map_variant_ids:
            assert candidate["promotion_status"] == "not_promoted"
            assert candidate["candidate_status"] == "unreviewed"
            assert "promoted_source_reference" not in candidate
            assert candidate["resolved_lookup_available"]
            assert candidate["context"]["input_family"] == "MOVEMENT"
            assert candidate["png_role"] == "semantic_source"
            assert candidate["semantic_lookup_policy"] == "allowed"
            if (
                candidate["map_variant_id"]
                == EXPECTED_AERIAL_RUN_OFF_FIRST_4F_CANDIDATE_MAP_VARIANT_ID
            ):
                assert candidate["candidate_id"] == (
                    "candidate.aerial_movements.airborne.run_off_first_4f.v1"
                )
                assert candidate["map_family_id"] == "aerial_movements"
                assert candidate["context"] == {
                    "state_group": "AIRBORNE",
                    "input_family": "MOVEMENT",
                    "source_state": "Airborne",
                    "air_context": "RUN_OFF_FIRST_4F",
                }
                assert candidate["map_variant_label"] == "Airborne / 3 - Run Off First 4F"
                assert candidate["fixture_result_summary"] == {
                    "compared_pixels": 65_536,
                    "deterministic_by_output_id": True,
                    "mismatched_pixels": 0,
                    "raw_override_count": 1,
                    "semantic_extraction_allowed": True,
                    "strategy": "FIXTURE_EXTRACTED",
                }
            elif candidate["map_variant_id"] in EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS:
                assert candidate["map_family_id"] == "grounded_movements"
                assert candidate["context"]["state_group"] == "GROUNDED"
                assert candidate["context"]["source_state"] == "Dashing"
                assert candidate["context"]["dash_context"] == "DASH_TO_RUN"
                assert "movement_surface" not in candidate["context"]
                assert candidate["fixture_result_summary"] == {
                    "compared_pixels": 65_536,
                    "deterministic_by_output_id": True,
                    "mismatched_pixels": 0,
                    "raw_override_count": 1,
                    "semantic_extraction_allowed": True,
                    "strategy": "FIXTURE_EXTRACTED",
                }
                if ".f2_to_f6." in candidate["map_variant_id"]:
                    assert candidate["context"]["frame_window"] == "F2_TO_F6"
                elif ".f7_to_run_transition_1." in candidate["map_variant_id"]:
                    assert candidate["context"]["frame_window"] == "F7_TO_RUN_TRANSITION_1"
                else:
                    assert candidate["context"]["frame_window"] == "RUN_TRANSITION"
                if ".at_edge." in candidate["map_variant_id"]:
                    assert candidate["context"]["edge_context"] == "AT_EDGE"
                else:
                    assert candidate["context"]["edge_context"] == "NONE"
                if candidate["map_variant_id"].endswith("tap_jump_off"):
                    assert candidate["context"]["tap_jump"] == "OFF"
                else:
                    assert candidate["context"]["tap_jump"] == "ON"
            elif candidate["map_variant_id"] in EXPECTED_DASHING_EDGE_CANDIDATE_MAP_VARIANT_IDS:
                assert candidate["map_family_id"] == "grounded_movements"
                assert candidate["context"]["state_group"] == "GROUNDED"
                assert candidate["context"]["source_state"] == "Dashing"
                assert candidate["context"]["dash_context"] == "DASH"
                assert candidate["context"]["edge_context"] == "AT_EDGE"
                assert candidate["context"]["tap_jump"] == "ON"
                assert "movement_surface" not in candidate["context"]
                if ".f15." in candidate["map_variant_id"]:
                    assert candidate["context"]["frame_window"] == "F15"
                else:
                    assert candidate["context"]["frame_window"] == "F16_ONWARD"
            elif candidate["map_variant_id"] in EXPECTED_DASHING_DASH_CANDIDATE_MAP_VARIANT_IDS:
                assert candidate["map_family_id"] == "grounded_movements"
                assert candidate["context"]["state_group"] == "GROUNDED"
                assert candidate["context"]["source_state"] == "Dashing"
                assert candidate["context"]["dash_context"] == "DASH"
                assert candidate["context"]["edge_context"] == "NONE"
                assert "movement_surface" not in candidate["context"]
                if ".f15." in candidate["map_variant_id"]:
                    assert candidate["context"]["frame_window"] == "F15"
                else:
                    assert candidate["context"]["frame_window"] == "F16_ONWARD"
                if candidate["map_variant_id"].endswith("tap_jump_off"):
                    assert candidate["context"]["tap_jump"] == "OFF"
                else:
                    assert candidate["context"]["tap_jump"] == "ON"
            elif candidate["map_variant_id"] in EXPECTED_TEETER_CANDIDATE_MAP_VARIANT_IDS:
                assert candidate["map_family_id"] == "grounded_movements"
                assert candidate["context"]["state_group"] == "GROUNDED"
                assert candidate["context"]["source_state"] == "Standing"
                assert candidate["context"]["edge_context"] == "TEETER"
                if candidate["map_variant_id"].endswith("tap_jump_off"):
                    assert candidate["context"]["tap_jump"] == "OFF"
                else:
                    assert candidate["context"]["tap_jump"] == "ON"
                assert "movement_surface" not in candidate["context"]
            elif candidate["map_variant_id"] in EXPECTED_RUNNING_EDGE_CANDIDATE_MAP_VARIANT_IDS:
                assert candidate["map_family_id"] == "grounded_movements"
                assert candidate["context"]["state_group"] == "GROUNDED"
                assert candidate["context"]["tap_jump"] == "ON"
                assert candidate["context"]["edge_context"] == "AT_EDGE"
                assert candidate["context"]["source_state"] == "Running"
                assert "movement_surface" not in candidate["context"]
            elif candidate["map_variant_id"].endswith(".ground.at_edge.tap_jump_on"):
                assert candidate["map_family_id"] == "grounded_movements"
                assert candidate["context"]["state_group"] == "GROUNDED"
                assert candidate["context"]["tap_jump"] == "ON"
                assert candidate["context"]["edge_context"] == "AT_EDGE"
                assert candidate["context"]["source_state"] == "Walking"
                assert candidate["context"]["movement_surface"] == "GROUND"
            else:
                assert candidate["map_family_id"] == "grounded_movements"
                assert candidate["context"]["state_group"] == "GROUNDED"
                assert candidate["context"]["tap_jump"] == "ON"
                assert candidate["context"]["edge_context"] == "AT_EDGE"
                assert candidate["context"]["source_state"] == "Walking"
                assert candidate["context"]["movement_surface"] == "PLATFORM"

        if candidate["promotion_status"] == "not_promoted":
            assert "promoted_source_reference" not in candidate
            continue

        assert candidate["promotion_status"] == "currently_promoted_reference"
        promoted_reference_count += 1
        assert candidate["map_variant_id"] in expected_promoted_map_variant_ids
        source = promoted_source_by_map_variant_id[candidate["map_variant_id"]]
        promoted_reference = candidate["promoted_source_reference"]
        assert promoted_reference["source_id"] == source["source_id"]
        assert promoted_reference["registry_id"] == source["registry_id"]
        if candidate["map_variant_id"] == "grounded_attacks.standing.neutral":
            membership = promoted_membership_by_source_id[source["source_id"]]
            assert promoted_reference["membership_id"] == membership["membership_id"]
        else:
            assert "membership_id" not in promoted_reference

    assert promoted_reference_count == EXPECTED_PROMOTED_CANDIDATE_COUNT
    promoted_candidate_ids = {
        candidate["map_variant_id"]
        for candidate in candidates
        if candidate["promotion_status"] == "currently_promoted_reference"
    }
    assert promoted_candidate_ids == expected_promoted_map_variant_ids

    unpromoted_candidate_ids = {
        candidate["map_variant_id"]
        for candidate in candidates
        if candidate["promotion_status"] == "not_promoted"
    }
    assert unpromoted_candidate_ids == expected_not_promoted_map_variant_ids
    expected_teeter_promoted_references = {
        "grounded_movements.standing.teeter.tap_jump_off": {
            "registry_id": "standing_grounded_movement_teeter_tap_jump_off_left_stick",
            "source_id": "ssbu_left_stick_grounded_movement_standing_teeter_tap_jump_off_v0",
        },
        "grounded_movements.standing.teeter.tap_jump_on": {
            "registry_id": "standing_grounded_movement_teeter_tap_jump_on_left_stick",
            "source_id": "ssbu_left_stick_grounded_movement_standing_teeter_tap_jump_on_v0",
        },
    }
    expected_walking_promoted_references = {
        "grounded_movements.walking.ground.tap_jump_off": {
            "registry_id": "walking_grounded_movement_ground_tap_jump_off_left_stick",
            "source_id": "ssbu_left_stick_grounded_movement_walking_ground_tap_jump_off_v0",
        },
        "grounded_movements.walking.platform.tap_jump_off": {
            "registry_id": "walking_grounded_movement_platform_tap_jump_off_left_stick",
            "source_id": "ssbu_left_stick_grounded_movement_walking_platform_tap_jump_off_v0",
        },
        "grounded_movements.walking.ground.tap_jump_on": {
            "registry_id": "walking_grounded_movement_ground_tap_jump_on_left_stick",
            "source_id": "ssbu_left_stick_grounded_movement_walking_ground_tap_jump_on_v0",
        },
        "grounded_movements.walking.ground.at_edge.tap_jump_on": {
            "registry_id": "walking_grounded_movement_ground_at_edge_left_stick",
            "source_id": "ssbu_left_stick_grounded_movement_walking_ground_at_edge_v0",
        },
        "grounded_movements.walking.platform.tap_jump_on": {
            "registry_id": "walking_grounded_movement_platform_tap_jump_on_left_stick",
            "source_id": "ssbu_left_stick_grounded_movement_walking_platform_tap_jump_on_v0",
        },
        "grounded_movements.walking.platform.at_edge.tap_jump_on": {
            "registry_id": "walking_grounded_movement_platform_at_edge_left_stick",
            "source_id": "ssbu_left_stick_grounded_movement_walking_platform_at_edge_v0",
        },
    }
    expected_dash_to_run_promoted_references = {
        "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_off": {
            "registry_id": "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_off_left_stick",
            "source_id": (
                "ssbu_left_stick_grounded_movement_dashing_dash_to_run_"
                "f2_to_f6_tap_jump_off_v0"
            ),
        },
        "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_off": {
            "registry_id": (
                "dashing_grounded_movement_dash_to_run_"
                "f7_to_run_transition_1_tap_jump_off_left_stick"
            ),
            "source_id": (
                "ssbu_left_stick_grounded_movement_dashing_dash_to_run_"
                "f7_to_run_transition_1_tap_jump_off_v0"
            ),
        },
        "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_off": {
            "registry_id": (
                "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_off_left_stick"
            ),
            "source_id": (
                "ssbu_left_stick_grounded_movement_dashing_dash_to_run_"
                "run_transition_tap_jump_off_v0"
            ),
        },
        "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_on": {
            "registry_id": "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_on_left_stick",
            "source_id": (
                "ssbu_left_stick_grounded_movement_dashing_dash_to_run_"
                "f2_to_f6_tap_jump_on_v0"
            ),
        },
        "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on": {
            "registry_id": (
                "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick"
            ),
            "source_id": (
                "ssbu_left_stick_grounded_movement_dashing_dash_to_run_"
                "f2_to_f6_at_edge_tap_jump_on_v0"
            ),
        },
        "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_on": {
            "registry_id": (
                "dashing_grounded_movement_dash_to_run_"
                "f7_to_run_transition_1_tap_jump_on_left_stick"
            ),
            "source_id": (
                "ssbu_left_stick_grounded_movement_dashing_dash_to_run_"
                "f7_to_run_transition_1_tap_jump_on_v0"
            ),
        },
        "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.at_edge.tap_jump_on": {
            "registry_id": (
                "dashing_grounded_movement_dash_to_run_"
                "f7_to_run_transition_1_at_edge_tap_jump_on_left_stick"
            ),
            "source_id": (
                "ssbu_left_stick_grounded_movement_dashing_dash_to_run_"
                "f7_to_run_transition_1_at_edge_tap_jump_on_v0"
            ),
        },
        "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_on": {
            "registry_id": (
                "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_on_left_stick"
            ),
            "source_id": (
                "ssbu_left_stick_grounded_movement_dashing_dash_to_run_"
                "run_transition_tap_jump_on_v0"
            ),
        },
        "grounded_movements.dashing.dash_to_run.run_transition.at_edge.tap_jump_on": {
            "registry_id": (
                "dashing_grounded_movement_dash_to_run_"
                "run_transition_at_edge_tap_jump_on_left_stick"
            ),
            "source_id": (
                "ssbu_left_stick_grounded_movement_dashing_dash_to_run_"
                "run_transition_at_edge_tap_jump_on_v0"
            ),
        },
    }
    for candidate in candidates:
        if candidate["map_variant_id"] in EXPECTED_TEETER_CANDIDATE_MAP_VARIANT_IDS:
            assert candidate["promotion_status"] == "currently_promoted_reference"
            assert candidate["candidate_status"] == "unreviewed"
            assert candidate["promoted_source_reference"] == expected_teeter_promoted_references[
                candidate["map_variant_id"]
            ]
            assert candidate["resolved_lookup_available"]
            assert candidate["map_family_id"] == "grounded_movements"
            assert candidate["context"]["state_group"] == "GROUNDED"
            assert candidate["context"]["input_family"] == "MOVEMENT"
            assert candidate["context"]["source_state"] == "Standing"
            assert candidate["context"]["edge_context"] == "TEETER"
            assert candidate["png_role"] == "semantic_source"
            assert candidate["semantic_lookup_policy"] == "allowed"
            assert "movement_surface" not in candidate["context"]
            if candidate["map_variant_id"].endswith("tap_jump_off"):
                assert candidate["context"]["tap_jump"] == "OFF"
            else:
                assert candidate["context"]["tap_jump"] == "ON"
        if candidate["map_variant_id"] in EXPECTED_WALKING_CANDIDATE_MAP_VARIANT_IDS:
            assert candidate["promotion_status"] == "currently_promoted_reference"
            assert candidate["candidate_status"] == "unreviewed"
            assert candidate["promoted_source_reference"] == expected_walking_promoted_references[
                candidate["map_variant_id"]
            ]
            assert candidate["resolved_lookup_available"]
            assert candidate["map_family_id"] == "grounded_movements"
            assert candidate["context"]["state_group"] == "GROUNDED"
            assert candidate["context"]["input_family"] == "MOVEMENT"
            assert candidate["context"]["source_state"] == "Walking"
            assert candidate["png_role"] == "semantic_source"
            assert candidate["semantic_lookup_policy"] == "allowed"
            if candidate["map_variant_id"].endswith(".ground.tap_jump_off"):
                assert candidate["context"]["movement_surface"] == "GROUND"
                assert candidate["context"]["tap_jump"] == "OFF"
            elif candidate["map_variant_id"].endswith(".platform.tap_jump_off"):
                assert candidate["context"]["movement_surface"] == "PLATFORM"
                assert candidate["context"]["tap_jump"] == "OFF"
            elif candidate["map_variant_id"].endswith(".ground.tap_jump_on"):
                assert candidate["context"]["movement_surface"] == "GROUND"
                assert candidate["context"]["tap_jump"] == "ON"
            else:
                assert candidate["context"]["movement_surface"] == "PLATFORM"
                assert candidate["context"]["tap_jump"] == "ON"
        if candidate["map_variant_id"] in EXPECTED_WALKING_EDGE_CANDIDATE_MAP_VARIANT_IDS:
            assert candidate["promotion_status"] == "currently_promoted_reference"
            assert candidate["candidate_status"] == "unreviewed"
            assert candidate["promoted_source_reference"] == expected_walking_promoted_references[
                candidate["map_variant_id"]
            ]
            assert candidate["resolved_lookup_available"]
            assert candidate["map_family_id"] == "grounded_movements"
            assert candidate["context"]["state_group"] == "GROUNDED"
            assert candidate["context"]["input_family"] == "MOVEMENT"
            assert candidate["context"]["source_state"] == "Walking"
            assert candidate["context"]["tap_jump"] == "ON"
            assert candidate["context"]["edge_context"] == "AT_EDGE"
            assert candidate["png_role"] == "semantic_source"
            assert candidate["semantic_lookup_policy"] == "allowed"
            if candidate["map_variant_id"].endswith(".ground.at_edge.tap_jump_on"):
                assert candidate["context"]["movement_surface"] == "GROUND"
            else:
                assert candidate["context"]["movement_surface"] == "PLATFORM"
        if candidate["map_variant_id"] in EXPECTED_RUNNING_CANDIDATE_MAP_VARIANT_IDS:
            assert candidate["promotion_status"] == "currently_promoted_reference"
            assert candidate["candidate_status"] == "unreviewed"
            assert "promoted_source_reference" in candidate
            assert candidate["resolved_lookup_available"]
            assert candidate["map_family_id"] == "grounded_movements"
            assert candidate["context"]["state_group"] == "GROUNDED"
            assert candidate["context"]["source_state"] == "Running"
            assert candidate["png_role"] == "semantic_source"
            assert candidate["semantic_lookup_policy"] == "allowed"
            if candidate["map_variant_id"].endswith("tap_jump_off"):
                assert candidate["promoted_source_reference"] == {
                    "registry_id": "running_grounded_movement_general_tap_jump_off_left_stick",
                    "source_id": "ssbu_left_stick_grounded_movement_running_general_tap_jump_off_v0",
                }
            else:
                assert candidate["promoted_source_reference"] == {
                    "registry_id": "running_grounded_movement_general_tap_jump_on_left_stick",
                    "source_id": "ssbu_left_stick_grounded_movement_running_general_tap_jump_on_v0",
                }
        if candidate["map_variant_id"] in EXPECTED_RUNNING_EDGE_CANDIDATE_MAP_VARIANT_IDS:
            assert candidate["promotion_status"] == "currently_promoted_reference"
            assert candidate["candidate_status"] == "unreviewed"
            assert candidate["promoted_source_reference"] == {
                "registry_id": "running_grounded_movement_general_at_edge_left_stick",
                "source_id": "ssbu_left_stick_grounded_movement_running_general_at_edge_v0",
            }
            assert candidate["resolved_lookup_available"]
            assert candidate["map_family_id"] == "grounded_movements"
            assert candidate["context"] == {
                "edge_context": "AT_EDGE",
                "input_family": "MOVEMENT",
                "source_state": "Running",
                "state_group": "GROUNDED",
                "tap_jump": "ON",
            }
            assert candidate["png_role"] == "semantic_source"
            assert candidate["semantic_lookup_policy"] == "allowed"
        if candidate["map_variant_id"] in EXPECTED_DASHING_DASH_CANDIDATE_MAP_VARIANT_IDS:
            assert candidate["promotion_status"] == "currently_promoted_reference"
            assert candidate["candidate_status"] == "unreviewed"
            assert "promoted_source_reference" in candidate
            assert candidate["resolved_lookup_available"]
            assert candidate["map_family_id"] == "grounded_movements"
            assert candidate["context"]["state_group"] == "GROUNDED"
            assert candidate["context"]["input_family"] == "MOVEMENT"
            assert candidate["context"]["source_state"] == "Dashing"
            assert candidate["context"]["dash_context"] == "DASH"
            assert candidate["context"]["edge_context"] == "NONE"
            assert "movement_surface" not in candidate["context"]
            assert candidate["png_role"] == "semantic_source"
            assert candidate["semantic_lookup_policy"] == "allowed"
            assert candidate["fixture_result_summary"] == {
                "compared_pixels": 65_536,
                "deterministic_by_output_id": True,
                "mismatched_pixels": 0,
                "raw_override_count": 1,
                "semantic_extraction_allowed": True,
                "strategy": "FIXTURE_EXTRACTED",
            }
            if ".f15." in candidate["map_variant_id"]:
                assert candidate["context"]["frame_window"] == "F15"
            else:
                assert candidate["context"]["frame_window"] == "F16_ONWARD"
            if candidate["map_variant_id"].endswith("tap_jump_off"):
                assert candidate["context"]["tap_jump"] == "OFF"
            else:
                assert candidate["context"]["tap_jump"] == "ON"
            assert candidate["promoted_source_reference"] == {
                "grounded_movements.dashing.dash.f15.tap_jump_off": {
                    "registry_id": "dashing_grounded_movement_dash_f15_tap_jump_off_left_stick",
                    "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f15_tap_jump_off_v0",
                },
                "grounded_movements.dashing.dash.f16_onward.tap_jump_off": {
                    "registry_id": "dashing_grounded_movement_dash_f16_onward_tap_jump_off_left_stick",
                    "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f16_onward_tap_jump_off_v0",
                },
                "grounded_movements.dashing.dash.f15.tap_jump_on": {
                    "registry_id": "dashing_grounded_movement_dash_f15_tap_jump_on_left_stick",
                    "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f15_tap_jump_on_v0",
                },
                "grounded_movements.dashing.dash.f16_onward.tap_jump_on": {
                    "registry_id": "dashing_grounded_movement_dash_f16_onward_tap_jump_on_left_stick",
                    "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f16_onward_tap_jump_on_v0",
                },
            }[candidate["map_variant_id"]]
        if candidate["map_variant_id"] in EXPECTED_DASHING_EDGE_CANDIDATE_MAP_VARIANT_IDS:
            assert candidate["promotion_status"] == "currently_promoted_reference"
            assert candidate["candidate_status"] == "unreviewed"
            assert candidate["resolved_lookup_available"]
            assert candidate["map_family_id"] == "grounded_movements"
            assert candidate["context"]["state_group"] == "GROUNDED"
            assert candidate["context"]["input_family"] == "MOVEMENT"
            assert candidate["context"]["source_state"] == "Dashing"
            assert candidate["context"]["dash_context"] == "DASH"
            assert candidate["context"]["edge_context"] == "AT_EDGE"
            assert candidate["context"]["tap_jump"] == "ON"
            assert "movement_surface" not in candidate["context"]
            assert candidate["png_role"] == "semantic_source"
            assert candidate["semantic_lookup_policy"] == "allowed"
            assert candidate["fixture_result_summary"] == {
                "compared_pixels": 65_536,
                "deterministic_by_output_id": True,
                "mismatched_pixels": 0,
                "raw_override_count": 1,
                "semantic_extraction_allowed": True,
                "strategy": "FIXTURE_EXTRACTED",
            }
            if ".f15." in candidate["map_variant_id"]:
                assert candidate["context"]["frame_window"] == "F15"
            else:
                assert candidate["context"]["frame_window"] == "F16_ONWARD"
            assert candidate["promoted_source_reference"] == {
                "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on": {
                    "registry_id": (
                        "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick"
                    ),
                    "source_id": (
                        "ssbu_left_stick_grounded_movement_dashing_dash_f15_at_edge_tap_jump_on_v0"
                    ),
                },
                "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on": {
                    "registry_id": (
                        "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick"
                    ),
                    "source_id": (
                        "ssbu_left_stick_grounded_movement_dashing_dash_f16_onward_at_edge_tap_jump_on_v0"
                    ),
                },
            }[candidate["map_variant_id"]]
        if candidate["map_variant_id"] in EXPECTED_DASH_TO_RUN_CANDIDATE_MAP_VARIANT_IDS:
            assert candidate["promotion_status"] == "currently_promoted_reference"
            assert candidate["candidate_status"] == "unreviewed"
            assert candidate["promoted_source_reference"] == (
                expected_dash_to_run_promoted_references[candidate["map_variant_id"]]
            )
            assert candidate["resolved_lookup_available"]
            assert candidate["map_family_id"] == "grounded_movements"
            assert candidate["context"]["state_group"] == "GROUNDED"
            assert candidate["context"]["input_family"] == "MOVEMENT"
            assert candidate["context"]["source_state"] == "Dashing"
            assert candidate["context"]["dash_context"] == "DASH_TO_RUN"
            assert "movement_surface" not in candidate["context"]
            assert candidate["png_role"] == "semantic_source"
            assert candidate["semantic_lookup_policy"] == "allowed"
            assert candidate["fixture_result_summary"] == {
                "compared_pixels": 65_536,
                "deterministic_by_output_id": True,
                "mismatched_pixels": 0,
                "raw_override_count": 1,
                "semantic_extraction_allowed": True,
                "strategy": "FIXTURE_EXTRACTED",
            }
            if ".f2_to_f6." in candidate["map_variant_id"]:
                assert candidate["context"]["frame_window"] == "F2_TO_F6"
            elif ".f7_to_run_transition_1." in candidate["map_variant_id"]:
                assert candidate["context"]["frame_window"] == "F7_TO_RUN_TRANSITION_1"
            else:
                assert candidate["context"]["frame_window"] == "RUN_TRANSITION"
            if ".at_edge." in candidate["map_variant_id"]:
                assert candidate["context"]["edge_context"] == "AT_EDGE"
            else:
                assert candidate["context"]["edge_context"] == "NONE"
            if candidate["map_variant_id"].endswith("tap_jump_off"):
                assert candidate["context"]["tap_jump"] == "OFF"
            else:
                assert candidate["context"]["tap_jump"] == "ON"
        if candidate["map_variant_id"] in EXPECTED_CROUCHING_CANDIDATE_MAP_VARIANT_IDS:
            assert candidate["promotion_status"] == "currently_promoted_reference"
            assert candidate["candidate_status"] == "unreviewed"
            assert "promoted_source_reference" in candidate
            assert candidate["resolved_lookup_available"]
            assert candidate["png_role"] == "semantic_source"
            assert candidate["semantic_lookup_policy"] == "allowed"
        if candidate["map_variant_id"] in EXPECTED_PROMOTED_AERIAL_CANDIDATE_MAP_VARIANT_IDS:
            assert candidate["promotion_status"] == "currently_promoted_reference"
            assert "promoted_source_reference" in candidate
            assert candidate["candidate_status"] == "unreviewed"
            assert candidate["resolved_lookup_available"]
            assert candidate["map_family_id"] == "aerial_movements"
            assert candidate["context"]["state_group"] == "AIRBORNE"
            assert candidate["context"]["source_state"] == "Airborne"
            assert candidate["png_role"] == "semantic_source"
            assert candidate["semantic_lookup_policy"] == "allowed"
            if (
                candidate["map_variant_id"]
                == EXPECTED_AERIAL_RUN_OFF_FIRST_4F_CANDIDATE_MAP_VARIANT_ID
            ):
                assert candidate["candidate_id"] == (
                    "candidate.aerial_movements.airborne.run_off_first_4f.v1"
                )
                assert candidate["context"] == {
                    "state_group": "AIRBORNE",
                    "input_family": "MOVEMENT",
                    "source_state": "Airborne",
                    "air_context": "RUN_OFF_FIRST_4F",
                }
                assert candidate["map_variant_label"] == "Airborne / 3 - Run Off First 4F"
                assert candidate["promoted_source_reference"] == {
                    "registry_id": (
                        "aerial_movement_airborne_run_off_first_4f_left_stick"
                    ),
                    "source_id": (
                        "ssbu_left_stick_aerial_movement_airborne_run_off_first_4f_v0"
                    ),
                }
                assert candidate["fixture_result_summary"] == {
                    "compared_pixels": 65_536,
                    "deterministic_by_output_id": True,
                    "mismatched_pixels": 0,
                    "raw_override_count": 1,
                    "semantic_extraction_allowed": True,
                    "strategy": "FIXTURE_EXTRACTED",
                }

    no_smash_promoted_candidate = next(
        candidate
        for candidate in candidates
        if candidate["map_variant_id"] == "grounded_attacks.standing.neutral"
        and candidate["promotion_status"] == "currently_promoted_reference"
    )
    assert no_smash_promoted_candidate["promoted_source_reference"]["registry_id"] == (
        EXPECTED_NO_SMASH_REGISTRY_ID
    )
    assert no_smash_promoted_candidate["promoted_source_reference"]["source_id"] == (
        EXPECTED_NO_SMASH_SOURCE_ID
    )
    assert no_smash_promoted_candidate["promoted_source_reference"]["membership_id"] == (
        EXPECTED_NO_SMASH_MEMBERSHIP_ID
    )


def _assert_semantic_artifact_audit_invariants(
    *,
    semantic_artifact_audit: dict,
    map_variants: dict,
    resolved_outcome_lookups: dict,
    semantic_fixture_results: dict,
    semantic_sources: dict,
    semantic_memberships: dict,
    semantic_source_candidates: dict,
) -> None:
    assert semantic_artifact_audit["artifact_version"] == (
        EXPECTED_SEMANTIC_ARTIFACT_AUDIT_VERSION
    )
    assert semantic_artifact_audit["dataset_id"] == DATASET_ID
    assert semantic_artifact_audit["input_source"] == "LEFT_STICK"
    assert semantic_artifact_audit["promoted_semantic_source_count"] == len(
        semantic_sources["semantic_sources"]
    )
    assert semantic_artifact_audit["promoted_semantic_source_count"] == 40
    assert semantic_artifact_audit["promoted_semantic_membership_count"] == len(
        semantic_memberships["semantic_memberships"]
    )
    assert semantic_artifact_audit["promoted_semantic_membership_count"] == (
        EXPECTED_PROMOTED_MEMBERSHIP_COUNT
    )
    assert semantic_artifact_audit["candidate_count"] == len(
        semantic_source_candidates["semantic_source_candidates"]
    )
    assert semantic_artifact_audit["candidate_count"] == EXPECTED_CANDIDATE_COUNT
    assert semantic_artifact_audit["candidate_status_counts"] == {
        "unreviewed": len(semantic_source_candidates["semantic_source_candidates"])
    }
    assert semantic_artifact_audit["promotion_status_counts"] == {
        "currently_promoted_reference": EXPECTED_PROMOTED_CANDIDATE_COUNT,
    }
    expected_promoted_source_keys = sorted(
        [
            {"registry_id": registry_id, "source_id": source_id}
            for registry_id, source_id in zip(
                [
                    EXPECTED_NO_SMASH_REGISTRY_ID,
                    *EXPECTED_RESOLVED_OUTCOME_MEMBERSHIP_REGISTRY_IDS,
                ],
                [
                    EXPECTED_NO_SMASH_SOURCE_ID,
                    *EXPECTED_RESOLVED_OUTCOME_MEMBERSHIP_SOURCE_IDS,
                ],
            )
        ],
        key=lambda item: (item["registry_id"], item["source_id"]),
    )
    assert semantic_artifact_audit["promoted_source_keys"] == expected_promoted_source_keys
    assert semantic_artifact_audit["promoted_source_keys_sha256"] == (
        "5985f597976b672df08da59d66b9db59a860e3fb39f46d336b554778f810cbbd"
    )
    assert semantic_artifact_audit["promoted_membership_ids_sha256"] == (
        "0486ef9ec8d169ae76b92988f503d3c076ab1f4676fbefdb30bc3e6d4de25414"
    )
    assert semantic_artifact_audit["no_smash_baseline"] == {
        "registry_id": EXPECTED_NO_SMASH_REGISTRY_ID,
        "source_id": EXPECTED_NO_SMASH_SOURCE_ID,
        "membership_id": EXPECTED_NO_SMASH_MEMBERSHIP_ID,
        "output_id_count": 3538,
        "validation_counts": EXPECTED_NO_SMASH_VALIDATION_COUNTS,
    }
    assert semantic_artifact_audit["artifact_presence"] == {
        "map_variants": len(map_variants["map_variants"]) > 0,
        "resolved_outcome_lookups": len(
            resolved_outcome_lookups["resolved_outcome_lookups"]
        )
        > 0,
        "semantic_fixture_results": len(
            semantic_fixture_results["semantic_fixture_results"]
        )
        > 0,
        "semantic_sources": len(semantic_sources["semantic_sources"]) > 0,
        "semantic_memberships": len(semantic_memberships["semantic_memberships"]) > 0,
        "semantic_source_candidates": len(
            semantic_source_candidates["semantic_source_candidates"]
        )
        > 0,
    }

    invariant_results = semantic_artifact_audit["invariant_results"]
    assert len(invariant_results) > 0
    assert all(result["status"] == "passed" for result in invariant_results)
