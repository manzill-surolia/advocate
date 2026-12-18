# Advocate — Indian laws in Hindi

**https://advocate.manzill.com**

भारत के 40 कानूनों का आधिकारिक हिंदी पाठ, हर धारा अलग पेज पर: नए आपराधिक कानून (BNSS, BNS, BSA) अपने पुराने कानूनों (CrPC, IPC, साक्ष्य अधिनियम) से जुड़े हुए, हर धारा में "क्या बदला" की एक-दो पंक्तियों के साथ।

Advocate is a free website with the official Hindi text of 40 Indian laws, one section per page. It is made for lawyers, law students, police and anyone who needs to read the law in Hindi. Each of India's three new criminal laws, in force from 1 July 2024, is linked section by section to the law it replaced, with a short note in Hindi on what changed.

This repository holds everything behind the site: the official PDFs, the scripts that turn them into text, the text itself, and the website's code.

## What's on the site

| Group | Laws | What you get |
|---|---|---|
| New criminal laws, with the old ones they replaced | BNSS 2023 ↔ CrPC 1973 · BNS 2023 ↔ IPC 1860 · BSA 2023 ↔ Indian Evidence Act 1872 | Every section of both laws. Each page shows the matching section of the other law and a line on what changed ("क्या बदला"). Old numbers work too: `/ipc/302/` shows IPC 302 and points to BNS 103. |
| Unchanged code | CPC 1908 | Sections, the First Schedule's Orders and rules (`/cpc/order-39/rule-1/`), and the Appendices' forms. |
| 33 special and civil Acts | MV Act, NDPS, POCSO, NI Act, Domestic Violence, Dowry Prohibition, SC/ST, Arms, PMLA, UAPA, Hindu Marriage, Contract, Transfer of Property, Limitation, Arbitration, IBC and more | Every section, with their Schedules, and a note on each Act's edition (which amendments the official Hindi copy includes). |

On every page:

- **Linked text:** a term an Act defines links to its definition, and a citation such as "भारतीय न्याय संहिता की धारा 64" links to that section.
- **Proofread:** text proofread against the official PDF carries a "सत्यापित" badge and a link to the PDF page it came from.
- **Search** as you type, in Hindi, in Hindi typed in English letters ("dahej" → दहेज) or in English ("murder" → हत्या). It finds Acts, sections, rules, forms and defined terms.
- **AI सहायक:** ask a question in everyday words, by typing or speaking, and get an answer in simple Hindi with links to the sections it relies on.
- **Layout:** made for phones first, with dark and light themes.

