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
    python3 scripts/compare_copies.py cpc --part rules

With --part rules, the CPC's rules (content/cpc/rules/, the First Schedule's Orders split by
split_sections.split_orders) are compared instead, into extracted/<act>/rules-copies-diff.tsv, with
verdicts in rules-copies-checked.csv. With --part forms, its Appendices' forms (content/cpc/forms/,
split by split_forms.split_appendices, their tables included) and the उपाबंध (content/cpc/annex.json,
as "annex"), into forms-copies-diff.tsv and forms-copies-checked.csv.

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
        # The First Schedule's Orders (pages 77-205), in place of the first copy's "orders" settings.
        "rules": {
            "pages": range(77, 206),
            "omitted_orders": {"15": (111, 479)},
            "omitted_rules": {(85, 386): "19क", (88, 133): "5", (192, 653): "13", (193, 266): "15", (193, 482): "18"},
            "line_fixes": [(82, "अध्याय 5", "आदेश 5"),
                           (126, "डिक्री-मालिक", "डिक्री—मालिक"),
                           (186, "वहां कुर्की-) 1 जहां", "वहां कुर्की—(1) जहां"),
                           (167, "[10क वाद-मित्र", "[2क. वाद-मित्र"),
                           (163, "कुछ मामलों में) 9 सरकार", "कुछ मामलों में9 सरकार")],
        },
        # The Appendices and the उपाबंध (pages 205-304), in place of split_forms.APPENDICES' settings. The
        # first copy's line fixes are tried on this copy's pages too (its page is the first's + 7):
        # the same lines are garbled the same way where the type is the same.
        "forms": {
            "pdf": "source/cpc/cpc-1908-hindi-2018.pdf",
            "folder": "extracted/cpc/appendix-pages-2018",
            "turned": "extracted/cpc/appendix-turned-2018",
            "pages": range(205, 305),
            "start": (205, 620),
            "sideways": {300: (0, 842), 301: (0, 476)},
            "footnotes": False,
            "page_shift": 7,
            # Appendix छ's heading: its letter lost by OCR.
            "line_fixes": [(288, "^परिशिष्ट$", "परिशिष्ट छ")],
        },
    },
}


def split_copy(act: str, part: str = "sections") -> dict[str, dict]:
    copy = COPIES[act]
    if part == "forms":
        import split_forms as sf
        first = sf.APPENDICES[act]
        cfg = {**first, **{k: v for k, v in copy["forms"].items() if k not in ("page_shift", "line_fixes")}}
        cfg["line_fixes"] = [(p + copy["forms"]["page_shift"], a, b) for p, a, b in first["line_fixes"]] + copy["forms"]["line_fixes"]
        records, _appendices, annex, _problems = sf.split_appendices(act, cfg)
        found = {r["number"]: r for r in records}
        found["annex"] = {"number": "annex", "title_hi": annex["title_hi"], "text_hi": annex["text_hi"]}
        return found
    own = {k: v for k, v in copy.items() if k not in ("name", "rules", "forms")}
    if part == "rules":
        # The first copy's settings for its Orders (as split_sections.split_orders reads them), then
        # this copy's own: its PDF, its type, and its own page numbers and garbled lines.
        key = f"{act}-rules-{copy['name']}"
        ss.ACTS[key] = {**{k: v for k, v in ss.ACTS[act].items() if k not in ss.SECTIONS_ONLY},
                        **ss.ACTS[act]["orders"], "last": 0,
                        **{k: v for k, v in own.items() if k not in ("pages", "line_fixes", "footnote_tops", "omitted_sections")},
                        **copy["rules"]}
        ss.REFERENCE_END = re.compile(ss.REFERENCE_END.pattern.replace(")$", "|(?<!अधि)नियम|आदेश)$"))
    else:
        key = f"{act}-{copy['name']}"
        ss.ACTS[key] = {**ss.ACTS[act], **own}
    pages = []
    for page in ss.ACTS[key]["pages"]:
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
    if part == "rules":
        return {f"{s['order']}-{s['number']}": s for s in sections}
    return {s["number"]: s for s in sections}


def words(title: str, paragraphs: list[str], tables: list[dict] = ()) -> list[str]:
    cells = [c["t"] if isinstance(c, dict) else c for t in tables for row in t["rows"] for c in row]
    text = " ".join([title] + paragraphs + cells)
    return re.sub(r"\s+", " ", text).split()


def main() -> None:
    act = sys.argv[1]
    part = sys.argv[sys.argv.index("--part") + 1] if "--part" in sys.argv else "sections"
    prefix = "" if part == "sections" else f"{part}-"
    second = split_copy(act, part)
    checked = {}
    path = Path(f"extracted/{act}/{prefix}copies-checked.csv")
    if path.exists():
        for row in csv.DictReader(path.open(encoding="utf-8")):
            checked[(row["section"], row["first"], row["second"])] = row["verdict"]
    rows, open_rows = [], 0
    files = sorted(Path(f"content/{act}/{part}").glob("*.json"),
                   key=lambda f: (f.stem[0] if f.stem[:1].isalpha() else "", tuple(int(n) for n in re.findall(r"\d+", f.stem)), f.stem))
    if part == "forms":
        files.append(Path(f"content/{act}/annex.json"))
    for f in files:
        first = json.loads(f.read_text(encoding="utf-8"))
        if f.stem == "annex":
            first = {**first, "number": "annex"}
        other = second.get(first["number"])
        if other is None:
            rows.append((first["number"], f"({part[:-1]})", "(not found)", "missing"))
            open_rows += 1
            continue
        a = words(first["title_hi"], first["text_hi"], first.get("tables", []) if part == "forms" else [])
        b = words(ss.clean(other["title_hi"]), [ss.clean(t) for t in other["text_hi"]],
                  other.get("tables", []) if part == "forms" else [])
        for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
            if tag == "equal":
                continue
            one, two = " ".join(a[i1:i2]), " ".join(b[j1:j2])
            verdict = checked.get((first["number"], one, two), "")
            open_rows += not verdict
            rows.append((first["number"], one, two, verdict))
    out = Path(f"extracted/{act}/{prefix}copies-diff.tsv")
    with out.open("w", encoding="utf-8", newline="") as fh:
        fh.write(f"section\tfirst\t{COPIES[act]['name']}\tverdict\n")
        for row in rows:
            fh.write("\t".join(row) + "\n")
    print(f"{act}: {len(rows)} differences between the copies, {open_rows} not yet checked → {out}")


if __name__ == "__main__":
    main()
