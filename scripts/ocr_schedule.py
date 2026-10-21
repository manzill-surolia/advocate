"""OCR the First Schedule of an Act (the classification of offences) column by column.

scripts/ocr_pages.py reads a Schedule page straight across, so the six columns run into each
other ("इसके अनुसार अजमानतीय । उस न्यायालय"). Here each column is cropped and read on its own,
by both Hindi models (the second reading flags doubtful words, as for the sections).

For every page the table's rows run from below the column-number row ("(1) (2) … (6)") to the
foot of the page (BNSS) or to the rule above the footnotes (CrPC). The column edges are found
on each page, as the emptiest vertical strip near where each edge is expected: from fixed
positions (BNSS, whose Gazette pages all share one layout) or from the column numbers in the
PDF's text layer (CrPC, whose pages vary by a few points). Headings that span the columns (the
CrPC's IPC chapters, "अध्याय 5—दुष्प्रेरण", and Part II's title) are taken from the page as
scripts/ocr_pages.py read it, and their lines are left out of the columns.

Numbers: the BNSS digits are re-read as in ocr_pages.py (Tesseract drops the 1s of this type);
the CrPC's come from its text layer, exactly, and so do its section numbers in column 1.

Widths: "संज्ञेय" and "असंज्ञेय", "जमानतीय" and "अजमानतीय" differ by the "अ" in front, which OCR
misreads in this small type ("ऊसजय", "अउसंज्ञेय"), but which makes the printed word about 5
points wider. So for those two columns (Part I's 4 and 5, Part II's 2 and 3) each line's "ink"
is measured too: the width of its word in the page image, a closing "।" left out.
scripts/split_schedule.py decides those entries by it.

Writes extracted/<act>/schedule/page-NNN.json:
  {"page", "parts": [{"part": 1 or 2, "top", "bottom", "columns": [[x0, x1], ...],
                      "lines": [{"col", "x", "x1", "y", "h", "text", "b", "ink"}, ...]}],
   "headings": [{"y", "h", "text"}], "fixes": [...]}
where "b" is the second model's reading of the same line. Pages already read are skipped;
--measure only measures the widths again, in pages already read.

Usage: python3 scripts/ocr_schedule.py bnss|crpc [PAGES] [--force | --measure]
       [--tessdata-dir build/tessdata_best] [--model-b /usr/share/tesseract-ocr/5/tessdata]
Needs numpy and Pillow.
"""

import argparse
import json
import re
from pathlib import Path

from ocr_pages import (Word, page_size, parse_pages, pdf_text_layer, render, repair_numbers, ocr_words,
                       transplant_digits)
from ocr_tables import number_cell, read_digits, rows_of

DPI = 400

ACTS = {
    "bnss": {
        "pdf": Path("source/bnss/H2023-46.pdf"),
        "pages": range(222, 260),
        "layer": False,
        # Column edges shared by every page (points), refined page by page.
        "edges": [88, 137, 270, 356, 424, 489, 553],
        "top": 84.5,         # just below the rule under the column numbers "(1) … (6)" (83.4–84.2)
        "bottom": 752,
        "first": {222: 312.5},  # the first page starts with the notes and the column heads
        # Part II: a four-column table at the foot of the last page.
        "part2": {259: {"head": 471, "top": 542.5, "bottom": 627, "edges": [88, 262, 352, 437, 553]}},
    },
    "crpc": {
        "pdf": Path("source/crpc/crpc_1973_in_hindi.pdf"),
        "pages": range(137, 179),
        "layer": True,
        "edges": None,        # from the column numbers in the text layer
        "top": None,
        "bottom": None,
        "first": {},
        "part2": {178: {"head": 486, "top": 563, "bottom": 661, "edges": [68, 255, 347, 447, 548]}},
    },
}
HEADING = re.compile(r"^\W{0,3}(?:अध्याय|\[अध्याय)\s*\S{0,4}\s*[—–-]")  # the number can be lost: "अध्याय —"


