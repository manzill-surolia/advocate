# How the text is made

The official Hindi PDFs have no usable text layer (see [source/README.md](../source/README.md)), so the text is rebuilt with OCR. Every step is a script, and running them again gives the same `content/`.

## Steps

| Step | Command | Output |
|---|---|---|
| 1. OCR every page (takes a few hours) | `scripts/ocr_all.sh` | `extracted/<act>/pages/page-NNN.json` |
| 2. Read the tables printed inside sections, column by column | `python3 scripts/ocr_tables.py bnss` (and `crpc`; the BNS, BSA and IEA have none) | `extracted/<act>/tables/*.json` |
| 3. Split the pages into chapters and sections | `python3 scripts/split_sections.py bnss` (and `bns`, `bsa`, `crpc`, `ipc`, `iea`, `cpc`) | `content/<act>/`, `extracted/<act>/split-report.txt`, `flags.csv` |
| 4. Correct the OCR slips the Act's own text proves | `python3 scripts/review_words.py bnss --apply` | `extracted/<act>/corrections.csv`, `review.csv` |
| 5. Apply the decisions taken by looking at the PDF | `python3 scripts/review_sheets.py apply bnss` | `content/<act>/sections/*.json` |

Steps 3–5 take seconds. Run them in this order whenever a script or a decision changes.

For an Act read from two copies of one edition (the CPC), a sixth step reads the second copy the same way and lists every word where the two readings differ: `python3 scripts/compare_copies.py cpc` → `extracted/cpc/copies-diff.tsv`. It changes nothing; each difference is decided in `extracted/cpc/copies-checked.csv` (see "The CPC" below).

The CPC's First Schedule (its Orders and rules) is split by the same step 3 (`split_orders()`), so the CPC's steps 3–5 are:

```sh
python3 scripts/split_sections.py cpc && python3 scripts/review_words.py cpc --apply && python3 scripts/review_sheets.py apply cpc \
  && python3 scripts/review_words.py cpc --apply --part rules && python3 scripts/review_sheets.py apply cpc --part rules
```

