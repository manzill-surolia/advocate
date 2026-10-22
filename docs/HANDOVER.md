# Handover

The live state of the work, so the next session can pick it up. Rewrite **Now**, **In progress** and **Next** at every handover, and add a line to the session log. The rules are in [CLAUDE.md](../CLAUDE.md); the project checklist is [STATUS.md](STATUS.md).

## Now (2026-10-22)

- **Live:** BNSS 2023, CrPC 1973, BNS 2023 and IPC 1860 in Hindi, the BNS paired with the IPC, and change lines for all four (PRs #1–#8, all merged). The Act switcher groups the Acts into "नया" and "पुराना".
- **Base branch:** `claude/upbeat-tesla-rm4vy8`.
- **Under way:** the Evidence Acts, the BSA 2023 (`bsa`) and the Indian Evidence Act 1872 (`iea`), in four stages, one draft PR each; the user merges each before the next starts:
  - **A.** BSA text and pages;
  - **B.** IEA text and pages;
  - **B′.** IPC §4's two stray footnotes (the user's call: footnote 1 → §1, footnote 2 dropped), its own small PR;
  - **C.** pairing (`pair_sections.py bsa iea`);
  - **D.** change lines (`diff_pair.py bsa iea`).
- **The user's rules for this work:** never modify existing records (the four Acts' `content/` and `extracted/`, the existing mapping files, existing rows of `changes.csv`); only add. A shared script changes only behind per-Act config, and steps 3–5 for bnss, crpc, bns and ipc must reproduce `content/` and `extracted/` byte for byte before and after. No layout changes. An error found in an existing record: stop, show the evidence, ⚠️ in STATUS, fix only when told.

## In progress

- **Branch:** `claude/sharp-franklin-vzij1t`, restarted from the base after PR #8's merge. No PR yet for stage A.
- **Stage A, the BSA (`bsa`), done so far (all committed):**
  - OCR of all 61 pages: `extracted/bsa/pages/` (pages 1–59 `--layout gazette --columns 128 491`; 60–61, the Schedule, `--layout form`, read but not used). `scripts/ocr_all.sh` has both lines.
  - `scripts/split_sections.py`: `ACTS["bsa"]` (170 sections, 12 chapters, `page_offset` 474, `start_x` 150) with per-Act flags, so the other Acts take the old path:
    - `divisions`: "भाग N" kept as `"division"` on the chapter it opens (4 Parts: 1 ch. 1; 2 ch. 2; 3 "सबूत के विषय", as printed, ch. 3–6; 4 "साक्ष्य का प्रस्तुत किया जाना और उसका प्रभाव", ch. 7–12);
    - `any_subheading`: centred sub-headings not ending "के विषय में" (10, all checked against the PDF);
    - `faint_titles`: §16's margin heading is printed in grey ink (~240/255) that OCR can't see; read by eye. A scan of all 61 pages found no other faint ink;
    - `word_fixes` (applied by `clean()` only for that Act): "ग्राहय" → ग्राह्य (the type prints ह्य with a visible halant, which both OCR models drop);
    - `keep_line_hyphens`: a compound broken at a line end keeps its hyphen ("एक-दूसरे").
  - `scripts/review_sheets.py`: `PDFS`/`RIGHT` for `bsa`.
  - Review: 117 doubtful words decided by eye (`extracted/bsa/decisions.csv`), then 24 more rows for slips both readings share, found by listing the BSA words that occur in no other Act and cropping each (`कया`, `भैजा`, `लददाख`, `(गण)` for (ण), margin-heading slips …). `review_sheets.py make bsa` → 0 items.
  - All 170 titles checked by eye against crops (3 fixed by decisions: §§37, 112, 160; others via the review). Chapter titles, Part lines and the 10 sub-headings checked.
  - Steps 3–5 for bnss, crpc, bns and ipc reproduce `content/` and `extracted/` exactly (checked after every script change).
  - Site: `OFFICIAL_SOURCES.bsa` (`src/lib/site.mjs`), the deploy workflow copies the BSA PDF, `/about/` bullet. Not built or browser-checked yet.
- **Found in existing records, reported to the user with PDF crops, ⚠️ in STATUS, not fixed (waiting for the user's word):**
  - BNSS §§70, 369 and BNS §§234, 237: "ग्राहय/बाहय/अग्राहय" where the Gazette prints ग्राह्य/बाह्य/अग्राह्य.
  - Line-end hyphens dropped in compounds, about 36 places: BNSS 16 (§63 "समयसमय", §§148–149 "तितरबितर" …), BNS 10 (§3 "छोटीछोटी", §330 "गृहअतिचार" …), CrPC 8 (§22 "समयसमय" …), IPC 2 (§37 "संरक्षणभार", §445 "गृहभेदन"). The BSA's flag `keep_line_hyphens` is the fix, if the user wants it turned on for them.
  - IPC §4's footnotes 1 and 2 (the user's call: stage B′).
