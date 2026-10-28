"""Correct the OCR slips the text itself proves, and list the rest for a person to check.

Signals, all from the Act's own text:

1. Second-reading flags (scripts/split_sections.py): where Tesseract's two Hindi models read
   a word differently. Most are the second model's mistakes and are dropped when the first
   reading's word is common in the Act. When the second model's word is common, the first
   model's word is rare (at most a fifth as often), and the two differ only in the signs on
   the same letters ("मजिस्ट्रिट" / "मजिस्ट्रेट", "दवारा" / "द्वारा"), the first reading is
   corrected everywhere: two independent signals agree.
2. A lost word-final halant: "अभिवाक" where the Act prints "अभिवाक्" at least five times as
   often (and at least ten times), corrected everywhere.
3. Marks the small type adds ("जिल्ला", "अपील्र" for "जिला", "अपील"), corrected when the word
   without them is used at least ten times and five times as often as the word with them.
4. Near-misses: a word used once or twice that has the same letters as a word used often,
   with one letter's vowel sign or mark different, not the last ("प्रारभिक" / "प्रारंभिक").
   Both models can make the same slip; these are listed for review.

With --apply, the corrections are written into content/<act>/sections/*.json and logged in
extracted/<act>/corrections.csv. What is left goes to extracted/<act>/review.csv.

With --part forms or --part schedule, the same is done for the Second Schedule's forms
(content/<act>/forms/) or the First Schedule's pages (content/<act>/schedule/, their tables
included), and with --part rules for the CPC's rules (content/cpc/rules/), into
extracted/<act>/<part>-corrections.csv and <part>-review.csv. Words are still
counted in the whole Act, sections included: a Schedule alone is too small to tell a rare word
from a slip.

Usage: python3 scripts/review_words.py bnss|bns|bsa|crpc|ipc|iea|cpc [--apply] [--part sections|forms|schedule|rules]
"""

import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

TOKEN = re.compile(r"[ऀ-ॣ०-ॿ]+")
SIGNS = "ऀ-ःऺ-ॏ॑-ॗॢॣ"
COMMON = 10       # a word used this often in the Act is taken as correctly read
RATIO = 5         # ... and a variant used at most a fifth as often is taken as a misreading
RARE = 2          # near-misses: a word used at most this often
ENDINGS = "ािीुूृेैोौंँ"  # vowel signs and bindus: not the halant
NOISE = [("ल्[लरनञ]", "ल"), ("लल", "ल"), ("ंं", "ं"), ("्(?=[ा-ौ])", "")]


def clusters(word: str) -> list[str]:
    """Split a word into letters with their vowel signs, so one edit = one printed glyph."""
    return re.findall(rf".[{SIGNS}]*", word)


def same_letters(a: str, b: str) -> bool:
    """Same letters in the same order, differing only in vowel signs, nukta, halant or bindu.
    "दवारा"/"द्वारा" also count: a halant added or lost on one letter."""
    ca, cb = clusters(a), clusters(b)
    if a == b:
        return False
    base_a = [c[0] for c in ca]
    base_b = [c[0] for c in cb]
    return base_a == base_b


def grammatical_ending(a: str, b: str) -> bool:
    """One word is the other with a vowel sign or bindu added at the end ("प्रवृत्ति" / "प्रवृत्त",
    "रिपोर्टे" / "रिपोर्ट", "सकतीं" / "सकती"). That is grammar, not a misreading; a final halant
    ("पश्चात" / "पश्चात्") or a changed sign ("जिसमैं" / "जिसमें") is not."""
    short, long = sorted((a, b), key=len)
    return long.startswith(short) and long[len(short):].strip(ENDINGS) == ""


