"""Bridge the existing accepted aerial evaluator to the TypeScript compiler."""

import json
import sys

from dataset_compiler.aerial_attack_selection import (
    ANGLED_COMPONENT_CUTOFF,
    FIGHTER_RULES,
    LABELS,
    RICHTER_MAX_RADIANS,
    RICHTER_MIN_RADIANS,
    resolve_outcome,
)

APPROVAL_TABLE = (
    "docs/research/AERIAL_ATTACK_SELECTION_FRAME_ONE_APPROVAL_2026-12-05.md"
    "#accepted-effective-output-replay"
)


def evaluate(pairs):
    projections = []
    for rule in FIGHTER_RULES:
        richter = rule.fighter == "Richter"
        prefix = f"aerial_attack_selection.{rule.fighter.lower()}.established_fall_frame_one"
        priorities = {"nair": 0, "up_air": 2 if richter else 1,
                      "dair": 2 if richter else 1, rule.horizontal_key: 3 if richter else 2}
        if richter:
            priorities["angled_fair_bair"] = 1
        projections.append({
            "fighter": rule.fighter,
            "rules": [{
                "rule_id": f"{prefix}.{key}",
                "label": LABELS[key],
                "priority_index": index,
                "branch": key,
                "source_ref": APPROVAL_TABLE,
                "source_rows": [],
            } for key, index in priorities.items()],
            "winners": [f"{prefix}.{resolve_outcome(rule, x, y)}" for x, y in pairs],
            **({"inferredAngleBand": {
                "origin": "INFERRED",
                "minimum_inclusive_rad": RICHTER_MIN_RADIANS,
                "maximum_inclusive_rad": RICHTER_MAX_RADIANS,
                "component_exclusive_min": ANGLED_COMPONENT_CUTOFF,
            }} if richter else {}),
        })
    return projections


if __name__ == "__main__":
    json.dump(evaluate(json.load(sys.stdin)), sys.stdout)
