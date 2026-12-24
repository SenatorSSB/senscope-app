from __future__ import annotations

from dataclasses import dataclass
import math
from pathlib import Path

from .effective_outputs import EffectiveOutput
from .left_stick_values import _integer_cell, _read_sheet_rows

ANGLE_FROM_HORIZONTAL_FORMULA_ID = "angle_from_horizontal_deg:v1"
CAPPED_L2_MAGNITUDE_FORMULA_ID = "capped_l2_output_magnitude:v1"
COMPONENT_MAGNITUDE_FORMULA_ID = "component_magnitude:v1"
SPECIAL_TRUNCATED_FORMULA_ID = "special_truncated_effective_components:v1"
DEFAULT_MAGNITUDE_TOLERANCE = 1e-7


@dataclass(frozen=True)
class DerivedScalarMetric:
    output_id: str
    metric_id: str
    value: float | None
    source: str
    formula_id: str


@dataclass(frozen=True)
class MagnitudeVerificationMismatch:
    row_number: int
    effective_x: int
    effective_y: int
    workbook_magnitude: float
    computed_magnitude: float
    difference: float


@dataclass(frozen=True)
class MagnitudeVerificationResult:
    row_count: int
    mismatch_count: int
    tolerance: float
    mismatches: tuple[MagnitudeVerificationMismatch, ...]


def build_left_stick_derived_metrics(
    effective_outputs: tuple[EffectiveOutput, ...],
) -> tuple[DerivedScalarMetric, ...]:
    metrics: list[DerivedScalarMetric] = []

    for output in sorted(effective_outputs, key=lambda output: output.output_id):
        x = output.effective_x
        y = output.effective_y
        special_x = _special_component(x)
        special_y = _special_component(y)

        metrics.extend(
            (
                DerivedScalarMetric(
                    output_id=output.output_id,
                    metric_id="horizontal_component_magnitude",
                    value=float(abs(x)),
                    source="EFFECTIVE_X",
                    formula_id=COMPONENT_MAGNITUDE_FORMULA_ID,
                ),
                DerivedScalarMetric(
                    output_id=output.output_id,
                    metric_id="vertical_component_magnitude",
                    value=float(abs(y)),
                    source="EFFECTIVE_Y",
                    formula_id=COMPONENT_MAGNITUDE_FORMULA_ID,
                ),
                DerivedScalarMetric(
                    output_id=output.output_id,
                    metric_id="angle_from_horizontal_deg",
                    value=_angle_from_horizontal_deg(x, y),
                    source="EFFECTIVE_COMPONENTS",
                    formula_id=ANGLE_FROM_HORIZONTAL_FORMULA_ID,
                ),
                DerivedScalarMetric(
                    output_id=output.output_id,
                    metric_id="capped_l2_output_magnitude",
                    value=_capped_l2_magnitude(x, y),
                    source="EFFECTIVE_COMPONENTS",
                    formula_id=CAPPED_L2_MAGNITUDE_FORMULA_ID,
                ),
                DerivedScalarMetric(
                    output_id=output.output_id,
                    metric_id="special_angle_from_horizontal_deg",
                    value=_angle_from_horizontal_deg(special_x, special_y),
                    source="SPECIAL_TRUNCATED_EFFECTIVE_COMPONENTS",
                    formula_id=SPECIAL_TRUNCATED_FORMULA_ID,
                ),
                DerivedScalarMetric(
                    output_id=output.output_id,
                    metric_id="special_capped_l2_vector_magnitude",
                    value=_capped_l2_magnitude(special_x, special_y),
                    source="SPECIAL_TRUNCATED_EFFECTIVE_COMPONENTS",
                    formula_id=SPECIAL_TRUNCATED_FORMULA_ID,
                ),
            )
        )

    return tuple(metrics)


def verify_workbook_capped_l2_magnitudes(
    workbook_path: Path | str,
    tolerance: float = DEFAULT_MAGNITUDE_TOLERANCE,
) -> MagnitudeVerificationResult:
    rows = _read_sheet_rows(Path(workbook_path), "Values")
    mismatches: list[MagnitudeVerificationMismatch] = []

    for row_number, row in enumerate(rows[3:], start=4):
        effective_x = _integer_cell(row.get(3), "effective_x")
        effective_y = _integer_cell(row.get(4), "effective_y")
        workbook_magnitude = _numeric_cell(row.get(6), "magnitude")
        computed_magnitude = _capped_l2_magnitude(effective_x, effective_y)
        difference = abs(computed_magnitude - workbook_magnitude)

        if difference > tolerance:
            mismatches.append(
                MagnitudeVerificationMismatch(
                    row_number=row_number,
                    effective_x=effective_x,
                    effective_y=effective_y,
                    workbook_magnitude=workbook_magnitude,
                    computed_magnitude=computed_magnitude,
                    difference=difference,
                )
            )

    return MagnitudeVerificationResult(
        row_count=len(rows[3:]),
        mismatch_count=len(mismatches),
        tolerance=tolerance,
        mismatches=tuple(mismatches),
    )


def _angle_from_horizontal_deg(x: int, y: int) -> float:
    if x != 0:
        return math.degrees(math.atan(y / abs(x)))
    if y < 0:
        return -90.0
    if y > 0:
        return 90.0
    return 0.0


def _capped_l2_magnitude(x: int, y: int) -> float:
    return min(120.0, math.hypot(x, y))


def _special_component(value: int) -> int:
    return 0 if abs(value) < 24 else value


def _numeric_cell(value: object, name: str) -> float:
    if not isinstance(value, float):
        raise ValueError(f"{name} must be a numeric cell, got {value!r}")
    return value
