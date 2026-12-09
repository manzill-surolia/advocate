"""Build an Act's text for the site from its official PDF.

    python3 scripts/build_text.py mva

Reads acts/<act>.json and the PDF it names, rebuilds the text from the PDF's
text layer (scripts/pdftext.py), and writes:

    content/<act>/act.json             the Act's title block (number, date, long title)
    content/<act>/chapters.json        the chapters, each with its sections in order
    content/<act>/sections/<id>.json   one file per section
    extracted/<act>/split-report.txt   counts and checks; read it after every run

Nothing in content/ is edited by hand: the next run would undo it. A word the
PDF's text layer gets wrong is fixed in extracted/<act>/fixes.csv, and a section
proofread against the PDF is listed in extracted/<act>/verified.csv.

Footnote markers stay where the PDF prints them, as "[^n]", n counting the
section's own footnotes from 1; the footnotes' text is in "footnotes".
"""

from __future__ import annotations

import collections
import csv
import json
import re
import shutil
import sys
from dataclasses import dataclass, field, replace
from pathlib import Path

import pdftext

ROOT = Path(__file__).resolve().parent.parent

LETTERS = "कखगघङचछजझञटठ"  # a lettered section's letter -> A, B, C … in its id (41क is 41A), as on advocate
BOLD_ON, BOLD_OFF = "", ""
MARK_OPEN, MARK_CLOSE = "", ""
MARKER = re.compile(f"{MARK_OPEN}(\\d+):(\\d+){MARK_CLOSE}")
DASHES = "—––―"  # the last is U+2015, the Transfer of Property Act's dash after some titles
SECTION_START = re.compile(
    rf"^(?P<lead>(?:{MARK_OPEN}\d+:\d+{MARK_CLOSE})?[\[*]?)\s*{BOLD_ON}\s*(?P<lead2>[\[*]?)\s*(?P<num>\d+)(?P<letter>[{LETTERS}]?)(?:{BOLD_OFF}\.\s*{BOLD_ON}|\.)\s*(?P<rest>.*)$",
    re.S,
)


def latin_id(number: str, letter: str) -> str:
    return number + (chr(65 + LETTERS.index(letter)) if letter else "")


@dataclass
class Line:
    page: int
    y: float
    x0: float
    x1: float
    size: float
    text: str  # logical Unicode, with bold and marker sentinels
    bold: bool  # most of its letters are bold
    problems: list[str] = field(default_factory=list)

    @property
    def plain(self) -> str:
        return strip_sentinels(self.text).strip()


def strip_sentinels(text: str) -> str:
    return text.replace(BOLD_ON, "").replace(BOLD_OFF, "")


def is_marker(g: pdftext.Glyph, cfg: dict) -> bool:
    return g.font == "latin" and g.size <= cfg["marker_max"] and g.text.strip() != ""


def group_lines(glyphs: list[pdftext.Glyph], cfg: dict, small_max: float) -> list[tuple[float, list[pdftext.Glyph]]]:
    """Glyphs grouped into lines by baseline, top to bottom; each line keeps the page's drawing order.

    Glyphs set smaller than `small_max` (footnote markers and numbers) are raised above
    their line, so they join the nearest line below them.
    """
    base = [g for g in glyphs if not (g.font == "latin" and g.size <= small_max)]
    # A zero-width sign joins a line but doesn't start one (JJ 2015 sets some ु 2.5 pt below their line).
    ys = sorted({round(g.y0, 1) for g in base if (g.text.strip() or g.font == "dev") and not (g.font == "dev" and g.x1 - g.x0 < 0.5)}, reverse=True)
    baselines: list[float] = []
    for y in ys:
        if baselines and baselines[-1] - y < 2.5:
            continue
        baselines.append(y)
    members: dict[float, list[pdftext.Glyph]] = collections.defaultdict(list)
    for g in glyphs:
        if g.font == "latin" and g.size <= small_max:
            below = [b for b in baselines if b <= g.y0 + 0.5 and g.y0 - b < 8]
            if not below:
                continue
            members[max(below)].append(g)
        else:
            near = min(baselines, key=lambda b: abs(b - g.y0)) if baselines else None
            if near is not None and abs(near - g.y0) > 2.5 and g.font == "dev" and g.x1 - g.x0 < 0.5:
                # A sign set lower than its line (Mangal drops the ु of "हुई" 3–4 pt) joins the line just above it.
                above = [b for b in baselines if 0 < b - g.y0 <= 5]
                near = min(above) if above else near
            if near is None or abs(near - g.y0) > 5 or (abs(near - g.y0) > 2.5 and not (g.font == "dev" and g.x1 - g.x0 < 0.5)):
                continue
            members[near].append(g)
    return [(b, across(members[b])) for b in baselines if members[b]]


