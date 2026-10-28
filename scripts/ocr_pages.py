"""OCR pages of a Hindi PDF with Tesseract, then repair the errors Tesseract makes on
every page of these files.

The official PDFs have no usable Hindi text layer: the BNSS/BNS/BSA Gazette PDFs were made
with "Microsoft Print to PDF" (only some digits survive), and the CRPF CrPC PDF's layer
drops and reorders glyphs. Each page is rendered to an image and read with Tesseract's
Hindi model ("tessdata_best").

Layouts:
  gazette  Gazette pages: left margin (Act citations such as "2023 का 45") | body | right
           margin (section headings), cropped and read separately so margin text does not
           get mixed into the body. --columns sets where the body starts and ends: the BNSS's
           (119, 483) by default; the BNS's margin headings reach 123 pt, so it uses 134 508.
  plain    One column (the CrPC): the whole page below the header band.
  full     Schedule tables: the whole page, read line by line.
  form     Schedule forms: as "full", but the dotted blanks ("..........") are found in the
           image and erased before reading, then put back as "……". Left in, they make
           Tesseract garble the words next to them and drop lines like "तारीख.........."
           entirely. Words far apart on one line ("(न्यायालय की मुद्रा)   (हस्ताक्षर)") are
           kept apart by a tab. Needs numpy and Pillow.

Pages printed sideways (the CPC's registers) are listed with --rotate: the whole page is turned a
quarter turn clockwise before reading, its lines are in the turned page's points (its width is
the PDF page's height), and the text layer is not used on it (its boxes are for the page as
printed). --keep-words stores the words of the listed pages with their boxes. --cells-only reads
the ruled tables of pages already read, one cell at a time (each cell found by pdfplumber from
the PDF's ruling lines, cropped and read on its own, its dotted blanks put back as "……"; on a
--rotate page a tall narrow cell, whose text runs up the page, is turned upright first), and adds
them to the page's JSON as "cells": [{"bbox": [x0, y0, x1, y1], "text"}, ...], a cell's lines joined by "\n".

Repairs applied to the body (and margins):
  * Numbers: Tesseract drops the digit "1" in these fonts ("172" → "72", "(1)" → "(|)").
    Every number is re-read from tight high-resolution crops with a digits-only pass. The
    new reading is used only if the crops agree (3 of 4; all 4 for a 1 inside a number)
    and it differs from the original only by added 1s.
  * Roman clause numbers "(i)", "(ii)" are taken from the PDF's own text layer when it has
    them, where they are exact.
  * Letters: half-द read as "दू" (दूवारा → द्वारा), stray zero-width joiners, and a few
    vowel-sign mix-ups.

A second, independent reading of the body with Tesseract's other Hindi model ("tessdata",
--model-b) is stored too; scripts/split_sections.py flags the words where the two differ.

For every page it writes OUT_DIR/page-NNN.json:
  {"page", "layout", "body": [line...], "left": [line...], "right": [line...],
   "b": "second reading", "fixes": ["old → new", ...]}
  and, for --rotate, "rotated": 90; for --keep-words, "words": [[text, x0, y0, x1, y1], ...].
  where each line is {"x", "y", "h", "text", "conf"} (PDF points from the top-left; conf is
  the lowest word confidence on the line). Pages that already have a JSON file are skipped,
  so an interrupted run can be resumed.

Usage:
  python3 scripts/ocr_pages.py PDF OUT_DIR PAGES [--layout gazette|plain|full|form] [--top PT]
      [--columns LEFT RIGHT] [--tessdata-dir DIR] [--model-b DIR]
  PAGES is a list like "1-221" or "5 71 73".

Needs: pdftoppm, pdftotext and pdfinfo (poppler-utils), tesseract with "hin" and "eng".
"""

import argparse
import csv
import io
import json
import re
import subprocess
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

BUILD_DIR = Path("build/ocr")

# Gazette column bounds in PDF points (page is 612 x 792): where the body starts and ends, between
# the left and right margins (the BNSS's; see --columns).
GAZETTE_COLUMNS = (119, 483)
# Where the running header ends, by layout (Gazette pages: "भारत का राजपत्र असाधारण"; CrPC:
# the page number).
DEFAULT_TOP = {"gazette": 58, "full": 58, "form": 58, "plain": 52}

