"""Check an Act's glyphs by eye, and seed the glyph table for a new font.

    python3 scripts/glyph_sheet.py mva                 # sheets for the glyphs not yet in the table
    python3 scripts/glyph_sheet.py mva --all           # sheets for every glyph the Act uses
    python3 scripts/glyph_sheet.py mva --gids 7286,7298
    python3 scripts/glyph_sheet.py ibc --gids 13:121     # a Foxit-printed PDF: font file and glyph
    python3 scripts/glyph_sheet.py mva --seed          # add the font's own mappings to the table

Writes build/glyphs/<act>-NN.png: each glyph cropped from the page with its
neighbours, and labelled with its id, the table's Unicode (as code points) and
kind, and how often it is used. It also prints each glyph's line as the table
reads it now, with unknown glyphs as {id}. Read the crops against those lines,
then write the glyph's row in scripts/glyphs/<font>.tsv.

--seed adds a row for every glyph whose font gives it Unicode, with a kind
guessed from that Unicode, marked "from the font" in the note column. Glyphs
the font gives no Unicode are listed for you to fill in. Check every seeded
row on the sheets before relying on it.
"""

from __future__ import annotations

import argparse
import collections
import csv
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw

import pdftext

ROOT = Path(__file__).resolve().parent.parent
DPI = 200
ROWS_PER_SHEET = 18

CONSONANTS = {chr(c) for c in range(0x0915, 0x093A)} | {chr(c) for c in range(0x0958, 0x0960)}
MARKS = {chr(c) for c in range(0x093E, 0x094D)} | {"ऀ", "ँ", "ं", "ः", "़", "ॢ", "ॣ"}
MARKS.discard("ि")


def guess(text: str) -> tuple[str, str] | None:
    """A first guess at a glyph's (text, kind) from the font's own Unicode."""
    if not text:
        return None
    if text.isspace():
        return " ", "space"
    if text == "्":
        return text, "halant"
    if text == "ि":
        return text, "imatra"
    if text == "र्":
        return text, "reph"
    if text.startswith("र्") and all(c in MARKS for c in text[2:]):
        return text[2:], "reph+mark"
    if len(text) > 2 and text.endswith("र्") and text[0] in CONSONANTS:
        # A rakar conjunct: the font maps प्र's glyph to "पर्".
        return text[:-2] + "्र", "cons"
    if text.endswith("्") and text[0] in CONSONANTS:
        return text, "half"
    if all(c in MARKS for c in text):
        return text, "mark"
    if text[0] in CONSONANTS:
        return text, "cons"
    return text, "char"


def load_act(act: str) -> dict:
    return json.loads((ROOT / "acts" / f"{act}.json").read_text(encoding="utf-8"))


def parse_key(gid: str):
    """"1399" -> 1399; "13:121" (font file and glyph, for a Foxit-printed PDF) -> (13, 121)."""
    return tuple(int(n) for n in gid.split(":")) if ":" in gid else int(gid)


def show_key(key) -> str:
    return ":".join(map(str, key)) if isinstance(key, tuple) else str(key)


def read_table(font: str) -> dict:
    path = pdftext.GLYPH_DIR / f"{font}.tsv"
    if not path.exists():
        return {}
    with open(path, encoding="utf-8", newline="") as f:
        return {parse_key(r["gid"]): r for r in csv.DictReader(f, delimiter="\t")}


def key_of(g: pdftext.Glyph, table: dict):
    """A glyph's key in the table: its id, or its font file and id where the table is keyed so."""
    return (g.subset, g.cid) if any(isinstance(k, tuple) for k in table) else g.cid


def write_table(font: str, rows: dict[int, dict]) -> None:
    path = pdftext.GLYPH_DIR / f"{font}.tsv"
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, ["gid", "text", "kind", "note"], delimiter="\t", lineterminator="\n")
        w.writeheader()
        for gid in sorted(rows):
            w.writerow({k: (show_key(gid) if k == "gid" else rows[gid].get(k, "")) for k in ("gid", "text", "kind", "note")})


def line_of(page: pdftext.Page, index: int) -> list[pdftext.Glyph]:
    """The glyphs drawn on the same line as glyph `index`."""
    y = page.glyphs[index].y0
    return [g for g in page.glyphs if abs(g.y0 - y) < 3 and g.size > 7]


def decode_loosely(glyphs: list[pdftext.Glyph], table: dict[int, dict]) -> str:
    tokens = []
    for g in glyphs:
        if g.font != "dev":
            tokens.append(pdftext.Token(pdftext.latin_kind(g.text), g.text))
        elif key_of(g, table) in table:
            entry = table[key_of(g, table)]
            tokens.append(pdftext.Token(entry["kind"], entry["text"]))
        else:
            tokens.append(pdftext.Token("char", "{%s}" % show_key(key_of(g, table))))
    ordered, _ = pdftext.logical_order(tokens)
    return pdftext.tokens_text(ordered)