- **Printed slips in the BSA, kept as printed** (to list in TEXT-PIPELINE "Choices about the printed text"): "सुंसगत" (§40), "सद्भापूर्वक" (§12, no व), "स्थोरा" (§26), "उद्यापित" (§6), Part 3's title "सबूत के विषय" (no में), "विबंध"/"विबन्ध" both. Shown in the standard spelling by the shared `WORD_FIXES`: "पश्चातवर्ती" (§27's heading) → पश्चात्वर्ती.

## Next

1. **Stage A, what is left:**
   - Scans: "धारा N" with N > 170; every section reference with a 4 (crop each and look); "()", "(0", "(॥)", "(3"; "(ड)" inside text (should be (ङ)); "स्पष्टीकरण -" / "अपवाद —" with a lost 1; " - " for "—"; ",100,000"-style numbers.
   - Samples against the PDF, ≥ 15 sections (1, 170, the longest, illustrations, provisos, explanations, 5 at random); counts (170 sections, 12 chapters, 4 Parts, 10 sub-headings).
   - Docs: TEXT-PIPELINE (steps table, results column "BSA 2023": 255 flagged, 10 auto-corrected words (17 places), 141 decisions, 68 words corrected; notes above), `source/README.md` BSA row, STATUS, HANDOVER.
   - `npm run build`; diff `dist/` against the base's build with the Act switcher block cut out (it is on every page): only `/bsa/`, `/data/bsa.json`, `/about/`, `/404/`, `sitemap.xml` may differ.
   - Browser: `/bsa/`, 5 sections, `/about/`; light/dark; 1920/1280/390; no console errors, no sideways scroll; send 1920 px screenshots.
   - Determinism: steps 3–5 for bsa twice → no diff. Then a draft PR into the base, subscribe, wait for the merge.
2. Stage B (IEA), B′ (IPC §4), C (pairing), D (change lines): see the plan in STATUS and below.
3. **Helper scripts were in this session's scratchpad (gone with it).** Rebuild as needed:
   - gate: steps 3–5 for the four Acts, then `git status --porcelain content extracted` must be empty;
   - title sheets: crop each section's margin block (`split_sections.margin_blocks` logic) beside its title, 15 per HTML sheet, screenshot with Playwright. If a crop shows the neighbour's heading, look at the whole page: two sections starting with the same words fooled the crop's line match, not the splitter;
   - words in no other Act: tokens of `content/bsa` absent from the other Acts' text, cropped line by line;
   - dist diff: compare two `dist/` trees after removing `<details class="act-menu…">…</details>`.

## Gotchas

- **Steps 3–5 run together.** A decision that inserts a word (BNSS 530) would insert it twice if `review_sheets.py apply` ran again without step 3.
- **`decisions.csv` corrects titles too.** Use a whole phrase as the word, so it can't match the section's text.
- **BNSS margin headings can start at the foot of the previous page** (530). A scan of every title found no other case.
- **Diff-based checks hide number words.** A word-diff of the two Hindi texts drops short swaps; keep number words ("छह" → "तीन") visible. This is how BNSS 242 and 417 were caught.
- **No type checker.** `astro check` isn't installed (it would need `@astrojs/check`, and waits at an install prompt); `npm run build` is the check.
- **Browser checks:** `NODE_PATH=$(npm root -g) node script.js`, with `chromium.launch()`. No install needed.
- **PDF pages:** `pdftoppm -r 110 -f N -l N -png source/bnss/H2023-46.pdf out` renders a page to look at.
- **Tesseract isn't preinstalled:** `apt-get install -y tesseract-ocr tesseract-ocr-hin`. `scripts/ocr_all.sh` fetches the best models into `build/tessdata_best/`. A Gazette page takes about 15 s.
- **`import.meta.glob` options must be written out in each call:** Vite ignores options passed as a variable or spread, and the glob silently becomes lazy.
- **Gazette margins differ by Act.** The BNS's body runs 144–497 pt and the BNSS's 128–470; check the gutters (blank columns of the page image) before reading a new Gazette Act, then pass `--columns`.
- **Margin headings have no second reading.** Check every title by eye: crop each heading beside its title (the BNS had 27 wrong of 358).
- **"मिलता-जुलता" crops can show the wrong line.** They have no position, so `review_sheets.py make` crops the first line holding the word or the suggestion. Crop the line with the exact word before deciding.
- **The BNS prints some slips:** "रूपए", "पुरूष", "विरूद्ध" and others. Zoom in (`pdftoppm -r 400`) before calling रु/रू; they are kept as printed (TEXT-PIPELINE.md).
- **The IPC's text layer joins words with ZWJ** (U+200D). Split on it before counting or measuring words (`layer_numbers()`, `footnote_top()`).
- **Words both readings get wrong aren't flagged.** For a new Act, list the title words found in no Act's text and check those in the PDF (eight IPC slips were found this way). Spot-check the long sections too: §300's "गाली"/"आदेश" are real words, and turned out to be printed so.
- **A missing section isn't reported** when the Act has no list to check against. Check the numbers: every base number present, lettered runs without gaps (§489ङ was found joined to §489घ).
- **The splitter changes all Acts.** After any change to `paragraphs()` or `clean()`, rerun steps 3–5 for all four Acts and read every changed paragraph of the live ones before committing.
- **Blocked hosts:** indiacode.nic.in, legislative.gov.in, bprd.nic.in, bprd.mha.gov.in, mha.gov.in and web.archive.org are blocked by this environment's network policy. The user uploads those files when they have them.
- **Pairing from the texts:**
  - Short sections are the weak spot: one-clause definitions and punishment clauses are mostly boilerplate. Read the "DROPPED?" rows first.
  - A section the BNS rewrote into a merged one (coins, stamps, the "by night" house-breaking sections) has no words in common, so find it by topic: grep the BNS for the key word.
  - A pair proposed from one side only (share 0.00 on the other) is usually a merge, but check it: IPC 497 → BNS 84 and 366B → 87 were wrong.
