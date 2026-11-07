# Handover

The live state of the work, so the next session can pick it up. Rewrite **Now**, **In progress** and **Next** at every handover, and add a line to the session log. The rules are in [CLAUDE.md](../CLAUDE.md); the project checklist is [STATUS.md](STATUS.md).

## Now (2026-11-06)

- **Live:** seven Acts. BNSS ↔ CrPC, BNS ↔ IPC, BSA ↔ IEA, each pair with change lines (PRs #1–#15); the CPC, an Act with no pair: its sections (PR #16), its First Schedule's Orders and rules (PR #17), and its Appendices' 212 forms and the उपाबंध (PR #18). Rules for adding an Act: [ADDING-AN-ACT.md](ADDING-AN-ACT.md).
- **MCP connector, live** (PR #20, merged 2026-11-06): https://advocate-mcp.manzill-surolia.workers.dev/mcp, a Cloudflare Worker on the user's account (which also runs `compliance-api`). The first "Deploy the MCP connector" run was green (version `cdd88c4f`, startup 60 ms), and `mcp/test/smoke.mjs` passes against the live URL. See [MCP.md](MCP.md).
- **Base branch:** `claude/upbeat-tesla-rm4vy8`, at `f1aadb2`: PR #25's merge (`support@manzill.com` on `/connector/` and `/privacy/`, the submitted listing recorded). Before it, PR #24 (handover notes), PR #23 (the listing's pages and the connector's icon) and PR #22 (`actions/deploy-pages@v5`).
- **PR #25 is not on the live site yet.** Its Pages deploy, run #39, stalled in `syncing_files` until the 10-minute timeout cancelled it, on both attempts: the same stall as run #35. The live site is still PR #24's build, so the two pages still say "contact email coming soon". The connector's own deploy for #25 was green. A new commit is the fix (Gotchas): this branch's PR.
- **Hosting:** the repo is private, on GitHub Pro, served by GitHub Pages at advocate.manzill.com. See [GOING-LIVE.md](GOING-LIVE.md).
- **The Pages deploy of `ca776c5` (PR #21) failed on GitHub's side** (run #35: stuck in `syncing_files`, timed out, the re-run "cancelled"). PR #22's merge deployed a new commit, and run #36 was green, so this is over.
- **The Claude directory listing is submitted, and in review** (2026-11-06):
  - name **Indian-Bare-Acts-in-Hindi**, by Manzill.com, slug `indian-bare-acts` (https://claude.ai/directory/manage/indian-bare-acts);
  - public support contact `support@manzill.com`; authentication None;
  - Anthropic emails the primary contact if it needs anything;
  - the listing's icon shows a placeholder "I"; the user chose to leave it.
- **The connector is added in the user's claude.ai.** A call through Claude's own connector (`search` "IPC 420") returns IPC 420, then BNS 318.
- **The directory listing's pages are live** (PR #23): both deploys of `43df36f` were green (Pages run #37, MCP connector run #2); `/connector/`, `/privacy/`, `/icon-512.png` and the Worker's `/favicon.ico` answer 200; `mcp/test/smoke.mjs` passes against the live URL.

## In progress

- **Branch:** `claude/optimistic-franklin-228fu5`, from `f1aadb2`; **PR #26**:
  - `deploy.yml` gives `actions/deploy-pages@v5` `timeout: 1800000` (30 minutes, not 10), so a slow `syncing_files` can finish instead of being cancelled;
  - these notes.
  
  Its merge is a new commit, so it deploys PR #25's change too.

## Next

1. **After PR #26 merges:**
   - check that "Deploy site to GitHub Pages" ends green; it may take longer than usual now;
   - then `curl -s https://advocate.manzill.com/privacy/ | grep -c 'mailto:support@manzill.com'`, and the same for `/connector/`: each should print 2.
   
   If Pages stalls past 30 minutes too, it is GitHub's side: wait, then deploy another new commit.
2. **The review.** Wait for Anthropic's email to the primary contact; review can take weeks. If review objects to the workers.dev domain, move the Worker to `mcp.manzill.com`: that needs manzill.com's DNS on Cloudflare, then a custom domain in `mcp/wrangler.jsonc`. Whatever else they ask, keep `/connector/`, `/privacy/` and the listing in step (MCP.md, "The Claude directory listing").
3. **The user:** tune the search on any question the connector answers badly (`mcp/src/law.ts`, `mcp/src/words.ts`; add the case to `mcp/test/law.test.ts`). Note the deploy token's expiry date here.
4. **Then, by STATUS:** the MV Act (a plan first, by ADDING-AN-ACT); showing the Parts and sub-headings (a layout change); the AI assistant backend (it can reuse `mcp/src/law.ts`); the IEA's source URL when the user sends it. Ask the user which comes first.
5. **Before every push:**
   - `sh scripts/gate.sh`;
   - `npm run build`;
   - `scripts/dist_diff.py` against a build of the base, with `--allow` set to the pages the change may touch;
   - the MCP step: `node scripts/export_mcp.mjs && cd mcp && SITE_DIST=../dist npm test && npm run check`.
   
   Browser checks: `NODE_PATH=$(npm root -g) node script.js`, with `chromium.launch()`. Don't stop a server with `pkill -f "<words>"` when the same words are in your own command line: it kills the shell (`pgrep -f '[w]rangler dev'` doesn't match itself).
6. **After a merge that changes content:** check that "Deploy site to GitHub Pages" and "Deploy the MCP connector" ran green, then `cd mcp && node test/smoke.mjs https://advocate-mcp.manzill-surolia.workers.dev/mcp`. If Pages stalls, wait for the run to end and deploy a new commit; don't re-run the same run (see Gotchas).

## Gotchas

- **Pages can stall in `syncing_files` for over 10 minutes** (runs #35 and #39, both on 2026-11-06, while GitHub's status page read "operational"). Since PR #26, `deploy.yml` waits 30 minutes.
- **Don't re-run a failed Pages deploy for the same commit.** `deploy-pages` names the deployment by the commit SHA; once one has timed out or been cancelled, a re-run (or a manual run on that commit) reports "Deployment cancelled" within seconds. Deploy a new commit. A stall in `syncing_files` is GitHub's side, not the build: check that the build job was green and that the live site still answers.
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
- **The connector's search must cut words as the index did.** Both use `mcp/src/words.ts`; change it, and rerun `node scripts/export_mcp.mjs` before the tests. The IPC prints "दण्ड", "सम्बन्ध" where the BNS and readers write "दंड", "संबंध": `normalize()` folds a nasal before its own class into the anusvara, or a search for "हत्या के लिए दंड" misses IPC 302.
- **`node --test test/` fails** ("Cannot find module …/test"): name the file, `node --test test/law.test.ts` (`npm test`).
- **`wrangler dev` and the smoke test go through the proxy** unless told not to: `NO_PROXY=localhost node test/smoke.mjs`, `curl --noproxy '*'`.
- **Astro drops the space at a line break next to a link or `{expression}`.** "नीति</a>⏎ लागू" renders "नीतिलागू". Put the next word on the same line, or add `{' '}`. Grep the built HTML for `</a>` followed by a letter.
- **Inline `code` on `--code-bg` is unreadable.** That background is the dark code block's; inline code needs `--bg-sunken` with `--text`.
- **A PR can be merged while you are still pushing to it.** PR #20 was merged minutes before a docs commit reached its branch. Check the PR's state before a late push; if it is merged, restart the branch from the base and carry the commit to a new PR.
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
| 2026-10-28 | https://claude.ai/code/session_01LCWinbH64Fp1vkL68GTyQV | CPC stage C, C5–C6: Appendix, form and उपाबंध pages; forms listed under their rules and sections; rail groups and filter; docs (TEXT-PIPELINE, ADDING-AN-ACT §8, CLAUDE.md); build 3624 pages, other Acts' pages unchanged; draft PR #18 | #18 |
| 2026-10-28 | https://claude.ai/code/session_01LCWinbH64Fp1vkL68GTyQV | PR #18 merged; the two IEA ⚠️ items fixed on the user's word; the gate and the site comparison moved into the repo, run on every PR by a new "Checks" workflow; PR #19. Session closed at the user's request. | #19 |
| 2026-11-06 | https://claude.ai/code/session_01GDnwPzPeCia5VdjpWudh2m | MCP connector: planned (open, a Cloudflare Worker, a GitHub Action, the user's choices); data exported from `data.ts` through Vite; five tools, word index, tests; checked locally over HTTP; CI step and deploy workflow; docs | #20 |
| 2026-11-06 | https://claude.ai/code/session_01GDnwPzPeCia5VdjpWudh2m | PR #20 merged by the user; first deploy green, the connector live at advocate-mcp.manzill-surolia.workers.dev; smoke test passes live; the deploy token's fields and the live URL in the docs | #21 |
| 2026-11-06 | https://claude.ai/code/session_01GDnwPykfDJDrmEGqDd2oUk | PR #21 merged; its Pages deploy failed on GitHub's side (stuck in `syncing_files`, timed out, the re-run "cancelled"); live site unaffected (docs-only change); `deploy-pages` v4 → v5 and notes, so the merge deploys a new commit | #22 |
| 2026-11-06 | https://claude.ai/code/session_01GDnwPzPeCia5VdjpWudh2m | The Claude directory listing: the portal's fields step by step; `/connector/` and `/privacy/` pages; the connector's own icon; tool descriptions that name no other tool; the listing text in MCP.md | #23 |
| 2026-11-06 | https://claude.ai/code/session_01GDnwPykfDJDrmEGqDd2oUk | PR #22 merged; its Pages deploy green (run #36, `deploy-pages@v5`, 25 s); branch restarted from `e36df1e`; the item ✅; #23 merged meanwhile, base merged in, its deploys and listing URLs checked live | #24 |
| 2026-11-06 | https://claude.ai/code/session_01GDnwPzPeCia5VdjpWudh2m | The listing submitted by the user as Indian-Bare-Acts-in-Hindi (slug `indian-bare-acts`), in review; live URLs and a call through Claude's connector checked; `support@manzill.com` on the two pages; the submission recorded | #25 |
| 2026-11-07 | https://claude.ai/code/session_01GDnwPzPeCia5VdjpWudh2m | The listing watch's first run: still in review (404). PR #25's Pages deploy (run #39) had stalled and been cancelled twice; `deploy-pages` timeout raised to 30 minutes, and a new commit to deploy #25's change | #26 |