# Each number is re-read from these crops: (dpi, left padding, right padding in points).
# The "1" Tesseract drops often sits 3-5 pt left of the word box, so every crop pads at
# least 4 pt on the left. The first two are read for every number; the other two only
# when those suggest a change.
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
    conf: float = 100.0


def page_size(pdf: Path, page: int) -> tuple[float, float]:
    info = subprocess.run(["pdfinfo", "-f", str(page), "-l", str(page), str(pdf)],
                          check=True, capture_output=True, text=True).stdout
    match = re.search(r"Page\s+\d+ size:\s+([\d.]+) x ([\d.]+)", info)
    return float(match[1]), float(match[2])


def render(pdf: Path, page: int, dpi: int, name: str, x0: float, x1: float,
           y0: float, y1: float) -> Path:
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


def ocr_words(image: Path, x0: float, y0: float, dpi: int, psm: int,
              tessdata_dir: str | None) -> list[Word]:
    """OCR an image rendered from (x0, y0); return its words in PDF points."""
    tsv = tesseract(image, "hin", psm, tessdata_dir, "tessedit_create_tsv=1")
    scale = 72 / dpi
    words = []
    for row in csv.DictReader(io.StringIO(tsv), delimiter="\t", quoting=csv.QUOTE_NONE):
        text = (row["text"] or "").strip()
        if row["level"] != "5" or not text:
            continue
        left, top = int(row["left"]) * scale + x0, int(row["top"]) * scale + y0
        words.append(Word(text, left, top, left + int(row["width"]) * scale,
                          top + int(row["height"]) * scale,
                          (int(row["block_num"]), int(row["par_num"]), int(row["line_num"])),
                          float(row["conf"])))
    return words


