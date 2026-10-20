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
- **All text in `content/` is placeholder sample text** (`"sample": true`). Real text goes in after the official PDFs are uploaded to `source/`.
- See [docs/ASSESSMENT.md](docs/ASSESSMENT.md) for the competition review, effort estimate and risks.
- The official Hindi PDFs have no usable text layer, so the text is rebuilt with OCR. [docs/OCR-TEST.md](docs/OCR-TEST.md) has the results of a 5-page test.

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
extracted/   Text rebuilt from the PDFs by OCR, before it is split into sections
scripts/     OCR and comparison scripts (see docs/OCR-TEST.md)
content/     Clean structured text the site is built from
  bnss/chapters.json, bnss/sections/<number>.json
  crpc/chapters.json, crpc/sections/<number>.json
  mapping/bnss-crpc.csv
src/         Website code (Astro): layouts/Shell.astro, components/, pages/, styles/ccaf.css + advocate.css
docs/        Planning notes
```

## Content format

**`content/<act>/sections/<number>.json`**: one file per section.

```json
{
  "number": "173",
  "chapter": "13",
  "title_hi": "धारा का शीर्षक",
  "text_hi": ["(1) पहली उप-धारा ...", "(2) दूसरी उप-धारा ...", "(क) खंड ...", "परंतुक — ..."],
  "source": { "label": "भारत का राजपत्र, ...", "url": "https://..." },
  "verified": false
}
```

- `text_hi` holds one paragraph per entry. Clauses `(क)`, sub-clauses `(i)` and provisos/explanations (`परंतुक`, `स्पष्टीकरण`) are indented automatically.
- `verified`: set to `true` only after the section has been proofread against the official PDF. The page shows a "सत्यापित" or "अभी सत्यापित नहीं" badge.
- `sample`: `true` only for placeholder text. Remove it when real text goes in.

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

## Run locally

Needs Node.js 22.22 or newer.

```sh
npm install
npm run dev       # http://localhost:4321
npm run build     # static site in dist/
```

## Disclaimer

यह वेबसाइट केवल जानकारी के लिए है, कानूनी सलाह नहीं। किसी भी अंतर की स्थिति में भारत के राजपत्र में प्रकाशित आधिकारिक पाठ ही मान्य होगा।
