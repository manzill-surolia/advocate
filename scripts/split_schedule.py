"""Build the First Schedule of an Act (the classification of offences) from its columns, for
the website.

Reads extracted/<act>/schedule/page-NNN.json (scripts/ocr_schedule.py) and writes
content/<act>/schedule/<page>.json, one file per page, content/<act>/schedule-1.json (the
Schedule's title and its pages in order) and extracted/<act>/schedule-report.txt.

Each page file is shaped like a section's, so the review scripts work on it unchanged: the
first page has the explanatory notes as text_hi, and every page has its rows as a table (Part I,
and Part II on the last page). A row is [section, offence, punishment, cognizable or not,
bailable or not, court]; a heading row (the CrPC's IPC chapters) is [title] alone. A row that
runs on to the next page stays with the page it starts on.

Rows: the columns are read apart, so a row's cells have to be put back together. A cell ends
with "।", or is one of the short entries printed without it ("यथोक्त", "जमानतीय"); a row ends
when all its cells have ended, and the next line starts a new row. A section number in the
first column always starts a row. A row whose sub-rows show no number ("यदि अपराध नहीं किया
जाता है") gets one row per sub-row, with the first column empty, as printed.

The last three columns hold a few entries over and over, and they matter most:
  * "संज्ञेय"/"असंज्ञेय" and "जमानतीय"/"अजमानतीय" differ by the "अ" in front, which OCR misreads
    in this small type ("ऊसजय", "सज्य"). A misread one-word entry is decided by its shape (a
    vowel letter in front is the "अ") together with its printed width (scripts/ocr_schedule.py
    measures it; the two words are 2-6 points apart, the boundary set from the entries both
    readings agree on, page by page), and only when they agree; otherwise it is flagged. A
    clear reading stands; it is flagged when the other reading differs and the width says the
    other word.
  * A court ("कोई मजिस्ट्रेट", "प्रथम वर्ग मजिस्ट्रेट", "सेशन न्यायालय") misread ("काड़ माजस्ट्रट")
    is corrected to the one it matches clearly best.
  * Any other entry must be one the Schedule prints at least twice and both readings agree on
    at least once, and not a near miss of a court or of one of the four words above (both
    models read "सेशन" as "सशन" in places). One that differs from such an entry only in vowel
    signs, bindus or halants is corrected to it, anything else is flagged for checking in the
    PDF. Nothing is ever corrected across "संज्ञेय"/"असंज्ञेय" or "जमानतीय"/"अजमानतीय".
Every correction is listed in the report. The section numbers must rise.

Every page gets "flags": the words where the second OCR reading differs from the first, for
proofreading.

Usage: python3 scripts/split_schedule.py bnss|crpc
"""

import difflib
import json
import re
import sys
from pathlib import Path

from review_words import same_letters
from split_sections import (ACTS as SECTION_ACTS, clean, has_letters, page_flags, paragraphs, plain_footnotes, proofread_items,
                            table_cell, unknown_proofread)

HEAD = ["धारा", "अपराध", "दंड", "संज्ञेय या असंज्ञेय", "जमानतीय या अजमानतीय", "किस न्यायालय द्वारा विचारणीय है"]
ACTS = {
    "bnss": {
        "pages": range(222, 260),
        "parts": ["I—भारतीय न्याय संहिता के अधीन अपराध", "II—अन्य विधियों के विरुद्ध अपराधों का वर्गीकरण"],
        "heads": [HEAD, ["अपराध", "संज्ञेय या असंज्ञेय", "जमानतीय या अजमानतीय", "न्यायालय द्वारा विचारणीय है"]],
    },
    "crpc": {
        "pages": range(137, 179),
        "parts": ["1. भारतीय दंड संहिता के अधीन अपराध", "II—अन्य विधियों के विरुद्ध अपराधों का वर्गीकरण"],
        "heads": [HEAD, ["अपराध", "संज्ञेय या असंज्ञेय", "जमानतीय या अजमानतीय", "किसी न्यायालय द्वारा विचारणीय है"]],
    },
}
TITLE = ("प्रथम अनुसूची", "अपराधों का वर्गीकरण")

