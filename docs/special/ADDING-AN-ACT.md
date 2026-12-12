# Adding an Act

> **The special Acts** (`acts/*.json`: the MV Act, NDPS, POCSO and 30 more), brought in from advocate1 (विशेष अधिनियम) in December 2026. Their text is rebuilt from the PDFs' own text layer, not by OCR; their gate is `sh scripts/gate_special.sh`. The seven codes' pipeline is in [../TEXT-PIPELINE.md](../TEXT-PIPELINE.md) and [../ADDING-AN-ACT.md](../ADDING-AN-ACT.md).

An Act is one file, `acts/<id>.json`, plus its official PDF. The site, the sitemap, the PDF links, `/about/`, the suggestions, the MCP connector and the text gate all loop over `acts/`, so no code names an Act.

## 1. The PDF

- **Official sources only:**
  - the Legislative Department's Hindi texts of Central Acts (legislative.gov.in);
  - India Code (indiacode.nic.in);
  - the Gazette (egazette.gov.in).

  No text from private publishers. Each pending Act's links are in [SOURCES.md](SOURCES.md).
- **The latest updated copy.** Check the last amending Act its footnotes cite, and write what the edition leaves out in `edition_hi`.
- **Copy it byte for byte** to `source/<id>/<name>.pdf`, with an ASCII name, and add a row to [source/README.md](SOURCE-FILES.md).

## 2. `acts/<id>.json`

```json
{
  "id": "nia",
  "order": 2,
  "name_hi": "परक्राम्य लिखत अधिनियम, 1881",
  "short_hi": "एनआई एक्ट",
  "aka_hi": ["चेक बाउंस कानून"],
  "name_en": "Negotiable Instruments Act, 1881",
  "act_no_hi": "1881 का अधिनियम संख्यांक 26",
  "enacted": "1881-12-09",
  "category_hi": "वाणिज्य",
  "about_hi": "चेक, वचन-पत्र और विनिमय-पत्र का कानून; चेक बाउंस होने पर धारा 138 का अपराध, नोटिस और शिकायत की प्रक्रिया।",
  "edition_hi": "… तक के संशोधन शामिल हैं; … इसमें नहीं।",
  "source": { "pdf": "source/nia/….pdf", "url": null, "label": "… — विधायी विभाग का हिंदी पाठ", "pages": [1, 40] },
  "pipeline": { "font_table": "ArialUnicodeMS", "body_size": [9.5, 12.5], "marker_max": 7.5, "footnote_number_max": 6.0 }
}
```

- **`id`** is the URL (`/nia/185/`). It is short, lowercase and never changes.
- **`category_hi`** groups the switcher and the home page. Use one already in use if it fits: परिवहन, वाणिज्य, परिवार, विशेष आपराधिक, श्रम, न्यायालय, सिविल, पर्यावरण.
- **`about_hi`** is one or two plain Hindi sentences (at most 240 characters; the build fails without it) on what the Act covers: under its title, in its meta description, on `/acts/` and in the connector's `list_acts`. Write it from the Act's own text, in its own words (छल, not धोखाधड़ी), true of the site's edition; cite a section only if it says so; have a second reader try to refute it.
- **`source.url`** is the official page. Leave it `null` until it is known: the "स्रोत ↗" link is hidden then.
- **`pages`** are the PDF pages the Act's text is on. Leave out any contents list.
- **`source.schedule_pages`** (optional): a Schedule that is a long table, such as PMLA's list of offences, is left to the PDF at these pages. The site can't show a table yet, so the Act's home page shows the Schedule's title and links to those pages.
- **`pipeline` sizes:** measure them on the PDF if it is not set like the MV Act's. Footnote markers are smaller than `marker_max` pt, and a footnote's own number is smaller than `footnote_number_max` pt.

## 3. The text

```sh
python3 scripts/build_text.py <id>
```

- **If it stops on an unknown glyph**, follow [TEXT-PIPELINE.md](TEXT-PIPELINE.md), "A new glyph".
- **A Foxit-printed PDF** (`pdfinfo` says "Foxit Reader Printer"): give it a table of its own (`"font_table": "ArialUnicodeMS-<id>"`) and build it with `python3 scripts/glyph_match.py <id>`; see TEXT-PIPELINE.md, "Foxit-printed PDFs".
- **A PDF set in another font** (`pdffonts` shows no ArialUnicodeMS, as JJ 2015's Mangal): give it a table of its own, keyed by font file (`"dev_fonts"`, `"keyed_by_file": true`), seeded with `glyph_sheet.py <id> --seed` and checked by eye; see TEXT-PIPELINE.md, "JJ 2015".
- **For a new font**, follow "A new font" there.

Then read `extracted/<id>/split-report.txt`:

- **Counts.** The sections and chapters must match the Act's own list (its contents, or its last section). No number may be missing unless the Act omits it, and every lettered section must be there.
- **Footnotes.** "Printed on the pages" must equal the count on the sections, and no footnote may be without a marker.
- **Checks and problems.** Every check must be 0, and there must be no problems.

## 4. Check it against the PDF

1. **Read at least 15 sections against the page images:** one from every chapter, the definitions, every lettered section, sections with footnotes, provisos and explanations, and any formula or table. Render a page with `pdftoppm -r 110 -f N -l N -png source/<id>/<name>.pdf out`.
2. **List the words used only once that have a conjunct**, and crop any that look wrong. A wrong glyph shows up as a word found nowhere else. If the PDF prints the word so, it stays.
3. **Unicode that can't be shown** (a doubled sign, a formula set as a fraction) goes in `extracted/<id>/fixes.csv`, with the reason.
4. **Name the printed slips you kept** in [TEXT-PIPELINE.md](TEXT-PIPELINE.md).

## 5. The site

```sh
sh scripts/gate_special.sh
node scripts/copy-pdfs.mjs && npm run build && npm run check:html
```

- **Browser screenshots:** the Act's home page and three sections, at 1920, 1280 and 390 px, light and dark. Check that the drawers work, the filter finds a lettered section, and nothing scrolls sideways at 390 px.
- **Things the MV Act doesn't have:** port them from advocate when an Act needs them:
  - **Schedules and forms:** `src/lib/data.ts` (`Form`, `Schedule`, `formPages`), `pages/[act]/forms/`, `pages/[act]/schedule-1.astro`, and its `split_forms.py` for the text.
  - **Parts as groups:** `unit_hi`, for an Act whose Parts hold sections directly (the Electricity Act). An Act with chapters inside its Parts (the Arbitration Act) needs nothing: the pipeline finds them.
  - **A pair:** an Act that replaced one that is also here. Set `pair` in both `acts/` files, and add `content/mapping/<a>-<b>.csv` (advocate's `pair_sections.py`). `Counterpart.astro` then shows the counterpart.
- **The suggestions and the MCP connector** take the Act by themselves: its names (`name_hi`, `short_hi`, `aka_hi`, `name_en`), sections, Schedules and edition note.
  - The names readers type in Roman letters ("ni act", "posco", "sc st act") go in `src/lib/special/nicknames.ts`, which both read.
  - Then check the connector ([MCP.md](../MCP.md)): `node scripts/export_mcp.mjs && cd mcp && SITE_DIST=../dist npm test`. The test fails if one name leads to two Acts. Then try a reference such as "<short name> 5" in `mcp/test/law.test.ts`.

## 6. Hand over

- In [STATUS.md](../STATUS.md), give the Act its own line (PDF · text · site · proofread), out of its category's line.
- Update [HANDOVER.md](../HANDOVER.md).
- Open a draft PR into `main`. Merging it deploys.