Then, reading only: `python3 scripts/compare_copies.py cpc --part rules` (the rules against the 2018 copy, verdicts in `extracted/cpc/rules-copies-checked.csv`) and `python3 scripts/check_rules.py cpc` (the rules against the edition's own rule list, `extracted/cpc/rules-check.txt`).

The First Schedule's Appendices (the forms) and the उपाबंध are split by `split_forms.py`, with their own review:

```sh
python3 scripts/split_forms.py cpc && python3 scripts/review_words.py cpc --apply --part forms && python3 scripts/review_sheets.py apply cpc --part forms
```

Then, reading only: `python3 scripts/compare_copies.py cpc --part forms` (the forms and the उपाबंध against the 2018 copy, verdicts in `extracted/cpc/forms-copies-checked.csv`).

### The Schedules

| Step | Command | Output |
|---|---|---|
| 1. OCR the form pages (part of step 1 above, `--layout form`) | `scripts/ocr_all.sh` | `extracted/<act>/pages/page-NNN.json` |
| 2. Read the First Schedule column by column (about 30 minutes per Act) | `python3 scripts/ocr_schedule.py bnss` (and `crpc`) | `extracted/<act>/schedule/page-NNN.json` |
| 3. Split the forms | `python3 scripts/split_forms.py bnss` (and `crpc`) | `content/<act>/forms/`, `schedule-2.json`, `extracted/<act>/forms-report.txt` |
| 4. Pair the forms of the two Acts | `python3 scripts/pair_forms.py` | `content/mapping/forms.csv`, `extracted/mapping/forms-report.txt` |
| 5. Put the First Schedule's rows back together | `python3 scripts/split_schedule.py bnss` (and `crpc`) | `content/<act>/schedule/`, `schedule-1.json`, `extracted/<act>/schedule-report.txt` |
| 6. Corrections and decisions, as for the sections | `review_words.py bnss --part forms --apply`, then `review_sheets.py apply bnss --part forms`; the same with `--part schedule` | `extracted/<act>/forms-*.csv`, `schedule-*.csv` |

Steps 3–6 take seconds. Step 2 needs Tesseract (see `scripts/ocr_all.sh`). Run it with `OMP_THREAD_LIMIT=1`, as `ocr_all.sh` does: when two runs go at once (one per Act), Tesseract's threads otherwise slow each other down many times over.

## What each step checks

**OCR (`scripts/ocr_pages.py`)**
- Tesseract's best Hindi model reads each page. A second Hindi model reads it again; wherever the two differ, the word is flagged.
- BNSS and BNS: the Gazette's margin headings are read separately from the body. Numbers are read again by a digits-only reader, and a change is kept only when the readings agree.
- The BNS is set wider than the BNSS: its margin headings reach 123 pt and its body runs 144–497 pt (the BNSS's 128–470). It is read with `--columns 134 508`; with the BNSS's 119 and 483, the ends of the left-margin headings ran into the body.
- The BSA's margins: headings 66–118 and 502–551 pt, body 139–481 on every page. It is read with `--columns 128 491`, the middle of each gutter. Its Schedule (PDF pages 60–61, a certificate form) is read with `--layout form`, for later.
- CrPC: numbers and clause markers ((1), (क), (iv)) are taken from the PDF's own text layer, which has them exactly even though its Hindi letters are damaged. So are the footnote markers, which tie each amendment footnote to its section, and each footnote's year, Act and section numbers.
- IPC: the same, with three differences in its PDF (`--marker-max 6.5 --erase-markers --place-digits`):
  - Its footnote markers are set at 5.8 pt and run into the next word ("¹[विस्तार" read "शूविस्तार"), so they are whited out of the page image before OCR and put back from the layer.
  - OCR loses many of its 1s outright ("धारा 7" for 117, "() जो कोई" for (1)). Every number of the layer is placed by its position on the line: it replaces the OCR's digits there, fills an empty "()", or is inserted.
  - Its layer joins a line's words with ZWJ (U+200D), so they are split there before anything is measured, footnote rows included.
- IEA: as the IPC (`--layout plain --digits-from-layer --marker-max 8 --erase-markers --place-digits`). Its layer sets markers at 7.2 pt and footnotes at 8.8 pt, like the CrPC's; a footnote's own number is 5.5 pt on most pages and 7.2 pt on five (pp. 13, 16–18, 27).
- CPC: two copies, each as the IPC and IEA.
  - **The 2019 copy** (the site's text; WIPO Lex, made from Word in 2023) is set like the IPC copy: markers 5.8 pt, footnote rows 7.2 pt, a footnote's own number 4.5 pt. It is read with `--marker-max 6.5`. Its text layer swaps letters ("सिसिल प्रक्रिया िंसिता") but has every number right.
  - **The September 2018 copy** (the second reading) is set like the IEA's and read with `--marker-max 8` into `extracted/cpc/pages-2018/`.
  - **The Appendices** (2019 copy pp. 198–297, 2018 copy pp. 205–304) are read with `--layout form` and the same marker options, into `extracted/cpc/appendix-pages/` and `appendix-pages-2018/` (`ocr_all.sh`). Three options of `ocr_pages.py`, off unless asked for:
    - `--rotate PAGE[:Y0:Y1]` turns a page printed sideways upright before reading it, whiting out what lies outside the band (the two registers, pp. 293–294); the turned reading goes to `appendix-turned/`;
    - `--keep-words PAGE…` keeps each word's box, for placing words in tables;
    - `--cells-only` (with `--force`) reads a page's ruled tables cell by cell: pdfplumber's `find_tables` gives the cells from the PDF's ruling lines, each cell is cropped and read on its own (a cell's lines kept, joined by "\n"), and on a turned page each cell is read both ways and the surer reading kept.

**Splitting (`scripts/split_sections.py`)**
- A section starts at an indented "173." line. A misread number ("45." for 115, "6." for 116) is placed by the section after it. Every such repair is listed in `split-report.txt`.
- A chapter's sub-headings are kept as its parts: the lettered ones ("क—समन", BNSS, CrPC) and the BNS's centred "… के विषय में" ("उपहति के विषय में"), each right above the section it starts.
- Chapters are numbered in sequence. Lettered CrPC sections (41क, 105ञ) get ids 41A, 105J in URLs.
- The BSA, behind its own flags in `ACTS["bsa"]` (the other Acts take the old path):
  - its Parts ("भाग 2" above "अध्याय 2") are kept as the `division` of the chapter they open (`divisions`); no page shows them yet;
  - its centred sub-headings that don't end "के विषय में" ("निकटता से संबद्ध तथ्य") are kept as parts when a section starts on the next line (`any_subheading`);
  - a compound broken at a line end keeps its hyphen ("एक-" / "दूसरे" → "एक-दूसरे", `keep_line_hyphens`): these Word-made texts never hyphenate a word at a line end;
  - a slip both readings make in this type alone is fixed for this Act only (`word_fixes`: "ग्राहय" → ग्राह्य);
  - a margin heading printed too faint for OCR is given by hand, read from a zoomed crop (`faint_titles`: §16).
- The IEA, behind its own flags in `ACTS["iea"]`:
  - `divisions`, `any_subheading` and `keep_line_hyphens` as the BSA; its Parts have titles ("भाग 2" / "सबूत के विषय"), kept with them;
  - the split stops at the repealed "अनुसूची—[…निरसित]" line after §167 (`end_at`), and the Act's date "[15 मार्च, 1872]", set at the right, is not read as §15 (`start_x_max`);
  - the footnote on the Act's title (its extent) goes to §1, not to the page's last section (`title_notes_to_first`); its marker is set in the title's size;
  - §18's bold heading holds a dash of its own, "स्वीकृति—कार्यवाही के पक्षकार या उसके अभिकर्ता द्वारा" (`title_dashes`);
  - its clauses and illustrations are often set as an indented block (108 pt) with each paragraph's first line further in (144): a line indented past its paragraph's own continuation lines after a sentence end starts a paragraph (`relative_indent`);
  - the type sets a space before "।", which OCR drops in places ("है।"): it is put back on a line whose every "।" stands apart in the text layer (`danda_space_from_layer`, 53 places);
  - footnotes: numbers up to 8 pt, and a marker must stand 4 pt above the first footnote line, or the footnote's own number counts as one (`footnote_sizes`); §34's marker 2 is in the layer at body size and is given by hand (`extra_marks`); the layer's numbers replace a footnote's citation only when it opens the footnote (`citation_first`: p. 29's footnote 7 cites an Act in its second sentence);
  - four lines OCR garbled, read by eye (`line_fixes`): §111क's start, §65ख(3)'s "चाहे यह—" (OCR merged it into the line above and lost it), and two rows of asterisks read as letters (§§37, 155);
  - `word_fixes`: "ग्राह्म" → ग्राह्य (this type's ह्य, 31 places), the sub-heading "लोक दस्तावेजें", three footnote words, and spacing left by the layer's numbers and erased markers ("स्पष्टीकरण 1 —", "[ [");
  - edition notes on §1 (the 2019 Jammu and Kashmir change) and §§53क, 146 (the Criminal Law (Amendment) Act, 2018), worded as the CrPC's.
- The CPC, behind its own flags in `ACTS["cpc"]`:
  - it has no chapters: "प्रारम्भिक" (§§1–8) is group 0, and each "भाग N" opens group N, its first line the Part's title and any line before its first section a sub-heading (`parts_as_chapters`);
  - §§68–72, printed "68—72. …निरसित ।", are one entry as the IPC's 161–165क are (`dash_ranges`);
  - §§66 and 110 were omitted later and are printed only as a row of asterisks with a footnote saying so; the row is the section, listed "[निरसित ।]" as in the 2018 copy's contents (`omitted_sections`);
  - rows of asterisks marking omitted text are taken from the text layer: OCR reads them as "न न न न न", "ने ने ने ने" or "हि नंद न न", or loses them (`asterisk_rows`, 17 rows; always written "* * * * *");
  - page 1's footnote starts above the middle of the page, where `ocr_pages.py` doesn't look (`footnote_tops`), and cites Acts in its later lines (`citation_first`, as the IEA);
  - the footnote on the Act's title goes to §1 (`title_notes_to_first`); `relative_indent`, `danda_space_from_layer` and `keep_line_hyphens` as the IEA;
  - `line_fixes`: §§68–72's number, Part 9's title (its markers set in the title's size), §111क's start ("[क 111"), and an inline "***" read "“*"; `add_lines`: §35(4)'s "को,—", a short line OCR lost;
  - `word_fixes`: the two copy slips below, "[ [", "स्पष्टीकरण 1 —", and three footnote slips ("खण्ड ()", "पु०", "यू ०पी ०");
  - notes on §§26, 35 and 35A: the business-court changes (below).
- The CPC's First Schedule, behind `ACTS["cpc"]["orders"]`, read by `split_orders()` with the sections' settings except those in `SECTIONS_ONLY`:
  - "आदेश N" (`order_heading`) opens an Order; its title is the centred line or lines below (`TITLE_OPEN`, or `order_title_lines` for Orders 14 and 27), any other centred line a sub-heading; rule numbers restart at 1, and a rule's id is `<order>-<rule>` ("21-11A");
  - Order 5's heading is printed "अध्याय 5" (`line_fixes`); Order 15 is printed only as a row of asterisks with its footnote (`omitted_orders`), its title taken from the rule list (`order_titles`);
  - five rules omitted later are printed only as a row of asterisks (Order 5 r.19क, Order 6 r.5, Order 41 rr.13, 15, 18): `omitted_rules` lists them "[निरसित ।]", as the rule list lists such rules;
  - a lettered number OCR reads apart from its letter ("3 उख", "1 ।ग", "[क 11", "[उक 3") is put together (`LETTERED_START`, `LETTER_FIRST`), and so is a lettered sub-rule's label ("(उख) 3", "[(क) 1" for (3ख), (1क): `LETTERED_LABEL`); a sub-rule's digit placed again after its label ("(1) 1 जहां") is dropped (`REPEATED_DIGIT`);
  - "नियम", "उपनियम" and "आदेश" join `REFERENCE_END` for the rules only;
  - the markers of Orders 8 and 37's title footnotes are set in the title's size (`extra_marks`);
  - 25 `line_fixes` (16 of them brackets lost, found by counting "[" and "]" per line against the layer), one of them a whole line (`"^, और$"`: Order 16क r.1's lines read in the wrong order);
  - `word_fixes`: this type's ह्य, read ह्म ("ग्राह्म" → ग्राह्य), for the rules only;
  - `listed_orders`: the ordinary Orders 11 and 15's rule titles from the rule list (`listed_hi`, read by `scripts/check_rules.py`);
  - the business-court notes: `CPC_NOTES` keyed by rule ("5-1") and Order ("order-11"), and `CPC_ORDER_RULE_NOTES` for every rule of Orders 11, 13क and 15क.
- The IPC prints sections repealed together as one entry ("161 से 165क तक—…निरसित"): it becomes §161, labelled "161–165क".
- Paragraphs: a centred "दृष्टांत" and a row of asterisks are paragraphs of their own, and a line back at the margin in mid-sentence joins the indented line before it. The IPC's lists numbered in words ("पहला—", "दूसरा—") start paragraphs.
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
- A decision also corrects a section's title. A title slip found later is added the same way, with the whole phrase as the word, so it can only match the title: BNSS 530 ("इलैक्ट्रानिक" printed at the foot of the page before), 146 and 155.
- A decision that inserts a word (BNSS 530) would insert it again if `apply` ran twice on the same files. That is why steps 3–5 always run together: step 3 writes the files afresh.

**Forms (`scripts/split_forms.py`, `scripts/pair_forms.py`)**
- A form starts at its centred heading "प्ररूप सं० N". A misread number is given by the sequence, and every repair is reported.
- The layout of a line is kept with tabs: a seal at the left and a signature at the right, a centred sub-heading. "……" is a blank.
- "मैं" ("I") and "में" ("in") look alike in this type. Each "मैं" is decided by its sentence: it stays only when the sentence has a first-person verb ("हूं", "होऊंगा") and the word before can begin a clause.
- The forms are paired by the likeness of their titles, in order, and by the sections they cite. The pairs also put back the 1s that OCR loses in the BNSS forms' "(धारा 49 देखिए)" (for 491), because the CrPC numbers come exactly from that PDF's text layer.

**First Schedule (`scripts/ocr_schedule.py`, `scripts/split_schedule.py`)**
- Each of the six columns is cropped and read on its own by both models. A crop starts just below the rule under the column numbers and ends just above the rule at the foot, so the first line keeps its vowel signs and the last line its "ु".
- BNSS numbers are read again by the digits-only reader. The CrPC's come from its text layer.
- OCR reads the BNSS type's 1 as a speck ("जो ( वर्ष से", ". मास के लिए") or after the comma (",1000" for 1,000). These are put back.
- A cell ends with "।", or is one of the short entries printed without it ("यथोक्त"). A row ends when all its cells have ended.
- "संज्ञेय"/"असंज्ञेय" and "जमानतीय"/"अजमानतीय" differ only by the "अ" in front, which OCR misreads in this small type. A misread entry is decided by its shape together with its printed width, which is measured in the page image (the two words are 2–6 points apart). Both must agree, or the entry is checked by eye.
- A misread court ("काड़ माजस्ट्रट") is corrected to the court it matches clearly best.

## Results (October 2026)

| | BNSS 2023 | CrPC 1973 | BNS 2023 | IPC 1860 | BSA 2023 | IEA 1872 | CPC 1908 | CPC 1908: Orders and rules |
|---|---|---|---|---|---|---|---|---|
| Sections / chapters | 531 / 39 | 534 / 39 (lettered sections included) | 358 / 20, and 25 chapter sub-headings | 570 / 26 (§§1–511 and 63 lettered; 161–165क one entry), and 19 sub-headings | 170 / 12, 4 Parts and 10 sub-headings | 185 / 11 (§§1–167 and 18 lettered; §2 repealed), 3 Parts and 9 sub-headings | 167 / 12 groups ("प्रारम्भिक" and 11 Parts; §§1–158 and 13 lettered; 68–72 one entry), and 30 sub-headings | 700 rules (86 lettered) in 57 Orders (56 printed; Order 15 left out), and 33 sub-headings |
| Words flagged by the two readings | 770 | 874 | 573 | 810 | 255 | 234 | 234 (71 to review) | 846 (236 to review) |
| Corrected automatically | 29 words (144 places) | 9 words (10 places) | 25 words (76 places) | 7 words (31 places) | 10 words (17 places) | 1 word (1 place) | — | 11 words (20 places), each cropped; one reverted |
| Checked by eye against the PDF | 387 decisions (228 corrections) | 242 decisions (125 corrections) | 292 decisions (175 corrections), 27 of them titles | 186 decisions (105 corrections) | 184 decisions (110 corrections), 16 of them titles | 92 decisions (48 corrections), 6 of them in titles | 105 decisions (72 corrections), 5 of them in titles; and 66 differences from the second copy | 285 decisions (188 corrections); 216 differences from the second copy |
| Numbers put back from the PDF's text layer | — | 43 lines | — | 978 corrected, 41 inserted | — | 483 corrected, 17 inserted | 910 corrected, 35 inserted | from the layer, as for the sections |
| Section numbers repaired | 11 | 6 | 14 | — (the layer has them) | 12 | — (the layer has them) | — (the layer has them) | 28 lettered numbers and labels put together |
| Tables rebuilt | §359 (2 tables) | §320 (2 tables) | — | — | — | — | — | — |
| Amendment footnotes | — | 190, each on the section with its marker | — | 395, each on the section with its marker | — | 137, each on the section with its marker | 241, each on the section with its marker | 397, each on the rule (or Order) with its marker |
| Words left for review | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

**The CrPC, later fixes:** "कया" for क्या in §§173, 330 and 465, a slip both readings shared. The PDF prints क्या in all three; corrected through `decisions.csv` (October 2026).

**The BNS** (read in October 2026):
- **Every title was checked by eye.** Its margin headings have no second reading, so the two-reading check never flags them. All 358 were laid beside their crop of the PDF: 27 were wrong and are corrected through `decisions.csv`. So are the 20 chapter titles and 25 sub-headings, two of which are corrected in `clean()`.
- **A "1" is read as "4" or lost** in this type ("42." for 112, "406." for 106). A section start is placed when its number, or the next start's, is the expected one read that way.
- **Look-alike items need their own crop.** A "मिलता-जुलता" row has no position, so `review_sheets.py make` crops the first line with the word *or the suggestion*, which can be another line. Four calls made from such crops were wrong and were redone.
- **Slips both readings share** are fixed in `clean()`: "दुष्प्ररेण" for दुष्प्रेरण (100 places, 28 of them flagged).
- **Found while pairing:** in §2, "(42) “सरकार"" for (12) “सरकार”, and a straight quote for ” in clauses (20) and (32). Checked against the PDF and corrected through `decisions.csv`.
- **Found while writing the change lines** (each checked against the PDF, corrected through `decisions.csv`): 16 sections.
  - Section references with a "1" read as "4" or lost:
    - §42 "धारा 4" for 41;
    - §155 "453" for 153;
    - §199 "424, 443, 444" for 124, 143, 144;
    - §212 "340" for 310;
    - §249 "405, 37, 342" for 105, 311, 312;
    - §2(24)(ख) "उपधारा (), धारा 24" for (1), 211.
  - Other slips:
    - §§30, 182, 319: "(3", "(0", "(॥)" for (3), (1), (1);
    - §356: "अपवाद —" and "अपवाद 0" for अपवाद 1 and 10, and मैं/में swapped twice;
    - §335: ",100,000" for 1,00,000;
    - §61 "शामित्र", §186 "ह्ए", §217 "ल्ली", §283 "श्रष्ट", §294 "मर्दे" and "आकति".
  - Two checks found most of them, and should be run on any new Act:
    - every "धारा N" with N above the Act's last section;
    - every reference with a 4 in it, where the old counterpart cites a section that maps to the same number with a 1.

**The BSA** (read in October 2026):
- **Every title was checked by eye** against a crop of its margin heading, and so were the 12 chapter titles, the 4 Parts and the 10 sub-headings. 18 titles were wrong: 16 are corrected through `decisions.csv`, and 2 by the automatic corrections ("ल्रिए"). §16's heading is printed in so light a grey (about 240 of 255) that OCR sees nothing: it is read by eye. A scan of all 61 pages for such ink found no other.
- **Slips both readings share**, found by listing every BSA word that occurs in no other Act and cropping it (both readings agree on them, so no flag catches them):
  - the type prints ह्य with a visible halant, which both models drop ("ग्राहय", 21 places). `review_words.py` had even "corrected" the three right readings the wrong way, as "ग्राहय" was the commoner;
  - "कया", "भैजा", "लददाख", "सम्बबन्धों", "प्रतिलपि" and others, mostly in margin headings.
- **Numbers and labels**, by the BNS's scans:
  - a "1" lost or read as 4: "स्पष्टीकरण —" for स्पष्टीकरण 1 (§§6, 12, 24, 49, 57, 94, 123), "अपवाद 4" for अपवाद 1 (§156), and in references §108 "47" for 117, §115 "447, 448" for 147, 148, §152 "15" for 151, §168 "436" for 136;
  - clause letters: (ञ) read as (ज) after (झ) in six sections, which the marker repair lets through because ज is itself a clause letter; (ङ) as (ड) inside the text (§§60, 63); §60 "()" for (i), §12 "(गण)" for (ण);
  - ";" read as ":" at the end of ten clauses (the colons before provisos are real);
  - four closing quotes in §2.
- **Spot checks against the PDF**, word by word: §§1, 3, 6, 23, 26 (the longest), 57, 88, 93, 94, 106, 107, 122, 154, 164, 170.
- **Found while writing the change lines** (each checked against a 300 dpi crop of the Gazette page; corrected through `decisions.csv`, §58 through `line_fixes`):
  - §17's text began with a stray "." (the section number's: "17.  वे कथन");
  - §52(2) had a "।" the PDF doesn't print, after "पुस्तकों";
  - §58's clause label "(ii)" was read "ही)", which joined clause (ii) to (i);
  - §86(2) read "कि,.—" for कि,—;
  - §132's first illustration read "में चाहता" for मैं चाहता.

  A scan of all six Acts for paragraphs starting with punctuation and for doubled punctuation (",.", ",,", "। ।" …) found no other BSA case.
- **Found in the other Acts while doing this** (shown to the user, not fixed): the same ह्य slip in BNSS §§70, 369 and BNS §§234, 237; (ञ) shown as (ज) in BNSS §§2, 243, 286, 507 and BNS §§2, 303, 335; and about 36 compounds that lost their line-end hyphen in all four Acts.

**The IEA** (read in October 2026):
- **Its section list was checked:** 185 entries, every number 1–167, and the 18 lettered sections of the Act's list (22क … 114क). §111क had been lost: OCR read "³[111क." as "[क," and the layer's 111 went in after it.
- **Every title was checked by eye**, each beside a crop of its section's first lines: one was wrong (§18, cut at its first dash). So were the 11 chapter titles, the 3 Parts and the 9 sub-headings ("लोक दस्तायेजें" for दस्तावेजें).
- **Slips both readings share**, found by cropping every IEA word that occurs in no other Act: "ग्राह्म" for ग्राह्य (31 places), "कया" for क्या (§§15, 20, 32, 45), §66 "नदेदीहो" for "न दे दी हो", §114क "खाण्ड" for खण्ड, and asterisk rows read as letters (§§37, 155; §86's "[ू **86*" for "[***"). Most of the other such words are printed as read (below).
- **Footnotes were counted against the text layer, page by page:** 137 there, 137 placed, each on the section whose text has its marker (three are cited from two or three sections). This found the 7.2-pt footnote numbers, the footnote number taken as a marker, §34's body-size marker and p. 29's half-lost footnote (all under Splitting). Footnote words found in no other text were cropped: "स्थिरी करण", "चिह्ननों" and "अन्वेष्ण" were OCR slips.
- **Lines OCR dropped:** every row of the text layer was matched to an OCR line. One had none: §65ख(3)'s "चाहे यह—".
- **Scans as for the BSA:** no "धारा N" above 167 except the IPC's; clause letters run without gaps ((ञ) is right); "स्पष्टीकरण 1 —" and "अपवाद 1 —" lost their space; no "कक कक" (markers are erased before OCR); one "|" for "]" (§3).
- **Spot checks against the PDF**, word by word: §§1, 2, 14, 32 (the longest), 65ख, 66, 73, 79, 86, 89, 91, 113ख, 117, 129, 167. They found §65ख(3)'s lost line and the paragraphs inside indented blocks (§§3, 32, 43, 78, 153).
- **Found in the other Acts while doing this** (shown to the user, not fixed): IPC §197 "ग्राह्म" and §200 "अग्राह्म" (the same slip); IPC §53 and §376(2)(क) without the asterisk rows the PDF prints; IPC §§194, 195 "[ [भारत]" for [[भारत]; the space before "।" lost in 221 CrPC and 135 IPC places.

**The CPC** (stage A, the sections, October 2026):
- **Two copies of one edition.** `source/cpc/cpc-1908-hindi.pdf` is the site's text: the Legislative Department's Hindi text amended up to Act 34 of 2019 (WIPO Lex; India Code's Hindi PDF is its source link). `source/cpc/cpc-1908-hindi-2018.pdf`, the September 2018 PDF of the same edition, differs in only the 2019 change to §1(3) and in its page breaks. `Indian Laws/CPC_hindi_1.pdf` and `_2.pdf`, scans of the 1995 "भारत संहिता, जिल्द 5", lack the 1999–2016 amendments and are not used.
- **The second reading.** `scripts/compare_copies.py cpc` splits the 2018 reading the same way and lists every word where the two readings differ. The first run listed 100 differences; 66 remain, each decided in `extracted/cpc/copies-checked.csv`:
  - 1 is a real difference between the copies: §1(3)(क) ("जम्मू-कश्मीर राज्य"), omitted in 2019;
  - 65 are misreadings in the 2018 reading;
  - the rest were slips in the first reading, now corrected by decisions: lost brackets ("[स्पष्टीकरण 1]", "[ऐसे", "[ऐसी"), "]" read as "।" (§§7, 122) or "॥" (§144), "निर्णीति-ऋणी" (§§51, 59, 60), "[रिल" for [रेल (§60), "लायू" for लागू, stray "1"s after "(1क)" (§§58, 60), spacing before ";" and inside brackets.
  
  Both copies are set in the same font, so the two readings can share a slip: both lost "दौ" of §135क's "दौरान" and §35(4)'s line "को,—". The checks below catch those.
- **Two printed slips of the 2019 copy's own**, where the 2018 copy is right: the sub-heading above §33, "निर्णय और कुर्की" for "निर्णय और डिक्री", and §148क's title, "केविटर" for "केवियट" (its own text says केवियट). The site shows the 2018 reading (`word_fixes`).
- **Its section list was checked** against the 2018 copy's contents (167 entries) and every title against the contents' titles: they differ only where the contents say "[निरसित ।]" for a repealed section, and in 5 title slips (§§54, 59, 116, 117, 154), each cropped and corrected.
- **Footnotes were counted against the text layer**, page by page: 241 on 42 pages, each found and each on the section whose text has its marker.
- **Lost lines and brackets:** every text-layer row was matched to an OCR line (one, §35(4)'s "को,—", had none), and the "[" and "]" of each line counted against the layer (12 lines differed; each cropped and corrected).
- **Words found in no other Act** (437) were read through, and the 39 doubtful ones cropped. Two were OCR slips; the rest are printed so (below).
- **The scans** (clause labels, (ञ) after (झ), "धारा N" above 158, doubled marks, quotes, asterisk junk) found only §60's footnote "खण्ड ()" for (ii).
- **Paragraphs:** the two readings split every section into the same number of paragraphs except §§24 and 122, where the 2018 reading is wrong.
- **Spot checks against the PDF**, word by word: §§1, 11, 21क, 22, 33, 35, 35क, 60, 66, 68–72, 80, 83, 120, 148क, 158.
- **The business-court changes.** This edition prints the Commercial Courts Act, 2015's changes into every suit's text, though its §16 makes them only for commercial disputes of a specified value: §35 is the commercial version and §35A(2) is omitted, so the ordinary text is printed nowhere in it. §§26, 35 and 35A carry a note saying so (`CPC_NOTES`); the Orders (stage B) carry the rest.

**The CPC's First Schedule** (stage B, the Orders and rules, October 2026):
- **Read the same way** as the sections: OCR of the 2019 copy's pp. 70–198 (and of its rule list, pp. 43–69) and of the 2018 copy's pp. 77–205.
- **Against the edition's own rule list** (`scripts/check_rules.py`): every one of its 698 entries in 55 Orders is found, and every rule found is in it, except where the edition itself differs:
  - the list has the ordinary Order 11 (23 rules) and Order 15 (4), which the text replaces or leaves out;
  - it hasn't Orders 13क and 15क, nor the rules the Commercial Courts Act added to Orders 6, 7, 8 and 19;
  - Order 13 r.2 is in the list as "[निरसित ।]" but printed nowhere in the text; Order 21 rr.60–63 are in neither;
  - the list prints Order 34's heading "आदेश 35".
  
  Its title differences are mostly its own spellings ("संपूर्ण"/"सम्पूर्ण") and the list's OCR; the rules' own slips among them went through the review.
- **The second reading:** 216 differences, each decided (`rules-copies-checked.csv`): 187 slips in the 2018 reading, and 29 that are only spacing or a colon read as a visarga. Some 50 slips in the first reading were found this way and corrected: lost "[" brackets, "लायू" for लागू, "डिग्री" for डिक्री, "मद्ध" for मद्धे, sub-rule labels. Both readings garbled the same two lines of Order 16क r.1 (same font); the text layer's row order showed it.
- **Footnotes counted against the layer**, page by page, every margin number below the rule whatever its size: 397, all found, each on the rule with its marker; 17 on the Orders themselves.
- **Brackets per line** against the layer: 16 lines differed, each a lost or misread bracket, fixed with `line_fixes`.
- **Lost rows:** every layer row matched to an OCR line; the two rows of asterisks OCR lost are put back (`asterisk_rows`).
- **Words found in no other Act** (599) read through, and about 75 cropped: ten were OCR slips, the rest printed so (below).
- **The scans** (clause labels, (ञ), doubled marks, quotes, asterisk junk) found only Order 34 r.1's "स्पष्टीकरण—-".
- **Paragraphs:** the two readings split every rule into the same number of paragraphs except Order 26 r.19, where the 2018 reading is wrong.
- **Rules read against the PDF**, word by word: Order 1 r.10, 6 r.12, 7 r.11, 10 r.2, 11 r.4, 13क r.1, 15क r.1, 20 r.16, 21 r.11क, 22 r.4क, 29 r.2, 36 r.5, 37 r.3, 39 r.1, 41 r.1, 42 rr.2 and 3, 45 r.4; the two longest (Order 11 r.1, Order 21 r.1) by their paragraphs and the second reading.
- **The business-court changes**, each from its own footnote ("2016 के अधिनियम सं० 4 की धारा 16 और अनुसूची द्वारा प्रतिस्थापित/अंतःस्थापित"):
  - replaced (the ordinary text printed nowhere): Order 5 r.1, Order 8 r.1, Order 20 r.1, and Order 11 (the commercial Order, 7 rules); Order 15 left out;
  - added: Order 6 rr.3क, 15क, Order 7 r.2क, Order 8 r.3क, Order 19 rr.4–6, Orders 13क and 15क; and in part, Order 8 rr.5, 10, Order 18 rr.2, 4.
  
  Each carries a note (`CPC_NOTES`, `CPC_ORDER_RULE_NOTES`), 37 rules and 4 Orders in all. The pages of Orders 11 and 15 list the ordinary rules' titles from the rule list (`listed_hi`).

**The CPC's Appendices and the उपाबंध** (stage C, October 2026):
- **What there is:** परिशिष्ट क–ज, 212 numbered forms (क 65: वादपत्र 1–49 and लिखित कथन 1–16, with pages for its divisions (1), (2) and (4)'s general defences; ख 20; ग 12; घ 31; ङ 43; च 10; छ 14; ज 17), and the उपाबंध (the 1976 Amendment Act's §97). There is no list of the forms in either copy, so each Appendix's numbers are checked against their own sequence (`series` in `split_forms.APPENDICES`, lettered numbers listed) and against the 2018 copy.
- **Splitting** (`split_forms.py`'s `appendices` mode): a form starts at a centred "संख्यांक N" (numbers from the layer, a misread one placed by the sequence and reported); its title runs down to the provision it is made under, "(आदेश 5 के नियम 1 और 5)", "(धारा 34)", parsed into `rules` ("5-1") and `sections`. Every cited rule and section exists, except the known cases the report lists: Appendix ग's forms cite the ordinary Order 11, which this edition replaces (they link to Order 11's page, which lists its ordinary rules), and ङ 42 cites §72, inside the entry 68–72.
- **Tables** (12 in 12 forms: the decrees' costs, the application for execution, the side tables of the warrants, the registers) are built from the PDF's ruling lines, each cell read on its own; a table carried over a page is one (घ 1); the costs tables' head "वादी | प्रतिवादी" is two cells (the rule between them isn't found). A text line OCR read across a side table's rule loses the table's words (च 1, ङ 8, ङ 13).
- **The two registers** (ज 14, 15) are printed sideways: read turned, each table's columns put back in the page's order.
- **Footnotes counted against the layer**, page by page: 45 lines below the rule, every one placed (p. 198's four are Order 51's). A marker on a form's number or title is set at the heading's size (7.2 pt), larger than the text's; a "*" note ("अनपेक्षित शब्द काट दिए जाएं") is its own note, on the forms with a "*" in the text layer. Forms an Act inserted whole open their "[" before "संख्यांक": shown before the title, as a rule's is.
- **Printed asterisks** before an alternative to strike out ("*[या …]") are kept: the CPC's markers are erased before OCR, so what is read before a "[" there is the asterisk (`STARS` in `split_forms.py`; a table cell, read with its markers, keeps the old rule).
- **Review** (`--part forms`): 309 words flagged by the two readings, 4 corrected automatically (11 places), 225 decisions by eye (156 corrections) in `forms-decisions.csv`, 53 line fixes and 16 word fixes in `APPENDICES["cpc"]` (the party letters "ङच" read "डच", "अकिंचन", "अनुसूची" …).
- **The second reading:** 344 differences, each decided (`forms-copies-checked.csv`): one is real, the उपाबंध's clause (यख) prints "पहली अनुसूची" in the 2019 copy and "प्रथम अनुसूची" in the 2018 one; the others are slips in the 2018 reading or spacing. A star the 2019 reading lost (घ 4) was found this way.
- **Layout:** a paragraph carried over a page is one; a short line ending in a blank runs on to the margin line (क 3 संख्यांक 1); a party's line ("ग घ च और ज ……प्रतिवादी") ends its paragraph; the plaints' prayers (1), (2) keep their numbers, and the decrees' clauses (i), (ii) are numbered in turn, restarting after a line that opens a list ("… किए जाने पर,—"); six written statements' titles had taken in their paragraph 1.
- **Words found in no other Act** read through and the doubtful ones cropped; **the scans** (labels, quotes, doubled marks, brackets, मैं/में); the उपाबंध's two rows of asterisks put back from the layer (`asterisk_rows`).
- **Read against the PDF**, word by word: A1, क वादपत्र 1, क लिखित कथन 1 and 6, ख 1, ख 4क, ग 1, घ 2, घ 7च, ङ 6, ङ 16क, च 1, च 4, छ 1, ज 14 and the उपाबंध.

**The IPC** (read in October 2026):
- **Its section list was checked:** every number 1–511 is there (162–165 inside the 161–165क entry), lettered sections run without gaps, and the 63 lettered ones match the Code's list. That is how §489ङ was found: OCR read its "ङ." as "ड:.", and it had been joined to §489घ.
- **Its 26 chapter titles, 19 sub-headings and every title word found in no Act's text** were checked in the PDF: 8 slips fixed in `clean()` ("हृत्या" for हत्या, "व्यपह्मत" for व्यपहृत, "ख्रोत" for स्रोत …).
- **Spot checks against the PDF:** §§1, 4, 13, 75, 161, 300, 376कख, 498क, 511.
- **Slips both readings share** are fixed in `clean()`, which runs its word list again after removing stray halants ("जु्मनि" became "जुमनि" only after the first pass; this also corrected CrPC §344).
- **Footnotes counted against the text layer, page by page** (October 2026, PR #12), with every number at the margin below the rule, whatever its size: 316 footnotes. This found five whose number is set at the markers' 5.8 pt (pp. 1, 72, 73, 74), which had run into the footnote before them; `footnote_sizes` now takes them (with `rule_gap`, as the IEA). Page 72's footnote 2 had its numbers out of place (the layer joins its words): a line fix puts back "सं० 22 की धारा 4 … “खंड (i)”". Page 1's footnote 1 (the Code's extent, on its title) is on §1 (`title_notes_to_first`), and footnote 2 (on the preamble's "[भारत]") is left out (`drop_preamble_notes`); both had been listed under §4.
- **Omission marks read as letters**, found while writing the BNS change lines: in §§124, 222 and 225 the PDF's "***" came out as "कक कक" or "***ु". Corrected through `decisions.csv`.

Every BNSS section number cited in the mapping exists in the text. Every CrPC section in the mapping exists too. The only CrPC sections with no BNSS counterpart are the 10 the new law dropped.

**The Schedules**

| | BNSS 2023 | CrPC 1973 |
|---|---|---|
| Forms (Second Schedule) | 58 | 57 (1–56 and 44क) |
| Form pairs | 57 (form 1 is new) | |
| Forms' section numbers repaired from the pairs | 15 | — |
| First Schedule rows | 465, and 3 in Part II | 453, and 3 in Part II, under 22 IPC chapter headings |
| Entries decided by shape and width | 94 | 2 |
| Courts corrected | 11 | — |
| Corrected automatically (forms / First Schedule) | 7 words (9 places) / 12 words (29 places) | 1 word / 1 word |
| Checked by eye against the PDF (forms / First Schedule) | 102 decisions (48 corrections) / 114 decisions (73 corrections) | 24 decisions (18 corrections) / 95 decisions (46 corrections) |
| Amendment footnotes in the First Schedule | — | 21 |
| Words left for review | 0 | 0 |

The section numbers in the First Schedule's first column rise without a break in both Acts. Every word of the First Schedule that appears nowhere in either Act's sections was also looked at in the PDF. This catches the misreadings that both models made the same way, which the two readings cannot flag. A sample of the entries decided by width was checked against the PDF (12 of 12 right).

## Section pairing from the texts (BNS ↔ IPC)

No official BNS–IPC correspondence table is at hand (BPRD's isn't uploaded, and bprd.nic.in is blocked here), so the pairing is built from the two official Hindi texts: `python3 scripts/pair_sections.py bns ipc` (about 20 s) → `content/mapping/bns-ipc.csv`. The same script pairs the BSA with the Evidence Act (below).

- **How.** Every paragraph of either Act (a title counts as one) is matched to the most alike paragraph of the other: TF-IDF over words and word pairs, with the IDF squared so the words that name an offence outweigh the shared punishment clause, plus 0.3 × the likeness of the two whole sections to break ties. Spellings are evened out first (दण्ड/दंड), and verb endings cut, because the BNS rewrote the IPC's "करेगा" as "करता है". Two sections pair when 30% of either one's words land in the other: this finds merges (IPC 378 + 379 → BNS 303), splits and the definitions gathered into BNS 2.
- **Review.** `extracted/mapping/bns-ipc-report.tsv` flags every weak or close match, every BNS section with no IPC match and every IPC section with no BNS match. Each was settled by reading both texts, in `extracted/mapping/bns-ipc-decisions.csv` (96 decisions, each with its reason). The script applies them last, so it always reproduces the CSV. It reports "open flags: none" when nothing is left.
- **Cross-check.** The result was also compared with a list of about 480 well-known pairs written down before the comparison (from general knowledge, not a source). Every difference was read in both texts. In 34 the list was wrong or incomplete (an off-by-one after IPC 174A and 216A; 368 → 142; 401 → 313; 463 → 336; 470 → 340), and in the rest the script had missed a short section, now added by hand.
- **Result.** 543 pairs.
  - All 358 BNS sections are listed; 9 have no IPC counterpart: 48, 69, 95, 111, 112, 113, 226, 304, 358.
  - 540 of the 570 IPC entries are paired. Of the other 30:
    - 16 were repealed inside the IPC long before (13, 15, 16, 56, 58, 59, 61, 62, 138A, 161–165क, 216B, 226, 478, 480, 490, 492);
    - 14 the BNS doesn't keep: 14, 18, 50, 53A, 153AA, 264–267, 309, 310, 311, 377, 497.
- **What the script missed, and why** (all settled by hand):
  - one-clause definitions (IPC 8, 17, 22 … → BNS 2);
  - short punishment sections (323 → 115, 325 → 117, 147 → 191);
  - the coin and stamp sections, which the BNS rewrote into four sections covering coin, stamp, currency and bank notes together (IPC 230–260 → BNS 178–181);
  - the IPC's "by night" house-breaking sections, folded into BNS 331's after-sunset clauses (455, 456, 458).
- **Nobody has checked the pairing yet.** `/about/` says so.

## Section pairing from the texts (BSA ↔ IEA)

`python3 scripts/pair_sections.py bsa iea` (about 1 s) → `content/mapping/bsa-iea.csv`, the same way as the BNS and IPC; no change to the script. BPRD's "BSA to IEA" table isn't at hand.

- **Known pairs first.** Before the script ran, the well-known pairs were written down from general knowledge (not a source): `extracted/mapping/bsa-iea-known.csv`, 174 pairs, leaving out two stretches not known from memory (IEA 88–90क, 130–132).
- **The script's draft** had only 13 flags: 3 weak pairs, 3 BSA sections with no IEA match and 7 IEA sections with no BSA match. Each was settled by reading both texts, in `extracted/mapping/bsa-iea-decisions.csv` (13 decisions, each with its reason), until "open flags: none":
  - added, short sections the script missed: IEA 75 → BSA 74(2) (private documents); IEA 85क → BSA 85 (electronic agreements, reworded); IEA 127 → BSA 132(3) (interpreters and clerks);
  - removed: IEA 81क from BSA 80 (it is BSA 81, the electronic gazette), and IEA 88 (telegraphic messages) from BSA 90, which keeps only IEA 88क's electronic messages;
  - weak but right: BSA 23 ← IEA 26, BSA 59 ← IEA 64.
- **Cross-check.** Every difference from the known list was read in both texts. All were the list's: it missed that the BSA leaves out IEA 82, so IEA 83–87 move up one (BSA 82–89), and that IEA 127 is folded into BSA 132, so IEA 128–130 are BSA 133–135. The stretches the list left out are paired by sections with the same titles.
- **Samples read in both texts:** all 9 merges (BSA 2 ← IEA 3, 4; 20 ← 22, 22क; 22 ← 24, 28, 29; 23 ← 25, 26, 27; 39 ← 45, 45क; 41 ← 47, 47क; 74 ← 74, 75; 132 ← 126, 127; 146 ← 141, 142, 143) and BSA 1, 26, 57, 59, 63, 85, 90, 94, 104, 119, 124, 137, 142, 168.
- **Result.** 180 pairs; no IEA section is split.
  - All 170 BSA sections are listed; 2 have no IEA counterpart: 61 (an electronic or digital record is admissible as such) and 170 (repeal and savings).
  - 180 of the 185 IEA entries are paired. The other 5: 2 (repealed in 1938), 82 (documents admissible in England), 88 (telegraphic messages), 113 (cession of territory), 166 (jury or assessors).
- **Nobody has checked the pairing yet.** `/about/` says so.

## Change lines for the BNS

`content/mapping/changes.csv` has a line for each of the 358 BNS sections, and for each of the 30 IPC sections the BNS dropped. The lines follow the BNSS ones: what changed, in a line or two, or "कोई सारभूत बदलाव नहीं।" (179 sections).

- **How they were written.** `python3 scripts/diff_pair.py bns ipc 303` (or a range, `100-125`) prints a word diff of each BNS section against its IPC pairs. Wording the BNS changes everywhere is hidden:
  - future → present tense ("करेगा" → "करता है");
  - हर → प्रत्येक, न → नहीं;
  - small words, punctuation, (1)/(क) labels.
  
  Every number word stays visible. Every line was written from the diff and checked against both texts. Merged sections are named in the BNSS lines' words ("पुरानी धारा 378 और 379 मिलाकर एक धारा बनी"); every change in imprisonment, fine or age is given with both numbers.
- **Nobody has checked the lines yet.** The chip "बदलाव का सार अभी जांचा नहीं" shows on every card.

## Change lines for the BSA

`content/mapping/changes.csv` has a line for each of the 170 BSA sections, and for each of the 5 IEA sections the BSA dropped (2, 82, 88, 113, 166), in the same words as the BNS lines. 114 say "कोई सारभूत बदलाव नहीं।", and 25 more say so with a note (a renamed reference, "अधिवक्ता" for "बैरिस्टर, प्लीडर, अटर्नी या वकील", an obsolete British reference dropped).

- **The BSA re-translated the IEA's Hindi** (पेश → प्रस्तुत 64 times, जबकि → जब 38, आफिसर → अधिकारी 20, विल → वसीयत 10 …), so a plain word diff marks nearly every section changed: only 4 of 170 came out "WORDING-ONLY". `diff_pair.py` now hides a table of such swaps (`SWAPS`, 55 words, each checked to carry no meaning) and hyphens inside compounds, for `bsa iea` only. "डिजिटल", चिह्नक → हस्ताक्षर, अटर्नी → अधिवक्ता, Act names and every number stay visible. With it, 13 sections are WORDING-ONLY. The table is used for that pair only: `diff_pair.py bns ipc` prints the same as before, byte for byte.
- **How they were written.** `python3 scripts/diff_pair.py bsa iea 59-66`, then every section with a change, every merge and every number read in both texts. The 9 merges are named ("पुरानी धारा 24, 28 और 29 मिलाकर एक धारा बनी"). BSA 61 and 170 are "नई धारा".
- **What changed, mostly:**
  - electronic and digital records (§§2, 20, 32, 57, 58, 61, 63, 81, 85);
  - British-era references dropped (§§1, 31, 52, 68, 74, 77, 78, 80, 88);
  - IPC/CrPC references now to the BNS/BNSS.
  
  A few changes of substance:
  - §4: facts connected with a relevant fact;
  - §22: "प्रपीड़न";
  - §24: Explanation 2;
  - §35: tribunals;
  - §39: "किसी अन्य क्षेत्र";
  - §122: the tenant's estoppel after the tenancy;
  - §138: "संपुष्ट" for असंपुष्ट;
  - §165: the President's communications;
  - §168.
- **The IEA copy is from June 2018.** The lines for BSA 48 and 149 don't call the sections the 2018 amendment added (376कख, 376घक, 376घख) new, nor BSA 1 the 2019 Jammu and Kashmir change; `/about/` says so.
- **Every number** in a line was checked against the BSA section and its IEA pairs by a script; the ones it could not find were each checked by hand: merged sections' numbers, the 2018 sections, dates, cross-references.
- **Nobody has checked the lines yet.** The chip shows on every BSA and IEA card.

## Fixes in the live Acts, and a sanity check (October 2026, PR #15)

The slips reported while reading the Evidence Acts, fixed with the user's OK, each checked against a crop of its PDF:
- **ह्य:** per-Act `word_fixes`, "ग्राहय" → ग्राह्य and "बाहय" → बाह्य (BNSS, BNS), "ग्राह्म" → ग्राह्य (IPC). Every occurrence was counted first; BNSS First Schedule p. 243 by a schedule decision.
- **Line-end hyphens:** `keep_line_hyphens` for all six Acts: 38 compounds in 33 sections (समय-समय, तितर-बितर …), each also printed hyphenated mid-line elsewhere. `split_forms.py` and `split_schedule.py` don't use the option.
- **(ञ) shown as (ज):** decisions in BNSS §§2, 243, 286, 507 and BNS §§2, 303, 335.
- **Asterisk rows OCR lost** (IPC §53, §376(2)(क)): a new `add_lines` option, (page, y, x, text), puts a line OCR didn't read at all back at the text layer's position, before the split. (`line_fixes` can only change a line OCR read.)
- **The space before "।"** (CrPC 215 places, IPC 119): `danda_space_from_layer`, as for the IEA. In the CrPC, OCR also reads the digit 1 as "।" ("(।872 का ।)"), which the layer's numbers and the decisions put right later. There the option is "not_by_digits": a "।" beside a digit or after "(" or "[" is left as read. The IEA keeps its rule and reproduces byte for byte.
- **Stray punctuation:** BNSS §§147, 171, 331; IPC §§99, 370A; CrPC §196; IPC §§194–195's "[ [".

Then a **sanity check of the whole site**, by a script:
- **Text of all six Acts:** paragraphs starting with punctuation, doubled marks, broken labels, clause letters and roman numerals out of sequence, unbalanced quotes and brackets, marks glued to words, empty and repeated paragraphs, missing section numbers.
- **The mapping data:** every pair and change line names a real section; each new section has one line, and each dropped old section its own.
- **The built site:** every internal link resolves; every sitemap URL has its page, whose canonical URL equals it; every page is in the sitemap; PDF `#page=N` links are in range; every page has a title and description.

The data and the built site were clean. The text scans found:
- **Clause labels:**
  - "(को", "(खो", "(गो" for (क), (ख), (ग): BNSS §§94, 110, 158, 374, BNSS First Schedule p. 247, BNS §59. In §§158, 374 and 59 the slip had also joined the clause to the one before, so `line_fixes` put the break back.
  - Roman numerals read as letters, "(फ)", "(व)": BNSS §§2, 84, 152, 215.
  - CrPC §39 "[(४क)", "(४0" for [(vक), (ix).
- **Quotes:**
  - an opening “ read as "*" (BNSS §51; BNS §§113, 178, 335, 356) or lost (BSA §95);
  - a closing ” read as a straight quote (BNSS §§2, 298; BNS §169);
  - "है,—" read as "है,”" (BNSS §497; BNS §§28, 223, 238);
  - BNSS §183 "|" for ।; BNSS form 33 ":—-".
- **CrPC footnote markers read as quotes:** "“[" and '"[' before an amendment bracket (32 places, a CrPC `word_fixes`); §326's three "[न्यायाधीश या मजिस्ट्रेट]"; §228's "है”".
- **CrPC §330:** one printed line read twice and garbled.

Steps 3–5, the forms and the First Schedules reproduce byte for byte after all of this, and the pairings are unchanged ("open flags: none").

## The BSA's Schedule

The certificate under §63(4)(ग) (PDF pp. 60–61) is one form, `/bsa/forms/1/`, holding Part क (filled by the party) and Part ख (filled by the expert).
- **Splitting:** `split_forms.py` has a "single" option for a Schedule that is one form with no "प्ररूप सं०" heading: its centred title, "प्रमाणपत्र", starts it, and the Schedule's "[धारा 63(4)(ग) देखिए]" is its own. "end_at" stops before the Gazette's signature and the printer's lines.
- **Decisions** (`extracted/bsa/forms-decisions.csv`):
  - the checkbox rows OCR garbled ("[7]", "[ए]", "[3].") are the empty boxes the PDF prints (☐);
  - "एसएचए।" → एसएचए1, "एमडी" → एमडी5;
  - the six words the two readings differ on, confirmed.
- **On the site:** `src/lib/data.ts` names an Act's forms through `formsSchedule`, `formsHeading` and `formSerial`, from the catalogue's `forms_hi`. The BSA reads "अनुसूची — प्रमाणपत्र"; the BNSS and CrPC keep "द्वितीय अनुसूची — प्ररूप", and their pages are byte-identical.

## Fixes from the live audit, and a scan for one-off words (December 2026)

An audit of the live site (2026-12-17) reported OCR slips on pages already marked "सत्यापित". Each was checked against a crop of its PDF page and fixed through `decisions.csv` (steps 3–5 rerun):
- **BNSS** (Gazette pages): §35(1)(ख) "जा युका है" → जा चुका है (p. 171); §479's Explanation "शोगी गई" → भोगी गई and (2) "बहू मामले" → बहु मामले (p. 358); §51's ‘परीक्षा’ in the Gazette's single curly quotes, read as straight ones.
- **CrPC:** §125(1) and §347: footnote marker ¹ before "***" read as "'" (pp. 37, 103); §120: the title's dash read "-'", leaving "'ऐसे" (p. 34); §125(3)'s Explanation "न्यायसंगत ं आधार" (p. 38); §167(1) "दूढ़" → दृढ़ (p. 51).

Then a **scan for one-off words**: in the six codes, every word found at most twice on the whole site (all 40 Acts) that is one letter (an insertion, deletion, swap or change of one letter or sign) away from a word of the same Act used 8 times or more, and, more loosely, 3 times or more. About 250 hits; each plausible one cropped from its PDF page (the doubtful ones at 600–800 dpi). The PDF showed these to be OCR slips, fixed through `decisions.csv`:
- **BNSS:** §11 and §51 "अहता" → अर्हता; §65 "भैजे" and §379 "भैज" → भेजे, भेज; §136 "परंत—" → परंतु—; §151 and §506 "सदभावपूर्वक" → सद्भावपूर्वक (printed with its halant); §166 "भेंग" and §244 "न्यास-भेंग" → भंग; §176 "जिसि" → जिसे; §290 "होगे" → होने; §428 "नदे" → न दे.
- **CrPC:** §60 "छूड़ा" → छुड़ा; §174 "[जिब—" → [जब— (the marker ¹ read as ि); §220 and §223 "पृथक्ू" → पृथक्; §283's last line, read twice ("ऐसे नियम लिखा नियम के अनुसार लखा जाएगा") → ऐसे नियम के अनुसार लिखा जाएगा; §432 "नहो" → न हो.
- **BNS:** §77 "ठका" → ढका; §112 "कार्गों" → कार्गो; §116 "हास" → ह्रास; §182 "सद्श" → सदृश (as §§2 and 205 were).
- **IPC:** §372 "सद्ृश" (a halant before ृ) → सदृश.

A scan for impossible sign sequences (a halant before a vowel sign, two vowel signs) found only CrPC §§220, 223 and IPC §372, above. Every other hit is printed so (listed under "Choices about the printed text"), or is a real word (करतब, बलि, उबल, साख, खरे …). The BSA and IEA hits were all printed so.

Two **caution notes** (`note_hi`, set in `scripts/split_sections.py` as `NOTE_41D` is), the text kept as printed:
- **BNS §106** (`NOTE_BNS_106`): sub-section (2), hit and run, is not in force: the notification that brought the BNS into force on 1 July 2024 (S.O. 850(E), 23 February 2024) left it out, and none has brought it in since. Its line in `changes.csv` says so too. The BNSS First Schedule's row for 106(2) was also left out of the BNSS's commencement; the Schedule page has no place for a note yet.
- **IPC §376** (`NOTE_IPC_376`): the copy marks (2)(क)(i) as omitted and still prints (झ); the note says which is which, and that the unnumbered paragraph "[जो कोई, सोलह वर्ष से कम आयु…" at the end is the new sub-section (3).

## Not done yet

- **Proofreading by a person.** Every page shows "अभी सत्यापित नहीं" until someone has read it against the PDF. For a section, list it in `extracted/<act>/verified.csv` then (see README, "Marking sections as proofread"). OCR misreadings that both models made the same way, in words that are not rare, can still be there.
- **CrPC amendments after 2016.** The CrPC copy predates the Criminal Law (Amendment) Act, 2018. The sections it may have changed carry a note on the page.

## Choices about the printed text

- Typing slips in a source PDF are kept as printed. For example, the CrPC prints "दुप्रेरक" in §306 and "सुपुर्दी" in §326.
- The Schedules keep theirs too:
  - CrPC: "अजमातीय" (PDF page 147), "मृत्य" (pages 146, 150), "यो दोनों" (148), "लो सेवक" (143), "पांज हजार" (157).
  - BNSS: "दोनो" (6 places), "आंतकवादी", "परिणास्वरूप", and "कारगार" in form 16.
- The IPC keeps its own as printed: "असम्यक्त" (§171ग's title), "प्रतिषेघ" (§263क's title), "प्रत्यार्वतन" (§378), in §300's illustrations "गाली चलाता" (for गोली) and "प्रदीप्त आदेश" (for आवेश), and "223,," in §40's list.
- Slips of meaning in the printed Hindi, kept as printed and named in the change lines:
  - BNS §48's main sentence is printed like §47's (abetting *in* India an act *outside* India), while its title and illustration describe the reverse;
  - BNS §105's second part reads "इस आशय के साथ" where the IPC has "इस ज्ञान के साथ", and the same sentence goes on "किसी आशय के बिना";
  - the IPC PDF marks §376(2)'s omitted clause with asterisks under (क)(i) but still prints (झ), the clause the 2018 Act omitted (its footnote's "खंड (i)" is the English text's clause (i), Hindi (झ)); (क)(i) is in force (BNS §64(2)(क)(i)), and the new sub-section (3) is printed at the end without its number. The page carries a caution note (`NOTE_IPC_376`);
  - BSA §118 says cruelty "मृत्यु के तुरन्त पहले", where the IEA (§113ख) and BNS §80, the definition it cites, say "मृत्यु के कुछ पूर्व";
  - BSA §131 frees a Magistrate or police officer from saying "कब" (when) he got information about an offence, where the IEA (§125) says "कहां से" (from where);
  - the IEA PDF prints §53क's list as "376, 376ग, 376ख, 376ग": the first 376ग is 376क (its text layer has the same).
- The BNS keeps its own as printed: "रूपए" beside "रुपए", "पुरूष" (§§2, 75), "विरूद्ध" in places, "स्टांम्प" (§178), "समूदाय" (§196), "दंड़नीय" (§341), "उक्तच" (§358), "भिन्नें" (§6's title), and "मे" for में in §§179 and 342's titles.
- The BSA keeps its own as printed: "सुंसगत" (§40), "सद्भापूर्वक" without its व (§12), "स्थोरा" (§26), "उद्यापित" (§6), "के अनुसार से अन्यथा" (§3), "विबंध" beside "विबन्ध", " - " for the dash in §119's tenth illustration, the short dash of "स्पष्टीकरण–" in §§21 and 24, and Part 3's title "सबूत के विषय". Its §27 heading prints "पश्चातवर्ती"; the shared word list shows it as पश्चात्वर्ती, as in the BNSS.
- The IEA keeps its own as printed:
  - in titles: "राये" (§45), "प्रवर्तन" for पूर्वतन (§53), "सदंर्भ" (§95);
  - in the text: "सुसगत" (§16), "विरद्ध" (§29), "व्युक्ति" and "बलात्संत" (§32), "प्रवष्टियां" (§34), "दोषसिद्धअ" and "अपमालेखीय" (§43), "प्रस्नों" (§45), "असंगतहों" (§46), "प्रतिलपि" (§63), "विभिन" (§65ख), "हस्तालेख" (§69), "प्रयोज" (§82), "प्रतिनधि" (§86), "घोडा" and "भाडे" (§92), "प्रात्याख्यान" (§101), "स्वभाविकतयः" (§108), "कूरता" (§113क), "प्रत्र" and "व्यापरी" (§114), "काई" (§128), "सुझता" (§141), "कलांकात्मक" (§151), "संव्यवहारी" (§160), "ग्रह्यता" and "शक्यधीन" (§162), "सद्भापूर्वक" (§14), "परिवर्तन" for प्रवर्तन (§41), "क, ग और घ" for ख, ग और घ in §136's illustration (घ);
  - §3 prints "ऐसे कथन मौखिक साक्ष्य कहलाते हैं;" twice, at the end of clause (1) and again on its own line;
  - in footnotes: "धारा 2 तथा द्वारा" (§32), "009 के अधिनियम" (§47क), "(1908 5)", "बैककारा", "बैंककर" (§34), "अनुकलन" (§57), "गवर्जन" (§§78, 81), "अन्तस्थापित" (§79), "गजेट" (§37), "1872 के अधिनियम 18" without सं० (§108).
- The CPC keeps its own as printed (both copies), each cropped:
  - in titles: "विर्जित" (§48);
  - in the text: "पश्चत्वर्ती" (§11, beside "पश्चात्वर्ती"), "न्यायलय" (§15), "पश्चत्", "तत्पश्चत्" (§§22, 24), "गिफ्तारी", "गिफ्तार", "सस्यक्", "उसंजात" (§55), "विल्लंगम्दार", "निर्णीतऋणी" (§73), "निवर्चन" (§2), "अधिनिर्जीत" (§95), "सारत" (§99क), "न्यायायलय" (§113), "न्यायायल", "स्थीनीय" (§125), "पक्षाकार" (§135), "पनुरीक्षण", "आपस्त" (§144), "बानाए" (§157), "सहमित" (§86), "छूट-प्राप्त है ;तथा" (§60);
  - in footnotes: "पंजाव" (§§1, 60), "पूर्वर्ती" (§112), "पनः" (§86), "अधारित" (§125).
- The CPC's rules keep theirs as printed, each cropped:
  - in titles: "प्रणाणित" (O.20 r.20), "प्रत्युद्धण" (O.20 r.9), "प्रतीदावा" (O.20 r.19), "निष्दापन" (O.21 r.8), "गारिनिशी" (O.21 r.46क), "प्रतिनिधिक" (O.22 r.4क), "दस्तावेजों को स्वीकृति" (O.11 r.4), "अग्राही" (O.13 r.3), "में9" (O.27 r.8क, in both copies; OCR read "में) 9");
  - in the text: "उपंसजात" (O.1 r.12), "विशिष्टयों", "दस्तोवजें", "आपेक्ष" (O.11 r.2), "पंहुच" (O.11 r.6), "अद्याक्षरित" (O.13 r.4), "अवश्यक", "मुजूर", "विचरित" (O.13क r.4), "आवश्य" (O.13क r.5), "सागग्री", "विनिश्चिय" (O.15क r.6), "अपश्चात्" (O.15क r.1), "भद्धे" (O.16 r.4), "आसाधारण" (O.17 r.1), "दस्तावेंजों" (O.19 r.3), "परीसीमा" (O.20 r.5क), "माध्य" (O.21 r.1), "कार्यलय" (O.21 r.14), "लोगू" (O.21 r.20), "डिकी", "आज्ञानुर्वतन" (O.21 r.32), "फलस", "इट्ठी" (O.21 r.45), "प्रधिकारी" (O.21 r.48), "किय" (O.21 r.59), "स्थवार" (O.21 r.97), "वाधा" (O.21 r.98), "प्रतिक्षा" (O.22 r.3), "मुकदमें" (O.24 r.4), "उपनयिम" (O.26 r.16क), "उनसें" (O.26 r.18), "अगंशैथिल्य" (O.26 r.8), "अवस्यक" (O.32 r.3क), "जएगा" (O.32 r.4), "सहसूल" (O.33 r.11), "प्रतिपदावे" (O.33 r.17), "तुच्छा" (O.37 r.3), "यक्तियुक्त" (O.38 r.1), "खाजिर" (O.38 r.9), "यथस्थिति" (O.39 r.9), "आपन" (O.40 r.1), "स्वविकानुसार" (O.41 r.10), "करनेसे" (O.41 r.23क), "निष्पाउन" (O.41 r.5), "संक्षिप्त :" (O.41 r.1), "विनिश्यच" (O.46 r.3), "पूववर्ती" (O.47 r.4), "न्यायधीश", "सनेंगे" (O.47 r.5), "प्रसिडेन्सी" (O.51 r.1), "मसझी" (O.5 r.26), "स्वेचछा" (O.5 r.26क), "आरभिक" (O.5 r.4), "सारवान" (O.5 r.1), "होन" (O.6 r.3), "अंर्विष्ट" (O.6 r.15क), "लौआए" (O.7 r.10), "अनुपंजाति" (O.9 r.9), "नही" (O.11 r.3), "होगा ]" (O.47 r.1), "होती । ]" (O.16 r.7क);
  - in footnotes: Order 20 r.5क's footnote 3 repeats r.1's ("नियम 1 को उपनियम 1 के रूप में पुनःसंख्यांकित … प्रतिस्थापित"), and the footnote on Order 41 r.15's row of asterisks says "नियम 13 का लोप", as both copies print them.
- The CPC's forms keep theirs as printed (2019 copy), each cropped: घ 3 "आदेशिका 34" for आदेश; ङ 17's title "ओदश"; ङ 16क "मै"; ख 11 "निवित्त", "निविदत्त"; घ 7क "मूलदन", "युक्तयुक्त", "डिक्री दि जाती"; ङ 27 "नीलम"; ङ 28 "निर्णीताऋणी"; घ 10 "न्यानिर्णीत", "बारें"; घ 7ख and 7ग "मद्दे"; घ 7ख "ऐस"; क वादपत्र 34–36 "अभिकारिता"; घ 9 "निमय", "दसूरे"; घ 5क "प्रकिया"; घ 7 "अक्षेपों"; ख 13 "अपको"; ङ 10 "आपकों"; घ 17 "आपनी", "जांए", "वसीयदारों"; घ 12 "आश्य"; ङ 29 "उकत", "बेंची"; ङ 14 "कारवासित"; ज 1 "जेसी"; ङ 41 "न्यायसंगम"; ङ 12 "न्यायाल"; क वादपत्र 22 "पहुचाने"; ङ 30 "प्रतिया"; ज 9 "प्रयोजनो"; घ 15 "शाश्वत्काल"; ज 8 "चिन्हित"; च 8 "चिन्हों", "अधिकर्ताओं", "कूटरकरण", "सादृष्टया", "फादल", "आदेशक"; ङ 6 "एतदद्वारा", "स्थावार"; घ 2 "यहा", "न्यायायलय"; छ 3 "मेंवादी"; ङ 35 "लिखि"; घ 19 "ववादी"; क लिखित कथन 15 "विल्ज"; च 1 "समाधनप्रद"; ख 2 "उतर"; घ 3 "मोक"; क वादपत्र 18 "शास्तिक"; ज 6 "परीक्ष ता०"; घ 7च "बन्धकर्ता"; ख 4क's party letters "भ म य". Brackets: क (2)'s "(व्यक्ति," and the "[" of घ 3 (forms 3–11, substituted in 1929) and of ज 11 (substituted in 1976) are never closed, in the text layer either.
- Found by the sanity check, printed so and kept: CrPC §293 "उप-(निदेशक", the CrPC First Schedule's "सेशन न्यायालय । ।" (pp. 160–161), BNS §335's clause "(अ)", BNS §§304 and 308's straight quotes ("झपटमारी", "उद्दापन"), IPC §40's "223,," and §403's "स्पष्टीकरण 2—-", IEA §114's "दृष्टांत (ज)" twice (the second is (झ)).
- Found by the scan for one-off words (December 2026), each cropped, printed so and kept:
  - BNSS: "रुप" (§378), "जाएगीं" (§358), "तुंरत" (§104 and five forms), "श्रृव्य" (§154), "विशेषक" (§3), "इंकारी" (§478);
  - CrPC: "तुंरत" (§101), "एसे" (§130), "आधीन" (§8), "अभियुक्ति" (§126), "पंरतु" (§195), "तालशी" (§93), "प्रक्रियां" (§318's title), "नामित्त" (§270), "इनकारी" (§436), "घाराओं" (§40), "मानिसक" (§164), "अजामनतीय" (§437), "न्यायभंग" (§222's illustration), "समाधाप्रद" (§335), "बैठके" (§14), "आस्थित" (§475), "उग्रहण" (§§423, 450);
  - BNS: "गये" (§178), "अपराधिक" (§112), "युक्तियुक्ति" (§41), "सम्मेलित" (§189), "फैंक" (§324), "आंशका" (§38), "आंतकवादी" (§113), "व्यनित" (§181), "निरूद्ध" (§113), "घोतक" (§2), "असतित्व" (§351), "संप्रभूता" (§113), "भयोपरत्" (§330), "कब्जें" (§342's title), "यहाँ" (§§3, 46);
  - IPC: "मृत्य," (§37), "धरे" (§205), "रुपर" (§342), "सभ्भाव्य" (§§415, 436), "कपनी" (§11), "युक्तियुक्ति" (§103), "पंरतु" (§376घक), "आंशका" (§100), "सैना" (§376), "असतित्व" (§506), "वापल" (§171क);
  - BSA "इलैक्ट्रानिकी" (§63); IEA "प्रतिरीक्षा" (§165), "बेरिस्टर" (§23), "आशियत" (§§96, 152).
- The IPC's preamble isn't on the site, so its footnote (page 1's footnote 2, on "[भारत]") is left out too.
- Typesetting artifacts are corrected:
  - The CrPC PDF doubles the व of "वक्ता" ("अधिववक्ता", in its text layer too).
  - It sets षड्यंत्र and प्रथमदृष्ट्या with य़ ("षडय़ंत्र").

  These are shown in the standard spelling the BNSS uses, so the two columns compare word for word.