# The short entries of the last columns, printed without "।" in the CrPC. A cell that is one of
# these has ended.
WHOLE = {"यथोक्त", "वही", "संज्ञेय", "असंज्ञेय", "जमानतीय", "अजमानतीय", "कोई मजिस्ट्रेट", "प्रथम वर्ग मजिस्ट्रेट",
         "सेशन न्यायालय", "मुख्य न्यायिक मजिस्ट्रेट", "महानगर मजिस्ट्रेट", "उच्च न्यायालय", "न्यायालय"}
NUMBER = re.compile(r"^\d+[क-ह]?(?:\(\d+\))?(?:\([क-ह]\))?(?:\(\d+\))?$")


def plain(text: str) -> str:
    """A cell's words without the danda, dashes and spaces that vary in print and OCR."""
    text = re.sub(r"[।|.,;]+", " ", clean(text))
    text = re.sub(r"(?<=[ऀ-ॿ])-\s*(?=[ऀ-ॿ])", "", text)  # "अजमान-तीय", a word broken at a line end
    return re.sub(r"\s+", " ", text).strip()


def ended(lines: list[dict]) -> bool:
    """Whether a cell is complete: its last line ends with "।", or it is a short whole entry."""
    if not lines:
        return True
    last = re.sub(r"[\s)\]]+$", "", lines[-1]["text"])
    if last.endswith(("।", "|")):
        return True
    # Brackets and footnote marks around an amended entry ("²[जमानतीय]") are not part of it.
    words = re.sub(r"[\[\]'’‘“”*!²¹³]|^\d(?=\[)", "", plain(" ".join(l["text"] for l in lines))).strip()
    return words in WHOLE or any(difflib.SequenceMatcher(a=words, b=w).ratio() > 0.85 for w in WHOLE if len(w) > 4)


def cell_text(lines: list[dict], col: int, part: int) -> str:
    text = ""
    for line in lines:
        part_text = line["text"].strip()
        text = text[:-1] + part_text if text.endswith("-") and not text.endswith(" -") else (f"{text} {part_text}" if text else part_text)
    text = table_cell(text)
    text = re.sub(r"\s+\.(?=\s)", "", text)  # a lone dot between words: a speck in print
    text = re.sub(r"(?<=\d)\.(?=\s+[ऀ-ॿ])", "", text)  # "7. वर्ष": the Schedule prints no dot after a number
    # A 1 read as a speck ("जो ( वर्ष से", ". मास के लिए") or put after the comma (",1000" for 1,000).
    text = re.sub(r"(?<![\d,])[.(]\s+(?=(?:वर्ष|मास|दिन)(?![ऀ-ॿ]))", "1 ", text)
    text = re.sub(r"(?<!\d),(\d)(\d{3})(?!\d)", r"\1,\2", text)
    # Footnote marks before an inserted "[" ("1[तीन वर्ष के लिए"), as in the sections.
    text = re.sub(r"(^|\s)[!'’‘“|*1]\s*\[", r"\1[", text)
    if part == 1 and col == 1:
        text = re.sub(r"[^\dक-ह()]", "", text.replace("[", "").replace("]", ""))
    return text


def line_flags(page: int, line: dict) -> list[str]:
    """Where the two readings of a line differ, as the sections' flags."""
    tidy = lambda t: re.sub(r"\s+(?=[।|])", "", clean(t))  # "जुर्माना ।" and "जुर्माना।" are one reading
    a, b = tidy(line["text"]).split(), tidy(line.get("b", "")).split()
    if not b:
        return []
    out = []
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(a=a, b=b, autojunk=False).get_opcodes():
        if tag == "equal" or i1 == i2:
            continue
        words, other = a[i1:i2], b[j1:j2]
        if not any(has_letters(w) for w in words + other):
            continue
        if all(len(re.sub(r"\W", "", w)) <= 2 for w in words + other):
            continue
        out.append(f"{' '.join(words)} ⟷ {' '.join(other) or '∅'} @{page}:{line['y']}:{line['col']}")
    return out