def render(pdf: Path, page: int, out_dir: Path) -> Image.Image:
    out_dir.mkdir(parents=True, exist_ok=True)
    png = out_dir / f"page-{page:03d}.png"
    if not png.exists():
        subprocess.run(
            ["pdftoppm", "-r", str(DPI), "-f", str(page), "-l", str(page), "-png", "-singlefile", str(pdf), str(png.with_suffix(""))],
            check=True,
        )
    return Image.open(png).convert("RGB")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("act")
    ap.add_argument("--all", action="store_true", help="every glyph, not only those missing from the table")
    ap.add_argument("--gids", help="comma-separated glyph ids")
    ap.add_argument("--seed", action="store_true", help="add the font's own mappings to the table")
    ap.add_argument("--per-glyph", type=int, default=2, help="examples per glyph")
    args = ap.parse_args()

    meta = load_act(args.act)
    font = meta["pipeline"]["font_table"]
    pdf = ROOT / meta["source"]["pdf"]
    first, last = meta["source"]["pages"]
    pages = pdftext.read_pages(pdf, range(first, last + 1), tuple(meta["pipeline"].get("dev_fonts", ["ArialUnicode"])), meta["pipeline"].get("y_from_origin", False))
    table = read_table(font)
    # A table for a PDF with more than one subset of its fonts is keyed by font file and glyph (JJ 2015, the
    # Foxit-printed PDFs); a new one says so with pipeline.keyed_by_file.
    if meta["pipeline"].get("keyed_by_file") and not table:
        table[(0, -1)] = {}  # a placeholder that makes key_of() key by file; dropped below

    uses: dict = collections.defaultdict(list)  # gid (or font file and gid) -> [(page index, glyph index)]
    own_text: dict = collections.defaultdict(collections.Counter)
    for pi, page in enumerate(pages):
        for gi, g in enumerate(page.glyphs):
            if g.font == "dev":
                uses[key_of(g, table)].append((pi, gi))
                own_text[key_of(g, table)][g.text] += 1

    if args.seed:
        added, unmapped = 0, []
        for gid in sorted(uses):
            if gid in table:
                continue
            text = own_text[gid].most_common(1)[0][0]
            guessed = guess(text)
            if guessed is None:
                unmapped.append(gid)
                continue
            table[gid] = {"gid": gid, "text": guessed[0], "kind": guessed[1], "note": "from the font"}
            added += 1
        table.pop((0, -1), None)
        write_table(font, table)
        print(f"{font}.tsv: {added} rows added from the font's own Unicode; {len(unmapped)} glyphs have none:")
        print("  " + " ".join(map(str, unmapped)))
        return

    if args.gids:
        chosen = [parse_key(g) for g in args.gids.split(",")]
    elif args.all:
        chosen = sorted(uses)
    else:
        chosen = sorted(g for g in uses if g not in table)
    if not chosen:
        print("Every glyph the Act uses is in the table.")
        return

    out_dir = ROOT / "build" / "glyphs"
    page_dir = ROOT / "build" / "pages" / args.act
    scale = DPI / 72
    rows = []
    for gid in chosen:
        examples = uses[gid][: args.per_glyph]
        entry = table.get(gid, {})
        codepoints = " ".join(f"U+{ord(c):04X}" for c in entry.get("text", "")) or "-"
        label = f"{show_key(gid)}  {codepoints}  {entry.get('kind', 'NOT IN TABLE')}  x{len(uses[gid])}"
        for pi, gi in examples:
            page = pages[pi]
            g = page.glyphs[gi]
            line = line_of(page, gi)
            print(f"{show_key(gid):>6} p{page.number:<3} {decode_loosely(line, table)}")
            image = render(pdf, page.number, page_dir)
            height_pt = image.height / scale
            box = (
                max(0, int((g.x0 - 60) * scale)),
                max(0, int((height_pt - g.y0 - 11) * scale)),
                min(image.width, int((g.x1 + 60) * scale)),
                min(image.height, int((height_pt - g.y0 + 5) * scale)),
            )
            crop = image.crop(box)
            # Mark the glyph's own position.
            draw = ImageDraw.Draw(crop)
            gx0 = int((g.x0 * scale) - box[0])
            gx1 = max(gx0 + 2, int((g.x1 * scale) - box[0]))
            draw.rectangle([gx0, crop.height - 3, gx1, crop.height - 1], fill=(220, 0, 0))
            rows.append((f"{label}  p{page.number}", crop))

    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob(f"{args.act}-*.png"):
        old.unlink()
    for n in range(0, len(rows), ROWS_PER_SHEET):
        chunk = rows[n : n + ROWS_PER_SHEET]
        width = 360 + max(c.width for _, c in chunk)
        height = sum(c.height + 8 for _, c in chunk)
        sheet = Image.new("RGB", (width, height), "white")
        draw = ImageDraw.Draw(sheet)
        y = 0
        for label, crop in chunk:
            draw.text((6, y + crop.height // 2 - 6), label, fill=(0, 0, 0))
            sheet.paste(crop, (360, y))
            y += crop.height + 8
        path = out_dir / f"{args.act}-{n // ROWS_PER_SHEET + 1:02d}.png"
        sheet.save(path)
        print(f"wrote {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
