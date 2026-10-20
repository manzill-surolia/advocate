# How the section text is made

The official Hindi PDFs have no usable text layer (see [source/README.md](../source/README.md)), so the text is rebuilt with OCR. Every step is a script, and running them again gives the same `content/`.

## Steps

| Step | Command | Output |
|---|---|---|
| 1. OCR every page (takes a few hours) | `scripts/ocr_all.sh` | `extracted/<act>/pages/page-NNN.json` |
| 2. Read the tables printed inside sections, column by column | `python3 scripts/ocr_tables.py bnss` (and `crpc`) | `extracted/<act>/tables/*.json` |
| 3. Split the pages into chapters and sections | `python3 scripts/split_sections.py bnss` (and `crpc`) | `content/<act>/`, `extracted/<act>/split-report.txt`, `flags.csv` |
| 4. Correct the OCR slips the Act's own text proves | `python3 scripts/review_words.py bnss --apply` | `extracted/<act>/corrections.csv`, `review.csv` |
| 5. Apply the decisions taken by looking at the PDF | `python3 scripts/review_sheets.py apply bnss` | `content/<act>/sections/*.json` |

Steps 3–5 take seconds. Run them in this order whenever a script or a decision changes.

## What each step checks

**OCR (`scripts/ocr_pages.py`)**
- Tesseract's best Hindi model reads each page. A second Hindi model reads it again; wherever the two differ, the word is flagged.
- BNSS: the Gazette's margin headings are read separately from the body. Numbers are read again by a digits-only reader, and a change is kept only when the readings agree.
- CrPC: numbers and clause markers ((1), (क), (iv)) are taken from the PDF's own text layer, which has them exactly even though its Hindi letters are damaged. So are the footnote markers, which tie each amendment footnote to its section, and each footnote's year, Act and section numbers.

**Splitting (`scripts/split_sections.py`)**
- A section starts at an indented "173." line. A misread number ("45." for 115, "6." for 116) is placed by the section after it. Every such repair is listed in `split-report.txt`.
- Chapters are numbered in sequence. Lettered CrPC sections (41क, 105ञ) get ids 41A, 105J in URLs.
- Clause markers are checked against their sequence ((i), (ii), (iii)…). A misread one ("(पं)" for (ii)) is repaired.
- Recurring OCR slips are fixed everywhere (`WORD_FIXES` and `clean()`), for example the visarga read as a colon ("पूर्णत:" → "पूर्णतः").

**Automatic corrections (`scripts/review_words.py`)**
A word is corrected everywhere only when the Act itself proves it:
- the second reading has the common form, and the first reading's word is rare;
- a lost final halant ("अभिवाक" → "अभिवाक्");
- small-type marks ("जिल्ला" → "जिला").

Grammatical endings ("प्रवृत्ति" / "प्रवृत्त") are never touched. What is left goes to `review.csv`.

**Review by eye (`scripts/review_sheets.py`)**
- `make` crops each doubtful line from the PDF, next to both readings, 15 to an image.
- Each one was looked at and decided (`decide`). Decisions are kept in `extracted/<act>/decisions.csv`, with the correct word as printed.

## Results (October 2026)

| | BNSS 2023 | CrPC 1973 |
|---|---|---|
| Sections / chapters | 531 / 39 | 534 / 39 (lettered sections included) |
| Words flagged by the two readings | 777 | 882 |
| Corrected automatically | 29 words (144 places) | 9 words (10 places) |
| Checked by eye against the PDF | 364 decisions (205 corrections) | 232 decisions (119 corrections) |
| Numbers put back from the PDF's text layer | — | 43 lines |
| Section numbers repaired | 11 | 6 |
| Tables rebuilt | §359 (2 tables) | §320 (2 tables) |
| Amendment footnotes | — | 190, each on the section with its marker |
| Words left for review | 0 | 0 |

Every BNSS section number cited in the mapping exists in the text. Every CrPC section in the mapping exists too. The only CrPC sections with no BNSS counterpart are the 10 the new law dropped.

## Not done yet

- **Proofreading by a person.** Every section shows "अभी सत्यापित नहीं" until someone has read it against the PDF. List it in `extracted/<act>/verified.csv` then (see README, "Marking sections as proofread"). OCR misreadings that both models made the same way, in words that are not rare, can still be there.
- **The Schedules.** The BNSS First and Second Schedules (PDF pages 222–319) and the CrPC Schedules and Appendices (pages 137–207) are read by OCR but not yet split into pages.
- **CrPC amendments after 2016.** The CrPC copy predates the Criminal Law (Amendment) Act, 2018. The sections it may have changed carry a note on the page.

## Choices about the printed text

- Typing slips in a source PDF are kept as printed. For example, the CrPC prints "दुप्रेरक" in §306 and "सुपुर्दी" in §326.
- Typesetting artifacts are corrected:
  - The CrPC PDF doubles the व of "वक्ता" ("अधिववक्ता", in its text layer too).
  - It sets षड्यंत्र and प्रथमदृष्ट्या with य़ ("षडय़ंत्र").

  These are shown in the standard spelling the BNSS uses, so the two columns compare word for word.
