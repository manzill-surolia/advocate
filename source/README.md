# source/: original files

Put the **original, official** files here. Never edit them. The site's text in `content/` is extracted from these, so they are also the proof of where every word came from.

| Folder | What goes in it | Where to get it |
|---|---|---|
| `bnss/` | Bharatiya Nagarik Suraksha Sanhita, 2023 (Act 46 of 2023), **Hindi** text | BPRD (bprd.mha.gov.in), Gazette of India (egazette.gov.in) or India Code (indiacode.nic.in) |
| `crpc/` | Code of Criminal Procedure, 1973 (Act 2 of 1974), **Hindi** text, latest amended version | India Code, or Legislative Department (legislative.gov.in) Hindi publications |
| `mapping/` | BNSS ↔ CrPC correspondence table | BPRD "Comparison summary BNSS to CrPC" PDF (bprd.nic.in), or the MHA/NCRB tables |
| `bns/` | Bharatiya Nyaya Sanhita, 2023 (Act 45 of 2023), Hindi text | BPRD |
| `ipc/` | Indian Penal Code, 1860 (Act 45 of 1860), **Hindi** text, latest amended version | India Code, or Legislative Department Hindi publications |
| `bsa/` | Bharatiya Sakshya Adhiniyam, 2023 (Act 47 of 2023), Hindi text | BPRD |
| `iea/` | Indian Evidence Act, 1872 (Act 1 of 1872), **Hindi** text, latest amended version | India Code, or Legislative Department Hindi publications |
| `cpc/` | Code of Civil Procedure, 1908 (Act 5 of 1908), **Hindi** text, latest amended version | India Code, or Legislative Department Hindi publications |

## Rules

- **Official sources only.** Do not upload text from private publishers (Taxmann, Universal, etc.). Their Hindi translations are copyrighted.
- **Keep the original filename**, or name it like `bnss-2023-hindi-gazette.pdf`. For a file made of several parts, add `-part1`, `-part2`.
- **Note the source URL.** Add a line to the table below so each page on the site can link back to it.
- English versions are welcome too (`bnss-2023-english.pdf`). They help check the Hindi text but are not shown on the site.
- **File size:** GitHub's website upload (Add file → Upload files) takes files up to **25 MB**. Bigger files, like the 76 MB BNSS PDF, must be pushed with git (VS Code or GitHub Desktop), which allows up to 100 MB per file.

## Files uploaded

| File | Act | Source URL | Date downloaded | Text layer |
|---|---|---|---|---|
| `bnss/H2023-46.pdf` | भारतीय नागरिक सुरक्षा संहिता, 2023 (319 pages, Gazette pp. 155–473) | https://bprd.mha.gov.in/page/new_criminal_laws | 2026-10-19 | None. Needs OCR, see [docs/OCR-TEST.md](../docs/OCR-TEST.md) |
| `bns/H2023-45.pdf` | भारतीय न्याय संहिता, 2023 (145 pages, Gazette pp. 9–153) | https://bprd.mha.gov.in/page/new_criminal_laws | 2026-10-19 | None. Read with OCR, as the BNSS |
| `bsa/H2023-47.pdf` | भारतीय साक्ष्य अधिनियम, 2023 (61 pages, Gazette pp. 475–535; pages 60–61 the Schedule) | https://bprd.mha.gov.in/page/new_criminal_laws | 2026-10-19 | None. Read with OCR, as the BNS (`--columns 128 491`) |
| `ipc/ipc-1860-hindi.pdf` | भारतीय दंड संहिता, 1860 (100 pages, made from Word, Aug 2023). A copy of `Indian Laws/भारतीय दंड संहिता, 1860.pdf`, uploaded by the user | https://www.indiacode.nic.in/handle/123456789/4219 (the Act's India Code page; this environment can't reach it) | 2026-10-21 | Present but damaged (see below). Read with OCR |
| `iea/iea-1872-hindi.pdf` | भारतीय साक्ष्य अधिनियम, 1872 (46 pages, made from Word, June 2018). A copy of `Indian Laws/भारतीय सा᭯ य अिधिनयम, 1872.pdf`, uploaded by the user | Not known yet (the user will send it) | 2026-10-21 | Present but damaged, like the CrPC's. Read with OCR, numbers from the layer |
| `cpc/cpc-1908-hindi.pdf` | सिविल प्रक्रिया संहिता, 1908 (297 pages, made from Word in 2023, amended up to Act 34 of 2019). A copy of `Indian Laws/CPC_wipo_lex.pdf` (from WIPO Lex), uploaded by the user. **The site's text** | https://www.indiacode.nic.in/bitstream/123456789/2191/2/hH190805.pdf (India Code's Hindi PDF, the user's choice; this environment can't reach it) | 2026-10-23 | Present but damaged (see below). Read with OCR, numbers from the layer |
| `cpc/cpc-1908-hindi-2018.pdf` | The same edition, September 2018 (304 pages, a 7-page contents list first). A copy of `Indian Laws/सिविल प्रक्रिया संहिता, 1908.pdf`, uploaded by the user. **The second reading** | — | 2026-10-23 | Present but damaged. Read with OCR, only to compare |
| `crpc/crpc_1973_in_hindi.pdf` | दण्ड प्रक्रिया संहिता, 1973 (207 pages, made from Word, Jan 2017) | https://crpf.mha.gov.in/writereaddata/images/pdf/crpc_1973_in_hindi.pdf | 2026-10-20 | Present but damaged (see below). Needs OCR |
| `mapping/Comparison summary BNSS to CrPC.pdf` | BNSS ↔ CrPC correspondence table, English (38 pages, June 2024; A. K. Yadav, IPS, CAPT Bhopal) | https://bprd.nic.in/uploads/pdf/Comparison%20summary%20BNSS%20to%20CrPC.pdf | 2026-10-20 | Clean. Parsed by `scripts/parse_mapping.py` |

