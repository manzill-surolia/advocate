"""Read an Act's second copy (another official PDF of the same edition) the same way as its first,
and list every word where the two readings differ, section by section. Two copies set in different
type are misread in different places, so where they agree the text is very likely right; where
they differ, the difference is either an OCR slip in one of them or a real difference between the
copies. Each one is looked at in both PDFs and recorded in extracted/<act>/copies-checked.csv:

    section,first,second,verdict
    54,पृथक्करण,पृथक्‍करण,second OCR slip

Verdicts: "second OCR slip" (the site's text is right), "first OCR slip" (a decision corrects
it in extracted/<act>/decisions.csv), "copies differ" (listed in docs/TEXT-PIPELINE.md).

    python3 scripts/compare_copies.py cpc

Reads content/<act>/sections/ (the first copy, after steps 3-5) and extracted/<act>/pages-<copy>/
(the second copy's OCR); writes extracted/<act>/copies-diff.tsv. Changes nothing else.
"""

import csv
import difflib
import json
import re
import sys
from pathlib import Path

import split_sections as ss

# The second copy of each Act that has one: its PDF, its OCR and its own settings, which replace the
# first copy's in split_sections.ACTS (the same edition, set again: its pages and type differ).
COPIES = {
    "cpc": {
        "name": "2018",
        "pdf": "source/cpc/cpc-1908-hindi-2018.pdf",
        "pages": range(8, 51),
        # Set as the IEA copy: markers 7.2pt, footnotes 8.8pt, a footnote's own number 5.5pt.
        "footnote_sizes": {"mark": (6.5, 8), "number": 8, "row": 8, "rule_gap": 4},
        "footnote_tops": {8: 399.0},
        "omitted_sections": {"66": (29, 401), "110": (41, 91)},
        # OCR lines a step garbled, as in the first copy: §§68-72's number, §111क's start, and
        # §33's heading dash read as "-".
        "line_fixes": [(29, "68-68. 72 सिविल", "68—72. सिविल"),
                       (41, "[क 111 [फिडरल न्यायालयों को अपीलें]", "[111क. [फेडरल न्यायालयों को अपीलें]"),
                       (18, "डिक्री-न्यायालय", "डिक्री—न्यायालय")],
    },
}


def split_copy(act: str) -> dict[str, dict]:
    copy = COPIES[act]
    key = f"{act}-{copy['name']}"
    ss.ACTS[key] = {**ss.ACTS[act], **{k: v for k, v in copy.items() if k != "name"}}
    pages = []
    for page in copy["pages"]:
        path = Path(f"extracted/{act}/pages-{copy['name']}/page-{page:03d}.json")
        if path.exists():
            pages.append(json.loads(path.read_text(encoding="utf-8")))
    cfg = ss.ACTS[key]
    ss.ACT_FIXES.update(cfg.get("word_fixes", {}))
    for page_no, wrong, right in cfg.get("line_fixes", []):
        for page in pages:
            if page["page"] == page_no:
                for line in page["body"]:
                    line["text"] = line["text"].replace(wrong, right)
    for page in pages:
        if page["page"] in cfg.get("footnote_tops", {}):
            page["footnote_y"] = cfg["footnote_tops"][page["page"]]
    if cfg.get("asterisk_rows"):
        ss.asterisk_rows(key, pages)
    sections, _chapters, _problems = ss.split_plain(key, pages)
    return {s["number"]: s for s in sections}


def words(title: str, paragraphs: list[str]) -> list[str]:
    text = " ".join([title] + paragraphs)
    return re.sub(r"\s+", " ", text).split()


def main() -> None:
    act = sys.argv[1]
    second = split_copy(act)
    checked = {}
    path = Path(f"extracted/{act}/copies-checked.csv")
    if path.exists():
        for row in csv.DictReader(path.open(encoding="utf-8")):
            checked[(row["section"], row["first"], row["second"])] = row["verdict"]
    rows, open_rows = [], 0
    for f in sorted(Path(f"content/{act}/sections").glob("*.json"), key=lambda f: (int(re.match(r"\d+", f.stem)[0]), f.stem)):
        first = json.loads(f.read_text(encoding="utf-8"))
        other = second.get(first["number"])
        if other is None:
            rows.append((first["number"], "(section)", "(not found)", "missing"))
            open_rows += 1
            continue
        a = words(first["title_hi"], first["text_hi"])
        b = words(ss.clean(other["title_hi"]), [ss.clean(t) for t in other["text_hi"]])
        for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
            if tag == "equal":
                continue
            one, two = " ".join(a[i1:i2]), " ".join(b[j1:j2])
            verdict = checked.get((first["number"], one, two), "")
            open_rows += not verdict
            rows.append((first["number"], one, two, verdict))
    out = Path(f"extracted/{act}/copies-diff.tsv")
    with out.open("w", encoding="utf-8", newline="") as fh:
        fh.write(f"section\tfirst\t{COPIES[act]['name']}\tverdict\n")
        for row in rows:
            fh.write("\t".join(row) + "\n")
    print(f"{act}: {len(rows)} differences between the copies, {open_rows} not yet checked → {out}")


if __name__ == "__main__":
    main()
