# Handover

The live state of the work, so the next session can pick it up. Rewrite **Now**, **In progress** and **Next** at every handover, and add a line to the session log. The rules are in [CLAUDE.md](../CLAUDE.md); the project checklist is [STATUS.md](STATUS.md).

## Now (2026-10-21)

- **Live:** BNSS 2023, CrPC 1973 and BNS 2023 in Hindi (PRs #1–#4). The Act switcher groups the Acts into "नया" and "पुराना".
- **Base branch:** `claude/upbeat-tesla-rm4vy8`.
- **Chosen item:** IPC 1860 → BNS 2023, in steps:
  1. ✅ Any number of Acts; the grouped switcher (PR #4).
  2. ✅ The BNS text and pages (PR #4).
  3. ✅ The IPC text and pages (PR #5, below).
  4. ⬜ The BNS ↔ IPC pairing from BPRD's table, then the change lines.

## In progress

- **Branch:** `claude/eager-goodall-2mp05p`.
- **PR:** [#5](https://github.com/manzill-surolia/advocate/pull/5) "The IPC on the site" (draft).
  - **IPC:** 570 sections (161–165क repealed as one entry), 26 chapters, 19 sub-headings, 392 footnotes. All 104 doubtful words decided; the titles and the section list checked against the PDF.
  - **OCR:** `ocr_pages.py --marker-max 6.5 --erase-markers --place-digits` for the IPC; `footnote_top` counts ZWJ-joined words.
  - **Splitter fixes that reach the live Acts:**
    - "दृष्टांत" headings and asterisk rows stand alone;
    - mid-sentence paragraph splits are mended;
    - the word fixes run again after halant cleanup.
    - The changes, each checked: BNS §§2, 27, 30, 58, 59, 101, 208, 210, 212, 238, 251, 335; BNSS §§110, 334; CrPC §§218, 344, 437.
  - **Card:** each old Act has its own savings line (`savings_hi` in `src/lib/data.ts`); the IPC's gives BNS §358.
  - ✅ Build: 2117 pages (the base's 1546, plus 570 IPC sections and `/ipc/`). Every other page that differs is explained: the switcher, `/about/`, `/404/`, the sitemap, and the 17 sections above.
  - ✅ Browser: `/ipc/`, `/ipc/300/`, `/ipc/161/`, light, dark, 390 px; no errors, no sideways scroll.
  - ⬜ Merge (the user's call).

## Next

1. **Pairing.** Ask the user to upload BPRD's "COMPARISON SUMMARY BNS to IPC" (https://bprd.nic.in/uploads/pdf/COMPARISON%20SUMMARY%20BNS%20to%20IPC%20.pdf) to `source/mapping/`. Then `scripts/parse_mapping.py` for it → `content/mapping/bns-ipc.csv`; the site picks the file up by its name. Check every number in it against both texts, as for the BNSS (the IPC has 63 lettered sections).
2. **Change lines** for the BNS in `content/mapping/changes.csv`, written by comparing the two texts (CLAUDE.md's rules).
3. **CrPC "कया"** (§§173, 330, 465): still to check against the PDF.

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
- **Blocked hosts:** indiacode.nic.in, legislative.gov.in, bprd.nic.in and bprd.mha.gov.in are blocked by this environment's network policy. The user uploads those files.

## Session log

| Date | Session | Work | PR |
|---|---|---|---|
| 2026-10-19/20 | earlier sessions | OCR, sections, Schedules, forms, verified badge, `/about/` | #1 |
| 2026-10-21 | https://claude.ai/code/session_01B9jp4AFpYrC9ifVN1PzvJB | Right rail, change lines, assistant placeholder, rails 1.5× | #2 (merged) |
| 2026-10-21 | https://claude.ai/code/session_01B9jp4AFpYrC9ifVN1PzvJB | Four OCR slips, `CLAUDE.md`, this handover file | #3 (merged) |
| 2026-10-21 | https://claude.ai/code/session_01CNrwNNvm3DhxTMDNkyKqUw | BNS ↔ IPC begins: Act catalogue, grouped switcher; the BNS read, reviewed and on the site; BNSS §216's title; official IPC PDF checked | #4 |
| 2026-10-21 | https://claude.ai/code/session_01CNrwNNvm3DhxTMDNkyKqUw | The IPC read (numbers placed from the text layer), reviewed and on the site; paragraph fixes in all Acts; per-Act savings line | #5 |