def across(glyphs: list[pdftext.Glyph]) -> list[pdftext.Glyph]:
    """A line's glyphs in the page's drawing order, unless the page drew the line in pieces.

    Some pages draw a line's last words first and then the line from its start (the Electricity
    Act's p. 50, 11 lines). Such a line jumps back by more than a word, and is put in order across
    the page instead; each glyph keeps the signs drawn over it, and the space after it.
    """
    right = None
    for g in glyphs:
        if right is not None and g.x0 < right - 15:
            break
        right = g.x1 if right is None else max(right, g.x1)
    else:
        return glyphs
    pieces: list[list[pdftext.Glyph]] = []
    for g in glyphs:
        last = pieces[-1][-1] if pieces else None
        if last and g.x1 - g.x0 < 0.5 and not last.x0 - 0.5 <= g.x0 <= last.x1 + 0.5:
            # A sign drawn after a piece from elsewhere on the line goes with the glyph it stands over
            # (the Employee's Compensation Act's p. 6: "क" … "दु" "े", the े is के's).
            # If that glyph comes later (p. 6's reph of "पूर्ण", drawn before "पूण"), the sign is a piece of its own.
            home = next((piece for piece in reversed(pieces) if piece[0].x0 - 0.5 <= g.x0 <= max(h.x1 for h in piece) + 0.5), None)
            if home is not None:
                home.append(g)
            elif 0 < g.x0 - last.x1 < 2.5:
                # A sign set just right of the glyph drawn before it is that glyph's: Mangal places the
                # halant of "पश्चात्" 1.5 pt right of त, over the space after it (JJ 2015, p. 11).
                pieces[-1].append(g)
            else:
                pieces.append([g])
        elif last and (g.x1 - g.x0 < 0.5 or last.x0 - 0.5 <= g.x0 < last.x1 - 0.5):
            pieces[-1].append(g)
        else:
            pieces.append([g])
    # A zero-width sign stands at the right edge of the glyph it belongs to, where the next glyph starts:
    # a piece that opens with one goes before a piece that starts there (the Contract Act's p. 7, "भ" "ू" "ल";
    # p. 17, "स" "ं" "िव", whose ं is drawn first on the line).
    pieces.sort(key=lambda piece: piece[0].x0 - (0.3 if piece[0].x1 - piece[0].x0 < 0.5 else 0))
    return [g for piece in pieces for g in piece]


def drop_false_spaces(glyphs: list[pdftext.Glyph]) -> list[pdftext.Glyph]:
    """Leave out space glyphs that leave no visible gap.

    Word sets a space after some halants and half forms that it draws with no width
    ("पश्चात् वर्ती", "आड् मान", "संलग् न" are printed पश्चात्वर्ती, आड्मान, संलग्न); a real
    word break is at least a quarter of an em wide.

    Such a space can also be the word's own space, misplaced: then the word's end, a letter or two
    on, has a word-wide gap with no space glyph in it, and the space goes there (the PDP Act's
    "संक्षिप्त नाम", in धारा 1).
    """
    keep, moved, right = [], None, None
    for i, g in enumerate(glyphs):
        if g.text.isspace():
            # A zero-width sign is set over the glyph it follows, and Mangal sets a word-final halant inside the
            # space after it (JJ 2015's "पश्चात् उसकी"): the gap is measured from the last glyph with width.
            # (Only for Mangal: in ArialUnicodeMS the halant's own position is what tells "आड्मान" from a break.)
            before = next((h for h in reversed(glyphs[:i]) if not h.text.isspace()
                           and not (h.font == "dev" and h.x1 - h.x0 < 0.5 and "Mangal" in h.fontname)), None)
            after = next((h for h in glyphs[i + 1:] if not h.text.isspace()), None)
            if before and after and abs(after.y0 - before.y0) < 3 and after.x0 - before.x1 < 0.12 * g.size:
                moved = g
                continue
            moved = None
        elif moved and right is not None and abs(g.y0 - moved.y0) < 3 and g.x0 - right > 0.25 * moved.size:
            keep.append(replace(moved, x0=right, x1=g.x0))
            moved = None
        keep.append(g)
        right = g.x1 if right is None else max(right, g.x1)
    return keep


def line_text(glyphs: list[pdftext.Glyph], table: pdftext.GlyphTable, page: int, cfg: dict, marker_max: float):
    """A line's text in logical order, bold runs wrapped in sentinels, markers as placeholders."""
    tokens: list[pdftext.Token] = []
    for g in drop_false_spaces(glyphs):
        if g.font == "latin" and g.size <= marker_max and g.text.strip().isdigit():  # a small "*" (a repeal) stays text
            if tokens and tokens[-1].kind == "marker":
                tokens[-1].text += g.text
            else:
                tokens.append(pdftext.Token("marker", g.text))
            continue
        tokens.extend(pdftext.to_tokens([g], table, page))
    ordered, problems = pdftext.logical_order(tokens)
    out, bold = [], False
    for t in ordered:
        if t.kind == "marker":
            out.append(f"{MARK_OPEN}{page}:{t.text}{MARK_CLOSE}")
            continue
        if t.kind != "space" and t.bold != bold:
            out.append(BOLD_ON if t.bold else BOLD_OFF)
            bold = t.bold
        out.append(t.text)
    if bold:
        out.append(BOLD_OFF)
    text = "".join(out)
    text = re.sub(rf"\s*{BOLD_OFF}{BOLD_ON}\s*", lambda m: " " if " " in m.group(0) else "", text)
    return text, problems


