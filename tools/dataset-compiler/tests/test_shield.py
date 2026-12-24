"""Contract tests for the separate D-096 numerical dataset."""
import json

import pytest

import compile_shield as shield


@pytest.fixture(scope="module")
def memberships():
    doc = json.loads(shield.ARTIFACT.read_bytes())
    return {k.removeprefix("shield.left.v1."): set(m["output_ids"])
            for k, m in doc["memberships"].items()}


def test_pinned_generation():
    assert shield.compile_bytes() == shield.compile_bytes() == shield.ARTIFACT.read_bytes()


def test_wrong_geometry_or_decision_fails_closed(monkeypatch):
    with pytest.raises(ValueError, match="Unrecognized shield input"):
        shield.checked(shield.ARTIFACT, shield.ADOPTION_SHA)
    monkeypatch.setitem(shield.PINS, "effective_outputs", "0" * 64)
    with pytest.raises(ValueError, match="effective_outputs"):
        shield.compile_bytes()


def test_exclusions_and_partitions(memberships):
    m = memberships
    universe = set(shield.geometry()[0])
    h, d = m["horizontal"], m["downward"]
    assert m["exclude_horizontal"] == universe - h
    assert m["exclude_downward"] == universe - d
    assert m["neither"] == universe - (h | d)
    assert m["both"] == h & d
    assert m["downward_only"] == d - h
    assert m["horizontal_only"] == h - d
    assert (len(h), len(d), len(h & d)) == (2548, 1274, 92)


def test_equalities_and_neighbors_on_reachable_pairs(memberships):
    by_point = {p: i for i, p in shield.geometry()[0].items()}

    def region(x, y):
        key, = [name for name in ("horizontal_only", "downward_only", "both", "neither")
                if by_point[x, y] in memberships[name]]
        return key

    assert (84, -84) not in by_point
    assert (84, 0) not in by_point and (0, -84) not in by_point
    for s in (-1, 1):
        assert [region(s * x, -97) for x in (83, 84, 85)] == ["downward_only", "both", "both"]
        assert [region(s * 97, -y) for y in (83, 84, 85)] == ["horizontal_only", "both", "both"]
        assert region(s * 120, 0) == region(s * 84, 98) == "horizontal_only"
        assert region(s * 85, -85) == "both"
    assert region(0, -120) == "downward_only"
    assert region(0, 120) == region(0, 0) == "neither"
    with pytest.raises(KeyError):
        region(84, -84)