def ink_profile(pdf: Path, page: int, x0: float, x1: float, y0: float, y1: float, dpi: int = 100):
    """Dark pixels per column of points across the box, Devanagari headline rows left out (rows
    that are dark across most of the box: rules and the long headlines of a wide cell)."""
    import numpy as np
    from PIL import Image

    image = render(pdf, page, dpi, "profile", x0, x1, y0, y1)
    dark = np.array(Image.open(image).convert("L")) < 150
    rows = dark.sum(axis=1)
    dark = dark[rows < 0.5 * dark.shape[1]]
    return dark.sum(axis=0), dpi / 72


def refine(pdf: Path, page: int, guesses: list[float], top: float, bottom: float, span: float = 14,
           windows: list[tuple[float, float]] | None = None) -> list[float]:
    """Each inner edge moved to the emptiest strip within `span` points of its guess, or within
    its window: the middle of the longest run of the least ink. Any empty strip between two
    columns separates them, as no cell runs into the next column. The outer edges stay."""
    x0, x1 = guesses[0], guesses[-1]
    profile, pt = ink_profile(pdf, page, x0, x1, top, bottom)
    out = [guesses[0]]
    for k, guess in enumerate(guesses[1:-1]):
        a, b = windows[k] if windows else (guess - span, guess + span)
        lo, hi = max(0, round((a - x0) * pt)), min(len(profile), round((b - x0) * pt))
        window = list(profile[lo:hi])
        least = min(window)
        runs, start = [], None
        for i, v in enumerate(window + [least + 1]):
            if v == least and start is None:
                start = i
            elif v != least and start is not None:
                runs.append((i - start, start, i))
                start = None
        _, s, e = max(runs)
        out.append(round(x0 + (lo + (s + e) / 2) / pt, 1))
    return out + [guesses[-1]]


def crpc_frame(pdf: Path, page: int, top: float | None) -> tuple[list[float], list[tuple[float, float]], float, float]:
    """A CrPC page's table: column edges, the windows to look for them in (between the column
    numbers 1-6 under the head), top and bottom (the rule at the foot)."""
    layer = pdf_text_layer(pdf, page)
    numbers = sorted((w for w in layer if re.fullmatch(r"[1-6]", w.text) and w.y0 < 320 and w.y1 - w.y0 > 7),
                     key=lambda w: w.y0)
    row = [w for w in numbers if abs(w.y0 - numbers[0].y0) < 3] if numbers else []
    centres = {w.text: (w.x0 + w.x1) / 2 for w in row}
    if len(centres) != 6:
        raise SystemExit(f"crpc page {page}: column numbers not found ({sorted(centres)})")
    c = [centres[str(k)] for k in range(1, 7)]
    top = top or max(w.y1 for w in row) + 1.5  # just below the rule under the numbers: a crop must not cut a line
    bottom = rule_below(pdf, page, top) or page_size(pdf, page)[1] - 20
    # Column 1 holds only the IPC section number ("120ख"), at its left.
    windows = [(c[0] + 14, c[1] - 30)] + [(c[k] + 12, c[k + 1] - 12) for k in range(1, 5)]
    return [68] + [(a + b) / 2 for a, b in windows] + [548], windows, top, bottom


def rule_below(pdf: Path, page: int, top: float) -> float | None:
    """Just above the first rule across the page below `top` (the foot of a CrPC table). The
    last line's "ु" and "ृ" can touch the rule, so the crop ends at the rule's top edge."""
    import numpy as np
    from PIL import Image

    width, height = page_size(pdf, page)
    dpi = 300
    image = render(pdf, page, dpi, "rules", 60, width - 50, top, height - 5)
    dark = np.array(Image.open(image).convert("L")) < 150
    full = np.nonzero(dark.sum(axis=1) > 0.85 * dark.shape[1])[0]
    return round(top + full[0] * 72 / dpi - 0.1, 2) if len(full) else None


