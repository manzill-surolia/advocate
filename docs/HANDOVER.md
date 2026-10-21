# Handover

The live state of the work, so the next session can pick it up. Rewrite **Now**, **In progress** and **Next** at every handover, and add a line to the session log. The rules are in [CLAUDE.md](../CLAUDE.md); the project checklist is [STATUS.md](STATUS.md).

## Now (2026-10-21)

- **Live:** BNSS 2023 and CrPC 1973 in Hindi: all sections, both Schedules, the forms.
- **Right rail** (PR #2, merged):
  - the counterpart card with its change line (`content/mapping/changes.csv`);
  - the AI assistant placeholder;
  - rails 1.5× CCAF's width.
- **Base branch:** `claude/upbeat-tesla-rm4vy8`.

## In progress

- **Branch:** `claude/gallant-bardeen-bpe75i`.
- **PR:** [#3](https://github.com/manzill-surolia/advocate/pull/3) "Fix four OCR slips; add session handover files" (draft, waiting for review).
- **Plan:**
  - ✅ Restart the branch from the base; check that steps 3–5 reproduce `content/` (zero diff).
  - ✅ Check the four slips against the PDF pages (BNSS pp. 220–221, 61, 65; CrPC p. 14).
  - ✅ BNSS 530, 146 and 155 titles: four rows in `extracted/bnss/decisions.csv`.
  - ✅ CrPC 41D: the PDF prints the old §41(2) after 41D, so the text stays as printed, with `NOTE_41D` (`scripts/split_sections.py`).
  - ✅ Rerun steps 3–5: the diff touches only those four sections.
  - ✅ `CLAUDE.md`, this file, and the checklist in `docs/STATUS.md`.
  - ✅ Build, check the four pages in a browser, open the PR.
  - ⬜ Merge PR #3 (the user's call). Then restart this branch from the base for the next change, and move this block into the session log.

## Next

Nothing is chosen yet. Ask the user, offering these candidates from [STATUS.md](STATUS.md):
- **BNS ↔ IPC.** Needs `src/lib/data.ts` to handle more than two Acts first. The IPC text is in the Kruti Dev font: convert it, don't OCR it.
- **AI assistant backend.** Claude API behind a Cloudflare Worker. The panel's entry point is `window.advocateAssistant.addMessage()` in `src/scripts/assistant.ts`.
- **Proofreading workflow** (`extracted/<act>/verified.csv`), and checking the change lines.

## Gotchas

- **Steps 3–5 run together.** A decision that inserts a word (BNSS 530) would insert it twice if `review_sheets.py apply` ran again without step 3.
- **`decisions.csv` corrects titles too.** Use a whole phrase as the word, so it can't match the section's text.
- **BNSS margin headings can start at the foot of the previous page** (530). A scan of every title found no other case.
- **Diff-based checks hide number words.** A word-diff of the two Hindi texts drops short swaps; keep number words ("छह" → "तीन") visible. This is how BNSS 242 and 417 were caught.
- **No type checker.** `astro check` isn't installed (it would need `@astrojs/check`); `npm run build` is the check.
- **Browser checks:** `NODE_PATH=$(npm root -g) node script.js`, with `chromium.launch()`. No install needed.
- **PDF pages:** `pdftoppm -r 110 -f N -l N -png source/bnss/H2023-46.pdf out` renders a page to look at.

## Session log

| Date | Session | Work | PR |
|---|---|---|---|
| 2026-10-19/20 | earlier sessions | OCR, sections, Schedules, forms, verified badge, `/about/` | #1 |
| 2026-10-21 | https://claude.ai/code/session_01B9jp4AFpYrC9ifVN1PzvJB | Right rail, change lines, assistant placeholder, rails 1.5× | #2 (merged) |
| 2026-10-21 | https://claude.ai/code/session_01B9jp4AFpYrC9ifVN1PzvJB | Four OCR slips, `CLAUDE.md`, this handover file | #3 |