def bands(lines: list[dict]) -> list[list[dict]]:
    """Lines of all columns grouped by height: one printed line of the table."""
    out: list[list[dict]] = []
    for line in sorted(lines, key=lambda l: l["y"] + l["h"] / 2):
        middle = line["y"] + line["h"] / 2
        if out and abs(middle - (out[-1][0]["y"] + out[-1][0]["h"] / 2)) < 5:
            out[-1].append(line)
        else:
            out.append([line])
    return out


def build(act: str) -> tuple[list[dict], dict[int, list[dict]], list[str]]:
    cfg = ACTS[act]
    problems: list[str] = []
    pages: list[dict] = []
    rows: dict[int, list[dict]] = {1: [], 2: []}  # part → rows: {"page", "y", "cells": {col: [lines]}} or a heading
    current: dict[int, dict | None] = {1: None, 2: None}
    waiting: dict[int, list[dict]] = {1: [], 2: []}
    for page_no in cfg["pages"]:
        path = Path(f"extracted/{act}/schedule/page-{page_no:03d}.json")
        if not path.exists():
            problems.append(f"page {page_no}: not read yet")
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        pages.append(data)
        for part in data["parts"]:
            p = part["part"]
            events = [("line", band[0]["y"], band) for band in bands(part["lines"])]
            if p == 1:
                events += [("heading", h["y"], h) for h in data["headings"]]
            for kind, _y, item in sorted(events, key=lambda e: e[1]):
                if kind == "heading":
                    rows[p].append({"page": page_no, "y": item["y"], "heading": clean(item["text"])})
                    current[p] = None
                    continue
                cols = {l["col"] for l in item}
                row = current[p]
                # A line for a column whose cell has already ended, in a band that starts nothing:
                # an entry printed a little above its own row's first line ("यथोक्त" set 5 points
                # high). It waits, and joins the next row if that starts within a line's height.
                if row is not None and not (p == 1 and 1 in cols) and all(
                        c in row["cells"] and ended(row["cells"][c]) for c in cols) and not all(
                        ended(cell) for col, cell in row["cells"].items() if not (p == 1 and col == 1)):
                    waiting[p] += [dict(line, page=page_no) for line in item]
                    continue
                # (Part I's first column, the section number, has no "।" to end it.) The last three
                # columns' short entries only begin at the top of a row: all three beginning again,
                # their cells ended, is a new row even if a long cell lost its "।" to OCR.
                last = (4, 5, 6) if p == 1 else (2, 3, 4)
                starts = (row is None or (p == 1 and 1 in cols)
                          or all(ended(cell) for col, cell in row["cells"].items() if not (p == 1 and col == 1))
                          or (set(last) <= cols and all(ended(row["cells"].get(c, [])) for c in last)))
                # A row begins with its offence (or, in a sub-row, its punishment): a band of the
                # short entries alone, at the top of a page, waits for the row it belongs to.
                if starts and row is not None and not (p == 1 and 1 in cols) and cols <= set(last):
                    waiting[p] += [dict(line, page=page_no) for line in item]
                    continue
                if starts:
                    row = {"page": page_no, "y": item[0]["y"], "cells": {}}
                    rows[p].append(row)
                    current[p] = row
                held = [l for l in waiting[p] if l["page"] == page_no and item[0]["y"] - l["y"] < 14]
                if not starts:
                    held = []
                elif waiting[p] and len(rows[p]) > 1:
                    # Not close enough to the new row: the previous row's after all.
                    for line in waiting[p]:
                        if line not in held:
                            rows[p][-2]["cells"].setdefault(line["col"], []).append(line)
                waiting[p] = waiting[p] if not starts else []
                for line in held + item:
                    row["cells"].setdefault(line["col"], []).append(dict(line, page=line.get("page", page_no)))
    return pages, rows, problems


VOCAB_COLUMNS = {1: (4, 5, 6), 2: (2, 3, 4)}
# The two entries of each column decided by width (short, long), by part and column.
BY_WIDTH = {1: {4: ("संज्ञेय", "असंज्ञेय"), 5: ("जमानतीय", "अजमानतीय")},
            2: {2: ("संज्ञेय", "असंज्ञेय"), 3: ("जमानतीय", "अजमानतीय")}}
