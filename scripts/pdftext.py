"""Read the Hindi text of a Legislative Department PDF from its text layer.

The Legislative Department's Hindi Acts are made from Word with Acrobat PDFMaker.
Their Devanagari is set in Arial Unicode MS, and the text layer keeps every glyph,
in the order it is drawn on the page:

- ि is drawn before its consonant, and the reph (र्) after its syllable;
- conjuncts are their own glyphs (प्र, द्व, क्ष), and half forms are followed
  by a stray space ("संलग् न");
- 25 glyphs (ें, ों, द्व, व्य …) have no Unicode in the font's ToUnicode map.

So the text is rebuilt glyph by glyph: each glyph id is looked up in a reviewed
table (scripts/glyphs/<font>.tsv) that gives its Unicode and its kind, and the
glyphs are then put back in logical order. No OCR is involved, so the result is
exact and the same on every run. A glyph id missing from the table stops the
run (see docs/TEXT-PIPELINE.md, "A new glyph").
"""

from __future__ import annotations

import csv
import re
from dataclasses import dataclass, field
from pathlib import Path

from pdfminer.converter import PDFPageAggregator
from pdfminer.layout import LTChar, LTRect, LTLine
from pdfminer.pdfinterp import PDFPageInterpreter, PDFResourceManager
from pdfminer.pdfpage import PDFPage
from pdfminer.pdftypes import PDFObjRef

GLYPH_DIR = Path(__file__).resolve().parent / "glyphs"
NUKTA = "\u093c"

# Kinds in a glyph table:
#   cons     a consonant or a whole conjunct (क, क्ष, प्र, द्व)
#   half     a half form (क्, ग्); the space drawn after it is dropped
#   halant   the visible virama ्
#   imatra   ि (or िं), drawn before the consonant cluster it follows in Unicode
#   imatra+reph  ि with a reph on the same cluster, as one glyph (र्णि in वर्णित)
#   reph     र् above the syllable, drawn after it
#   mark     a dependent sign (ा ी ु े ै ो ं ः ़ …) or a run of them (ें, ों)
#   mark+reph  a sign and a reph drawn as one glyph (ी with reph in शिक्षार्थी)
#   reph+mark  a reph and a following sign as one glyph (र्ं)
#   char     anything else: independent vowels, digits, punctuation, ।
#   space    a space
KINDS = {"cons", "half", "halant", "imatra", "imatra+reph", "reph", "mark", "mark+reph", "reph+mark", "char", "space"}


@dataclass
class Glyph:
    cid: int
    font: str  # "dev" (Devanagari), "latin", or "symbol"
    size: float
    x0: float
    x1: float
    y0: float
    text: str  # the font's own Unicode for this glyph (empty if it has none)
    bold: bool
    fontname: str = ""  # the font's name without its subset prefix ("Wingdings2")
    subset: int = 0  # the object number of the embedded font file the glyph is drawn from (0 if none)


@dataclass
class Page:
    number: int  # 1-based PDF page
    glyphs: list[Glyph]
    rule_y: float | None  # the footnote rule's height, if the page has footnotes


@dataclass
class Token:
    """One glyph after the table lookup, or a marker or a style switch."""

    kind: str
    text: str
    bold: bool = False


class UnknownGlyph(Exception):
    pass


def font_family(fontname: str, dev_fonts: tuple[str, ...] = ("ArialUnicode",)) -> str:
    name = fontname.split("+")[-1]
    if any(f in name for f in dev_fonts):
        return "dev"
    if "Wingdings" in name or "Symbol" in name:
        return "symbol"
    return "latin"


