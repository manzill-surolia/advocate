# Handover

The live state of the work, so the next session can pick it up. Rewrite **Now**, **In progress** and **Next** at every handover, and add a line to the session log. The rules are in [CLAUDE.md](../CLAUDE.md); the project checklist is [STATUS.md](STATUS.md).

## Now (2026-10-21)

- **Live:** BNSS 2023 and CrPC 1973 in Hindi: all sections, both Schedules, the forms, the right rail (PRs #1–#3).
- **Base branch:** `claude/upbeat-tesla-rm4vy8`.
- **Chosen next item:** IPC 1860 → BNS 2023. The plan, in order:
  1. Any number of Acts in `src/lib/data.ts`, and the switcher grouped into "नया" / "पुराना" (PR A, this branch).
  2. The BNS text, through the same pipeline as the BNSS, and its pages (PR B). It goes live before the IPC; its counterpart card says "आईपीसी से मिलान जल्द".
  3. The IPC text (OCR, numbers from the text layer, as the CrPC), the BNS ↔ IPC pairing from BPRD's table, and the change lines.

## In progress

- **Branch:** `claude/eager-goodall-2mp05p`.
- **PR A:** "Acts as a catalogue; switcher grouped into नया / पुराना" (draft).
  - ✅ `data.ts`: catalogue of six Acts; live ones found by `import.meta.glob` over `content/*/`; `pairOf()`, `actOf()`, `isPaired()`; Schedules and forms optional.
  - ✅ Components and pages no longer assume two Acts (`ActHome`, `ActStats`, `Counterpart`, `ChapterNav`, `schedule-1`, `sitemap`, `404`, `/data/<act>.json`).
  - ✅ Switcher groups; BNS, BSA, IPC, Evidence Act greyed "जल्द".
  - ✅ Build: outside the switcher, every page, the sitemap and `/data/*.json` are byte-identical to the base's.
  - ⬜ Merge (the user's call).
- **PR B (BNS text):**
  - ✅ OCR of all 145 pages into `extracted/bns/pages/` (about 10 minutes with 4 jobs; not committed yet).
  - ⬜ `scripts/split_sections.py`: add `bns` (pages 1–145, last 358, page offset 8), generalise `split_bnss` into `split_gazette`, and read the centred sub-headings inside chapters ("उपहति के विषय में") as chapter parts. Gate: steps 3–5 for bnss and crpc still give zero `git diff`.
  - ⬜ `review_words.py bns --apply`, `review_sheets.py make bns`, decide each sheet, steps 3–5.
  - ⬜ `deploy.yml` copies `source/bns/H2023-45.pdf` to `public/pdf/bns.pdf`; `/about/` source line; `source/README.md`; `TEXT-PIPELINE.md` results.

## Next

- Finish PR B (above).
- Copy the official IPC PDF from `Indian Laws/` to `source/ipc/` (git stores it once) and record its URL in `source/README.md` (asked the user for it).
- Ask the user to upload BPRD's "COMPARISON SUMMARY BNS to IPC" to `source/mapping/`.

## Gotchas

- **Steps 3–5 run together.** A decision that inserts a word (BNSS 530) would insert it twice if `review_sheets.py apply` ran again without step 3.
- **`decisions.csv` corrects titles too.** Use a whole phrase as the word, so it can't match the section's text.
- **BNSS margin headings can start at the foot of the previous page** (530). A scan of every title found no other case.
- **Diff-based checks hide number words.** A word-diff of the two Hindi texts drops short swaps; keep number words ("छह" → "तीन") visible. This is how BNSS 242 and 417 were caught.
- **No type checker.** `astro check` isn't installed (it would need `@astrojs/check`); `npm run build` is the check.
- **Browser checks:** `NODE_PATH=$(npm root -g) node script.js`, with `chromium.launch()`. No install needed.
- **PDF pages:** `pdftoppm -r 110 -f N -l N -png source/bnss/H2023-46.pdf out` renders a page to look at.
- **Tesseract isn't preinstalled:** `apt-get install -y tesseract-ocr tesseract-ocr-hin`. `scripts/ocr_all.sh` fetches the best models into `build/tessdata_best/`. A Gazette page takes about 15 s.
- **`import.meta.glob` options must be written out in each call:** Vite ignores options passed as a variable or spread, and the glob silently becomes lazy.
- **Blocked hosts:** indiacode.nic.in, legislative.gov.in, bprd.nic.in and bprd.mha.gov.in are blocked by this environment's network policy. The user uploads those files.

## Session log

| Date | Session | Work | PR |
|---|---|---|---|
| 2026-10-19/20 | earlier sessions | OCR, sections, Schedules, forms, verified badge, `/about/` | #1 |
| 2026-10-21 | https://claude.ai/code/session_01B9jp4AFpYrC9ifVN1PzvJB | Right rail, change lines, assistant placeholder, rails 1.5× | #2 (merged) |
| 2026-10-21 | https://claude.ai/code/session_01B9jp4AFpYrC9ifVN1PzvJB | Four OCR slips, `CLAUDE.md`, this handover file | #3 (merged) |
| 2026-10-21 | https://claude.ai/code/session_01CNrwNNvm3DhxTMDNkyKqUw | BNS ↔ IPC begins: Act catalogue, grouped switcher; BNS OCR; official IPC PDF checked | PR A |
