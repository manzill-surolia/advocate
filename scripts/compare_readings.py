"""Compare two independent readings of the same page, word by word.

Reading A is the repaired Tesseract OCR (page-NNN.fixed.txt, made by
ocr_pages.py), reading B is a human/AI transcription of the page image
(page-NNN.read.txt). Where the two agree the text is very likely right; every
disagreement is listed in page-NNN.diff.txt for checking against the PDF.
If a resolved text (page-NNN.final.txt) exists, character accuracy of the raw
OCR, the repaired OCR and the transcription is measured against it.

Usage:
  python3 scripts/compare_readings.py extracted/bnss/test 1 5 71 73 240
"""

import argparse
import difflib
import re
import unicodedata
from collections import Counter
from pathlib import Path

# Devanagari letters, vowel signs and digits, plus ASCII word characters.
# The danda (U+0964/0965) is kept out so it becomes its own token.
WORD = re.compile(r"[ऀ-ॣ०-ॿ\w]+|[^\s\wऀ-ॣ०-ॿ]")

def normalise(text: str) -> str:
    text = unicodedata.normalize("NFC", text)
    text = text.replace("|", " ").replace("--", "—").replace("–", "—")
    text = text.replace("“", '"').replace("”", '"')
    return text


def tokens(text: str) -> list[str]:
    return WORD.findall(normalise(text))


def flat(text: str) -> str:
    return " ".join(tokens(text))


def edit_distance(a: str, b: str) -> int:
    previous = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        current = [i]
        for j, cb in enumerate(b, 1):
            current.append(min(previous[j] + 1, current[j - 1] + 1,
                               previous[j - 1] + (ca != cb)))
        previous = current
    return previous[-1]


def accuracy(reading: str, reference: str) -> float:
    a, b = flat(reading), flat(reference)
    return 1 - edit_distance(a, b) / max(len(b), 1)


def disagreements(a: list[str], b: list[str]) -> list[tuple[str, str, str]]:
    """(context, reading A, reading B) for every span where A and B differ."""
    found = []
    matcher = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            continue
        context = " ".join(b[max(j1 - 3, 0):j1])
        found.append((context, " ".join(a[i1:i2]), " ".join(b[j1:j2])))
    return found


def bag_agreement(a: list[str], b: list[str]) -> float:
    """Share of B's words also found in A, ignoring order (used for tables)."""
    common = sum((Counter(a) & Counter(b)).values())
    return common / max(len(b), 1)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("folder", type=Path)
    parser.add_argument("pages", type=int, nargs="+")
    args = parser.parse_args()

    for page in args.pages:
        stem = args.folder / f"page-{page:03d}"
        raw = stem.with_suffix(".ocr.txt").read_text(encoding="utf-8")
        ocr = stem.with_suffix(".fixed.txt").read_text(encoding="utf-8")
        read = stem.with_suffix(".read.txt").read_text(encoding="utf-8")
        a, b = tokens(ocr), tokens(read)
        diffs = disagreements(a, b)
        agree = 1 - sum(max(len(x.split()), len(y.split())) for _, x, y in diffs) / max(len(b), 1)

        print(f"== page {page}: {len(b)} words (reading), {len(a)} words (repaired OCR)")
        print(f"   word agreement in order: {agree:.1%}   ignoring order: {bag_agreement(a, b):.1%}")
        final = stem.with_suffix(".final.txt")
        if final.exists():
            reference = final.read_text(encoding="utf-8")
            print(f"   character accuracy vs final:  raw OCR {accuracy(raw, reference):.2%}"
                  f"   repaired OCR {accuracy(ocr, reference):.2%}"
                  f"   reading {accuracy(read, reference):.2%}")
        report = "\n".join(f"…{c} | OCR: {x or '∅'} | reading: {y or '∅'}" for c, x, y in diffs)
        stem.with_suffix(".diff.txt").write_text(report + "\n", encoding="utf-8")
        print(f"   {len(diffs)} disagreements → {stem.with_suffix('.diff.txt')}")


if __name__ == "__main__":
    main()
