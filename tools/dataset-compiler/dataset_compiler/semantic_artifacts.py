from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import asdict, dataclass
import hashlib
import math
from pathlib import Path
from typing import Any, Literal

from .effective_outputs import EffectiveOutput
from .effective_outputs import RawToEffectiveMap
from .png_fixtures import EXPECTED_PNG_FIXTURE_SIZE, pixel_to_raw_coord, read_png_image
from .special_action_selection import SOURCE_KEYS as FRAME_ONE_SPECIAL_SOURCE_KEYS
from .special_action_selection import (
    SITUATION_BY_MAP_ID as FRAME_ONE_SPECIAL_MAPS,
    build_frame_one_special_maps,
    special_rule_provenance_matches,
)
from .workbook_legends import extract_workbook_legend

GROUNDED_ATTACKS_WORKBOOK = (
    "IO Stick Maps/IO Stick Maps/Grounded Attacks/Values & Maps.xlsx"
)
GROUNDED_MOVEMENTS_WORKBOOK = (
    "IO Stick Maps/IO Stick Maps/Grounded Movements/Values & Maps.xlsx"
)
AERIAL_MOVEMENTS_WORKBOOK = (
    "IO Stick Maps/IO Stick Maps/Aerial Movements/Values & Maps.xlsx"
)

PngSemanticRole = Literal[
    "semantic_source",
    "regression_fixture",
    "visual_artifact_shadowed",
    "unknown_png_role",
]

