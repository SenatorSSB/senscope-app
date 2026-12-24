from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass

from .left_stick_values import INPUT_SOURCE, LeftStickValueRecord

EXPECTED_LEFT_STICK_OUTPUT_COUNT = 10_241


@dataclass(frozen=True)
class EffectiveOutput:
    output_id: str
    input_source: str
    effective_x: int
    effective_y: int
    angle_value: None = None
    radius_value: None = None
    angle_source: str = "unknown"
    radius_source: str = "unknown"
    uniqueness: str = "non_unique"


@dataclass(frozen=True)
class RawToEffectiveMap:
    input_source: str
    raw_x: int
    raw_y: int
    output_id: str


@dataclass(frozen=True)
class RawCoord:
    raw_x: int
    raw_y: int


@dataclass(frozen=True)
class EffectiveOutputEquivalence:
    output_id: str
    raw_sources: tuple[RawCoord, ...]

    @property
    def raw_source_count(self) -> int:
        return len(self.raw_sources)


@dataclass(frozen=True)
class LeftStickOutputTables:
    effective_outputs: tuple[EffectiveOutput, ...]
    raw_to_effective: tuple[RawToEffectiveMap, ...]
    effective_equivalence: tuple[EffectiveOutputEquivalence, ...]


class EffectiveOutputError(ValueError):
    pass


def build_left_stick_output_tables(
    records: list[LeftStickValueRecord],
) -> LeftStickOutputTables:
    output_ids = _output_ids_by_effective_pair(records)

    effective_outputs = tuple(
        EffectiveOutput(
            output_id=output_id,
            input_source=INPUT_SOURCE,
            effective_x=effective_x,
            effective_y=effective_y,
        )
        for (effective_x, effective_y), output_id in sorted(
            output_ids.items(),
            key=lambda item: item[1],
        )
    )

    raw_to_effective = tuple(
        RawToEffectiveMap(
            input_source=record.input_source,
            raw_x=record.raw_x,
            raw_y=record.raw_y,
            output_id=output_ids[(record.effective_x, record.effective_y)],
        )
        for record in sorted(records, key=lambda record: (record.raw_x, record.raw_y))
    )

    raw_sources_by_output_id: dict[str, list[RawCoord]] = defaultdict(list)
    for mapping in raw_to_effective:
        raw_sources_by_output_id[mapping.output_id].append(
            RawCoord(raw_x=mapping.raw_x, raw_y=mapping.raw_y)
        )

    effective_equivalence = tuple(
        EffectiveOutputEquivalence(
            output_id=output.output_id,
            raw_sources=tuple(raw_sources_by_output_id[output.output_id]),
        )
        for output in effective_outputs
    )

    _validate_output_tables(records, effective_outputs, raw_to_effective, effective_equivalence)

    return LeftStickOutputTables(
        effective_outputs=effective_outputs,
        raw_to_effective=raw_to_effective,
        effective_equivalence=effective_equivalence,
    )


def _output_ids_by_effective_pair(
    records: list[LeftStickValueRecord],
) -> dict[tuple[int, int], str]:
    pairs = sorted({(record.effective_x, record.effective_y) for record in records})
    return {
        pair: f"left_stick:{index:05d}"
        for index, pair in enumerate(pairs)
    }


def _validate_output_tables(
    records: list[LeftStickValueRecord],
    effective_outputs: tuple[EffectiveOutput, ...],
    raw_to_effective: tuple[RawToEffectiveMap, ...],
    effective_equivalence: tuple[EffectiveOutputEquivalence, ...],
) -> None:
    if len(effective_outputs) != EXPECTED_LEFT_STICK_OUTPUT_COUNT:
        raise EffectiveOutputError(
            f"Expected {EXPECTED_LEFT_STICK_OUTPUT_COUNT} effective outputs, "
            f"got {len(effective_outputs)}"
        )

    if len(raw_to_effective) != len(records):
        raise EffectiveOutputError(
            f"Expected {len(records)} raw-to-effective records, got {len(raw_to_effective)}"
        )

    mapped_raw_coords = {(mapping.raw_x, mapping.raw_y) for mapping in raw_to_effective}
    imported_raw_coords = {(record.raw_x, record.raw_y) for record in records}
    if mapped_raw_coords != imported_raw_coords:
        raise EffectiveOutputError("Raw-to-effective records do not cover imported raw coords")

    equivalence_raw_coords = {
        (raw_coord.raw_x, raw_coord.raw_y)
        for equivalence in effective_equivalence
        for raw_coord in equivalence.raw_sources
    }
    if equivalence_raw_coords != imported_raw_coords:
        raise EffectiveOutputError("Equivalence classes do not cover imported raw coords")

    if sum(item.raw_source_count for item in effective_equivalence) != len(records):
        raise EffectiveOutputError("Equivalence classes contain duplicate raw coords")
