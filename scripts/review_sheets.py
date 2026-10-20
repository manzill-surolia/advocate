"""Check the doubtful words of extracted/<act>/review.csv against the official PDF, and apply
the decisions.

  make   For every row of review.csv, crop the line it is on from the PDF page and lay the crops
         out 15 to an image (build/review/<act>-NN.png), each labelled with its id, section, the
         first reading and the alternative. Writes build/review/<act>-items.json.
  decide Record decisions for the items on the sheets, after looking at them:
           id=ok              the first (OCR) reading is right
           id=WORD            the first reading's word is wrong; WORD is what the PDF prints
           id:WRONG=RIGHT     inside a multi-word item, replace one word
  apply  Apply extracted/<act>/decisions.csv (section, review_word, word, correct) to the section files:
         the word is replaced by the correct form throughout that section (its tables included),
         and the matching flags are dropped. Re-run after scripts/split_sections.py and scripts/review_words.py --apply.

Usage: python3 scripts/review_sheets.py make|apply bnss|crpc
       python3 scripts/review_sheets.py decide bnss|crpc ID=ok ID=WORD ID:WRONG=RIGHT ...
"""

import base64
import csv
import json
import re
import subprocess
import sys
from pathlib import Path

PDFS = {"bnss": "source/bnss/H2023-46.pdf", "crpc": "source/crpc/crpc_1973_in_hindi.pdf"}
RIGHT = {"bnss": 483, "crpc": 540}   # right edge of the body text, in points
PER_SHEET = 15
OUT = Path("build/review")


# A decision names the section the word was in when it was checked. A later, better split can
# move a stretch of text to a neighbouring section number, so a decision also finds its word in
# a section up to this many numbers away that still has the word's flag.
NEAR = 10


def base(number: str) -> int:
    return int(re.match(r"\d+", number)[0])


def find_line(act: str, section: dict, words: list[str]) -> tuple[int, dict] | None:
    for page in section["source"]["pdf_pages"]:
        data = json.loads(Path(f"extracted/{act}/pages/page-{page:03d}.json").read_text(encoding="utf-8"))
        for line in data["body"]:
            if any(w and w in line["text"] for w in words):
                return page, line
    return None


def crop(act: str, page: int, line: dict, name: str) -> str:
    OUT.mkdir(parents=True, exist_ok=True)
    stem = OUT / name
    dpi, scale = 170, 170 / 72
    x0, y0 = max(line["x"] - 6, 0), max(line["y"] - 5, 0)
    x1, y1 = RIGHT[act], line["y"] + line["h"] + 6
    subprocess.run(["pdftoppm", "-f", str(page), "-l", str(page), "-r", str(dpi),
                    "-x", str(round(x0 * scale)), "-y", str(round(y0 * scale)),
                    "-W", str(round((x1 - x0) * scale)), "-H", str(round((y1 - y0) * scale)),
                    "-png", "-singlefile", PDFS[act], str(stem)], check=True)
    return base64.b64encode(stem.with_suffix(".png").read_bytes()).decode()


def make(act: str) -> None:
    rows = list(csv.DictReader(open(f"extracted/{act}/review.csv", encoding="utf-8")))
    decided = Path(f"extracted/{act}/decisions.csv")
    done: dict[str, list[int]] = {}
    confirmed: set[str] = set()  # words seen printed so in the PDF
    for r in (csv.DictReader(open(decided, encoding="utf-8")) if decided.exists() else []):
        done.setdefault(r["review_word"], []).append(base(r["section"]))
        confirmed.add(r["correct"])
    items, cards = [], []
    for i, row in enumerate(rows, 1):
        if any(abs(n - base(row["section"])) <= NEAR for n in done.get(row["word"], [])):
            continue  # already checked: see decisions.csv
        if row["kind"] == "दो पाठ" and all(w in confirmed for w in row["word"].split()):
            continue  # the first reading is a word already confirmed against the PDF
        path = Path(f"content/{act}/sections/{row['section']}.json")
        if not path.exists():
            continue
        section = json.loads(path.read_text(encoding="utf-8"))
        if row["kind"] == "अंक":
            words = [row["word"].split("): ", 1)[-1][:40]]
        else:
            words = [row["word"], row["suggestion"]]
        found = None
        if row.get("where"):
            page_no, y = row["where"].split(":")
            data = json.loads(Path(f"extracted/{act}/pages/page-{int(page_no):03d}.json").read_text(encoding="utf-8"))
            line = next((l for l in data["body"] if abs(l["y"] - float(y)) < 0.5), None)
            found = (int(page_no), line) if line else None
        found = found or find_line(act, section, words)
        if not found:
            continue
        page, line = found
        items.append({"id": i, "section": row["section"], "kind": row["kind"], "word": row["word"],
                      "suggestion": row["suggestion"], "page": page, "y": line["y"]})
        image = crop(act, page, line, f"{act}-crop-{i}")
        label = row["word"] if row["kind"] == "अंक" else f"OCR: <b>{row['word']}</b> &nbsp;|&nbsp; दूसरा: <b>{row['suggestion'] or '∅'}</b>"
        cards.append(f'<div class="c"><div class="h">#{i} · धारा {row["section"]} · p{page}</div>'
                     f'<img src="data:image/png;base64,{image}"><div class="l">{label}</div></div>')
    sheets = [cards[k:k + PER_SHEET] for k in range(0, len(cards), PER_SHEET)]
    html_paths = []
    for n, sheet in enumerate(sheets, 1):
        html = OUT / f"{act}-{n:02d}.html"
        html.write_text(
            '<!doctype html><meta charset="utf-8"><style>body{margin:0;font:15px "Noto Sans Devanagari",sans-serif;'
            'background:#fff}.c{padding:6px 10px;border-bottom:2px solid #ccc}.h{font:600 13px monospace;color:#555}'
            'img{display:block;max-width:100%}.l{font-size:17px;color:#123}</style>' + "".join(sheet),
            encoding="utf-8")
        html_paths.append(str(html.resolve()))
    (OUT / f"{act}-items.json").write_text(json.dumps(items, ensure_ascii=False, indent=1), encoding="utf-8")
    shots = Path("build/review/shoot.mjs")
    shots.write_text("""
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
for (const file of process.argv.slice(2)) {
  await page.goto('file://' + file);
  await page.screenshot({ path: file.replace(/\\.html$/, '.png'), fullPage: true });
}
await browser.close();
""")
    pw = subprocess.run(["npm", "root", "-g"], capture_output=True, text=True).stdout.strip() + "/playwright"
    subprocess.run(["node", str(shots), *html_paths], check=True, env={**__import__("os").environ, "PW": pw})
    print(f"{act}: {len(items)} items on {len(sheets)} sheets → {OUT}/{act}-NN.png")


