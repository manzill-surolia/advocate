# Adding an Act: checklist and rules

Read this before any work that adds an Act, its pairing or its change lines. It was written on 2026-10-22, before the Indian Evidence Act, 1872 (id `iea`) and the Bharatiya Sakshya Adhiniyam, 2023 (id `bsa`) were added. The same rules hold for every Act added later (CPC, MV Act …): read `bsa`/`iea` as the new and old Act's ids.

These rules come from how the BNSS/CrPC and BNS/IPC were done (PRs #1–#8), so that each new Act matches them.

## 1. The project checklist

The live checklist is [STATUS.md](STATUS.md), and CLAUDE.md loads it into every session. Every plan ends with a full copy of it. As of 2026-10-22:

```text
CrPC→BNSS: ✅ text, sections (534/531), Schedules, forms, 524 pairs, 541 change lines, site; ✅ "कया" (PR #8)
           ⬜ proofreading 0/534, 0/531 · ⬜ checking the 541 lines · ⬜ newer CrPC copy (2018 amendment)
IPC→BNS:   ✅ texts (570/358), site, 543 pairs (PR #6), 388 change lines + 19 OCR fixes (PR #7)
           ⬜ checking pairing and lines · ⬜ proofreading 0/358, 0/570 · ⬜ First Schedule offence links
IEA→BSA:   ✅ PDFs: source/bsa/H2023-47.pdf (Gazette, 61 pp, no Hindi text layer);
              "Indian Laws/भारतीय सा᭯ य अिधिनयम, 1872.pdf" (46 pp, damaged text layer like CrPC/IPC)
           ⬜ A. BSA text + pages · ⬜ B. IEA text + pages · ⬜ C. pairing · ⬜ D. change lines · ⬜ proofreading
CPC 1908 (unchanged): ✅ PDF · ⬜ OCR, sections, Orders/Rules, pages
MV Act 1988: ✅ PDF · ⬜ OCR, 2019 amendments, pages · Income Tax: ⬜ no PDF, ⚠️ 2025 Act replaced 1961
Site-wide: ✅ handover, checklist in context, any-number-of-Acts catalogue (bsa/iea ids exist in
           src/lib/data.ts; IEA's savings line points to BSA §170), grouped switcher · ⬜ AI assistant backend
```

Work in stages, with one draft PR each. The user merges each before the next starts:
- **A.** New Act text and site pages.
- **B.** Old Act text and site pages.
- **C.** Pairing:
  - run `scripts/pair_sections.py bsa iea` → `content/mapping/bsa-iea.csv`;
  - hand decisions go in `extracted/mapping/bsa-iea-decisions.csv`, each with a reason;
  - finish at "open flags: none".
- **D.** Change lines:
  - use `scripts/diff_pair.py bsa iea`;
  - write a `bsa,<n>` row for every new section, and an `iea,<n>` row for every old section the new Act dropped.

## 2. Do not touch existing records

- **Never modify:**
  - `content/{bnss,crpc,bns,ipc}/`;
  - `content/mapping/{bnss-crpc,bns-ipc,forms}.csv`;
  - existing rows of `content/mapping/changes.csv`;
  - existing rows of any `extracted/*/decisions.csv`;
  - `extracted/mapping/bns-ipc-decisions.csv`.
  
  Only add rows or files for the new Acts.
- **If you find an error in an existing record:** stop, and show the user the evidence (a PDF crop and the current text). Add a ⚠️ line to STATUS.md. Fix it only if the user explicitly says so, in its own commit or PR.
- **Shared scripts** (`ocr_pages.py`, `split_sections.py`, `review_*.py`, `pair_sections.py`, `diff_pair.py`): gate any change to the new Act. Steps 3–5 for `bnss`, `crpc`, `bns` and `ipc` must reproduce `content/` byte for byte (empty `git diff`), both before and after the change.
- **No layout, style or component changes** unless the user asks. On `/about/`, only add the new Acts' source, pairing and change-line bullets, in the same style as the BNS/IPC ones.

## 3. Consistency: do it the way the BNS/IPC were done

Read [TEXT-PIPELINE.md](TEXT-PIPELINE.md) first.

- **Sources:**
  - official PDFs only, nothing from private publishers;
  - copy the old Act's PDF byte for byte into `source/<id>/` (as for the IPC).
- **OCR:**
  - **A Gazette Act** (BSA): read it as the BNS/BNSS were. Check the gutters first, then use `--layout gazette --columns …`.
  - **A Legislative Department copy** (IEA): read it as the IPC/CrPC were. OCR it, place numbers from the text layer by position, and use `--erase-markers` for footnote markers.
  - **Doubtful words:** two readings, then `review_sheets.py make/decide/apply` into `extracted/<act>/decisions.csv`, using whole phrases.
- **Titles and section list:**
  - check every title by eye against a crop, because margin headings have no second reading;
  - check every number is present and lettered runs are complete (the IEA has lettered sections, such as 65A/65B, 53A, 114A);
  - handle footnotes as for the IPC.
- **Scans the BNS taught us**, to run on every new Act:
  - "धारा N" with N above the last section;
  - references with a 4 that the counterpart cites with a 1;
  - "कक कक" or "***ु" omission marks;
  - empty or broken brackets: "()", "(0", "(॥)".
- **Scans the sanity check taught us** (PR #15), to run on every new Act:
  - clause labels read as words: "(को", "(खो", "(गो" for (क), (ख), (ग). If the slip also joined the clause to the one before, fix it with `line_fixes`, so the paragraph break comes back;
  - roman numerals read as letters ("(फ)", "(व)" for (ii), (iii)): check every run of (i), (ii) … and (क), (ख) … for gaps;
  - "*" glued to a word, for an opening “; a straight " for ”; "है,”" for "है,—";
  - in a Word-made PDF, a footnote marker read as a quote: "“[" before an amendment bracket;
  - doubled marks (",,", ",.", "। ।", "—-"), a paragraph that starts with punctuation, "|" for "।";
  - a line OCR read twice (two lines a few points apart).
  
  Crop each in the PDF before fixing: some are printed so (IPC §40 "223,,", CrPC First Schedule "। ।").
- **Printed slips:**
  - keep them as printed;
  - list them in TEXT-PIPELINE.md, "Choices about the printed text";
  - name a slip of meaning in the change line.
- **Pairing:**
  - same method and report as BNS↔IPC;
  - cross-check against a list of well-known pairs written down first, documented as "general knowledge, not a source";
  - BPRD's BSA–IEA table is only a checklist, if the user uploads it (bprd.nic.in is blocked here).
- **Change lines**, our own Hindi in exactly the BNSS/BNS wording:
  - "कोई सारभूत बदलाव नहीं।" when only wording or numbering changed;
  - "…; बाकी प्रावधान वही।" after a change;
  - "पुरानी धारा X और Y मिलाकर एक धारा बनी" for a merge;
  - "नई धारा: …" for a new section;
  - for a dropped old section, why it went.
  
  Check every number (imprisonment, fine, age, days) in both texts.
- **Docs, in every PR:**
  - STATUS.md;
  - HANDOVER.md (Now / In progress / Next / gotchas / session log);
  - the TEXT-PIPELINE.md results table and notes;
  - the `/about/` bullets.

## 4. Sample and sanity checks before every PR

Report the results in the PR body.

- **Determinism:** run the stage's scripts twice; the second run gives no diff.
- **Samples against the PDF** (crop and look):
  - text stages: at least 15 sections, including the first, the last, the longest, one with a table, ones with illustrations, provisos and explanations, a lettered section, and 5 at random;
  - pairing: at least 20 pairs, including every merge and split;
  - change lines: at least 25 lines re-read against both texts, including every line with a number.
- **Counts:** sections, chapters, titles and footnotes, against the PDF's own list.
- **Existing records untouched:**
  - `git diff <base> --stat -- content/bnss content/crpc content/bns content/ipc content/mapping/bnss-crpc.csv content/mapping/bns-ipc.csv content/mapping/forms.csv extracted/bnss extracted/crpc extracted/bns extracted/ipc` prints nothing;
  - `git diff <base> -- content/mapping/changes.csv | grep -c '^-[^-]'` prints 0.
- **Build:** run `npm run build` (2117 pages now, plus the new Act's pages). Build the base in a worktree and diff `dist/`. The only pages that may differ:
  - the new Act's folders;
  - the expected shared pages: the switcher, `/about/`, `/404/`, the sitemap;
  - in stages C–D, the bsa/iea section pages.
  
  Every bnss, crpc, bns and ipc page must be byte-identical.
- **Browser** (Playwright, `NODE_PATH=$(npm root -g)`):
  - pages: the Act home, 5 sections, `/about/`;
  - light and dark (set localStorage `advocate-theme`), at 1920, 1280 and 390 px;
  - the counterpart card sits in the right panel at 1920 px;
  - no console errors, no sideways scroll.
  
  Send the user 1920 px screenshots.
