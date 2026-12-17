# Advocate (advocate.manzill.com)

भारतीय नागरिक सुरक्षा संहिता, 2023 (BNSS) की हर धारा का हिंदी पाठ, दंड प्रक्रिया संहिता, 1973 (CrPC) की समकक्ष धारा के लिंक और बदलाव के सार के साथ।

A Hindi website with every section of the BNSS 2023, linked to the matching section of the CrPC 1973, one section per page:

| Left | Middle | Right |
|---|---|---|
| Index: chapters (अध्याय), then sections, with search | The section's text | The matching section of the other code (link + one or two lines on what changed), then the AI सहायक |

Pages also work the other way round (`/crpc/154/` shows CrPC 154 in the middle and, on the right, that BNSS 173 replaced it), because many lawyers search by the old section number.

What is done and what is pending, for these and the other Acts: [docs/STATUS.md](docs/STATUS.md). Where the work stands right now: [docs/HANDOVER.md](docs/HANDOVER.md).

> The site is named "Advocate" (`SITE_NAME` in `src/lib/site.mjs`); its first working title was "नई–पुरानी धारा", kept as an alternate name for search engines (`SITE_ALT_NAMES`).

## Status

- The site is live at https://advocate.manzill.com/ (GitHub Pages, deployed by `.github/workflows/deploy.yml` on every push).
- **Design:** the same design system as [Compliance](https://compliance.manzill.com) and the CCAF library.
  - `src/styles/ccaf.css` is CCAF's stylesheet, copied unchanged. `src/styles/advocate.css` holds only the additions.
  - The page shell, act switcher, chapter rail and overview pages are ports of Compliance's Astro components (`Shell`, `RegulationSwitcher`, `ControlNav`, `RegulationHome`).
  - **Top bar:** act switcher, section filter (`/` to focus), light/dark toggle.
  - **Left rail:** chapters and sections. 438px, 1.5× CCAF's 292px.
  - **Centre:** the section's text, with ←/→ for previous/next.
  - **Right rail** (474px, 1.5× CCAF's 316px):
    - The counterpart card: which section of the other code this one replaced or was replaced by, linked, and in a line or two what changed (`content/mapping/changes.csv`).
    - Below it, the AI सहायक: a question in Hindi, Hinglish or English, typed or spoken, answered in simple Hindi with links to the sections, through the Worker `advocate-ask` (`ask/`, [docs/ASSISTANT.md](docs/ASSISTANT.md)). Its box suggests phrases and whole questions as you type (`src/lib/ask-suggest.ts`), and an answer can be read aloud. The conversation is kept for the browser tab, so opening a link from an answer shows the same chat on the next page (`src/scripts/assistant.ts`).
  - **Below 1280px:** the right rail becomes a drawer, opened by the "सहायक" button in the topbar, and the counterpart card moves under the section's title. Below 980px the left rail becomes a drawer too.
- **Text:** the full Hindi text of all 531 BNSS sections and all 534 CrPC sections (lettered ones like 41क included), with chapters, chapter parts, the compounding tables (BNSS 359, CrPC 320) and the CrPC's amendment footnotes.
  - The official PDFs have no usable text layer, so the text is rebuilt with OCR, checked by two OCR models, and every doubtful word was checked against the PDF. See [docs/TEXT-PIPELINE.md](docs/TEXT-PIPELINE.md).
  - Proofread against the PDFs by a legal team (2026-12-07): every page shows "सत्यापित".
- **Schedules:** both Acts' Schedules are on the site.
  - **First Schedule** (classification of offences): one page per Act (`/bnss/schedule-1/`), with every row of the table and a filter by section number or word. On phones each row is shown as a card.
  - **Second Schedule** (forms): one page per form (`/bnss/forms/2/`), with the matching form of the other Act on the right. A section page links the forms that cite it.
- **MCP connector:** AI assistants (Claude, ChatGPT) can search and read the Acts through an MCP server, a Cloudflare Worker (`mcp/`). See [docs/MCP.md](docs/MCP.md).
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
  bnss/schedule-1.json, bnss/schedule/<pdf page>.json   First Schedule
  bnss/schedule-2.json, bnss/forms/<number>.json        Second Schedule (forms)
  crpc/...     the same for the CrPC
  mapping/bnss-crpc.csv, mapping/forms.csv, mapping/changes.csv
src/         Website code (Astro): layouts/Shell.astro, components/, pages/, styles/ccaf.css + advocate.css
docs/        STATUS.md (the project checklist), HANDOVER.md (where work stands: branch, PR, next step),
             TEXT-PIPELINE.md (how the text is made), planning notes
CLAUDE.md    What every Claude Code session reads first: takeover and handover rules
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

**`content/<act>/forms/<number>.json`**: one file per form of the Second Schedule, written by `scripts/split_forms.py`. Fix a word through `extracted/<act>/forms-decisions.csv`.

```json
{
  "number": "2",
  "title_hi": "अभियुक्त व्यक्ति को समन",
  "sections": ["63"],
  "text_hi": ["प्रेषिती—", "……(अभियुक्त का नाम और पता)", "(न्यायालय की मुद्रा)\t(हस्ताक्षर)"],
  "source": { "label": "...", "url": "https://...", "pdf_pages": [261], "gazette_pages": [415] },
  "verified": false,
  "flags": []
}
```

- `sections`: the sections the form is under. The page shows "(धारा 63 देखिए)" with a link.
- A tab lays out a line: `"\tX"` at the right, `"\tX\t"` centred, `"A\tB"` at the left and the right.
- "……" is a blank to fill in.
- CrPC form 44क has the `number` "44A".

**`content/<act>/schedule-2.json`**: the Second Schedule's title, the section that brings it in (BNSS 522, CrPC 476), and the forms in order.

**`content/<act>/schedule/<pdf page>.json`**: the First Schedule, one file per PDF page, shaped like a section. Written by `scripts/split_schedule.py`. Fix a word through `extracted/<act>/schedule-decisions.csv`.

- The first page's `text_hi` holds the explanatory notes printed above the table.
- `tables` holds each part's rows on that page. A Part I row is `[section, offence, punishment, cognizable, bailable, court]`. Part II (offences under other laws) has four columns.
- A row with an empty first cell belongs to the section above it ("यदि अपहानि करने वाला कार्य …").
- A one-cell row is a heading: the IPC's chapters, in the CrPC only.
- `footnotes` (CrPC): the amendment footnotes printed on the page.

**`content/<act>/schedule-1.json`**: the First Schedule's title, its parts, and its pages in order.

**`content/mapping/forms.csv`**: one row per BNSS ↔ CrPC form pair, written by `python3 scripts/pair_forms.py`. A blank cell means no counterpart (BNSS form 1 is new).

**`content/mapping/changes.csv`**: what changed, in Hindi, in a line or two. The right rail's counterpart card shows it.

```csv
act,section,change_hi
bnss,23,"जुर्माने की सीमा बढ़ी: प्रथम वर्ग मजिस्ट्रेट दस हजार की जगह पचास हजार, …"
crpc,8,महानगर क्षेत्र की पूरी व्यवस्था समाप्त कर दी गई; …
```

- One `bnss` row for every BNSS section: what changed from its CrPC counterpart(s). A CrPC page shows the line of the BNSS section that replaced it.
- One `crpc` row for each CrPC section the BNSS dropped (8, 10, 16–19, 27, 153, 355, 404): why.
- The lines were written by comparing the two Hindi texts on the site. BPRD's table was used only as a checklist so no change was missed: its English summaries are in `extracted/mapping/rows.tsv` (written by `scripts/parse_mapping.py`), and nothing from them is shown.
- A legal team checked them (2026-12-07). Every line shows "बदलाव का सार जांचा गया", which links to `/about/#changes`.
- Edit a line in Excel or on GitHub. Keep the cell quoted if it contains a comma. No script rewrites this file.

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

Every item of the seven Acts is listed as proofread (the legal team, 2026-12-07). For a new Act, or a section whose text changes: proofread it on the site (the "आधिकारिक PDF" link next to the badge opens the PDF at its page), then add a row to `extracted/<act>/verified.csv` and push. Rules, forms, First Schedule pages and the उपाबंध are listed by kind: `rule:21-58`, `form:B-4A`, `schedule-1:223`, `annex`.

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

## Licence

- **Code** (the site, scripts, the MCP connector, the AI सहायक's Worker, the pamphlets): MIT, see [LICENSE](LICENSE).
- **The Acts' text** (`Indian Laws/`, `source/`, `content/<act>/`): the Government of India's official text. Section 52(1)(q) of the Copyright Act, 1957 allows it to be reproduced. The official PDFs are kept as published.
- **Our own writing** (the change lines `content/mapping/changes.csv` and `highlights.csv`, the pairings in `content/mapping/`, the glossary and phrase lists in `content/terms/`, the Acts' descriptions): [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit "Advocate, advocate.manzill.com".

## Disclaimer

यह वेबसाइट केवल जानकारी के लिए है, कानूनी सलाह नहीं। किसी भी अंतर की स्थिति में भारत के राजपत्र में प्रकाशित आधिकारिक पाठ ही मान्य होगा।