def read_lines(pages: list[pdftext.Page], table: pdftext.GlyphTable, cfg: dict):
    """Body lines of every page, and each page's footnotes {number: text}."""
    body: list[Line] = []
    footnotes: dict[int, dict[str, str]] = {}
    for page in pages:
        header_y = 780
        glyphs = [g for g in page.glyphs if g.y0 < header_y]
        rule = page.rule_y
        main = [g for g in glyphs if rule is None or g.y0 > rule]
        if cfg.get("drop_small_devanagari"):
            # JJ 2015's p. 11 has 8 pt letters printed over its 10 pt text, left from an editing layer:
            # above the footnotes, Devanagari smaller than the body's is not the Act's.
            # The same layer leaves invisible Latin glyphs with no text (ArialMT 31), which hide the spaces they overlap.
            main = [g for g in main if not (g.font == "dev" and g.size < cfg["body_size"][0]) and not (g.font == "latin" and g.text == "")]
        foot = [g for g in glyphs if rule is not None and g.y0 < rule]
        for y, members in group_lines(main, cfg, cfg["marker_max"]):
            text, problems = line_text(members, table, page.number, cfg, cfg["marker_max"])
            visible = [g for g in members if g.text.strip() or g.font == "dev"]
            visible = [g for g in visible if not (g.font == "dev" and g.text.isspace())]
            if not strip_sentinels(text).strip():
                continue
            # A page number printed a little lower than usual (the Explosive Substances Act's "2"): a centred number at the top.
            if re.fullmatch(r"\d+", strip_sentinels(text).strip()) and y > 740 and abs((min(g.x0 for g in visible) + max(g.x1 for g in visible)) / 2 - 297.6) < 30:
                continue
            letters = [g for g in visible if not is_marker(g, cfg)]
            size = collections.Counter(round(g.size) for g in letters).most_common(1)[0][0]
            bold = sum(g.bold for g in letters) > len(letters) / 2
            body.append(Line(page.number, y, min(g.x0 for g in visible), max(g.x1 for g in visible), size, text, bold, problems))
        notes: dict[str, str] = {}
        current = None
        for y, members in group_lines(foot, cfg, cfg["footnote_number_max"]):
            number = "".join(g.text for g in members if g.font == "latin" and g.size <= cfg["footnote_number_max"]).strip()
            rest = [g for g in members if not (g.font == "latin" and g.size <= cfg["footnote_number_max"])]
            text, _ = line_text(rest, table, page.number, cfg, 0)
            text = strip_sentinels(text).strip()
            if number:
                current = number
                notes[current] = text
            elif current and text:
                notes[current] = join_lines(notes[current], text)
        footnotes[page.number] = {k: tidy(v) for k, v in notes.items()}
    return body, footnotes


def join_lines(a: str, b: str) -> str:
    a = a.rstrip()
    if a.endswith("-") and not a.endswith(" -"):
        return a + b.lstrip()
    return a + " " + b.lstrip()


def tidy(text: str) -> str:
    text = re.sub(r"[ \t ]+", " ", text)
    return text.strip()


def page_margins(lines: list[Line]) -> dict[int, tuple[float, float]]:
    """The text block's left and right edge, the same on every page.

    Measured over the whole Act: a page of definitions has no line at the left edge
    (they all hang 36 pt in), so a page's own lines can't show it.
    """
    body = [l for l in lines if l.size <= 11]
    right = max(l.x1 for l in body)
    left = min(l.x0 for l in body if l.x1 > right - 15)
    return {l.page: (left, right) for l in lines}


def is_centered(line: Line, margins) -> bool:
    left, right = margins.get(line.page, (72, 523))
    return line.x0 - left > 40 and abs((line.x0 - left) - (right - line.x1)) < 40


@dataclass
class Block:
    kind: str  # "chapter", "heading", "para"
    text: str
    pages: list[int]
    lines: list[Line]


