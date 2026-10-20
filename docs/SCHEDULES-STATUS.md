# Schedules: where the work stands (handoff, 20 Oct 2026)

Branch `claude/exciting-carson-b894rn`, draft PR manzill-surolia/advocate#1 (into `claude/upbeat-tesla-rm4vy8`, the branch that deploys).

## Done and committed

### Second Schedule (forms)

Both Acts' forms are finished: 58 BNSS forms, and 57 CrPC forms (1–56 and 44क).

- **Files:** `content/<act>/forms/<n>.json`, with the order in `content/<act>/schedule-2.json`.
- **Pairing:** `content/mapping/forms.csv` pairs the forms (57 pairs). BNSS form 1 is new.
- **Review:** every doubtful word was checked against the PDF. The decisions are in `extracted/<act>/forms-decisions.csv`.

Pipeline, in this order (seconds):

```sh
python3 scripts/split_forms.py bnss && python3 scripts/split_forms.py crpc
python3 scripts/pair_forms.py
python3 scripts/review_words.py bnss --part forms --apply   # and crpc
python3 scripts/review_sheets.py apply bnss --part forms    # and crpc
```

OCR, already done and committed: `ocr_pages.py --layout form`. See `scripts/ocr_all.sh`.

### First Schedule (classification of offences)

Both Acts are finished: BNSS 465 rows and CrPC 453, plus Part II.

- **Files:** `content/<act>/schedule/<pdf page>.json`, with the order and titles in `content/<act>/schedule-1.json`.
- **File format:** each file is shaped like a section. The first page has the explanatory notes as `text_hi`, and the rows are in `tables`. A row is `[section, offence, punishment, cognizable, bailable, court]`. A one-cell row is an IPC chapter heading (CrPC only).
- **Review:** every flagged word and number was checked against the PDF. The decisions are in `extracted/<act>/schedule-decisions.csv`.

Pipeline (seconds; the OCR is already done):

```sh
python3 scripts/split_schedule.py bnss                         # and crpc
python3 scripts/review_words.py bnss --part schedule --apply   # and crpc
python3 scripts/review_sheets.py apply bnss --part schedule    # and crpc
```

OCR, already done and committed: `scripts/ocr_schedule.py <act>` (slow, about 30 min per Act). `--measure` re-measures the word widths only.

### Checks run

- **Reproducibility:** all three pipelines (sections, forms, schedule) reproduce the committed `content/` exactly. The section files are unchanged by this work.
- **Width decisions:** the cognizable/bailable entries decided by width were spot-checked against the PDF (15 of 15 correct).

## Not done yet: the site

The site code is written but has never been built or viewed. It was committed as work in progress.

### Written

- `src/lib/data.ts`:
  - types `Form`, `SchedulePage`, `Schedule`
  - `acts[id].forms` and `acts[id].schedule`
  - `formCounterparts`, `formsCiting`, `formOf`, `formPath`, `schedulePath`, `formPages`, `formLabel`
- `src/components/FormText.astro`: renders a form. Tabs in the text lay a line out: `"\tX"` at the right, `"\tX\t"` centred, `"A\tB"` at the left and the right. "……" is shown as a blank.
- `src/components/OldFormRail.astro`: the paired form of the other Act, in the right column.
- `src/pages/[act]/forms/[form].astro`: the form page (`/bnss/forms/2/`).
- `src/pages/[act]/schedule-1.astro`: the First Schedule page (`/bnss/schedule-1/`). It has one table per part, a filter (a number matches column 1, sub-rows included), PDF page markers and footnotes.
- `src/components/SectionMeta.astro`: now takes a form too, and links the forms that cite a section (prop `number`).
- `src/components/ChapterNav.astro`: two groups after the chapters, "प्रथम अनुसूची" (its parts) and "द्वितीय अनुसूची — प्ररूप" (lazy-loaded).
- `src/pages/data/[act].json.ts` and `src/scripts/nav.ts`: the forms group's data. Items carry `h` (path) and `s` (label).

### Still to do

1. **Build.** Run `npm install && npm run build` and fix the errors. Likely spots:
   - JSON import types in `data.ts`.
   - The `<>` fragments inside `.map` in `SectionMeta` and `schedule-1.astro`.
   - The `section={{ verified, source }}` prop in `schedule-1.astro`.
2. **CSS** in `src/styles/advocate.css`, all of it still to write:
   - Form rows: `.form-right`, `.form-centre`, `.form-split` (flex, space-between), and `.blank`.
   - `.form-see`, `.forms-cited`.
   - `.schedule-filter` input.
   - `.schedule-table`: 6-column widths, `.page-mark` and `.group-row` rows.
   - Phone width: below about 700px, show each row as a stack using `td::before { content: attr(data-label) }`.
3. **`src/components/ActHome.astro`:**
   - After the chapters, add `<section id="schedule-1">` (a card per part, linking to `/<act>/schedule-1/#part-N`).
   - Add `<section id="schedule-2">` with a card per form, showing the cited section and the paired form. The form pages link to `#schedule-2`.
   - Add a forms stat.
4. **`src/pages/sitemap.xml.ts`:** add `schedulePath(act)` and every `formPath`.
5. **Check in a browser.** Use Playwright (Chromium at `/opt/pw-browsers`). Check `/bnss/schedule-1/`, `/bnss/forms/2/`, `/crpc/forms/1/` and `/bnss/63/` (it should link प्ररूप 2):
   - desktop and 375px wide
   - no horizontal page scroll
   - the rail groups open
   - the filter works
6. **Docs.**
   - `README.md`: update Status (Schedules on the site) and Content format (forms, schedule).
   - `docs/TEXT-PIPELINE.md`: add the forms and schedule steps and results rows, and remove "The Schedules" from "Not done yet".
   - Then delete this file.
7. **PR.** Push, update PR #1's description, and mark it ready when CI (the deploy workflow) is green.

## Things to know

- **Tesseract** is not in a fresh container. Install it with `apt-get install -y tesseract-ocr tesseract-ocr-hin tesseract-ocr-eng`. The best models are downloaded to `build/tessdata_best` (see `scripts/ocr_all.sh`). This is only needed to re-run OCR.
- **Review tools:** `review_sheets.py make <act> --part forms|schedule` makes crop sheets in `build/review/` and needs Playwright installed globally (`npm root -g`). Decisions are rows of `section,review_word,word,correct`. A word is replaced only as a whole word, and a number only as a whole number.
- **Kept as printed** (source typos): CrPC "अजमातीय" (p147), "हुएवह" (p144), "मृत्य", "अभिप्रात", "इसके अनुसार के" (p138), "बल्वा", BNSS "कारगार" (form 16), CrPC footnote "अधिनियम सं० 5" (form 35, text layer says 5).
