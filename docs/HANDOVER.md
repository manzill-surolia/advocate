# Handover

The live state of the work, so the next session can pick it up. Rewrite **Now**, **In progress** and **Next** at every handover, and add a line to the session log. The rules are in [CLAUDE.md](../CLAUDE.md); the project checklist is [STATUS.md](STATUS.md).

## Now (2026-10-28)

- **Live:** six Acts in Hindi, each new one paired with its old one, with change lines: BNSS ↔ CrPC, BNS ↔ IPC, BSA ↔ IEA (PRs #1–#15). And the CPC's 167 sections, an Act with no pair (PR #16, merged on 2026-10-23). Rules for adding an Act: [ADDING-AN-ACT.md](ADDING-AN-ACT.md).
- **Base branch:** `claude/upbeat-tesla-rm4vy8`, at `2048c30`: PR #17's merge.
- **Hosting:** the repo is private, on GitHub Pro, served by GitHub Pages. The user verified Search Console and submitted the sitemap. See [GOING-LIVE.md](GOING-LIVE.md).
- **CPC stage B is live** (PR #17, merged on 2026-10-23): the First Schedule's 57 Orders and 700 rules, a page for each.
- **Waiting for the user's word:** two slips found in the live IEA while planning the CPC, shown with a crop, not fixed (⚠️ in STATUS): §34's footnote marker shown as a digit ("प्रविष्टियां2,"), and `/iea/`'s "आधिकारिक पाठ ↗" button, which has no link.

## In progress

- **Branch:** `claude/zealous-bardeen-2i79h6`, restarted from the base at `2048c30` for stage C; no PR yet.
- **CPC 1908, planned and approved (2026-10-23):** three stages, one draft PR each, merged by the user before the next.
  - **A. Done (PR #16, merged).** Sections, and the site's support for an Act with no pair.
  - **B. Done (PR #17, merged).** The First Schedule: 57 Orders and 700 rules (`content/cpc/orders.json`, `content/cpc/rules/`), split by `split_orders()`, reviewed (`--part rules`), compared with the 2018 copy and with the edition's own rule list (`scripts/check_rules.py`); Order and rule pages, rail groups, filter, home cards, sitemap; business-court notes on 37 rules and 4 Orders.
  - **C. In progress (plan approved 2026-10-28).** The Appendices क–ज (about 212 forms) and the उपाबंध. Steps: C0 docs; C1 OCR of WIPO pp. 198–297 and 2018 pp. 205–304 (`--layout form`; pp. 293–294 / 300–301 printed sideways, turned upright by `ocr_pages.py --rotate`); C2 `split_forms.py cpc` (an `appendices` mode, tables from ruling lines, `annex.json`); C3 `--part forms` review and `compare_copies.py cpc --part forms`; C4 checks; C5 site (`/cpc/appendix-A/`, `/cpc/forms/<id>/`, `/cpc/annex/`); C6 docs, PR. The plan, with the survey, is in the session's plan file; its design:
    - ids: Appendices A–H (क–ज); forms `B-1`, `B-4A`, `D-7F`; in क the division too, `A3-12` (वादपत्र 12), `A4-3` (लिखित कथन 3), and `A1`, `A2` for its divisions (1) and (2);
    - `content/cpc/appendices.json`, `content/cpc/forms/<id>.json` (the `Form` shape plus `appendix`, `rules`, `tables`), `content/cpc/annex.json`;
    - survey: क pp. 198–222, ख 223–231, ग 231–235, घ 235–258, ङ 258–276, च 276–281, छ 281–287, ज 287–294; ruled tables on pp. 235, 236, 259, 260, 271, 276, 285, 288, 293, 294; about 45 footnotes, none citing Act 4 of 2016.
- **The copies** (in `Indian Laws/`; the two used are also in `source/cpc/`):
  - `source/cpc/cpc-1908-hindi.pdf` (`CPC_wipo_lex.pdf`; WIPO Lex, Word 2023, 297 pp., amended up to Act 34 of 2019) is the site's text: sections pp. 1–43, rule list 43–69, Orders 70–198, Appendices 198–294, उपाबन्ध 294–297.
  - `source/cpc/cpc-1908-hindi-2018.pdf` (September 2018, same edition, no 2019 change) is the second reading: its page is the WIPO page + 7, but take each copy's page breaks from its own PDF.
  - The source link (the user's choice) is India Code's Hindi PDF, https://www.indiacode.nic.in/bitstream/123456789/2191/2/hH190805.pdf.

## Next

1. **Done:** C1 (OCR, sideways pages, table cells read one at a time with `ocr_pages.py --cells-only`, lines kept); C2 (`split_forms.py cpc`: 215 pages, 11 tables, the उपाबंध); C3: `--part forms` review (about 190 decisions in `extracted/cpc/forms-decisions.csv`, line fixes in `split_forms.APPENDICES`), and `compare_copies.py cpc --part forms` with all 335 differences decided (`forms-copies-checked.csv`: one real, the उपाबंध's "पहली"/"प्रथम अनुसूची").
2. **Done: C4 checks.** Rare words cropped (party letters "ङच" read "डच", अकिंचन, अनुसूची and 15 single-form slips fixed); scans (labels, quotes, marks, brackets, मैं/में); all 45 footnote lines placed (heading-size markers on form numbers and titles now found; a "*" note is its own note, on the forms with a "*" in the text layer); printed "*[…]" alternatives kept (the marker rule had stripped 6); inserted forms show "[" before their title; six written statements' titles had swallowed paragraph 1; the plaints' prayers (1), (2) no longer relabelled (i); paragraphs carried over a page or set beside a side table are whole; D-1's table over two pages is one; the उपाबंध's two asterisk rows from the layer; 15 forms and the उपाबंध read against the PDF (A1, A3-1, A4-1, B-1, B-4A, C-1, D-2, D-7F, E-6, E-16A, F-1, G-1, H-14, A4-6, F-4). `compare_copies.py cpc --part forms`: 344 differences, all decided.
   - **Printed slips kept as printed** (for TEXT-PIPELINE in C6): D-3 "आदेशिका 34"; E-17 title "ओदश"; E-16A "मै"; B-11 "निवित्त"/"निविदत्त"; D-7A "मूलदन", "युक्तयुक्त", "डिक्री दि जाती"; E-27 "नीलम"; E-28 "निर्णीताऋणी"; D-10 "न्यानिर्णीत", "बारें"; D-7B/D-7C "मद्दे"; D-7B "ऐस"; A3-34–36 "अभिकारिता"; D-9 "निमय", "दसूरे"; D-5A "प्रकिया"; D-7 "अक्षेपों"; B-13 "अपको"; E-10 "आपकों"; D-17 "आपनी", "जांए", "वसीयदारों"; D-12 "आश्य"; E-29 "उकत", "बेंची"; E-14 "कारवासित"; H-1 "जेसी"; E-41 "न्यायसंगम"; E-12 "न्यायाल"; A3-22 "पहुचाने"; E-30 "प्रतिया"; H-9 "प्रयोजनो"; D-15 "शाश्वत्काल"; H-8 "चिन्हित"; F-8 "चिन्हों", "अधिकर्ताओं", "कूटरकरण", "सादृष्टया", "फादल", "आदेशक"; E-6 "एतदद्वारा", "स्थावार"; B-4A party letters "भ म य"; D-2 "यहा", "न्यायायलय"; G-3 "मेंवादी"; E-35 "लिखि"; D-19 "ववादी"; A4-15 "विल्ज"; F-1 "समाधनप्रद"; B-2 "उतर"; D-3 "मोक"; A3-18 "शास्तिक"; H-6 "परीक्ष ता०"; D-7F "बन्धकर्ता"; A2 "(व्यक्ति," never closed; D-3's and H-11's "[" never closed (the layer has no "]" either).
3. **Next: C5, the site** (plan §2): `src/lib/data.ts` (Appendix and annex types; a form's `appendix`, `rules`, `provision_hi`, `tables`; loaders for `appendices.json` and `annex.json`, glob options written out), the form page (eyebrow "पहली अनुसूची / परिशिष्ट ख", "किसके अधीन" links to rule pages, or the Order page for Order 11's ordinary rules; tables, "\n" as a line break and "\t" as a gap in a cell), `appendix-[appendix].astro`, `annex.astro`, forms listed on rule and section pages, the rail (a group per Appendix), the CPC home's Appendix cards, ActStats, sitemap, `/data/cpc.json`, `/about/`. The BNSS, CrPC and BSA form pages must come out byte-identical. Then C6 docs and the PR. The gate in the scratchpad runs the CPC's forms steps too.
4. **Helper scripts are in the session's scratchpad** and go with it. Rebuild as needed:
   - gate: steps 3–5 for all seven Acts (the CPC's with `--part rules` too), then `git status --porcelain` on their content and extracted files must be empty. For the BNSS and CrPC, also run the forms steps in order (`split_forms.py`, `pair_forms.py`, then the forms corrections and decisions) and the First Schedule steps. `compare_copies.py cpc` (and `--part rules`) must leave no diff;
   - the sanity check (see ADDING-AN-ACT.md's scans, and TEXT-PIPELINE.md);
   - dist diff: compare two `dist/` trees after removing `<details class="act-menu…">…</details>`; in stage B every page's rail-script name changed (`nav.ts`), so also compare with `/_astro/…` names masked.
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
- **The gate must run every review step it reruns the split for.** In stage B the gate reran `split_sections.py cpc` (which also writes the rules) but not the rules' review steps, so it silently left the rules unreviewed; it looked like decisions that didn't apply.
- **A decision replaces its word everywhere in the rule.** "लगेगा" → "लगेगा:" for one place in Order 21 r.1 doubled a colon and added colons where the PDF has "लगेगा ।": use a longer phrase.
- **Don't take spacing from this layer.** It sets every ";" as a word of its own, so it can't tell "है;" from "है ;".
- **Shell `basename` with `xargs`:** `xargs basename .json` passes the suffix first; a decision row was written with ".json" as its section and crashed `review_sheets.py apply`.
- **OCR reads a lettered number apart from its letter** ("3 उख" for 3ख, "[क 11" for 11क, "(उक) 3" for (3क)), the digit coming from the layer and the letter from OCR; the 3 is often read again as "उ".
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
| 2026-10-23 | https://claude.ai/code/session_01LCWinbH64Fp1vkL68GTyQV | CPC stage B: the Orders and rules OCR'd (both copies), split (700 rules, 57 Orders), reviewed (285 decisions), compared with the 2018 copy (216 differences) and the edition's rule list; footnotes, brackets, rare words, 18 rules read against the PDF; business-court notes; Order and rule pages | #17 |
| 2026-10-23 | https://claude.ai/code/session_01LCWinbH64Fp1vkL68GTyQV | PR #17 merged; branch restarted from `2048c30`; first look at Appendix क's layout; stopped at a breakpoint (the user's weekly usage near its limit) | — |
| 2026-10-28 | https://claude.ai/code/session_01LCWinbH64Fp1vkL68GTyQV | CPC stage C plan approved; C1–C4: the Appendices' 215 form pages and the उपाबंध OCR'd (both copies, sideways registers turned, table cells read one by one), split, reviewed (about 200 decisions), compared with the 2018 copy (344 differences, all decided), checked (footnotes, stars, brackets, rare words, scans, 15 forms against the PDF) | — |