# A lettered sub-heading inside a chapter: "क.––प्रवेशन लैंगिक हमला और उसके लिए दंड".
SUBHEADING = re.compile(rf"^[क-ह]\.\s*[{DASHES}-]")
# A schedule's heading: "अनुसूची", "पहली अनुसूची", "अनुसूची 1".
SCHEDULE = re.compile(r"^(?:(?:पहली|दूसरी|तीसरी|चौथी|पांचवीं|पाँचवीं|छठी|सातवीं|आठवीं|नौवीं|नवीं|दसवीं|ग्यारहवीं|बारहवीं|प्रथम|द्वितीय|तृतीय|चतुर्थ|पंचम|षष्ठ|सप्तम|अष्टम|नवम|दशम)\s+)?अनुसूची(?:\s+[\dIVX]+)?$")
# The heading over a section's illustrations, as printed: "दृष्टांत", "दृष्टान्त", and the Contract Act's slip "दष्टांत".
ILLUSTRATIONS = re.compile(r"दृ?ष्टा(?:ं|न्)त")
OPENER = re.compile(rf"^(?:{MARK_OPEN}\d+:\d+{MARK_CLOSE})?\[?\s*(?:\([^)\s]{{1,6}}\)|परन्तु|परंतु|स्पष्टीकरण|उदाहरण|दृष्टांत|\*)")
ENDS_CLAUSE = re.compile(r"[।;:]\s*[—–-]*\s*\]?\s*$")


def blocks_of(lines: list[Line], margins) -> list[Block]:
    """Lines joined into paragraphs and headings, across pages.

    A paragraph's first line is indented; its other lines hang 36 pt to the left of
    it. So a line starts a new paragraph when the line before ends short, when it
    moves left of that hanging edge (the closing words after a list of clauses),
    or when it opens with a label ("(क)", "(2)", "परन्तु", "* * *") and either
    stands right of the hanging edge or follows a line that ends a clause.
    """
    blocks: list[Block] = []
    prev: Line | None = None
    first_x = 0.0  # the current paragraph's first-line indent
    for line in lines:
        plain = line.plain
        left, right = margins.get(line.page, (72, 523))
        x = line.x0 - left
        # A line of rules, or a lone bracket (JJ 2015's p. 11 prints "(" and ")" left from an edit).
        if re.fullmatch(r"[_\-–—\s]+|[()]", plain):
            continue
        if blocks and blocks[-1].kind == "chapter" and prev is None and not SECTION_START.match(line.text.strip()):
            blocks.append(Block("heading", plain, [line.page], [line]))
            prev = line
            continue
        # "भाग": the Arms Act prints its chapter 3 so. An inserted chapter's heading opens with a marker and "[" (UAPA's "²[अध्याय 4").
        if re.fullmatch(r"\[?(?:अध्याय|भाग)\s+\d+[क-ह]?", MARKER.sub("", plain).strip()):
            blocks.append(Block("chapter", plain, [line.page], [line]))
            prev = None
            continue
        # A table's title ("सारणी", the Electricity Act's धारा 152) is part of its section, not a sub-heading;
        # so is the heading over a section's illustrations ("दृष्टांत", the Contract Act).
        if line.bold and is_centered(line, margins) and not SECTION_START.match(line.text.strip()) and plain != "सारणी" and not ILLUSTRATIONS.fullmatch(plain):
            last = blocks[-1] if blocks else None
            # The Act's number under its title ("(2005 का अधिनियम संख्यांक 43)") and its date are lines of their own.
            # A raised marker in a heading's first line spaces its lines 22 pt apart (UAPA's अध्याय 5).
            # A smaller line under a heading is a sub-heading of its own (the Guardians and Wards Act's "साधारण").
            if last and last.kind == "heading" and prev is not None and prev.page == line.page and prev.y - line.y < max(22.5, 1.4 * line.size) and line.size == prev.size and not re.match(r"^\(\d{4} का|^\[", plain) and not SUBHEADING.match(plain):
                last.text = join_lines(last.text, plain)
                last.lines.append(line)
            else:
                blocks.append(Block("heading", plain, [line.page], [line]))
            prev = line
            continue
        hanging = max(first_x - 36, 0)
        opens = OPENER.match(strip_sentinels(line.text).strip()) is not None
        new = (
            prev is None
            or not blocks
            or blocks[-1].kind != "para"
            or SECTION_START.match(line.text.strip()) is not None
            or re.fullmatch(r"[\d\s*]+", strip_sentinels(MARKER.sub("", prev.text))) is not None  # after "* * *": an omission
            or re.fullmatch(r"[\d\s*]+", strip_sentinels(MARKER.sub("", line.text))) is not None
            or prev.x1 < margins[prev.page][1] - 12
            or x < hanging - 4
            or (opens and x > hanging + 4)
            or (opens and ENDS_CLAUSE.search(prev.plain) is not None)
            or x > (prev.x0 - margins[prev.page][0]) + 4 and x > hanging + 4
        )
        if new:
            blocks.append(Block("para", line.text.strip(), [line.page], [line]))
            first_x = x
        else:
            b = blocks[-1]
            b.text = join_lines(b.text, line.text.strip())
            if line.page not in b.pages:
                b.pages.append(line.page)
            b.lines.append(line)
        prev = line
    return blocks


