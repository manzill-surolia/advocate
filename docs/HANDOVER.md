# Handover

The live state of the work, so the next session can pick it up. Rewrite **Now**, **In progress** and **Next** at every handover, and add a line to the session log. The rules are in [CLAUDE.md](../CLAUDE.md); the project checklist is [STATUS.md](STATUS.md).

## Now (2026-10-21)

- **Live:** BNSS 2023 and CrPC 1973 in Hindi: all sections, both Schedules, the forms, the right rail (PRs #1–#3).
- **Base branch:** `claude/upbeat-tesla-rm4vy8`.
- **Chosen item:** IPC 1860 → BNS 2023, in steps:
  1. ✅ Any number of Acts in `src/lib/data.ts`; the switcher grouped into "नया" / "पुराना".
  2. ✅ The BNS text, through the same pipeline as the BNSS, and its pages. Its counterpart card says "आईपीसी से मिलान जल्द".
  3. ⬜ The IPC text, the BNS ↔ IPC pairing from BPRD's table, the change lines.

## In progress

- **Branch:** `claude/eager-goodall-2mp05p`.
- **PR:** [#4](https://github.com/manzill-surolia/advocate/pull/4) "Acts as a catalogue; grouped switcher; the BNS on the site" (draft). Steps 1 and 2 above, plus BNSS §216's title (the splitter had cut it short).
  - ✅ Build: 1546 pages (the base's 1187, plus 358 BNS sections and `/bns/`). Every other page that differs is explained (§216's title, the switcher, `/about/`, `/404/`, the sitemap).
  - ✅ Steps 3–5 for bnss and crpc: the only content changes are §216's title and one proofreading flag in BNSS §125.
  - ⬜ Merge (the user's call).

## Next

1. **IPC text.** The official PDF is `Indian Laws/भारतीय दंड संहिता, 1860.pdf` (Legislative Department, August 2023, 100 pages). Asked the user for its download URL.
   - Copy it to `source/ipc/` (git stores it once) and record it in `source/README.md`.
   - Same layout as the CrPC PDF (one column, footnotes at the foot; ink 72–546 pt), and its text layer is damaged the same way. So: `ocr_pages.py --layout plain --digits-from-layer`, then generalise `split_crpc` into a function of the Act (it reads `ACTS["crpc"]` directly in four places, and the CrPC's 2016/2018 notes must stay CrPC-only).
   - Lettered sections (120क, 376कख, 498क) get Latin ids, as the CrPC's do.
2. **Pairing.** Ask the user to upload BPRD's "COMPARISON SUMMARY BNS to IPC" (https://bprd.nic.in/uploads/pdf/COMPARISON%20SUMMARY%20BNS%20to%20IPC%20.pdf) to `source/mapping/`. Then `scripts/parse_mapping.py` for it → `content/mapping/bns-ipc.csv`; the site picks the file up by its name.
3. **Change lines** for the BNS in `content/mapping/changes.csv`.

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
- **Gazette margins differ by Act.** The BNS's body runs 144–497 pt and the BNSS's 128–470; check the gutters (blank columns of the page image) before reading a new Gazette Act, then pass `--columns`.
- **Margin headings have no second reading.** Check every title by eye: crop each heading beside its title (the BNS had 27 wrong of 358).
- **"मिलता-जुलता" crops can show the wrong line.** They have no position, so `review_sheets.py make` crops the first line holding the word or the suggestion. Crop the line with the exact word before deciding.
- **The BNS prints some slips:** "रूपए", "पुरूष", "विरूद्ध" and others. Zoom in (`pdftoppm -r 400`) before calling रु/रू; they are kept as printed (TEXT-PIPELINE.md).
- **Blocked hosts:** indiacode.nic.in, legislative.gov.in, bprd.nic.in and bprd.mha.gov.in are blocked by this environment's network policy. The user uploads those files.

## Session log

| Date | Session | Work | PR |
|---|---|---|---|
| 2026-10-19/20 | earlier sessions | OCR, sections, Schedules, forms, verified badge, `/about/` | #1 |
| 2026-10-21 | https://claude.ai/code/session_01B9jp4AFpYrC9ifVN1PzvJB | Right rail, change lines, assistant placeholder, rails 1.5× | #2 (merged) |
| 2026-10-21 | https://claude.ai/code/session_01B9jp4AFpYrC9ifVN1PzvJB | Four OCR slips, `CLAUDE.md`, this handover file | #3 (merged) |
| 2026-10-21 | https://claude.ai/code/session_01CNrwNNvm3DhxTMDNkyKqUw | BNS ↔ IPC begins: Act catalogue, grouped switcher; the BNS read, reviewed and on the site; BNSS §216's title; official IPC PDF checked | #4 |