class _Device(PDFPageAggregator):
    """Keeps each glyph's id and the text render mode (2 = fill and stroke, the PDF's bold)."""

    def render_string(self, textstate, seq, ncs, graphicstate):
        self._render_mode = textstate.render
        return super().render_string(textstate, seq, ncs, graphicstate)

    def render_char(self, matrix, font, fontsize, scaling, rise, cid, ncs, graphicstate):
        advance = super().render_char(matrix, font, fontsize, scaling, rise, cid, ncs, graphicstate)
        char = self.cur_item._objs[-1]
        char.cid = cid
        char.render_mode = getattr(self, "_render_mode", 0)
        # Foxit-printed PDFs embed one font as several subsets under the same name, each numbering its glyphs
        # its own way (the NI Act's two ArialUnicodeMS subsets); the font file's object number tells them apart.
        font_file = font.descriptor.get("FontFile2") if isinstance(getattr(font, "descriptor", None), dict) else None
        char.subset = font_file.objid if isinstance(font_file, PDFObjRef) else 0
        return advance


def read_pages(pdf: Path, pages: range | None = None, dev_fonts: tuple[str, ...] = ("ArialUnicode",),
               y_from_origin: bool = False) -> list[Page]:
    """Every glyph of every page, in the order the page draws them.

    dev_fonts names the fonts whose glyphs are read through the Act's glyph table: ArialUnicodeMS for
    most Acts; JJ 2015 sets its Devanagari in Mangal and Nirmala UI (acts/<act>.json's pipeline.dev_fonts).

    A glyph's y0 is the bottom of its font's box, which depends on the font's descent: on a line of JJ 2015,
    Mangal's is 2.2 pt below Times's and Arial's, enough to split the line. With y_from_origin, every glyph's
    y0 is taken from its origin, the true baseline, less Times's descent (0.216 em), which reproduces Times's
    and Arial's own y0 to 0.02 pt (pipeline.y_from_origin).
    """
    manager = PDFResourceManager()
    device = _Device(manager, laparams=None)
    interpreter = PDFPageInterpreter(manager, device)
    result = []
    with open(pdf, "rb") as f:
        for number, pdf_page in enumerate(PDFPage.get_pages(f), 1):
            if pages is not None and number not in pages:
                continue
            interpreter.process_page(pdf_page)
            layout = device.get_result()
            glyphs, rules, wide, segments = [], [], [], []
            for obj in layout:
                if isinstance(obj, LTChar):
                    if obj.size < 2:
                        continue  # text under 2 pt can't be seen (Word leaves 1 pt digits by some footnote markers)
                    family = font_family(obj.fontname, dev_fonts)
                    text = obj.get_text()
                    if text.startswith("(cid:"):
                        text = ""
                    bold = obj.render_mode == 2 or "Bold" in obj.fontname
                    y0 = obj.matrix[5] - 0.216 * obj.size if y_from_origin else obj.y0
                    glyphs.append(Glyph(obj.cid, family, round(obj.size, 2), obj.x0, obj.x1, y0, text, bold,
                                        obj.fontname.split("+")[-1], getattr(obj, "subset", 0)))
                elif isinstance(obj, (LTRect, LTLine)) and obj.height < 2 and obj.y0 < 400:
                    segments.append(obj)
            # The rule starts at the left margin: 72 pt, or the page's own left edge where a PDF was printed
            # scaled and centred (the Foxit-printed NI Act's 93.6 pt).
            left = min((g.x0 for g in glyphs), default=72)
            for obj in segments:
                if abs(obj.x0 - 72) < 3 or abs(obj.x0 - left) < 3:
                    # The short rule above the footnotes, from the left margin, 72-216 pt. It is near the foot of
                    # the page, or higher above long footnotes (the Guardians and Wards Act's p. 1, at 231 pt).
                    # A table's borders are drawn cell by cell, so a segment can be as short, but not from 72 to 216.
                    if 120 < obj.width < 170:
                        rules.append(obj.y0)
                    elif obj.width > 400:
                        wide.append(obj.y0)
            # Footnotes carried over from the page before sit under a full-width rule (Word's continuation
            # separator: the Employee's Compensation Act's p. 8). A table's border can be as wide, but has
            # body text under it; the separator has only footnote text, under 9 pt.
            for y in wide:
                below = [g for g in glyphs if g.y0 < y and not g.text.isspace()]
                if below and sum(g.size < 9 for g in below) > 0.9 * len(below):
                    rules.append(y)
            result.append(Page(number, glyphs, max(rules) if rules else None))
    return result