def group_parts(chapters: list[dict], sections: dict[str, dict]) -> list[dict]:
    """Put chapters under the Parts they are printed in, as the Arbitration Act does.

    A "भाग N" with no sections of its own, followed by an "अध्याय", is a Part: its chapters
    are numbered again from 1, so each gets an id of its own ("1-3") and a label ("भाग 1,
    अध्याय 3"), and the Part's first chapter carries the Part's heading (`part_hi`). A later
    Part printed without chapters is a group of its own ("P3", "भाग 3"). An Act whose "भाग"
    is only another word for a chapter (the Arms Act's भाग 3) is left as it is.
    """
    def is_part(i: int) -> bool:
        c = chapters[i]
        return c["word"] == "भाग" and not c["sections"] and i + 1 < len(chapters) and chapters[i + 1]["word"] == "अध्याय"

    out: list[dict] = []
    if any(is_part(i) for i in range(len(chapters))):
        part: dict | None = None
        for i, c in enumerate(chapters):
            if is_part(i):
                part = {"number": c["number"], "title_hi": c["title_hi"], "new": True}
                continue
            if c["word"] == "भाग":
                c["number"], c["label_hi"] = f"P{c['number']}", f"भाग {c['number']}"
                part = None
            elif part is not None:
                c["label_hi"] = f"भाग {part['number']}, अध्याय {c['number']}"
                c["number"] = f"{part['number']}-{c['number']}"
                if part.pop("new", False):
                    c["part_hi"] = f"भाग {part['number']} — {part['title_hi']}"
            for sid in c["sections"]:
                sections[sid]["chapter"] = c["number"]
            out.append(c)
    else:
        out = chapters
    # The group before the first chapter or Part ("प्रारंभिक", धारा 1) is named by its heading.
    first = out[0] if out else {}
    if len(out) > 1 and first["number"] == "0" and len(first.get("parts", [])) == 1 and first["parts"][0]["from"] == first["sections"][0]:
        first["title_hi"] = first.pop("parts")[0]["title_hi"]
    for c in out:
        del c["word"]
    return out