def decide(act: str, choices: list[str]) -> None:
    items = {str(i["id"]): i for i in json.loads((OUT / f"{act}-items.json").read_text(encoding="utf-8"))}
    path = Path(f"extracted/{act}/decisions.csv")
    new = not path.exists()
    with path.open("a", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        if new:
            writer.writerow(["section", "review_word", "word", "correct"])
        for choice in choices:
            key, _, value = choice.partition("=")
            item_id, _, wrong = key.partition(":")
            item = items[item_id]
            if value == "ok":
                writer.writerow([item["section"], item["word"], item["word"], item["word"]])
            else:
                writer.writerow([item["section"], item["word"], wrong or item["word"], value])
    print(f"{act}: {len(choices)} decisions added to {path}")


def apply(act: str) -> None:
    path = Path(f"extracted/{act}/decisions.csv")
    if not path.exists():
        print(f"{act}: no decisions yet")
        return
    changed = 0
    files = {f.stem: f for f in Path(f"content/{act}/sections").glob("*.json")}
    for row in csv.DictReader(open(path, encoding="utf-8")):
        if row["word"] == row["correct"]:
            continue
        pattern = re.compile(r"(?<![ऀ-ॿ])" + re.escape(row["word"]) + r"(?![ऀ-ॿ])")

        def has(f: Path) -> bool:
            s = json.loads(f.read_text(encoding="utf-8"))
            cells = [c for t in s.get("tables", []) for row in t["rows"] for c in row]
            return any(pattern.search(t) for t in s["text_hi"] + [s["title_hi"]] + cells)

        def flagged(f: Path) -> bool:
            # The checked word's flag is still there: this is where it was read (applying a
            # decision drops the flag, so a decision lands once).
            return any(row["review_word"] in flag for flag in json.loads(f.read_text(encoding="utf-8")).get("flags", []))

        file = files.get(row["section"])
        if not file or not has(file):
            near = sorted((f for k, f in files.items()
                           if abs(base(k) - base(row["section"])) <= NEAR and has(f) and flagged(f)),
                          key=lambda f: abs(base(f.stem) - base(row["section"])))
            if not near:
                continue
            file = near[0]
        section = json.loads(file.read_text(encoding="utf-8"))
        n = 0
        for key in ("text_hi",):
            new = []
            for text in section[key]:
                text, k = pattern.subn(row["correct"], text)
                n += k
                new.append(text)
            section[key] = new
        section["title_hi"], k = pattern.subn(row["correct"], section["title_hi"])
        n += k
        for table in section.get("tables", []):
            for cells in table["rows"]:
                for c, cell in enumerate(cells):
                    cells[c], k = pattern.subn(row["correct"], cell)
                    n += k
        section["flags"] = [f for f in section.get("flags", []) if row["word"] not in f]
        if n:
            changed += n
            file.write_text(json.dumps(section, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{act}: {changed} words corrected from {path}")


if __name__ == "__main__":
    if sys.argv[1] == "decide":
        decide(sys.argv[2], sys.argv[3:])
    else:
        {"make": make, "apply": apply}[sys.argv[1]](sys.argv[2])
