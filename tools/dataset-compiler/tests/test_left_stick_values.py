from pathlib import Path
from zipfile import ZipFile

import pytest

from dataset_compiler import (
    LEFT_STICK_VALUES_WORKBOOK,
    ValuesSheetImportError,
    import_left_stick_values,
)


def test_imports_65536_left_stick_rows() -> None:
    workbook_path = _repo_root() / "data" / "source" / LEFT_STICK_VALUES_WORKBOOK

    records = import_left_stick_values(workbook_path)

    assert len(records) == 65_536
    assert {record.input_source for record in records} == {"LEFT_STICK"}


def test_left_stick_raw_coordinates_are_unique() -> None:
    workbook_path = _repo_root() / "data" / "source" / LEFT_STICK_VALUES_WORKBOOK

    records = import_left_stick_values(workbook_path)

    assert len({(record.raw_x, record.raw_y) for record in records}) == 65_536


def test_duplicate_raw_coordinates_are_rejected(tmp_path: Path) -> None:
    workbook_path = tmp_path / "duplicate-values.xlsx"
    _write_values_workbook(
        workbook_path,
        [
            (0, 0, 0, 0),
            (0, 0, 1, 1),
        ],
    )

    with pytest.raises(ValuesSheetImportError, match="Duplicate raw coordinates"):
        import_left_stick_values(workbook_path)


def _repo_root() -> Path:
    return Path(__file__).resolve().parents[3]


def _write_values_workbook(path: Path, rows: list[tuple[int, int, int, int]]) -> None:
    sheet_rows = [
        ["CONTROLLER", None, "IN-GAME", None],
        ["Left Stick", None, "Left Stick", None],
        ["x value", "y value", "x value", "y value"],
        *rows,
    ]
    worksheet = _worksheet_xml(sheet_rows)

    with ZipFile(path, "w") as archive:
        archive.writestr(
            "[Content_Types].xml",
            """<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>""",
        )
        archive.writestr(
            "_rels/.rels",
            """<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>""",
        )
        archive.writestr(
            "xl/workbook.xml",
            """<?xml version="1.0" encoding="UTF-8"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Values" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>""",
        )
        archive.writestr(
            "xl/_rels/workbook.xml.rels",
            """<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>""",
        )
        archive.writestr("xl/worksheets/sheet1.xml", worksheet)


def _worksheet_xml(rows: list[list[object]]) -> str:
    xml_rows = []
    for row_index, row in enumerate(rows, start=1):
        cells = []
        for column_index, value in enumerate(row, start=1):
            if value is None:
                continue
            cell_ref = f"{_column_name(column_index)}{row_index}"
            if isinstance(value, str):
                cells.append(
                    f'<c r="{cell_ref}" t="inlineStr"><is><t>{value}</t></is></c>'
                )
            else:
                cells.append(f'<c r="{cell_ref}"><v>{value}</v></c>')
        xml_rows.append(f'<row r="{row_index}">{"".join(cells)}</row>')

    return f"""<?xml version="1.0" encoding="UTF-8"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    {''.join(xml_rows)}
  </sheetData>
</worksheet>"""


def _column_name(column: int) -> str:
    name = ""
    while column:
        column, remainder = divmod(column - 1, 26)
        name = chr(ord("A") + remainder) + name
    return name
