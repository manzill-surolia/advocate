"""Build the glyph table of a PDF whose font is ArialUnicodeMS with its glyphs renumbered.

    python3 scripts/glyph_match.py nia

Foxit-printed PDFs (the NI Act, the IBC) embed ArialUnicodeMS as subsets that number
their glyphs afresh, sometimes two subsets under one name, so scripts/glyphs/ArialUnicodeMS.tsv
doesn't fit them. But the outlines are the font's own. So each glyph the Act uses is drawn
from its subset and matched, outline for outline, against the glyphs of the reviewed table,
drawn from the PDFs of the Acts that use it (their subsets keep the font's numbering).

Writes scripts/glyphs/<font_table>.tsv, the table acts/<act>.json names, with one row per
"<font file>:<glyph id>" (pdftext.Glyph.subset). A blank glyph as wide as the space is the
space. Rows written by hand (whose note doesn't start "same outline") are kept. Glyphs
that match nothing are listed: check them on a glyph sheet (glyph_sheet.py --gids) and add
their rows by hand.

Needs fontTools (scripts/requirements.txt).
"""

from __future__ import annotations

import collections
import csv
import io
import json
import sys
from pathlib import Path

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from pdfminer.pdfdocument import PDFDocument
from pdfminer.pdfpage import PDFPage
from pdfminer.pdfparser import PDFParser
from pdfminer.pdftypes import PDFObjRef, resolve1

import pdftext

ROOT = Path(__file__).resolve().parent.parent
SPACE_WIDTH = 569  # ArialUnicodeMS's space, in font units


def font_files(pdf: Path, family: str) -> dict[int, TTFont]:
    """The embedded font files whose font name contains family, by their object number."""
    found: dict[int, TTFont] = {}
    with open(pdf, "rb") as f:
        doc = PDFDocument(PDFParser(f))
        for page in PDFPage.create_pages(doc):
            fonts = resolve1(resolve1(page.resources).get("Font", {})) if page.resources else {}
            for ref in (fonts or {}).values():
                font = resolve1(ref)
                base = font.get("BaseFont")
                if base is None or family not in base.name:
                    continue
                descendants = resolve1(font.get("DescendantFonts"))
                d = resolve1(descendants[0]) if descendants else font
                descriptor = resolve1(d.get("FontDescriptor"))
                file = descriptor.get("FontFile2") if descriptor else None
                if isinstance(file, PDFObjRef) and file.objid not in found:
                    found[file.objid] = TTFont(io.BytesIO(resolve1(file).get_data()))
    return found


def outlines(font: TTFont) -> dict[int, tuple]:
    """Glyph id -> (its outline, decomposed, and its advance), for every glyph that draws something."""
    glyphs, order, result = font.getGlyphSet(), font.getGlyphOrder(), {}
    for gid, name in enumerate(order):
        pen = DecomposingRecordingPen(glyphs)
        glyphs[name].draw(pen)
        if pen.value:
            result[gid] = (repr(pen.value), glyphs[name].width)
    return result


def load(path: Path) -> list[dict]:
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f, delimiter="\t"))


def main() -> None:
    act = sys.argv[1]
    meta = json.loads((ROOT / "acts" / f"{act}.json").read_text(encoding="utf-8"))
    out = ROOT / "scripts" / "glyphs" / f"{meta['pipeline']['font_table']}.tsv"

    # The reviewed table, and its glyphs' outlines from every Act that uses it.
    reviewed = {int(r["gid"]): (r["text"], r["kind"]) for r in load(ROOT / "scripts" / "glyphs" / "ArialUnicodeMS.tsv")}
    reference: dict[tuple, set[int]] = collections.defaultdict(set)
    for path in sorted((ROOT / "acts").glob("*.json")):
        other = json.loads(path.read_text(encoding="utf-8"))
        if other["pipeline"]["font_table"] != "ArialUnicodeMS":
            continue
        for font in font_files(ROOT / other["source"]["pdf"], "ArialUnicode").values():
            for gid, outline in outlines(font).items():
                if gid in reviewed:
                    reference[outline].add(gid)

    # The glyphs this Act uses, by font file.
    used: collections.Counter = collections.Counter()
    for page in pdftext.read_pages(ROOT / meta["source"]["pdf"]):
        for g in page.glyphs:
            if g.font == "dev":
                used[(g.subset, g.cid)] += 1
    files = {objid: (font, outlines(font)) for objid, font in font_files(ROOT / meta["source"]["pdf"], "ArialUnicode").items()}

    kept = [r for r in load(out) if not r["note"].startswith("same outline")] if out.exists() else []
    by_hand = {r["gid"] for r in kept}
    rows, unknown = [], []
    for (subset, cid), count in sorted(used.items()):
        key = f"{subset}:{cid}"
        if key in by_hand:
            continue
        font, drawn = files[subset]
        if cid not in drawn:
            if font.getGlyphSet()[font.getGlyphOrder()[cid]].width == SPACE_WIDTH:
                rows.append({"gid": key, "text": " ", "kind": "space", "note": "same outline as ArialUnicodeMS 3 (blank, the space's width)"})
            else:
                unknown.append((key, count, "blank"))
            continue
        match = reference.get(drawn[cid], set())
        if len(match) == 1:
            gid = next(iter(match))
            text, kind = reviewed[gid]
            rows.append({"gid": key, "text": text, "kind": kind, "note": f"same outline as ArialUnicodeMS {gid}"})
        else:
            unknown.append((key, count, "matches nothing" if not match else f"matches {sorted(match)}"))

    def order(r: dict) -> tuple:
        return tuple(int(n) for n in r["gid"].split(":"))

    with open(out, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, ["gid", "text", "kind", "note"], delimiter="\t", lineterminator="\n")
        writer.writeheader()
        writer.writerows(sorted(rows + kept, key=order))
    print(f"{out.relative_to(ROOT)}: {len(rows)} glyphs matched, {len(kept)} kept by hand, {len(unknown)} to check by eye")
    for key, count, why in unknown:
        print(f"  {key}: used {count} times, {why}")


if __name__ == "__main__":
    main()
