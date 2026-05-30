#!/usr/bin/env python3
"""Export the QCM Excel files to a browser-friendly JavaScript data file."""

from __future__ import annotations

import json
import re
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data" / "questions.js"
DEFAULT_COURSE_NAME = "Matières premières et conception durable"
FILES = {
    "petit": ROOT / "petitqcm.xlsx",
    "grand": ROOT / "grandqcm.xlsx",
}

NS = {"x": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
EXPECTED_PREFIX = ["Question", "Index Réponse", "Explication Réponse"]


def normalize_header(value: str) -> str:
    return value.strip().lower().replace("é", "e").replace("è", "e").replace("ê", "e")


def column_name(cell_ref: str) -> str:
    match = re.match(r"[A-Z]+", cell_ref)
    if not match:
        raise ValueError(f"Invalid cell reference: {cell_ref}")
    return match.group(0)


def column_index(name: str) -> int:
    index = 0
    for char in name:
        index = index * 26 + (ord(char) - ord("A") + 1)
    return index - 1


def cell_text(cell: ET.Element, shared_strings: list[str]) -> str:
    cell_type = cell.attrib.get("t")

    if cell_type == "s":
        value = cell.find("x:v", NS)
        return "" if value is None or value.text is None else shared_strings[int(value.text)]

    if cell_type == "inlineStr":
        parts = cell.findall(".//x:t", NS)
        return "".join(part.text or "" for part in parts)

    value = cell.find("x:v", NS)
    return "" if value is None or value.text is None else value.text


def read_shared_strings(archive: ZipFile) -> list[str]:
    if "xl/sharedStrings.xml" not in archive.namelist():
        return []

    root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
    strings = []
    for item in root.findall("x:si", NS):
        strings.append("".join(text.text or "" for text in item.findall(".//x:t", NS)))
    return strings


def read_xlsx_rows(path: Path) -> list[list[str]]:
    with ZipFile(path) as archive:
        shared_strings = read_shared_strings(archive)
        sheet = ET.fromstring(archive.read("xl/worksheets/sheet1.xml"))

    rows = []
    for row in sheet.findall(".//x:sheetData/x:row", NS):
        values = []
        for cell in row.findall("x:c", NS):
            index = column_index(column_name(cell.attrib["r"]))
            while len(values) <= index:
                values.append("")
            values[index] = cell_text(cell, shared_strings).strip()
        rows.append(values)

    return rows


def read_legacy_rows(path: Path, rows: list[list[str]]) -> list[dict[str, object]]:
    header = [cell.strip() for cell in rows[0]]
    if header[:7] != ["Number", "question", "choice1", "choice2", "choice3", "choice4", "answer"]:
        raise ValueError(f"{path.name}: expected columns {EXPECTED_PREFIX + ['Choix 1', 'Choix 2', '...']}, got {header}")

    questions = []
    for row_index, row in enumerate(rows[1:], start=1):
        question = row[1].strip() if len(row) > 1 else ""
        choices = [row[index].strip() if len(row) > index else "" for index in range(2, 6)]
        if not question or not all(choices):
            continue

        try:
            number = int(float(row[0]))
            answer = int(float(row[6]))
        except ValueError as error:
            raise ValueError(f"{path.name}: invalid number or answer near row {row}") from error

        if answer < 1 or answer > len(choices):
            raise ValueError(f"{path.name}: answer must point to an existing choice near question {number}")

        questions.append(
            {
                "id": f"{path.stem}-{number}",
                "number": number,
                "question": question,
                "choices": choices,
                "answerIndex": answer - 1,
                "answerExplanation": "",
            }
        )

    return questions


def read_new_rows(path: Path, rows: list[list[str]]) -> list[dict[str, object]]:
    header = [cell.strip() for cell in rows[0]]
    normalized = [normalize_header(cell) for cell in header]
    expected = [normalize_header(cell) for cell in EXPECTED_PREFIX]

    if normalized[:3] != expected:
        return read_legacy_rows(path, rows)

    choice_columns = [
        index
        for index, name in enumerate(normalized)
        if re.fullmatch(r"choix\s*\d+", name)
    ]
    if len(choice_columns) < 2:
        raise ValueError(f"{path.name}: at least two choice columns are required")

    questions = []
    for row_index, row in enumerate(rows[1:], start=1):
        question = row[0].strip() if len(row) > 0 else ""
        explanation = row[2].strip() if len(row) > 2 else ""
        choices = [
            row[index].strip()
            for index in choice_columns
            if len(row) > index and row[index].strip()
        ]
        if not question or len(choices) < 2:
            continue

        try:
            answer = int(float(row[1]))
        except ValueError as error:
            raise ValueError(f"{path.name}: invalid answer index near row {row_index + 1}") from error

        if answer < 1 or answer > len(choices):
            raise ValueError(f"{path.name}: answer index must point to an existing choice near row {row_index + 1}")

        questions.append(
            {
                "id": f"{path.stem}-{row_index}",
                "number": row_index,
                "question": question,
                "choices": choices,
                "answerIndex": answer - 1,
                "answerExplanation": explanation,
            }
        )

    return questions


def read_xlsx(path: Path) -> list[dict[str, object]]:
    rows = read_xlsx_rows(path)
    if not rows:
        return []
    return read_new_rows(path, rows)


def main() -> None:
    payload = {
        key: {
            "label": "Petit QCM" if key == "petit" else "Grand QCM",
            "courseName": DEFAULT_COURSE_NAME,
            "source": file.name,
            "questions": read_xlsx(file),
        }
        for key, file in FILES.items()
    }

    OUTPUT.write_text(
        "window.QCM_DATA = "
        + json.dumps(payload, ensure_ascii=False, indent=2)
        + ";\n",
        encoding="utf-8",
    )

    for key, bank in payload.items():
        print(f"{key}: {len(bank['questions'])} questions")
    print(f"Wrote {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
