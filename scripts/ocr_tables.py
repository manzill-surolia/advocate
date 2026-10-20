"""OCR the tables printed inside sections, column by column, so each cell keeps its own text.

scripts/ocr_pages.py reads a table's columns across as one line ("किसी विवाहित महिला को
आपराधिक 84 महिला का पति और महिला"). Here the columns are read apart, and the rows are rebuilt from
the anchor column, a column of section numbers: every entry there (one line) starts a row, which
takes the other columns' lines down to the next row. The anchor is read with the text column to
its left, since a wide entry ("131, 133, 136") starts inside that column's usual width, and its
words are told apart by shape and position. Each entry is read twice, by the Hindi model for its
shape ("125(क)") and by the English model limited to digits for the digits, as
scripts/ocr_pages.py does for numbers in the text.

TABLES gives each table's place: the section it belongs to, its caption and column heads (as
printed, checked against the PDF), the column edges, and for each page [page, top, rows, bottom]:
the table runs from `top` (the caption, or the repeated head at the top of a page) to `bottom`,
and its rows start at `rows`, below the head. A table marked "layer" takes its numbers from the
PDF's own text layer (the CrPC's has them exactly). scripts/split_sections.py leaves those lines out
of the section text and puts the table in their place.

Writes extracted/<act>/tables/<section>-<n>.json.

Usage: python3 scripts/ocr_tables.py bnss|crpc [--tessdata-dir build/tessdata_best]
"""

import argparse
import json
import re
from pathlib import Path

from ocr_pages import Word, insert_ones, ocr_words, pdf_text_layer, render, repair_text, tesseract

SOURCES = {"bnss": Path("source/bnss/H2023-46.pdf"), "crpc": Path("source/crpc/crpc_1973_in_hindi.pdf")}
DPI = 400

TABLES = {
    "bnss": [
        {   # §359(1): offences compoundable by the persons in column 3
            "section": "359",
            "caption": "सारणी",
            "head": ["अपराध", "भारतीय न्याय संहिता, 2023 की धारा जो लागू होती है",
                     "वह व्यक्ति जिसके द्वारा अपराध का शमन किया जा सकेगा"],
            "columns": [[122, 289], [289, 343], [343, 492]],
            "anchor": 1,
            "parts": [[153, 160, 262, 760], [154, 60, 88, 760], [155, 60, 88, 432]],
        },
        {   # §359(2): offences compoundable with the permission of the court
            "section": "359",
            "caption": "सारणी",
            "head": ["अपराध", "भारतीय न्याय संहिता की धारा जो लागू होती है",
                     "वह व्यक्ति जिसके द्वारा अपराध शमन किया जा सकता है"],
            "columns": [[122, 289], [289, 343], [343, 492]],
            "anchor": 1,
            "parts": [[155, 500, 588, 760], [156, 60, 88, 595]],
        },
    ],
    "crpc": [
        {   # §320(1); the CrPC PDF's text layer has the numbers exactly ("layer")
            "section": "320",
            "caption": "सारणी",
            "head": ["अपराध", "भारतीय दंड संहिता की धारा जो लागू होती है",
                     "वह व्यक्ति जिसके द्वारा अपराध का शमन किया जा सकता है"],
            "columns": [[70, 263], [263, 322], [322, 560]],
            "anchor": 1,
            "layer": True,
            "parts": [[93, 88, 205, 772], [94, 60, 92, 772]],
        },
        {   # §320(2)
            "section": "320",
            "caption": "सारणी",
            "head": ["अपराध", "भारतीय दंड संहिता की धारा जो लागू होती है",
                     "वह व्यक्ति जिसके द्वारा अपराध शमन किया जा सकता है"],
            "columns": [[70, 263], [263, 322], [322, 560]],
            "anchor": 1,
            "layer": True,
            "parts": [[95, 115, 225, 772]],
        },
    ],
}


def read_digits(pdf: Path, page: int, line: dict, x0: float, x1: float, tessdata_dir: str | None) -> str:
    image = render(pdf, page, 600, "cell", x0, x1, line["y"] - 3, line["y"] + line["h"] + 3)
    return tesseract(image, "eng", 7, tessdata_dir, "tessedit_char_whitelist=0123456789(), ").strip()


def number_cell(hindi: str, digits: str) -> str:
    """Rebuild a number cell from the Hindi reading's shape and the digit reading's digits:
    "1221()" + "122(1)" → "122(1)"; "332(ग)" keeps its letter, which the digit reader cannot read."""
    letter = re.search(r"\(([क-ह])\)", hindi)
    lead = re.match(r"[0-9]+", digits)
    if letter and lead:
        return f"{lead[0]}({letter[1]})"
    if digits and re.fullmatch(r"[0-9(), ]+", digits):
        return re.sub(r"\s*,\s*", ", ", digits).strip()
    rebuilt = insert_ones(hindi, re.sub(r"\D", "", digits)) if digits else None
    return rebuilt[0] if rebuilt else hindi


