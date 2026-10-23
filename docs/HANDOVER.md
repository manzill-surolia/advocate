# Handover

The live state of the work, so the next session can pick it up. Rewrite **Now**, **In progress** and **Next** at every handover, and add a line to the session log. The rules are in [CLAUDE.md](../CLAUDE.md); the project checklist is [STATUS.md](STATUS.md).

## Now (2026-10-23)

- **Live:** six Acts in Hindi, each new one paired with its old one, with change lines: BNSS ↔ CrPC, BNS ↔ IPC, BSA ↔ IEA (PRs #1–#15). And the CPC's 167 sections, an Act with no pair (PR #16, CPC stage A, merged on 2026-10-23). Rules for adding an Act: [ADDING-AN-ACT.md](ADDING-AN-ACT.md).
- **Base branch:** `claude/upbeat-tesla-rm4vy8`, at `f6e2557`: PR #16's merge.
- **Hosting:** the repo is private, on GitHub Pro, served by GitHub Pages. The user verified Search Console and submitted the sitemap. See [GOING-LIVE.md](GOING-LIVE.md).
- **Waiting for the user's word:** two slips found in the live IEA while planning the CPC, shown with a crop, not fixed (⚠️ in STATUS): §34's footnote marker shown as a digit ("प्रविष्टियां2,"), and `/iea/`'s "आधिकारिक पाठ ↗" button, which has no link.

## In progress

- **Branch:** `claude/zealous-bardeen-2i79h6`, restarted from the base at `f6e2557` for stage B. No PR yet.
- **CPC 1908, planned and approved (2026-10-23):** three stages, one draft PR each, merged by the user before the next.
  - **A. Done (PR #16).** Sections (§§1–158, 167 entries in "प्रारम्भिक" and 11 Parts), and the site's support for an Act with no pair.
  - **B. In progress.** The First Schedule: 57 Orders and about 690 rules, a page for each (`/cpc/order-N/`, `/cpc/order-N/rule-M/`). The survey of the text layer:
    - WIPO pp. 70–198 print 56 Order headings: 1–51 without 15, plus 13क, 15क, 16क, 20क, 27क, 32क. Order 5 is headed "अध्याय 5" (p. 75). Order 15 is only a "* * * * *" row with its footnote (p. 104), above "[आदेश 15क";
    - about 690 rule starts; 397 footnote numbers at 4.5 pt, and 11 margin numbers at 5.8 pt to check (the IPC's run-together trap);
    - the rule list (WIPO pp. 43–69; 2018 pp. 50–76) has about 670 entries; it prints Order 34 as "आदेश 35", lists the ordinary Order 11 (23 rules) and Order 15 (4), and not Orders 13क and 15क;
    - the 2018 copy's Orders are on pp. 77–205.
  - **C.** Appendices क–ज (about 210 forms) and the उपाबंध page.
- **The copies** (in `Indian Laws/`; the two used are also in `source/cpc/`):
  - `source/cpc/cpc-1908-hindi.pdf` (`CPC_wipo_lex.pdf`; WIPO Lex, Word 2023, 297 pp., amended up to Act 34 of 2019) is the site's text. Its PDF page is the printed page: sections pp. 1–43, rule list 43–69, Orders 70–198, Appendices 198–294, उपाबन्ध 294–297.
  - `source/cpc/cpc-1908-hindi-2018.pdf` (`सिविल प्रक्रिया संहिता, 1908.pdf`; September 2018, same edition, no 2019 change) is the second reading, compared word for word by `scripts/compare_copies.py cpc`. Its contents list (pp. 1–7) is the sections' check list. Its page is the WIPO page + 7, but the 2023 re-save moved some lines and footnotes across page breaks, so take each copy's page breaks from its own PDF.
  - `CPC_hindi_1.pdf` + `_2.pdf` are scans of "भारत संहिता, जिल्द 5" as on 1 July 1995: reference only.
  - The source link (the user's choice) is India Code's Hindi PDF, https://www.indiacode.nic.in/bitstream/123456789/2191/2/hH190805.pdf.
- **The edition's main problem:** it prints the Commercial Courts Act, 2015's changes into every suit's text, though §16 of that Act limits them to commercial disputes of a specified value. §§26, 35 and 35A carry a caution note now (`CPC_NOTES`); Order 5 r.1, Order 8 r.1, Order 11, Order 15, Order 20 r.1 and the commercial-only rules get theirs in stage B (20 places in all; the list is in the plan, and in STATUS).

## Next

1. **Stage B, the Orders and Rules,** on this branch. Done so far (WIP commits):
   - OCR of both copies: WIPO pp. 1–198 in `extracted/cpc/pages/`, the 2018 copy's pp. 1–205 in `extracted/cpc/pages-2018/`;
   - `split_sections.py cpc` also splits the Orders (`ACTS["cpc"]["orders"]`, `split_orders()`): 700 rules in 57 Orders → `content/cpc/orders.json`, `content/cpc/rules/<order>-<rule>.json`, `extracted/cpc/rules-report.txt`;
   - `scripts/check_rules.py cpc` reads the edition's rule list (WIPO pp. 43–69) into `extracted/cpc/rule-list.tsv` and compares: every rule is found; the only differences are the edition's own (Order 13 r.2 not printed; the commercial-court rules the list lacks; Orders 11 and 15). Its 140 title differences are mostly the list's own spellings and OCR; the rules' slips among them went through the review;
   - review: `--part rules` in both review scripts; 236 items decided (`extracted/cpc/rules-decisions.csv`), 11 automatic corrections (`rules-corrections.csv`, still to crop);
   - site: `data.ts` (`Order`, `Rule`, `orderPath`, `rulePath`, `rulePages`, `filterPlaceholder` …), `src/pages/[act]/order-[order]/index.astro` and `rule-[rule].astro`, the rail's Order groups, `/data/cpc.json`, `nav.ts` (`f`: "आदेश 21 नियम 58 21/58"), the home page's Order cards, stats, sitemap. The build works (about 3370 pages).
2. **Still to do in stage B, in this order:**
   - `compare_copies.py cpc --part rules` (a `COPIES` entry for the 2018 Order pages, 77–205), and decide every difference;
   - the business-court notes on the rules and Orders (`CPC_NOTES` keyed "5-1", "order-11" …), and `listed_hi` for Orders 11 and 15 from `rule-list.tsv`; Order 15's title from the list;
   - checks: footnotes against the layer (397 at 4.5 pt and 11 at 5.8 pt), lost rows, brackets per line, Order titles and sub-headings by eye, words in no Act, the scans (e.g. "46ड" for 46ङ), 20 rules against the PDF;
   - docs (STATUS, HANDOVER, TEXT-PIPELINE, ADDING-AN-ACT, CLAUDE.md), the build and dist diff, browser checks, the draft PR.
   - The CPC's steps 3–5 are now: `split_sections.py cpc && review_words.py cpc --apply && review_sheets.py apply cpc && review_words.py cpc --apply --part rules && review_sheets.py apply cpc --part rules`.
   - The CPC's sections are an existing record: the gate covers them too.
3. Then stage C, after the user merges B.
4. **Helper scripts are in the session's scratchpad** and go with it. Rebuild as needed:
   - gate: steps 3–5 for all seven Acts, then `git status --porcelain` on their content and extracted files must be empty. For the BNSS and CrPC, also run the forms steps in order (`split_forms.py`, `pair_forms.py`, then the forms corrections and decisions) and the First Schedule steps. `compare_copies.py cpc` must leave no diff too;
   - the sanity check (see ADDING-AN-ACT.md's scans, and TEXT-PIPELINE.md, "Fixes in the live Acts, and a sanity check");
   - dist diff: compare two `dist/` trees after removing `<details class="act-menu…">…</details>`. In stage B, `nav.ts` changes, so every page's script link changes too.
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
- **Quote any decision field with a comma in it.** Write `decisions.csv` rows with `csv.writer`: an unquoted comma shifted a CPC row's columns, the empty "word" matched everywhere, and the correction was inserted 173 times in §7.
- **Two copies set in the same font share OCR slips** (the CPC's lost "को,—" and "दौ"). The second reading catches slips of one model, not of the font: still match layer rows to OCR lines and count brackets per line.
- **Rows of asterisks come out as junk words** in the CPC ("न न न न न", "ने ने ने ने", "हि नंद न न") or are lost. `asterisk_rows` takes them from the text layer; `asterisk_junk()` decides which OCR line a row replaces. A section omitted later can be printed only as such a row (CPC §§66, 110: `omitted_sections`).
- **A footnote can start above the middle of the page** (CPC p. 1), where `ocr_pages.py` doesn't look for it: set `footnote_tops` for that page.
- **A copy's own misprint can hide in a heading.** The WIPO CPC prints "निर्णय और कुर्की" above §33, and "केविटर" in §148क's title; the 2018 copy is right. A word diff of the two copies finds these; decisions can't reach sub-headings, so they go in `word_fixes`.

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
| 2026-10-22/23 | https://claude.ai/code/session_01RYSShFssqBmq8EPS9pDEbs | Going live: all ⚠️ text slips fixed; sanity check of the whole site and the slips it found; BSA Schedule on the site; robots.txt AI-crawler policy, GOING-LIVE.md; CPC PDF surveyed | #15 (merged) |
| 2026-10-23 | https://claude.ai/code/session_01LCWinbH64Fp1vkL68GTyQV | CPC plan: PDF surveyed (rule list, Orders, Appendices, amendments, the Commercial Courts problem); copies compared (WIPO 2019 chosen, 2018 as second reading, 1995 scans reference); IEA §34 and `/iea/` button slips reported | — |
| 2026-10-23 | https://claude.ai/code/session_01LCWinbH64Fp1vkL68GTyQV | CPC stage A: both copies OCR'd; 167 sections split into "प्रारम्भिक" and 11 Parts, reviewed (105 decisions) and compared word for word with the 2018 copy (`compare_copies.py`, 66 differences decided); titles, footnotes, lost lines, brackets and 15 sections checked; the site's support for an Act with no pair | #16 (merged) |
| 2026-10-23 | https://claude.ai/code/session_01LCWinbH64Fp1vkL68GTyQV | CPC stage B begins: the Order pages surveyed from the text layer | — |
