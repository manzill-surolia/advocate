"""OCR selected pages of a Hindi Gazette PDF with Tesseract, then repair
the errors Tesseract makes on every page of these files.

The official BNSS/BNS/BSA PDFs were made with "Microsoft Print to PDF", so
their text layer holds only some digits and punctuation. Each page is rendered
to an image and read with Tesseract's Hindi model.

Gazette pages have three columns: a left margin (Act citations such as
"2023 का 45"), the body, and a right margin (section headings). They are
cropped and read separately so margin text does not get mixed into the body.
Schedule tables span the whole page, so use --layout full for those pages.

Repairs applied to the body text (written to page-NNN.fixed.txt):
  * Numbers: Tesseract drops the digit "1" in this font ("172" → "72",
    "(1)" → "(|)"). Every number is re-read from a tight 600 dpi crop with a
    digits-only pass, twice with different padding. The new reading is used
    only if both passes agree and it differs from the original by added 1s.
  * Roman clause numbers "(i)", "(ii)" are taken from the PDF's own text
    layer, where they are exact.
  * Letters: half-द read as "दू" (दूवारा → द्वारा), stray zero-width joiners,
    and a few vowel-sign mix-ups.
Every changed token is listed in page-NNN.fixes.txt for review.

For every page it writes, into OUT_DIR:
  page-NNN.ocr.txt     raw Tesseract body text
  page-NNN.fixed.txt   body text after the repairs above
  page-NNN.fixes.txt   each repair made, for review
  page-NNN.margin.txt  left and right margin text (gazette layout only)
  page-NNN.ocr.tsv     body words with Tesseract confidence scores

Usage:
  python3 scripts/ocr_pages.py source/bnss/H2023-46.pdf extracted/bnss/test 1 5 71 73 \
      [--layout gazette|full] [--dpi 400] [--tessdata-dir DIR]

Needs: pdftoppm and pdftotext (poppler-utils), tesseract with "hin" and "eng".
"""

import argparse
import csv
import io
import re
import subprocess
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

BUILD_DIR = Path("build/ocr")

# Column bounds in PDF points (page is 612 x 792), measured from the Gazette
# layout: header band at the top, then left margin | body | right margin.
HEADER_BOTTOM = 58
COLUMNS = {
    "left": (0, 119),
    "body": (119, 483),
    "right": (483, 612),
    "full": (0, 612),
}
PAGE_HEIGHT = 792

# Each number is re-read from these crops: (dpi, left padding, right padding
# in points). The "1" Tesseract drops often sits 3-5 pt left of the word box,
# so every crop pads at least 4 pt on the left.
NUMBER_CROPS = [(600, 4, 1), (600, 6, 1), (450, 4, 1), (800, 4, 1)]
NUMBER_VOTES = 3  # crops that must agree on a change (all of them for a 1 inside a number)
# A lone danda is really the number 1 or 11 after these words ("अध्याय ।")
# and before these ("। मास" = "1 मास").
NUMBER_BEFORE = {"अध्याय", "धारा", "उपधारा", "खंड", "अनुसूची"}
NUMBER_AFTER = {"मास", "वर्ष", "दिन", "दिनों", "सप्ताह", "घंटे"}
ROMAN = re.compile(r"^\(?([ivxl]+)\)?[.,;]?$")


@dataclass
class Word:
    text: str
    x0: float
    y0: float
    x1: float
    y1: float
    line: tuple[int, int, int]


def render(pdf: Path, page: int, dpi: int, name: str, x0: float, x1: float,
           y0: float = HEADER_BOTTOM, y1: float = PAGE_HEIGHT) -> Path:
    """Render the rectangle x0..x1, y0..y1 (PDF points, top-left origin)."""
    BUILD_DIR.mkdir(parents=True, exist_ok=True)
    stem = BUILD_DIR / f"{pdf.stem}-page-{page:03d}-{name}"
    scale = dpi / 72
    subprocess.run(
        ["pdftoppm", "-f", str(page), "-l", str(page), "-r", str(dpi), "-gray",
         "-x", str(round(x0 * scale)), "-y", str(round(y0 * scale)),
         "-W", str(round((x1 - x0) * scale)), "-H", str(round((y1 - y0) * scale)),
         "-png", "-singlefile", str(pdf), str(stem)],
        check=True,
    )
    return stem.with_suffix(".png")


def tesseract(image: Path, lang: str, psm: int, tessdata_dir: str | None,
              *config: str) -> str:
    command = ["tesseract", str(image), "stdout", "-l", lang, "--psm", str(psm)]
    if tessdata_dir:
        command += ["--tessdata-dir", tessdata_dir]
    for option in config:
        command += ["-c", option]
    return subprocess.run(command, check=True, capture_output=True, text=True).stdout


