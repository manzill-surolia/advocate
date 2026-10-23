"""Check the CPC's Orders and rules against the edition's own list of them.

The First Schedule opens with a list of every Order and its rules' titles (WIPO copy pp. 43-69),
printed apart from their text. This reads that list from the OCR pages, writes it to
extracted/<act>/rule-list.tsv (order, rule, title, page), and compares it with the split
(content/<act>/orders.json and content/<act>/rules/):

  - an Order or rule in the list that the split didn't find, or one the split found that the list
    doesn't have;
  - a rule whose title differs from the list's, word by word.

The differences the edition itself makes are listed as known (KNOWN), so what is left is for a
person to look at in the PDF. Writes extracted/<act>/rules-check.txt. Changes nothing else.

    python3 scripts/check_rules.py cpc
"""

import csv
import difflib
import json
import re
import sys
from pathlib import Path

LIST_PAGES = range(43, 70)
# "आदेश 21" centred; an entry "12. शीर्षक ।" or "8क शीर्षक ।" at the margin (x 108).
HEADING = re.compile(r"^\W{0,3}\[?\s*(?:आदेश|अध्याय)\s+(\d{1,2}\s?[क-ह]?)\s*\]?$")
ENTRY = re.compile(r"^\W{0,2}\[?\s*(\d{1,3}[क-ह]{0,2})\s*(?:[.,]\s*|\s+)(\S.*)$")
# A lettered entry as OCR reads it beside the layer's digits: "3 उक …" (3क), "1 [ख …" (1ख). With a
# period after the number ("1. ग वाद …") the letter is a bracket misread, not part of the number.
LETTERED = re.compile(r"^\W{0,2}\[?\s*(\d{1,3})\s+[\[।]?\s*उ?([क-ठ])\s+(\S.*)$")
STRAY = re.compile(r"^[\[।]?\s*[क-ठ]\s+(?=\S)")
LETTERS = "कखगघङचछजझञटठ"
# The list's own slips, (page, y of the heading): page 63 prints Order 34's heading "आदेश 35" (Order
# 35's own follows lower on the page).
LIST_FIXES = {(63, 242): "34"}
# Differences the edition makes, not slips: the list has the ordinary Orders 11 and 15, which the
# text replaces (Order 11, for commercial suits) or leaves out (Order 15); the text has Orders 13क
# and 15क (commercial suits), which the list doesn't.
KNOWN = {"11": "the list has the ordinary Order 11; the text prints the commercial one",
         "15": "the list has Order 15; the text leaves it out",
         "13A": "commercial suits only: not in the list",
         "15A": "commercial suits only: not in the list"}


def latin_id(number: str) -> str:
    """"11क" → "11A"; OCR's ड for ङ ("6ड") is read as ङ."""
    number = number.replace(" ", "").replace("ड", "ङ")
    return re.sub(f"[{LETTERS}]", lambda m: chr(65 + LETTERS.index(m[0])), number)


def read_list(act: str) -> list[dict]:
    """The list's entries, in order: {order, rule, title, page}."""
    entries: list[dict] = []
    order = None
    started = False
    for page_no in LIST_PAGES:
        path = Path(f"extracted/{act}/pages/page-{page_no:03d}.json")
        page = json.loads(path.read_text(encoding="utf-8"))
        foot_y = page.get("footnote_y")
        for line in page["body"]:
            text = line["text"].strip()
            if line["y"] < 52 or (foot_y is not None and line["y"] >= foot_y - 2):
                continue
            if re.match(r"^पहली\s+अनुसूची", text):
                started = True
                continue
            if not started:
                continue
            if heading := HEADING.match(text):
                printed = heading[1].replace(" ", "")
                order = latin_id(LIST_FIXES.get((page_no, round(line["y"])), printed))
                continue
            if order is None or text == "नियम" or line["x"] > 150:
                continue  # the column head, an Order's title
            if (lettered := LETTERED.match(text)) and line["x"] < 112:
                entries.append({"order": order, "rule": latin_id(lettered[1] + lettered[2]), "title": lettered[3], "page": page_no})
            elif (entry := ENTRY.match(text)) and line["x"] < 112:
                entries.append({"order": order, "rule": latin_id(entry[1]), "title": STRAY.sub("", entry[2]), "page": page_no})
            elif entries and not entries[-1]["title"].rstrip().endswith(("।", "।]", "।)")):
                entries[-1]["title"] += " " + text  # a title wrapped onto the next line
            # Otherwise a second heading inside the same rule ("दावे के भाग का त्याग ।"): not its title.
    return entries


def words(text: str) -> list[str]:
    text = re.sub(r"[\[\]]", "", text)
    return re.sub(r"\s*।\s*$", "", text).split()


def main() -> None:
    act = sys.argv[1]
    listed = read_list(act)
    with Path(f"extracted/{act}/rule-list.tsv").open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, delimiter="\t", lineterminator="\n")
        writer.writerow(["order", "rule", "title", "page"])
        for e in listed:
            writer.writerow([e["order"], e["rule"], e["title"], e["page"]])
    orders = json.loads(Path(f"content/{act}/orders.json").read_text(encoding="utf-8"))
    rules = {f.stem: json.loads(f.read_text(encoding="utf-8")) for f in Path(f"content/{act}/rules").glob("*.json")}
    report: list[str] = []

    list_orders = list(dict.fromkeys(e["order"] for e in listed))
    text_orders = [o["number"] for o in orders]
    for o in list_orders:
        if o not in text_orders:
            report.append(f"आदेश {o}: in the list, not found in the text{' (known: ' + KNOWN[o] + ')' if o in KNOWN else ''}")
    for o in text_orders:
        if o not in list_orders:
            report.append(f"आदेश {o}: in the text, not in the list{' (known: ' + KNOWN[o] + ')' if o in KNOWN else ''}")

    found = {(r["order"], r["rule"]) for r in rules.values()}
    in_list = {(e["order"], e["rule"]) for e in listed}
    for e in listed:
        if (e["order"], e["rule"]) not in found and e["order"] not in KNOWN:
            report.append(f"आदेश {e['order']} नियम {e['rule']}: in the list (p. {e['page']}), not found in the text: {e['title']}")
    for r in sorted(rules.values(), key=lambda r: r["number"]):
        if (r["order"], r["rule"]) not in in_list and r["order"] not in KNOWN:
            report.append(f"आदेश {r['order']} नियम {r['rule']}: in the text, not in the list: {r['title_hi']}")

    titles = 0
    for e in listed:
        r = rules.get(f"{e['order']}-{e['rule']}")
        if r is None or e["order"] in KNOWN:
            continue
        a, b = words(r["title_hi"]), words(e["title"])
        if a != b:
            titles += 1
            diff = [f"{' '.join(a[i1:i2]) or '∅'} | {' '.join(b[j1:j2]) or '∅'}"
                    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes() if tag != "equal"]
            report.append(f"आदेश {e['order']} नियम {e['rule']}: title differs (text | list, p. {e['page']}): " + "; ".join(diff))

    out = Path(f"extracted/{act}/rules-check.txt")
    out.write_text("\n".join(report) + "\n", encoding="utf-8")
    print(f"{act}: {len(listed)} rules in the list ({len(list_orders)} Orders), {len(rules)} in the text "
          f"({len(text_orders)} Orders); {titles} titles differ; {len(report)} lines → {out}")


if __name__ == "__main__":
    main()