The site's data is also served to AI assistants through an **MCP connector**, listed in Claude's directory as *Indian-Bare-Acts-in-Hindi* ([docs/MCP.md](docs/MCP.md), https://advocate.manzill.com/connector/).

## How it is made

```
Official PDFs  →  text  →  checks and proofreading  →  JSON in content/  →  static website
```

1. **Sources.** Only official copies are used: the Gazette of India and the Legislative Department's Hindi texts. They are kept unedited in `Indian Laws/` and `source/`. No text comes from private publishers.
2. **Text.**
   - The seven codes' PDFs have no usable text layer, so they are read with OCR by two models. Every word on which the two disagree is checked against the PDF image, and the decisions are kept in `extracted/<act>/decisions.csv`.
   - The special Acts' PDFs do have a text layer. It is decoded glyph by glyph, with fixes kept in `extracted/<id>/fixes.csv`.
3. **Checks.** Scripts compare two copies of an Act word for word, count footnotes and brackets, and check every title against the Act's own contents. A legal team proofread the text against the PDFs.
4. **Pairings and change lines.** Old and new sections were paired by comparing the two Hindi texts. The "क्या बदला" lines are the site's own Hindi, written from word-by-word comparisons of each pair.
5. **Site.** [Astro](https://astro.build) builds one static page per section, rule and form from `content/`. Every page is formatted and validated as HTML, then deployed to GitHub Pages.

The text in `content/` is written only by scripts. A correction goes into `decisions.csv` (or `fixes.csv`) and the scripts are rerun, so the fix survives every rebuild. A regression gate (`scripts/gate.sh`, `scripts/gate_special.sh`) reruns the pipeline and fails if the output changes.

More detail: [docs/TEXT-PIPELINE.md](docs/TEXT-PIPELINE.md) (the seven codes), [docs/special/TEXT-PIPELINE.md](docs/special/TEXT-PIPELINE.md) (the special Acts), [docs/ADDING-AN-ACT.md](docs/ADDING-AN-ACT.md) (adding a law), [docs/TERMS.md](docs/TERMS.md) (links inside the text), [docs/SUGGEST.md](docs/SUGGEST.md) (search), [docs/ASSISTANT.md](docs/ASSISTANT.md) (the AI सहायक).

## Repository layout

| Folder | What it holds |
|---|---|
| `Indian Laws/`, `source/` | The official PDFs, never edited ([source/README.md](source/README.md)) |
| `extracted/` | OCR output, review decisions, proofread lists and check reports, one folder per Act |
| `content/` | The structured text the site is built from (`content/<act>/`), the pairings and change lines (`content/mapping/`), the term and phrase lists (`content/terms/`) |
| `acts/` | One JSON file per special Act: names, category, edition note, PDF and reader settings |
| `scripts/` | The text pipeline (OCR, splitting, review, pairing), the gates and the build helpers |
| `src/` | The website (Astro): layouts, components, pages, styles, and the search and AI सहायक code |
| `public/` | Static files: icons, `robots.txt`, the web manifest |
| `mcp/` | The MCP connector, a Cloudflare Worker that serves the site's data to AI assistants |
| `ask/` | The AI सहायक's Worker: question → sections through the connector → an answer in simple Hindi |
| `print/` | Printed pamphlets (A4, A5, a pole poster) rendered to PDF |
| `docs/` | How each part works |
| `.github/workflows/` | Checks on every pull request; deploys of the site, the connector and the AI सहायक |

## Build and run

Needs Node.js 22.22 or newer (and Python 3 for the text pipeline).

```sh
npm ci
npm run dev            # http://localhost:4321
npm run build          # the static site in dist/
npm run check:html     # validate every page's HTML
```

The text gates, which rerun the pipeline and must reproduce `content/` and `extracted/` exactly:

```sh
pip install -r scripts/requirements.txt
sh scripts/gate.sh             # the seven codes
sh scripts/gate_special.sh     # the special Acts
```

The connector and the AI सहायक:

```sh
node scripts/export_mcp.mjs && cd mcp && npm ci && SITE_DIST=../dist npm test
cd ask && npm ci && npm test
```

## Data format

**`content/<act>/sections/<number>.json`** holds one section:

```json
{
  "number": "173",
  "chapter": "13",
  "title_hi": "संज्ञेय मामलों में सूचना",
  "text_hi": ["(1) ...", "(i) ...", "परंतु ..."],
  "source": { "label": "...", "url": "https://...", "pdf_pages": [73, 74], "gazette_pages": [227, 228] },
  "verified": true,
  "flags": []
}
```

- `text_hi`: one paragraph per entry. Clauses `(क)`, sub-clauses `(i)`, provisos and explanations are indented on the page.
- `label`: how a lettered section is printed ("41क"). Its `number` is "41A".
- `tables`, `footnotes`, `note_hi`: a table printed in the section, the amendment footnotes under it, and a caution shown above the text.
- `source.pdf_pages`: the pages of the official PDF the section is on. The page links there.
- `verified`: the section is listed in `extracted/<act>/verified.csv`, so it was proofread against the PDF.
- `flags`: where the two OCR readings differed. These are used for proofreading and are not shown.

**Other files**

- **`content/<act>/chapters.json`:** the reading order (chapters, or Parts, and their sections).
- **`content/<act>/forms/<number>.json`, `schedule-1.json`, `schedule/<page>.json`:** the Schedules and forms, shaped like sections. The CPC also has `orders.json`, `rules/`, `appendices.json` and `annex.json`.
- **`content/mapping/bnss-crpc.csv`, `bns-ipc.csv`, `bsa-iea.csv`:** one row per pair of new and old sections. A blank cell means there is no counterpart (a new section, or one that was dropped).
- **`content/mapping/changes.csv`:** the "क्या बदला" lines, one per new section, plus one for each old section that was dropped, saying why.

  ```csv
  act,section,change_hi
  bnss,23,"जुर्माने की सीमा बढ़ी: प्रथम वर्ग मजिस्ट्रेट दस हजार की जगह पचास हजार, …"
  crpc,8,महानगर क्षेत्र की पूरी व्यवस्था समाप्त कर दी गई; …
  ```

- **`extracted/<act>/verified.csv`:** the proofread list (`section,checked_by,date`). Rules, forms and Schedule pages are listed by kind: `rule:21-58`, `form:B-4A`, `schedule-1:223`. The site reads it at build time.

## Licence

- **Code** (the site, scripts, the MCP connector, the AI सहायक's Worker, the pamphlets): MIT, see [LICENSE](LICENSE).
- **The Acts' text** (`Indian Laws/`, `source/`, `content/<act>/`): the Government of India's official text. Section 52(1)(q) of the Copyright Act, 1957 allows it to be reproduced. The official PDFs are kept as published.
- **Our own writing** (the change lines `content/mapping/changes.csv` and `highlights.csv`, the pairings in `content/mapping/`, the glossary and phrase lists in `content/terms/`, the Acts' descriptions): [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit "Advocate, advocate.manzill.com".

## Disclaimer

यह वेबसाइट केवल जानकारी के लिए है, कानूनी सलाह नहीं। किसी भी अंतर की स्थिति में भारत के राजपत्र में प्रकाशित आधिकारिक पाठ ही मान्य होगा।

This website is for information only, not legal advice. Where there is any difference, the official text published in the Gazette of India prevails.
