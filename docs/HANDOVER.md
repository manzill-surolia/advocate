# Handover

The live state of the work, so the next session can pick it up. Rewrite **Now**, **In progress** and **Next** at every handover, and add a line to the session log. The rules are in [CLAUDE.md](../CLAUDE.md); the project checklist is [STATUS.md](STATUS.md).

## Now (2026-10-22)

- **Live:** BNSS 2023, CrPC 1973, BNS 2023 and IPC 1860 in Hindi, the BNS paired with the IPC (PRs #1–#6, all merged). The Act switcher groups the Acts into "नया" and "पुराना".
- **Base branch:** `claude/upbeat-tesla-rm4vy8`.
- **Chosen item:** IPC 1860 → BNS 2023, in steps:
  1. ✅ Any number of Acts; the grouped switcher (PR #4).
  2. ✅ The BNS text and pages (PR #4).
  3. ✅ The IPC text and pages (PR #5).
  4. ✅ The BNS ↔ IPC pairing, built from the two texts (PR #6).
  5. 🔄 The BNS change lines (this branch, below).

## In progress

- **Branch:** `claude/cool-bell-ezrjep`, restarted from the base after PR #6's merge.
- **PR:** [#7](https://github.com/manzill-surolia/advocate/pull/7) "BNS change lines" (draft).
  - **Change lines:** `content/mapping/changes.csv` now has 358 `bns,<n>` lines (179 "कोई सारभूत बदलाव नहीं।") and 30 `ipc,<n>` lines for the IPC sections the BNS dropped, saying why.
    - Written section by section from `scripts/diff_pair.py bns ipc <range>` (new: a word diff that hides the BNS's routine rewording), every number checked in both texts.
    - On an IPC page, each BNS link carries that BNS section's line; a dropped IPC section shows its own. The user's note that `/ipc/175/` showed links without a summary was the live site before these lines; with them it shows BNS 210's line.
  - **OCR slips found on the way**, each checked in the PDF, fixed through `decisions.csv`, steps 3–5 rerun for `bns` and `ipc`:
    - BNS §§2, 30, 42, 61, 155, 182, 186, 199, 212, 217, 249, 283, 294, 319, 335, 356;
    - IPC §§124, 222, 225.
    - The pairing is unchanged ("open flags: none").
  - **Printed slips kept as printed, named in the lines:** BNS §48 (its main sentence reads like §47's), BNS §105 ("आशय" for "ज्ञान"). Also the IPC PDF's §376(2) omission marked at the wrong clause (TEXT-PIPELINE.md, "Choices about the printed text").
  - **`/about/#changes`:** says how the BNS lines were written.
  - ✅ Build: 2117 pages. Against a base build, only `/about/` and the BNS and IPC section pages differ.
  - ✅ Browser:
    - pages: `/ipc/175/`, `/bns/210/`, `/bns/303/`, `/ipc/379/`, `/ipc/377/`, `/ipc/13/`, `/bns/48/`, `/bns/105/`, `/bns/111/`, `/bnss/112/`, `/about/`;
    - light and dark (stored theme), 1280 and 390 px;
    - no errors, no sideways scroll.
  - ⬜ Merge (the user's call).

## Next

1. **CrPC "कया"** (§§173, 330, 465): check against the PDF.
2. **Evidence Act 1872 → BSA 2023:**
   - OCR both, as for the BNS and IPC;
   - then `pair_sections.py bsa iea`;
   - then the change lines with `diff_pair.py bsa iea`.
3. **Link the First Schedule's offence rows** (BNSS/CrPC) to their BNS/IPC sections, now that the pairing exists.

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
| 2026-10-22 | https://claude.ai/code/session_01DVnrN3pFYv9zmz9PwitZy6 | BNS change lines (358) and lines for the 30 dropped IPC sections; `diff_pair.py`; 16 BNS and 3 IPC OCR slips | #7 |
