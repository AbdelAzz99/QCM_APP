#!/usr/bin/env python3
"""Migrate QCM files to the variable-choice import format."""

from __future__ import annotations

import csv
from pathlib import Path
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED, ZipFile

from export_questions import FILES, ROOT, read_xlsx


HEADERS = ["Question", "Index Réponse", "Explication Réponse"]


def column_name(index: int) -> str:
    name = ""
    value = index + 1
    while value:
        value, remainder = divmod(value - 1, 26)
        name = chr(65 + remainder) + name
    return name


def inline_cell(row_index: int, column_index: int, value: object) -> str:
    ref = f"{column_name(column_index)}{row_index}"
    text = escape("" if value is None else str(value))
    return f'<c r="{ref}" t="inlineStr"><is><t>{text}</t></is></c>'


def sheet_xml(rows: list[list[object]]) -> str:
    body = []
    for row_index, row in enumerate(rows, start=1):
        cells = "".join(inline_cell(row_index, column_index, value) for column_index, value in enumerate(row))
        body.append(f'<row r="{row_index}">{cells}</row>')

    return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        "<sheetData>"
        + "".join(body)
        + "</sheetData>"
        "</worksheet>"
    )


def write_xlsx(path: Path, questions: list[dict[str, object]]) -> None:
    max_choices = max((len(question["choices"]) for question in questions), default=0)
    rows: list[list[object]] = [HEADERS + [f"Choix {index}" for index in range(1, max_choices + 1)]]

    for question in questions:
        choices = list(question["choices"])
        rows.append(
            [
                question["question"],
                int(question["answerIndex"]) + 1,
                question.get("answerExplanation", ""),
                *choices,
                *([""] * (max_choices - len(choices))),
            ]
        )

    with ZipFile(path, "w", ZIP_DEFLATED) as archive:
        archive.writestr(
            "[Content_Types].xml",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>""",
        )
        archive.writestr(
            "_rels/.rels",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>""",
        )
        archive.writestr(
            "xl/workbook.xml",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Questions" sheetId="1" r:id="rId1"/></sheets>
</workbook>""",
        )
        archive.writestr(
            "xl/_rels/workbook.xml.rels",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>""",
        )
        archive.writestr(
            "xl/styles.xml",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>
  <fills count="1"><fill><patternFill patternType="none"/></fill></fills>
  <borders count="1"><border/></borders>
  <cellStyleXfs count="1"><xf/></cellStyleXfs>
  <cellXfs count="1"><xf xfId="0"/></cellXfs>
</styleSheet>""",
        )
        archive.writestr("xl/worksheets/sheet1.xml", sheet_xml(rows))


def migrate_csv(path: Path) -> None:
    if not path.exists():
        return

    with path.open(newline="", encoding="utf-8-sig") as file:
        rows = list(csv.DictReader(file, delimiter=";"))

    if not rows or {"Index Réponse", "Choix 1"}.issubset(rows[0].keys()):
        return

    answer_letters = {"A": 1, "B": 2, "C": 3, "D": 4}
    output_rows = []
    for row in rows:
        output_rows.append(
            {
                "Question": row.get("Question", ""),
                "Index Réponse": answer_letters.get(row.get("Réponse", "").strip().upper(), row.get("Réponse", "")),
                "Explication Réponse": row.get("Explication", ""),
                "Choix 1": row.get("A", ""),
                "Choix 2": row.get("B", ""),
                "Choix 3": row.get("C", ""),
                "Choix 4": row.get("D", ""),
            }
        )

    with path.open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=["Question", "Index Réponse", "Explication Réponse", "Choix 1", "Choix 2", "Choix 3", "Choix 4"], delimiter=";")
        writer.writeheader()
        writer.writerows(output_rows)


def main() -> None:
    for path in FILES.values():
        questions = read_xlsx(path)
        write_xlsx(path, questions)
        print(f"Migrated {path.relative_to(ROOT)}")

    migrate_csv(ROOT / "gen1_qcm.csv")
    print("Migrated gen1_qcm.csv")


if __name__ == "__main__":
    main()