NO_SMASH_SEMANTIC_SOURCE_ID = (
    "ssbu_left_stick_grounded_attack_standing_neutral_smash_outcomes_v0"
)
NO_SMASH_SEMANTIC_REGISTRY_ID = "no_smash_grounded_attacks_standing_neutral_left_stick"
NO_SMASH_MEMBERSHIP_ID = (
    "no_smash_grounded_attacks_standing_neutral_left_stick.excluded_smash_output_ids.v1"
)
NO_SMASH_MEMBERSHIP_VERSION = "v1"
NO_SMASH_SOURCE_KIND = "validated_semantic_exclusion"
RESOLVED_OUTCOME_MEMBERSHIP_SOURCE_KIND = "validated_resolved_outcome_membership"
SEMANTIC_ARTIFACT_AUDIT_VERSION = "m0.semantic_artifact_audit.v1"
NO_SMASH_EXCLUDED_SOURCE_LABELS: tuple[str, ...] = (
    "F-Smash",
    "Upward S-Smash",
    "Downward S-Smash",
    "U-Smash",
    "D-Smash",
)
NO_SMASH_OUTPUT_ID_COUNT = 3538
NO_SMASH_VALIDATION_COUNTS: dict[str, Any] = {
    "inspected_output_id_count": 10_241,
    "matched_output_id_count": 10_241,
    "mismatched_output_id_count": 0,
    "deterministic_by_output_id": True,
    "raw_override_count": 1,
}
MOVEMENT_SEMANTIC_SOURCES: tuple[dict[str, str], ...] = (
    {
        "map_variant_id": "grounded_movements.standing.ground.tap_jump_off",
        "registry_id": "standing_grounded_movement_ground_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_off_v0",
        "requirement_label": "Standing grounded movement outcome memberships — Ground (Tap Jump Off)",
        "scope": "Grounded Movements / Standing / Ground (Tap Jump Off) / LEFT_STICK",
        "context": "standing_grounded_movement_ground_tap_jump_off",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Standing",
        "source_state": "Standing",
        "source_variant": "1 - Ground (Tap Jump Off)",
        "map_variant_label": "Standing / 1 - Ground (Tap Jump Off)",
        "map_variant_header": "1 - Ground (Tap Jump Off)",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Standing / "
            "1 - Ground (Tap Jump Off).png"
        ),
    },
    {
        "map_variant_id": "grounded_movements.standing.platform.tap_jump_off",
        "registry_id": "standing_grounded_movement_platform_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_standing_platform_tap_jump_off_v0",
        "requirement_label": "Standing grounded movement outcome memberships — Platform (Tap Jump Off)",
        "scope": "Grounded Movements / Standing / Platform (Tap Jump Off) / LEFT_STICK",
        "context": "standing_grounded_movement_platform_tap_jump_off",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Standing",
        "source_state": "Standing",
        "source_variant": "2 - Platform (Tap Jump Off)",
        "map_variant_label": "Standing / 2 - Platform (Tap Jump Off)",
        "map_variant_header": "2 - Platform (Tap Jump Off)",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Standing / "
            "2 - Platform (Tap Jump Off).png"
        ),
    },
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
        "map_variant_id": "grounded_movements.standing.ground.tap_jump_on",
        "registry_id": "standing_grounded_movement_ground_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_standing_ground_tap_jump_on_v0",
        "requirement_label": "Standing grounded movement outcome memberships — Ground",
        "scope": "Grounded Movements / Standing / Ground / LEFT_STICK",
        "context": "standing_grounded_movement_ground_tap_jump_on",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Standing",
        "source_state": "Standing",
        "source_variant": "4 - Ground",
        "map_variant_label": "Standing / 4 - Ground",
        "map_variant_header": "4 - Ground",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Standing / "
            "4 - Ground.png"
        ),
    },
    {
        "map_variant_id": "grounded_movements.standing.platform.tap_jump_on",
        "registry_id": "standing_grounded_movement_platform_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_standing_platform_tap_jump_on_v0",
        "requirement_label": "Standing grounded movement outcome memberships — Platform",
        "scope": "Grounded Movements / Standing / Platform / LEFT_STICK",
        "context": "standing_grounded_movement_platform_tap_jump_on",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Standing",
        "source_state": "Standing",
        "source_variant": "5 - Platform",
        "map_variant_label": "Standing / 5 - Platform",
        "map_variant_header": "5 - Platform",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Standing / "
            "5 - Platform.png"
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
    {
        "map_variant_id": "grounded_movements.walking.ground.tap_jump_off",
        "registry_id": "walking_grounded_movement_ground_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_walking_ground_tap_jump_off_v0",
        "requirement_label": "Walking grounded movement outcome memberships — Ground (Tap Jump Off)",
        "scope": "Grounded Movements / Walking / Ground (Tap Jump Off) / LEFT_STICK",
        "context": "walking_grounded_movement_ground_tap_jump_off",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Walking",
        "source_state": "Walking",
        "source_variant": "1 - Ground (Tap Jump Off)",
        "map_variant_label": "Walking / 1 - Ground (Tap Jump Off)",
        "map_variant_header": "1 - Ground (Tap Jump Off)",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Walking / "
            "1 - Ground (Tap Jump Off).png"
        ),
    },
    {
        "map_variant_id": "grounded_movements.walking.platform.tap_jump_off",
        "registry_id": "walking_grounded_movement_platform_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_walking_platform_tap_jump_off_v0",
        "requirement_label": "Walking grounded movement outcome memberships — Platform (Tap Jump Off)",
        "scope": "Grounded Movements / Walking / Platform (Tap Jump Off) / LEFT_STICK",
        "context": "walking_grounded_movement_platform_tap_jump_off",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Walking",
        "source_state": "Walking",
        "source_variant": "2 - Platform (Tap Jump Off)",
        "map_variant_label": "Walking / 2 - Platform (Tap Jump Off)",
        "map_variant_header": "2 - Platform (Tap Jump Off)",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Walking / "
            "2 - Platform (Tap Jump Off).png"
        ),
    },
    {
        "map_variant_id": "grounded_movements.walking.ground.tap_jump_on",
        "registry_id": "walking_grounded_movement_ground_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_walking_ground_tap_jump_on_v0",
        "requirement_label": "Walking grounded movement outcome memberships — Ground",
        "scope": "Grounded Movements / Walking / Ground / LEFT_STICK",
        "context": "walking_grounded_movement_ground_tap_jump_on",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Walking",
        "source_state": "Walking",
        "source_variant": "3 - Ground",
        "map_variant_label": "Walking / 3 - Ground",
        "map_variant_header": "3 - Ground",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Walking / "
            "3 - Ground.png"
        ),
    },
    {
        "map_variant_id": "grounded_movements.walking.ground.at_edge.tap_jump_on",
        "registry_id": "walking_grounded_movement_ground_at_edge_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_walking_ground_at_edge_v0",
        "requirement_label": "Walking grounded movement outcome memberships — Ground - At The Edge",
        "scope": "Grounded Movements / Walking / Ground - At The Edge / LEFT_STICK",
        "context": "walking_grounded_movement_ground_at_edge",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Walking",
        "source_state": "Walking",
        "edge_context": "AT_EDGE",
        "source_variant": "4 - Ground - At The Edge",
        "map_variant_label": "Walking / 4 - Ground - At The Edge",
        "map_variant_header": "4 - Ground - At The Edge",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Walking / "
            "4 - Ground - At The Edge.png"
        ),
    },
    {
        "map_variant_id": "grounded_movements.walking.platform.tap_jump_on",
        "registry_id": "walking_grounded_movement_platform_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_walking_platform_tap_jump_on_v0",
        "requirement_label": "Walking grounded movement outcome memberships — Platform",
        "scope": "Grounded Movements / Walking / Platform / LEFT_STICK",
        "context": "walking_grounded_movement_platform_tap_jump_on",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Walking",
        "source_state": "Walking",
        "source_variant": "5 - Platform",
        "map_variant_label": "Walking / 5 - Platform",
        "map_variant_header": "5 - Platform",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Walking / "
            "5 - Platform.png"
        ),
    },
    {
        "map_variant_id": "grounded_movements.walking.platform.at_edge.tap_jump_on",
        "registry_id": "walking_grounded_movement_platform_at_edge_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_walking_platform_at_edge_v0",
        "requirement_label": "Walking grounded movement outcome memberships — Platform - At The Edge",
        "scope": "Grounded Movements / Walking / Platform - At The Edge / LEFT_STICK",
        "context": "walking_grounded_movement_platform_at_edge",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Walking",
        "source_state": "Walking",
        "edge_context": "AT_EDGE",
        "source_variant": "6 - Platform - At The Edge",
        "map_variant_label": "Walking / 6 - Platform - At The Edge",
        "map_variant_header": "6 - Platform - At The Edge",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Walking / "
            "6 - Platform - At The Edge.png"
        ),
    },
    {
        "map_variant_id": "grounded_movements.crouching.general.tap_jump_off",
        "registry_id": "crouching_grounded_movement_general_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_crouching_general_tap_jump_off_v0",
        "requirement_label": "Crouching grounded movement outcome memberships — General (Tap Jump Off)",
        "scope": "Grounded Movements / Crouching / General (Tap Jump Off) / LEFT_STICK",
        "context": "crouching_grounded_movement_general_tap_jump_off",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Crouching",
        "source_state": "Crouching",
        "source_variant": "1 - General (Tap Jump Off)",
        "map_variant_label": "Crouching / 1 - General (Tap Jump Off)",
        "map_variant_header": "1 - General (Tap Jump Off)",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Crouching / "
            "1 - General (Tap Jump Off).png"
        ),
    },
    {
        "map_variant_id": "grounded_movements.crouching.general.tap_jump_on",
        "registry_id": "crouching_grounded_movement_general_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_crouching_general_tap_jump_on_v0",
        "requirement_label": "Crouching grounded movement outcome memberships — General",
        "scope": "Grounded Movements / Crouching / General / LEFT_STICK",
        "context": "crouching_grounded_movement_general_tap_jump_on",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Crouching",
        "source_state": "Crouching",
        "source_variant": "2 - General",
        "map_variant_label": "Crouching / 2 - General",
        "map_variant_header": "2 - General",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Crouching / "
            "2 - General.png"
        ),
    },
    {
        "map_variant_id": "grounded_movements.running.general.tap_jump_off",
        "registry_id": "running_grounded_movement_general_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_running_general_tap_jump_off_v0",
        "requirement_label": "Running grounded movement outcome memberships — General (Tap Jump Off)",
        "scope": "Grounded Movements / Running / General (Tap Jump Off) / LEFT_STICK",
        "context": "running_grounded_movement_general_tap_jump_off",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Running",
        "source_state": "Running",
        "source_variant": "1 - General (Tap Jump Off)",
        "map_variant_label": "Running / 1 - General (Tap Jump Off)",
        "map_variant_header": "1 - General (Tap Jump Off)",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Running / "
            "1 - General (Tap Jump Off).png"
        ),
    },
    {
        "map_variant_id": "grounded_movements.running.general.tap_jump_on",
        "registry_id": "running_grounded_movement_general_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_running_general_tap_jump_on_v0",
        "requirement_label": "Running grounded movement outcome memberships — General",
        "scope": "Grounded Movements / Running / General / LEFT_STICK",
        "context": "running_grounded_movement_general_tap_jump_on",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Running",
        "source_state": "Running",
        "source_variant": "2 - General",
        "map_variant_label": "Running / 2 - General",
        "map_variant_header": "2 - General",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Running / "
            "2 - General.png"
        ),
    },
    {
        "map_variant_id": "grounded_movements.running.general.at_edge.tap_jump_on",
        "registry_id": "running_grounded_movement_general_at_edge_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_running_general_at_edge_v0",
        "requirement_label": "Running grounded movement outcome memberships — General (At The Edge)",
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
    },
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
        "map_variant_id": "grounded_movements.dashing.dash.f15.at_edge.tap_jump_on",
        "registry_id": "dashing_grounded_movement_dash_f15_at_edge_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f15_at_edge_tap_jump_on_v0",
        "requirement_label": "Dashing grounded movement outcome memberships — Dash / F15 (At The Edge)",
        "scope": "Grounded Movements / Dashing / Dash / F15 (At The Edge) / LEFT_STICK",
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
    {
        "map_variant_id": "grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on",
        "registry_id": "dashing_grounded_movement_dash_f16_onward_at_edge_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_f16_onward_at_edge_tap_jump_on_v0",
        "requirement_label": "Dashing grounded movement outcome memberships — Dash / F16 Onward (At The Edge)",
        "scope": "Grounded Movements / Dashing / Dash / F16 Onward (At The Edge) / LEFT_STICK",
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
    {
        "map_variant_id": "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_off",
        "registry_id": "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f2_to_f6_tap_jump_off_v0",
        "requirement_label": "Dashing grounded movement outcome memberships — Dash to Run / F2 to F6 (No Tap Jump)",
        "scope": "Grounded Movements / Dashing / Dash to Run / F2 to F6 (No Tap Jump) / LEFT_STICK",
        "context": "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_off",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Dashing",
        "source_state": "Dashing",
        "dash_context": "DASH_TO_RUN",
        "frame_window": "F2_TO_F6",
        "tap_jump": "OFF",
        "edge_context": "NONE",
        "source_variant": "1 - F2 to F6 (Tap Jump Off)",
        "map_variant_label": "Dashing / Dash to Run / 1 - F2 to F6 (Tap Jump Off)",
        "map_variant_header": "1 - F2 to F6 (Tap Jump Off)",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Dashing / "
            "Dash to Run / 1 - F2 to F6 (Tap Jump Off).png"
        ),
    },
    {
        "map_variant_id": (
            "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_off"
        ),
        "registry_id": (
            "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_off_left_stick"
        ),
        "source_id": (
            "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f7_to_run_transition_1_tap_jump_off_v0"
        ),
        "requirement_label": (
            "Dashing grounded movement outcome memberships — Dash to Run / "
            "F7 to Run Transition-1 (No Tap Jump)"
        ),
        "scope": (
            "Grounded Movements / Dashing / Dash to Run / "
            "F7 to Run Transition-1 (No Tap Jump) / LEFT_STICK"
        ),
        "context": "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_off",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Dashing",
        "source_state": "Dashing",
        "dash_context": "DASH_TO_RUN",
        "frame_window": "F7_TO_RUN_TRANSITION_1",
        "tap_jump": "OFF",
        "edge_context": "NONE",
        "source_variant": "2 - F7 to Run Transition-1 (Tap Jump Off)",
        "map_variant_label": (
            "Dashing / Dash to Run / 2 - F7 to Run Transition-1 (Tap Jump Off)"
        ),
        "map_variant_header": "2 - F7 to Run Transition-1 (Tap Jump Off)",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Dashing / "
            "Dash to Run / 2 - F7 to Run Transition-1 (Tap Jump Off).png"
        ),
    },
    {
        "map_variant_id": "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_off",
        "registry_id": "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_to_run_run_transition_tap_jump_off_v0",
        "requirement_label": "Dashing grounded movement outcome memberships — Dash to Run / Run Transition (No Tap Jump)",
        "scope": "Grounded Movements / Dashing / Dash to Run / Run Transition (No Tap Jump) / LEFT_STICK",
        "context": "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_off",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Dashing",
        "source_state": "Dashing",
        "dash_context": "DASH_TO_RUN",
        "frame_window": "RUN_TRANSITION",
        "tap_jump": "OFF",
        "edge_context": "NONE",
        "source_variant": "3 - Run Transition (Tap Jump Off)",
        "map_variant_label": "Dashing / Dash to Run / 3 - Run Transition (Tap Jump Off)",
        "map_variant_header": "3 - Run Transition (Tap Jump Off)",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Dashing / "
            "Dash to Run / 3 - Run Transition (Tap Jump Off).png"
        ),
    },
    {
        "map_variant_id": "grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_on",
        "registry_id": "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f2_to_f6_tap_jump_on_v0",
        "requirement_label": "Dashing grounded movement outcome memberships — Dash to Run / F2 to F6",
        "scope": "Grounded Movements / Dashing / Dash to Run / F2 to F6 / LEFT_STICK",
        "context": "dashing_grounded_movement_dash_to_run_f2_to_f6_tap_jump_on",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Dashing",
        "source_state": "Dashing",
        "dash_context": "DASH_TO_RUN",
        "frame_window": "F2_TO_F6",
        "tap_jump": "ON",
        "edge_context": "NONE",
        "source_variant": "4 - F2 to F6",
        "map_variant_label": "Dashing / Dash to Run / 4 - F2 to F6",
        "map_variant_header": "4 - F2 to F6",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Dashing / "
            "Dash to Run / 4 - F2 to F6.png"
        ),
    },
    {
        "map_variant_id": "grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on",
        "registry_id": "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f2_to_f6_at_edge_tap_jump_on_v0",
        "requirement_label": "Dashing grounded movement outcome memberships — Dash to Run / F2 to F6 (At The Edge)",
        "scope": "Grounded Movements / Dashing / Dash to Run / F2 to F6 (At The Edge) / LEFT_STICK",
        "context": "dashing_grounded_movement_dash_to_run_f2_to_f6_at_edge_tap_jump_on",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Dashing",
        "source_state": "Dashing",
        "dash_context": "DASH_TO_RUN",
        "frame_window": "F2_TO_F6",
        "tap_jump": "ON",
        "edge_context": "AT_EDGE",
        "source_variant": "5 - F2 to F6 (At The Edge)",
        "map_variant_label": "Dashing / Dash to Run / 5 - F2 to F6 (At The Edge)",
        "map_variant_header": "5 - F2 to F6 (At The Edge)",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Dashing / "
            "Dash to Run / 5 - F2 to F6 (At The Edge).png"
        ),
    },
    {
        "map_variant_id": (
            "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_on"
        ),
        "registry_id": (
            "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_on_left_stick"
        ),
        "source_id": (
            "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f7_to_run_transition_1_tap_jump_on_v0"
        ),
        "requirement_label": (
            "Dashing grounded movement outcome memberships — Dash to Run / "
            "F7 to Run Transition-1"
        ),
        "scope": (
            "Grounded Movements / Dashing / Dash to Run / "
            "F7 to Run Transition-1 / LEFT_STICK"
        ),
        "context": "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_tap_jump_on",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Dashing",
        "source_state": "Dashing",
        "dash_context": "DASH_TO_RUN",
        "frame_window": "F7_TO_RUN_TRANSITION_1",
        "tap_jump": "ON",
        "edge_context": "NONE",
        "source_variant": "6 - F7 to Run Transition-1",
        "map_variant_label": "Dashing / Dash to Run / 6 - F7 to Run Transition-1",
        "map_variant_header": "6 - F7 to Run Transition-1",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Dashing / "
            "Dash to Run / 6 - F7 to Run Transition-1.png"
        ),
    },
    {
        "map_variant_id": (
            "grounded_movements.dashing.dash_to_run."
            "f7_to_run_transition_1.at_edge.tap_jump_on"
        ),
        "registry_id": (
            "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_at_edge_tap_jump_on_left_stick"
        ),
        "source_id": (
            "ssbu_left_stick_grounded_movement_dashing_dash_to_run_f7_to_run_transition_1_at_edge_tap_jump_on_v0"
        ),
        "requirement_label": (
            "Dashing grounded movement outcome memberships — Dash to Run / "
            "F7 to Run Transition-1 (At The Edge)"
        ),
        "scope": (
            "Grounded Movements / Dashing / Dash to Run / "
            "F7 to Run Transition-1 (At The Edge) / LEFT_STICK"
        ),
        "context": (
            "dashing_grounded_movement_dash_to_run_f7_to_run_transition_1_at_edge_tap_jump_on"
        ),
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Dashing",
        "source_state": "Dashing",
        "dash_context": "DASH_TO_RUN",
        "frame_window": "F7_TO_RUN_TRANSITION_1",
        "tap_jump": "ON",
        "edge_context": "AT_EDGE",
        "source_variant": "7 - F7 to Run Transition-1 (At The Edge)",
        "map_variant_label": (
            "Dashing / Dash to Run / 7 - F7 to Run Transition-1 (At The Edge)"
        ),
        "map_variant_header": "7 - F7 to Run Transition-1 (At The Edge)",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Dashing / "
            "Dash to Run / 7 - F7 to Run Transition-1 (At The Edge).png"
        ),
    },
    {
        "map_variant_id": "grounded_movements.dashing.dash_to_run.run_transition.tap_jump_on",
        "registry_id": "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_to_run_run_transition_tap_jump_on_v0",
        "requirement_label": "Dashing grounded movement outcome memberships — Dash to Run / Run Transition",
        "scope": "Grounded Movements / Dashing / Dash to Run / Run Transition / LEFT_STICK",
        "context": "dashing_grounded_movement_dash_to_run_run_transition_tap_jump_on",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Dashing",
        "source_state": "Dashing",
        "dash_context": "DASH_TO_RUN",
        "frame_window": "RUN_TRANSITION",
        "tap_jump": "ON",
        "edge_context": "NONE",
        "source_variant": "8 - Run Transition",
        "map_variant_label": "Dashing / Dash to Run / 8 - Run Transition",
        "map_variant_header": "8 - Run Transition",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Dashing / "
            "Dash to Run / 8 - Run Transition.png"
        ),
    },
    {
        "map_variant_id": (
            "grounded_movements.dashing.dash_to_run.run_transition.at_edge.tap_jump_on"
        ),
        "registry_id": "dashing_grounded_movement_dash_to_run_run_transition_at_edge_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_grounded_movement_dashing_dash_to_run_run_transition_at_edge_tap_jump_on_v0",
        "requirement_label": "Dashing grounded movement outcome memberships — Dash to Run / Run Transition (At The Edge)",
        "scope": "Grounded Movements / Dashing / Dash to Run / Run Transition (At The Edge) / LEFT_STICK",
        "context": "dashing_grounded_movement_dash_to_run_run_transition_at_edge_tap_jump_on",
        "source_workbook": "Grounded Movements / Values & Maps.xlsx",
        "source_sheet": "Dashing",
        "source_state": "Dashing",
        "dash_context": "DASH_TO_RUN",
        "frame_window": "RUN_TRANSITION",
        "tap_jump": "ON",
        "edge_context": "AT_EDGE",
        "source_variant": "9 - Run Transition (At The Edge)",
        "map_variant_label": "Dashing / Dash to Run / 9 - Run Transition (At The Edge)",
        "map_variant_header": "9 - Run Transition (At The Edge)",
        "validation_fixture_path": (
            "Grounded Movements / Maps / Without Restrictor Gate / Dashing / "
            "Dash to Run / 9 - Run Transition (At The Edge).png"
        ),
    },
    {
        "map_variant_id": "aerial_movements.general.tap_jump_off",
        "registry_id": "aerial_movement_general_tap_jump_off_left_stick",
        "source_id": "ssbu_left_stick_aerial_movement_general_tap_jump_off_v0",
        "requirement_label": "Aerial movement outcome memberships — General (Tap Jump Off)",
        "scope": "Aerial Movements / General (Tap Jump Off) / LEFT_STICK",
        "context": "aerial_movement_general_tap_jump_off",
        "source_workbook": "Aerial Movements / Values & Maps.xlsx",
        "source_sheet": "Airborne",
        "source_state": "Airborne",
        "source_variant": "1 - General (Tap Jump Off)",
        "map_variant_label": "Airborne / 1 - General (Tap Jump Off)",
        "map_variant_header": "1 - General (Tap Jump Off)",
        "validation_fixture_path": (
            "Aerial Movements / Maps / Without Restrictor Gate / "
            "1 - General (Tap Jump Off).png"
        ),
    },
    {
        "map_variant_id": "aerial_movements.general.tap_jump_on",
        "registry_id": "aerial_movement_general_tap_jump_on_left_stick",
        "source_id": "ssbu_left_stick_aerial_movement_general_tap_jump_on_v0",
        "requirement_label": "Aerial movement outcome memberships — General",
        "scope": "Aerial Movements / General / LEFT_STICK",
        "context": "aerial_movement_general_tap_jump_on",
        "source_workbook": "Aerial Movements / Values & Maps.xlsx",
        "source_sheet": "Airborne",
        "source_state": "Airborne",
        "source_variant": "2 - General",
        "map_variant_label": "Airborne / 2 - General",
        "map_variant_header": "2 - General",
        "validation_fixture_path": (
            "Aerial Movements / Maps / Without Restrictor Gate / 2 - General.png"
        ),
    },
    {
        "map_variant_id": "aerial_movements.airborne.run_off_first_4f",
        "registry_id": "aerial_movement_airborne_run_off_first_4f_left_stick",
        "source_id": "ssbu_left_stick_aerial_movement_airborne_run_off_first_4f_v0",
        "requirement_label": "Aerial movement outcome memberships — Run Off First 4F",
        "scope": "Aerial Movements / Airborne / 3 - Run Off First 4F / LEFT_STICK",
        "context": "aerial_movement_airborne_run_off_first_4f",
        "source_workbook": "Aerial Movements / Values & Maps.xlsx",
        "source_sheet": "Airborne",
        "source_state": "Airborne",
        "air_context": "RUN_OFF_FIRST_4F",
        "source_variant": "3 - Run Off First 4F",
        "map_variant_label": "Airborne / 3 - Run Off First 4F",
        "map_variant_header": "3 - Run Off First 4F",
        "validation_fixture_path": (
            "Aerial Movements / Maps / Without Restrictor Gate / "
            "3 - Run Off First 4F.png"
        ),
    },
)
GROUNDED_ATTACK_MEMBERSHIP_SEMANTIC_SOURCES: tuple[dict[str, str], ...] = (
    {
        "map_variant_id": "grounded_attacks.standing.forward",
        "registry_id": "grounded_attacks_standing_forward_left_stick",
        "source_id": "ssbu_left_stick_grounded_attack_standing_forward_outcomes_v0",
        "requirement_label": "Grounded attack standing forward outcome memberships",
        "scope": "Grounded Attacks / Standing / 6 - Forward / LEFT_STICK",
        "context": "standing_forward_grounded_attack",
        "source_workbook": "Grounded Attacks / Values & Maps.xlsx",
        "source_sheet": "Standing",
        "source_state": "Standing",
        "source_variant": "6 - Forward",
        "map_variant_label": "Standing / 6 - Forward",
        "map_variant_header": "6 - Forward",
        "validation_fixture_path": (
            "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 6 - Forward.png"
        ),
    },
)
PROMOTED_RESOLVED_OUTCOME_MEMBERSHIP_SOURCES: tuple[dict[str, str], ...] = (
    *MOVEMENT_SEMANTIC_SOURCES,
    *GROUNDED_ATTACK_MEMBERSHIP_SEMANTIC_SOURCES,
)
PROMOTED_SEMANTIC_SOURCE_KEYS: frozenset[tuple[str, str]] = frozenset(
    {
        (NO_SMASH_SEMANTIC_REGISTRY_ID, NO_SMASH_SEMANTIC_SOURCE_ID),
        *{
            (source["registry_id"], source["source_id"])
            for source in PROMOTED_RESOLVED_OUTCOME_MEMBERSHIP_SOURCES
        },
        *FRAME_ONE_SPECIAL_SOURCE_KEYS.values(),
    }
)
EXPECTED_PROMOTED_SEMANTIC_SOURCE_COUNT = len(PROMOTED_SEMANTIC_SOURCE_KEYS)
EXPECTED_PROMOTED_SEMANTIC_MEMBERSHIP_COUNT = 234
WALKING_NON_EDGE_FUSED_LABEL = "Walk / Turnaround"
WALKING_NON_EDGE_COLOR_LABEL_OVERRIDES: dict[str, str] = {
    "#000000": "Deadzone",
    "#990000": "Dash",
    # Curated Walking-only fused label for two same-color Walking source rows.
    "#FF0000": WALKING_NON_EDGE_FUSED_LABEL,
    "#FFFFFF": "No Action",
}
TEETER_FUSED_LABEL = "Walk / Walk - Teeter / Turnaround"
TEETER_COLOR_LABEL_OVERRIDES: dict[str, str] = {
    "#FF0000": TEETER_FUSED_LABEL,
    "#FFFFFF": "No Action",
}
DASHING_DASH_COLOR_LABEL_OVERRIDES: dict[str, str] = {
    "#000000": "Deadzone",
    "#000099": "Full Hop",
    "#FFFFFF": "No Action",
}
DASHING_EDGE_COLOR_LABEL_OVERRIDES: dict[str, str] = {
    **DASHING_DASH_COLOR_LABEL_OVERRIDES,
    # Same blue edge overlay on No Action and Dash backgrounds.
    "#1E1E84": "Buffered Coyote Jump",
    "#5C0066": "Buffered Coyote Jump",
}
DASH_TO_RUN_COLOR_LABEL_OVERRIDES: dict[str, str] = {
    **DASHING_DASH_COLOR_LABEL_OVERRIDES,
}
DASH_TO_RUN_RUN_TRANSITION_AT_EDGE_COLOR_LABEL_OVERRIDES: dict[str, str] = {
    **DASH_TO_RUN_COLOR_LABEL_OVERRIDES,
    "#7A0066": "Buffered Coyote Jump",
}
# All three unrestricted Airborne maps change color at -68 and -80.
# The sheet's row 12 copies the grounded drop value. Keep the two painted
# bands, but expose each condition independently in the deeper band.
AIRBORNE_DOWN_GOALS = ["Platform fallthrough", "Don't catch ledge", "Fast fall eligible"]
AIRBORNE_DEEP_LABEL = " + ".join(AIRBORNE_DOWN_GOALS)
AIRBORNE_COLOR_LABEL_OVERRIDES = {
    "#00FF00": AIRBORNE_DOWN_GOALS[0],
    "#009900": AIRBORNE_DEEP_LABEL,
    "#FFFFFF": "No Action",
}