NUMBER_WORD = re.compile(r"^[0-9|()\[\],.€॥।कखगघ]+,?$")


def rows_of(words: list[Word]) -> list[dict]:
    """Words grouped into printed lines by their height on the page (not Tesseract's lines, which
    can join a number in one column to the next line of text in another)."""
    out: list[list[Word]] = []
    for word in sorted(words, key=lambda w: (w.y0 + w.y1) / 2):
        middle = (word.y0 + word.y1) / 2
        if out and abs(middle - sum((w.y0 + w.y1) / 2 for w in out[-1]) / len(out[-1])) < 5:
            out[-1].append(word)
        else:
            out.append([word])
    return [{"x": min(w.x0 for w in ws), "x1": max(w.x1 for w in ws), "y": min(w.y0 for w in ws),
             "h": max(w.y1 for w in ws) - min(w.y0 for w in ws),
             "text": repair_text(" ".join(w.text for w in sorted(ws, key=lambda w: w.x0)), [])}
            for ws in out]


def read_table(act: str, table: dict, tessdata_dir: str | None) -> dict:
    """The text column and the number column to its right are read together: a wide number cell
    ("131, 133, 136") starts left of the column's usual edge. A word is a number cell's if it is
    number-shaped and starts right of the text column's last letters."""
    pdf = SOURCES[act]
    rows: list[list[list[str]]] = []
    anchor = table["anchor"]
    (t0, _), (n0, n1) = table["columns"][anchor - 1], table["columns"][anchor]
    for page, _top, top_rows, bottom in table["parts"]:
        if table.get("layer"):
            # The numbers, exactly, from the PDF's text layer; the text column read on its own.
            number_lines = rows_of([w for w in pdf_text_layer(pdf, page)
                                    if n0 <= w.x0 < n1 and top_rows <= w.y0 < bottom and re.search(r"[0-9]", w.text)])
            image = render(pdf, page, DPI, "table-left", t0, n0, top_rows, bottom)
            text_lines = rows_of(ocr_words(image, t0, top_rows, DPI, 6, tessdata_dir))
        else:
            image = render(pdf, page, DPI, "table-left", t0, n1, top_rows, bottom)
            words = ocr_words(image, t0, top_rows, DPI, 6, tessdata_dir)
            is_number = [NUMBER_WORD.match(w.text) and w.x0 >= n0 - 30 for w in words]
            text_lines = rows_of([w for w, n in zip(words, is_number) if not n])
            number_lines = rows_of([w for w, n in zip(words, is_number) if n])
            for line in number_lines:
                line["text"] = number_cell(line["text"], read_digits(pdf, page, line, line["x"] - 3, line["x1"] + 3, tessdata_dir))
        # An entry that wraps ("352, 355," then "358") is one entry.
        for k in range(len(number_lines) - 1, 0, -1):
            if number_lines[k - 1]["text"].endswith(","):
                number_lines[k - 1]["text"] += " " + number_lines.pop(k)["text"]
        columns = [text_lines, number_lines]
        for x0, x1 in table["columns"][anchor + 1:]:
            image = render(pdf, page, DPI, f"table-{round(x0)}", x0, x1, top_rows, bottom)
            columns.append(rows_of(ocr_words(image, x0, top_rows, DPI, 6, tessdata_dir)))
        starts = [l["y"] for l in number_lines]
        page_rows = [[[] for _ in columns] for _ in starts]
        for k, found in enumerate(columns):
            for line in found:
                # The row whose number is at or above this line (a line can sit up to 4 points
                # higher than its row's number).
                index = max((i for i, y in enumerate(starts) if y <= line["y"] + 4), default=None)
                if index is None:
                    if rows:  # a cell carried over from the previous page
                        rows[-1][k].append(line["text"])
                    continue
                page_rows[index][k].append(line["text"])
        rows.extend(page_rows)
    return {
        "section": table["section"],
        "caption": table["caption"],
        "head": table["head"],
        "parts": table["parts"],
        "rows": [[" ".join(cell) for cell in row] for row in rows],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("act", choices=sorted(TABLES))
    parser.add_argument("--tessdata-dir", default="build/tessdata_best")
    args = parser.parse_args()
    out = Path(f"extracted/{args.act}/tables")
    out.mkdir(parents=True, exist_ok=True)
    counts: dict[str, int] = {}
    for table in TABLES[args.act]:
        n = counts[table["section"]] = counts.get(table["section"], 0) + 1
        result = read_table(args.act, table, args.tessdata_dir)
        path = out / f"{table['section']}-{n}.json"
        path.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"{path}: {len(result['rows'])} rows")


if __name__ == "__main__":
    main()
