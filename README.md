# नई–पुरानी धारा

भारतीय नागरिक सुरक्षा संहिता, 2023 (BNSS) की हर धारा का हिंदी पाठ, दंड प्रक्रिया संहिता, 1973 (CrPC) की समकक्ष धारा के साथ — आमने-सामने।

A Hindi website that shows every section of the BNSS 2023 next to the matching section of the CrPC 1973, one section per page:

| Left | Middle | Right |
|---|---|---|
| Index: chapters (अध्याय), then sections, with search | New law (BNSS) | Matching old law (CrPC), text exactly as published |

Pages also work the other way round (`/crpc/154/` shows CrPC 154 in the middle and BNSS 173 on the right), because many lawyers search by the old section number.

> "नई–पुरानी धारा" is a working title. Change `SITE_NAME` in `src/lib/site.mjs`.

## Status

- The site is live at https://advocate.manzill.com/ (GitHub Pages, deployed by `.github/workflows/deploy.yml` on every push).
- **Design:** the same design system as [Compliance](https://compliance.manzill.com) and the CCAF library.
  - `src/styles/ccaf.css` is CCAF's stylesheet, copied unchanged. `src/styles/advocate.css` holds only the additions.
  - The page shell, act switcher, chapter rail and overview pages are ports of Compliance's Astro components (`Shell`, `RegulationSwitcher`, `ControlNav`, `RegulationHome`).
  - **Top bar:** act switcher, section filter (`/` to focus), light/dark toggle.
  - **Left rail:** chapters and sections.
  - **Centre:** the new law, with ←/→ for previous/next.
  - **Right:** the matching old law. It moves below the new law on tablets and phones.
- **Text:** the full Hindi text of all 531 BNSS sections and all 534 CrPC sections (lettered ones like 41क included), with chapters, chapter parts, the compounding tables (BNSS 359, CrPC 320) and the CrPC's amendment footnotes.
  - The official PDFs have no usable text layer, so the text is rebuilt with OCR, checked by two OCR models, and every doubtful word was checked against the PDF. See [docs/TEXT-PIPELINE.md](docs/TEXT-PIPELINE.md).
  - Not yet proofread by a person: every section shows "अभी सत्यापित नहीं". The Schedules are not on the site yet.
- See [docs/ASSESSMENT.md](docs/ASSESSMENT.md) for the competition review, effort estimate and risks. [docs/OCR-TEST.md](docs/OCR-TEST.md) has the first 5-page OCR test.

## फ़ाइलें कहाँ अपलोड करें / Where to upload files

Upload the **original official PDFs** into `source/`. See [source/README.md](source/README.md) for which file goes in which folder.

On GitHub: open the folder (for example `source/bnss/`) → **Add file** → **Upload files** → **Commit changes**. The website accepts files up to 25 MB. Bigger files must be pushed with git (VS Code or GitHub Desktop), up to 100 MB each.

## Folder layout

```
source/      Original PDFs, never edited (you upload here)
  bnss/      BNSS 2023 Hindi text
  crpc/      CrPC 1973 Hindi text
  mapping/   BNSS ↔ CrPC correspondence table
  bns/, bsa/ BNS and BSA 2023 Hindi text (for later)
extracted/   Text rebuilt from the PDFs by OCR (pages/, tables/), the review decisions and reports
scripts/     OCR, splitting and review scripts (see docs/TEXT-PIPELINE.md)
content/     Clean structured text the site is built from
  bnss/chapters.json, bnss/sections/<number>.json
  crpc/chapters.json, crpc/sections/<number>.json
  mapping/bnss-crpc.csv
src/         Website code (Astro): layouts/Shell.astro, components/, pages/, styles/ccaf.css + advocate.css
docs/        Planning notes
```

## Content format

**`content/<act>/sections/<number>.json`**: one file per section.

These files are written by `scripts/split_sections.py`. Fix a word through `extracted/<act>/decisions.csv` rather than in the JSON, or the next run will undo it.

```json
{
  "number": "173",
  "chapter": "13",
  "title_hi": "संज्ञेय मामलों में सूचना",
  "text_hi": ["(1) ...", "(i) ...", "परंतु ..."],
  "source": { "label": "...", "url": "https://...", "pdf_pages": [73, 74], "gazette_pages": [227, 228] },
  "verified": false,
  "flags": ["..."]
}
```

- `text_hi` holds one paragraph per entry. Clauses `(क)`, sub-clauses `(i)` and provisos/explanations (`परंतु`, `स्पष्टीकरण`) are indented automatically.
- `label`: how a lettered CrPC section is printed ("41क"); its `number` is "41A".
- `tables`: a table printed in the section, placed before paragraph `at`, with `caption`, `head` and `rows`.
- `footnotes` (CrPC): the amendment footnotes printed under the section. `note_hi`: a caution shown above the text.
- `source.pdf_pages`: the pages of the PDF in `source/` the section is on. The page links to the PDF at that page.
- `verified`: `true` only for sections listed in `extracted/<act>/verified.csv`, the sections a person has proofread against the official PDF. The page shows a "सत्यापित" or "अभी सत्यापित नहीं" badge, which links to `/about/` for what it means.
- `flags`: where the two OCR readings differ (for proofreading; not shown).

**`content/<act>/chapters.json`**: the reading order. Each chapter lists its section numbers. Sections without a JSON file yet show greyed out in the index.

**`content/mapping/bnss-crpc.csv`**: one row per BNSS ↔ CrPC pair, generated from the BPRD correspondence table by `python3 scripts/parse_mapping.py`. It can be edited in Excel, but re-running the script overwrites it.

```csv
bnss,crpc
173,154
35,41
35,41A
398,
```

- A section that maps to several sections gets several rows.
- A blank cell means no counterpart: a new BNSS section, or a CrPC section that was dropped.

## Marking sections as proofread

Proofread a section on the site: the "आधिकारिक PDF" link next to the badge opens the PDF at its page. Then add a row to `extracted/bnss/verified.csv` (or `extracted/crpc/verified.csv`) and push:

```csv
section,checked_by,date
173,Manzill,2026-10-21
41क,Manzill,2026-10-21
```

The section's badge turns "सत्यापित" on the next deploy: the site reads this file when it is built (and `scripts/split_sections.py` copies it into the section files). Editing it on GitHub is enough. Found a mistake while reading? Note the section and the word. It goes into `extracted/<act>/decisions.csv`, and the fix survives every rebuild.

## Run locally

Needs Node.js 22.22 or newer.

```sh
npm install
npm run dev       # http://localhost:4321
npm run build     # static site in dist/
```

## Disclaimer

यह वेबसाइट केवल जानकारी के लिए है, कानूनी सलाह नहीं। किसी भी अंतर की स्थिति में भारत के राजपत्र में प्रकाशित आधिकारिक पाठ ही मान्य होगा।