def load_csv(path: Path) -> list[dict]:
    if not path.exists():
        return []
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def main() -> None:
    act = sys.argv[1]
    meta = json.loads((ROOT / "acts" / f"{act}.json").read_text(encoding="utf-8"))
    cfg = meta["pipeline"]
    table = pdftext.GlyphTable.load(cfg["font_table"])
    first, last = meta["source"]["pages"]
    pages = pdftext.read_pages(ROOT / meta["source"]["pdf"], range(first, last + 1), tuple(cfg.get("dev_fonts", ["ArialUnicode"])), cfg.get("y_from_origin", False))
    lines, footnotes = read_lines(pages, table, cfg)
    margins = page_margins(lines)
    blocks = blocks_of(lines, margins)

    extracted = ROOT / "extracted" / act
    fixes = load_csv(extracted / "fixes.csv")
    verified = {r["section"].strip() for r in load_csv(extracted / "verified.csv")}

    report: list[str] = []
    preamble: list[str] = []
    chapters: list[dict] = []
    sections: dict[str, dict] = {}
    order: list[str] = []
    current: dict | None = None
    pending_chapter: dict | None = None
    used_notes: set[tuple[int, str]] = set()
    problems: list[str] = []

    def finish(section: dict | None) -> None:
        if section is None:
            return
        notes: list[str] = []
        index: dict[tuple[int, str], int] = {}

        def repl(m: re.Match) -> str:
            key = (int(m.group(1)), m.group(2))
            if key not in index:
                text = footnotes.get(key[0], {}).get(key[1])
                if text is None:
                    problems.append(f"{section.get('label', section['number'])}: marker {key[1]} on PDF page {key[0]} has no footnote")
                    return ""
                notes.append(text)
                index[key] = len(notes)
                used_notes.add(key)
            return f"[^{index[key]}]"

        section["title_hi"] = MARKER.sub(repl, section["title_hi"]).strip()
        section["text_hi"] = [tidy(MARKER.sub(repl, p)) for p in section["text_hi"]]
        section["text_hi"] = [p for p in section["text_hi"] if p]
        if notes:
            section["footnotes"] = notes

    schedules: list[dict] = []
    schedule_lines: set[int] = set()
    previous: Block | None = None
    for block, previous in zip(blocks, [None, *blocks[:-1]]):
        text = block.text
        # A Schedule's name may be bracketed, after a marker: UAPA's "⁴[पहली अनुसूची]", "²[दूसरी अनुसूची".
        if order and len(block.lines) == 1 and SCHEDULE.match(strip_sentinels(MARKER.sub("", text)).strip().strip("[] ")):
            finish(current)
            current = None
            schedules.append({"title_hi": tidy(strip_sentinels(MARKER.sub("", text))), "text_hi": []})
            continue
        # A repealed Schedule printed as one paragraph after the sections: "अनुसूची—[निरसित अधिनियमितियां ।]—…"
        # (the Guardians and Wards Act).
        clean = tidy(strip_sentinels(MARKER.sub("", text)))
        # It may carry a number: the Partnership Act's "अनुसूची 2—[अधिनियमितियां निरसित ।]—…".
        repealed = re.match(rf"^(अनुसूची(?:\s+\d+)?)\s*[{DASHES}]+\s*", clean)
        if order and repealed:
            finish(current)
            current = None
            schedules.append({"title_hi": repealed.group(1), "text_hi": [clean[repealed.end():]]})
            continue
        if schedules:
            schedules[-1]["text_hi"].append(tidy(strip_sentinels(MARKER.sub("", text))))
            schedule_lines.update(id(line) for line in block.lines)
            continue
        # A chapter repealed whole is printed as one line among the sections (the Contract Act's
        # "अध्याय 7—धाराएं 76—123. [माल का विक्रय]—माल विक्रय अधिनियम, 1930 … द्वारा निरसित ।"): a group with
        # no sections, whose note says what became of them.
        gone = re.match(rf"^अध्याय\s+(\d+)\s*[{DASHES}]+\s*(?:(धाराएं\s+\d+\s*[{DASHES}]+\s*\d+)\.\s*)?(\[[^\]]*\])\s*[{DASHES}]+\s*(.*)$", clean)
        if block.kind == "para" and order and gone:
            finish(current)
            current = None
            note = (gone.group(2).replace("—", "–").replace("––", "–") + ": " if gone.group(2) else "") + gone.group(4)
            chapters.append({"number": gone.group(1), "title_hi": gone.group(3).strip("[] ।"), "sections": [], "note_hi": tidy(note), "word": "अध्याय"})
            pending_chapter = None
            continue
        if block.kind == "chapter":
            finish(current)
            current = None
            number = re.search(r"\d+[क-ह]?", MARKER.sub("", block.text)).group(0)
            word = "भाग" if "भाग" in block.text else "अध्याय"
            pending_chapter = {"number": number, "title_hi": "", "sections": [], "word": word}
            chapters.append(pending_chapter)
            continue
        if block.kind == "heading":
            if pending_chapter is not None and not pending_chapter["title_hi"]:
                pending_chapter["title_hi"] = tidy(MARKER.sub("", block.text))
                continue
            if not chapters:
                preamble.append(tidy(strip_sentinels(MARKER.sub("", block.text))))
                continue
            # A marker on a sub-heading (the Transfer of Property Act's "पुरोबन्ध और विक्रय") is left out, as on a chapter's.
            chapters[-1].setdefault("parts", []).append({"title_hi": tidy(strip_sentinels(MARKER.sub("", block.text))), "from": None})
            report.append(f"sub-heading in chapter {chapters[-1]['number']}: {block.text}")
            continue
        # Sections repealed together, printed as one line after the last section before them (the Transfer
        # of Property Act's "86—90—सिविल प्रक्रिया संहिता, 1908 … द्वारा निरसित ।"): a section of their own,
        # numbered by the first and labelled with the range.
        span = re.match(rf"^(\d+)\s*[{DASHES}]+\s*(\d+)\s*[{DASHES}]+\s*(.*निरसित\s*।)$", clean)
        if span and current is not None and chapters and int(span.group(1)) < int(span.group(2)):
            finish(current)
            first, last = span.group(1), span.group(2)
            current = {
                "number": first,
                "label": f"{first}–{last}",
                "chapter": chapters[-1]["number"],
                "title_hi": "[निरसित ।]",
                "text_hi": [span.group(3)],
                "source": {
                    "label": meta["source"]["label"],
                    **({"url": meta["source"]["url"]} if meta["source"].get("url") else {}),
                    "pdf_pages": list(block.pages),
                },
                "verified": False,
                "flags": [],
            }
            sections[first] = current
            order.append(first)
            chapters[-1]["sections"].append(first)
            for part in chapters[-1].get("parts", []):
                if part["from"] is None:
                    part["from"] = first
            report.append(f"sections {first}–{last} repealed together, as one section")
            continue
        m = SECTION_START.match(text)
        if m and not chapters and m.group("num") == "1" and not m.group("letter"):
            # An Act with no chapters: its sections go in one group numbered 0, which the site shows by its title.
            chapters.append({"number": "0", "title_hi": "धाराएं", "sections": [], "word": "अध्याय"})
            # A heading just above धारा 1 ("प्रारम्भिक") is the group's first sub-heading, not part of the title block.
            if previous is not None and previous.kind == "heading" and preamble:
                chapters[-1]["parts"] = [{"title_hi": preamble.pop(), "from": None}]
        if m and chapters:
            finish(current)
            num, letter = m.group("num"), m.group("letter")
            rest = m.group("rest")
            # The title is the bold run after the number, up to the dash that ends it.
            # The dash may be split by the end of the bold ("—" bold, "–" not: the Environment Act's धारा 7).
            # JJ 2015 types some dashes as "--" or "–-" (धारा 1, 51): a hyphen after a dash, or two, end the title too.
            title_m = re.match(rf"^(?P<title>.*?)\s*(?:[{DASHES}]+-*|--+)\s*{BOLD_OFF}?\s*[{DASHES}]*-*\s*(?P<body>.*)$", rest, re.S)
            if title_m is None:
                # A repealed section's bracketed title, with no dash: the bold ends it (the Guardians and Wards
                # Act's "5. [यूरोपीय ब्रिटिश प्रजा … ।] भाग ख राज्य (विधि) अधिनियम, 1951 … द्वारा निरसित").
                title_m = re.match(rf"^(?P<title>\[[^{BOLD_OFF}]*\])\s*{BOLD_OFF}\s*(?P<body>.*)$", rest, re.S)
            if title_m is None:
                title, body = strip_sentinels(rest), ""
                problems.append(f"{num}{letter}: no dash after the title")
            else:
                title, body = title_m.group("title"), title_m.group("body")
            title = tidy(strip_sentinels(title))
            body = strip_sentinels(body)
            lead = m.group("lead") + m.group("lead2")  # a "[" or a repeal's "*" may stand before or inside the bold
            sid = latin_id(num, letter)
            current = {
                "number": sid,
                **({"label": num + letter} if letter else {}),
                "chapter": chapters[-1]["number"],
                "title_hi": title,
                "text_hi": [lead + body] if (lead + body).strip() else [],
                "source": {
                    "label": meta["source"]["label"],
                    **({"url": meta["source"]["url"]} if meta["source"].get("url") else {}),
                    "pdf_pages": list(block.pages),
                },
                "verified": False,
                "flags": [],
            }
            if pending_chapter is not None:
                pending_chapter = None
            if sid in sections:
                problems.append(f"{num}{letter}: printed twice")
            sections[sid] = current
            order.append(sid)
            chapters[-1]["sections"].append(sid)
            for part in chapters[-1].get("parts", []):
                if part["from"] is None:
                    part["from"] = sid
            continue
        if current is None:
            if not chapters:
                preamble.append(tidy(strip_sentinels(MARKER.sub("", text))))
            else:
                problems.append(f"text outside any section on PDF page {block.pages[0]}: {strip_sentinels(text)[:60]}")
            continue
        current["text_hi"].append(strip_sentinels(text))
        for p in block.pages:
            if p not in current["source"]["pdf_pages"]:
                current["source"]["pdf_pages"].append(p)
    finish(current)

    for sid, section in sections.items():
        label = section.get("label", sid)
        section["verified"] = label in verified or sid in verified
    # A Schedule left to the PDF isn't on the site: its lines' warnings are counted, not problems.
    left_to_pdf = bool(meta["source"].get("schedule_pages"))
    pdf_only_warnings = 0
    for line in lines:
        for p in line.problems:
            if left_to_pdf and id(line) in schedule_lines:
                pdf_only_warnings += 1
                continue
            problems.append(f"PDF page {line.page}: {p}: {line.plain[:70]}")

    # Fixes: "find" is looked for in the title and in the text, whose paragraphs are joined by "¶"
    # so that a fix can join or split them.
    applied = collections.Counter()
    for fix in fixes:
        # A fix may name a Schedule by its title ("अनुसूची 1"): its lines are joined by "¶" in the same way.
        schedule = next((s for s in schedules if s["title_hi"] == fix["section"].strip()), None)
        if schedule is not None:
            body = "¶".join(schedule["text_hi"])
            found = body.count(fix["find"]) > 0
            if found:
                schedule["text_hi"] = body.replace(fix["find"], fix["replace"]).split("¶")
            applied[fix["section"]] += found
            if not found:
                problems.append(f"fixes.csv: {fix['section']}: {fix['find']!r} not found")
            continue
        sid = latin_id(*re.fullmatch(rf"(\d+)([{LETTERS}]?)", fix["section"].strip()).groups())
        section = sections.get(sid)
        if section is None:
            problems.append(f"fixes.csv: no section {fix['section']}")
            continue
        found = 0
        if fix["find"] in section["title_hi"]:
            section["title_hi"] = section["title_hi"].replace(fix["find"], fix["replace"])
            found += 1
        body = "¶".join(section["text_hi"])
        if fix["find"] in body:
            section["text_hi"] = body.replace(fix["find"], fix["replace"]).split("¶")
            found += 1
        applied[fix["section"]] += found
        if not found:
            problems.append(f"fixes.csv: {fix['section']}: {fix['find']!r} not found")

    # Write content/<act>/.
    content = ROOT / "content" / act
    chapters = group_parts(chapters, sections)
    if (content / "sections").exists():
        shutil.rmtree(content / "sections")
    (content / "sections").mkdir(parents=True)
    for sid, section in sections.items():
        (content / "sections" / f"{sid}.json").write_text(json.dumps(section, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for chapter in chapters:
        chapter["parts"] = [p for p in chapter.get("parts", []) if p["from"]]
        if not chapter["parts"]:
            del chapter["parts"]
    (content / "chapters.json").write_text(json.dumps(chapters, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    # A footnote marker on the Act's title is printed large, so it reads as a line of its own: leave it out.
    preamble = [p for p in preamble if not re.fullmatch(r"\d+", p)]
    # A Schedule that is a long table (PMLA's) is left to the PDF, at the pages acts/<act>.json names:
    # the site can't show a table yet. Only its title is kept, with those pages.
    if schedules and meta["source"].get("schedule_pages"):
        schedules = [{"title_hi": s["title_hi"], "text_hi": [], "pdf_pages": meta["source"]["schedule_pages"], "lines": len(s["text_hi"])} for s in schedules]
    front = {"preamble_hi": preamble, **({"schedules_hi": [{k: v for k, v in s.items() if k != "lines"} for s in schedules]} if schedules else {})}
    (content / "act.json").write_text(json.dumps(front, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # The report: counts, then everything that needs a look.
    unused = sorted(f"PDF page {p}, footnote {n}" for p, notes in footnotes.items() for n in notes if (p, n) not in used_notes)
    numbers = [int(re.match(r"\d+", s).group(0)) for s in order]
    gaps = [n for n in range(1, max(numbers) + 1) if n not in numbers] if numbers else []
    out_of_order = [order[i] for i in range(1, len(order)) if numbers[i] < numbers[i - 1]]
    lettered = [s for s in order if not s.isdigit()]
    joined = "\n".join(t for s in sections.values() for t in [s["title_hi"], *s["text_hi"], *s.get("footnotes", [])])
    checks = {
        "glyphs with no Unicode, (cid:": joined.count("(cid:"),
        "ि at the start of a word": len(re.findall(r"(^|\s)ि", joined)),
        "र् before a space or the end": len(re.findall(r"र्(\s|$)", joined)),
        "leftover sentinels": len(re.findall(f"[{BOLD_ON}{BOLD_OFF}{MARK_OPEN}{MARK_CLOSE}]", joined)),
        "a sign at the start of a word": len(re.findall(r"(^|[\s(“‘\[])[\u093e-\u094c\u0902\u0903\u093c\u094d]", joined, re.M)),
        "two vowel signs in a row": len(re.findall(r"[\u093e-\u094c]{2}", joined)),
        "a halant before a vowel sign": len(re.findall(r"\u094d[\u093e-\u094c\u0902]", joined)),
        "a nukta not after a consonant": len(re.findall(r"(?<![\u0915-\u0939])\u093c", joined)),
        "the same sign twice in a row": len(re.findall(r"([\u0900-\u0903\u093c-\u094d])\1", joined)),
        "र् twice in a row": joined.count("र्र्"),
        "a halant after a vowel sign": len(re.findall(r"[\u093e-\u094c]\u094d", joined)),
    }
    schedule_summary = ", ".join(
        f"{s['title_hi']} ({s['lines']} lines, left to the PDF, pages {s['pdf_pages'][0]}–{s['pdf_pages'][1]})" if "pdf_pages" in s else f"{s['title_hi']} ({len(s['text_hi'])} lines)"
        for s in schedules
    )
    lines_out = [
        f"{meta['name_hi']}: {meta['source']['pdf']}",
        f"sections: {len(order)} ({len(lettered)} lettered: {', '.join(sections[s].get('label', s) for s in lettered)})",
        f"chapters: {len(chapters)} ({', '.join(c['number'] + ' ' + str(len(c['sections'])) for c in chapters)})",
        f"numbers missing between 1 and {max(numbers) if numbers else 0}: {', '.join(map(str, gaps)) or 'none'}",
        f"sections out of order: {', '.join(out_of_order) or 'none'}",
        f"footnotes: {sum(len(s.get('footnotes', [])) for s in sections.values())} on {sum(1 for s in sections.values() if s.get('footnotes'))} sections; "
        f"printed on the pages: {sum(len(n) for n in footnotes.values())}",
        f"footnotes with no marker in a section: {', '.join(unused) or 'none'}",
        f"fixes applied (extracted/{act}/fixes.csv): {sum(applied.values())}",
        f"verified sections: {sum(1 for s in sections.values() if s['verified'])}",
        f"schedules: {schedule_summary or 'none'}" + (f"; warnings in them, not on the site: {pdf_only_warnings}" if pdf_only_warnings else ""),
        "",
        "checks (each should be 0):",
        *[f"  {k}: {v}" for k, v in checks.items()],
        "",
        f"problems: {len(problems)}",
        *[f"  {p}" for p in problems],
        *([""] + report if report else []),
    ]
    extracted.mkdir(parents=True, exist_ok=True)
    (extracted / "split-report.txt").write_text("\n".join(lines_out) + "\n", encoding="utf-8")
    print("\n".join(lines_out[:12]))
    if problems:
        print(f"{len(problems)} problems: see extracted/{act}/split-report.txt")


if __name__ == "__main__":
    main()