@dataclass
class GlyphTable:
    font: str
    # cid -> (text, kind); or (subset, cid) -> (text, kind), for a PDF whose font comes in several subsets,
    # written "19:117" in the table's gid column.
    entries: dict = field(default_factory=dict)

    @classmethod
    def load(cls, font: str) -> "GlyphTable":
        table = cls(font)
        with open(GLYPH_DIR / f"{font}.tsv", encoding="utf-8", newline="") as f:
            for row in csv.DictReader(f, delimiter="\t"):
                kind = row["kind"]
                if kind not in KINDS:
                    raise ValueError(f"{font}.tsv: glyph {row['gid']} has an unknown kind {kind!r}")
                gid = row["gid"]
                key = tuple(int(n) for n in gid.split(":")) if ":" in gid else int(gid)
                table.entries[key] = (row["text"], kind)
        return table

    def lookup(self, glyph: Glyph, page: int) -> tuple[str, str]:
        if (glyph.subset, glyph.cid) in self.entries:
            return self.entries[(glyph.subset, glyph.cid)]
        if glyph.cid not in self.entries:
            raise UnknownGlyph(
                f"page {page}: glyph id {glyph.cid} (font file {glyph.subset}, font's own text {glyph.text!r}) "
                f"is not in {self.font}.tsv; see docs/TEXT-PIPELINE.md, 'A new glyph'"
            )
        return self.entries[glyph.cid]


def latin_kind(text: str) -> str:
    return "space" if text.isspace() else "char"


def is_consonant_start(token: Token) -> bool:
    return token.kind in ("cons", "half")


def cluster_end(tokens: list[Token], start: int) -> int:
    """The index just past the consonant cluster that begins at `start`.

    A cluster is any half forms, then a consonant, then a nukta; a visible halant
    followed directly by another consonant carries the cluster on (द्ध set as द ् ध).
    """
    i = start
    while True:
        while i < len(tokens) and tokens[i].kind == "half":
            i += 1
        if i < len(tokens) and tokens[i].kind == "cons":
            i += 1
        else:
            return i
        if i < len(tokens) and tokens[i].kind == "mark" and tokens[i].text == "़":
            i += 1
        if i + 1 < len(tokens) and tokens[i].kind == "halant" and is_consonant_start(tokens[i + 1]):
            i += 1
            continue
        return i


def cluster_start(tokens: list[Token], end: int) -> int:
    """The index where the consonant cluster ending just before `end` begins (the reverse of cluster_end)."""
    i = end
    if i > 0 and tokens[i - 1].kind == "mark" and tokens[i - 1].text == "़":
        i -= 1
    if i == 0 or tokens[i - 1].kind != "cons":
        return end
    i -= 1
    while True:
        while i > 0 and tokens[i - 1].kind == "half":
            i -= 1
        if i > 1 and tokens[i - 1].kind == "halant" and tokens[i - 2].kind == "cons":
            i -= 2
            continue
        return i


