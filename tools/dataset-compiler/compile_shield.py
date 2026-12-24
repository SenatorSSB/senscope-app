"""Compile or verify the standalone D-096 numerical LEFT_STICK shield dataset."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BASE = "ssbu-13.0.1-gc-left-stick"
DATASET = "ssbu-13.0.1-gc-shield"
ARTIFACT = ROOT / "data/compiled" / DATASET / "shield.left.v1.json"
ADOPTION = "docs/research/ultimate-20261214/pikachu-shield/boundaries/adoption.md"
ADOPTION_SHA = "b3a3e76eb0b11773fdf1aec0b49f744645b54817203f33f026cd918b3849e3e4"
PINS = {
    "effective_outputs": "fd7e808f9b0d1896cd2c513b3ef3c8a21e3f948d8ec9fcd357ef3ddc50bf1e1f",
    "raw_to_effective": "3bff957bb49851b785b0b78a4f41d1a9953aa062a9d510b9e56b8c72e9043a58",
    "effective_equivalence": "33c48a816ab19394bf69bcf22a7d3153a246359cdf87899c7d682783c6717093",
}
PREFIX = "shield.left.v1."
REGIONS = ("neither", "horizontal_only", "downward_only", "both")
# Each interval is closed. Index by mask with horizontal bit 1 and downward bit 2.
X = ("absX", 84, 120)
Y = ("y", -120, -84)
NO_X = ("absX", 0, 83)
NO_Y = ("y", -83, 120)
RULES = {
    "horizontal": ("Horizontal threshold", (X,), 2548, 30796),
    "downward": ("Downward threshold", (Y,), 1274, 15526),
    "exclude_horizontal": ("Exclude horizontal threshold", (NO_X,), 7693, 34740),
    "exclude_downward": ("Exclude downward threshold", (NO_Y,), 8967, 50010),
    "horizontal_only": ("Horizontal only", (X, NO_Y), 2456, 27447),
    "downward_only": ("Downward only", (NO_X, Y), 1182, 12177),
    "both": ("Both thresholds", (X, Y), 92, 3349),
    "neither": ("Neither threshold", (NO_X, NO_Y), 6511, 22563),
}


def checked(path, expected):
    data = path.read_bytes()
    if sha256(data).hexdigest() != expected:
        raise ValueError(f"Unrecognized shield input: {path.name}")
    return data


def table(name):
    path = ROOT / "data/compiled" / BASE / f"{name}.left_stick.json"
    obj = json.loads(checked(path, PINS[name]))
    if obj["dataset_id"] != BASE or obj["input_source"] != "LEFT_STICK":
        raise ValueError(f"Wrong geometry: {name}")
    return obj[name]


def geometry():
    pairs = {r["output_id"]: (r["effective_x"], r["effective_y"])
             for r in table("effective_outputs")}
    weights = Counter(r["output_id"] for r in table("raw_to_effective"))
    inverse = {r["output_id"]: len(r["raw_sources"]) for r in table("effective_equivalence")}
    if (len(pairs) != 10241 or sum(weights.values()) != 65536
            or weights.keys() != pairs.keys() or dict(weights) != inverse):
        raise ValueError("Incomplete measured conversion or equivalence")
    return pairs, weights


def compile_bytes():
    # Keep the original decision digest in the artifact. Verify the distributed excerpt here.
    checked(ROOT / ADOPTION, "9d7989e92deb515f40337b621ab997821bfade40cd1f8b088ed6ff5e09aa4525")
    pairs, weights = geometry()
    memberships = {}
    for key, (label, rules, expected_ids, expected_raw) in RULES.items():
        ids = sorted(i for i, (x, y) in pairs.items()
                     if all(lo <= (abs(x) if metric == "absX" else y) <= hi
                            for metric, lo, hi in rules))
        raw_count = sum(weights[i] for i in ids)
        if (len(ids), raw_count) != (expected_ids, expected_raw):
            raise ValueError(f"Membership drift: {key}")
        memberships[PREFIX + key] = {
            "label": label,
            "kind": "region" if key in REGIONS else "numerical_filter",
            "all_of": [{"metric": metric, "min": lo, "max": hi} for metric, lo, hi in rules],
            "raw_count": raw_count,
            "output_id_count": len(ids),
            "output_ids_sha256": sha256("\n".join(ids).encode()).hexdigest(),
            "output_ids": ids,
        }
    record = {
        "schema_version": 1,
        "dataset_id": DATASET,
        "input_source": "LEFT_STICK",
        "context_id": "shield.left.v1",
        "semantic_level": "numerical_coordinate_filter",
        "scope": {
            "game_version": "13.0.1",
            "controller": "GameCube adapter",
            "domain": "measured integer effective components",
            "bounds": "inclusive",
            "raw_count": 65536,
            "output_id_count": 10241,
            "raw_overrides": False,
            "limits": "No action, priority, flick, jump, shield state or recovery prediction.",
        },
        "authority": {
            "decision": "D-096",
            "source": "GUARD-LEFT-V1",
            "record": ADOPTION,
            "record_sha256": ADOPTION_SHA,
            "negative_x_mirror": "owner_adopted_assumption",
        },
        "geometry": {
            "dataset_id": BASE,
            "sha256": {f"{key}.left_stick.json": digest for key, digest in PINS.items()},
        },
        "regions_by_mask": [PREFIX + key for key in REGIONS],
        "memberships": memberships,
    }
    return (json.dumps(record, indent=2, allow_nan=False) + "\n").encode()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, help="Write to a new path instead of verifying")
    args = parser.parse_args()
    payload = compile_bytes()
    if args.out:
        with args.out.open("xb") as target:
            target.write(payload)
    elif ARTIFACT.read_bytes() != payload:
        raise SystemExit("Committed shield dataset differs from compiler output")
    print(f"Shield v1: {len(RULES)} memberships, SHA-256 {sha256(payload).hexdigest()}")
