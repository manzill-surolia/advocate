"""Pair the BNSS forms with the CrPC forms they replace, and check the sections the BNSS forms
cite against the pairs.

Most BNSS forms are the CrPC forms renumbered (BNSS form 2 = CrPC form 1, "अभियुक्त व्यक्ति को
समन"). The two lists are aligned in order by the likeness of their titles, so a new form or a
dropped one leaves a gap. A pair is kept when the titles are alike, or when the sections the
two forms cite are counterparts in content/mapping/bnss-crpc.csv.

The pairs also repair the BNSS form's "(धारा N देखिए)": OCR loses the digit 1 in the BNSS type
("(धारा 49 देखिए)" for 491), while the CrPC numbers come exactly from that PDF's text layer. A
BNSS number that is not a counterpart of the CrPC form's sections, but becomes one with 1s put
back, is corrected in content/bnss/forms/<n>.json.

Writes content/mapping/forms.csv (bnss,crpc; a blank cell: no counterpart) and
extracted/mapping/forms-report.txt. Run after scripts/split_forms.py for both Acts.

Usage: python3 scripts/pair_forms.py
"""

import csv
import difflib
import json
import re
from pathlib import Path

from ocr_pages import insert_ones

ALIKE = 0.6  # title likeness that pairs two forms on its own


def load(act: str) -> list[dict]:
    order = json.loads(Path(f"content/{act}/schedule-2.json").read_text(encoding="utf-8"))["forms"]
    return [json.loads(Path(f"content/{act}/forms/{n}.json").read_text(encoding="utf-8")) for n in order]


def likeness(a: str, b: str) -> float:
    return difflib.SequenceMatcher(a=a.split(), b=b.split(), autojunk=False).ratio()


def counterparts() -> dict[str, set[str]]:
    """CrPC section → its BNSS counterparts."""
    out: dict[str, set[str]] = {}
    with open("content/mapping/bnss-crpc.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["bnss"] and row["crpc"]:
                out.setdefault(row["crpc"], set()).add(row["bnss"])
    return out


def align(bnss: list[dict], crpc: list[dict], score) -> list[tuple[int | None, int | None]]:
    """The order-keeping pairing with the highest total score (pairs scoring 0 are gaps)."""
    n, m = len(bnss), len(crpc)
    best = [[0.0] * (m + 1) for _ in range(n + 1)]
    for i in range(n - 1, -1, -1):
        for j in range(m - 1, -1, -1):
            best[i][j] = max(best[i + 1][j], best[i][j + 1], score(i, j) + best[i + 1][j + 1] if score(i, j) else 0)
    pairs: list[tuple[int | None, int | None]] = []
    i = j = 0
    while i < n and j < m:
        if score(i, j) and best[i][j] == score(i, j) + best[i + 1][j + 1]:
            pairs.append((i, j))
            i, j = i + 1, j + 1
        elif best[i][j] == best[i + 1][j]:
            pairs.append((i, None))
            i += 1
        else:
            pairs.append((None, j))
            j += 1
    pairs += [(k, None) for k in range(i, n)] + [(None, k) for k in range(j, m)]
    return pairs


def main() -> None:
    bnss, crpc = load("bnss"), load("crpc")
    to_bnss = counterparts()
    problems: list[str] = []

    def expected(c: dict) -> set[str]:
        return {b for s in c["sections"] for b in to_bnss.get(s, set())}

    def repairable(number: str, want: set[str]) -> list[str]:
        digits = re.sub(r"\D", "", number)
        return [w for w in want if w != number and w.isdigit() and digits and (r := insert_ones(digits, w)) and r[0] == w]

    def score(i: int, j: int) -> float:
        b, c = bnss[i], crpc[j]
        alike = likeness(b["title_hi"], c["title_hi"])
        want = expected(c)
        cited = any(s in want or repairable(s, want) for s in b["sections"])
        return alike + (0.5 if cited else 0) if alike >= ALIKE or (cited and alike >= 0.3) else 0

    pairs = align(bnss, crpc, score)
    rows = []
    for i, j in pairs:
        b = bnss[i] if i is not None else None
        c = crpc[j] if j is not None else None
        rows.append((b["number"] if b else "", c["number"] if c else ""))
        if not (b and c):
            form = b or c
            problems.append(f"{'BNSS' if b else 'CrPC'} प्ररूप {form.get('label', form['number'])} ({form['title_hi']}): no counterpart")
            continue
        want = expected(c)
        fixed, changed = [], False
        for s in b["sections"]:
            if s in want or not want:
                fixed.append(s)
                continue
            options = repairable(s, want)
            if len(options) == 1:
                problems.append(f"BNSS प्ररूप {b['number']}: धारा {s} read for {options[0]} (CrPC प्ररूप {c.get('label', c['number'])}, धारा {', '.join(c['sections'])}) — fixed")
                fixed.append(options[0])
                changed = True
            else:
                fixed.append(s)
        if not any(s in want for s in fixed) and want:
            problems.append(f"BNSS प्ररूप {b['number']} (धारा {', '.join(fixed)}) ↔ CrPC प्ररूप {c.get('label', c['number'])} "
                            f"(धारा {', '.join(c['sections'])}, BNSS {', '.join(sorted(want, key=int))}): sections do not match — check")
        if likeness(b["title_hi"], c["title_hi"]) < ALIKE:
            problems.append(f"BNSS प्ररूप {b['number']} ↔ CrPC प्ररूप {c.get('label', c['number'])}: titles differ — paired by sections: "
                            f"{b['title_hi']} / {c['title_hi']}")
        if changed:
            path = Path(f"content/bnss/forms/{b['number']}.json")
            # The text says it too: "(धारा 49 देखिए)" is not in text_hi, but a section cited in the
            # body is left as read; only the list of sections the form is made under changes.
            b["sections"] = list(dict.fromkeys(fixed))
            path.write_text(json.dumps(b, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    out = Path("content/mapping/forms.csv")
    with out.open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["bnss", "crpc"])
        writer.writerows(rows)
    report = Path("extracted/mapping/forms-report.txt")
    report.write_text("\n".join(problems) + "\n", encoding="utf-8")
    paired = sum(1 for b, c in rows if b and c)
    print(f"{paired} pairs, {sum(1 for b, c in rows if not c)} BNSS forms new, {sum(1 for b, c in rows if not b)} CrPC forms dropped "
          f"→ {out}; {len(problems)} notes → {report}")


if __name__ == "__main__":
    main()
