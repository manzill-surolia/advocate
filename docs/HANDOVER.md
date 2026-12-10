# Handover

The live state of the work, so the next session can pick it up. Rewrite **Now**, **In progress** and **Next** at every handover, and add a line to the session log. The rules are in [CLAUDE.md](../CLAUDE.md); the project checklist is [STATUS.md](STATUS.md).

## Now (2026-12-10)

- **Live:** 40 Acts at advocate.manzill.com.
  - The seven codes: BNSS ↔ CrPC, BNS ↔ IPC, BSA ↔ IEA, each pair with change lines; the CPC with its Orders, rules, Appendices and उपाबंध.
  - The 33 special Acts from advocate1 (विशेष अधिनियम): their pages as advocate1 showed them, in every page's switcher by category, and a catalogue at `/acts/`.
  - Every page pretty-printed line by line and validated (html-validate).
  - Everything proofread by the user's legal team (2026-12-07): every section, rule and form "सत्यापित", the change lines and pairings checked.
- **MCP connector:** live (PR #20, [MCP.md](MCP.md)); on all 40 Acts since PR #45 (the 33 special Acts' sections and Schedules, with their edition notes). Its Claude directory listing is in review (submitted 2026-11-06 as Indian-Bare-Acts-in-Hindi).
- **Word and phrase links:** defined terms (PR #33) and citations (PR #34) link inside every Act's text; legal phrases in the six criminal codes (PR #37, `content/terms/phrases.csv`: दुष्प्रेरण → BNS 45 / IPC 107 …), with the fixes from its review (PR #39); the CPC's "आदेश N नियम M" citations and its phrases (PR #38: अस्थायी व्यादेश → आदेश 39 नियम 1 …); the special Acts' phrases (PR #42, C3: दिवाला वृत्तिक → IBC 3(19), दावा अधिकरण → MVA 165(1), दुष्प्रेरण → IPC 107 …); more criminal-code phrases (C1b: उद्दापन → BNS 308(1) / IPC 383, उद्घोषित अपराधी → BNSS 84(4) …).
- **Suggestions as you type (सुझाव):** the box in the middle of the top bar, up to 560 px wide (PR #40, the user's ask). Live since PR #35 (2026-12-10, [SUGGEST.md](SUGGEST.md)): the topbar box on every page suggests from all 40 Acts, in Hindi, Hinglish ("dahej ki dhara" → "दहेज की धारा" in the box) and English through the glossary. Checked on the live site: "दहे", "dahej ki dhara", "attempt to murder", "ipc 302" and Enter, no console errors.
- **Base branch:** `claude/upbeat-tesla-rm4vy8`, at `eb1b0c8` (PR #45's merge, the connector on the special Acts). Deploys: Pages and the MCP connector green on every merge since #27.
- **advocate1 merged (2026-12-09):** PRs #27 (proofreading), #28 (pretty HTML), #29 (the import), #30 (the special Acts' pages), #31 (switcher, `/acts/`, `/about/#special`, `dist_diff.py --mask`). advocate1.manzill.com redirects every page to the same page here (advocate1 PR #13: `/` → `/acts/`, `/about/` → `/about/#special`, anything else by its 404 page).
- **The user merges through this session:** they asked (2026-12-09) that each PR be pushed, checked and merged by the session once its checks are green, batches included.

## In progress

- **The AI सहायक on Gemini's free tier** ([ASSISTANT.md](ASSISTANT.md); session_01GDnwQ3YRPGwzgXkax1me2s, branch `claude/sharp-cannon-03o24x`). The user's decisions (2026-12-10): Gemini's free tier; the law only through the MCP connector; a taller card in the rail with the topbar box's typing and suggestions of phrases and whole questions; "सुनें" and a mic; `robots.txt` welcomes the major AI companies' crawlers (OpenAI, Anthropic, Google, Apple, Meta), not the low-cost Chinese ones; then pamphlets (A4 for lawyers, a 12 × 36 inch pole poster and an A5 flyer for the public, red and black). Three PRs:
  - **PR A, the Worker `advocate-ask` (`ask/`), PR #47, merged 2026-12-10:** deploy green; live at https://advocate-ask.manzill-surolia.workers.dev/ask, answering in `sections` mode (reason `nokey`) until the user adds `GEMINI_API_KEY` (`node ask/test/smoke.mjs https://advocate-ask.manzill-surolia.workers.dev/ask` passes). A question → the connector's `fetch`/`search` over a service binding (≤ 5 sections) → one Gemini request → `[[id]]` links only to those sections; the sections alone when Gemini can't answer (quota, no key, error, EEA/UK/CH); `placement.region` against Gemini's location refusals; `deploy-ask.yml`; a step in the checks. Tried end to end locally through the real connector with a stub Gemini (`ask/test/smoke.mjs`).
  - **PR B, the panel (this branch's next PR):** the shared Hinglish code (`src/scripts/hinglish.ts`, `src/scripts/suggest-data.ts`; the topbar box unchanged), `src/lib/ask-suggest.ts` (+ tests in the checks), `src/scripts/assistant.ts`'s submit and rendering ([[id]] links, pending, errors, the green dot), "सुनें" and "बोलें", the one-time notice (`ask-consent`), `/privacy/#assistant`, `/about/#assistant`, `robots.txt` (majors welcome; Bytespider, PanguBot, ChatGLM-Spider, CCBot blocked), README, GOING-LIVE. Checked: build, `check:html`, the suggestion tests (17), `dist_diff` against the base with the panel, scripts and stylesheet masked (only `/robots.txt`, `/about/`, `/privacy/` differ), and a Playwright run with the Worker faked (starters, "dahej mrityu ki " → "दहेज मृत्यु की ", a question picked and sent with page and hints, the notice, inline links, masking, the topbar box's "ipc 302" + Enter, the phone drawer). After its merge: try a question on the live site (sections mode until the key).
  - **Once the key is in:** re-run "Deploy the AI सहायक" (Actions → workflow_dispatch), check `MODELS` against `models.list`, run the live smoke test, look for a "location" refusal.
  - **Pamphlets:** after PR B is live (`print/`).
  - Waiting on the user: the repo secret `GEMINI_API_KEY`. Until then the live Worker answers in `sections` mode.

- **Word and phrase links (शब्द और पद), [TERMS.md](TERMS.md):** the user's ask (2026-12-09): inside the text, a word or phrase links straight to the page that explains it (BNSS 113's "दस्तावेज" → BNS 2(8)), for readers and for SEO. The approved plan has three PRs:
  - **PR A, defined terms** (PR #33, branch `claude/compassionate-clarke-zmq88b`): merged, deployed, checked live.
  - **PR B, citations** (PR #34, same branch): "धारा N" in every Act's text, citations of other laws by name, Act names → the Act's home page (`src/lib/cites.ts`, `src/lib/links.ts`); merged.
  - **PR C1, phrases in the criminal codes** (PR #37, branch `claude/gifted-volta-a0jm5n`): `content/terms/phrases.csv`, 46 phrases in 81 rows, 568 links on 468 pages; phrases in the suggestions too. Merged by the session once green (the user's word).
  - **C1's follow-up** (PR #39, same branch): the confirmed findings of an eight-agent review of #37 (STATUS.md lists them): more `not` pages, printed spellings as "|" forms, citation places, the hover rule, BNSS 115/116's OCR slips; 82 rows, 576 links. Merged.
  - **PR C2, the CPC** (PR #38, branch `claude/compassionate-clarke-zmq88b`): "आदेश N नियम M" citations → the rule's page (335 links), and 35 CPC phrase rows (about 350 links), with Orders and rules as targets (`cpc order-39/rule-1`). Merged by the session once green.
  - **PR C3, the special Acts** (PR #42, branch `claude/compassionate-clarke-zmq88b`): 284 rows on 31 Acts, 954 more phrase links; no code page changes. Each row came from a two-agent pass per group of Acts (a proposer reading every place, a skeptic told to refute), then hand decisions (`uapa`'s उद्घोषित अपराधी → CrPC 82(4); दुष्प्रेरण's printed forms as one row). Merged by the session once green (2026-12-10, `f5ba5fc`).
  - **PR C1b, more phrases in the criminal codes** (PR #44, same branch): 87 rows, 54 phrases, 9 rows widened, 630 more links; rows written by a workflow (one reader per slice wrote them after reading every place, a second told to refute checked them), then hand decisions (लघुकरण → BNSS 474 / CrPC 433). With it the plan's last PR is in: what is left is the legal team's spot-check of the targets and phrases.
  - **Two sessions worked on this plan on 2026-12-10:** session_01GDnwQ2BSnUiHh9M1GMz5Zr (suggestions, C1) and session_01GDnwQ13W1rTCqnDrog3jyk (A, B, C2). The second merged #37 and took C2 and C3, and told the first so. Before starting a PR, check the open PRs (`gh api 'repos/manzill-surolia/advocate/pulls?state=open'`).
  - The user asked not to use a vector database: the links come from the Acts' own text. The suggestions (PR #35) use the same term index.
- The branch `claude/vibrant-cerf-urc8po-stack` was only a backup of the stack before #27 merged; it can be deleted.

## Next

1. **The user:**
   - Search Console: add advocate1.manzill.com's change of address to advocate.manzill.com (Settings → Change of address).
   - Archive advocate1: github.com/manzill-surolia/advocate1 → Settings → General → Danger Zone → Archive this repository. The redirects stay served; the DNS record can go once traffic stops.
   - Edit the Claude directory listing's description (claude.ai/directory/manage/indian-bare-acts): it still says "not yet proofread by a person", and names only the seven codes. The new text, with the special Acts, is in MCP.md, "The Claude directory listing".
2. **The MCP connector, later if wanted:** the citations each item makes (NDPS 36A → CrPC 439), as the site's right rail lists them, in `fetch`'s answer.
3. **Word and phrase links:** done once C1b is merged; session_01GDnwQ2BSnUiHh9M1GMz5Zr is told then, and may work on `phrases.csv`, `terms.ts`, `links.ts`, `suggest*.ts` and `terms_report.mjs` again. A new phrase follows TERMS.md, "Changing it". The legal team's spot-check of the targets and phrases is the one item left.
4. **Suggestions, next steps** ([SUGGEST.md](SUGGEST.md)): English section titles from the official English PDFs (own PR); a results page, if the user asks. Phrases are in since PR #37.
5. **Before every push:** `sh scripts/gate.sh` and `sh scripts/gate_special.sh`; `npm run build`; `scripts/dist_diff.py` against a build of the base (`--mask` for the switcher's list); `node scripts/export_mcp.mjs && cd mcp && SITE_DIST=../dist npm test && npm run check`; `node --test src/lib/suggest.test.ts` after the build. Browser checks: `NODE_PATH=$(npm root -g) node script.cjs`.
6. **After a merge that changes content:** "Deploy site to GitHub Pages" and "Deploy the MCP connector" green, then `cd mcp && node test/smoke.mjs https://advocate-mcp.manzill-surolia.workers.dev/mcp`. If Pages stalls, deploy a new commit (Gotchas).

## Gotchas

- **A Worker's entry module may export only handlers.** `export const MAX_BODY` beside `export default` failed `wrangler dev` ("Incorrect type for map entry"): `ask/src/index.ts` exports the handler alone, and the rest is in `ask/src/ask.ts`.
- **The connector takes a bare `tools/call`.** It is stateless (`createMcpHandler`), so `ask/src/mcp.ts` sends no `initialize`, and reads the answer as one server-sent event. Two Workers run together locally with `wrangler dev -c ask/wrangler.jsonc -c ../mcp/wrangler.jsonc` (`npm run dev` in `ask/`).
- **Cloudflare's Worker limits changed on 2026-09-04:** no compressed-size limit any more; 64 MiB uncompressed on every plan, 1 s startup, 128 MB memory, 10 ms CPU a request on Free. The connector's data stays in the bundle; watch the deploy log's "Worker Startup Time" (MCP.md, "If it outgrows the Free plan").
- **A special Act's Roman nickname** ("ni act", "posco") goes in `src/lib/special/nicknames.ts`: the suggestions and the connector both read it. The connector's test fails if one name leads to two Acts. `ALIASES` in `mcp/src/law.ts` stays the codes' list: `suggest.ts` imports it, so changing it changes `/suggest.json`.
- **The connector's items keep their order:** the special Acts' come after the codes', so the codes' ids, the index's item numbers and every earlier answer stay as they were.

- **The top bar's children are inside `.topbar-side` wrappers,** which are `display: contents` up to 1280 px: a rule written `.topbar > …` no longer matches them, and a new top-bar control goes inside a side. The box's flex-shrink is 1,000,000 on purpose, so the Act's name isn't cut while the box can still give way.
- **`compressHTML` is on here, off on advocate1.** In a special component a line break between inline tags gives no space: write `{' '}`. Check against advocate1's build by the visible text of `<main>` and the right rail, not by the HTML.
- **A script imported by two components is no longer inlined:** Astro moves it to a shared file, and every page changes. Give one component a prop instead (`AssistantPanel special`).
- **Pages can stall in `syncing_files` for over 10 minutes** (runs #35 and #39, both on 2026-11-06, while GitHub's status page read "operational"). Since PR #26, `deploy.yml` waits 30 minutes.
- **Don't re-run a failed Pages deploy for the same commit.** `deploy-pages` names the deployment by the commit SHA; once one has timed out or been cancelled, a re-run (or a manual run on that commit) reports "Deployment cancelled" within seconds. Deploy a new commit. A stall in `syncing_files` is GitHub's side, not the build: check that the build job was green and that the live site still answers.
- **A range entry is listed in `verified.csv` by its id** ("161" for IPC "161–165क", "68" for CPC "68–72"): `latin_id()` of the label doesn't give it back.
- **The page source is formatted after the build.** Comparing with a base built before PR #28: `node scripts/format_dist.mjs ../base/dist` first, or every page differs. html-validate takes about 90 s for the whole site.
- **Steps 3–5 run together.** A decision that inserts a word (BNSS 530) would insert it twice if `review_sheets.py apply` ran again without step 3.
- **`decisions.csv` corrects titles too.** Use a whole phrase as the word, so it can't match the section's text.
- **BNSS margin headings can start at the foot of the previous page** (530). A scan of every title found no other case.
- **Diff-based checks hide number words.** A word-diff of the two Hindi texts drops short swaps; keep number words ("छह" → "तीन") visible. This is how BNSS 242 and 417 were caught.
- **A phrase can be printed more than one way.** `phrases.csv`'s phrase cell takes "|" alternatives: the first is the phrase, the rest the spellings an Act prints (`दुष्प्रेरण|दुप्रेरण`, `बल्वा|बल्वे`); each is linked and indexed for the suggestions. A row on an Act whose `skip.csv` lists the word fails the report.
- **A phrase doesn't link a section a citation on the page already links:** `pageLinker()` passes the citations' paths to `termLinker(act, page, places)`.
- **A phrase list row is read in every place before it goes in.** A legal word often has a second sense on some page (BNSS 153's उद्घोषणा is a notification's, BSA 63's स्वीकृति is admitting into evidence): keep `on` to the Acts where it means one thing, or name the pages in `not`. The scratch way to read them: `pageLinker()` over every section, printing each link whose `def.phrase` is set, with its context.
- **Citations: a bare "धारा N" after another law's name is left unlinked.** `citeLinker()` gives it to the citing Act only if no other law was named earlier in the paragraph; widen `RUN`/`OF` in `src/lib/cites.ts` for a new joiner, and read `extracted/terms/citations.txt`'s diff.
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

### Gotchas of the special Acts (from advocate1's HANDOVER)

- **Whitespace in templates.** `compressHTML` is off, so whitespace in an `.astro` template becomes a space in the page: keep short content on its tags' line. A footnote marker with a newline inside its `<sup>` showed as "1 [" instead of "¹[".
- **html-validate.** `long-title` is off: a section's official title is often longer than 70 characters, and it is not cut. `unique-landmark` is why the rail cards have no `aria-label`: their copies under the text, for narrow screens, would repeat it.
- **Glyph order isn't always the textbook order.** A nukta can be drawn before its consonant (गाड़ियों, p. 35) or after its vowel sign (भाड़े, p. 37); both are handled. The report's checks catch any new pattern.
- **Glyph tables:**
  - A ि glyph can carry more than the font says (िं, a reph). Check every ि variant on the sheet for a new PDF.
  - pdfminer's layout is not used (`laparams=None`): glyphs are taken in drawing order, and lines are grouped by baseline.
- **PDF pages:** `pdftoppm -r 110 -f N -l N -png source/mva/mv-act-1988-hindi.pdf out` renders a page to look at.
- **Browser checks:** `NODE_PATH=$(npm root -g) node script.cjs`, with `chromium.launch()`. Fonts load from Google Fonts. Don't stop a server with `pkill -f "<words>"` when the same words are in your own command line: it kills the shell.
- **Official hosts are blocked here.** The proxy refuses `legislative.gov.in`, `lddashboard.legislative.gov.in`, `www.indiacode.nic.in`, `upload.indiacode.nic.in`, `egazette.gov.in`, `cdnbbsr.s3waas.gov.in` and `web.archive.org` (403 on CONNECT), and WebFetch can't resolve them. WebSearch works, and it is how SOURCES.md was built.
- **Downloads:** `curl -sS -L -o <file> <url>` works for `cdnbbsr.s3waas.gov.in`. India Code's PDFs time out or reset; don't try to get round that.
- **Foxit-printed PDFs renumber the glyphs.** In the NI Act's and the IBC's PDFs, क is glyph 17 or 21, not 1399, so `ArialUnicodeMS.tsv` can't be used; their Symbol dash is renumbered too. They need a table of their own (`glyph_sheet.py --seed`, then every row checked), set as `font_table` in their `acts/<id>.json`.
- **The gate and staged files:** the gate counts staged but uncommitted files in `content/` as differences; commit, then run it.
- **New fonts:** most Legislative Department PDFs use ArialUnicodeMS (already mapped) plus Mangal; JJ 2015 uses Mangal and Nirmala UI only, NDPS has some KrutiDev010. Check `pdffonts` first.
- **Finding a Hindi PDF:** search the Act's Hindi title plus "pdf", limited to `indiacode.nic.in` and `cdnbbsr.s3waas.gov.in`. The Legislative Department's copies are in the bucket `s380537a945c7aaa788ccfcdf1b99b5d8f`; other `cdnbbsr` buckets belong to other offices, often courts. Link to the PDF itself: the list and record pages didn't open for the owner.
- **India Code handles:** many central Acts also have state entries with other handle numbers. The central page's PDFs live under `…/bitstream/123456789/<handle>/…`, and a Hindi PDF is named like `H1963-36.pdf`.
- **CSS minify:** `cssMinify: true` in `astro.config.mjs` (PR #2) minifies the CSS while the HTML stays formatted and the JS unminified. Vite's `cssMinify` follows `minify` unless it is set, so it must stay explicit.
- **No type checker.** `astro check` isn't installed (it would need `@astrojs/check`); `npm run build` is the check.

- **Suggestions (PR #35, [SUGGEST.md](SUGGEST.md)):**
  - GitHub Pages compresses more lightly than the test: `/suggest.json` is served at 293 KB gzipped (its own `content-length`) where `node:zlib`'s default level gives 257 KB. So the reader downloads about 15% more than the test reports: before adding a kind of entry, check the served size after the deploy (`curl -sS -o /dev/null -w '%{size_download}' -H 'Accept-Encoding: gzip' https://advocate.manzill.com/suggest.json`).
  - `/suggest.json` loads when the reader's pointer comes to the box or the box gets focus; words typed before it arrives are converted once it does (`convertTyped()`). A test that types at once must wait for the value to settle.
  - The box changes a word only when it ends (a space): phone keyboards compose a word, and replacing it mid-word breaks them. Input during composition (`isComposing`) is left alone; `compositionend` converts.
  - html-validate's `prefer-native-element` exempts `listbox` (`.htmlvalidate.json`): a combobox's list can't be a `<select>`.
  - `src/lib/suggest.test.ts` reads `dist/`: build first.
  - `content/terms/english.csv` is `english,hindi,written`: an empty `hindi` makes a stop word; `written` is what the box shows for a Hinglish row (agrim jamanat → अग्रिम जमानत) while the search uses `hindi`. Every row must find something (a test).
  - Act nicknames in Roman letters ("ni act", "posco", "dv act") are `NICKNAMES` in `src/lib/suggest.ts`, not glossary rows.
  - The box converts a Roman word in this order (`convertWord()`): an Act alias, a reference word, a glossary row (its `written` form, or kept as typed), a stop word or a word of an English phrase (kept), an exact Hinglish key, an English Act-name word or an index word (kept), then the nearest Hinglish key, else plain rules. After a change to the order, rerun the tests and read a few queries (SUGGEST.md).
- **Term links (src/lib/terms.ts):** a Devanagari vowel sign can't be made optional on its own in a regex: write `(?:ों)?`, not `ों?` (which makes only the ं optional). The report shows every term's target and samples: read its diff after any change to the matcher or the lists.

## Session log

| Date | Session | Work | PR |
|---|---|---|---|
| 2026-12-10 | https://claude.ai/code/session_01GDnwPzaL8h1BkGo5K9gYwS | The MCP connector serves the 33 special Acts: their sections and Schedules with edition notes, names and nicknames as references, Schedules by ordinal, search scoped by a named Act, `list_acts` by category; faster ranking with the same answers; `/connector/` and MCP.md for Cloudflare's new limits | #45 |
| 2026-12-10 | https://claude.ai/code/session_01GDnwQ3YRPGwzgXkax1me2s | The AI सहायक planned (Gemini's free tier, through the MCP connector; the user's choices: a taller rail card, read-aloud and mic, the major AI crawlers welcome, pamphlets after); Cloudflare checked; PR A: the Worker `advocate-ask`, merged and live (sections mode until the key); PR B: the panel, its suggestions, read-aloud and mic, privacy, robots | #47, PR B |
| 2026-12-10 | https://claude.ai/code/session_01GDnwQ13W1rTCqnDrog3jyk | PR #38 (C2) merged and checked live; PR C3: the special Acts' phrases, 284 rows from a proposer and skeptic pass over 11 groups of Acts, suggestions split so a special Act's phrase is never a code's pair; C1b's rows finalized by a workflow; #42 merged; C1b: 87 rows and 9 widened, from the workflow's rows with hand decisions | #42, #44 |
| 2026-12-10 | https://claude.ai/code/session_01GDnwQ2BSnUiHh9M1GMz5Zr | The box checked live on phones (iPhone 13, Pixel 5, Galaxy S8, iPhone SE: खोजें, the list, a tap opens the page); CLAUDE.md: every session ends with a three-part summary (done, pending on the session's side, pending for the user), the user's ask | — |
| 2026-12-10 | https://claude.ai/code/session_01GDnwQ2BSnUiHh9M1GMz5Zr | The site-wide box moved to the middle of the top bar and widened (the user's ask, from a screenshot): two top-bar sides, the box at the page's centre from 1281 px; browser checks at 13 widths and on all 40 Acts; merged as PR #40 and checked live | — |
| 2026-12-10 | https://claude.ai/code/session_01GDnwQ2BSnUiHh9M1GMz5Zr | PR #37 merged; an eight-agent review of it, each finding checked; C1's follow-up: `not` pages, printed forms ("|"), citation places, hover rule, BNSS 115/116 OCR slips, suggestions on the new law; C2/C3 left to the other session | C1 follow-up |
| 2026-12-10 | https://claude.ai/code/session_01GDnwQ13W1rTCqnDrog3jyk | PR #34 merged and checked live; found PR #37 (C1, the other session's) green and merged it, dropping this session's own C1 draft; PR C2: the CPC's "आदेश N नियम M" citations and 37 phrase rows, Orders and rules as phrase targets, in the suggestions too | #38 |
| 2026-12-10 | https://claude.ai/code/session_01GDnwQ2BSnUiHh9M1GMz5Zr | PR #36 merged; PR C1: legal phrases in the six criminal codes (`phrases.csv`, 46 phrases, 81 rows, each place read; `not` column; clause targets), report section and checks; phrases in the suggestions | #37 |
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
| 2026-12-07 | https://claude.ai/code/session_01GDnwPzHTsmHr7KBwmTGLbY | Plan to merge advocate1 into this site (the user's choices); the legal team's proofreading recorded for all seven Acts and every caveat reworded | #27 |
| 2026-12-09 | https://claude.ai/code/session_01GDnwPzHTsmHr7KBwmTGLbY | PRs E and B committed (stacked); PR C: the 33 special Acts' pages, matched to advocate1's own build by text and screenshots (AI panel wording, lost spaces fixed); PR #27 green, waiting for the user's merge | C |
| 2026-12-09 | https://claude.ai/code/session_01GDnwPzHTsmHr7KBwmTGLbY | The merge finished: #27–#31 merged by the session on the user's word, each deploy checked live; advocate1 PR #13 (every page redirects here) merged | #28–#31, #32 |
| 2026-12-09/10 | https://claude.ai/code/session_01GDnwQ2BSnUiHh9M1GMz5Zr | Suggestions as you type planned (the user's "दहे" example, Hinglish and English asks) and built: `/suggest.json` trie from all 40 Acts, Hinglish ↔ Hindi in the box, English glossary, the box on every page, the Act's filter in its rail, phone button; paused for PR #34, base merged (no overlap); tests and browser checks; merged, deploys green, checked live | #35 (merged), #36 |
| 2026-12-10 | https://claude.ai/code/session_01GDnwQ13W1rTCqnDrog3jyk | PR #33 merged and checked live; PR B: citations in every Act's text (4,730 links: own sections, other laws by name, "उक्त संहिता", Act names), the special Acts' rail on the same reader; CrPC's "376ड" read as 376ङ | #34 |
| 2026-12-09 | https://claude.ai/code/session_01GDnwQ13W1rTCqnDrog3jyk | Word and phrase links planned (the user's BNSS 113 example; three PRs); PR A: defined terms linked to their definitions in every Act (985 definitions, 9,434 links), fallbacks and skip list, clause anchors, hover, report and link check in the checks | #33 |