@dataclass(frozen=True)
class SemanticMapDefinition:
    map_variant_id: str
    label: str
    map_family_id: str
    workbook_path: str
    sheet_name: str
    png_path: str
    context: dict[str, str]
    color_label_overrides: dict[str, str]
    column_ref: str | None = None
    png_semantic_role: PngSemanticRole = "unknown_png_role"


SEMANTIC_MAP_DEFINITIONS: tuple[SemanticMapDefinition, ...] = (
    SemanticMapDefinition(
        map_variant_id="grounded_movements.standing.ground.tap_jump_off",
        label="Grounded Movements / Standing / Ground (Tap Jump Off)",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Standing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Standing/1 - Ground (Tap Jump Off).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "movement_surface": "GROUND",
            "tap_jump": "OFF",
            "source_state": "Standing",
        },
        color_label_overrides={"#000000": "Deadzone", "#FF0000": "Walk", "#FFFFFF": "No Action"},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.standing.platform.tap_jump_off",
        label="Grounded Movements / Standing / Platform (Tap Jump Off)",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Standing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Standing/2 - Platform (Tap Jump Off).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "movement_surface": "PLATFORM",
            "tap_jump": "OFF",
            "source_state": "Standing",
        },
        color_label_overrides={"#000000": "Deadzone", "#FF0000": "Walk", "#FFFFFF": "No Action"},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.standing.teeter.tap_jump_off",
        label="Grounded Movements / Standing / Teeter (Tap Jump Off)",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Standing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Standing/3 - Teeter (Tap Jump Off).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Standing",
            "tap_jump": "OFF",
            "edge_context": "TEETER",
        },
        color_label_overrides={**TEETER_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.standing.ground.tap_jump_on",
        label="Grounded Movements / Standing / Ground",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Standing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Standing/4 - Ground.png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "movement_surface": "GROUND",
            "tap_jump": "ON",
            "source_state": "Standing",
        },
        color_label_overrides={"#000000": "Deadzone", "#FF0000": "Walk", "#FFFFFF": "No Action"},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.standing.platform.tap_jump_on",
        label="Grounded Movements / Standing / Platform",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Standing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Standing/5 - Platform.png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "movement_surface": "PLATFORM",
            "tap_jump": "ON",
            "source_state": "Standing",
        },
        color_label_overrides={"#000000": "Deadzone", "#FF0000": "Walk", "#FFFFFF": "No Action"},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.standing.teeter.tap_jump_on",
        label="Grounded Movements / Standing / Teeter",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Standing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Standing/6 - Teeter.png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Standing",
            "tap_jump": "ON",
            "edge_context": "TEETER",
        },
        color_label_overrides={**TEETER_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.walking.ground.tap_jump_off",
        label="Grounded Movements / Walking / Ground (Tap Jump Off)",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Walking",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Walking/1 - Ground (Tap Jump Off).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "movement_surface": "GROUND",
            "tap_jump": "OFF",
            "source_state": "Walking",
        },
        color_label_overrides={**WALKING_NON_EDGE_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.walking.platform.tap_jump_off",
        label="Grounded Movements / Walking / Platform (Tap Jump Off)",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Walking",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Walking/2 - Platform (Tap Jump Off).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "movement_surface": "PLATFORM",
            "tap_jump": "OFF",
            "source_state": "Walking",
        },
        color_label_overrides={**WALKING_NON_EDGE_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.walking.ground.tap_jump_on",
        label="Grounded Movements / Walking / Ground",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Walking",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Walking/3 - Ground.png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "movement_surface": "GROUND",
            "tap_jump": "ON",
            "source_state": "Walking",
        },
        color_label_overrides={**WALKING_NON_EDGE_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.walking.ground.at_edge.tap_jump_on",
        label="Grounded Movements / Walking / Ground - At The Edge",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Walking",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Walking/4 - Ground - At The Edge.png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "movement_surface": "GROUND",
            "tap_jump": "ON",
            "source_state": "Walking",
            "edge_context": "AT_EDGE",
        },
        color_label_overrides={**WALKING_NON_EDGE_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.walking.platform.tap_jump_on",
        label="Grounded Movements / Walking / Platform",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Walking",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Walking/5 - Platform.png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "movement_surface": "PLATFORM",
            "tap_jump": "ON",
            "source_state": "Walking",
        },
        color_label_overrides={**WALKING_NON_EDGE_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.walking.platform.at_edge.tap_jump_on",
        label="Grounded Movements / Walking / Platform - At The Edge",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Walking",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Walking/6 - Platform - At The Edge.png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "movement_surface": "PLATFORM",
            "tap_jump": "ON",
            "source_state": "Walking",
            "edge_context": "AT_EDGE",
        },
        color_label_overrides={**WALKING_NON_EDGE_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.running.general.tap_jump_off",
        label="Grounded Movements / Running / General (Tap Jump Off)",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Running",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Running/1 - General (Tap Jump Off).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "tap_jump": "OFF",
            "source_state": "Running",
        },
        color_label_overrides={"#FFFFFF": "No Action"},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.running.general.tap_jump_on",
        label="Grounded Movements / Running / General",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Running",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Running/2 - General.png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "tap_jump": "ON",
            "source_state": "Running",
        },
        color_label_overrides={"#FFFFFF": "No Action"},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.running.general.at_edge.tap_jump_on",
        label="Grounded Movements / Running / General (At The Edge)",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Running",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Running/3 - General (At the Edge).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "tap_jump": "ON",
            "source_state": "Running",
            "edge_context": "AT_EDGE",
        },
        color_label_overrides={"#FFFFFF": "No Action"},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.dashing.dash.f15.tap_jump_off",
        label="Grounded Movements / Dashing / Dash / F15 (No Tap Jump)",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Dashing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Dashing/Dash/1 - F15 (Tap Jump Off).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F15",
            "tap_jump": "OFF",
            "edge_context": "NONE",
        },
        color_label_overrides={**DASHING_DASH_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.dashing.dash.f16_onward.tap_jump_off",
        label="Grounded Movements / Dashing / Dash / F16 Onward (No Tap Jump)",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Dashing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Dashing/Dash/2 - F16 Onward (No Tap Jump).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F16_ONWARD",
            "tap_jump": "OFF",
            "edge_context": "NONE",
        },
        color_label_overrides={**DASHING_DASH_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.dashing.dash.f15.tap_jump_on",
        label="Grounded Movements / Dashing / Dash / F15",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Dashing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Dashing/Dash/3 - F15.png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F15",
            "tap_jump": "ON",
            "edge_context": "NONE",
        },
        color_label_overrides={**DASHING_DASH_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.dashing.dash.f15.at_edge.tap_jump_on",
        label="Grounded Movements / Dashing / Dash / F15 (At The Edge)",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Dashing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Dashing/Dash/4 - F15 (At The Edge).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F15",
            "tap_jump": "ON",
            "edge_context": "AT_EDGE",
        },
        color_label_overrides={**DASHING_EDGE_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.dashing.dash.f16_onward.tap_jump_on",
        label="Grounded Movements / Dashing / Dash / F16 Onward",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Dashing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Dashing/Dash/5 - F16 Onward.png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F16_ONWARD",
            "tap_jump": "ON",
            "edge_context": "NONE",
        },
        color_label_overrides={**DASHING_DASH_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.dashing.dash.f16_onward.at_edge.tap_jump_on",
        label="Grounded Movements / Dashing / Dash / F16 Onward (At The Edge)",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Dashing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Dashing/Dash/6 - F16 Onward (At The Edge).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH",
            "frame_window": "F16_ONWARD",
            "tap_jump": "ON",
            "edge_context": "AT_EDGE",
        },
        color_label_overrides={**DASHING_EDGE_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_off",
        label="Grounded Movements / Dashing / Dash to Run / F2 to F6 (No Tap Jump)",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Dashing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Dashing/Dash to Run/1 - F2 to F6 (Tap Jump Off).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "F2_TO_F6",
            "tap_jump": "OFF",
            "edge_context": "NONE",
        },
        color_label_overrides={**DASH_TO_RUN_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id=(
            "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_off"
        ),
        label=(
            "Grounded Movements / Dashing / Dash to Run / "
            "F7 to Run Transition-1 (No Tap Jump)"
        ),
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Dashing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Dashing/Dash to Run/"
            "2 - F7 to Run Transition-1 (Tap Jump Off).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "F7_TO_RUN_TRANSITION_1",
            "tap_jump": "OFF",
            "edge_context": "NONE",
        },
        color_label_overrides={**DASH_TO_RUN_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.dashing.dash_to_run.run_transition.tap_jump_off",
        label=(
            "Grounded Movements / Dashing / Dash to Run / "
            "Run Transition (No Tap Jump)"
        ),
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Dashing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Dashing/Dash to Run/"
            "3 - Run Transition (Tap Jump Off).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "RUN_TRANSITION",
            "tap_jump": "OFF",
            "edge_context": "NONE",
        },
        color_label_overrides={**DASH_TO_RUN_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.dashing.dash_to_run.f2_to_f6.tap_jump_on",
        label="Grounded Movements / Dashing / Dash to Run / F2 to F6",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Dashing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Dashing/Dash to Run/4 - F2 to F6.png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "F2_TO_F6",
            "tap_jump": "ON",
            "edge_context": "NONE",
        },
        color_label_overrides={**DASH_TO_RUN_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.dashing.dash_to_run.f2_to_f6.at_edge.tap_jump_on",
        label="Grounded Movements / Dashing / Dash to Run / F2 to F6 (At The Edge)",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Dashing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Dashing/Dash to Run/5 - F2 to F6 (At The Edge).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "F2_TO_F6",
            "tap_jump": "ON",
            "edge_context": "AT_EDGE",
        },
        color_label_overrides={**DASH_TO_RUN_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id=(
            "grounded_movements.dashing.dash_to_run.f7_to_run_transition_1.tap_jump_on"
        ),
        label="Grounded Movements / Dashing / Dash to Run / F7 to Run Transition-1",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Dashing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Dashing/Dash to Run/6 - F7 to Run Transition-1.png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "F7_TO_RUN_TRANSITION_1",
            "tap_jump": "ON",
            "edge_context": "NONE",
        },
        color_label_overrides={**DASH_TO_RUN_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id=(
            "grounded_movements.dashing.dash_to_run."
            "f7_to_run_transition_1.at_edge.tap_jump_on"
        ),
        label=(
            "Grounded Movements / Dashing / Dash to Run / "
            "F7 to Run Transition-1 (At The Edge)"
        ),
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Dashing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Dashing/Dash to Run/"
            "7 - F7 to Run Transition-1 (At The Edge).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "F7_TO_RUN_TRANSITION_1",
            "tap_jump": "ON",
            "edge_context": "AT_EDGE",
        },
        color_label_overrides={**DASH_TO_RUN_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.dashing.dash_to_run.run_transition.tap_jump_on",
        label="Grounded Movements / Dashing / Dash to Run / Run Transition",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Dashing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Dashing/Dash to Run/8 - Run Transition.png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "RUN_TRANSITION",
            "tap_jump": "ON",
            "edge_context": "NONE",
        },
        color_label_overrides={**DASH_TO_RUN_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id=(
            "grounded_movements.dashing.dash_to_run.run_transition.at_edge.tap_jump_on"
        ),
        label=(
            "Grounded Movements / Dashing / Dash to Run / "
            "Run Transition (At The Edge)"
        ),
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Dashing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Dashing/Dash to Run/9 - Run Transition (At The Edge).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "source_state": "Dashing",
            "dash_context": "DASH_TO_RUN",
            "frame_window": "RUN_TRANSITION",
            "tap_jump": "ON",
            "edge_context": "AT_EDGE",
        },
        color_label_overrides={
            **DASH_TO_RUN_RUN_TRANSITION_AT_EDGE_COLOR_LABEL_OVERRIDES
        },
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.crouching.general.tap_jump_off",
        label="Grounded Movements / Crouching / General (Tap Jump Off)",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Crouching",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Crouching/1 - General (Tap Jump Off).png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "tap_jump": "OFF",
            "source_state": "Crouching",
        },
        color_label_overrides={
            "#000000": "Deadzone",
            "#00A300": "Crawl max speed",
            "#FFFFFF": "No Action",
        },
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_movements.crouching.general.tap_jump_on",
        label="Grounded Movements / Crouching / General",
        map_family_id="grounded_movements",
        workbook_path=GROUNDED_MOVEMENTS_WORKBOOK,
        sheet_name="Crouching",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Movements/Maps/Without "
            "Restrictor Gate/Crouching/2 - General.png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "MOVEMENT",
            "tap_jump": "ON",
            "source_state": "Crouching",
        },
        color_label_overrides={
            "#000000": "Deadzone",
            "#00A300": "Crawl max speed",
            "#FFFFFF": "No Action",
        },
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="aerial_movements.general.tap_jump_off",
        label="Aerial Movements / General (Tap Jump Off)",
        map_family_id="aerial_movements",
        workbook_path=AERIAL_MOVEMENTS_WORKBOOK,
        sheet_name="Airborne",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Aerial Movements/Maps/Without "
            "Restrictor Gate/1 - General (Tap Jump Off).png"
        ),
        context={
            "state_group": "AIRBORNE",
            "input_family": "MOVEMENT",
            "tap_jump": "OFF",
            "source_state": "Airborne",
        },
        color_label_overrides={**AIRBORNE_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="aerial_movements.general.tap_jump_on",
        label="Aerial Movements / General",
        map_family_id="aerial_movements",
        workbook_path=AERIAL_MOVEMENTS_WORKBOOK,
        sheet_name="Airborne",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Aerial Movements/Maps/Without "
            "Restrictor Gate/2 - General.png"
        ),
        context={
            "state_group": "AIRBORNE",
            "input_family": "MOVEMENT",
            "tap_jump": "ON",
            "source_state": "Airborne",
        },
        color_label_overrides={**AIRBORNE_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="aerial_movements.airborne.run_off_first_4f",
        label="Airborne / 3 - Run Off First 4F",
        map_family_id="aerial_movements",
        workbook_path=AERIAL_MOVEMENTS_WORKBOOK,
        sheet_name="Airborne",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Aerial Movements/Maps/Without "
            "Restrictor Gate/3 - Run Off First 4F.png"
        ),
        context={
            "state_group": "AIRBORNE",
            "input_family": "MOVEMENT",
            "source_state": "Airborne",
            "air_context": "RUN_OFF_FIRST_4F",
        },
        color_label_overrides={**AIRBORNE_COLOR_LABEL_OVERRIDES},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_attacks.standing.neutral",
        label="Grounded Attacks / Standing / Neutral",
        map_family_id="grounded_attacks",
        workbook_path=GROUNDED_ATTACKS_WORKBOOK,
        sheet_name="Standing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without "
            "Restrictor Gate/Standing/5 - Neutral.png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "ATTACK",
            "source_state": "Standing",
        },
        color_label_overrides={"#000000": "No Attack"},
        png_semantic_role="semantic_source",
    ),
    SemanticMapDefinition(
        map_variant_id="grounded_attacks.standing.forward",
        label="Grounded Attacks / Standing / Forward",
        map_family_id="grounded_attacks",
        workbook_path=GROUNDED_ATTACKS_WORKBOOK,
        sheet_name="Standing",
        png_path=(
            "IO Stick Maps/IO Stick Maps/Grounded Attacks/Maps/Without "
            "Restrictor Gate/Standing/6 - Forward.png"
        ),
        context={
            "state_group": "GROUNDED",
            "input_family": "ATTACK",
            "facing": "RIGHT",
            "source_state": "Standing",
        },
        color_label_overrides={"#000000": "No Attack"},
        png_semantic_role="semantic_source",
    ),
)