**About the CrPC PDF:**
- **Text layer:** it has one, but it is damaged.
  - The ि vowel sign is stored before its consonant (`िविध` for `विधि`).
  - Conjuncts are split (`पर्िकर्या` for `प्रक्रिया`).
  - Some glyphs are lost entirely (`में` → `म`, `द्वारा` → `ारा`, `व्यक्ति` → `िक्त`).

  So the text is rebuilt with OCR. The pages are a clean digital render, which OCRs well. The text layer still gives exact numbers and clause markers, which OCR misreads in this small type, so those are taken from it.
- **Its own slips:**
  - It doubles the व of "वक्ता" throughout ("अधिववक्ता"); the site shows "अधिवक्ता".
  - It sets षड्यंत्र and प्रथमदृष्ट्या with य़; the site shows the standard spelling.
  - Other typing slips are kept as printed ("दुप्रेरक" in §306). See [docs/TEXT-PIPELINE.md](../docs/TEXT-PIPELINE.md).
- **Edition:** current to about 2014–16.
  - It includes the 2008–09 and 2013 amendments (§41A, §357A, the §154 provisos for women).
  - It **does not** include the Criminal Law (Amendment) Act, 2018. That Act changed, among others, §154's list of offences, §173(1A), §309, §374, §438(4) and §439.
  - It does not include the 2019 change to §1(2) (Jammu and Kashmir).

  Those provisions need a newer official Hindi copy before they can show the final wording in force on 30 June 2024.

**About the mapping:** it is English, but only the section numbers are used, so nothing is translated.
- `scripts/parse_mapping.py` reads the BNSS and CrPC columns by position and writes `content/mapping/bnss-crpc.csv`, with every row kept in `extracted/mapping/rows.tsv` for audit.
- **Result:** all 531 BNSS sections are mapped, in 524 pairs.
  - **9 new sections:** 86, 105, 107, 172, 336, 356, 398, 472, 530.
  - **CrPC sections with no BNSS counterpart:** 8, 10, 16–19, 27, 153, 355, 404.

**About these PDFs:** all three were made with "Microsoft Print to PDF", so their Hindi letters can't be copied or searched (only some digits survive). The searchable text is rebuilt with OCR. When you find an official copy whose Hindi text *can* be selected and copied in a PDF viewer, upload it too. It would save the OCR step.

**About the IPC:** `Indian Laws/भारतीय दंड संहिता, 1860.pdf` (uploaded 2026-10-21; copied to `ipc/ipc-1860-hindi.pdf`, byte for byte) is the Legislative Department's Hindi text: 100 pages, made from Word in August 2023, sections 1–511 with the amendment footnotes up to the Criminal Law (Amendment) Act, 2018 and the 2019 Jammu and Kashmir change.
- **Text layer:** present but damaged, like the CrPC's. The font's glyphs map to the wrong letters: ह, ध, न and ख all come out as "ि" ("अहिहियम" for अधिनियम), and the reph as "त" ("कायत" for कार्य). So the text is rebuilt with OCR, and numbers come from the layer. The layer joins each line's words with ZWJ (U+200D), and its footnote markers (5.8 pt) are erased from the page image before OCR so they don't run into the next word.
- **Not used:** the IPC PDF uploaded first under the same name, a Rajasthan Police Academy training compilation (May 2022). It is abridged ("in simple language", with §300's illustrations cut from four to two) and retyped in the Kruti Dev font. It was replaced and nothing was taken from it.
- **Pairing:** BPRD's "COMPARISON SUMMARY BNS to IPC" (https://bprd.nic.in/uploads/pdf/COMPARISON%20SUMMARY%20BNS%20to%20IPC%20.pdf), from the same series as the BNSS ↔ CrPC table. Not uploaded yet.

**About the CPC:** four copies were uploaded to `Indian Laws/`; two are used.
- **`cpc/cpc-1908-hindi.pdf`** (`CPC_wipo_lex.pdf`), the site's text: the Legislative Department's Hindi text, its title "2019 के अधिनियम संख्या 34 तक संशोधित". §1(3)(क) is omitted, with the 2019 Jammu and Kashmir footnote. It has no contents list, so the PDF page is the printed page.
- **`cpc/cpc-1908-hindi-2018.pdf`** (`सिविल प्रक्रिया संहिता, 1908.pdf`), the second reading: the same edition before the 2019 change. Its amendment footnotes match the WIPO copy's one for one. It is read with OCR and compared word for word (`scripts/compare_copies.py cpc`), and its contents list is the check list for the sections.
- **Not used:** `CPC_hindi_1.pdf` and `CPC_hindi_2.pdf`, scans of the printed "भारत संहिता, जिल्द 5" as on 1 July 1995. They lack the 1999, 2002, 2012 and 2016 amendments.
- **Text layer:** damaged in both copies. Letters are swapped ("सिसिल प्रक्रिया िंसिता"), but every number is right, so numbers come from the layer, as for the IPC.
- **Edition:** it prints the Commercial Courts Act, 2015's changes into every suit's text, though they apply only to commercial disputes of a specified value. The pages that carry them have a caution note. See [docs/TEXT-PIPELINE.md](../docs/TEXT-PIPELINE.md).
