# Handover

The live state of the work, so the next session can pick it up. Rewrite **Now**, **In progress** and **Next** at every handover, and add a line to the session log. The rules are in [CLAUDE.md](../CLAUDE.md); the project checklist is [STATUS.md](STATUS.md).

## Now (2026-10-22)

- **Live:** BNSS 2023, CrPC 1973, BNS 2023 and IPC 1860 in Hindi, the BNS paired with the IPC, change lines for all four, and now the BSA 2023's text (PRs #1–#10, all merged; #9 added [ADDING-AN-ACT.md](ADDING-AN-ACT.md), the rules this work follows). The Act switcher groups the Acts into "नया" and "पुराना".
- **Base branch:** `claude/upbeat-tesla-rm4vy8`.
- **Under way:** the Evidence Acts in stages, one draft PR each; the user merges each before the next starts:
  - ✅ **A.** BSA text and pages (PR #10);
  - ✅ **B.** IEA text and pages (PR #11, draft, waiting for the user's merge);
  - ⬜ **B′.** IPC §4's two stray footnotes (the user's call: footnote 1 → §1, footnote 2 dropped), its own small PR;
  - ⬜ **C.** pairing (`pair_sections.py bsa iea`);
  - ⬜ **D.** change lines (`diff_pair.py bsa iea`).
- **Waiting for the user's word** (⚠️ in STATUS, PDF crops shown): the ग्राह्य slips in BNSS/BNS and IPC §§197, 200; line-end hyphens dropped in all four Acts; (ञ) shown as (ज) in BNSS/BNS; IPC §§53 and 376(2)(क) without their asterisk rows; spacing ("[ [" in IPC §§194–195, the space before "।" in the CrPC and IPC).

## In progress

- **Branch:** `claude/sharp-franklin-vzij1t`, restarted from the base after PR #10's merge.
- **PR #11:** stage B, "IEA 1872: text and pages" (draft), waiting for the user's merge. After the merge, restart the branch from the base for stage B′.
- **Stage B, the IEA (`iea`): done.**
  - `source/iea/iea-1872-hindi.pdf`, a byte-for-byte copy of `Indian Laws/भारतीय सा᭯ य अिधिनयम, 1872.pdf` (sha256 5338edd3…).
  - OCR of all 46 pages, `--layout plain --digits-from-layer --marker-max 8 --erase-markers --place-digits` (`scripts/ocr_all.sh` has the line).
  - `scripts/split_sections.py`: `ACTS["iea"]` (185 entries, 11 chapters, 3 Parts, 9 sub-headings, no `url`: `source.url` is written only when an Act has one). Every new behaviour is behind an IEA flag (listed in TEXT-PIPELINE, "Splitting"), so the other five Acts reproduce byte for byte.
  - 92 decisions in `extracted/iea/decisions.csv` (48 corrections); `review_sheets.py make iea` → 0 items.
  - Checked: every title, chapter, Part and sub-heading by eye; the section list; 137 footnotes against the layer, page by page; every layer row against an OCR line; the scans; 15 sections word by word.
  - Site: deploy copies the PDF to `public/pdf/iea.pdf`; `/about/` bullet (no source link); `data.ts` IEA `savings_hi` from BSA §170(2).

## Next

1. **Wait for PR #11's merge.** Then restart the branch: `git fetch origin claude/upbeat-tesla-rm4vy8 && git checkout -B claude/sharp-franklin-vzij1t origin/claude/upbeat-tesla-rm4vy8 && git push --force-with-lease -u origin claude/sharp-franklin-vzij1t`.
2. **Stage B′, IPC §4's footnotes** (its own small PR): set `"title_notes_to_first": True` in `ACTS["ipc"]`, so page 1's footnote 1 (the Act's extent) goes to §1; drop footnote 2 (on the preamble's "[भारत]"; the preamble isn't on the site) with a gated rule. Only `content/ipc/sections/1.json` and `4.json` may change; the other Acts reproduce byte for byte. Crop page 1 to show the result. STATUS ⚠️ → ✅.
3. **Stage C, pairing:** first write down the well-known BSA↔IEA pairs (general knowledge, not a source; kept in the PR body); then `python3 scripts/pair_sections.py bsa iea`; settle every flag in `extracted/mapping/bsa-iea-decisions.csv` until "open flags: none".
4. **Stage D, change lines:** `python3 scripts/diff_pair.py bsa iea <range>`; append `bsa,<n>` rows for all 170 BSA sections and `iea,<n>` rows for the IEA sections with no BSA pair.
5. **Helper scripts are in the session's scratchpad** and go with it. Rebuild as needed:
   - gate: steps 3–5 for the existing Acts, then `git status --porcelain content extracted` must be empty;
   - title sheets: crop each title beside its text. If a crop shows the neighbour's heading, look at the whole page;
   - words in no other Act: tokens absent from the other Acts' text, cropped line by line;
   - footnote count: the layer's footnote numbers per page against the footnotes `plain_footnotes()` places;
   - lost lines: every text-layer row must have an OCR line within a few points;
   - dist diff: compare two `dist/` trees after removing `<details class="act-menu…">…</details>`.
   - Don't stop a server with `pkill -f "<words>"` when the same words are in your own command line: it kills the shell.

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
- **(ञ) passes the clause-marker repair as (ज)**, because ज is a clause letter too: check every (ज) that follows (झ).
- **OCR reads ";" as ":" at clause ends** in the Gazette type. A clause followed by another clause ends ";"; a colon before a proviso is real.
- **Section references in the Gazette type lose or misread "1"** (BNS "धारा 453" for 153, "424" for 124). Scan every new Act for:
  - "धारा N" with N above its last section;
  - references with a 4 that its old counterpart cites with a 1.
- **OCR can merge two lines and drop the second** (IEA §65ख(3): a 26-pt-tall line, confidence 12, lost "चाहे यह—"). With a text layer, match every layer row to an OCR line; list lines taller than one line of type.
- **Footnote numbers are not always set small.** The IEA sets them 5.5 pt on most pages, 7.2 pt (the markers' size) on five: count each page's footnotes against the layer's numbers. Run-together footnotes are the symptom.
- **Indented blocks hide paragraph breaks.** Where clauses or illustrations are set as a block indented from the margin, a new paragraph is indented from the block, not from the margin (IEA `relative_indent`).
- **Decisions don't reach chapter titles, sub-headings or footnotes.** Fix those through the Act's `word_fixes`.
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
| 2026-10-22 | https://claude.ai/code/session_01DVnrN3pFYv9zmz9PwitZy6 | `docs/ADDING-AN-ACT.md`: checklist and rules for adding the Evidence Act and later Acts | #9 (merged) |
| 2026-10-22 | https://claude.ai/code/session_01WU1e4oY5r8ZRv1vvXf4QsJ | Evidence Acts begin: plan in four stages; stage A, the BSA read, reviewed, checked and on the site; existing-record slips reported (ग्राह्य, line-end hyphens, (ञ), IPC §4 footnotes) | #10 (merged) |
| 2026-10-22 | https://claude.ai/code/session_01WU1e4oY5r8ZRv1vvXf4QsJ | Stage B, the IEA read, reviewed, checked (titles, footnotes against the layer, lost lines, 15 samples) and on the site; existing-record slips reported (IPC ग्राह्य, asterisk rows, spacing) | #11 |