def ocr_words(pdf: Path, page: int, column: str, psm: int, dpi: int,
              tessdata_dir: str | None) -> tuple[list[Word], str]:
    """OCR one column; return its words in PDF points, plus the raw TSV."""
    x0, x1 = COLUMNS[column]
    image = render(pdf, page, dpi, column, x0, x1)
    tsv = tesseract(image, "hin", psm, tessdata_dir, "tessedit_create_tsv=1")
    scale = 72 / dpi
    words = []
    for row in csv.DictReader(io.StringIO(tsv), delimiter="\t", quoting=csv.QUOTE_NONE):
        text = (row["text"] or "").strip()
        if row["level"] != "5" or not text:
            continue
        left, top = int(row["left"]) * scale + x0, int(row["top"]) * scale + HEADER_BOTTOM
        words.append(Word(text, left, top, left + int(row["width"]) * scale,
                          top + int(row["height"]) * scale,
                          (int(row["block_num"]), int(row["par_num"]), int(row["line_num"]))))
    return words, tsv


def pdf_text_layer(pdf: Path, page: int) -> list[Word]:
    """Words in the PDF's own (partial) text layer, with exact positions."""
    xml = subprocess.run(
        ["pdftotext", "-f", str(page), "-l", str(page), "-bbox", str(pdf), "-"],
        check=True, capture_output=True, text=True,
    ).stdout
    pattern = re.compile(r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<')
    return [Word(text, float(x0), float(y0), float(x1), float(y1), (0, 0, 0))
            for x0, y0, x1, y1, text in pattern.findall(xml)]


def lines(words: list[Word]) -> list[str]:
    grouped: dict[tuple[int, int, int], list[str]] = {}
    for word in words:
        grouped.setdefault(word.line, []).append(word.text)
    return [" ".join(texts) for texts in grouped.values()]


# --- number repair ---------------------------------------------------------

def split_token(token: str) -> tuple[str, str, str]:
    """'(72).' → ('(', '72', ').')"""
    match = re.match(r"^([(\[]*)(.*?)([)\].,;:]*)$", token)
    return match[1], match[2], match[3]


def is_number_candidate(token: str, previous: str, following: str = "") -> bool:
    _, core, _ = split_token(token)
    if re.search(r"[0-9]", core) and not re.search(r"[ऀ-ॣ]{2,}", core):
        return True
    if token.startswith("(") and token.endswith(")") and core in {"", "|", "॥", "ए", "४", "।"}:
        return True
    return core in {"।", "|", "॥"} and (previous in NUMBER_BEFORE or following in NUMBER_AFTER)


NOISE = set("|॥।ए४ञ")  # what Tesseract's hin model writes for a missed "1"


def insert_ones(core: str, digits: str) -> tuple[str, bool] | None:
    """Rebuild core with the 1s that digits has extra, keeping commas and
    letters in place: ('0,000', '10000') → ('10,000', False),
    ('20(क', '210') → ('210(क', True). Returns None unless the only
    difference is added 1s; the flag says whether a 1 went inside the number."""
    old = [ch for ch in core if ch not in NOISE]
    out, j, inside = [], 0, False
    for ch in old:
        if ch.isdigit():
            while j < len(digits) and digits[j] != ch:
                if digits[j] != "1":
                    return None
                inside = inside or bool(out)
                out.append("1")
                j += 1
            if j == len(digits):
                return None
            j += 1
        out.append(ch)
    if any(ch != "1" for ch in digits[j:]):
        return None
    out_text = "".join(out)
    trailing = digits[j:]
    if trailing and out and not out[-1].isdigit():
        # "7ञ" or "(|)": the missing 1s belong after the last digit, if any.
        last = max((i for i, ch in enumerate(out) if ch.isdigit()), default=-1)
        out_text = "".join(out[:last + 1]) + trailing + "".join(out[last + 1:])
    else:
        out_text += trailing
    return out_text, inside


def read_number(pdf: Path, page: int, word: Word, crop: tuple[int, float, float],
                tessdata_dir: str | None) -> str:
    dpi, left, right = crop
    image = render(pdf, page, dpi, "number", word.x0 - left, word.x1 + right,
                   word.y0 - 2, word.y1 + 2)
    text = tesseract(image, "eng", 7, tessdata_dir,
                     "tessedit_char_whitelist=0123456789(),.:;")
    return re.sub(r"\D", "", text)


def roman_from_pdf(word: Word, layer: list[Word]) -> str | None:
    for item in layer:
        match = ROMAN.match(item.text)
        cx, cy = (item.x0 + item.x1) / 2, (item.y0 + item.y1) / 2
        if match and word.x0 - 3 <= cx <= word.x1 + 3 and word.y0 - 3 <= cy <= word.y1 + 3:
            return match[1]
    return None


def repair_numbers(pdf: Path, page: int, words: list[Word], layer: list[Word],
                   tessdata_dir: str | None, log: list[str]) -> None:
    previous = ""
    for i, word in enumerate(words):
        token = word.text
        following = words[i + 1].text if i + 1 < len(words) else ""
        if is_number_candidate(token, previous, following):
            prefix, core, suffix = split_token(token)
            replacement = None
            roman = roman_from_pdf(word, layer) if token.startswith("(") else None
            if roman:
                replacement = f"({roman}){suffix.lstrip(')')}"
            else:
                votes = Counter(read_number(pdf, page, word, crop, tessdata_dir)
                                for crop in NUMBER_CROPS)
                digits, count = votes.most_common(1)[0]
                rebuilt = insert_ones(core, digits) if digits else None
                if rebuilt and count >= (len(NUMBER_CROPS) if rebuilt[1] else NUMBER_VOTES):
                    replacement = f"{prefix}{rebuilt[0]}{suffix}"
            if replacement and replacement != token:
                log.append(f"{token} → {replacement}")
                word.text = replacement
        previous = word.text


# --- letter repair -----------------------------------------------------------

# Tesseract's hin model reads this font's half-द (द with a visible halant) as
# "दू", so द्व, द्ध, द्य ... come out as दूव, दूध, दूय. Words that really
# contain दू + one of these letters are rare; "दूध" (milk) is left alone.
HALF_DA = re.compile(r"दू(?=[वधयभगघम])")
LETTER_FIXES = [
    ("‌", ""), ("‍", ""),  # zero-width joiners break search
    ("दृव", "द्व"), ("दू्", "द्"), ("दृू", "द्"),
    ("ज्र", "ज्ञ"), ("ज्े", "ज्ञे"),  # संज्रेय / असंज्ेय → संज्ञेय / असंज्ञेय
    ("॑", "ं"),  # stress mark read for anusvara: आनुष॑गिक → आनुषंगिक
    ("ाौ", "ौ"), ("ॉौ", "ौ"), ("ाो", "ो"),
    ("--", "—"),
]
FIRST_PERSON = re.compile(r"हूं|हूँ")  # Schedule forms really say "मैं ... हूं"


def repair_letters(text: str, log: list[str]) -> str:
    fixed_lines = []
    for line in text.splitlines():
        words = []
        for word in line.split(" "):
            new = word if word == "दूध" else HALF_DA.sub("द्", word)
            for old, replacement in LETTER_FIXES:
                new = new.replace(old, replacement)
            if re.fullmatch(r"मैं[,;:]?", new) and not FIRST_PERSON.search(line):
                new = new.replace("मैं", "में")
            if new == "|":
                new = "।"
            new = re.sub(r"(?<=[ऀ-ॿ])\|$", " ।", new)
            # Hindi text has no full stops; dots after a word or ")" are print
            # artefacts ("सादा.", "(क)."). Dots after digits ("172.") are kept,
            # and so is a lone "." — it marks a section number OCR missed.
            new = re.sub(r"(?<=[ऀ-ॣ।)])\.+$", "", new)
            if re.fullmatch(r"\.{2,}|_+", new):
                new = ""
            if new != word:
                log.append(f"{word} → {new or '∅'}")
            if new:
                words.append(new)
        fixed_lines.append(" ".join(words))
    return "\n".join(fixed_lines) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("pdf", type=Path)
    parser.add_argument("out_dir", type=Path)
    parser.add_argument("pages", type=int, nargs="+")
    parser.add_argument("--layout", choices=["gazette", "full"], default="gazette")
    parser.add_argument("--dpi", type=int, default=400)
    parser.add_argument("--tessdata-dir", help="folder with hin/eng.traineddata (e.g. tessdata_best)")
    args = parser.parse_args()

    args.out_dir.mkdir(parents=True, exist_ok=True)
    for page in args.pages:
        out = args.out_dir / f"page-{page:03d}"
        column, psm = ("full", 6) if args.layout == "full" else ("body", 4)
        words, tsv = ocr_words(args.pdf, page, column, psm, args.dpi, args.tessdata_dir)
        out.with_suffix(".ocr.tsv").write_text(tsv, encoding="utf-8")
        out.with_suffix(".ocr.txt").write_text("\n".join(lines(words)) + "\n", encoding="utf-8")

        log: list[str] = []
        layer = pdf_text_layer(args.pdf, page)
        repair_numbers(args.pdf, page, words, layer, args.tessdata_dir, log)
        fixed = repair_letters("\n".join(lines(words)), log)
        out.with_suffix(".fixed.txt").write_text(fixed, encoding="utf-8")

        if args.layout == "gazette":
            margins = []
            for side in ("left", "right"):
                side_words, _ = ocr_words(args.pdf, page, side, 4, args.dpi, args.tessdata_dir)
                repair_numbers(args.pdf, page, side_words, layer, args.tessdata_dir, log)
                text = repair_letters("\n".join(lines(side_words)), log)
                if text.strip():
                    margins.append(f"[{side}]\n{text}")
            out.with_suffix(".margin.txt").write_text("\n".join(margins), encoding="utf-8")
        out.with_suffix(".fixes.txt").write_text("\n".join(log) + "\n", encoding="utf-8")
        print(f"page {page}: {len(log)} repairs → {out.with_suffix('.fixed.txt')}")


if __name__ == "__main__":
    main()
