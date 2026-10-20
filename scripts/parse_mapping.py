"""Turn BPRD's BNSS ↔ CrPC correspondence table into content/mapping/bnss-crpc.csv.

Source: source/mapping/Comparison summary BNSS to CrPC.pdf ("Correspondence table and
comparison summary", Anil Kishore Yadav, IPS, CAPT Bhopal, published by BPRD). It is in
English, but only the section numbers are taken from it: nothing is translated.

The PDF's text layer is read with word positions (pdftotext -bbox). Its columns are fixed:
BNSS section | subject | CrPC section(s) | summary. Each row starts with a BNSS reference in
the first column ("173", or a sub-section such as "2(1)(a)"); the CrPC cell can wrap onto
several lines. Every row of a BNSS section, sub-section rows included, adds its CrPC
sections to that BNSS section. "-" means the BNSS provision is new.

Writes:
  content/mapping/bnss-crpc.csv     bnss,crpc  one row per pair; crpc blank for new sections
  extracted/mapping/rows.tsv        every table row as read (page, BNSS cell, CrPC cell), for audit

Usage: python3 scripts/parse_mapping.py
"""

import csv
import re
import subprocess
from collections import defaultdict
from pathlib import Path

SOURCE = Path("source/mapping/Comparison summary BNSS to CrPC.pdf")
OUT_CSV = Path("content/mapping/bnss-crpc.csv")
OUT_ROWS = Path("extracted/mapping/rows.tsv")
BNSS_SECTIONS = 531

# Column bounds in PDF points, measured from the table.
BNSS_COL = (30, 85)
CRPC_COL = (236, 285)
WORD = re.compile(r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<')
ROW_START = re.compile(r"^\d+")


def pages() -> list[list[tuple[float, float, str]]]:
    xml = subprocess.run(["pdftotext", "-bbox", str(SOURCE), "-"], check=True,
                         capture_output=True, text=True).stdout
    return [[(float(x0), float(y0), text) for x0, y0, _, _, text in WORD.findall(page)]
            for page in xml.split("<page ")[1:]]


def table_rows():
    """(page, bnss cell, crpc cell) for every table row, in order."""
    for number, words in enumerate(pages(), 1):
        starts = sorted((y, text) for x, y, text in words
                        if BNSS_COL[0] <= x < BNSS_COL[1] and ROW_START.match(text))
        if not starts:
            continue
        bnss_cells = defaultdict(list)
        crpc_cells = defaultdict(list)
        for x, y, text in sorted(words, key=lambda w: (w[1], w[0])):
            # A word belongs to the last row that starts at or above it (3pt tolerance for
            # cells whose baseline sits slightly higher than the BNSS number).
            row = max((i for i, (sy, _) in enumerate(starts) if sy <= y + 3), default=None)
            if row is None:
                continue
            if BNSS_COL[0] <= x < BNSS_COL[1]:
                bnss_cells[row].append(text)
            elif CRPC_COL[0] <= x < CRPC_COL[1]:
                crpc_cells[row].append(text)
        for i in range(len(starts)):
            yield number, "".join(bnss_cells[i]), " ".join(crpc_cells[i])


def crpc_sections(cell: str) -> list[str]:
    """'41(1)(b), 41A' → ['41', '41A']; '2(c )' → ['2']; '-' → []."""
    without_clauses = re.sub(r"\([^)]*\)?", " ", cell)
    without_clauses = re.sub(r"(\d)-([A-Z])\b", r"\1\2", without_clauses)  # "265-I" is 265I
    return [num + suffix for num, suffix in re.findall(r"\b(\d{1,3})([A-Z]{0,2})\b", without_clauses)]


def main() -> None:
    OUT_ROWS.parent.mkdir(parents=True, exist_ok=True)
    mapping: dict[int, list[str]] = defaultdict(list)
    with OUT_ROWS.open("w", encoding="utf-8", newline="") as audit:
        writer = csv.writer(audit, delimiter="\t", lineterminator="\n")
        writer.writerow(["page", "bnss_cell", "crpc_cell", "bnss", "crpc"])
        for page, bnss_cell, crpc_cell in table_rows():
            bnss = int(ROW_START.match(bnss_cell)[0])
            found = crpc_sections(crpc_cell)
            mapping[bnss]  # every row, even "-", registers the section
            for section in found:
                if section not in mapping[bnss]:
                    mapping[bnss].append(section)
            writer.writerow([page, bnss_cell, crpc_cell, bnss, " ".join(found)])

    missing = [n for n in range(1, BNSS_SECTIONS + 1) if n not in mapping]
    extra = sorted(n for n in mapping if n > BNSS_SECTIONS)
    with OUT_CSV.open("w", encoding="utf-8", newline="") as out:
        writer = csv.writer(out, lineterminator="\n")
        writer.writerow(["bnss", "crpc"])
        for bnss in sorted(mapping):
            for section in mapping[bnss] or [""]:
                writer.writerow([bnss, section])

    new = [n for n in sorted(mapping) if not mapping[n]]
    print(f"BNSS sections mapped: {len(mapping)} (missing: {missing or 'none'}, out of range: {extra or 'none'})")
    print(f"pairs: {sum(len(v) for v in mapping.values())}, new BNSS sections with no CrPC counterpart: {len(new)}")
    print(f"→ {OUT_CSV}, audit rows → {OUT_ROWS}")


if __name__ == "__main__":
    main()
