from pathlib import Path

from dataset_compiler import (
    EXPECTED_LEFT_STICK_OUTPUT_COUNT,
    LEFT_STICK_VALUES_WORKBOOK,
    build_left_stick_output_tables,
    import_left_stick_values,
)


def test_emits_10241_unique_effective_outputs() -> None:
    records = _left_stick_records()

    tables = build_left_stick_output_tables(records)

    assert len(tables.effective_outputs) == EXPECTED_LEFT_STICK_OUTPUT_COUNT
    assert len({output.output_id for output in tables.effective_outputs}) == 10_241
    assert {
        (output.effective_x, output.effective_y)
        for output in tables.effective_outputs
    } == {
        (record.effective_x, record.effective_y)
        for record in records
    }


def test_output_ids_are_stable() -> None:
    records = _left_stick_records()

    original = build_left_stick_output_tables(records)
    reversed_rows = build_left_stick_output_tables(list(reversed(records)))

    original_ids = {
        (output.effective_x, output.effective_y): output.output_id
        for output in original.effective_outputs
    }
    reversed_ids = {
        (output.effective_x, output.effective_y): output.output_id
        for output in reversed_rows.effective_outputs
    }

    assert original_ids == reversed_ids


def test_equivalence_classes_cover_all_raw_coords() -> None:
    records = _left_stick_records()

    tables = build_left_stick_output_tables(records)

    raw_coords = {(record.raw_x, record.raw_y) for record in records}
    equivalence_raw_coords = {
        (raw_source.raw_x, raw_source.raw_y)
        for equivalence in tables.effective_equivalence
        for raw_source in equivalence.raw_sources
    }

    assert len(tables.raw_to_effective) == 65_536
    assert {(item.raw_x, item.raw_y) for item in tables.raw_to_effective} == raw_coords
    assert equivalence_raw_coords == raw_coords
    assert sum(item.raw_source_count for item in tables.effective_equivalence) == 65_536


def _left_stick_records():
    workbook_path = _repo_root() / "data" / "source" / LEFT_STICK_VALUES_WORKBOOK
    return import_left_stick_values(workbook_path)


def _repo_root() -> Path:
    return Path(__file__).resolve().parents[3]