def headings(act: str, page: int, top: float, bottom: float) -> list[dict]:
    """Lines that span the columns: the CrPC's chapter headings, as ocr_pages.py read them."""
    path = Path(f"extracted/{act}/pages/page-{page:03d}.json")
    data = json.loads(path.read_text(encoding="utf-8"))
    return [{"y": l["y"], "h": l["h"], "text": l["text"]} for l in data["body"]
            if top - 8 <= l["y"] < bottom and HEADING.match(l["text"])]  # a heading can start at the top


# The columns whose entries are decided by their width (see the module docstring), by part.
MEASURED = {1: (4, 5), 2: (2, 3)}


def ink_width(pdf: Path, page: int, x0: float, x1: float, y0: float, y1: float, dpi: int = 300) -> float | None:
    """The printed width of a line's words between x0 and x1, in points: from its first ink to its
    last, a closing "।" (a narrow stroke after a gap) left out. (Not the headline's length: in this
    type the "अ" can have a headline of its own.)"""
    import numpy as np
    from PIL import Image

    image = render(pdf, page, dpi, "ink", x0, x1, y0, y1)
    dark = np.array(Image.open(image).convert("L")) < 150
    xs = np.nonzero(dark.sum(axis=0) > 0)[0]
    if not len(xs):
        return None
    pt = dpi / 72
    runs, start, prev = [], xs[0], xs[0]
    for x in xs[1:]:
        if x - prev > 1.2 * pt:
            runs.append((start, prev))
            start = x
        prev = x
    runs.append((start, prev))
    if len(runs) > 1 and runs[-1][1] - runs[-1][0] < 1.6 * pt:
        runs = runs[:-1]
    return round((runs[-1][1] - runs[0][0]) / pt, 1)


def measure(act: str, page: int, part: dict) -> None:
    """Each line's "ink" in the columns decided by width."""
    pdf = ACTS[act]["pdf"]
    for line in part["lines"]:
        if line["col"] in MEASURED[part["part"]]:
            x0, x1 = part["columns"][line["col"] - 1]
            line["ink"] = ink_width(pdf, page, x0 + 1, x1 - 1, line["y"] - 1, line["y"] + line["h"] + 1)


def read_part(act: str, page: int, part: int, edges: list[float], top: float, bottom: float, skip: list[dict],
              args: argparse.Namespace, log: list[str]) -> dict:
    cfg = ACTS[act]
    pdf = cfg["pdf"]
    layer = pdf_text_layer(pdf, page)
    lines = []
    for k in range(len(edges) - 1):
        x0, x1 = edges[k], edges[k + 1]
        if cfg["layer"] and part == 1 and k == 0:
            # The CrPC's section numbers, exactly, from its text layer ("216क" included).
            for w in layer:
                number = re.fullmatch(r"\[?(\d+[क-ह]{0,2})\]?", w.text)
                if number and x0 <= w.x0 < x1 and top <= w.y0 < bottom and w.y1 - w.y0 > 8:
                    lines.append({"col": 1, "x": round(w.x0, 1), "x1": round(w.x1, 1), "y": round(w.y0, 1),
                                  "h": round(w.y1 - w.y0, 1), "text": number[1], "b": number[1]})
            continue
        image = render(pdf, page, DPI, f"col{k}", x0, x1, top, bottom)

        def read(tessdata: str) -> list[Word]:
            words = ocr_words(image, x0, top, DPI, 6, tessdata)
            # Words in a heading's band belong to the heading.
            return [w for w in words if not any(h["y"] - 2 <= (w.y0 + w.y1) / 2 <= h["y"] + h["h"] + 2 for h in skip)]

        words = read(args.tessdata_dir)
        if not cfg["layer"]:
            repair_numbers(pdf, page, words, layer, args.tessdata_dir, log)
        found = rows_of(words)
        if cfg["layer"]:
            transplant_digits(found, [w for w in layer if x0 - 2 <= w.x0 < x1], log)
        elif k == 0 and part == 1:
            # The section number: its shape ("58(क)") from the Hindi reading, its digits from a
            # digits-only reading.
            for line in found:
                line["text"] = number_cell(line["text"], read_digits(pdf, page, line, line["x"] - 3, line["x1"] + 3,
                                                                     args.tessdata_dir))
        second = rows_of(read(args.model_b)) if args.model_b else []
        for line in found:
            twin = min(second, key=lambda l: abs(l["y"] + l["h"] / 2 - line["y"] - line["h"] / 2), default=None)
            b = twin["text"] if twin and abs(twin["y"] + twin["h"] / 2 - line["y"] - line["h"] / 2) < 4 else ""
            lines.append({"col": k + 1, "x": round(line["x"], 1), "x1": round(line["x1"], 1), "y": round(line["y"], 1),
                          "h": round(line["h"], 1), "text": line["text"], "b": b,
                          **({"unsure": True, "pdf_digits": line["pdf_digits"]} if line.get("unsure") else {})})
    lines.sort(key=lambda l: (l["y"], l["col"]))
    result = {"part": part, "top": top, "bottom": bottom, "columns": [[edges[k], edges[k + 1]] for k in range(len(edges) - 1)],
              "lines": lines}
    measure(act, page, result)
    return result