def logical_order(tokens: list[Token]) -> tuple[list[Token], list[str]]:
    """Put drawn-order tokens into Unicode order. Returns the tokens and any problems found."""
    problems = []
    # 1. A space after a half form is not a word break ("संलग् न" is संलग्न), and a nukta drawn
    #    before its consonant goes after it.
    tokens = [t for i, t in enumerate(tokens) if not (t.kind == "space" and i > 0 and tokens[i - 1].kind == "half")]
    #    A half form followed by ा is the full consonant: Word completes some (क्ष, म्भ, ख, थ) with the
    #    stem glyph (पक्षकार, प्रारम्भ, सिक्ख, स्थगन).
    merged: list[Token] = []
    for t in tokens:
        if t.kind == "mark" and t.text == "ा" and merged and merged[-1].kind == "half":
            half = merged.pop()
            merged.append(Token("cons", half.text[:-1], half.bold))
            continue
        merged.append(t)
    tokens = merged
    #    A nukta goes straight after its consonant: it is drawn before it ("\u093f \u093c \u0921" in \u0917\u093e\u0921\u093c\u093f\u092f\u094b\u0902)
    #    or after the consonant's sign ("\u0921 \u0947 \u093c" in \u092d\u093e\u0921\u093c\u0947).
    i = 0
    while i < len(tokens):
        if tokens[i].kind == "mark" and tokens[i].text == NUKTA:
            if i + 1 < len(tokens) and tokens[i + 1].kind == "cons" and (i == 0 or tokens[i - 1].kind != "cons"):
                tokens[i], tokens[i + 1] = tokens[i + 1], tokens[i]
                i += 2
                continue
            j = i
            while j > 0 and tokens[j - 1].kind == "mark" and tokens[j - 1].text != NUKTA:
                j -= 1
            if 0 < j < i and tokens[j - 1].kind == "cons":
                tokens.insert(j, tokens.pop(i))
        i += 1

    # 2. ि moves after the cluster that follows it (and its reph, if it carries one, before it).
    out: list[Token] = []
    i = 0
    while i < len(tokens):
        t = tokens[i]
        if t.kind in ("imatra", "imatra+reph"):
            end = cluster_end(tokens, i + 1)
            if end == i + 1:
                problems.append("ि with no consonant after it")
                out.append(Token("mark", t.text, t.bold))
                i += 1
                continue
            if t.kind == "imatra+reph":
                out.append(Token("char", "र्", t.bold))
            out.extend(tokens[i + 1:end])
            out.append(Token("mark", t.text, t.bold))
            i = end
            # Some PDFs draw ं both in the ि glyph and on its own, one over the other (हिंसा): keep one.
            if t.text.endswith("ं") and i < len(tokens) and tokens[i].kind == "mark" and tokens[i].text == "ं":
                i += 1
            continue
        out.append(t)
        i += 1
    tokens = out

    # 3. A reph moves before the cluster of the syllable it was drawn after.
    out = []
    for t in tokens:
        if t.kind in ("reph", "mark+reph", "reph+mark"):
            mark = t.text if t.kind != "reph" else ""
            if t.kind == "mark+reph":
                out.append(Token("mark", mark, t.bold))
                mark = ""
            end = len(out)
            while end > 0 and out[end - 1].kind == "mark" and out[end - 1].text != "़":
                end -= 1
            start = cluster_start(out, end)
            if start == end:
                problems.append("र् with no syllable before it")
                out.append(Token("char", "र्", t.bold))
            elif start > 0 and out[start - 1].kind == "char" and out[start - 1].text == "र्":
                pass  # the reph is drawn twice, once in the ि glyph and once on its own (आर्थिक): keep one
            else:
                out.insert(start, Token("char", "र्", out[start].bold))
            if mark:
                out.append(Token("mark", mark, t.bold))
            continue
        out.append(t)
    return out, problems


_symbol_tables: dict[str, GlyphTable] = {}


def symbol_table(fontname: str) -> GlyphTable:
    """A symbol font's own table (scripts/glyphs/Wingdings2.tsv): its glyphs' Unicode is private-use."""
    if fontname not in _symbol_tables:
        path = GLYPH_DIR / f"{fontname}.tsv"
        _symbol_tables[fontname] = GlyphTable.load(fontname) if path.exists() else GlyphTable(fontname)
    return _symbol_tables[fontname]


def to_tokens(glyphs: list[Glyph], table: GlyphTable, page: int) -> list[Token]:
    tokens = []
    for g in glyphs:
        if g.font == "dev":
            text, kind = table.lookup(g, page)
        elif g.font == "symbol":
            text, kind = symbol_table(g.fontname).lookup(g, page)
        else:
            text, kind = g.text, latin_kind(g.text)
        tokens.append(Token(kind, text, g.bold))
    return tokens


def tokens_text(tokens: list[Token]) -> str:
    return "".join(t.text for t in tokens)