def one_sign_inside(a: str, b: str) -> bool:
    """Exactly one letter's signs differ, and not the last letter's: endings change with
    grammar ("वर्ग"/"वर्गों"), while OCR slips fall anywhere ("प्रारभिक"/"प्रारंभिक")."""
    ca, cb = clusters(a), clusters(b)
    if len(ca) != len(cb):
        return False
    diff = [i for i, (x, y) in enumerate(zip(ca, cb)) if x != y]
    return len(diff) == 1 and diff[0] < len(ca) - 1


def cell_text(cell) -> str:
    """A table cell's text: the cell itself, or a CPC form's {"t": text, "c": span, …}."""
    return cell["t"] if isinstance(cell, dict) else cell


def main() -> None:
    act = sys.argv[1]
    apply = "--apply" in sys.argv
    part = sys.argv[sys.argv.index("--part") + 1] if "--part" in sys.argv else "sections"
    tag = "" if part == "sections" else f"{part}-"
    paths = sorted(Path(f"content/{act}/{part}").glob("*.json"))
    sections = {p: json.loads(p.read_text(encoding="utf-8")) for p in paths}
    others = [] if part == "sections" else [
        json.loads(p.read_text(encoding="utf-8")) for p in sorted(Path(f"content/{act}/sections").glob("*.json"))]

    def texts(s: dict) -> list[str]:
        # A Schedule's tables are its text; the sections' tables (BNSS 359, CrPC 320) are left as
        # they have always been counted, without them.
        cells = [cell_text(c) for t in s.get("tables", []) for row in t["rows"] for c in row] if part != "sections" else []
        return s["text_hi"] + [s["title_hi"]] + cells

    counts = Counter(w for s in others + list(sections.values()) for t in texts(s) for w in TOKEN.findall(t))

    # 1. Corrections proved by both signals.
    fixes: dict[str, str] = {}
    for s in sections.values():
        for flag in s.get("flags", []):
            if "⟷" not in flag:
                continue
            a, b = (TOKEN.findall(part) for part in flag.split("⟷", 1))
            if len(a) == len(b) == 1:
                wrong, right = a[0], b[0]
                if counts[right] >= COMMON and counts[wrong] * RATIO <= counts[right] and same_letters(wrong, right) \
                        and not grammatical_ending(wrong, right):
                    fixes[wrong] = right

    # 2. A word-final halant the OCR lost: "अभिवाक" where the Act prints "अभिवाक्" far more often.
    for w, n in counts.items():
        if not w.endswith("\u094d") and counts[w + "\u094d"] >= COMMON and n * RATIO <= counts[w + "\u094d"]:
            fixes[w] = w + "\u094d"

    # 3. Marks the small type adds: "ल" read as "ल्ल", "ल्र" or "लल" ("जिल्ला", "अपील्र"), a doubled
    # bindu, a halant before a vowel sign. Corrected when the word without the mark is common
    # and the word with it rare (at most a fifth as often).
    for w, n in counts.items():
        for noise, plain in NOISE:
            for m in re.finditer(noise, w):
                candidate = w[:m.start()] + plain + w[m.end():]
                if counts[candidate] >= COMMON and n * RATIO <= counts[candidate]:
                    fixes.setdefault(w, candidate)

    corrections = []
    if apply and fixes:
        pattern = re.compile(r"(?<![ऀ-ॿ])(" + "|".join(map(re.escape, sorted(fixes, key=len, reverse=True))) + r")(?![ऀ-ॿ])")
        for path, s in sections.items():
            changed = 0
            for key in ("text_hi",):
                new = []
                for t in s[key]:
                    t2, n = pattern.subn(lambda m: fixes[m[1]], t)
                    changed += n
                    new.append(t2)
                s[key] = new
            title, n = pattern.subn(lambda m: fixes[m[1]], s["title_hi"])
            s["title_hi"] = title
            if part != "sections":
                for table in s.get("tables", []):
                    for cells in table["rows"]:
                        for k, cell in enumerate(cells):
                            if isinstance(cell, dict):  # a CPC form's cell, with its spans
                                cell["t"], n = pattern.subn(lambda m: fixes[m[1]], cell["t"])
                            else:
                                cells[k], n = pattern.subn(lambda m: fixes[m[1]], cell)
                            changed += n
            changed += n
            settled = [f for f in s.get("flags", []) if "⟷" in f and TOKEN.findall(f.split("⟷")[0]) and all(w in fixes for w in TOKEN.findall(f.split("⟷")[0]))]
            s["flags"] = [f for f in s.get("flags", []) if f not in settled]
            if changed:
                corrections.append((s["number"], changed))
                path.write_text(json.dumps(s, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        with Path(f"extracted/{act}/{tag}corrections.csv").open("w", encoding="utf-8", newline="") as f:
            writer = csv.writer(f, lineterminator="\n")
            writer.writerow(["ocr_word", "corrected_to", "ocr_count", "correct_count"])
            for wrong, right in sorted(fixes.items(), key=lambda kv: -counts[kv[0]]):
                writer.writerow([wrong, right, counts[wrong], counts[right]])
        counts = Counter(w for s in others + list(sections.values()) for t in texts(s) for w in TOKEN.findall(t))

    # What a person should look at.
    by_bases: dict[tuple[str, ...], list[str]] = {}
    for w, n in counts.items():
        if n >= COMMON:
            by_bases.setdefault(tuple(c[0] for c in clusters(w)), []).append(w)
    rows = []
    seen_rows = set()
    for s in sections.values():
        for flag in s.get("flags", []):
            if "⟷" not in flag:
                # "@page:y" at the end, when given, places the line in the PDF.
                text, where = re.fullmatch(r"(.*?)(?: @(\d+:[\d.]+(?::\d+(?::[\d.]+)?)?))?", flag).groups()  # page:y[:column[:bottom]]
                rows.append([s["number"], "अंक", text, "", "", "", where or ""])
                continue
            a, b = (TOKEN.findall(part) for part in flag.split("⟷", 1))
            if apply:
                a = [fixes.get(w, w) for w in a]  # as the text now reads
                if a == b:
                    continue
            where = flag.rsplit("@", 1)[1] if "@" in flag else ""
            row = [s["number"], "दो पाठ", " ".join(a), " ".join(b),
                   " ".join(str(counts[w]) for w in a), " ".join(str(counts[w]) for w in b), where]
            if (any(counts[w] < COMMON for w in a) or any(counts[w] >= COMMON and w not in a for w in b)) and \
                    (s["number"], row[2], row[3]) not in seen_rows:
                seen_rows.add((s["number"], row[2], row[3]))
                rows.append(row)
        seen = set()
        for t in texts(s):
            for w in TOKEN.findall(t):
                if counts[w] > RARE or w in seen or len(clusters(w)) < 3:
                    continue
                seen.add(w)
                near = [c for c in by_bases.get(tuple(c[0] for c in clusters(w)), []) if one_sign_inside(w, c)]
                if near:
                    best = max(near, key=counts.__getitem__)
                    rows.append([s["number"], "मिलता-जुलता", w, best, str(counts[w]), str(counts[best]), ""])
    # By number: a rule's id ("21-11A") by its Order, then its rule; a CPC form's ("B-4A") by its
    # Appendix first.
    rows.sort(key=lambda r: (r[0][0] if r[0][:1].isalpha() else "", tuple(int(n) for n in re.findall(r"\d+", r[0])), r[0], r[1]))
    out = Path(f"extracted/{act}/{tag}review.csv")
    with out.open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["section", "kind", "word", "suggestion", "count", "suggestion_count", "where"])
        writer.writerows(rows)
    kinds = Counter(r[1] for r in rows)
    fixed = sum(n for _, n in corrections)
    print(f"{act}: {len(fixes)} OCR misreadings corrected ({fixed} places in {len(corrections)} sections"
          f"{'' if apply else ', dry run'}); {len(rows)} words to review {dict(kinds)} → {out}")


if __name__ == "__main__":
    main()
