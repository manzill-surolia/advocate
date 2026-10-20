# OCR test: BNSS Hindi PDF, 5 pages (October 2026)

## Why OCR
`source/bnss/H2023-46.pdf` (from BPRD) is the official Hindi text, but it was made with "Microsoft Print to PDF":
- **Its text layer holds no Hindi.** Extraction returns 0 Devanagari characters, only some digits and punctuation.
- **The embedded fonts can't be decoded either.** They are throwaway Windows subsets.
- **Re-downloading probably won't help.** The file name follows India Code's own naming (`H2023-46`), so India Code most likely serves the same file. That couldn't be checked: this environment blocks gov.in sites.

So the searchable text has to be made from the page images.

## Method
1. **Reading A: Tesseract OCR**, done by `scripts/ocr_pages.py`.
   - Hindi model: `tessdata_best`. Pages rendered at 400 dpi.
   - The body, left margin (Act citations) and right margin (section headings) are cropped and read separately.
2. **Automatic repairs**, for errors Tesseract makes on every page of this font:
   - **The digit "1" is dropped:** `172` → `72`, `धारा 164` → `धारा 64`, `(1)` → `(|)`.
     - Fix: every number is re-read from 4 tight crops with a digits-only pass.
     - A change is accepted only if 3 of 4 crops agree (all 4 for a 1 inside a number) and the change only adds 1s.
   - **Roman clause numbers** `(i)`, `(ii)` are taken from the PDF's own text layer, where they are exact.
   - **Half-द read as `दू`:** `दूवारा` → `द्वारा`, `विरुदूध` → `विरुद्ध`, `लेखबदूध` → `लेखबद्ध`.
   - **Smaller fixes:**
     - `संज्रेय` → `संज्ञेय`
     - `मैं` → `में` (kept on lines with `हूं`, as in the forms)
     - zero-width joiners removed, because they break search
     - stray dots and `|` → `।`
   - Every repair is logged in `page-NNN.fixes.txt`.
3. **Reading B: my own transcription** of each page image, typed independently (`page-NNN.read.txt`).
4. **Word-by-word comparison** by `scripts/compare_readings.py`.
   - Where A and B agree, the word is taken as correct.
   - Each disagreement was checked against a zoomed image, and the result is the resolved text `page-NNN.final.txt`.
   - Disagreements stay listed in `page-NNN.flags.txt` for you to confirm.

## Test pages
| PDF page | Gazette page | Content |
|---|---|---|
| 1 | 155 | Title, enactment formula, section 1 |
| 5 | 159 | Sections 3 (end) – 7, clauses `(i)`–`(iv)` |
| 71 | 225 | Sections 165 (end) – 166, proviso and explanation |
| 73 | 227 | Sections 172 – 173 (FIR), chapter 13 heading, long cross-reference lists |
| 240 | 394 | First Schedule, 6-column offence table |

## Results
| Page | Words | Raw OCR, character accuracy | After automatic repairs | Readings disagree | Real errors left after repairs |
|---|---|---|---|---|---|
| 1 | 154 | 97.15% | 98.64% | 3 | chapter/section number "1" missing, `संसद्` halant, anusvara |
| 5 | 429 | 98.20% | **100.00%** | 0 | none |
| 71 | 587 | 98.56% | **99.96%** | 1 | `भेंग` → `भंग` |
| 73 | 531 | 98.65% | **99.96%** | 1 | `:` → `;` |
| 240 (table) | 476 | — | 99.4% of words correct* | 3 | 2 row numbers (`20(ख)` → `210(ख)`), one `1 मास` |

\* OCR reads a table line straight across all six columns, so in-order accuracy doesn't apply. The words themselves are 99.4% right. The table needs its rows and columns rebuilt from word positions; this test did that by hand.

**What this means:**
- **Section pages are very accurate.** On pages 5, 71 and 73, repaired OCR got 1,545 of 1,547 words right, and both remaining errors were caught by the second reading.
- **Without the repairs it would have been dangerous.** Raw OCR gets about 98% of characters right, but its errors are concentrated in numbers: section numbers, `धारा` cross-references, `(1)`. That is the worst place for errors in a legal text, and why the repairs matter.
- **Every disagreement was a Tesseract error.** On re-checking, my reading matched the image in all of them.
- **Limitation:** an error both readings make identically would not be caught. None was found, but 5 pages is a small sample. You remain the final check.

**Source defect found:** on page 1 the official PDF itself prints a stray `ps` in "उपान्तरों **ps** सहित". The final text drops it, and it is flagged for you to confirm.

**Section headings:** the right-margin headings came out clean ("संज्ञेय मामलों में सूचना ।", "व्यावृत्ति ।", "प्रादेशिक खंड ।"). These become the section titles in the website index.

## What the full BNSS run looks like
| Part | PDF pages | Approach |
|---|---|---|
| Sections 1–531 | 1–221 | OCR + repairs, a second reading of every page, and a split into one file per section. Section numbers are checked to run 1 → 531 without gaps. |
| First Schedule (offence table) | 222–261 | Same, plus rebuilding table rows and columns from word positions, and checking row numbers run in sequence (this catches `20(ख)` → `210(ख)`). |
| Second Schedule (forms) | 262–319 | OCR + repairs; kept as preformatted text with blanks (`........`). |

**Estimated effort:**
- **Machine time:** about 20 seconds a page, so about 2 hours for all 319 pages.
- **My second reading:** all 221 section pages, done in batches.
- **Your proofreading:** only the flagged words, about 1–3 per page, or roughly 300–500 flags at 20–30 seconds each. **That is about 3–5 hours**, instead of the 40–80 hours of full proofreading estimated in `docs/ASSESSMENT.md`. Tables and forms add a few more hours of checking.

**Same pipeline for the CrPC:** once the Hindi CrPC 1973 PDF is uploaded, first check whether it has a real text layer. If not, run this pipeline (the margin bounds in `scripts/ocr_pages.py` may need adjusting for its layout).

## Files
`extracted/bnss/test/page-NNN.*`:

| File | What it holds |
|---|---|
| `ocr.txt`, `ocr.tsv` | raw Tesseract body text, and words with confidence scores |
| `fixed.txt`, `fixes.txt` | text after automatic repairs, and the list of repairs |
| `margin.txt` | left/right margin text (citations, section headings) |
| `read.txt`, `read.margin.txt` | my independent transcription |
| `diff.txt` | every disagreement between the two readings |
| `final.txt` | resolved, searchable text |
| `flags.txt` | what you should confirm against the PDF |

## How to re-run
Needs `tesseract-ocr` 5.x with Hindi (`apt-get install tesseract-ocr tesseract-ocr-hin`). For best accuracy, use `hin.traineddata` and `eng.traineddata` from https://github.com/tesseract-ocr/tessdata_best, passed with `--tessdata-dir`.

```sh
python3 scripts/ocr_pages.py source/bnss/H2023-46.pdf extracted/bnss/test 1 5 71 73 --tessdata-dir ~/tessdata_best
python3 scripts/ocr_pages.py source/bnss/H2023-46.pdf extracted/bnss/test 240 --layout full --tessdata-dir ~/tessdata_best
python3 scripts/compare_readings.py extracted/bnss/test 1 5 71 73 240
```