def build_left_stick_semantic_artifacts(
    source_root: Path,
    raw_to_effective: tuple[RawToEffectiveMap, ...],
    effective_outputs: tuple[EffectiveOutput, ...],
) -> dict[str, Any]:
    output_by_raw_coord = {
        (mapping.raw_x, mapping.raw_y): mapping.output_id for mapping in raw_to_effective
    }
    effective_output_by_id = {
        output.output_id: output for output in effective_outputs
    }
    rule_legends = _rule_legends(source_root)
    rule_legend_labels = _legend_labels_by_family_sheet_color(rule_legends)

    map_variants: list[dict[str, Any]] = []
    lookups: list[dict[str, Any]] = []
    fixture_results: list[dict[str, Any]] = []

    for definition in SEMANTIC_MAP_DEFINITIONS:
        color_to_label = {
            **rule_legend_labels[(definition.map_family_id, definition.sheet_name)],
            **definition.color_label_overrides,
        }
        map_variants.append(_map_variant(definition))
        lookup, fixture_result = _resolved_lookup(
            source_root=source_root,
            definition=definition,
            color_to_label=color_to_label,
            output_by_raw_coord=output_by_raw_coord,
            effective_output_by_id=effective_output_by_id,
        )
        if lookup is not None:
            lookups.append(lookup)
        fixture_results.append(fixture_result)

    semantic_sources = _semantic_sources(
        lookups=lookups,
        semantic_fixture_results=fixture_results,
        output_by_raw_coord=output_by_raw_coord,
        effective_output_by_id=effective_output_by_id,
    )
    semantic_memberships = _semantic_memberships(
        lookups=lookups,
        semantic_fixture_results=fixture_results,
    )
    for variant, lookup, source in build_frame_one_special_maps(
        source_root, output_by_raw_coord, effective_output_by_id
    ):
        map_variants.append(variant)
        lookups.append(lookup)
        semantic_sources.append(source)
        outputs_by_label: defaultdict[str, list[str]] = defaultdict(list)
        for output_id, label in lookup["outcomes_by_output_id"].items():
            outputs_by_label[label].append(output_id)
        for label, output_ids in sorted(outputs_by_label.items()):
            semantic_memberships.append(
                output_id_membership_record(
                    membership_id=f"{source['registry_id']}.{_outcome_label_membership_suffix(label)}.v1",
                    source_id=source["source_id"],
                    registry_id=source["registry_id"],
                    membership_version="v1",
                    output_ids=sorted(output_ids),
                    validation_counts=source["validation_counts"],
                    source_outcome_label=label,
                )
            )

    return {
        "rule_legends": rule_legends,
        "map_variants": map_variants,
        "resolved_outcome_lookups": lookups,
        "semantic_fixture_results": fixture_results,
        "semantic_sources": semantic_sources,
        "semantic_memberships": semantic_memberships,
        "semantic_source_candidates": _semantic_source_candidates(
            map_variants=map_variants,
            resolved_outcome_lookups=lookups,
            semantic_fixture_results=fixture_results,
            semantic_sources=semantic_sources,
            semantic_memberships=semantic_memberships,
        ),
    }