COURTS = ["कोई मजिस्ट्रेट", "प्रथम वर्ग मजिस्ट्रेट", "सेशन न्यायालय"]
COURT_COLUMN = {1: 6, 2: 4}


def bare(text: str) -> str:
    """plain(), without brackets either: the word itself."""
    return re.sub(r"[\[\]]", "", plain(text)).strip()


def widths(rows: dict[int, list[dict]]) -> dict[tuple[int, int, int | None], tuple[float, float, float]]:
    """For each column decided by width: the median width of each of its two words, where both
    readings agree on it, on each page and over the whole Schedule (page None), and the boundary
    halfway between. The type is not quite the same on every page (on two BNSS pages
    "अजमानतीय" is set 2.6 points narrower), so a page's own words are used when it has them."""
    out = {}
    for p, columns in BY_WIDTH.items():
        for col, pair in columns.items():
            seen: dict[int | None, dict[str, list[float]]] = {}
            for row in rows[p]:
                lines = row.get("cells", {}).get(col, [])
                if len(lines) == 1 and lines[0].get("ink") and bare(lines[0]["text"]) in pair \
                        and bare(lines[0].get("b", "")) == bare(lines[0]["text"]):
                    for key in (lines[0]["page"], None):
                        seen.setdefault(key, {w: [] for w in pair})[bare(lines[0]["text"])].append(lines[0]["ink"])
            whole = seen.get(None)
            if not whole or not all(whole.values()):
                continue
            median = lambda v: sorted(v)[len(v) // 2]
            for key, by_word in seen.items():
                short, long = (median(by_word[w]) if by_word[w] else median(whole[w]) for w in pair)
                out[(p, col, key)] = (short, long, (short + long) / 2)
    return out


def shape_hint(word: str, pair: tuple[str, str]) -> int | None:
    """Which of the two words a misreading looks like: a vowel letter in front ("ऊसजय",
    "अउसंज्ञेय") is the "अ"; the short word's first letter in front ("सज्य") is the short word."""
    if re.match(r"[अआइईउऊएऐओऔ]", word):
        return 1
    if word.startswith(pair[0][0]):
        return 0
    return None


def main() -> None:
    act = sys.argv[1]
    cfg = ACTS[act]
    pages, rows, problems = build(act)
    # Entries of the last three columns: how often each is printed, and how often both readings
    # agree on every line of it.
    counts: dict[str, list[int]] = {}
    for p, part_rows in rows.items():
        for row in part_rows:
            for col in VOCAB_COLUMNS[p]:
                lines = row.get("cells", {}).get(col)
                if lines:
                    tally = counts.setdefault(cell_text(lines, col, p), [0, 0])
                    tally[0] += 1
                    tally[1] += all(plain(l["text"]) == plain(l.get("b", "")) for l in lines)
    fixed_words = COURTS + [w for columns in BY_WIDTH.values() for pair in columns.values() for w in pair]
    near_miss = lambda t: bare(t) not in fixed_words and any(difflib.SequenceMatcher(a=bare(t), b=w).ratio() >= 0.8 for w in fixed_words)
    common = {t for t, (n, agreed) in counts.items() if n >= 2 and agreed and not near_miss(t)}
    # Entries known good: a cell that ends as one of these needs no proofreading of its lines.
    known = {plain(t) for t in common} | {plain(w) for w in WHOLE | set(fixed_words)}
    measured = widths(rows)
    for (p, col, page), (short, long, cut) in measured.items():
        if page is None:
            problems.append(f"part {p} column {col}: {BY_WIDTH[p][col][0]} {short} pt, {BY_WIDTH[p][col][1]} {long} pt wide; boundary {cut:.1f}")

    out_dir = Path(f"content/{act}/schedule")
    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("*.json"):
        old.unlink()
    section_cfg = SECTION_ACTS[act]
    records: dict[int, dict] = {}
    last_number = 0
    for page in pages:
        n = page["page"]
        records[n] = {"number": str(n), "title_hi": "", "text_hi": [], "tables": [], "footnotes": [],
                      "source": {"label": section_cfg["label"], "url": section_cfg["url"], "pdf_pages": [n],
                                 **({"gazette_pages": [n + section_cfg["page_offset"]]} if section_cfg["page_offset"] else {})},
                      "verified": False, "flags": []}
    first = pages[0]["page"] if pages else None
    if first is not None:
        # The explanatory notes, as ocr_pages.py read the first page: between the Schedule's
        # title and Part I's.
        data = json.loads(Path(f"extracted/{act}/pages/page-{first:03d}.json").read_text(encoding="utf-8"))
        body = data["body"]
        start = next((k for k, l in enumerate(body) if "वर्गीकरण" in l["text"]), -1) + 1
        # Part I's title ends its line ("…के अधीन अपराध"); note (1) has the words mid-line.
        end = next((k for k, l in enumerate(body) if k >= start and l["text"].strip().endswith("अधीन अपराध")), start)
        notes = body[start:end]
        records[first]["text_hi"] = [clean(t) for t in paragraphs(notes, min(l["x"] for l in notes), hanging=False)] if notes else []
        flags = page_flags(data)
        records[first]["flags"] += [f for k in range(start, end) for f in flags.get(k, [])]

    for p, part_rows in rows.items():
        ncols = 6 if p == 1 else 4
        for row in part_rows:
            record = records[row["page"]]
            if not record["tables"] or record["tables"][-1]["caption"] != cfg["parts"][p - 1]:
                record["tables"].append({"at": len(record["text_hi"]), "caption": cfg["parts"][p - 1],
                                         "head": cfg["heads"][p - 1], "rows": []})
            table = record["tables"][-1]
            if "heading" in row:
                table["rows"].append([re.sub(r"^[!'’‘“|*]\s*\[", "[", row["heading"])])  # a footnote mark before "["
                continue
            cells = []
            for col in range(1, ncols + 1):
                lines = row["cells"].get(col, [])
                text = cell_text(lines, col, p)
                where = f"@{lines[0]['page']}:{lines[0]['y']}:{col}" if lines else ""
                if (p, col, None) in measured and len(lines) == 1 and lines[0].get("ink"):
                    pair = BY_WIDTH[p][col]
                    short, long, cut = measured.get((p, col, lines[0]["page"]), measured[(p, col, None)])
                    word, ink = bare(text), lines[0]["ink"]
                    by_width = 0 if ink < cut else 1
                    margin = abs(ink - cut) / ((long - short) / 2)  # 1: as far as a typical word
                    # A bracket or a footnote mark ("²[जमानतीय]") widens the print: no width then.
                    marked = bool(re.search(r"[\[\]'’‘“”*!²¹³]", text))
                    if marked and word not in pair:
                        records[row["page"]]["flags"].append(f"स्तंभ {col} जांचें: {text} {where}")
                    elif word not in ("यथोक्त", "वही") and 0.75 * short < ink < 1.2 * long and len(word) <= 12 and not marked:
                        if word in pair:
                            # A clear reading stands, unless the other reading differs and the width
                            # says the other word plainly: then it is checked in the PDF.
                            if pair.index(word) != by_width and margin > 0.6 and bare(lines[0].get("b", "")) != word:
                                records[row["page"]]["flags"].append(f"स्तंभ {col} जांचें (चौड़ाई {ink} pt: {pair[by_width]}?): {text} {where}")
                        else:
                            hint = shape_hint(word, pair)
                            sure = (hint is not None and hint == by_width and margin > 0.3) or (hint is None and margin > 0.6)
                            if sure:
                                new = pair[by_width] + (" ।" if re.search(r"[।|]\s*$", text) else "")
                                problems.append(f"page {row['page']} y={row['y']}: column {col} {text!r} → {new!r} by its shape and width ({ink} pt)")
                                text = new
                            else:
                                records[row["page"]]["flags"].append(f"स्तंभ {col} जांचें (चौड़ाई {ink} pt: {pair[by_width]}?): {text} {where}")
                if col == COURT_COLUMN[p] and text and bare(text) not in COURTS and len(lines) <= 2 and len(bare(text)) <= 26:
                    scores = sorted(((difflib.SequenceMatcher(a=bare(text), b=c).ratio(), c) for c in COURTS), reverse=True)
                    if scores[0][0] >= 0.6 and scores[0][0] - scores[1][0] >= 0.15:
                        new = scores[0][1] + (" ।" if re.search(r"[।|]\s*$", text) else "")
                        problems.append(f"page {row['page']} y={row['y']}: column {col} {text!r} → {new!r} (court)")
                        text = new
                settled = col in VOCAB_COLUMNS[p] and re.sub(r"[\[\]]", "", plain(text)) in known
                for line in lines:
                    if not settled:
                        records[line["page"]]["flags"] += line_flags(line["page"], line)
                    if line.get("unsure"):
                        records[line["page"]]["flags"].append(
                            f"अंक जांचें (PDF में: {', '.join(line['pdf_digits'])}): {line['text']} @{line['page']}:{line['y']}:{line['col']}")
                if col in VOCAB_COLUMNS[p] and text and text not in common:
                    near = [c for c in common if plain(c) == plain(text) or same_letters(plain(c).replace(" ", ""), plain(text).replace(" ", ""))]
                    if len(near) == 1:
                        problems.append(f"page {row['page']} y={row['y']}: column {col} {text!r} read for {near[0]!r} — fixed")
                        text = near[0]
                    elif not text.startswith("इसके अनुसार"):
                        # The whole cell, for checking: "@page:y:column:bottom".
                        same = [l for l in lines if l["page"] == lines[0]["page"]]
                        bottom = round(max(l["y"] + l["h"] for l in same), 1)
                        records[row["page"]]["flags"].append(f"स्तंभ {col} जांचें: {text} {where}:{bottom}")
                cells.append(text)
            if p == 1 and cells[0]:
                base = int(re.match(r"\d+", cells[0])[0]) if re.match(r"\d+", cells[0]) else 0
                # Section numbers rise a few at a time: one out of order, or far ahead, or of an
                # odd shape ("60()": its letter lost) is checked in the PDF.
                doubt = ("odd shape" if not NUMBER.match(cells[0]) else f"after {last_number}" if base < last_number
                         else f"{base - last_number} after {last_number}" if last_number and base > last_number + 12 else "")
                if doubt:
                    first = row["cells"][1][0]
                    problems.append(f"page {row['page']} y={row['y']}: section {cells[0]!r}: {doubt}")
                    records[row["page"]]["flags"].append(f"अंक जांचें (धारा {cells[0]}, पिछली {last_number}): {cells[0]} "
                                                         f"@{first['page']}:{first['y']}:1")
                last_number = base
            if p == 1 and not any(cells[1:]):
                problems.append(f"page {row['page']} y={row['y']}: a row with only a number ({cells[0]!r})")
            table["rows"].append(cells)

    # The CrPC's footnotes (below the rule at the foot of a page), with the page they are on.
    for page in pages:
        n = page["page"]
        data = json.loads(Path(f"extracted/{act}/pages/page-{n:03d}.json").read_text(encoding="utf-8"))
        foot = data.get("footnote_y")
        notes = [l for l in data["body"] if foot is not None and l["y"] >= foot - 2]
        if notes:
            record = records[n]
            record["footnotes"] = [t for _owners, t in plain_footnotes(act, n, notes, foot, [], record)]

    order = []
    proofread_pages = proofread_items(act, "schedule-1")
    problems += unknown_proofread(act, "schedule-1", {str(n) for n in records})
    for n, record in records.items():
        if not record["footnotes"]:
            record.pop("footnotes")
        record["verified"] = str(n) in proofread_pages
        (out_dir / f"{n}.json").write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        order.append(str(n))
    Path(f"content/{act}/schedule-1.json").write_text(json.dumps(
        {"title_hi": TITLE[0], "subtitle_hi": TITLE[1], "parts": cfg["parts"], "pages": order},
        ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    report = Path(f"extracted/{act}/schedule-report.txt")
    report.write_text("\n".join(problems) + "\n", encoding="utf-8")
    total = sum(len(t["rows"]) for r in records.values() for t in r["tables"])
    flagged = sum(len(r["flags"]) for r in records.values())
    print(f"{act}: {total} rows on {len(records)} pages; {flagged} flagged words; {len(problems)} problems → {report}")


if __name__ == "__main__":
    main()
