# Adding an Act: checklist and rules

Read this before any work that adds an Act, its pairing or its change lines. It was written on 2026-10-22, before the Indian Evidence Act, 1872 (id `iea`) and the Bharatiya Sakshya Adhiniyam, 2023 (id `bsa`) were added. The same rules hold for every Act added later (CPC, MV Act …): read `bsa`/`iea` as the new and old Act's ids.

These rules come from how the BNSS/CrPC and BNS/IPC were done (PRs #1–#8), so that each new Act matches them.

## 1. The project checklist

The live checklist is [STATUS.md](STATUS.md), and CLAUDE.md loads it into every session. Every plan ends with a full copy of it. As of 2026-10-22:

```text
CrPC→BNSS: ✅ text, sections (534/531), Schedules, forms, 524 pairs, 541 change lines, site; ✅ "कया" (PR #8)
           ⬜ proofreading 0/534, 0/531 · ⬜ checking the 541 lines · ⬜ newer CrPC copy (2018 amendment)
IPC→BNS:   ✅ texts (570/358), site, 543 pairs (PR #6), 388 change lines + 19 OCR fixes (PR #7)
           ⬜ checking pairing and lines · ⬜ proofreading 0/358, 0/570 · ⬜ First Schedule offence links
IEA→BSA:   ✅ PDFs: source/bsa/H2023-47.pdf (Gazette, 61 pp, no Hindi text layer);
              "Indian Laws/भारतीय सा᭯ य अिधिनयम, 1872.pdf" (46 pp, damaged text layer like CrPC/IPC)
           ⬜ A. BSA text + pages · ⬜ B. IEA text + pages · ⬜ C. pairing · ⬜ D. change lines · ⬜ proofreading
CPC 1908 (unchanged): ✅ PDF · ⬜ OCR, sections, Orders/Rules, pages
MV Act 1988: ✅ PDF · ⬜ OCR, 2019 amendments, pages · Income Tax: ⬜ no PDF, ⚠️ 2025 Act replaced 1961
Site-wide: ✅ handover, checklist in context, any-number-of-Acts catalogue (bsa/iea ids exist in
           src/lib/data.ts; IEA's savings line points to BSA §170), grouped switcher · ⬜ AI assistant backend
```

Work in stages, with one draft PR each. The user merges each before the next starts:
- **A.** New Act text and site pages.
- **B.** Old Act text and site pages.
- **C.** Pairing:
  - run `scripts/pair_sections.py bsa iea` → `content/mapping/bsa-iea.csv`;
  - hand decisions go in `extracted/mapping/bsa-iea-decisions.csv`, each with a reason;
  - finish at "open flags: none".
- **D.** Change lines:
  - use `scripts/diff_pair.py bsa iea`;
  - write a `bsa,<n>` row for every new section, and an `iea,<n>` row for every old section the new Act dropped.

## 2. Do not touch existing records

- **Never modify:**
  - `content/{bnss,crpc,bns,ipc,bsa,iea}/`;
  - `content/mapping/{bnss-crpc,bns-ipc,bsa-iea,forms}.csv`;
  - existing rows of `content/mapping/changes.csv`;
  - existing rows of any `extracted/*/decisions.csv`;
  - `extracted/mapping/{bns-ipc,bsa-iea}-decisions.csv`.
  
  Only add rows or files for the new Acts.
- **If you find an error in an existing record:** stop, and show the user the evidence (a PDF crop and the current text). Add a ⚠️ line to STATUS.md. Fix it only if the user explicitly says so, in its own commit or PR.
- **Shared scripts** (`ocr_pages.py`, `split_sections.py`, `review_*.py`, `pair_sections.py`, `diff_pair.py`): gate any change to the new Act. Steps 3–5 for every Act already on the site (`bnss`, `crpc`, `bns`, `ipc`, `bsa`, `iea`) must reproduce `content/` byte for byte (empty `git diff`), both before and after the change.
- **No layout, style or component changes** unless the user asks. On `/about/`, only add the new Acts' source, pairing and change-line bullets, in the same style as the BNS/IPC ones.

## 3. Consistency: do it the way the BNS/IPC were done

Read [TEXT-PIPELINE.md](TEXT-PIPELINE.md) first.

- **Sources:**
  - official PDFs only, nothing from private publishers;
  - copy the old Act's PDF byte for byte into `source/<id>/` (as for the IPC).
- **OCR:**
  - **A Gazette Act** (BSA): read it as the BNS/BNSS were. Check the gutters first, then use `--layout gazette --columns …`.
  - **A Legislative Department copy** (IEA): read it as the IPC/CrPC were. OCR it, place numbers from the text layer by position, and use `--erase-markers` for footnote markers.
  - **Doubtful words:** two readings, then `review_sheets.py make/decide/apply` into `extracted/<act>/decisions.csv`, using whole phrases.
- **Titles and section list:**
  - check every title by eye against a crop, because margin headings have no second reading;
  - check every number is present and lettered runs are complete (the IEA has lettered sections, such as 65A/65B, 53A, 114A);
  - handle footnotes as for the IPC.
- **Scans the BNS taught us**, to run on every new Act:
  - "धारा N" with N above the last section;
  - references with a 4 that the counterpart cites with a 1;
  - "कक कक" or "***ु" omission marks;
  - empty or broken brackets: "()", "(0", "(॥)".
- **Scans the sanity check taught us** (PR #15), to run on every new Act:
  - clause labels read as words: "(को", "(खो", "(गो" for (क), (ख), (ग). If the slip also joined the clause to the one before, fix it with `line_fixes`, so the paragraph break comes back;
  - roman numerals read as letters ("(फ)", "(व)" for (ii), (iii)): check every run of (i), (ii) … and (क), (ख) … for gaps;
  - "*" glued to a word, for an opening “; a straight " for ”; "है,”" for "है,—";
  - in a Word-made PDF, a footnote marker read as a quote: "“[" before an amendment bracket;
  - doubled marks (",,", ",.", "। ।", "—-"), a paragraph that starts with punctuation, "|" for "।";
  - a line OCR read twice (two lines a few points apart).
  
  Crop each in the PDF before fixing: some are printed so (IPC §40 "223,,", CrPC First Schedule "। ।").
- **Printed slips:**
  - keep them as printed;
  - list them in TEXT-PIPELINE.md, "Choices about the printed text";
  - name a slip of meaning in the change line.
- **Pairing:**
  - same method and report as BNS↔IPC;
  - cross-check against a list of well-known pairs written down first, documented as "general knowledge, not a source";
  - BPRD's BSA–IEA table is only a checklist, if the user uploads it (bprd.nic.in is blocked here).
- **Change lines**, our own Hindi in exactly the BNSS/BNS wording:
  - "कोई सारभूत बदलाव नहीं।" when only wording or numbering changed;
  - "…; बाकी प्रावधान वही।" after a change;
  - "पुरानी धारा X और Y मिलाकर एक धारा बनी" for a merge;
  - "नई धारा: …" for a new section;
  - for a dropped old section, why it went.
  
  Check every number (imprisonment, fine, age, days) in both texts.
- **Docs, in every PR:**
  - STATUS.md;
  - HANDOVER.md (Now / In progress / Next / gotchas / session log);
  - the TEXT-PIPELINE.md results table and notes;
  - the `/about/` bullets.

## 4. Sample and sanity checks before every PR

Report the results in the PR body.

- **The gate:** add the new Act's steps to `scripts/gate.sh`, and run it: every Act, the new one included, must reproduce `content/` and `extracted/` byte for byte. The PR's "Checks" run it again.
- **The site:** `scripts/dist_diff.py` against a build of the base, with `--allow` set to the new Act's pages (and `/about/`, the sitemap): no other page may change.
- **The MCP connector** ([MCP.md](MCP.md)): a new Act reaches it by itself, since `scripts/export_mcp.mjs` reads the catalogue in `src/lib/data.ts`. Add its counts and one or two known lookups to `mcp/test/law.test.ts`, its names to `ALIASES` in `mcp/src/law.ts` ("मोटर यान अधिनियम", "MV Act"), and run `node scripts/export_mcp.mjs && cd mcp && SITE_DIST=../dist npm test && npm run check`.
- **Determinism:** run the stage's scripts twice; the second run gives no diff.
- **Samples against the PDF** (crop and look):
  - text stages: at least 15 sections, including the first, the last, the longest, one with a table, ones with illustrations, provisos and explanations, a lettered section, and 5 at random;
  - pairing: at least 20 pairs, including every merge and split;
  - change lines: at least 25 lines re-read against both texts, including every line with a number.
- **Counts:** sections, chapters, titles and footnotes, against the PDF's own list.
- **Existing records untouched:**
  - `git diff <base> --stat -- content/bnss content/crpc content/bns content/ipc content/mapping/bnss-crpc.csv content/mapping/bns-ipc.csv content/mapping/forms.csv extracted/bnss extracted/crpc extracted/bns extracted/ipc` prints nothing;
  - `git diff <base> -- content/mapping/changes.csv | grep -c '^-[^-]'` prints 0.
- **Build:** run `npm run build` (2117 pages now, plus the new Act's pages). Build the base in a worktree and diff `dist/`. The only pages that may differ:
  - the new Act's folders;
  - the expected shared pages: the switcher, `/about/`, `/404/`, the sitemap;
  - in stages C–D, the bsa/iea section pages.
  
  Every bnss, crpc, bns and ipc page must be byte-identical.
- **Browser** (Playwright, `NODE_PATH=$(npm root -g)`):
  - pages: the Act home, 5 sections, `/about/`;
  - light and dark (set localStorage `advocate-theme`), at 1920, 1280 and 390 px;
  - the counterpart card sits in the right panel at 1920 px;
  - no console errors, no sideways scroll.
  
  Send the user 1920 px screenshots.

## 5. An Act with no pair (CPC, MV Act)

Added on 2026-10-23 with the CPC. Some Acts on the list weren't replaced in 2023, so they have no counterpart.

- **Stages:** only the text stages. There is no pairing stage, no mapping CSV and no `changes.csv` rows. A long Act is split by its own structure instead. The CPC has three stages: A sections, B Orders and Rules, C Appendices.
- **Catalogue** (`src/lib/data.ts`):
  - `era: 'unchanged'`, with no `pair`;
  - `unchanged_hi`: the card's line, written for each Act;
  - `unit_hi` if its groups aren't chapters ("भाग" for the CPC's Parts).
  
  `pairOf()` returns nothing for such an Act, and every caller allows for that.
- **What the site shows:**
  - the Act in the switcher's third group, "बदले नहीं";
  - on every page, the card "यह कानून बदला नहीं है" with `unchanged_hi`, where a paired Act shows its counterpart. There is no change line, "बदलाव का सार" chip or savings line;
  - on the Act's home page, no pairing line in the stats.
- **Groups that aren't chapters:** `parts_as_chapters` in `split_sections.py`. Each "भाग N" opens group N, and its first line is the Part's title. A heading before the first Part (the CPC's "प्रारम्भिक") opens group 0, which the site names by its title alone (`chapterName`).
- **`/about/`:** a source bullet, saying the Act has no pairing or change lines because it wasn't replaced.

## 6. Two copies of one edition

Added on 2026-10-23 with the CPC. When the user has two official PDFs of the same edition (the CPC's 2019 WIPO Lex copy and its September 2018 PDF), the second copy is a second reading of the whole text.

- **Choose one copy as the site's text:** the newer one, or the one the official source link serves. Name the other copy's role in `source/README.md`.
- **OCR both copies with the same options.** Set `--marker-max` from each copy's own layer, since the two can be set in different sizes. The second copy goes to `extracted/<act>/pages-<name>/`.
- **Compare them:** `scripts/compare_copies.py <act>`. It reads only, and settings that differ for the second copy go in its `COPIES` entry. Decide every difference in `extracted/<act>/copies-checked.csv`:
  - an OCR slip in the site's reading becomes a decision in `decisions.csv`, and the row then drops out of the list;
  - an OCR slip in the second reading gets "second OCR slip";
  - a real difference between the copies gets "copies differ", and goes into TEXT-PIPELINE.md;
  - where one copy has plainly misprinted (the CPC's "कुर्की" above §33), show the other copy's reading through `word_fixes`, and list it.
  
  The work is done when the script reports "0 not yet checked".
- **Its contents list**, if the second copy has one, is the check list for the sections and their titles.
- **It doesn't replace the other checks.** Two copies set in the same font are misread in the same places (the CPC's lost "को,—" and "दौ"). So still match layer rows to OCR lines, count brackets per line, and crop the words found in no other Act.

## 7. A schedule of rules (the CPC's Orders and Rules)

Added on 2026-10-23 with the CPC's stage B. An Act can carry a schedule that is itself a body of law: the CPC's First Schedule has 57 Orders and 700 rules, printed like sections.

- **Split it with the sections' code.** Add an `orders` block to the Act's `ACTS` entry. `split_orders()` runs `split_plain` over its pages with the sections' settings, except those in `SECTIONS_ONLY`, plus its own. "आदेश N" opens an Order, rule numbers restart in each Order, and footnotes and markers work as for sections.
  - It writes `content/<act>/orders.json` and `content/<act>/rules/<order>-<rule>.json`.
  - Its reports are `extracted/<act>/rules-*`.
- **Review it as one more part:** `review_words.py <act> --apply --part rules` and `review_sheets.py … --part rules`, in steps 3–5 after the sections. Decisions go in `extracted/<act>/rules-decisions.csv`.
- **The gate covers it too.** The Act's sections are an existing record once merged: the rules' settings must leave them byte-identical. Run the rules' review steps in the gate as well, or the gate itself leaves the rules unreviewed.
- **Use the edition's own list as the check list.** The CPC prints a list of every Order's rule titles (`scripts/check_rules.py`). Expect differences the edition makes itself (Orders replaced or left out, rules added later that the list lacks); list them as known in the script.
- **Compare the second copy too:** `compare_copies.py <act> --part rules`, with the second copy's own page numbers and fixes in its `COPIES` entry.
- **Count brackets per line against the layer.** It found 16 lines in the CPC's rules where OCR lost a "[" or read it as "(" or "ज़". The second reading caught most of the same ones, but not all.
- **Don't take spacing from the layer.** The CPC's layer sets every ";" as a word of its own, whether or not the type puts a space before it; OCR's spacing is the better reading.
- **Site:** see `Order`, `Rule`, `orderPath`, `rulePath` and `rulePages` in `src/lib/data.ts`, the pages `src/pages/[act]/order-[order]/`, the rail's Order groups in `ChapterNav.astro`, and `f` (words to find a rule by) in `/data/<act>.json` and `nav.ts`.

## 8. Forms in Appendices, pages printed sideways, tables from ruling lines (the CPC's Appendices)

Added on 2026-10-28 with the CPC's stage C. An Act's forms can be grouped in Appendices (the CPC's परिशिष्ट क–ज, 212 forms), with tables and pages set sideways, and with no list of the forms anywhere.

- **Split them with `split_forms.py`'s `appendices` mode**: an `APPENDICES["<act>"]` entry with the pages, where the first Appendix starts, the Appendices' series (each one's last number and its lettered numbers, which stand in for the missing list), Appendix क's divisions, `line_fixes` and `word_fixes`. It writes `content/<act>/forms/<id>.json`, `appendices.json` and, for text printed after them, `annex.json`.
  - Ids: the Appendix's Latin letter and the number ("B-4A"); in a divided Appendix the division too ("A3-12"), and the division's own text a page of its own ("A1").
  - A form's provision, "(आदेश 5 के नियम 1 और 5)", gives its `rules` ("5-1", "5-5") and `sections`. Check every one exists; a rule of an Order the edition prints in another version (Order 11) links to the Order's page instead, and the report lists such cases as known.
- **Review and compare it as one more part:** `review_words.py <act> --apply --part forms`, `review_sheets.py … --part forms`, `compare_copies.py <act> --part forms`. The pages folder is the Appendices' own.
- **Pages printed sideways:** read them turned upright (`ocr_pages.py --rotate PAGE[:Y0:Y1]`, the band being the part printed sideways), and put the turned table's columns back in the page's order.
- **Tables from the PDF's ruling lines:** pdfplumber's `find_tables` gives the cells; read each cell on its own (`--cells-only`), keeping its lines. Then look at every table beside the page: a rule pdfplumber misses can join two head cells, a table can run over a page, and text set beside a table can take in its words.
- **Markers in headings are set larger.** On the CPC's form numbers and titles they are 7.2 pt, not 5.8: find them there, or their footnotes go to the wrong form. A "*" note has no number: it is its own note.
- **Keep what the forms print for the user to strike out:** a "*" before an alternative is not a marker here, since the markers were erased before OCR.
- **The gate covers it:** the Act's sections and rules must stay byte-identical, and the BNSS, CrPC and BSA forms (`split_forms.py`'s other modes) too.
- **Read a sample against the PDF**, as for sections: it is what found the layout slips here (a paragraph broken at a blank or a page, a party's line run into the text, the plaints' prayers relabelled).
- **Site:** `Appendix`, `Annex`, `FormTable` and the `appendix*` helpers in `src/lib/data.ts`; the pages `src/pages/[act]/appendix-[appendix].astro` and `annex.astro`; tables in `FormText.astro`; a rule's or section's forms in `SectionMeta.astro`; the rail's Appendix groups in `ChapterNav.astro` and `/data/<act>.json`.
