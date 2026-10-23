# Handover

The live state of the work, so the next session can pick it up. Rewrite **Now**, **In progress** and **Next** at every handover, and add a line to the session log. The rules are in [CLAUDE.md](../CLAUDE.md); the project checklist is [STATUS.md](STATUS.md).

## Now (2026-10-23)

- **Live:** six Acts in Hindi, each new one paired with its old one, with change lines: BNSS ↔ CrPC, BNS ↔ IPC, BSA ↔ IEA (PRs #1–#14, all merged). The Act switcher groups them into "नया" and "पुराना". Rules for adding an Act: [ADDING-AN-ACT.md](ADDING-AN-ACT.md).
- **Base branch:** `claude/upbeat-tesla-rm4vy8`.
- **Hosting:** the repo is private, on GitHub Pro, served by GitHub Pages. The user verified Search Console and submitted the sitemap. See [GOING-LIVE.md](GOING-LIVE.md).
- **Waiting for the user's word:** nothing. Every ⚠️ text slip is fixed in PR #15. The only ⚠️ left in STATUS is Income Tax.

## In progress

- **Branch:** `claude/ecstatic-archimedes-i7lbvt`, from the base after PR #14's merge (`03b6753`).
- **PR #15:** "Going live" (draft), waiting for the user's merge:
  - the ⚠️ text slips fixed in the live Acts;
  - a sanity check of the whole site, and the OCR slips it found;
  - the BSA Schedule on the site;
  - `robots.txt`'s AI-crawler policy and GOING-LIVE.md.

## Next

1. **Wait for PR #15's merge.** Then restart the branch from the base: `git fetch origin claude/upbeat-tesla-rm4vy8 && git checkout -B <branch> origin/claude/upbeat-tesla-rm4vy8`.
2. **A new session plans CPC 1908** by [ADDING-AN-ACT.md](ADDING-AN-ACT.md). What we know of the PDF (`Indian Laws/सिविल प्रक्रिया संहिता, 1908.pdf`):
   - 304 pages, A4, the Legislative Department's Hindi text made from Word (September 2018), with amendment footnotes, from the same series as the IEA;
   - the text layer is damaged the same way (Mangal font, broken matras), so it is read as the IEA was: OCR, numbers from the layer, footnote markers erased (`--erase-markers`), `danda_space_from_layer`, `keep_line_hyphens`;
   - pp. 1–7 are the contents ("धारा का क्रम", pages i–vii); pp. 8–50 are §§1–158 (several repealed, e.g. 155, 156); the "पहली अनुसूची" (Orders and Rules) starts on p. 50; the Appendices (परिशिष्ट क–ज) follow (ख on p. 230, ज on p. 294).
   - The Orders and Rules are most of the Code, and the site has no page type for them yet ("आदेश N, नियम M"): the plan must decide how they are split and shown.
   - The CPC wasn't replaced: its card says "यह कानून बदला नहीं है", with no pairing or change lines.
3. **Helper scripts are in the session's scratchpad** and go with it. Rebuild as needed:
   - gate: steps 3–5 for all six Acts, then `git status --porcelain content extracted` must be empty. For the BNSS and CrPC, also run the forms steps in order (`split_forms.py`, `pair_forms.py`, then the forms corrections and decisions) and the First Schedule steps;
   - the sanity check (see ADDING-AN-ACT.md's scans, and TEXT-PIPELINE.md, "Fixes in the live Acts, and a sanity check");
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
- **Count footnotes with every margin number below the rule, whatever its size.** Counting with an Act's own size limit hides the numbers set larger, which are exactly the footnotes that run together (IEA: 7.2 pt on five pages; IPC: 5.8 pt on pp. 1, 72–74).
- **Indented blocks hide paragraph breaks.** Where clauses or illustrations are set as a block indented from the margin, a new paragraph is indented from the block, not from the margin (IEA `relative_indent`).
- **Decisions don't reach chapter titles, sub-headings or footnotes.** Fix those through the Act's `word_fixes`.
- **IPC "***" omission marks can come out as "कक कक".** Search for it in any Act read with `--erase-markers`.
- **The forms steps have an order:** `split_forms.py`, then `pair_forms.py` (it repairs the forms' section numbers from the pairs), then the forms corrections and decisions. Run the decisions before `pair_forms.py`, and the forms' section numbers come out wrong ("14" for 141).
- **`review_sheets.py make` needs `build/review/`,** which a fresh container lacks: `mkdir -p build/review`.
- **A decision's word must still match after a splitter change.** Turning on the danda spacing changed "[।" to "[ ।" in a CrPC line, and its decision stopped matching. After a splitter change, diff every word that changed, not just the count.
- **A re-translated Act needs a swap table for `diff_pair.py`.** The BSA's Hindi swaps hundreds of words (पेश → प्रस्तुत); count the 1–2 word replacements across all pairs, put the pure-wording ones in `SWAPS` for that pair only, and check `diff_pair.py bns ipc` prints the same before and after.
- **Scan for punctuation slips** in every new Act: paragraphs that start with punctuation (a section number's "." left behind: BSA §17, BNSS §§147, 171, 331) and doubled marks (",.", ",,", "। ।"). An amendment bracket "]" can be read as "।" (IPC §370A).
- **"मैं" can come out as "में"** in illustrations that quote a speaker (BSA §132). Search "में … हूं".
- **A clause label OCR garbles doesn't start a paragraph** (BSA §58 "ही)" for (ii)). A decision can't put the break back: use the Act's `line_fixes`, which apply before the split.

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
| 2026-10-22 | https://claude.ai/code/session_01WU1e4oY5r8ZRv1vvXf4QsJ | Stage B, the IEA read, reviewed, checked (titles, footnotes against the layer, lost lines, 15 samples) and on the site; existing-record slips reported (IPC ग्राह्य, asterisk rows, spacing) | #11 (merged) |
| 2026-10-22 | https://claude.ai/code/session_01WU1e4oY5r8ZRv1vvXf4QsJ | Stage B′: IPC §4's stray footnotes, and five run-together IPC footnotes found by counting margin numbers; crops and a trial run shown before each fix | #12 (merged) |
| 2026-10-22 | https://claude.ai/code/session_01WU1e4oY5r8ZRv1vvXf4QsJ | Stage C: BSA ↔ IEA pairing (180 pairs, 13 decisions), cross-checked against known pairs written down first | #13 (merged) |
| 2026-10-22 | https://claude.ai/code/session_01RYSShFssqBmq8EPS9pDEbs | Stage D: BSA ↔ IEA change lines (170 + 5), `diff_pair.py` swap table, five BSA OCR slips; existing-record slips reported (BNSS, IPC, CrPC punctuation) | #14 (merged) |
| 2026-10-22/23 | https://claude.ai/code/session_01RYSShFssqBmq8EPS9pDEbs | Going live: all ⚠️ text slips fixed; sanity check of the whole site and the slips it found; BSA Schedule on the site; robots.txt AI-crawler policy, GOING-LIVE.md; CPC PDF surveyed | #15 |