def build_left_stick_semantic_artifact_audit_report(
    *,
    dataset_id: str,
    input_source: str,
    map_variants: list[dict[str, Any]],
    resolved_outcome_lookups: list[dict[str, Any]],
    semantic_fixture_results: list[dict[str, Any]],
    semantic_sources: list[dict[str, Any]],
    semantic_memberships: list[dict[str, Any]],
    semantic_source_candidates: list[dict[str, Any]],
    effective_outputs: tuple[EffectiveOutput, ...],
) -> dict[str, Any]:
    candidate_status_counts = dict(
        sorted(Counter(candidate["candidate_status"] for candidate in semantic_source_candidates).items())
    )
    promotion_status_counts = dict(
        sorted(Counter(candidate["promotion_status"] for candidate in semantic_source_candidates).items())
    )

    promoted_source = next(
        (
            source
            for source in semantic_sources
            if source["registry_id"] == NO_SMASH_SEMANTIC_REGISTRY_ID
            and source["source_id"] == NO_SMASH_SEMANTIC_SOURCE_ID
        ),
        None,
    )
    promoted_membership = next(
        (
            membership
            for membership in semantic_memberships
            if membership["membership_id"] == NO_SMASH_MEMBERSHIP_ID
        ),
        None,
    )

    known_effective_output_ids = {
        output.output_id for output in effective_outputs
    }
    promoted_source_keys = sorted(
        (
            {
                "registry_id": source["registry_id"],
                "source_id": source["source_id"],
            }
            for source in semantic_sources
        ),
        key=lambda entry: (entry["registry_id"], entry["source_id"]),
    )
    promoted_source_keys_sha256 = hashlib.sha256(
        "\n".join(
            f"{entry['registry_id']}:{entry['source_id']}"
            for entry in promoted_source_keys
        ).encode("utf-8")
    ).hexdigest()
    promoted_membership_ids = sorted(
        membership["membership_id"] for membership in semantic_memberships
    )
    promoted_membership_ids_sha256 = hashlib.sha256(
        "\n".join(promoted_membership_ids).encode("utf-8")
    ).hexdigest()
    invariant_results = _semantic_artifact_audit_invariant_results(
        map_variants=map_variants,
        resolved_outcome_lookups=resolved_outcome_lookups,
        semantic_fixture_results=semantic_fixture_results,
        semantic_sources=semantic_sources,
        semantic_memberships=semantic_memberships,
        semantic_source_candidates=semantic_source_candidates,
        known_effective_output_ids=known_effective_output_ids,
    )

    return {
        "artifact_version": SEMANTIC_ARTIFACT_AUDIT_VERSION,
        "dataset_id": dataset_id,
        "input_source": input_source,
        "promoted_semantic_source_count": len(semantic_sources),
        "promoted_semantic_membership_count": len(semantic_memberships),
        "candidate_count": len(semantic_source_candidates),
        "candidate_status_counts": candidate_status_counts,
        "promotion_status_counts": promotion_status_counts,
        "promoted_source_keys": promoted_source_keys,
        "promoted_source_keys_sha256": promoted_source_keys_sha256,
        "promoted_membership_ids_sha256": promoted_membership_ids_sha256,
        "no_smash_baseline": {
            "registry_id": NO_SMASH_SEMANTIC_REGISTRY_ID,
            "source_id": NO_SMASH_SEMANTIC_SOURCE_ID,
            "membership_id": NO_SMASH_MEMBERSHIP_ID,
            "output_id_count": (
                promoted_membership["output_id_count"]
                if promoted_membership is not None
                else None
            ),
            "validation_counts": (
                promoted_source["validation_counts"]
                if promoted_source is not None
                else None
            ),
        },
        "artifact_presence": {
            "map_variants": len(map_variants) > 0,
            "resolved_outcome_lookups": len(resolved_outcome_lookups) > 0,
            "semantic_fixture_results": len(semantic_fixture_results) > 0,
            "semantic_sources": len(semantic_sources) > 0,
            "semantic_memberships": len(semantic_memberships) > 0,
            "semantic_source_candidates": len(semantic_source_candidates) > 0,
        },
        "invariant_results": invariant_results,
        "notes": [
            "Deterministic inspection artifact for human audit and future Codex checks.",
            "Audit report is non-authoritative and does not promote semantic sources or memberships.",
            "Any future promotion requires explicit domain/source-authority approval.",
        ],
    }


def _semantic_sources(
    *,
    lookups: list[dict[str, Any]],
    semantic_fixture_results: list[dict[str, Any]],
    output_by_raw_coord: dict[tuple[int, int], str],
    effective_output_by_id: dict[str, EffectiveOutput],
) -> list[dict[str, Any]]:
    lookup_by_map_variant_id = {
        lookup["map_variant_id"]: lookup for lookup in lookups
    }
    fixture_by_map_variant_id = {
        fixture["map_variant_id"]: fixture for fixture in semantic_fixture_results
    }

    sources = [
        {
            "source_id": NO_SMASH_SEMANTIC_SOURCE_ID,
            "registry_id": NO_SMASH_SEMANTIC_REGISTRY_ID,
            "source_kind": NO_SMASH_SOURCE_KIND,
            "requirement_label": "No-smash validated semantic exclusion",
            "input_source": "LEFT_STICK",
            "scope": "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK",
            "context": "standing_neutral_grounded_attack",
            "authority_kind": "rule_compiled_semantic_lookup",
            "validation_status": "exact_clean_fixture_match",
            "source_authority": "workbook_rules_and_labels",
            "source_label_authority": "workbook_labels",
            "source_workbook": "Grounded Attacks / Values & Maps.xlsx",
            "source_sheet": "Standing",
            "source_variant": "5 - Neutral",
            "map_variant_id": "grounded_attacks.standing.neutral",
            "map_variant_label": "Standing / 5 - Neutral",
            "map_variant_header": "5 - Neutral",
            "validation_fixture_path": (
                "Grounded Attacks / Maps / Without Restrictor Gate / Standing / 5 - Neutral.png"
            ),
            "limitations": [
                (
                    "No-smash semantic exclusion is app-local and context-bound to "
                    "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK."
                ),
                (
                    "No-smash excludes source-backed smash outcomes only; it is not "
                    "a no-strong-input threshold predicate."
                ),
                (
                    "Semantic membership artifact transports the accepted output_id set; "
                    "workbook/rule-compiled validation remains the semantic authority."
                ),
            ],
            "validation_counts": {
                **NO_SMASH_VALIDATION_COUNTS,
            },
            "raw_override_summary": {
                "raw_center_override": {
                    "raw_x": 128,
                    "raw_y": 128,
                    "effective_x": 0,
                    "effective_y": 0,
                    "override_source_label": "No Attack",
                    "output_equivalence_majority_source_label": "Jab",
                    "note": (
                        "Exact raw center is No Attack in the clean fixture, while the broader "
                        "effective (0,0) output-equivalence class is majority Jab."
                    ),
                }
            },
        }
    ]

    for definition in MOVEMENT_SEMANTIC_SOURCES:
        map_variant_id = definition["map_variant_id"]
        lookup = lookup_by_map_variant_id.get(map_variant_id)
        fixture_result = fixture_by_map_variant_id.get(map_variant_id)
        if lookup is None:
            raise ValueError(
                f"Missing {map_variant_id} lookup required for movement semantic source promotion."
            )
        if fixture_result is None:
            raise ValueError(
                f"Missing {map_variant_id} semantic fixture result required for movement semantic source promotion."
            )
        validation_counts = _validation_counts_from_lookup_and_fixture(
            lookup=lookup,
            fixture_result=fixture_result,
        )
        sources.append(
            {
                "source_id": definition["source_id"],
                "registry_id": definition["registry_id"],
                "source_kind": RESOLVED_OUTCOME_MEMBERSHIP_SOURCE_KIND,
                "requirement_label": definition["requirement_label"],
                "input_source": "LEFT_STICK",
                "scope": definition["scope"],
                "context": definition["context"],
                **_source_context_metadata(definition),
                "authority_kind": "rule_compiled_semantic_lookup",
                "validation_status": "exact_clean_fixture_match",
                "source_authority": "workbook_rules_and_labels",
                "source_label_authority": "workbook_labels",
                "source_workbook": definition["source_workbook"],
                "source_sheet": definition["source_sheet"],
                "source_variant": definition["source_variant"],
                "map_variant_id": map_variant_id,
                "map_variant_label": definition["map_variant_label"],
                "map_variant_header": definition["map_variant_header"],
                "validation_fixture_path": definition["validation_fixture_path"],
                "limitations": [
                    (
                        "Promoted as final resolved outcome memberships over output_id for "
                        f"{definition['source_state']} movement only."
                    ),
                    *(
                        [
                            (
                                "Run Off First 4F uses promoted final resolved outcome "
                                "memberships over output_id only."
                            ),
                            (
                                "Run Off First 4F stays within the Airborne source-backed "
                                "map and does not model Dashing, Dash-to-run transition "
                                "timing/history, generic stateful/frame-specific movement "
                                "logic outside the named source context, ledge-grab "
                                "behavior, or character-specific behavior."
                            ),
                            (
                                "air_context: RUN_OFF_FIRST_4F is a source qualifier under "
                                "Aerial movement, not a separate movement source state."
                            ),
                        ]
                        if definition.get("air_context") == "RUN_OFF_FIRST_4F"
                        else [
                            (
                                "Does not promote Run Off First 4F, manual movement "
                                "evidence, or stateful movement ontology."
                            )
                        ]
                    ),
                    (
                        "Outcome labels are source-backed map-variant labels only; no "
                        "no-dash/no-safe-movement abstraction is introduced in this batch."
                    ),
                    *(
                        [
                            (
                                "Teeter source maps describe final resolved outcomes within "
                                "the named Standing Teeter source context; they do not model "
                                "entering Teeter state, ledge-grab behavior, generic "
                                "edge-state behavior, Dashing, or Dash-to-run."
                            ),
                            (
                                "edge_context: TEETER is a source qualifier under Standing "
                                "movement, not a separate movement source state."
                            ),
                            (
                                "Walk / Walk - Teeter / Turnaround is an approved "
                                "Teeter-only fused label for same-color Standing source rows."
                            ),
                        ]
                        if definition["source_state"] == "Standing"
                        and definition.get("edge_context") == "TEETER"
                        else []
                    ),
                    *(
                        [
                            (
                                "Crawl max speed is a source outcome label from workbook/clean "
                                "fixture normalization, not manual speed verification."
                            )
                        ]
                        if definition["source_state"] == "Crouching"
                        else []
                    ),
                    *(
                        [
                            (
                                "Walking edge source maps describe final resolved outcomes "
                                "within the named Walking edge context; they do not model "
                                "entering Walking state, ledge grab behavior, Teeter behavior, "
                                "or generic edge-state behavior outside the named source context."
                            ),
                            (
                                "edge_context: AT_EDGE is a source qualifier under Walking "
                                "movement, not a separate movement source state."
                            ),
                            (
                                "Walk / Turnaround is an approved Walking-only fused source "
                                "outcome label for same-color source rows."
                            ),
                        ]
                        if definition["source_state"] == "Walking"
                        and definition.get("edge_context") == "AT_EDGE"
                        else [
                            (
                                "Walking source maps describe final resolved outcomes within "
                                "the Walking context; they do not model entering Walking state "
                                "or edge/Teeter behavior."
                            ),
                            (
                                "Walk / Turnaround is a curated fused source outcome label for "
                                "the approved Walking non-edge #FF0000 policy."
                            ),
                        ]
                        if definition["source_state"] == "Walking"
                        else []
                    ),
                    *(
                        [
                            (
                                "Running edge source maps describe final resolved outcomes "
                                "within the Running / General (At The Edge) source context; "
                                "they do not model ledge-grab behavior, entering Running "
                                "state, dash-to-run transition/history, or generic "
                                "edge-state behavior."
                            ),
                            (
                                "edge_context: AT_EDGE is a source qualifier under Running "
                                "movement, not a separate movement source state."
                            ),
                        ]
                        if definition["source_state"] == "Running"
                        and definition.get("edge_context") == "AT_EDGE"
                        else []
                    ),
                    *(
                        [
                            (
                                "Dash-to-run source maps describe final resolved outcomes "
                                "within the named Grounded Movements / Dashing / Dash to "
                                "Run source context, frame window, tap-jump setting, and "
                                "edge qualifier only."
                            ),
                            (
                                "Dash-to-run source maps do not model generic Dashing, "
                                "generic Running, entering Dash state, run-entry history, "
                                "generic Dash-to-run behavior across all frames, "
                                "ledge-grab behavior, generic edge-state behavior outside "
                                "the named source context, C-stick behavior, Pro "
                                "Controller behavior, or character-specific behavior."
                            ),
                            (
                                "Dash-to-run source maps remain distinct from Dashing / "
                                "Dash source maps promoted for Dash contexts."
                            ),
                            *(
                                [
                                    (
                                        "edge_context: AT_EDGE is a source qualifier under "
                                        "Dashing movement, not a separate movement source state."
                                    )
                                ]
                                if definition.get("edge_context") == "AT_EDGE"
                                else []
                            ),
                        ]
                        if definition["source_state"] == "Dashing"
                        and definition.get("dash_context") == "DASH_TO_RUN"
                        else [
                            (
                                "Dashing source maps describe final resolved outcomes "
                                "within the named Dashing / Dash source context and "
                                "frame window only."
                            ),
                            (
                                "Dashing source maps do not model entering Dash state, "
                                "generic Dash behavior across all frames, Dash-to-run "
                                "transition behavior, run-entry history, ledge-grab "
                                "behavior, generic edge-state behavior outside the "
                                "named source context, or character-specific behavior."
                            ),
                            (
                                "Dashing edge source maps stay within the named Dashing / "
                                "Dash at-edge source context and frame window only."
                            ),
                            (
                                "edge_context: AT_EDGE is a source qualifier under "
                                "Dashing movement, not a separate movement source state."
                            ),
                        ]
                        if definition["source_state"] == "Dashing"
                        and definition.get("edge_context") == "AT_EDGE"
                        else []
                    ),
                    *(
                        [
                            (
                                "Dashing source maps describe final resolved outcomes "
                                "within the named Dashing / Dash source context and "
                                "frame window only."
                            ),
                            (
                                "Dashing source maps do not model entering Dash state, "
                                "generic Dash behavior across all frames, Dash-to-run "
                                "transition behavior, run-entry history, ledge-grab "
                                "behavior, generic edge-state behavior outside the "
                                "named source context, or character-specific behavior."
                            ),
                            (
                                "Non-edge Dashing source maps remain distinct from the "
                                "Dashing edge source maps promoted for at-edge contexts."
                            ),
                        ]
                        if definition["source_state"] == "Dashing"
                        and definition.get("dash_context") == "DASH"
                        and definition.get("edge_context") != "AT_EDGE"
                        else []
                    ),
                ],
                "validation_counts": validation_counts,
                "raw_override_summary": _raw_override_summary_from_lookup(
                    lookup=lookup,
                    output_by_raw_coord=output_by_raw_coord,
                    effective_output_by_id=effective_output_by_id,
                ),
            }
        )

    for definition in GROUNDED_ATTACK_MEMBERSHIP_SEMANTIC_SOURCES:
        map_variant_id = definition["map_variant_id"]
        lookup = lookup_by_map_variant_id.get(map_variant_id)
        fixture_result = fixture_by_map_variant_id.get(map_variant_id)
        if lookup is None:
            raise ValueError(
                f"Missing {map_variant_id} lookup required for grounded attack semantic source promotion."
            )
        if fixture_result is None:
            raise ValueError(
                f"Missing {map_variant_id} semantic fixture result required for grounded attack semantic source promotion."
            )
        validation_counts = _validation_counts_from_lookup_and_fixture(
            lookup=lookup,
            fixture_result=fixture_result,
        )
        sources.append(
            {
                "source_id": definition["source_id"],
                "registry_id": definition["registry_id"],
                "source_kind": RESOLVED_OUTCOME_MEMBERSHIP_SOURCE_KIND,
                "requirement_label": definition["requirement_label"],
                "input_source": "LEFT_STICK",
                "scope": definition["scope"],
                "context": definition["context"],
                "authority_kind": "rule_compiled_semantic_lookup",
                "validation_status": "exact_clean_fixture_match",
                "source_authority": "workbook_rules_and_labels",
                "source_label_authority": "workbook_labels",
                "source_workbook": definition["source_workbook"],
                "source_sheet": definition["source_sheet"],
                "source_variant": definition["source_variant"],
                "map_variant_id": map_variant_id,
                "map_variant_label": definition["map_variant_label"],
                "map_variant_header": definition["map_variant_header"],
                "validation_fixture_path": definition["validation_fixture_path"],
                "limitations": [
                    (
                        "Promoted as final resolved outcome memberships over output_id for "
                        "Grounded Attacks / Standing / 6 - Forward / LEFT_STICK."
                    ),
                    (
                        "No-smash remains a separate validated semantic exclusion scoped to "
                        "Grounded Attacks / Standing / 5 - Neutral / LEFT_STICK."
                    ),
                    (
                        "No-strong-input remains a conservative threshold/catalog predicate, "
                        "not final semantic outcome truth."
                    ),
                ],
                "validation_counts": validation_counts,
                "raw_override_summary": _raw_override_summary_from_lookup(
                    lookup=lookup,
                    output_by_raw_coord=output_by_raw_coord,
                    effective_output_by_id=effective_output_by_id,
                ),
            }
        )

    return sources