def read_page(act: str, page: int, args: argparse.Namespace) -> dict:
    cfg = ACTS[act]
    pdf = cfg["pdf"]
    log: list[str] = []
    windows = None
    if cfg["layer"]:
        edges, windows, top, bottom = crpc_frame(pdf, page, cfg["first"].get(page))
    else:
        edges, top, bottom = list(cfg["edges"]), cfg["top"], cfg["bottom"]
        top = cfg["first"].get(page, top)
    part2 = cfg["part2"].get(page)
    if part2:
        bottom = part2["head"] - 3
    foot = json.loads(Path(f"extracted/{act}/pages/page-{page:03d}.json").read_text(encoding="utf-8")).get("footnote_y")
    if foot:
        bottom = min(bottom, foot - 3)
    edges = refine(pdf, page, edges, top, bottom, windows=windows)
    skip = headings(act, page, top, bottom)
    parts = [read_part(act, page, 1, edges, top, bottom, skip, args, log)]
    if part2:
        edges2 = refine(pdf, page, part2["edges"], part2["top"], part2["bottom"])
        parts.append(read_part(act, page, 2, edges2, part2["top"], part2["bottom"], [], args, log))
    return {"page": page, "parts": parts, "headings": skip, "fixes": log}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("act", choices=sorted(ACTS))
    parser.add_argument("pages", nargs="*", help='e.g. "222-259" (default: the whole Schedule)')
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--measure", action="store_true", help="only measure the widths again, in pages already read")
    parser.add_argument("--tessdata-dir", default="build/tessdata_best")
    parser.add_argument("--model-b", default="/usr/share/tesseract-ocr/5/tessdata")
    args = parser.parse_args()
    out = Path(f"extracted/{args.act}/schedule")
    out.mkdir(parents=True, exist_ok=True)
    for page in parse_pages(args.pages) if args.pages else ACTS[args.act]["pages"]:
        path = out / f"page-{page:03d}.json"
        if args.measure:
            result = json.loads(path.read_text(encoding="utf-8"))
            for part in result["parts"]:
                measure(args.act, page, part)
            path.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
            continue
        if path.exists() and not args.force:
            continue
        result = read_page(args.act, page, args)
        path.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"page {page}: {sum(len(p['lines']) for p in result['parts'])} lines, "
              f"{len(result['headings'])} headings, {len(result['fixes'])} repairs", flush=True)


if __name__ == "__main__":
    main()