def pdf_text_layer(pdf: Path, page: int) -> list[Word]:
    """Words in the PDF's own text layer, with exact positions."""
    xml = subprocess.run(
        ["pdftotext", "-f", str(page), "-l", str(page), "-bbox", str(pdf), "-"],
        check=True, capture_output=True, text=True,
    ).stdout
    pattern = re.compile(r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<')
    return [Word(text, float(x0), float(y0), float(x1), float(y1), (0, 0, 0))
            for x0, y0, x1, y1, text in pattern.findall(xml)]


def lines(words: list[Word]) -> list[dict]:
    """Words grouped into lines, in reading order, with the line's position."""
    grouped: dict[tuple[int, int, int], list[Word]] = {}
    for word in words:
        grouped.setdefault(word.line, []).append(word)
    return [{
        "x": round(min(w.x0 for w in ws), 1),
        "y": round(min(w.y0 for w in ws), 1),
        "h": round(max(w.y1 for w in ws) - min(w.y0 for w in ws), 1),
        "text": " ".join(w.text for w in ws),
        "conf": round(min(w.conf for w in ws)),
    } for ws in grouped.values()]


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
                old_digits = re.sub(r"\D", "", core)
                readings = [read_number(pdf, page, word, crop, tessdata_dir) for crop in NUMBER_CROPS[:2]]
                if not (readings[0] == readings[1] == old_digits and old_digits):
                    readings += [read_number(pdf, page, word, crop, tessdata_dir) for crop in NUMBER_CROPS[2:]]
                digits, count = Counter(readings).most_common(1)[0]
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


def repair_text(line: str, log: list[str], pronoun: bool = True) -> str:
    """Letter repairs, word by word. With pronoun=False, "मैं" is left as read: the forms, where
    "मैं" ("I") is common, decide it by sentence (scripts/split_forms.py)."""
    words = []
    for word in line.split(" "):
        new = word if word == "दूध" else HALF_DA.sub("द्", word)
        for old, replacement in LETTER_FIXES:
            new = new.replace(old, replacement)
        if pronoun and re.fullmatch(r"मैं[,;:]?", new) and not FIRST_PERSON.search(line):
            new = new.replace("मैं", "में")
        if new == "|":
            new = "।"
        new = re.sub(r"(?<=[ऀ-ॿ])\|$", " ।", new)
        # Hindi text has no full stops; dots after a word or ")" are print
        # artefacts ("सादा.", "(क)."). Dots after digits ("172.") are kept,
        # and so is a lone "." — it marks a section number OCR missed — and
        # a run of four or more, a blank to fill in on a Schedule form.
        new = re.sub(r"(?<=[ऀ-ॣ।)])\.{1,3}$", "", new)
        if re.fullmatch(r"\.{2,3}|_+", new):
            new = ""
        if new != word:
            log.append(f"{word} → {new or '∅'}")
        if new:
            words.append(new)
    return " ".join(words)


# --- digits from the text layer (CrPC) -----------------------------------------

# "()", "(|)", "(॥)" — a clause number whose digit Tesseract lost.
LOST_DIGIT = re.compile(r"\((?:\||॥|।)?\)")
# ASCII digits only: Python's \d also matches the Devanagari ० in "सं०".
DIGITS = re.compile(r"[0-9]+|#")


def mark_lost_digits(text: str) -> str:
    """Put a placeholder "#" where Tesseract dropped a number entirely: "()" clause numbers,
    a section line that starts with ". " ("1." lost), a bare "अध्याय" ("अध्याय 1")."""
    text = LOST_DIGIT.sub("(#)", text)
    text = re.sub(r"^\.\s", "#. ", text)
    return "अध्याय #" if text.strip() == "अध्याय" else text


# A token of the text layer that is all digits and punctuation: exact, since only its Hindi
# glyphs are damaged ("(1941", "1891,", "4)").
LAYER_NUMBER = re.compile(r"[0-9()\[\].,;:/–-]*[0-9][0-9()\[\].,;:/–-]*")
# What OCR makes of a number in this type: its 1s lost, read as "।" or "]" ("89]" for 1891), or
# nothing left between brackets ("—()" for "—(1)"). (Not "०": the text sets numbers in Latin
# digits, and "०" is the abbreviation mark of "सं०".)
OCR_NUMBER = re.compile(r"[0-9#][0-9।|\]#]*|(?<![ऀ-ॿ])[।|\]]+(?![ऀ-ॿ])|(?<=\()(?=\))")


def layer_numbers(layer: list[Word], marker_max: float) -> list[tuple[Word, bool]]:
    """The numbers of the text layer, each with its own place, and whether it is a whole token of
    digits and punctuation ("(1941", "1)") or digits inside a longer one ("1—जब"). The IPC's layer
    joins a footnote's words with zero-width joiners ("की\u200dिारा\u200d2"), so a number inside
    a token is given its share of the token's width, by characters. Footnote markers (under
    `marker_max` points) are left out."""
    out = []
    for lw in layer:
        if lw.y1 - lw.y0 < marker_max:
            continue
        width, at = (lw.x1 - lw.x0) / max(len(lw.text), 1), 0
        for part in lw.text.split("\u200d"):
            whole = LAYER_NUMBER.fullmatch(part) is not None
            for m in ([re.match(r".*", part)] if whole else re.finditer(r"[0-9]+", part)):
                a, b = at + m.start(), at + m.end()
                out.append((Word(m[0], lw.x0 + a * width, lw.y0, lw.x0 + b * width, lw.y1, (0, 0, 0)), whole))
            at += len(part) + 1
    return out


def place_layer_digits(words: list[Word], layer: list[Word], marker_max: float, log: list[str]) -> list[Word]:
    """Put each number of the text layer into the OCR word at its place (IPC).

    Tesseract loses this type's 1s ("89]" for 1891, "(941" for (1941), and drops a lone "1"
    altogether ("अनुसूची ," for "अनुसूची 1,"), so lines' numbers seldom line up for
    transplant_digits. The layer has every number and where it is: an OCR word of digits and
    punctuation at that place takes the layer's token; one with letters too, just the number;
    and a number with no OCR word at its place is put in as a word of its own."""
    out = list(words)
    claimed: set[int] = set()  # OCR words already given a number (by id)

    def fits(word: Word, number: str) -> bool:
        """The word holds a number OCR may have made of this one: its digits, in order, in it."""
        read = re.sub(r"[^0-9]", "", "".join(m[0] for m in OCR_NUMBER.finditer(word.text)))
        return bool(OCR_NUMBER.search(word.text)) and re.search(".*".join(read), re.sub(r"[^0-9]", "", number)) is not None

    for lw, whole in layer_numbers(layer, marker_max):
        mid_y, mid_x = (lw.y0 + lw.y1) / 2, (lw.x0 + lw.x1) / 2
        on_line = [w for w in out if w.y0 - 2 <= mid_y <= w.y1 + 2 and id(w) not in claimed]
        if not on_line:
            continue
        hit = next((w for w in on_line if w.x0 - 1 <= mid_x <= w.x1 + 1), None)
        if hit is None or not OCR_NUMBER.search(hit.text):
            # A number placed by its share of a joined token can land a little off: take the
            # nearest number OCR did read, if it can be this one.
            near = [w for w in on_line if fits(w, lw.text) and min(abs(w.x0 - lw.x1), abs(w.x1 - lw.x0), abs((w.x0 + w.x1) / 2 - mid_x)) < 15]
            hit = min(near, key=lambda w: abs((w.x0 + w.x1) / 2 - mid_x)) if near else hit
        if hit is not None and whole and not re.search(r"[ऀ-ॿ]", OCR_NUMBER.sub("", hit.text)):
            new_text = lw.text  # the OCR word is the number (and its brackets): take the layer's
        elif hit is not None and OCR_NUMBER.search(hit.text):
            new_text = OCR_NUMBER.sub(re.sub(r"[^0-9]", "", lw.text), hit.text, count=1)
        else:
            near = min(on_line, key=lambda w: min(abs(w.x0 - lw.x1), abs(w.x1 - lw.x0)))
            word = Word(lw.text, lw.x0, lw.y0, lw.x1, lw.y1, near.line)
            before = [i for i, w in enumerate(out) if w.line == near.line and w.x0 < lw.x0]
            out.insert(before[-1] + 1 if before else out.index(near), word)
            claimed.add(id(word))
            log.append(f"number put in from the PDF: {lw.text} @{round(lw.y0, 1)}")
            continue
        word = Word(new_text, hit.x0, hit.y0, hit.x1, hit.y1, hit.line, hit.conf)
        if new_text != hit.text:
            log.append(f"{hit.text} → {new_text} (PDF)")
        out[out.index(hit)] = word
        claimed.add(id(word))
    return out


def transplant_digits(page_lines: list[dict], layer: list[Word], log: list[str], marker_max: float = 8) -> None:
    """Replace each OCR line's numbers with the exact ones from the PDF text layer.

    The CrPC and IPC PDFs' text layers drop and reorder Hindi glyphs but keep every digit.
    Its words on the same line (by vertical centre) give the true numbers, in order; they
    are copied over only when the counts match. Superscript footnote markers (digits set
    smaller than `marker_max` points: the CrPC's under 8pt, the IPC's under 6.5pt, whose
    footnotes are set in 7.2pt) are not part of the line's text and are skipped."""
    words = [w for w in layer if not (re.fullmatch(r"\d+", w.text) and w.y1 - w.y0 < marker_max)]
    for line in page_lines:
        top, bottom = line["y"] - 3, line["y"] + line["h"] + 3
        on_line = sorted((w for w in words if top <= (w.y0 + w.y1) / 2 <= bottom), key=lambda w: w.x0)
        want = re.findall(r"[0-9]+", " ".join(w.text for w in on_line))
        text = mark_lost_digits(line["text"])
        have = list(DIGITS.finditer(text))
        # A footnote line starts with its marker number, which the text layer sets as a
        # superscript (skipped above): leave that first number as it is.
        if len(have) == len(want) + 1 and have[0].start() <= 3:
            have = have[1:]
        if len(have) != len(want):
            if have or want:
                log.append(f"digits? y={line['y']}: OCR {[m.group() for m in have]} PDF {want}")
                line["unsure"] = True
                line["pdf_digits"] = want
            continue
        if all(m.group() == d for m, d in zip(have, want)):
            continue
        out, last = [], 0
        for m, digits in zip(have, want):
            out += [text[last:m.start()], digits]
            last = m.end()
        new = "".join(out) + text[last:]
        log.append(f"{line['text']} → {new}")
        line["text"] = new


def footnote_top(layer: list[Word], height: float) -> float | None:
    """Where the footnote block starts: the run of lines set smaller than the body text that
    ends the page. (A small line with body text below it is not a footnote: some inserted
    provisos are set small too.)"""
    hindi = [w for w in layer if re.search(r"[ऀ-ॿ]", w.text)]
    if not hindi:
        return None
    body = sorted(w.y1 - w.y0 for w in hindi)[len(hindi) // 2]
    rows: dict[int, list[bool]] = {}
    for w in hindi:
        # The IPC's layer joins a line's words with ZWJ: count each of them.
        rows.setdefault(round(w.y0), []).extend([w.y1 - w.y0 < 0.9 * body] * len(w.text.strip("\u200d").split("\u200d")))
    top = None
    for y in sorted(rows, reverse=True):
        small = rows[y]
        # A footnote line has several small words; a lone small word is a stray glyph.
        if sum(small) >= 3 and sum(small) >= 0.6 * len(small) and y > height * 0.5:
            top = y
        elif sum(small) < 0.6 * len(small):
            break
    return float(top) if top is not None else None


def repaired_lines(words: list[Word], log: list[str]) -> list[dict]:
    out = []
    for line in lines(words):
        line["text"] = repair_text(line["text"], log)
        if line["text"]:
            out.append(line)
    return out


# --- dotted blanks (forms) ---------------------------------------------------------

BLANK = "……"  # how a dotted blank to fill in is written in the text
TAB_GAP = 30     # points: words further apart than this on one line are kept apart by a tab


def dark_components(dark) -> list[list[int]]:
    """The 8-connected blobs of a boolean image, as [x0, y0, x1, y1, pixels] (x1, y1 exclusive).
    Rows are taken as runs of dark pixels; a run joins every run above it that touches it."""
    import numpy as np

    padded = np.zeros((dark.shape[0], dark.shape[1] + 2), np.int8)
    padded[:, 1:-1] = dark
    ys, xs = np.nonzero(np.diff(padded, axis=1))
    parent: list[int] = []
    boxes: list[list[int]] = []

    def find(i: int) -> int:
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    rows: dict[int, list[int]] = {}
    for y, x in zip(ys.tolist(), xs.tolist()):
        rows.setdefault(y, []).append(x)  # run starts and ends alternate, left to right
    above: list[tuple[int, int, int]] = []
    previous = None
    for y in sorted(rows):
        edges = rows[y]
        if previous != y - 1:
            above = []
        current, j = [], 0
        for s, e in zip(edges[::2], edges[1::2]):
            run = len(parent)
            parent.append(run)
            boxes.append([s, y, e, y + 1, e - s])
            while j < len(above) and above[j][1] < s:
                j += 1
            k = j
            while k < len(above) and above[k][0] <= e:
                a, b = find(run), find(above[k][2])
                if a != b:
                    parent[b] = a
                k += 1
            current.append((s, e, run))
        above, previous = current, y
    blobs: dict[int, list[int]] = {}
    for i, (x0, y0, x1, y1, n) in enumerate(boxes):
        blob = blobs.setdefault(find(i), [x0, y0, x1, y1, 0])
        blob[0], blob[1] = min(blob[0], x0), min(blob[1], y0)
        blob[2], blob[3] = max(blob[2], x1), max(blob[3], y1)
        blob[4] += n
    return list(blobs.values())


def dot_leaders(image: Path, x0: float, y0: float, dpi: int) -> list[tuple[float, float, float, float]]:
    """The dotted blanks in a rendered page, as (x0, y0, x1, y1) in PDF points: four or more
    dots in a row on one baseline, each within 4 points of the last. A bindu or a lone full
    stop never makes such a run."""
    import numpy as np
    from PIL import Image

    pt = dpi / 72
    gray = np.array(Image.open(image).convert("L"))
    dots = sorted((b for b in dark_components(gray < 140)
                   if b[2] - b[0] <= 2.2 * pt and b[3] - b[1] <= 2.2 * pt and b[4] >= 3), key=lambda b: b[0])
    used, runs = set(), []
    for i, dot in enumerate(dots):
        if i in used:
            continue
        chain, middle = [i], (dot[1] + dot[3]) / 2
        for j in range(i + 1, len(dots)):
            if dots[j][0] - dots[chain[-1]][2] > 40 * pt:
                break
            if j not in used and dots[j][0] - dots[chain[-1]][2] <= 4 * pt and abs((dots[j][1] + dots[j][3]) / 2 - middle) <= 1.2 * pt:
                chain.append(j)
        if len(chain) >= 4:
            used.update(chain)
            chain = [dots[k] for k in chain]
            runs.append((x0 + min(d[0] for d in chain) / pt, y0 + min(d[1] for d in chain) / pt,
                         x0 + max(d[2] for d in chain) / pt, y0 + max(d[3] for d in chain) / pt))
    return runs


def erase(image: Path, boxes: list[tuple[float, float, float, float]], x0: float, y0: float, dpi: int) -> Path:
    """A copy of the image with the boxes (PDF points) painted white."""
    import numpy as np
    from PIL import Image

    pt = dpi / 72
    gray = np.array(Image.open(image).convert("L"))
    for bx0, by0, bx1, by1 in boxes:
        gray[max(round((by0 - y0 - 1) * pt), 0):round((by1 - y0 + 1) * pt),
             max(round((bx0 - x0 - 0.5) * pt), 0):round((bx1 - x0 + 0.5) * pt)] = 255
    out = image.with_name(image.stem + "-erased.png")
    Image.fromarray(gray).save(out)
    return out


def form_lines(words: list[Word], blanks: list[tuple[float, float, float, float]], log: list[str]) -> list[dict]:
    """Lines of a form: Tesseract's lines, each dotted blank put back on the line whose band holds
    it (or on a line of its own), "……" touching the word next to it when it touches it in print."""
    grouped: dict[tuple[int, int, int], list[Word]] = {}
    for word in words:
        grouped.setdefault(word.line, []).append(word)
    bands = list(grouped.values())
    loose: list[list[Word]] = []
    for bx0, by0, bx1, by1 in blanks:
        blank = Word(BLANK, bx0, by0, bx1, by1, (0, 0, 0))
        middle = (by0 + by1) / 2
        near = [ws for ws in bands if min(w.y0 for w in ws) - 2 <= middle <= max(w.y1 for w in ws) + 3]
        if near:
            min(near, key=lambda ws: abs(middle - sum(w.y1 for w in ws) / len(ws))).append(blank)
        elif (same := next((ws for ws in loose if abs((ws[0].y0 + ws[0].y1) / 2 - middle) < 3), None)):
            same.append(blank)
        else:
            loose.append([blank])
    out = []
    for ws in sorted(bands + loose, key=lambda ws: min(w.y0 for w in ws)):
        ws = sorted(ws, key=lambda w: w.x0)
        text = ws[0].text
        for prev, word in zip(ws, ws[1:]):
            gap = word.x0 - prev.x1
            sep = " \t " if gap > TAB_GAP else "" if BLANK in (word.text, prev.text) and gap < 2.5 else " "
            text += sep + word.text
        # The tab stays a word of its own through the letter repairs, which go word by word.
        text = repair_text(text, log, pronoun=False).replace(" \t ", "\t")
        text = re.sub(f"(?:{BLANK})+", BLANK, re.sub(f"{BLANK} {BLANK}", BLANK + BLANK, text))
        if text.strip():
            out.append({
                "x": round(ws[0].x0, 1),
                "x1": round(ws[-1].x1, 1),  # where the line ends: a short line ends its paragraph
                "y": round(min(w.y0 for w in ws), 1),
                "h": round(max(w.y1 for w in ws) - min(w.y0 for w in ws), 1),
                "text": text.strip(),
                "conf": round(min(w.conf for w in ws)),
            })
    return out


def parse_pages(spec: list[str]) -> list[int]:
    pages = []
    for part in spec:
        if "-" in part:
            first, last = map(int, part.split("-"))
            pages.extend(range(first, last + 1))
        else:
            pages.append(int(part))
    return pages


def render_turned(pdf: Path, page: int, dpi: int, band: tuple[float, float] | None = None) -> Path:
    """The whole page, turned a quarter turn clockwise: a page printed sideways, made upright. With
    a band (y0, y1), only that part of the page is printed sideways: the rest is whited out first,
    so its upright lines, on their side once turned, are not misread into the turned ones."""
    from PIL import Image

    width, height = page_size(pdf, page)
    image = render(pdf, page, dpi, "whole", 0, width, 0, height)
    if band is not None:
        image = erase(image, [(0, 0, width, band[0]), (0, band[1], width, height)], 0, 0, dpi)
    out = image.with_name(image.stem + "-turned.png")
    Image.open(image).rotate(-90, expand=True).save(out)
    return out


def parse_rotate(spec: list[str]) -> dict[int, tuple[float, float] | None]:
    """--rotate's pages: "293" (all of it printed sideways) or "294:0:476" (only that band)."""
    out: dict[int, tuple[float, float] | None] = {}
    for part in spec:
        page, *band = part.split(":")
        out[int(page)] = (float(band[0]), float(band[1])) if band else None
    return out


def read_cells(args: argparse.Namespace, page: int) -> list[dict]:
    """The page's ruled table cells, each read on its own (see the module docstring)."""
    import pdfplumber
    from PIL import Image

    layer = pdf_text_layer(args.pdf, page)
    with pdfplumber.open(args.pdf) as pdf:
        found = [c for t in pdf.pages[page - 1].find_tables() for row in t.rows for c in row.cells if c]
    cells = []
    for k, (x0, y0, x1, y1) in enumerate(found):
        if x1 - x0 < 6 or y1 - y0 < 6:
            continue
        image = render(args.pdf, page, args.dpi, f"cell-{k:03d}", x0 + 1, x1 - 1, y0 + 1, y1 - 1)
        log: list[str] = []
        tall = False
        if page in args.rotate:
            # A sideways page mixes both ways of setting: each cell is read as printed and turned
            # upright, and the reading Tesseract is surer of is kept.
            turned = image.with_name(image.stem + "-turned.png")
            Image.open(image).rotate(-90, expand=True).save(turned)
            up = ocr_words(turned, 0, 0, args.dpi, 6, args.tessdata_dir)
            flat = ocr_words(image, x0 + 1, y0 + 1, args.dpi, 6, args.tessdata_dir)

            def sure(found: list[Word]) -> float:
                return sum(w.conf for w in found) / len(found) if found else 0

            tall = sure(up) > sure(flat)
        # A cell's lines are kept apart: a costs table lists its items one to a line.
        if tall:
            text = "\n".join(line["text"] for line in form_lines(up, [], log))
        else:
            blanks = dot_leaders(image, x0 + 1, y0 + 1, args.dpi)
            words = ocr_words(erase(image, blanks, x0 + 1, y0 + 1, args.dpi), x0 + 1, y0 + 1, args.dpi, 6, args.tessdata_dir)
            if args.place_digits:
                words = place_layer_digits(words, [w for w in layer if x0 <= w.x0 and w.x1 <= x1 and y0 <= w.y0 and w.y1 <= y1],
                                           args.marker_max, log)
            text = "\n".join(line["text"] for line in form_lines(words, blanks, log))
        cells.append({"bbox": [round(v, 1) for v in (x0, y0, x1, y1)], "text": text.strip(), **({"tall": True} if tall else {})})
    return cells


def ocr_page(args: argparse.Namespace, page: int) -> dict:
    width, height = page_size(args.pdf, page)
    top = args.top if args.top is not None else DEFAULT_TOP[args.layout]
    turned = page in args.rotate
    layer = [] if turned else pdf_text_layer(args.pdf, page)
    log: list[str] = []
    result: dict = {"page": page, "layout": args.layout}
    if turned:
        result["rotated"] = 90
        width, height, top = height, width, 0

    columns = {"left": (0, args.columns[0]), "body": tuple(args.columns), "right": (args.columns[1], width)}
    if args.layout == "gazette":
        x0, x1 = columns["body"]
        psm = 4
    else:
        x0, x1 = 0, width
        psm = 6 if args.layout in ("full", "form") else 4
    image = render_turned(args.pdf, page, args.dpi, args.rotate[page]) if turned else render(args.pdf, page, args.dpi, "body", x0, x1, top, height)
    blanks: list[tuple[float, float, float, float]] = []
    if args.erase_markers and not turned:
        # The IPC's superscript markers run into the word after them: "³[विस्तार" is read
        # "शूविस्तार", its "[" lost. The text layer has each marker's box, so it is whited out
        # before reading. (Its right edge is pulled in: a "[" can start right after it.)
        marks = [(w.x0, w.y0, w.x1 - 0.6, w.y1) for w in layer
                 if re.fullmatch(r"\d+", w.text) and w.y1 - w.y0 < args.marker_max and w.y0 >= top]
        image = erase(image, marks, x0, top, args.dpi)
    if args.layout == "form":
        blanks = dot_leaders(image, x0, top, args.dpi)
        image = erase(image, blanks, x0, top, args.dpi)
        result["blanks"] = [[round(v, 1) for v in box] for box in blanks]

    def page_lines(found: list[Word], log: list[str]) -> list[dict]:
        return form_lines(found, blanks, log) if args.layout == "form" else repaired_lines(found, log)

    words = ocr_words(image, x0, top, args.dpi, psm, args.tessdata_dir)
    if args.place_digits and not turned:
        words = place_layer_digits(words, layer, args.marker_max, log)
    if page in args.keep_words:
        result["words"] = [[w.text, round(w.x0, 1), round(w.y0, 1), round(w.x1, 1), round(w.y1, 1)] for w in words]
    if turned:
        result["body"] = page_lines(words, log)  # no layer to take numbers from: read against a crop
    elif args.digits_from_layer:
        result["body"] = page_lines(words, log)
        transplant_digits(result["body"], layer, log, args.marker_max)
        result["footnote_y"] = footnote_top(layer, height)
    else:
        repair_numbers(args.pdf, page, words, layer, args.tessdata_dir, log)
        result["body"] = page_lines(words, log)

    for side in ("left", "right"):
        if args.layout != "gazette":
            result[side] = []
            continue
        sx0, sx1 = columns[side]
        side_image = render(args.pdf, page, args.dpi, side, sx0, sx1, top, height)
        side_words = ocr_words(side_image, sx0, top, args.dpi, 4, args.tessdata_dir)
        repair_numbers(args.pdf, page, side_words, layer, args.tessdata_dir, log)
        result[side] = repaired_lines(side_words, log)

    if args.model_b:
        b_words = ocr_words(image, x0, top, args.dpi, psm, args.model_b)
        result["b"] = "\n".join(line["text"] for line in page_lines(b_words, []))
    result["fixes"] = log
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("pdf", type=Path)
    parser.add_argument("out_dir", type=Path)
    parser.add_argument("pages", nargs="+", help='e.g. "1-221" or "5 71 73"')
    parser.add_argument("--layout", choices=["gazette", "plain", "full", "form"], default="gazette")
    parser.add_argument("--top", type=float, help="where the running header ends, in points")
    parser.add_argument("--columns", type=float, nargs=2, default=GAZETTE_COLUMNS, metavar=("LEFT", "RIGHT"),
                        help="where a Gazette page's body column starts and ends, in points (BNS: 134 508)")
    parser.add_argument("--dpi", type=int, default=400)
    parser.add_argument("--tessdata-dir", help="folder with hin/eng.traineddata (e.g. tessdata_best)")
    parser.add_argument("--model-b", help="folder with the second Hindi model (e.g. /usr/share/tesseract-ocr/5/tessdata)")
    parser.add_argument("--digits-from-layer", action="store_true",
                        help="copy numbers from the PDF text layer instead of re-reading them (CrPC, IPC)")
    parser.add_argument("--marker-max", type=float, default=8,
                        help="with --digits-from-layer: layer digits smaller than this (points) are footnote "
                             "markers, not text (CrPC 8, IPC 6.5)")
    parser.add_argument("--place-digits", action="store_true",
                        help="put the text layer's numbers into the OCR words at their places (IPC)")
    parser.add_argument("--erase-markers", action="store_true",
                        help="white out those markers before reading, so they do not run into the next word (IPC)")
    parser.add_argument("--rotate", nargs="*", default=[], metavar="PAGE[:Y0:Y1]",
                        help="pages printed sideways (or only the band Y0-Y1 of them): turned a quarter turn "
                             "clockwise before reading (CPC)")
    parser.add_argument("--keep-words", type=int, nargs="*", default=[], metavar="PAGE",
                        help="pages whose words are stored with their boxes, for ruled tables (CPC)")
    parser.add_argument("--cells-only", action="store_true",
                        help="only read the ruled tables' cells, one by one, into pages already read (CPC)")
    parser.add_argument("--force", action="store_true", help="redo pages that already have output")
    parser.add_argument("--footnotes-only", action="store_true",
                        help="only find the footnote block again, in pages already read (CrPC)")
    args = parser.parse_args()
    args.rotate = parse_rotate(args.rotate)

    args.out_dir.mkdir(parents=True, exist_ok=True)
    for page in parse_pages(args.pages):
        out = args.out_dir / f"page-{page:03d}.json"
        if args.cells_only:
            result = json.loads(out.read_text(encoding="utf-8"))
            if "cells" in result and not args.force:
                continue
            result["cells"] = read_cells(args, page)
            out.write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")
            print(f"page {page}: {len(result['cells'])} cells", flush=True)
            continue
        if args.footnotes_only:
            result = json.loads(out.read_text(encoding="utf-8"))
            result["footnote_y"] = footnote_top(pdf_text_layer(args.pdf, page), page_size(args.pdf, page)[1])
            out.write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")
            continue
        if out.exists() and not args.force:
            continue
        result = ocr_page(args, page)
        out.write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"page {page}: {len(result['body'])} lines, {len(result['fixes'])} repairs", flush=True)


if __name__ == "__main__":
    main()