def _source_context_metadata(definition: dict[str, str]) -> dict[str, str]:
    metadata_keys = ("dash_context", "air_context", "frame_window", "tap_jump")
    metadata = {
        key: definition[key]
        for key in metadata_keys
        if key in definition
    }
    edge_context = definition.get("edge_context")
    if edge_context is not None and edge_context != "NONE":
        metadata["edge_context"] = edge_context
    return metadata


def _semantic_memberships(
    *, lookups: list[dict[str, Any]], semantic_fixture_results: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    lookup_by_map_variant_id = {
        lookup["map_variant_id"]: lookup for lookup in lookups
    }
    fixture_by_map_variant_id = {
        fixture["map_variant_id"]: fixture for fixture in semantic_fixture_results
    }
    memberships: list[dict[str, Any]] = []

    # The clean fixture-resolved lookup is an intermediate carrier here, not the
    # semantic authority. Tests compare the emitted membership against the
    # accepted app-local rule-compiled no-smash derivation over the real dataset.
    neutral_lookup = lookup_by_map_variant_id.get("grounded_attacks.standing.neutral")
    if neutral_lookup is None:
        raise ValueError(
            "Missing grounded_attacks.standing.neutral lookup required for no-smash "
            "semantic membership generation."
        )

    neutral_outcomes_by_output_id: dict[str, str] = neutral_lookup["outcomes_by_output_id"]
    no_smash_output_ids = sorted(
        output_id
        for output_id, source_label in neutral_outcomes_by_output_id.items()
        if source_label in NO_SMASH_EXCLUDED_SOURCE_LABELS
    )
    memberships.append(
        output_id_membership_record(
            membership_id=NO_SMASH_MEMBERSHIP_ID,
            source_id=NO_SMASH_SEMANTIC_SOURCE_ID,
            registry_id=NO_SMASH_SEMANTIC_REGISTRY_ID,
            membership_version=NO_SMASH_MEMBERSHIP_VERSION,
            output_ids=no_smash_output_ids,
            validation_counts={**NO_SMASH_VALIDATION_COUNTS},
        )
    )

    for definition in PROMOTED_RESOLVED_OUTCOME_MEMBERSHIP_SOURCES:
        map_variant_id = definition["map_variant_id"]
        lookup = lookup_by_map_variant_id.get(map_variant_id)
        fixture_result = fixture_by_map_variant_id.get(map_variant_id)
        if lookup is None:
            raise ValueError(
                f"Missing {map_variant_id} lookup required for promoted resolved outcome membership generation."
            )
        if fixture_result is None:
            raise ValueError(
                f"Missing {map_variant_id} semantic fixture result required for promoted resolved outcome membership generation."
            )
        validation_counts = _validation_counts_from_lookup_and_fixture(
            lookup=lookup,
            fixture_result=fixture_result,
        )

        output_ids_by_outcome_label: defaultdict[str, list[str]] = defaultdict(list)
        groups = lookup.get("outcome_groups", {})
        for output_id, region in lookup["outcomes_by_output_id"].items():
            for outcome_label in groups.get(region, [region]):
                output_ids_by_outcome_label[outcome_label].append(output_id)

        for outcome_label in sorted(output_ids_by_outcome_label):
            output_ids = sorted(output_ids_by_outcome_label[outcome_label])
            memberships.append(
                output_id_membership_record(
                    membership_id=(
                        f"{definition['registry_id']}."
                        f"{_outcome_label_membership_suffix(outcome_label)}.v1"
                    ),
                    source_id=definition["source_id"],
                    registry_id=definition["registry_id"],
                    membership_version="v1",
                    output_ids=output_ids,
                    validation_counts=validation_counts,
                    source_outcome_label=outcome_label,
                )
            )

    return memberships


def _validation_counts_from_lookup_and_fixture(
    *, lookup: dict[str, Any], fixture_result: dict[str, Any]
) -> dict[str, Any]:
    inspected_output_id_count = len(lookup["outcomes_by_output_id"])
    deterministic_by_output_id = bool(fixture_result["deterministic_by_output_id"])
    mismatched_output_id_count = 0 if deterministic_by_output_id else inspected_output_id_count
    return {
        "inspected_output_id_count": inspected_output_id_count,
        "matched_output_id_count": inspected_output_id_count - mismatched_output_id_count,
        "mismatched_output_id_count": mismatched_output_id_count,
        "deterministic_by_output_id": deterministic_by_output_id,
        "raw_override_count": fixture_result["raw_override_count"],
    }


def _raw_override_summary_from_lookup(
    *,
    lookup: dict[str, Any],
    output_by_raw_coord: dict[tuple[int, int], str],
    effective_output_by_id: dict[str, EffectiveOutput],
) -> dict[str, Any]:
    overrides = lookup.get("raw_overrides", [])
    if len(overrides) != 1:
        raise ValueError(
            "Movement semantic source promotion requires exactly one raw override entry "
            f"for {lookup['map_variant_id']}; found {len(overrides)}."
        )

    raw_override = overrides[0]
    raw_coord = (raw_override["raw_x"], raw_override["raw_y"])
    output_id = output_by_raw_coord.get(raw_coord)
    if output_id is None:
        raise ValueError(
            f"Raw override {raw_coord} has no output_id mapping in {lookup['map_variant_id']}."
        )
    effective_output = effective_output_by_id.get(output_id)
    if effective_output is None:
        raise ValueError(
            f"Raw override output_id {output_id} missing effective output metadata."
        )
    majority_source_label = lookup["outcomes_by_output_id"][output_id]

    return {
        "raw_center_override": {
            "raw_x": raw_override["raw_x"],
            "raw_y": raw_override["raw_y"],
            "effective_x": effective_output.effective_x,
            "effective_y": effective_output.effective_y,
            "override_source_label": raw_override["outcome_label"],
            "output_equivalence_majority_source_label": majority_source_label,
            "note": (
                f"Exact raw center is {raw_override['outcome_label']} in the clean fixture, "
                f"while the broader effective ({effective_output.effective_x},"
                f"{effective_output.effective_y}) output-equivalence class is majority "
                f"{majority_source_label}."
            ),
        }
    }


def output_id_membership_record(
    *,
    membership_id: str,
    source_id: str,
    registry_id: str,
    membership_version: str,
    output_ids: list[str],
    validation_counts: dict[str, Any],
    source_outcome_label: str | None = None,
) -> dict[str, Any]:
    membership: dict[str, Any] = {
        "membership_id": membership_id,
        "source_id": source_id,
        "registry_id": registry_id,
        "input_source": "LEFT_STICK",
        "membership_kind": "output_id_set",
        "membership_version": membership_version,
        "output_ids": output_ids,
        "output_id_count": len(output_ids),
        "output_ids_sha256": hashlib.sha256(
            "\n".join(output_ids).encode("utf-8")
        ).hexdigest(),
        "source_artifact": {
            "artifact": "semantic_sources.left_stick.json",
            "source_id": source_id,
            "registry_id": registry_id,
        },
        "validation_counts": validation_counts,
    }
    if source_outcome_label is not None:
        membership["source_outcome_label"] = source_outcome_label
    return membership


def _outcome_label_membership_suffix(outcome_label: str) -> str:
    slug = outcome_label.lower().replace("-", "_").replace(" ", "_")
    while "__" in slug:
        slug = slug.replace("__", "_")
    return f"{slug}_output_ids"


def _semantic_source_candidates(
    *,
    map_variants: list[dict[str, Any]],
    resolved_outcome_lookups: list[dict[str, Any]],
    semantic_fixture_results: list[dict[str, Any]],
    semantic_sources: list[dict[str, Any]],
    semantic_memberships: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    lookup_by_map_variant_id = {
        lookup["map_variant_id"]: lookup for lookup in resolved_outcome_lookups
    }
    fixture_by_map_variant_id = {
        fixture["map_variant_id"]: fixture for fixture in semantic_fixture_results
    }
    memberships_by_source_id: defaultdict[str, list[dict[str, Any]]] = defaultdict(list)
    for membership in semantic_memberships:
        memberships_by_source_id[membership["source_id"]].append(membership)
    promoted_source_by_map_variant_id = {
        source["map_variant_id"]: source for source in semantic_sources
    }

    candidates: list[dict[str, Any]] = []
    for map_variant in map_variants:
        map_variant_id = map_variant["map_variant_id"]
        promoted_source = promoted_source_by_map_variant_id.get(map_variant_id)
        fixture_result = fixture_by_map_variant_id.get(map_variant_id)

        candidate: dict[str, Any] = {
            "candidate_id": f"candidate.{map_variant_id}.v1",
            "candidate_status": "unreviewed",
            "promotion_status": (
                "currently_promoted_reference"
                if promoted_source is not None
                else "not_promoted"
            ),
            "map_variant_id": map_variant_id,
            "map_family_id": map_variant["map_family_id"],
            "map_variant_label": map_variant["label"],
            "input_source": map_variant["input_source"],
            "context": map_variant["context"],
            "source_authority_observed": map_variant["source_authority"],
            "resolved_lookup_available": map_variant_id in lookup_by_map_variant_id,
            "notes": [
                "Candidate inventory is review-only and non-promoting.",
                (
                    "Unpromoted candidates intentionally omit requirement-facing "
                    "registry/source identifiers."
                    if promoted_source is None
                    else (
                        "Already promoted semantic source included as current baseline "
                        "reference only."
                    )
                ),
            ],
        }

        if "png_role" in map_variant:
            candidate["png_role"] = map_variant["png_role"]
        if "semantic_lookup_policy" in map_variant:
            candidate["semantic_lookup_policy"] = map_variant["semantic_lookup_policy"]
        if fixture_result is not None:
            candidate["fixture_result_summary"] = {
                "compared_pixels": fixture_result["compared_pixels"],
                "mismatched_pixels": fixture_result["mismatched_pixels"],
                "deterministic_by_output_id": fixture_result[
                    "deterministic_by_output_id"
                ],
                "raw_override_count": fixture_result["raw_override_count"],
                "semantic_extraction_allowed": fixture_result[
                    "semantic_extraction_allowed"
                ],
                "strategy": fixture_result["strategy"],
            }

        if promoted_source is not None:
            promoted_reference: dict[str, str] = {
                "source_id": promoted_source["source_id"],
                "registry_id": promoted_source["registry_id"],
            }
            promoted_memberships = memberships_by_source_id.get(
                promoted_source["source_id"], []
            )
            if len(promoted_memberships) == 1:
                promoted_reference["membership_id"] = promoted_memberships[0][
                    "membership_id"
                ]
            candidate["promoted_source_reference"] = promoted_reference

        candidates.append(candidate)

    return candidates


def _rule_legends(source_root: Path) -> list[dict[str, Any]]:
    entries = []
    seen = set()
    for definition in SEMANTIC_MAP_DEFINITIONS:
        key = (definition.workbook_path, definition.sheet_name, definition.map_family_id)
        if key in seen:
            continue
        seen.add(key)
        entries.extend(
            asdict(entry)
            for entry in extract_workbook_legend(
                source_root / definition.workbook_path,
                definition.sheet_name,
                map_family_id=definition.map_family_id,
            )
        )
    return entries


def _semantic_artifact_audit_invariant_results(
    *,
    map_variants: list[dict[str, Any]],
    resolved_outcome_lookups: list[dict[str, Any]],
    semantic_fixture_results: list[dict[str, Any]],
    semantic_sources: list[dict[str, Any]],
    semantic_memberships: list[dict[str, Any]],
    semantic_source_candidates: list[dict[str, Any]],
    known_effective_output_ids: set[str],
) -> list[dict[str, str]]:
    map_variant_ids = {variant["map_variant_id"] for variant in map_variants}
    fixture_by_map_variant_id = {
        fixture["map_variant_id"]: fixture for fixture in semantic_fixture_results
    }
    promotion_status_counts = Counter(
        candidate["promotion_status"] for candidate in semantic_source_candidates
    )

    known_sources_by_key = {
        (source["registry_id"], source["source_id"]) for source in semantic_sources
    }
    no_smash_source = next(
        (
            source
            for source in semantic_sources
            if source["registry_id"] == NO_SMASH_SEMANTIC_REGISTRY_ID
            and source["source_id"] == NO_SMASH_SEMANTIC_SOURCE_ID
        ),
        None,
    )
    no_smash_membership = next(
        (
            membership
            for membership in semantic_memberships
            if membership["membership_id"] == NO_SMASH_MEMBERSHIP_ID
        ),
        None,
    )

    def check(
        check_id: str, condition: bool, pass_message: str, fail_message: str
    ) -> dict[str, str]:
        return {
            "check_id": check_id,
            "status": "passed" if condition else "failed",
            "message": pass_message if condition else fail_message,
        }

    fixture_summary_matches = True
    variants_by_id = {variant["map_variant_id"]: variant for variant in map_variants}
    lookups_by_id = {lookup["map_variant_id"]: lookup for lookup in resolved_outcome_lookups}
    sources_by_variant = {source["map_variant_id"]: source for source in semantic_sources}
    for candidate in semantic_source_candidates:
        map_id = candidate["map_variant_id"]
        summary = candidate.get("fixture_result_summary")
        fixture = fixture_by_map_variant_id.get(map_id)
        if (
            map_id in FRAME_ONE_SPECIAL_MAPS
            or candidate.get("source_authority_observed") == "OWNER_APPROVED_RULE"
        ):
            if (
                summary is None
                and fixture is None
                and special_rule_provenance_matches(
                    candidate, variants_by_id.get(map_id), lookups_by_id.get(map_id),
                    sources_by_variant.get(map_id), known_effective_output_ids,
                )
            ):
                continue
            fixture_summary_matches = False
            break
        if summary is None or fixture is None:
            fixture_summary_matches = False
            break
        if (
            summary["compared_pixels"] != fixture["compared_pixels"]
            or summary["mismatched_pixels"] != fixture["mismatched_pixels"]
            or summary["deterministic_by_output_id"] != fixture["deterministic_by_output_id"]
            or summary["raw_override_count"] != fixture["raw_override_count"]
            or summary["semantic_extraction_allowed"]
            != fixture["semantic_extraction_allowed"]
            or summary["strategy"] != fixture["strategy"]
        ):
            fixture_summary_matches = False
            break

    membership_output_ids = [
        output_id
        for membership in semantic_memberships
        for output_id in membership["output_ids"]
    ]
    unknown_membership_output_ids = sorted(
        {
            output_id
            for output_id in membership_output_ids
            if output_id not in known_effective_output_ids
        }
    )
    promoted_candidate_source_keys = {
        (reference.get("registry_id"), reference.get("source_id"))
        for candidate in semantic_source_candidates
        for reference in (candidate.get("promoted_source_reference"),)
        if candidate["promotion_status"] == "currently_promoted_reference"
        and isinstance(reference, dict)
        and isinstance(reference.get("registry_id"), str)
        and isinstance(reference.get("source_id"), str)
    }
    expected_promoted_candidate_count = EXPECTED_PROMOTED_SEMANTIC_SOURCE_COUNT
    expected_not_promoted_candidate_count = max(
        len(semantic_source_candidates) - expected_promoted_candidate_count, 0
    )
    membership_ids = [membership["membership_id"] for membership in semantic_memberships]
    known_resolved_membership_source_ids = {
        *(source["source_id"] for source in PROMOTED_RESOLVED_OUTCOME_MEMBERSHIP_SOURCES),
        *(source_id for _, source_id in FRAME_ONE_SPECIAL_SOURCE_KEYS.values()),
    }

    return [
        check(
            "promoted_semantic_source_count_matches_expected_baseline",
            len(semantic_sources) == EXPECTED_PROMOTED_SEMANTIC_SOURCE_COUNT,
            (
                "Promoted semantic source count matches expected baseline "
                f"{EXPECTED_PROMOTED_SEMANTIC_SOURCE_COUNT}."
            ),
            (
                "Expected "
                f"{EXPECTED_PROMOTED_SEMANTIC_SOURCE_COUNT} promoted semantic sources; "
                f"found {len(semantic_sources)}."
            ),
        ),
        check(
            "promoted_semantic_membership_count_matches_expected_baseline",
            len(semantic_memberships) == EXPECTED_PROMOTED_SEMANTIC_MEMBERSHIP_COUNT,
            (
                "Promoted semantic membership count matches expected baseline "
                f"{EXPECTED_PROMOTED_SEMANTIC_MEMBERSHIP_COUNT}."
            ),
            (
                "Expected "
                f"{EXPECTED_PROMOTED_SEMANTIC_MEMBERSHIP_COUNT} promoted semantic memberships; "
                f"found {len(semantic_memberships)}."
            ),
        ),
        check(
            "promoted_semantic_source_ids_match_expected_baseline",
            known_sources_by_key == PROMOTED_SEMANTIC_SOURCE_KEYS,
            "Promoted semantic source registry/source IDs match expected baseline set.",
            "Promoted semantic source registry/source IDs drifted from expected baseline set.",
        ),
        check(
            "no_smash_ids_match_expected_baseline",
            (
                no_smash_source is not None
                and no_smash_membership is not None
                and no_smash_membership["registry_id"] == NO_SMASH_SEMANTIC_REGISTRY_ID
                and no_smash_membership["source_id"] == NO_SMASH_SEMANTIC_SOURCE_ID
            ),
            "No-smash registry/source/membership identifiers match expected baseline IDs.",
            "No-smash baseline IDs do not match expected promoted constants.",
        ),
        check(
            "no_smash_output_id_count_expected",
            no_smash_membership is not None
            and no_smash_membership["output_id_count"] == NO_SMASH_OUTPUT_ID_COUNT,
            f"No-smash output_id_count matches expected {NO_SMASH_OUTPUT_ID_COUNT}.",
            (
                f"No-smash output_id_count mismatch; expected {NO_SMASH_OUTPUT_ID_COUNT}, "
                f"found {no_smash_membership['output_id_count'] if no_smash_membership else None}."
            ),
        ),
        check(
            "no_smash_validation_counts_expected",
            no_smash_source is not None
            and no_smash_source["validation_counts"] == NO_SMASH_VALIDATION_COUNTS
            and no_smash_membership is not None
            and no_smash_membership["validation_counts"] == NO_SMASH_VALIDATION_COUNTS,
            "No-smash validation counts match expected deterministic baseline values.",
            "No-smash validation counts differ from expected baseline values.",
        ),
        check(
            "candidate_count_matches_map_variant_count",
            len(semantic_source_candidates) == len(map_variants),
            "Candidate count matches map variant count.",
            (
                "Candidate count does not match map variant count: "
                f"{len(semantic_source_candidates)} vs {len(map_variants)}."
            ),
        ),
        check(
            "candidate_currently_promoted_reference_count_matches_expected_baseline",
            promotion_status_counts.get("currently_promoted_reference", 0)
            == expected_promoted_candidate_count,
            (
                "Candidate currently_promoted_reference count matches expected baseline "
                f"{expected_promoted_candidate_count}."
            ),
            (
                "Expected "
                f"{expected_promoted_candidate_count} currently_promoted_reference candidates; found "
                f"{promotion_status_counts.get('currently_promoted_reference', 0)}."
            ),
        ),
        check(
            "candidate_non_promoted_statuses_are_not_promoted",
            promotion_status_counts.get("not_promoted", 0)
            == expected_not_promoted_candidate_count,
            "All non-promoted candidates are marked not_promoted.",
            "One or more non-promoted candidates use an unexpected promotion_status.",
        ),
        check(
            "candidate_promoted_references_match_expected_promoted_sources",
            promoted_candidate_source_keys == PROMOTED_SEMANTIC_SOURCE_KEYS,
            "Promoted candidate references match the promoted semantic source baseline set.",
            "Promoted candidate references do not match the promoted semantic source baseline set.",
        ),
        check(
            "unpromoted_candidates_have_no_promoted_source_reference",
            all(
                candidate["promotion_status"] != "not_promoted"
                or "promoted_source_reference" not in candidate
                for candidate in semantic_source_candidates
            ),
            "Unpromoted candidates omit promoted_source_reference.",
            "Found unpromoted candidate with promoted_source_reference set.",
        ),
        check(
            "candidate_map_variant_ids_known",
            all(
                candidate["map_variant_id"] in map_variant_ids
                for candidate in semantic_source_candidates
            ),
            "Every candidate references a known map_variant_id.",
            "One or more candidates reference unknown map_variant_id values.",
        ),
        check(
            "candidate_fixture_summaries_match_fixture_results",
            fixture_summary_matches,
            "Fixture-backed candidates match semantic_fixture_results and approved rule candidates have rule provenance.",
            "Candidate fixture summary mismatch detected against semantic_fixture_results.",
        ),
        check(
            "candidate_ids_unique",
            len(
                {candidate["candidate_id"] for candidate in semantic_source_candidates}
            )
            == len(semantic_source_candidates),
            "Candidate IDs are unique.",
            "Duplicate candidate_id values found in semantic_source_candidates.",
        ),
        check(
            "semantic_source_registry_source_ids_unique",
            len({source["registry_id"] for source in semantic_sources}) == len(semantic_sources)
            and len({source["source_id"] for source in semantic_sources})
            == len(semantic_sources)
            and len(known_sources_by_key) == len(semantic_sources),
            "Semantic source registry_id/source_id values are unique.",
            "Duplicate semantic source registry_id/source_id values found.",
        ),
        check(
            "semantic_membership_ids_unique",
            len(set(membership_ids)) == len(membership_ids),
            "Semantic membership IDs are unique.",
            "Duplicate semantic membership IDs found.",
        ),
        check(
            "semantic_membership_registry_source_pairs_known",
            all(
                (membership["registry_id"], membership["source_id"])
                in known_sources_by_key
                for membership in semantic_memberships
            ),
            "Semantic membership registry/source pairs reference promoted semantic sources.",
            "One or more semantic memberships reference unknown registry/source pairs.",
        ),
        check(
            "resolved_outcome_memberships_include_source_outcome_labels",
            all(
                membership["source_id"] not in known_resolved_membership_source_ids
                or (
                    isinstance(membership.get("source_outcome_label"), str)
                    and len(membership["source_outcome_label"]) > 0
                )
                for membership in semantic_memberships
            ),
            "Resolved-outcome semantic memberships include source_outcome_label values.",
            "One or more resolved-outcome semantic memberships are missing source_outcome_label.",
        ),
        check(
            "semantic_membership_output_ids_known_effective_output_ids",
            len(unknown_membership_output_ids) == 0,
            "Semantic membership output IDs all reference known effective outputs.",
            (
                "Semantic membership references unknown effective output IDs: "
                f"{', '.join(unknown_membership_output_ids[:3])}"
                + ("..." if len(unknown_membership_output_ids) > 3 else "")
            ),
        ),
        check(
            "resolved_outcome_lookups_present",
            len(resolved_outcome_lookups) > 0,
            "Resolved outcome lookups are present.",
            "Resolved outcome lookups are missing.",
        ),
    ]


def _legend_labels_by_family_sheet_color(
    rule_legends: list[dict[str, Any]]
) -> defaultdict[tuple[str, str], dict[str, str]]:
    labels: defaultdict[tuple[str, str], dict[str, str]] = defaultdict(dict)
    for entry in rule_legends:
        label = _normalize_legend_label(str(entry["label"]))
        if label == "Platform Drop":
            label = "Platform drop"
        if _is_category_label(label):
            continue
        labels[(entry["map_family_id"], entry["sheet_name"])][entry["color_rgb"]] = label
    return labels


def _normalize_legend_label(label: str) -> str:
    return label.lstrip("├└─ ").strip()


def _is_category_label(label: str) -> bool:
    return label == "Action" or label == label.upper()


def _map_variant(definition: SemanticMapDefinition) -> dict[str, Any]:
    semantic_lookup_policy = (
        "blocked_shadowed_png"
        if definition.png_semantic_role == "visual_artifact_shadowed"
        else "allowed"
    )
    payload: dict[str, Any] = {
        "context": definition.context,
        "dataset_id": "ssbu-13.0.1-gc-left-stick",
        "input_source": "LEFT_STICK",
        "label": definition.label,
        "map_family_id": definition.map_family_id,
        "map_variant_id": definition.map_variant_id,
        "png_paths": [definition.png_path],
        "png_role": definition.png_semantic_role,
        "sheet_name": definition.sheet_name,
        "semantic_lookup_policy": semantic_lookup_policy,
        "source_authority": "AUTHORITATIVE_WORKBOOK",
        "workbook_path": definition.workbook_path,
    }
    if definition.column_ref is not None:
        payload["column_ref"] = definition.column_ref
    return payload


def _resolved_lookup(
    *,
    source_root: Path,
    definition: SemanticMapDefinition,
    color_to_label: dict[str, str],
    output_by_raw_coord: dict[tuple[int, int], str],
    effective_output_by_id: dict[str, EffectiveOutput],
) -> tuple[dict[str, Any] | None, dict[str, Any]]:
    if definition.png_semantic_role == "visual_artifact_shadowed":
        return None, _blocked_shadowed_png_fixture_result(definition)

    image = read_png_image(source_root / definition.png_path)
    if image.width != EXPECTED_PNG_FIXTURE_SIZE or image.height != EXPECTED_PNG_FIXTURE_SIZE:
        raise ValueError(f"Semantic PNG must be 256x256: {definition.png_path}")

    outcome_by_output_color: dict[str, Counter[str]] = defaultdict(Counter)
    raw_samples: list[tuple[int, int, str, str]] = []

    for pixel_y, row in enumerate(image.pixels):
        for pixel_x, color_rgb in enumerate(row):
            if color_rgb not in color_to_label:
                raise ValueError(
                    f"{definition.png_path} has unknown color {color_rgb} at "
                    f"pixel ({pixel_x}, {pixel_y})"
                )
            raw = pixel_to_raw_coord(pixel_x, pixel_y, height=image.height)
            output_id = output_by_raw_coord[(raw.raw_x, raw.raw_y)]
            outcome_by_output_color[output_id][color_rgb] += 1
            raw_samples.append((raw.raw_x, raw.raw_y, output_id, color_rgb))

    base_color_by_output_id = {
        output_id: counter.most_common(1)[0][0]
        for output_id, counter in outcome_by_output_color.items()
    }
    overrides = [
        {
            "color_rgb": color_rgb,
            "outcome_label": color_to_label[color_rgb],
            "raw_x": raw_x,
            "raw_y": raw_y,
        }
        for raw_x, raw_y, output_id, color_rgb in raw_samples
        if color_rgb != base_color_by_output_id[output_id]
    ]
    outcomes_by_output_id = {
        output_id: color_to_label[color_rgb]
        for output_id, color_rgb in sorted(base_color_by_output_id.items())
    }
    outcomes_by_output_id = _refine_outcome_labels_for_definition(
        definition=definition,
        outcomes_by_output_id=outcomes_by_output_id,
        effective_output_by_id=effective_output_by_id,
    )

    mismatches = 0
    override_color_by_raw = {
        (override["raw_x"], override["raw_y"]): override["color_rgb"]
        for override in overrides
    }
    for raw_x, raw_y, output_id, color_rgb in raw_samples:
        reconstructed = override_color_by_raw.get(
            (raw_x, raw_y), base_color_by_output_id[output_id]
        )
        if reconstructed != color_rgb:
            mismatches += 1

    lookup: dict[str, Any] = {
        "input_source": "LEFT_STICK",
        "map_variant_id": definition.map_variant_id,
        "outcomes_by_output_id": outcomes_by_output_id,
        "strategy": "FIXTURE_EXTRACTED",
    }
    if definition.map_family_id == "aerial_movements":
        lookup["outcome_groups"] = {AIRBORNE_DEEP_LABEL: AIRBORNE_DOWN_GOALS}
    if overrides:
        lookup["raw_overrides"] = overrides

    return lookup, {
        "compared_pixels": EXPECTED_PNG_FIXTURE_SIZE * EXPECTED_PNG_FIXTURE_SIZE,
        "deterministic_by_output_id": mismatches == 0,
        "map_variant_id": definition.map_variant_id,
        "mismatched_pixels": mismatches,
        **(
            {"notes": ["Deterministic by output_id after explicit raw overrides."]}
            if overrides
            else {}
        ),
        "png_role": definition.png_semantic_role,
        "png_path": definition.png_path,
        "raw_override_count": len(overrides),
        "semantic_extraction_allowed": True,
        "strategy": "FIXTURE_EXTRACTED",
    }


def _blocked_shadowed_png_fixture_result(
    definition: SemanticMapDefinition,
) -> dict[str, Any]:
    return {
        "compared_pixels": EXPECTED_PNG_FIXTURE_SIZE * EXPECTED_PNG_FIXTURE_SIZE,
        "deterministic_by_output_id": False,
        "map_variant_id": definition.map_variant_id,
        "mismatched_pixels": 0,
        "notes": [
            "Standalone PNG classified as visual_artifact_shadowed.",
            "Semantic extraction is blocked for this fixture.",
        ],
        "png_role": definition.png_semantic_role,
        "png_path": definition.png_path,
        "raw_override_count": 0,
        "semantic_extraction_allowed": False,
        "strategy": "FIXTURE_BLOCKED_SHADOWED_PNG",
    }


def _refine_outcome_labels_for_definition(
    *,
    definition: SemanticMapDefinition,
    outcomes_by_output_id: dict[str, str],
    effective_output_by_id: dict[str, EffectiveOutput],
) -> dict[str, str]:
    if definition.map_variant_id not in {
        "grounded_attacks.standing.neutral",
        "grounded_attacks.standing.forward",
    }:
        return outcomes_by_output_id

    # Standing selects the base action. The tilt legend uses one color for
    # both angles, and F-Smash Angle is a separate map. Preserve the base
    # selected by each context, including Forward's held-stick behavior.
    refined = outcomes_by_output_id.copy()
    for output_id, label in outcomes_by_output_id.items():
        if label not in {"F-Tilt", "Upward F-Tilt", "F-Smash"}:
            continue
        output = effective_output_by_id[output_id]
        x, y = abs(output.effective_x), output.effective_y
        # Both attack_s3_stick_dir and attack_s4_stick_dir use ±0.28 radians.
        # Measure from the horizontal on either side, outside the Y deadzone.
        tilted = abs(y) >= 24 and math.atan2(abs(y), x) >= 0.28
        if label == "F-Smash":
            if tilted:
                refined[output_id] = "Upward S-Smash" if y > 0 else "Downward S-Smash"
        elif tilted:
            refined[output_id] = "Upward F-Tilt" if y > 0 else "Downward F-Tilt"
        else:
            refined[output_id] = "F-Tilt"
    return refined
