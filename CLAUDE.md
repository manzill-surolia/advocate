# CLAUDE.md

Advocate (first called नई–पुरानी धारा): a Hindi site with every section of the new criminal laws (BNSS, BNS, BSA) and the old ones (CrPC, IPC, Evidence Act), each linked to its counterpart with a line or two on what changed. Astro, deployed to GitHub Pages (https://advocate.manzill.com/). The repo's **visibility** is the owner's call: public from 2026-12-16 (the account's 3,000 Actions minutes a month ran out; a public repo's are free), private on 2026-12-17, then public again the same day for the minutes. Sessions don't ask the user to change it or remind them of it, nor of a GitHub Support purge of the old PR commits (the user's word, 2026-12-17: "no more prompts for private"); both stay the owner's options. The site on GitHub Pages is public either way. While it is private, its GitHub Actions minutes count against the account's 3,000 a month, so a PR or merge that changes only docs (`docs/`, `CLAUDE.md`, `README.md`) runs no Actions (`paths-ignore`). Personal data never goes in it: the outreach list of advocates' phone numbers lives in the private `manzill-surolia/Whatsapp` repo, and its history here was scrubbed. Work runs across many sessions, so the handover rules below matter as much as the code.

## Start of a session (takeover)

1. Read [docs/HANDOVER.md](docs/HANDOVER.md): what is in progress, on which branch and PR, and the exact next step.
2. The project checklist, [docs/STATUS.md](docs/STATUS.md), is loaded at the end of this file. Check it against HANDOVER.md.
3. Check `git status` and `git log -3` against what HANDOVER.md says.

## End of a session, or when context runs low (handover)

1. Update `docs/HANDOVER.md`: what was done, what is half-done, the exact next command, anything learned. Add a line to its session log.
2. Update `docs/STATUS.md`: flip ✅/🔄/⬜, and add new findings.
3. Commit and push, even unfinished work (put "WIP" in the message). Never leave work only in the container: it is deleted when the session ends.
4. End with a summary for the user, in bullets, in three parts (the user's standing ask, 2026-12-10):
   - **Done by me:** what this session finished, with its PRs and what was checked live;
   - **Pending on my side:** what is left for a session to do, and what it waits on;
   - **Pending for you:** only what the user alone can do (their own logins: Search Console, claude.ai, another repo's settings), each with "Go to … then …" steps and why a session can't do it.

   Do as much as possible end to end in the session; a step goes to the user only when the session has no access to it.

## Plans and PRs

- Every plan, from its first draft and in every revision, ends with a "Project checklist" section: the whole of `docs/STATUS.md` as the change will leave it, with this change's items marked 🔄. When the user asks what is pending, answer from it.
- Every PR updates `docs/STATUS.md` and `docs/HANDOVER.md`.
- Adding an Act, its pairing or its change lines (the CPC now, then the MV Act …): follow [docs/ADDING-AN-ACT.md](docs/ADDING-AN-ACT.md). A special Act whose PDF has a usable text layer (most Legislative Department PDFs): [docs/special/ADDING-AN-ACT.md](docs/special/ADDING-AN-ACT.md), one `acts/<id>.json`; its sources are in [docs/special/SOURCES.md](docs/special/SOURCES.md). It covers the stages, the records never to touch, how to stay consistent with the BNSS/BNS work, the sample and sanity checks before every PR, an Act with no pair, and checking one copy against another.
- The base branch is `claude/upbeat-tesla-rm4vy8`. Merging into it deploys the site (`.github/workflows/deploy.yml`), and the MCP connector too (`.github/workflows/deploy-mcp.yml`, [docs/MCP.md](docs/MCP.md)).
- Every PR that touches a page runs the UAT's phone sweep (`ONLY=9`, [docs/UAT.md](docs/UAT.md)) on the local build and live after the merge, not only the checks for what it changed (the user, 2026-12-17: advocates would find the basic faults first). A gap or caveat found goes in [docs/GAPS.md](docs/GAPS.md), not only in the summary.
- Every PR runs the checks (`.github/workflows/checks.yml`): the text gates (`scripts/gate.sh`, and `scripts/gate_special.sh` for the special Acts) and the site build, with a list of the pages that differ from the base and the MCP connector's tests. Run both yourself before pushing; a PR goes to the user only green.

## Where things are

| Path | What |
|---|---|
| `Indian Laws/`, `source/` | Official PDFs. Never edited. |
| `extracted/<act>/` | OCR output, decisions (`decisions.csv`), proofread list (`verified.csv`), reports |
| `content/<act>/` | The structured text the site is built from: written by scripts, not by hand (the CPC also has `orders.json`, `rules/`, `appendices.json`, `forms/` and `annex.json`) |
| `content/mapping/` | `bnss-crpc.csv` and `bns-ipc.csv` (pairs), `forms.csv`, `changes.csv` (what changed, in Hindi) |
| `extracted/mapping/` | Pairing reports, and `bns-ipc-decisions.csv` (hand decisions for the pairing) |
| `scripts/` | OCR, splitting, review (see `docs/TEXT-PIPELINE.md`) |
| `src/` | Astro site: `layouts/Shell.astro`, `components/`, `lib/data.ts`, `styles/advocate.css` (`ccaf.css` is CCAF's, unchanged). Every page's left rail lists every Act (`components/ActsNav.astro`, from `lib/all-acts.ts`), on desktop, scrolling with the page; the logo (`components/Logo.astro`, the advocate's bands, transparent, `currentColor`; the share image and app icons from `scripts/make_icons.mjs`); phones (≤ 980 px) have no header since PR AA: a row at the top of the middle pane, ☰ (every Act, a drawer) and the logo (home) at the left, 🔍 and AI at the right but on `/` (`components/PageTools.astro`; PR AB), the title's ▾ the Act's own sections at every width (`scripts/nav.ts`; PR AE, desktop too), the way home, every Act (`/acts/`, all 40), the about links and the theme at the page's foot (`components/PageFoot.astro`), and Back closes what is open (`scripts/back.ts`); an Act's pages pass their chapters and sections (`ChapterNav`) as `slot="act-nav"` for the panel the ▾ of the Act's title opens (`components/ActBar.astro`), the title a button (`components/ActSwitcher.astro`, `variant="bar"`, no list of Acts since PR AE; on an Act's home page the button is in its h1); the left rail's filter reads Roman letters through `scripts/filter-hinglish.ts` (the Act bar has no search box since PR R: the topbar's box ranks the page's Act first); dark theme by default (`lib/theme-script.mjs`); each Act's two-line description is `about_hi` (`lib/data.ts`, `acts/<id>.json`), the only line under its home page's title. The special Acts' pages, as advocate1 built them: `lib/special/` (`isSpecial()`), `components/special/`, `styles/site.css` (scoped to `body.special`); in those components write `{' '}` where a line break should give a space (`compressHTML` is on here) |
| `acts/<id>.json` | The special Acts (from advocate1: the MV Act, NDPS, POCSO and 30 more): everything about one Act (names, category, edition note, its PDF, the reader's settings). Their text comes from the PDFs' text layer: `scripts/build_text.py`, `pdftext.py`, `glyphs/*.tsv`; fixes in `extracted/<id>/fixes.csv`; gate `scripts/gate_special.sh`; docs in `docs/special/` |
| `mcp/`, `scripts/export_mcp.mjs`, `docs/MCP.md` | The MCP connector: a Cloudflare Worker serving the site's data to AI assistants (search, read, compare), all 40 Acts; its data exported from `src/lib/data.ts` and `src/lib/special/data.ts` (the special Acts' Roman nicknames, shared with the suggestions: `src/lib/special/nicknames.ts`). Its public pages: `src/pages/connector.astro` (documentation) and `src/pages/privacy.astro` (privacy policy, kept true to the code) |
| `src/lib/terms.ts`, `src/lib/cites.ts`, `src/lib/links.ts`, `content/terms/`, `docs/TERMS.md` | Word and phrase links inside the text: a term an Act defines links to its definition (BNSS 113's "दस्तावेज" → BNS 2(8)); a citation links to the section it names (BNSS 21's "भारतीय न्याय संहिता, 2023 की धारा 64" → BNS 64); the hand-written lists (`fallback.csv`, `skip.csv`); legal phrases → the section that sets them out (`phrases.csv`: BNSS's "दुष्प्रेरण" → BNS 45); the reports `extracted/terms/report.txt` and `citations.txt` |
| `ask/`, `docs/ASSISTANT.md` | The AI सहायक's Worker (`advocate-ask`): a question → sections through the MCP connector (a service binding) → one Gemini request → an answer in simple Hindi with links; the sections alone when Gemini can't answer; deployed by `.github/workflows/deploy-ask.yml` with the repo secret `GEMINI_API_KEY`. Its panel: `src/components/AssistantPanel.astro`, `src/scripts/assistant.ts`, suggestions `src/lib/ask-suggest.ts`, typing shared with the topbar box `src/scripts/hinglish.ts` |
| `print/`, `docs/PRINT.md` | The pamphlets (A4 for lawyers, a 12 × 36 inch pole poster, an A5 flyer): HTML rendered to PDF with bleed, `print/out/*.pdf`; outside the site's build |
| `src/lib/suggest.ts`, `src/lib/suggest-query.ts`, `src/lib/roman.ts`, `content/terms/english.csv`, `docs/SUGGEST.md` | The topbar box's suggestions as you type, from every Act (`/suggest.json`, a trie): Hindi, Hinglish ("dahej" → दहेज in the box) and English through the glossary ("murder" → हत्या); the box is `src/components/SiteSearch.astro` with `src/scripts/suggest.ts`; tests `src/lib/suggest.test.ts` |
| `docs/GAPS.md` | Every known gap and honest caveat in one place: how the site is checked and what that can't see, the gap hunt's 72 findings (fixed and open), what waits on the legal team and the user. A session that finds a gap adds it there |
| `public/robots.txt`, `docs/GOING-LIVE.md` | Hosting (the repo's visibility the owner's call, GitHub Pages), the sitemap and Search Console, which crawlers may read the site |

## Commands

```sh
npm ci && npm run build        # static site in dist/ (Node 22.22+), every page formatted line by line
npm run check:html             # every page's HTML validated (html-validate, .htmlvalidate.json)
# The regression gate: reruns every text step for all seven Acts; content/ and extracted/ must come out as committed:
pip install -r scripts/requirements.txt && sh scripts/gate.sh
# Pages that differ between two builds (the base built in a worktree; see the script's docstring); --allow names the pages a change may touch:
python3 scripts/dist_diff.py ../base/dist dist --allow '^cpc/'
# … and with a change every page shares set aside (a regex; e.g. the title's button since PR AE):
python3 scripts/dist_diff.py ../base/dist dist --mask '<div class="act-menu act-menu--bar">.*?</div>'
# … and against a base built before the formatting: format it the same way first
node scripts/format_dist.mjs ../base/dist
npx astro preview --port 4321  # serve dist/
# The special Acts' text gate (acts/*.json), and one Act's text (then read extracted/<id>/split-report.txt):
sh scripts/gate_special.sh
python3 scripts/build_text.py mva
# Text pipeline steps 3–5, always together and in this order, for bnss and crpc:
python3 scripts/split_sections.py bnss && python3 scripts/review_words.py bnss --apply && python3 scripts/review_sheets.py apply bnss
# Section pairing from the two texts (BNS ↔ IPC); hand decisions in extracted/mapping/bns-ipc-decisions.csv:
python3 scripts/pair_sections.py bns ipc
# Word diff of new sections against their old pairs, for writing changes.csv lines (reads only):
python3 scripts/diff_pair.py bns ipc 100-125
# The CPC: steps 3-5 also split and review the First Schedule's rules (--part rules):
python3 scripts/split_sections.py cpc && python3 scripts/review_words.py cpc --apply && python3 scripts/review_sheets.py apply cpc && python3 scripts/review_words.py cpc --apply --part rules && python3 scripts/review_sheets.py apply cpc --part rules
# The CPC's Appendices (forms) and the उपाबंध, then their review (--part forms):
python3 scripts/split_forms.py cpc && python3 scripts/review_words.py cpc --apply --part forms && python3 scripts/review_sheets.py apply cpc --part forms
# The CPC's second copy, compared word for word with the site's text (reads only); verdicts in extracted/cpc/copies-checked.csv, rules-copies-checked.csv and forms-copies-checked.csv:
python3 scripts/compare_copies.py cpc && python3 scripts/compare_copies.py cpc --part rules && python3 scripts/compare_copies.py cpc --part forms
# The CPC's rules against the edition's own rule list (reads only): extracted/cpc/rules-check.txt
python3 scripts/check_rules.py cpc
# The MCP connector: export its data from the site's (after npm ci), test it against the built site, bundle it without deploying:
node scripts/export_mcp.mjs && cd mcp && npm ci && SITE_DIST=../dist npm test && npm run check
# The AI सहायक's Worker: tests (connector and Gemini faked) and bundle; end to end locally (docs/ASSISTANT.md, "Trying it"):
cd ask && npm ci && npm test && npm run check
# The pamphlets: build print/out/*.pdf, then check their sizes and read their QR codes back:
cd print && npm ci && npm run build && npm run check
# … and serve it locally, then call every tool over HTTP:
npx wrangler dev   # in mcp/; then: NO_PROXY=localhost node test/smoke.mjs
# The suggestions, after a build: the file's size, the queries, every suggestion's page and clause:
node --test src/lib/suggest.test.ts
# Word and phrase links: the report of every definition and link (read its diff), then, after a build, every link in the text checked:
node scripts/terms_report.mjs && node scripts/check_term_links.mjs
# Browser checks: Playwright is installed globally, with Chromium in /opt/pw-browsers
NODE_PATH=$(npm root -g) node my-check.js
```

## Rules

- Fix a word, or a title, through `extracted/<act>/decisions.csv`, then rerun steps 3–5 (a special Act: `extracted/<id>/fixes.csv`, then `build_text.py`; a wrong glyph in its table, `scripts/glyphs/<font>.tsv`, after checking it on a glyph sheet). Never edit `content/<act>/` JSON by hand: the next run undoes it. Before changing a script, steps 3–5 must reproduce `content/` exactly (no `git diff`).
- Official sources only. No text from private publishers.
- The "what changed" lines (`content/mapping/changes.csv`):
  - are our own Hindi, written by comparing the two texts;
  - BPRD's comparison table is only a checklist: it is someone's copyrighted work, and it is not always right (it misses BNSS 242);
  - the CrPC copy is from about 2016, before the 2018 amendment, so a provision that amendment added can look new in the BNSS when it is not.
- Hindi on the site; English in code, comments and docs.
- The built HTML stays readable and valid, as advocate1's always was (the user's wish): `astro.config.mjs` formats every page after the build (`src/lib/format-html.mjs`, js-beautify), JS is left unminified and CSS minified, and `npm run check:html` must pass. A layout change that needs an inline style or a new ARIA name must still pass it.

## Project checklist

@docs/STATUS.md