- **`pair_sections.py` isn't part of steps 3–5,** but its scores read the text. Rerun it after a text change; it must still print "open flags: none".
- **Change lines:**
  - Keep the BNSS lines' wording for every Act. Use:
    - "कोई सारभूत बदलाव नहीं।" when only wording or numbering changed;
    - "…; बाकी प्रावधान वही।" after a change;
    - "पुरानी धारा X और Y मिलाकर एक धारा बनी" for a merge;
    - "नई धारा: …" for a new section;
    - for a dropped old section, why it went.
  - Never edit existing rows: add new ones. Check that `git diff <base> -- content/mapping/changes.csv` has no "-" lines.
  - A word diff finds what changed, but read the numbers in both texts before writing them: merged sections can line up one section's punishment against another's.
  - Name a printed slip of meaning in the line rather than "correcting" it.
- **`review_words.py` can correct the wrong way** when OCR's slip is more common than the right reading: the BSA's "ग्राहय" (17) "corrected" the 3 right ग्राह्य. Check `corrections.csv` against the PDF for every new Act.
- **Some margin headings are printed in faint grey** (BSA §16): OCR returns nothing. Scan for ink lighter than ~225 with no dark pixels near it.
- **Look-alike review rows carry no position**: their crop can show another line (BSA #61, #74, #77, #79, #101). Crop the exact word's line before deciding.
- **Section references in the Gazette type lose or misread "1"** (BNS "धारा 453" for 153, "424" for 124). Scan every new Act for:
  - "धारा N" with N above its last section;
  - references with a 4 that its old counterpart cites with a 1.
- **IPC "***" omission marks can come out as "कक कक".** Search for it in any Act read with `--erase-markers`.

## Session log

| Date | Session | Work | PR |
|---|---|---|---|
| 2026-10-19/20 | earlier sessions | OCR, sections, Schedules, forms, verified badge, `/about/` | #1 |
| 2026-10-21 | https://claude.ai/code/session_01B9jp4AFpYrC9ifVN1PzvJB | Right rail, change lines, assistant placeholder, rails 1.5× | #2 (merged) |
| 2026-10-21 | https://claude.ai/code/session_01B9jp4AFpYrC9ifVN1PzvJB | Four OCR slips, `CLAUDE.md`, this handover file | #3 (merged) |
| 2026-10-21 | https://claude.ai/code/session_01CNrwNNvm3DhxTMDNkyKqUw | BNS ↔ IPC begins: Act catalogue, grouped switcher; the BNS read, reviewed and on the site; BNSS §216's title; official IPC PDF checked | #4 |
| 2026-10-21 | https://claude.ai/code/session_01CNrwNNvm3DhxTMDNkyKqUw | The IPC read (numbers placed from the text layer), reviewed and on the site; paragraph fixes in all Acts; per-Act savings line | #5 (merged) |
| 2026-10-21 | https://claude.ai/code/session_01DVnrN3pFYv9zmz9PwitZy6 | Checklist imported into CLAUDE.md; BNS ↔ IPC pairing built from the two texts (`pair_sections.py`, 96 decisions); BNS §2 slips | #6 (merged) |
| 2026-10-22 | https://claude.ai/code/session_01DVnrN3pFYv9zmz9PwitZy6 | BNS change lines (358) and lines for the 30 dropped IPC sections; `diff_pair.py`; 16 BNS and 3 IPC OCR slips | #7 (merged) |
| 2026-10-22 | https://claude.ai/code/session_01DVnrN3pFYv9zmz9PwitZy6 | CrPC "कया" → क्या in §§173, 330, 465, checked in the PDF | #8 (merged) |
| 2026-10-22 | https://claude.ai/code/session_01WU1e4oY5r8ZRv1vvXf4QsJ | Evidence Acts begin: plan in four stages; stage A (BSA): OCR, split, review, titles by eye; existing-record slips reported (ग्राह्य, line-end hyphens, IPC §4 footnotes) | — (WIP) |
