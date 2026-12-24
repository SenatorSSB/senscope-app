from pathlib import Path
import math

from dataset_compiler import (
    LEFT_STICK_VALUES_WORKBOOK,
    EffectiveOutput,
    build_left_stick_derived_metrics,
    build_left_stick_output_tables,
    import_left_stick_values,
    verify_workbook_capped_l2_magnitudes,
)


def test_builds_six_derived_metrics_per_unique_output() -> None:
    records = _left_stick_records()
    tables = build_left_stick_output_tables(records)

    metrics = build_left_stick_derived_metrics(tables.effective_outputs)

    assert len(metrics) == 10_241 * 6
    assert len({(metric.output_id, metric.metric_id) for metric in metrics}) == len(metrics)


def test_capped_l2_matches_workbook_magnitude() -> None:
    workbook_path = _repo_root() / "data" / "source" / LEFT_STICK_VALUES_WORKBOOK

    result = verify_workbook_capped_l2_magnitudes(workbook_path)

    assert result.row_count == 65_536
    assert result.mismatch_count == 0
    assert result.mismatches == ()


def test_special_metrics_apply_component_truncation() -> None:
    output = EffectiveOutput(
        output_id="left_stick:test",
        input_source="LEFT_STICK",
        effective_x=23,
        effective_y=60,
    )

    metrics = {
        metric.metric_id: metric
        for metric in build_left_stick_derived_metrics((output,))
    }

    assert metrics["horizontal_component_magnitude"].value == 23
    assert metrics["vertical_component_magnitude"].value == 60
    assert math.isclose(
        metrics["angle_from_horizontal_deg"].value,
        math.degrees(math.atan(60 / 23)),
    )
    assert math.isclose(
        metrics["capped_l2_output_magnitude"].value,
        math.hypot(23, 60),
    )
    assert metrics["special_angle_from_horizontal_deg"].value == 90
    assert metrics["special_capped_l2_vector_magnitude"].value == 60
    assert (
        metrics["special_capped_l2_vector_magnitude"].source
        == "SPECIAL_TRUNCATED_EFFECTIVE_COMPONENTS"
    )


def test_special_component_boundary_keeps_absolute_24() -> None:
    output = EffectiveOutput(
        output_id="left_stick:test",
        input_source="LEFT_STICK",
        effective_x=-24,
        effective_y=23,
    )

    metrics = {
        metric.metric_id: metric
        for metric in build_left_stick_derived_metrics((output,))
    }

    assert metrics["special_angle_from_horizontal_deg"].value == 0
    assert metrics["special_capped_l2_vector_magnitude"].value == 24


def _left_stick_records():
    workbook_path = _repo_root() / "data" / "source" / LEFT_STICK_VALUES_WORKBOOK
    return import_left_stick_values(workbook_path)


def _repo_root() -> Path:
    return Path(__file__).resolve().parents[3]
